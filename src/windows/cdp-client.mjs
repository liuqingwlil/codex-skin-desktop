const MIN_PORT = 1024;
const MAX_PORT = 65535;

export function validatePort(port) {
  if (!Number.isInteger(port) || port < MIN_PORT || port > MAX_PORT) {
    throw new TypeError(`port must be between ${MIN_PORT} and ${MAX_PORT}`);
  }
  return port;
}

function validateWebSocketUrl(value, port) {
  const url = new URL(value);
  if (url.protocol !== "ws:" || url.hostname !== "127.0.0.1" || Number(url.port) !== port) {
    throw new Error("CDP WebSocket must use the selected 127.0.0.1 port");
  }
  return url.href;
}

export function isMainCodexTarget(target) {
  return target?.type === "page" &&
    typeof target.url === "string" &&
    target.url.startsWith("app://") &&
    !target.url.includes("avatar-overlay");
}

export async function discoverTargets(port, { timeoutMs = 2500, fetchImpl = globalThis.fetch } = {}) {
  validatePort(port);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchImpl(`http://127.0.0.1:${port}/json/list`, {
      redirect: "error",
      signal: controller.signal
    });
    if (!response.ok) throw new Error(`CDP discovery returned HTTP ${response.status}`);
    const targets = await response.json();
    if (!Array.isArray(targets)) throw new Error("CDP discovery response is not an array");
    return targets
      .filter(isMainCodexTarget)
      .map((target) => ({ ...target, webSocketDebuggerUrl: validateWebSocketUrl(target.webSocketDebuggerUrl, port) }));
  } finally {
    clearTimeout(timer);
  }
}

export class CdpSession {
  constructor(webSocketUrl, { WebSocketImpl = globalThis.WebSocket, timeoutMs = 30_000 } = {}) {
    if (typeof WebSocketImpl !== "function") throw new Error("WebSocket is unavailable in this runtime");
    this.webSocketUrl = webSocketUrl;
    this.WebSocketImpl = WebSocketImpl;
    this.timeoutMs = timeoutMs;
    this.socket = null;
    this.nextId = 1;
    this.pending = new Map();
    this.closed = false;
  }

  async open() {
    if (this.socket) return this;
    const socket = new this.WebSocketImpl(this.webSocketUrl);
    this.socket = socket;
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("CDP WebSocket connection timed out")), this.timeoutMs);
      socket.addEventListener("open", () => { clearTimeout(timer); resolve(); }, { once: true });
      socket.addEventListener("error", () => { clearTimeout(timer); reject(new Error("CDP WebSocket connection failed")); }, { once: true });
    });
    socket.addEventListener("message", (event) => this.handleMessage(event));
    socket.addEventListener("close", () => this.terminate(new Error("CDP WebSocket closed")));
    await this.send("Runtime.enable");
    return this;
  }

  send(method, params = {}) {
    if (this.closed || !this.socket) return Promise.reject(new Error("CDP session is not open"));
    return new Promise((resolve, reject) => {
      const id = this.nextId++;
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`CDP ${method} timed out`));
      }, this.timeoutMs);
      this.pending.set(id, { resolve, reject, timer, method });
      this.socket.send(JSON.stringify({ id, method, params }));
    });
  }

  async evaluate(expression) {
    const result = await this.send("Runtime.evaluate", {
      expression,
      awaitPromise: true,
      returnByValue: true,
      userGesture: false
    });
    if (result.exceptionDetails) {
      const detail = result.exceptionDetails.exception?.description ?? result.exceptionDetails.text ?? "unknown error";
      throw new Error(`renderer evaluation failed: ${detail}`);
    }
    return result.result?.value;
  }

  handleMessage(event) {
    let message;
    try { message = JSON.parse(String(event.data)); } catch { return; }
    if (!Number.isInteger(message.id)) return;
    const pending = this.pending.get(message.id);
    if (!pending) return;
    this.pending.delete(message.id);
    clearTimeout(pending.timer);
    if (message.error) pending.reject(new Error(`CDP ${pending.method} failed: ${message.error.message}`));
    else pending.resolve(message.result);
  }

  terminate(error) {
    if (this.closed) return;
    this.closed = true;
    for (const pending of this.pending.values()) {
      clearTimeout(pending.timer);
      pending.reject(error);
    }
    this.pending.clear();
  }

  close() {
    if (!this.closed && this.socket) this.socket.close();
    this.terminate(new Error("CDP session closed"));
  }
}

export async function evaluateTarget(target, expression, options) {
  const session = new CdpSession(target.webSocketDebuggerUrl, options);
  try {
    await session.open();
    return await session.evaluate(expression);
  } finally {
    session.close();
  }
}
