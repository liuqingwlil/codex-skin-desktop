import { copyFile, mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { homedir } from "node:os";
import { extname, isAbsolute, join, relative, resolve } from "node:path";

import { findCodexCommand, getCodexStatus, runCodexProcess, terminateProcessTree } from "./codex-cli.mjs";

const IMAGE_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".webp"]);
const MAX_IMAGE_SIZE = 40 * 1024 * 1024;
const HATCH_TIMEOUT = 60 * 60 * 1000;
const MAX_CODEX_OUTPUT = 96 * 1024 * 1024;

function cleanText(value, maxLength) {
  return String(value || "").trim().slice(0, maxLength);
}

function hatchPrompt({ jobRoot, referencePath, name, description, style, notes }) {
  return `使用 $hatch-pet 工作流，根据附加的单张角色参考图生成一个完整、可用的 Codex Pet v2 动画宠物。

这是由 Codex Skin Studio 发起的本地非交互任务。严格遵守以下边界：
- 输入参考图：${referencePath}
- 唯一工作目录：${jobRoot}
- 宠物名称：${name}
- 说明：${description || "根据角色参考图生成完整动画宠物"}
- 风格预设：${style}
- 补充要求：${notes || "忠实保留角色身份、轮廓、颜色、材质和标志性细节"}
- 参考图的使用权已由用户在 Studio 中确认。
- 必须完整读取并遵循 $hatch-pet；视觉生成必须通过其规定的 $imagegen 路径完成。
- 必须真实生成 9 个标准动作、四个方向锚点和 16 个顺时针观察方向，不得复制、平移、旋转或重复单图来伪造动作。
- 必须完成确定性组装、透明通道处理、v2 校验、动作预览、方向语义检查和最终视觉 QA。
- 不得修改 Codex Skin Studio 源码，不得修改 app.asar、WindowsApps 或任何已安装程序。
- 不得写入或覆盖 %USERPROFILE%\\.codex\\pets；Studio 会在用户预览确认后自行保存。
- 所有生成文件只能写入上述工作目录。不要访问无关项目或用户文件。
- 这是非交互调用，不要等待终端输入。遇到无法继续的外部阻塞时，在最终消息中明确说明。

完成并通过全部必需校验后：
1. 创建 ${join(jobRoot, "studio-output")}。
2. 把最终 1536 × 2288、spriteVersionNumber 2 的图集复制为 ${join(jobRoot, "studio-output", "spritesheet.webp")}。
3. 把最终扩展联系表复制为 ${join(jobRoot, "studio-output", "contact-sheet.png")}。
4. 写入 UTF-8 JSON 文件 ${join(jobRoot, "studio-output", "result.json")}，内容至少包含：
   {"ok":true,"spriteVersionNumber":2,"atlas":"studio-output/spritesheet.webp","contactSheet":"studio-output/contact-sheet.png"}
5. 最终回复只简要报告完成状态和上述三个输出路径，不要在最终回复中嵌入图片或 base64。

在全部质量门禁通过前，不得创建 studio-output/spritesheet.webp。`;
}

function progressFromEvent(line) {
  // JSONL 中可能包含较大的工具事件，阶段关键词都位于事件前部，无需重复解析整行 JSON。
  const text = line.slice(0, 256 * 1024).toLowerCase();
  if (/spritesheet-extended|despill|validate_atlas|contact-sheet-extended|final visual qa|packag/.test(text)) {
    return { progress: 88, step: 4, stage: "组装并校验", detail: "正在组装 v2 图集并执行最终质量检查" };
  }
  if (/look-cardinal|look-row|direction|观察方向|cardinal/.test(text)) {
    return { progress: 70, step: 3, stage: "生成动作与方向", detail: "正在生成并检查 16 个观察方向" };
  }
  if (/running-right|running-left|waving|jumping|failed|waiting|review|row-strip|动作/.test(text)) {
    return { progress: 48, step: 3, stage: "生成动作与方向", detail: "正在保持角色一致性并生成标准动作" };
  }
  if (/base-pet|canonical-base|main look|主形象|imagegen/.test(text)) {
    return { progress: 24, step: 2, stage: "确定主形象", detail: "正在根据参考图确定宠物主形象" };
  }
  if (/prepare_pet_run|pet_request|getting|准备/.test(text)) {
    return { progress: 10, step: 1, stage: "准备角色", detail: "正在准备参考图和孵化任务" };
  }
  return null;
}

export class PetHatchGenerator {
  constructor({ root, validateAtlas, onProgress }) {
    this.root = root;
    this.validateAtlas = validateAtlas;
    this.onProgress = onProgress;
    this.command = null;
    this.child = null;
    this.cancelled = false;
    this.currentJobId = null;
    this.lastProgress = 0;
  }

  async resolveCommand() {
    this.command ??= await findCodexCommand();
    return this.command;
  }

  skillPaths() {
    const codexHome = process.env.CODEX_HOME || join(homedir(), ".codex");
    return {
      hatchPet: join(codexHome, "skills", "hatch-pet", "SKILL.md"),
      imagegen: join(codexHome, "skills", ".system", "imagegen", "SKILL.md")
    };
  }

  async status() {
    const [codex, skillChecks] = await Promise.all([
      getCodexStatus(() => this.resolveCommand()),
      Promise.all(Object.values(this.skillPaths()).map((path) => stat(path).then(() => true).catch(() => false)))
    ]);
    return {
      ...codex,
      hatchPetInstalled: skillChecks[0],
      imagegenInstalled: skillChecks[1],
      running: Boolean(this.child),
      jobId: this.currentJobId
    };
  }

