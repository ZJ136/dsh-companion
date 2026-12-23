import { performance } from "node:perf_hooks";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { createCompanionCore } from "../index.js";

const dir = await fs.mkdtemp(path.join(os.tmpdir(), "dsh-companion-bench-"));
let sessionCounter = 0;
const sessionController = {
  async create(request) { sessionCounter += 1; return { sessionId: "bench-session-" + sessionCounter, agentPreset: request.agentPreset || "standard" }; },
  async prompt() { return { accepted: true }; },
  async state() { return { cursor: 10, active: false, running: false, queue: null, pendingInput: [] }; },
  async wait() { return { reason: "idle", state: null, output: { records: [], truncated: false } }; },
  async rename() { return { title: "bench", seq: 0 }; },
  async cancel() { return { accepted: true }; },
};
const presets = new Map();
const ctx = {
  logger: { info() {}, warn() {}, error() {} },
  get(name) { if (name === "sessionController") return sessionController; if (name === "agentPresets") return { async register(definition) { presets.set(definition.id, definition); return async () => { presets.delete(definition.id); }; } }; return undefined; },
};
const core = createCompanionCore({ ctx, filePath: path.join(dir, "companions.json") });
const COMPANIONS = 40;
for (let i = 0; i < COMPANIONS; i += 1) {
  await core.saveCompanion({ id: "bench-" + i, name: "Bench " + i, persona: "测试人格 " + i, cwd: dir, whisper: { enabled: false } });
}
await core.chat("bench-0", "warm up");

async function measure(label, iterations, fn) {
  for (let i = 0; i < Math.min(iterations, 20); i += 1) await fn(i);
  const start = performance.now();
  for (let i = 0; i < iterations; i += 1) await fn(i);
  const elapsed = performance.now() - start;
  console.log(label.padEnd(43), (elapsed / iterations).toFixed(4) + " ms/op", "(" + iterations + " ops, " + elapsed.toFixed(1) + " ms)");
}

await measure("listCompanions (sync presets)", 500, () => core.listCompanions());
await measure("listCompanions (no preset sync)", 500, () => core.listCompanions({ syncPresets: false }));
await measure("getCompanion", 2000, (i) => core.getCompanion("bench-" + (i % COMPANIONS)));
await measure("chat (existing conversation)", 1000, () => core.chat("bench-0", "hello"));
await measure("saveCompanion (update, persists JSON)", 60, (i) => core.saveCompanion({ id: "bench-0", name: "Bench " + i }));
await measure("createTask (new session, persists JSON)", 60, (i) => core.createTask({ companionId: "bench-0", task: "bench task " + i, title: "bench " + i }));
await measure("handleAction health", 1000, () => core.handleAction({ action: "health" }));

const stat = await fs.stat(path.join(dir, "companions.json"));
console.log("store bytes".padEnd(43), stat.size, "| companions", COMPANIONS, "| tasks", core.getLoadedState().tasks.length, "| preset definitions", presets.size);
await core.dispose();
await fs.rm(dir, { recursive: true, force: true });
