#!/usr/bin/env node
import { pathToFileURL } from "node:url";

import { createAppContext } from "./app-context.mjs";
import { loadConfig, resolveRuntimePaths, saveConfig } from "./config.mjs";
import { expandHome } from "./paths.mjs";
import { publicSkin } from "./registry.mjs";
import { createHubServer, openBrowser } from "./server.mjs";
import { defaultConfig } from "./paths.mjs";

function parse(argv) {
  const positionals = [];
  const options = {};
  for (let index = 0; index < argv.length; index += 1) {
    const item = argv[index];
    if (!item.startsWith("--")) {
      positionals.push(item);
      continue;
    }
    const key = item.slice(2);
    if (["dry-run", "json", "open", "force"].includes(key)) options[key] = true;
    else {
      const value = argv[++index];
      if (!value || value.startsWith("--")) throw new Error(`--${key} requires a value`);
      options[key] = value;
    }
  }
  return { positionals, options };
}

function help() {
  return {
    usage: "codex-skin <command> [options]",
    commands: [
      "list",
      "status",
      "switch <skin-id> [--dry-run]",
      "off [--dry-run]",
      "serve [--port 4318] [--open]",
      "config init [--force]",
      "config add --type <heige-studio|skin-packages> --path <directory> [--port N|--depth N]"
    ],
    globalOptions: ["--config <path>", "--state-dir <path>"]
  };
}

function output(value) {
  process.stdout.write(`${JSON.stringify(value, null, 2)}\n`);
}

async function configCommand(action, options) {
  const paths = resolveRuntimePaths(options);
  if (action === "init") {
    if (!options.force) {
      try {
        await loadConfig(paths.configPath, { allowDefault: false });
        throw new Error(`config already exists: ${paths.configPath}; use --force to replace it`);
      } catch (error) {
        if (error.code !== "ENOENT") throw error;
      }
    }
    const config = defaultConfig();
    await saveConfig(paths.configPath, config);
    return { configPath: paths.configPath, config };
  }
  if (action === "add") {
    if (!options.type || !options.path) throw new Error("config add requires --type and --path");
    const config = await loadConfig(paths.configPath);
    const source = { type: options.type, root: expandHome(options.path) };
    if (options.type === "heige-studio") {
      if (options.port) source.port = Number(options.port);
    } else if (options.type === "skin-packages") {
      if (options.depth) source.depth = Number(options.depth);
    }
    config.sources.push(source);
    await saveConfig(paths.configPath, config);
    return { configPath: paths.configPath, source };
  }
  throw new Error(`unknown config action: ${action ?? ""}`);
}

export async function runCli(argv) {
  const { positionals, options } = parse(argv);
  const command = positionals[0] ?? "help";
  if (command === "help" || command === "--help") return help();
  if (command === "config") return configCommand(positionals[1], options);
  const context = await createAppContext(options);
  if (command === "list") {
    return { skins: context.discovery.skins.map(publicSkin), warnings: context.discovery.warnings, configPath: context.configPath };
  }
  if (command === "status") return { state: await context.service.status(), discovered: context.discovery.skins.length };
  if (command === "switch") {
    if (!positionals[1]) throw new Error("switch requires a skin id");
    return context.service.switchTo(positionals[1], {
      dryRun: Boolean(options["dry-run"]),
      onOutput: (channel, text) => process.stderr.write(`[${channel}] ${text}`)
    });
  }
  if (command === "off") return context.service.switchTo(null, { dryRun: Boolean(options["dry-run"]) });
  if (command === "serve") {
    const port = options.port ? Number(options.port) : 4318;
    if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error("--port must be between 1024 and 65535");
    const hub = createHubServer({ discovery: context.discovery, service: context.service, port });
    await hub.listen();
    process.stdout.write(`Codex Skin Hub: ${hub.url}\n`);
    if (options.open) openBrowser(hub.url);
    await new Promise((resolve) => {
      const stop = async () => { await hub.close(); resolve(); };
      process.once("SIGINT", stop);
      process.once("SIGTERM", stop);
    });
    return null;
  }
  throw new Error(`unknown command: ${command}`);
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  runCli(process.argv.slice(2))
    .then((result) => { if (result !== null) output(result); })
    .catch((error) => {
      process.stderr.write(`Codex Skin Hub: ${error.message}\n`);
      process.exitCode = 1;
    });
}
