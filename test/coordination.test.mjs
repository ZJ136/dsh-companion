import test from "node:test";
import assert from "node:assert/strict";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createCompanionCore, COMPANION_CHAT_TOOLS, COMPANION_PRESET_PREFIX, companionOwner, companionPresetId } from "../index.js";

const siblingRoot = fileURLToPath(new URL("../../dsh-memory-book/", import.meta.url));
async function memoryBookAvailable() {
  try { await fs.access(path.join(siblingRoot, "memory-core.js")); return true; }
  catch { return false; }
}

test("coordination contract: Memory Book tool names and affect owner agree with the companion preset", { skip: !(await memoryBookAvailable()) && "sibling dsh-memory-book checkout is not available" }, async () => {
  const memoryIndex = await import(new URL("../../dsh-memory-book/index.js", import.meta.url));
  const memoryAffect = await import(new URL("../../dsh-memory-book/memory-affect.js", import.meta.url));
  const memoryTools = new Set(memoryIndex.MEMORY_AGENT_TOOL_NAMES);
  for (const tool of COMPANION_CHAT_TOOLS) {
    if (tool === "companion_start_task") continue;
    assert.ok(memoryTools.has(tool), "companion allowlist references missing Memory Book tool: " + tool);
  }
  for (const destructive of ["memory_forget", "memory_restore", "memory_consolidate", "memory_lifecycle"]) {
    assert.equal(COMPANION_CHAT_TOOLS.includes(destructive), false, "companion chat must not expose " + destructive);
  }
  const presetId = companionPresetId("qa-coordination");
  assert.equal(presetId, COMPANION_PRESET_PREFIX + "qa-coordination");
  assert.equal(memoryAffect.ownerForAgentPreset(presetId), companionOwner("qa-coordination"), "affect owner derivation must match the companion's advertised owner");
});

test("coordination behavior: a companion-owned reply yields one semantic candidate, one relationship event and one Memory Book episode", { skip: !(await memoryBookAvailable()) && "sibling dsh-memory-book checkout is not available" }, async (t) => {
  const { createMemoryCore } = await import(new URL("../../dsh-memory-book/memory-core.js", import.meta.url));
  const { createPetMemoryProvider } = await import(new URL("../../dsh-memory-book/memory-provider.js", import.meta.url));
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "three-plugin-coordination-"));
  const book = createMemoryCore({ filePath: path.join(dir, "memories.json"), log: null });
  const presets = { async register(definition) { return async () => {}; }, async list() { return []; } };
  const controller = {
    async create() { return { sessionId: "session-coordination", agentPreset: "companion-main" }; },
    async prompt() { return { accepted: true }; },
    async state() { return { cursor: 0 }; },
    async wait() { return { reason: "idle", output: { records: [] }, state: { cursor: 1 } }; },
    async rename() { return {}; },
  };
  const llm = { async *stream() { yield { type: "text-delta", index: 0, text: "嗯嗯，记住啦。" }; yield { type: "finish", reason: { kind: "stop" } }; } };
  const services = { memoryBook: book, agentPresets: presets, sessionController: controller, llm, agentDefaultModel: { currentSelection() { return { provider: "test-provider", model: "test-model" }; } } };
  const ctx = { get(name) { return services[name] || null; }, logger: { info() {}, warn() {}, error() {} } };
  const companion = createCompanionCore({ ctx, filePath: path.join(dir, "companions.json") });
  t.after(async () => { await companion.dispose(); await fs.rm(dir, { recursive: true, force: true }); });
  await companion.saveCompanion({ id: "main", name: "大肥鱼", whisper: { enabled: true, minIntervalMs: 0 } });
  const whisper = await companion.whisper("main");
  const ownerReply = "我喜欢窗边的薄荷";
  await companion.chat("main", ownerReply, { replyToWhisperId: whisper.whisperId });
  // This is the exact contract dsh-pet now uses after a companion-generated reply.
  const provider = createPetMemoryProvider({ core: book });
  await provider.capture({ petId: "main", userText: ownerReply, replyText: "嗯嗯，记住啦。", ts: Date.now(), companionManagedMemory: true });
  const entries = await book.list({});
  const episodes = await book.listEpisodes({ petId: "main" });
  const candidates = entries.filter((entry) => entry.status === "candidate");
  const relationships = entries.filter((entry) => entry.kind === "event" && entry.scope === "pet:main" && entry.status === "active");
  assert.equal(episodes.length, 1, "the transcript episode remains available to pet recall and unified search");
  assert.equal(relationships.length, 1, "the whisper reply becomes one relationship event");
  assert.equal(candidates.length, 1, "the same preference must not be extracted twice into pet:main and user");
  assert.equal(candidates[0].scope, "user");
  assert.equal(candidates[0].status, "candidate");
  assert.match(candidates[0].text, /薄荷/);
  assert.equal(entries.some((entry) => entry.scope === "pet:main" && entry.status === "candidate"), false);
});