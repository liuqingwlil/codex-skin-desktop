import { spawn } from "node:child_process";
import { copyFile, mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, dirname, extname, join } from "node:path";

const IMAGE_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".webp"]);
const MAX_IMAGE_SIZE = 40 * 1024 * 1024;
const MAX_OUTPUT_SIZE = 2 * 1024 * 1024;
const GENERATION_TIMEOUT = 8 * 60 * 1000;

const outputSchema = {
  type: "object",
  additionalProperties: false,
  required: ["id", "name", "description", "stage", "colors", "appearance"],
  properties: {
    id: { type: "string", pattern: "^[a-z0-9]+(?:-[a-z0-9]+)*$", maxLength: 64 },
    name: { type: "string", minLength: 1, maxLength: 100 },
    description: { type: "string", maxLength: 240 },
    stage: {
      type: "object",
      additionalProperties: false,
      required: ["brand", "tagline", "ribbon", "height", "artPosition", "artScale", "particles", "showBadge"],
      properties: {
        brand: { type: "string", minLength: 1, maxLength: 80 },
        tagline: { type: "string", maxLength: 160 },
        ribbon: { type: "string", maxLength: 60 },
        height: { type: "integer", minimum: 140, maximum: 420 },
        artPosition: { enum: ["left", "center", "right"] },
        artScale: { type: "integer", minimum: 55, maximum: 150 },
        particles: { enum: ["none", "sparkles", "confetti"] },
        showBadge: { type: "boolean" }
      }
    },
    colors: {
      type: "object",
      additionalProperties: false,
      required: ["accent", "secondary", "surface", "text"],
      properties: {
        accent: { type: "string", pattern: "^#[0-9A-Fa-f]{6}$" },
        secondary: { type: "string", pattern: "^#[0-9A-Fa-f]{6}$" },
        surface: { type: "string", pattern: "^#[0-9A-Fa-f]{6}$" },
        text: { type: "string", pattern: "^#[0-9A-Fa-f]{6}$" }
      }
    },
    appearance: {
      type: "object",
      additionalProperties: false,
      required: ["overlay", "panelOpacity", "blur", "radius", "position", "fit"],
      properties: {
        overlay: { type: "integer", minimum: 0, maximum: 90 },
        panelOpacity: { type: "integer", minimum: 40, maximum: 100 },
        blur: { type: "integer", minimum: 0, maximum: 40 },
        radius: { type: "integer", minimum: 0, maximum: 24 },
        position: { enum: ["left", "center", "right"] },
        fit: { enum: ["cover", "contain"] }
      }
    }
  }
};

function safeError(value) {
  return String(value || "")
    .replace(/(?:sk|gh[opusr])_[A-Za-z0-9_-]+/g, "[REDACTED]")
    .split(/\r?\n/)
    .filter(Boolean)
    .slice(-8)
    .join("\n")
    .slice(0, 1600);
}

function terminateProcess(child) {
  if (!child || child.killed) return;
  if (process.platform === "win32" && child.pid) {
    const killer = spawn("taskkill.exe", ["/pid", String(child.pid), "/T", "/F"], { windowsHide: true, stdio: "ignore" });
    killer.unref();
  } else child.kill();
}

function runProcess(executable, args, { cwd, input = null, timeout = 15_000, onSpawn } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(executable, args, { cwd, windowsHide: true, shell: false, stdio: ["pipe", "pipe", "pipe"] });
    onSpawn?.(child);
    const stdout = [];
    const stderr = [];
    let outputSize = 0;
    let settled = false;
    let timer;
    const fail = (error, terminate = false) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (terminate) terminateProcess(child);
      reject(error);
    };
    const collect = (target) => (chunk) => {
      outputSize += chunk.length;
      if (outputSize > MAX_OUTPUT_SIZE) {
        fail(new Error("Codex 输出超过安全限制"), true);
        return;
      }
      target.push(chunk);
    };
    child.stdout.on("data", collect(stdout));
    child.stderr.on("data", collect(stderr));
    child.once("error", (error) => fail(error));
    timer = setTimeout(() => fail(new Error("Codex 生成超时，请缩短提示词后重试"), true), timeout);
    child.once("close", (code, signal) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      const result = {
        code,
        signal,
        stdout: Buffer.concat(stdout).toString("utf8"),
        stderr: Buffer.concat(stderr).toString("utf8")
      };
      if (code === 0) resolve(result);
      else reject(Object.assign(new Error(safeError(result.stderr) || `Codex 退出码 ${code}`), { code, signal }));
    });
    if (input === null) child.stdin.end();
    else child.stdin.end(input, "utf8");
  });
}

async function whereCandidates(name) {
  try {
    const result = await runProcess("where.exe", [name]);
    return result.stdout.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  } catch { return []; }
}

