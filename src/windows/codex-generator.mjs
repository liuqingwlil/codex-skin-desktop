import { copyFile, mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, extname, join } from "node:path";

import { findCodexCommand, getCodexStatus, runCodexProcess, terminateProcessTree } from "./codex-cli.mjs";

const IMAGE_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".webp"]);
const MAX_IMAGE_SIZE = 40 * 1024 * 1024;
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
    return getCodexStatus(() => this.resolveCommand());
  }

  cancel() {
    if (!this.child) return false;
    this.cancelled = true;
    terminateProcessTree(this.child);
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
      await runCodexProcess(command.executable, [...command.prefix,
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
