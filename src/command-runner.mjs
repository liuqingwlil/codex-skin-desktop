import { spawn } from "node:child_process";

export function runCommand(command, { timeoutMs = 120_000, onOutput = () => {} } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command.file, command.args, {
      env: { ...process.env, ...command.env },
      shell: false,
      stdio: ["ignore", "pipe", "pipe"]
    });
    let stdout = "";
    let stderr = "";
    const timer = setTimeout(() => {
      child.kill("SIGTERM");
      reject(new Error(`command timed out after ${timeoutMs}ms`));
    }, timeoutMs);
    child.stdout.on("data", (chunk) => {
      stdout += chunk;
      onOutput("stdout", String(chunk));
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk;
      onOutput("stderr", String(chunk));
    });
    child.on("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.on("exit", (code, signal) => {
      clearTimeout(timer);
      if (code === 0) resolve({ code, stdout, stderr });
      else reject(Object.assign(new Error(`command failed (${signal ?? code}): ${stderr.trim() || stdout.trim()}`), {
        code,
        signal,
        stdout,
        stderr
      }));
    });
  });
}
