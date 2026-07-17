function zsh(script, args = [], env = {}) {
  return { file: "/bin/zsh", args: [script, ...args], env };
}

export function activationCommand(skin) {
  if (skin.kind === "heige-theme") {
    return zsh(`${skin.studioRoot}/scripts/apply.command`, [skin.sourceId], {
      HEIGE_CODEX_SKIN_PORT: String(skin.port)
    });
  }
  if (skin.kind === "skin-package") {
    return zsh(skin.scripts.activate, ["--port", String(skin.port), "--restart-existing"]);
  }
  throw new Error(`unsupported skin kind: ${skin.kind}`);
}

export function deactivationCommand(skin) {
  if (skin.kind === "heige-theme") {
    return zsh(`${skin.studioRoot}/scripts/pause.command`, [], {
      HEIGE_CODEX_SKIN_PORT: String(skin.port)
    });
  }
  if (skin.kind === "skin-package") {
    return zsh(skin.scripts.deactivate, ["--port", String(skin.port)]);
  }
  throw new Error(`unsupported skin kind: ${skin.kind}`);
}

export function formatCommand(command) {
  const quote = (value) => /\s|["']/.test(value) ? JSON.stringify(value) : value;
  return [command.file, ...command.args].map(quote).join(" ");
}