async function findCodexCommand() {
  if (process.env.CODEX_CLI_PATH) return { executable: process.env.CODEX_CLI_PATH, prefix: [] };
  for (const commandPath of await whereCandidates("codex.cmd")) {
    const nodePath = join(dirname(commandPath), "node.exe");
    const scriptPath = join(dirname(commandPath), "node_modules", "@openai", "codex", "bin", "codex.js");
    try {
      await Promise.all([stat(nodePath), stat(scriptPath)]);
      await runProcess(nodePath, [scriptPath, "--version"]);
      return { executable: nodePath, prefix: [scriptPath] };
    } catch { /* try the next command */ }
  }
  for (const executable of await whereCandidates("codex.exe")) {
    try {
      await runProcess(executable, ["--version"]);
      return { executable, prefix: [] };
    } catch { /* Store package files may be discoverable but not directly executable. */ }
  }
  throw new Error("未找到本机 Codex CLI，请先安装或更新 Codex Windows 应用");
}

function generationPrompt(userPrompt) {
  return `你是 Codex Skin Studio 的本地主题规划器。参考附加图片和用户需求，返回一份符合输出 Schema 的 Windows 皮肤配置。

安全与适配要求：
- 只规划 Studio 受控的 windows-stage-v1 配置，不创建文件、不执行命令、不生成 JavaScript、不修改 Codex 或 Studio 源码。
- 附图由用户确认拥有必要使用权。把它视为主题背景和构图参考，不把截图中的窗口、侧栏、卡片、输入框或文字当作要复刻的 UI。
- 皮肤必须兼容窗口、全屏和窄窗口。优先把主体放在右侧 x=62%–88%、y=16%–72%，左侧 x=0%–52% 保持低对比，给 Codex 原生内容留出空间；如果图片主体明显位于其他位置，可相应调整 artPosition。
- 颜色必须从图片和需求中提取，保证文字与面板有可读对比；避免极端透明度、超大圆角和遮挡输入框。
- name、description、brand、tagline 和 ribbon 使用简体中文；id 使用小写英文、数字和连字符。
- 不声称获得任何第三方肖像、角色、品牌或素材授权，不把可读文字烘焙进背景。
- 最终只返回 Schema 要求的 JSON 配置，不返回 Markdown 或解释。

用户主题需求：
<theme_request>
${userPrompt}
</theme_request>`;
}

export class CodexSkinGenerator {
  constructor() {
    this.command = null;
    this.child = null;
    this.cancelled = false;
  }

  async resolveCommand() {
    this.command ??= await findCodexCommand();
    return this.command;
  }

  async status() {
    try {
      const command = await this.resolveCommand();
      const version = (await runProcess(command.executable, [...command.prefix, "--version"])).stdout.trim().slice(0, 120);
      let authenticated = false;
      try {
        await runProcess(command.executable, [...command.prefix, "login", "status"]);
        authenticated = true;
      } catch { /* not logged in */ }
      return { installed: true, authenticated, version };
    } catch (error) {
      return { installed: false, authenticated: false, version: null, error: error.message };
    }
  }

  cancel() {
    if (!this.child) return false;
    this.cancelled = true;
    terminateProcess(this.child);
    return true;
  }

  async generate({ prompt, imagePath }) {
    if (this.child) throw new Error("已有 Codex 主题生成任务正在运行");
    if (typeof prompt !== "string" || prompt.trim().length < 12 || prompt.trim().length > 4000) {
      throw new Error("主题需求必须为 12 到 4000 个字符");
    }
    const extension = extname(imagePath).toLowerCase();
    const imageInfo = await stat(imagePath);
    if (!imageInfo.isFile() || !IMAGE_EXTENSIONS.has(extension) || imageInfo.size > MAX_IMAGE_SIZE) {
      throw new Error("生成参考图必须是 40 MB 以内的 PNG、JPEG 或 WebP");
    }

    const command = await this.resolveCommand();
    const jobRoot = await mkdtemp(join(tmpdir(), "codex-skin-generator-"));
    const referencePath = join(jobRoot, `reference${extension}`);
    const schemaPath = join(jobRoot, "skin-plan.schema.json");
    const outputPath = join(jobRoot, "skin-plan.json");
    this.cancelled = false;
    try {
      await Promise.all([
        copyFile(imagePath, referencePath),
        writeFile(schemaPath, `${JSON.stringify(outputSchema, null, 2)}\n`, "utf8")
      ]);
      await runProcess(command.executable, [...command.prefix,
        "--ask-for-approval", "never",
        "exec",
        "--ephemeral",
        "--skip-git-repo-check",
        "--sandbox", "read-only",
        "--color", "never",
        "--output-schema", schemaPath,
        "--output-last-message", outputPath,
        "--image", referencePath,
        "-"
      ], {
        cwd: jobRoot,
        input: generationPrompt(prompt.trim()),
        timeout: GENERATION_TIMEOUT,
        onSpawn: (child) => { this.child = child; }
      });
      const plan = JSON.parse(await readFile(outputPath, "utf8"));
      return { ...plan, origin: "codex", generatedFrom: basename(imagePath) };
    } catch (error) {
      if (this.cancelled) throw new Error("Codex 主题生成已取消");
      if (error instanceof SyntaxError) throw new Error("Codex 返回的主题配置不是有效 JSON");
      throw error;
    } finally {
      this.child = null;
      this.cancelled = false;
      await rm(jobRoot, { recursive: true, force: true });
    }
  }
}
