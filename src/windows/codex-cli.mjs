import { spawn } from "node:child_process";
import { stat } from "node:fs/promises";
import { dirname, join } from "node:path";

function safeError(value) {
  return String(value || "")
    .replace(/(?:sk|gh[opusr])_[A-Za-z0-9_-]+/g, "[REDACTED]")
    .split(/\r?\n/)
    .filter(Boolean)
    .slice(-10)
    .join("\n")
    .slice(0, 2400);
}

export function terminateProcessTree(child) {
  if (!child || child.killed) return;
  if (process.platform === "win32" && child.pid) {
    const killer = spawn("taskkill.exe", ["/pid", String(child.pid), "/T", "/F"], {
      windowsHide: true,
      stdio: "ignore"
    });
    killer.unref();
  } else child.kill();
}

export function runCodexProcess(executable, args, {
  cwd,
  input = null,
  timeout = 15_000,
  maxOutputSize = 2 * 1024 * 1024,
  captureStdout = true,
  onSpawn,
  onStdoutLine
} = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(executable, args, {
      cwd,
      windowsHide: true,
      shell: false,
      stdio: ["pipe", "pipe", "pipe"]
    });
    onSpawn?.(child);
    const stdout = [];
    const stderr = [];
    let stdoutPending = "";
    let outputSize = 0;
    let settled = false;
    let timer;

    const fail = (error, terminate = false) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (terminate) terminateProcessTree(child);
      reject(error);
    };
    const collect = (target, isStdout = false) => (chunk) => {
      outputSize += chunk.length;
      if (outputSize > maxOutputSize) {
        fail(new Error("Codex 输出超过安全限制"), true);
        return;
      }
      if (!isStdout || captureStdout) target.push(chunk);
      if (!isStdout || !onStdoutLine) return;
      stdoutPending += chunk.toString("utf8");
      const lines = stdoutPending.split(/\r?\n/);
      stdoutPending = lines.pop() || "";
      for (const line of lines) if (line.trim()) onStdoutLine(line);
    };

    child.stdout.on("data", collect(stdout, true));
    child.stderr.on("data", collect(stderr));
    child.once("error", (error) => fail(error));
    timer = setTimeout(() => fail(new Error("Codex 任务超时，请稍后重试"), true), timeout);
    child.once("close", (code, signal) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (stdoutPending.trim()) onStdoutLine?.(stdoutPending);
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
    const result = await runCodexProcess("where.exe", [name]);
    return result.stdout.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  } catch {
    return [];
  }
}

export async function findCodexCommand() {
  if (process.env.CODEX_CLI_PATH) return { executable: process.env.CODEX_CLI_PATH, prefix: [] };
  for (const commandPath of await whereCandidates("codex.cmd")) {
    const nodePath = join(dirname(commandPath), "node.exe");
    const scriptPath = join(dirname(commandPath), "node_modules", "@openai", "codex", "bin", "codex.js");
    try {
      await Promise.all([stat(nodePath), stat(scriptPath)]);
      await runCodexProcess(nodePath, [scriptPath, "--version"]);
      return { executable: nodePath, prefix: [scriptPath] };
    } catch {
      // 继续检查下一个 PATH 候选项。
    }
  }
  for (const executable of await whereCandidates("codex.exe")) {
    try {
      await runCodexProcess(executable, ["--version"]);
      return { executable, prefix: [] };
    } catch {
      // WindowsApps 中可能存在不可直接执行的占位文件。
    }
  }
  throw new Error("未找到本机 Codex CLI，请先安装或更新 Codex Windows 应用");
}

export async function getCodexStatus(resolveCommand) {
  try {
    const command = await resolveCommand();
    const version = (await runCodexProcess(command.executable, [...command.prefix, "--version"]))
      .stdout.trim().slice(0, 120);
    let authenticated = false;
    try {
      await runCodexProcess(command.executable, [...command.prefix, "login", "status"]);
      authenticated = true;
    } catch {
      // 未登录时仍返回已安装状态，让界面给出准确指引。
    }
    return { installed: true, authenticated, version };
  } catch (error) {
    return { installed: false, authenticated: false, version: null, error: error.message };
  }
}