  emit(update) {
    if (typeof update.progress === "number") this.lastProgress = Math.max(this.lastProgress, update.progress);
    this.onProgress?.({ jobId: this.currentJobId, ...update, progress: Math.max(this.lastProgress, update.progress || 0) });
  }

  cancel() {
    if (!this.child) return false;
    this.cancelled = true;
    terminateProcessTree(this.child);
    return true;
  }

  async discard(jobId) {
    if (!jobId || jobId === this.currentJobId) {
      if (this.child) throw new Error("请先取消正在运行的宠物孵化任务");
    }
    const safeId = String(jobId || "");
    if (!/^[a-f0-9-]{36}$/.test(safeId)) return false;
    const target = resolve(this.root, safeId);
    const relativePath = relative(resolve(this.root), target);
    if (!relativePath || relativePath.startsWith("..") || isAbsolute(relativePath)) throw new Error("无效的孵化任务目录");
    await rm(target, { recursive: true, force: true });
    return true;
  }

  async generate({ imagePath, name, description, style = "auto", notes = "" }) {
    if (this.child) throw new Error("已有本地 Codex 宠物孵化任务正在运行");
    const cleanName = cleanText(name, 100);
    if (!cleanName) throw new Error("请输入宠物名称");
    const cleanStyle = cleanText(style, 40) || "auto";
    if (!new Set(["auto", "pixel", "plush", "clay", "sticker", "flat-vector", "3d-toy", "painterly"]).has(cleanStyle)) {
      throw new Error("不支持的宠物风格预设");
    }
    const extension = extname(imagePath).toLowerCase();
    const imageInfo = await stat(imagePath);
    if (!imageInfo.isFile() || !IMAGE_EXTENSIONS.has(extension) || imageInfo.size > MAX_IMAGE_SIZE) {
      throw new Error("角色参考图必须是 40 MB 以内的 PNG、JPEG 或 WebP");
    }

    const status = await this.status();
    if (!status.installed) throw new Error(status.error || "未找到本机 Codex CLI");
    if (!status.authenticated) throw new Error("本机 Codex 尚未登录，请先在 Codex 中完成登录");
    if (!status.hatchPetInstalled || !status.imagegenInstalled) throw new Error("本机缺少 hatch-pet 或 imagegen Skill，请先安装所需 Skill");

    const command = await this.resolveCommand();
    const jobId = randomUUID();
    const jobRoot = join(this.root, jobId);
    const referencePath = join(jobRoot, `reference${extension}`);
    const lastMessagePath = join(jobRoot, "codex-last-message.txt");
    this.currentJobId = jobId;
    this.cancelled = false;
    this.lastProgress = 0;
    await mkdir(jobRoot, { recursive: true });
    await Promise.all([
      copyFile(imagePath, referencePath),
      writeFile(join(jobRoot, "studio-request.json"), `${JSON.stringify({
        name: cleanName,
        description: cleanText(description, 500),
        style: cleanStyle,
        notes: cleanText(notes, 2000),
        createdAt: new Date().toISOString()
      }, null, 2)}\n`, "utf8")
    ]);
    this.emit({ progress: 4, step: 1, stage: "准备角色", detail: "正在启动本地 Codex" });

    try {
      await runCodexProcess(command.executable, [...command.prefix,
        "--ask-for-approval", "never",
        "exec",
        "--ephemeral",
        "--skip-git-repo-check",
        "--sandbox", "workspace-write",
        "--color", "never",
        "--json",
        "--cd", jobRoot,
        "--output-last-message", lastMessagePath,
        "--image", referencePath,
        "-"
      ], {
        cwd: jobRoot,
        input: hatchPrompt({
          jobRoot,
          referencePath,
          name: cleanName,
          description: cleanText(description, 500),
          style: cleanStyle,
          notes: cleanText(notes, 2000)
        }),
        timeout: HATCH_TIMEOUT,
        maxOutputSize: MAX_CODEX_OUTPUT,
        captureStdout: false,
        onSpawn: (child) => { this.child = child; },
        onStdoutLine: (line) => {
          const update = progressFromEvent(line);
          if (update && update.progress > this.lastProgress) this.emit(update);
        }
      });

      const outputRoot = join(jobRoot, "studio-output");
      const atlasPath = join(outputRoot, "spritesheet.webp");
      const contactSheetPath = join(outputRoot, "contact-sheet.png");
      const resultPath = join(outputRoot, "result.json");
      const [atlasInfo, contactInfo, result] = await Promise.all([
        stat(atlasPath),
        stat(contactSheetPath),
        readFile(resultPath, "utf8").then(JSON.parse)
      ]);
      if (!atlasInfo.isFile() || atlasInfo.size > MAX_IMAGE_SIZE || !contactInfo.isFile() || result?.ok !== true || result?.spriteVersionNumber !== 2) {
        throw new Error("本地 Codex 未产出完整的 Pet v2 结果");
      }
      const validation = await this.validateAtlas(atlasPath);
      if (!validation.ok) throw new Error("本地 Codex 生成的图集未通过 Studio 的 Pet v2 校验");
      this.emit({ progress: 100, step: 4, stage: "孵化完成", detail: "图集已通过校验，可以预览并保存" });
      return { jobId, atlasPath, contactSheetPath, validation };
    } catch (error) {
      if (this.cancelled) {
        await rm(jobRoot, { recursive: true, force: true });
        throw new Error("宠物孵化已取消");
      }
      await rm(jobRoot, { recursive: true, force: true });
      throw error;
    } finally {
      this.child = null;
      this.cancelled = false;
      this.currentJobId = null;
    }
  }
}
