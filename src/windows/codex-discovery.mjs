import { spawn, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { access } from "node:fs/promises";
import { join } from "node:path";

import { discoverTargets, validatePort } from "./cdp-client.mjs";

const DEFAULT_PORTS = [9229, 9341, 9335];

function powershell(script, extraEnv = {}) {
  const result = spawnSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", script], {
    encoding: "utf8",
    env: { ...process.env, ...extraEnv },
    windowsHide: true,
    timeout: 15_000
  });
  if (result.status !== 0) throw new Error(result.stderr.trim() || "PowerShell command failed");
  return result.stdout.trim();
}

async function executable(path) {
  if (!path) return false;
  try { await access(path); return true; } catch { return false; }
}

export async function findCodexInstallation({ env = process.env } = {}) {
  const configured = env.CODEX_WINDOWS_EXE;
  if (await executable(configured)) return { executable: configured, source: "environment", packageVersion: null };

  try {
    const raw = powershell("$p = Get-AppxPackage OpenAI.Codex | Sort-Object Version -Descending | Select-Object -First 1 InstallLocation,Version; if ($p) { $p | ConvertTo-Json -Compress }");
    if (raw) {
      const appx = JSON.parse(raw);
      const path = join(appx.InstallLocation, "app", "ChatGPT.exe");
      if (await executable(path)) return { executable: path, source: "appx", packageVersion: String(appx.Version) };
    }
  } catch {
    // Fall through to known unpackaged locations.
  }

  const candidates = [
    join(env.LOCALAPPDATA ?? "", "Programs", "Codex", "ChatGPT.exe"),
    join(env.LOCALAPPDATA ?? "", "OpenAI", "Codex", "ChatGPT.exe")
  ];
  for (const path of candidates) {
    if (await executable(path)) return { executable: path, source: "filesystem", packageVersion: null };
  }
  return null;
}

export async function findDebugEndpoint({ ports = DEFAULT_PORTS } = {}) {
  for (const port of ports) {
    try {
      const targets = await discoverTargets(port, { timeoutMs: 700 });
      if (targets.length) return { port, targets };
    } catch {
      // The candidate is either closed or not a Codex CDP endpoint.
    }
  }
  return null;
}

export function detectCodexPlusPlus({ env = process.env } = {}) {
  const root = join(env.LOCALAPPDATA ?? "", "Programs", "Codex++");
  const path = join(root, "codex-plus-plus.exe");
  return existsSync(path) ? path : null;
}

export async function waitForDebugEndpoint(port, { timeoutMs = 30_000 } = {}) {
  const deadline = Date.now() + timeoutMs;
  let lastError;
  while (Date.now() < deadline) {
    try {
      const targets = await discoverTargets(port, { timeoutMs: 1000 });
      if (targets.length) return { port, targets };
    } catch (error) { lastError = error; }
    await new Promise((resolve) => setTimeout(resolve, 400));
  }
  throw new Error(`Codex did not open CDP port ${port}: ${lastError?.message ?? "timed out"}`);
}

export async function restartCodexWithDebug({ port = 9229 } = {}) {
  validatePort(port);
  const installation = await findCodexInstallation();
  if (!installation) throw new Error("OpenAI Codex for Windows was not found");
  // 按实际安装路径关闭 Codex，兼容 Store、独立安装以及 CODEX_WINDOWS_EXE 自定义路径。
  powershell(
    "$target = [IO.Path]::GetFullPath($env:CODEX_TARGET_EXE); Get-CimInstance Win32_Process | Where-Object { $_.ExecutablePath -and [IO.Path]::GetFullPath($_.ExecutablePath) -eq $target } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }",
    { CODEX_TARGET_EXE: installation.executable }
  );
  await new Promise((resolve) => setTimeout(resolve, 800));
  const child = spawn(installation.executable, [
    `--remote-debugging-port=${port}`,
    `--remote-allow-origins=http://127.0.0.1:${port}`,
    "--remote-debugging-address=127.0.0.1"
  ], {
    detached: true,
    stdio: "ignore",
    windowsHide: true
  });
  child.unref();
  await waitForDebugEndpoint(port);
  return { ...installation, port };
}

export async function windowsCodexStatus() {
  const [installation, endpoint] = await Promise.all([findCodexInstallation(), findDebugEndpoint()]);
  return {
    platform: process.platform,
    installed: Boolean(installation),
    installation,
    connected: Boolean(endpoint),
    port: endpoint?.port ?? null,
    targets: endpoint?.targets.length ?? 0,
    codexPlusPlus: detectCodexPlusPlus()
  };
}
