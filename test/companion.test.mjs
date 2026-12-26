import test from "node:test";
import assert from "node:assert/strict";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { apply, createCompanionCore, extractLatestAssistantText, COMPANION_CHAT_TOOLS, COMPANION_TASK_TOOL, API_VERSION, ROUTE } from "../index.js";
import { extractSessionTranscript, extractLegacyPetMessages, mergeTranscriptMessages, whisperReplyPrompt, extractWhisperReplyCandidates, extractExplicitWhisperReplyMemory } from "../companion-transcript.js";

function assistantRecord(seq, text) {
  return { type: "event", event: { type: "assistant/message", seq, data: { message: { role: "assistant", content: [{ type: "text", text }] } } } };
}

function fakeSessionController() {
  let counter = 0;
  const calls = [];
  const sessions = new Map();
  return {
    calls, sessions,
    async create(request) {
      calls.push({ type: "create", request });
      const sessionId = "session-test-" + (++counter);
      const preset = request.agentPreset || "standard";
      sessions.set(sessionId, { preset });
      return { sessionId, agentPreset: preset };
    },
    async prompt(request, signal) { calls.push({ type: "prompt", request }); return { accepted: true }; },
    async state(request, signal) { calls.push({ type: "state", request }); return { cursor: 10, active: false, running: false, queue: null, pendingInput: [] }; },
    async wait(request, signal) {
      calls.push({ type: "wait", request });
      return {
        reason: "idle",
        state: { cursor: 25, active: false, running: false, queue: null, pendingInput: [] },
        output: { records: [assistantRecord(22, "最新回复"), assistantRecord(15, "旧回复")], truncated: false },
      };
    },
    async rename(request) { calls.push({ type: "rename", request }); return { title: request.title, seq: 0 }; },
    async cancel(request) { calls.push({ type: "cancel", request }); return { accepted: true }; },
    async selectModel(request) {
      calls.push({ type: "selectModel", request });
      const selected = { provider: request.provider, model: request.model, ...(request.reasoningEffort === undefined ? {} : { reasoningEffort: request.reasoningEffort }) };
      const session = sessions.get(request.sessionId) || {};
      sessions.set(request.sessionId, { ...session, model: selected });
      return { selected };
    },
  };
}

function fakeAgentPresets() {
  const registered = [];
  const mounted = [];
  return {
    registered, mounted,
    async register(definition) {
      registered.push(definition);
      const dispose = async () => { dispose.disposed = true; };
      dispose.disposed = false;
      return dispose;
    },
    async mount(agentCtx, presetId) { mounted.push({ agentCtx, presetId }); return { id: presetId }; },
    async list() { return registered.map((item) => ({ id: item.id, name: item.name })); },
    presetForSession(session) { return session && session.presetId ? session.presetId : null; },
  };
}

function fakeAgents() {
  let counter = 0;
  const calls = [];
  return {
    calls,
    async create(options) {
      calls.push(options);
      const sessionId = "panel-test-" + (++counter);
      if (typeof options.setup === "function") await options.setup({}, { id: sessionId });
      return { agent: { id: sessionId }, async dispose() {} };
    },
  };
}

function fakeWorkspaceRegistry() {
  const archived = [];
  return {
    archived,
    async archiveSession(sessionId) { archived.push(sessionId); },
  };
}

function fakeLlm(fullText) {
  const streamCalls = [];
  return {
    streamCalls,
    async *stream(request) {
      streamCalls.push(request);
      yield { type: "text-delta", index: 0, text: fullText };
      yield { type: "finish", reason: { kind: "stop" } };
    },
  };
}

function makeHarness(options = {}) {
  const services = {
    sessionController: options.sessionController || fakeSessionController(),
    agentPresets: options.agentPresets || fakeAgentPresets(),
    ...(options.agents ? { agents: options.agents } : {}),
    ...(options.workspaceRegistry ? { workspaceRegistry: options.workspaceRegistry } : {}),
    llm: options.llm || fakeLlm("今天的风很适合发呆。"),
    agentDefaultModel: options.agentDefaultModel || { currentSelection() { return { provider: "test-provider", model: "test-model", reasoningEffort: "low" }; } },
    ...(options.memoryBook ? { memoryBook: options.memoryBook } : {}),
    ...(options.sessionQuery ? { sessionQuery: options.sessionQuery } : {}),
    ...(options.attachments ? { attachments: options.attachments } : {}),
  };
  const tools = new Map();
  const routes = [];
  const provided = {};
  const disposers = [];
  const ctx = {
    logger: { info() {}, warn() {}, error() {} },
    get(name) { if (Object.prototype.hasOwnProperty.call(provided, name)) return provided[name]; return services[name]; },
    provide(name, value) { provided[name] = value; },
    tools: { register(definition) { tools.set(definition.name, definition); return () => tools.delete(definition.name); } },
    webServer: { register(route) { routes.push(route); return () => {}; } },
    effect(fn) { const result = fn(); if (typeof result === "function") disposers.push(result); return result; },
  };
  return { ctx, services, tools, routes, provided, disposers };
}

async function setup(t, harnessOptions = {}, config = {}) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "dsh-companion-test-"));
  const harness = makeHarness(harnessOptions);
  const finalConfig = { ...config };
  if (finalConfig.petMemoryFile === "$DIR/dsh-pet/memory.json") finalConfig.petMemoryFile = path.join(dir, "dsh-pet", "memory.json");
  apply(harness.ctx, { storeFile: path.join(dir, "companions.json"), ...finalConfig });
  const core = harness.ctx.get("companion");
  t.after(async () => { await core.dispose(); for (const dispose of harness.disposers) { try { await dispose(); } catch {} } await fs.rm(dir, { recursive: true, force: true }); });
  return { ...harness, core, dir };
}

test("companion profiles validate, persist, update, and remove", async (t) => {
  const h = await setup(t, { agentPresets: undefined }, {});
  const created = await h.core.saveCompanion({
    id: "lan", name: "阿澜", description: "喜欢安静地陪着用户。", persona: "温柔、克制、偶尔有点冷幽默。",
    instructions: "回答尽量简短。", taskPreset: "standard", cwd: h.dir, whisper: { enabled: true, prompt: "说话像在耳边轻声说", maxChars: 50 },
  });
  assert.equal(created.created, true);
  assert.equal(created.companion.id, "lan");
  assert.equal(created.companion.presetId, "companion-lan");
  assert.equal(created.companion.owner, "persona:companion-lan");
  assert.equal(created.companion.whisper.maxChars, 50);
  assert.equal(created.companion.whisper.enabled, true);
  assert.equal(created.companion.visionModel, null);
  await assert.rejects(() => h.core.saveCompanion({ id: "lan", visionModel: { provider: "only-provider" } }), /visionModel\.provider and visionModel\.model/);
  await assert.rejects(() => h.core.saveCompanion({ id: "Bad ID", name: "x" }), /id must match/);
  await assert.rejects(() => h.core.saveCompanion({ id: "other", name: "x", whisper: { provider: "only-provider" } }), /provider and whisper\.model/);
  const listed = await h.core.listCompanions({ syncPresets: false });
  assert.equal(listed.companions.length, 1);
  assert.equal(listed.companions[0].persona, "温柔、克制、偶尔有点冷幽默。");
  const updated = await h.core.saveCompanion({ id: "lan", name: "阿澜二号", visionModel: { provider: "vision-provider", model: "vision-model" } });
  assert.equal(updated.created, false);
  assert.equal(updated.companion.persona, "温柔、克制、偶尔有点冷幽默。");
  assert.equal(updated.companion.name, "阿澜二号");
  assert.deepEqual(updated.companion.visionModel, { provider: "vision-provider", model: "vision-model" });
  const stored = JSON.parse(await fs.readFile(path.join(h.dir, "companions.json"), "utf8"));
  assert.equal(stored.version, API_VERSION);
  assert.equal(stored.companions[0].name, "阿澜二号");
  assert.deepEqual(stored.companions[0].visionModel, { provider: "vision-provider", model: "vision-model" });
  const otherContext = makeHarness();
  const reopened = createCompanionCore({ ctx: otherContext.ctx, filePath: path.join(h.dir, "companions.json") });
  assert.equal((await reopened.listCompanions({ syncPresets: false })).companions[0].name, "阿澜二号");
  assert.deepEqual((await reopened.getCompanion("lan")).companion.visionModel, { provider: "vision-provider", model: "vision-model" });
  await reopened.dispose();
  const cleared = await h.core.saveCompanion({ id: "lan", visionModel: null });
  assert.equal(cleared.companion.visionModel, null);
  const removed = await h.core.removeCompanion("lan");
  assert.equal(removed.removed, true);
  assert.equal((await h.core.listCompanions({ syncPresets: false })).companions.length, 0);
  await assert.rejects(() => h.core.getCompanion("lan"), /companion not found/);
});

test("chat registers a persona preset, reuses its session, and resets after a persona change", async (t) => {
  const presets = fakeAgentPresets();
  const h = await setup(t, { agentPresets: presets });
  await h.core.saveCompanion({ id: "mei", name: "小梅", description: "陪伴型角色", persona: "说话温暖，喜欢用短句。", taskPreset: "standard", cwd: h.dir });
  assert.equal(presets.registered.length, 1);
  const definition = presets.registered[0];
  assert.equal(definition.id, "companion-mei");
  assert.equal(definition.name, "小梅");
  const personaPlugin = definition.plugins.find((item) => item.name === "@deepseek-ai/dsh-persona");
  assert.match(personaPlugin.config.prefix, /小梅/);
  assert.match(personaPlugin.config.prefix, /说话温暖，喜欢用短句/);
  assert.match(personaPlugin.config.prefix, /companion_start_task/);
  const allow = definition.plugins.find((item) => item.name === "@deepseek-ai/dsh-tool-registry-native").config.allow;
  assert.deepEqual(allow, [...COMPANION_CHAT_TOOLS]);
  assert.ok(allow.includes("memory_agent_context"));
  assert.ok(allow.includes("memory_recall"));
  assert.ok(allow.includes("companion_start_task"));
  assert.equal(allow.includes("web_search"), false);
  assert.equal(allow.includes("web_fetch"), false);
  assert.equal(allow.includes("companion_manage"), false);
  const first = await h.core.chat("mei", "你好");
  assert.equal(first.accepted, true);
  assert.equal(first.createdSession, true);
  assert.equal(first.sessionId, "session-test-1");
  assert.equal(first.surface, "session");
  assert.equal(first.presetId, "companion-mei");
  assert.equal(first.owner, "persona:companion-mei");
  const second = await h.core.chat("mei", "再聊聊");
  assert.equal(second.sessionId, "session-test-1");
  assert.equal(second.createdSession, false);
  const creates = h.services.sessionController.calls.filter((call) => call.type === "create");
  assert.equal(creates.length, 1);
  assert.equal(creates[0].request.agentPreset, "companion-mei");
  assert.equal(creates[0].request.cwd, h.dir);
  const prompts = h.services.sessionController.calls.filter((call) => call.type === "prompt");
  assert.equal(prompts.length, 2);
  assert.equal(prompts[0].request.content[0].text, "你好");
  assert.equal(prompts[0].request.mode, "queue");
  assert.notEqual(prompts[0].request.requestId, prompts[1].request.requestId);
  await h.core.saveCompanion({ id: "mei", persona: "说话变得冷淡而精准。" });
  assert.equal((await h.core.getConversation("mei")).conversation, null);
  assert.equal(presets.registered.length, 2);
  assert.match(presets.registered[1].plugins.find((item) => item.name === "@deepseek-ai/dsh-persona").config.prefix, /冷淡而精准/);
  const third = await h.core.chat("mei", "重新开始");
  assert.equal(third.createdSession, true);
  assert.equal(third.sessionId, "session-test-2");
});


test("daily chat uses a persistent panel-only side thread while work tasks open ordinary sessions", async (t) => {
  const agents = fakeAgents();
  const presets = fakeAgentPresets();
  const controller = fakeSessionController();
  const registry = fakeWorkspaceRegistry();
  const h = await setup(t, { agents, agentPresets: presets, sessionController: controller, workspaceRegistry: registry });
  await h.core.saveCompanion({ id: "mei", name: "小梅", persona: "陪伴型角色", taskPreset: "standard", cwd: h.dir });
  const first = await h.core.chat("mei", "今天有点累。");
  assert.equal(first.accepted, true);
  assert.equal(first.createdSession, true);
  assert.equal(first.surface, "panel");
  assert.equal(first.sessionId, "panel-test-1");
  assert.equal(agents.calls.length, 1);
  const options = agents.calls[0];
  assert.equal(options.meta.origin, "side");
  assert.equal(options.meta.agentPreset, "companion-mei");
  assert.equal(options.meta.cwd, h.dir);
  assert.equal(options.meta.parentSession, undefined);
  assert.equal(typeof options.agentOptions.provider, "string");
  assert.equal(options.agentOptions.reasoningEffort, "low");
  assert.deepEqual(presets.mounted.map((item) => item.presetId), ["companion-mei"]);
  assert.equal(controller.calls.filter((call) => call.type === "create").length, 0);
  const prompts = controller.calls.filter((call) => call.type === "prompt");
  assert.equal(prompts.length, 1);
  assert.equal(prompts[0].request.sessionId, "panel-test-1");
  assert.equal((await h.core.getConversation("mei")).conversation.surface, "panel");
  const second = await h.core.chat("mei", "再陪我聊一会儿。");
  assert.equal(second.sessionId, "panel-test-1");
  assert.equal(second.createdSession, false);
  assert.equal(agents.calls.length, 1);
  assert.equal(controller.calls.filter((call) => call.type === "create").length, 0);
  const task = await h.core.createTask({ companionId: "mei", task: "帮我检查工作区并修复测试", title: "修复测试" });
  assert.equal(task.sessionId, "session-test-1");
  const creates = controller.calls.filter((call) => call.type === "create");
  assert.equal(creates.length, 1);
  assert.equal(creates[0].request.agentPreset, "standard");
  assert.equal(creates[0].request.cwd, h.dir);
  assert.equal(agents.calls.length, 1);
  assert.deepEqual(registry.archived, []);
  assert.equal(h.core.getLoadedState().tasks[0].sessionId, "session-test-1");
  const transcript = await h.core.getTranscript({ companionId: "mei" });
  assert.equal(transcript.conversation.surface, "panel");
  assert.equal(transcript.sessions[0].sessionId, "panel-test-1");
  const taskTool = h.tools.get(COMPANION_TASK_TOOL);
  assert.match(taskTool.description, /only when the owner explicitly asks/);
  assert.match(taskTool.description, /Do not call for casual conversation/);
  assert.match(presets.registered[0].plugins.find((item) => item.name === "@deepseek-ai/dsh-persona").config.prefix, /不要为此调用 companion_start_task/);
  assert.match(presets.registered[0].plugins.find((item) => item.name === "@deepseek-ai/dsh-persona").config.prefix, /请求含糊时先用一句话确认/);
});

test("daily chat follows the latest DSH default model even on an existing companion thread", async (t) => {
  const agents = fakeAgents();
  const presets = fakeAgentPresets();
  const controller = fakeSessionController();
  let selection = { provider: "provider-a", model: "model-a", reasoningEffort: "low" };
  const h = await setup(t, {
    agents, agentPresets: presets, sessionController: controller,
    agentDefaultModel: { currentSelection() { return selection; } },
  });
  await h.core.saveCompanion({ id: "mei", name: "小梅", persona: "陪伴型角色", taskPreset: "standard", cwd: h.dir });
  const first = await h.core.chatAndWait("mei", "你好", { timeoutMs: 5000 });
  assert.equal(first.sessionId, "panel-test-1");
  assert.equal(first.createdSession, true);
  assert.equal(agents.calls.length, 1);
  assert.deepEqual({ provider: agents.calls[0].agentOptions.provider, model: agents.calls[0].agentOptions.model, reasoningEffort: agents.calls[0].agentOptions.reasoningEffort }, selection);
  let applied = controller.calls.filter((call) => call.type === "selectModel");
  assert.equal(applied.length, 1);
  assert.deepEqual(applied[0].request, { sessionId: "panel-test-1", ...selection });

  selection = { provider: "provider-b", model: "model-b", reasoningEffort: "high" };
  const second = await h.core.chatAndWait("mei", "换个模型继续聊", { timeoutMs: 5000 });
  assert.equal(second.sessionId, "panel-test-1", "the existing companion thread is reused");
  assert.equal(second.createdSession, false);
  assert.equal(agents.calls.length, 1, "following the default model does not create another thread");
  applied = controller.calls.filter((call) => call.type === "selectModel");
  assert.equal(applied.length, 2);
  assert.deepEqual(applied.at(-1).request, { sessionId: "panel-test-1", ...selection });
  const lastPromptIndex = controller.calls.findLastIndex((call) => call.type === "prompt");
  assert.ok(controller.calls.indexOf(applied.at(-1)) < lastPromptIndex, "the new model is selected before the message is sent");

  selection = { provider: "provider-c", model: "model-c" };
  await h.core.chat("mei", "不带思考档位也可以跟随");
  applied = controller.calls.filter((call) => call.type === "selectModel");
  assert.deepEqual(applied.at(-1).request, { sessionId: "panel-test-1", provider: "provider-c", model: "model-c" });
});

test("an unavailable latest model does not block daily chat on the existing thread", async (t) => {
  const agents = fakeAgents();
  const controller = fakeSessionController();
  controller.selectModel = async (request) => {
    controller.calls.push({ type: "selectModel", request });
    throw new Error("session/model-unavailable");
  };
  const h = await setup(t, { agents, sessionController: controller });
  await h.core.saveCompanion({ id: "mei", name: "小梅", persona: "陪伴型角色", cwd: h.dir });
  const result = await h.core.chatAndWait("mei", "还能说话吗", { timeoutMs: 5000 });
  assert.equal(result.ok, true);
  assert.equal(result.reply, "最新回复");
  assert.equal(controller.calls.filter((call) => call.type === "selectModel").length, 1);
  assert.ok(controller.calls.filter((call) => call.type === "prompt").length >= 1);
});

test("legacy top-level daily chat migrates to hidden history and the old source is archived", async (t) => {
  const agents = fakeAgents();
  const controller = fakeSessionController();
  controller.forkSession = async (sourceId, plan) => {
    controller.calls.push({ type: "forkSession", sourceId });
    const chosen = await plan({ header: { id: sourceId } });
    assert.deepEqual(chosen.meta, { origin: "side", parentSession: sourceId });
    assert.equal(chosen.cut.kind, "latest-completed-turn");
    return { sessionId: "session-hidden-fork-1" };
  };
  const registry = fakeWorkspaceRegistry();
  const h = await setup(t, { agents, sessionController: controller, workspaceRegistry: registry });
  await h.core.saveCompanion({ id: "mei", name: "小梅", persona: "陪伴型角色", cwd: h.dir });
  const state = h.core.getLoadedState();
  state.conversations.mei = { sessionId: "session-legacy-1", presetId: "companion-mei", createdAt: 100 };
  const result = await h.core.chat("mei", "继续刚才的话题。");
  assert.equal(result.createdSession, true);
  assert.equal(result.surface, "panel");
  assert.equal(result.sessionId, "session-hidden-fork-1");
  assert.equal(controller.calls.filter((call) => call.type === "forkSession").length, 1);
  assert.equal(agents.calls.length, 0);
  assert.deepEqual(registry.archived, ["session-legacy-1"]);
  assert.equal(state.conversationHistory.mei, undefined);
  const conversation = (await h.core.getConversation("mei")).conversation;
  assert.equal(conversation.surface, "panel");
  assert.equal(conversation.parentSessionId, "session-legacy-1");
  const prompt = controller.calls.find((call) => call.type === "prompt");
  assert.equal(prompt.request.sessionId, "session-hidden-fork-1");
});

test("legacy chat migration falls back to a blank hidden thread without losing its visible history", async (t) => {
  const agents = fakeAgents();
  const controller = fakeSessionController();
  controller.forkSession = async () => { throw new Error("session/fork-unavailable"); };
  const registry = fakeWorkspaceRegistry();
  const h = await setup(t, { agents, sessionController: controller, workspaceRegistry: registry });
  await h.core.saveCompanion({ id: "mei", name: "小梅", persona: "陪伴型角色", cwd: h.dir });
  const state = h.core.getLoadedState();
  state.conversations.mei = { sessionId: "session-legacy-1", presetId: "companion-mei", createdAt: 100 };
  const result = await h.core.chat("mei", "我们继续。");
  assert.equal(result.createdSession, true);
  assert.equal(result.surface, "panel");
  assert.equal(result.sessionId, "panel-test-1");
  assert.equal(agents.calls.length, 1);
  assert.equal(agents.calls[0].meta.origin, "side");
  assert.equal(agents.calls[0].meta.parentSession, "session-legacy-1");
  assert.equal(state.conversationHistory.mei.length, 1);
  assert.equal(state.conversationHistory.mei[0].sessionId, "session-legacy-1");
  assert.deepEqual(registry.archived, ["session-legacy-1"]);
  const transcript = await h.core.getTranscript({ companionId: "mei" });
  assert.deepEqual(transcript.sessions.map((item) => item.sessionId), ["session-legacy-1", "panel-test-1"]);
});

test("starting a new daily conversation replaces the hidden thread and archives it only in companion history", async (t) => {
  const agents = fakeAgents();
  const controller = fakeSessionController();
  const registry = fakeWorkspaceRegistry();
  const h = await setup(t, { agents, sessionController: controller, workspaceRegistry: registry });
  await h.core.saveCompanion({ id: "mei", name: "小梅", persona: "陪伴型角色", cwd: h.dir });
  assert.equal((await h.core.chat("mei", "第一段对话")).sessionId, "panel-test-1");
  const reset = await h.core.resetConversation("mei");
  assert.equal(reset.reset, true);
  assert.deepEqual(registry.archived, []);
  assert.equal(h.core.getLoadedState().conversationHistory.mei[0].sessionId, "panel-test-1");
  assert.equal(h.core.getLoadedState().conversationHistory.mei[0].surface, "panel");
  const next = await h.core.chat("mei", "第二段对话");
  assert.equal(next.createdSession, true);
  assert.equal(next.sessionId, "panel-test-2");
  assert.equal(next.surface, "panel");
  assert.equal(agents.calls.length, 2);
  assert.equal(controller.calls.filter((call) => call.type === "create").length, 0);
});

test("createTask starts independent sessions and the companion_start_task tool uses the same service", async (t) => {
  const h = await setup(t);
  await h.core.saveCompanion({ id: "mei", name: "小梅", persona: "陪伴型角色", taskPreset: "standard", cwd: h.dir });
  const created = await h.core.createTask({ companionId: "mei", task: "修复测试并汇总结果", title: "修复测试", preset: "standard" });
  assert.equal(created.ok, true);
  assert.equal(created.preset, "standard");
  assert.equal(created.companionId, "mei");
  assert.equal(created.title, "修复测试");
  const creates = h.services.sessionController.calls.filter((call) => call.type === "create");
  assert.equal(creates.length, 1);
  assert.equal(creates[0].request.agentPreset, "standard");
  assert.equal(creates[0].request.cwd, h.dir);
  assert.ok(h.services.sessionController.calls.some((call) => call.type === "rename" && call.request.title === "修复测试"));
  const prompt = h.services.sessionController.calls.find((call) => call.type === "prompt");
  assert.equal(prompt.request.content[0].text, "修复测试并汇总结果");
  const tasks = await h.core.listTasks({ companionId: "mei" });
  assert.equal(tasks.tasks.length, 1);
  assert.equal(tasks.tasks[0].sessionId, created.sessionId);
  const tool = h.tools.get(COMPANION_TASK_TOOL);
  assert.ok(tool);
  const result = await tool.execute({ task: "第二个任务", companionId: "mei", title: "第二个任务", preset: "standard" }, { agent: { session: { id: "session-test-1" } } });
  assert.match(result, /Started task session session-test-2/);
  assert.match(result, /preset standard/);
  assert.equal((await h.core.listTasks()).tasks.length, 2);
  assert.ok(h.services.sessionController.calls.some((call) => call.type === "prompt" && call.request.content[0].text === "第二个任务"));
});

test("task and chat sessions use the calling session cwd when no profile cwd is set", async (t) => {
  const h = await setup(t);
  await h.core.saveCompanion({ id: "nocwd", name: "无目录", persona: "测试角色。" });
  const tool = h.tools.get(COMPANION_TASK_TOOL);
  const result = await tool.execute({ task: "检查工作区", companionId: "nocwd", preset: "standard" }, { agent: { session: { id: "session-test-1", header: { cwd: h.dir } } } });
  assert.match(result, /Started task session/);
  const create = h.services.sessionController.calls.find((call) => call.type === "create");
  assert.equal(create.request.cwd, h.dir);
  await h.core.saveCompanion({ id: "chatcwd", name: "聊天目录", persona: "测试角色。" });
  const chat = await h.core.chat("chatcwd", "你好", { cwd: h.dir });
  assert.equal(chat.createdSession, true);
  const chatCreate = h.services.sessionController.calls.filter((call) => call.type === "create").pop();
  assert.equal(chatCreate.request.cwd, h.dir);
});

test("chatAndWait waits after the pre-prompt cursor and extracts the newest assistant text", async (t) => {
  const h = await setup(t);
  await h.core.saveCompanion({ id: "mei", name: "小梅", persona: "陪伴型角色" });
  const result = await h.core.chatAndWait("mei", "在吗", { timeoutMs: 5000 });
  assert.equal(result.reply, "最新回复");
  assert.equal(result.reason, "idle");
  assert.equal(result.timedOut, false);
  assert.equal(result.createdSession, true);
  const waits = h.services.sessionController.calls.filter((call) => call.type === "wait");
  assert.equal(waits.length, 1);
  assert.equal(waits[0].request.afterSeq, 10);
  assert.equal(waits[0].request.timeoutMs, 5000);
  assert.equal(waits[0].request.maxMessages, 20);
  assert.equal(extractLatestAssistantText([assistantRecord(1, "a"), assistantRecord(7, "b")]), "b");
  assert.equal(extractLatestAssistantText([assistantRecord(7, "b"), assistantRecord(1, "a")]), "b");
});

test("chatAndWait reports a timeout without inventing a reply", async (t) => {
  const controller = fakeSessionController();
  controller.wait = async (request) => { controller.calls.push({ type: "wait", request }); return { reason: "timeout", state: { cursor: 10, active: true, running: true, queue: null, pendingInput: [] }, output: { records: [], truncated: false } }; };
  const h = await setup(t, { sessionController: controller });
  await h.core.saveCompanion({ id: "mei", name: "小梅" });
  const result = await h.core.chatAndWait("mei", "在吗", { timeoutMs: 1000 });
  assert.equal(result.reply, "");
  assert.equal(result.timedOut, true);
  assert.equal(result.reason, "timeout");
});

test("whisper is disabled by default, uses the default or explicit model, and clips output", async (t) => {
  const llm = fakeLlm("这是一句很长很长的碎碎念，用来确认接口会按上限裁剪输出，不会把长文整段塞回给前端。");
  llm.resolveModelInfo = async () => ({ reasoning: { efforts: [{ id: "off" }, { id: "low" }] } });
  const h = await setup(t, { llm, agentDefaultModel: { currentSelection() { return { provider: "test-provider", model: "test-model" }; } } });
  await h.core.saveCompanion({ id: "mei", name: "小梅", persona: "温柔、有点困。" });
  const skipped = await h.core.whisper("mei");
  assert.equal(skipped.skipped, true);
  assert.equal(skipped.reason, "disabled");
  await h.core.saveCompanion({ id: "mei", whisper: { enabled: true, prompt: "说话轻一点", maxChars: 20, minIntervalMs: 0 } });
  const generated = await h.core.whisper("mei", { context: "窗外在下雨。" });
  assert.equal(generated.ok, true);
  assert.equal(generated.text.length, 20);
  assert.ok(generated.text.endsWith("…"));
  assert.equal(generated.provider, "test-provider");
  assert.equal(generated.model, "test-model");
  const request = llm.streamCalls[0];
  assert.match(request.system, /小梅/);
  assert.match(request.system, /说话轻一点/);
  assert.match(request.messages[0].content[0].text, /窗外在下雨/);
  assert.equal(request.maxTokens, undefined, "reasoning models must not have their visible reply truncated by a tiny token budget");
  assert.equal(request.reasoningEffort, "off", "thinking is disabled only when the model advertises that capability");
  assert.equal(request.sessionId, "dsh-companion");
  assert.equal(request.purpose, "companion-whisper");
  assert.equal(request.temperature, 1);
  assert.ok(request.signal instanceof AbortSignal);
  await h.core.saveCompanion({ id: "mei", whisper: { provider: "custom-provider", model: "small-model", reasoningEffort: "low" } });
  const explicit = await h.core.whisper("mei");
  assert.equal(explicit.provider, "custom-provider");
  assert.equal(explicit.model, "small-model");
  assert.equal(llm.streamCalls[1].reasoningEffort, "low");
  await h.core.saveCompanion({ id: "mei", whisper: { minIntervalMs: 100000 } });
  const throttled = await h.core.whisper("mei");
  assert.equal(throttled.skipped, true);
  assert.equal(throttled.reason, "throttled");
});


test("whisper cancellation and stream errors become LLM_FAILED without stale throttles or records", async (t) => {
  let mode = "hang";
  let calls = 0;
  const llm = {
    async *stream(request) {
      calls += 1;
      if (mode === "hang") {
        await new Promise((resolve) => { if (request.signal.aborted) resolve(); else request.signal.addEventListener("abort", resolve, { once: true }); });
        yield { type: "finish", reason: { kind: "aborted" } };
        return;
      }
      if (mode === "error") { yield { type: "finish", reason: { kind: "error", failure: new Error("provider unavailable") } }; return; }
      yield { type: "text-delta", index: 0, text: "重新来啦" };
      yield { type: "finish", reason: { kind: "stop" } };
    },
  };
  const h = await setup(t, { llm });
  await h.core.saveCompanion({ id: "mei", name: "小梅", whisper: { enabled: true, minIntervalMs: 60000 } });
  const abort = new AbortController();
  setTimeout(() => abort.abort(), 25);
  await assert.rejects(() => h.core.whisper("mei", { signal: abort.signal }), (error) => error.code === "LLM_FAILED" && /whisper generation failed/.test(error.message));
  assert.equal(calls, 1);
  assert.equal(h.core.getLoadedState().whispers.length, 0, "cancelled generation is not recorded as a whisper");
  mode = "error";
  await assert.rejects(() => h.core.whisper("mei"), (error) => error.code === "LLM_FAILED" && /provider unavailable/.test(error.message));
  assert.equal(h.core.getLoadedState().whispers.length, 0);
  mode = "ok";
  const recovered = await h.core.whisper("mei");
  assert.equal(recovered.ok, true, "failures do not consume the throttle or leave the serial gate stuck");
  assert.equal(recovered.text, "重新来啦");
  assert.equal(calls, 3);
});

test("whisper defaults to a 60s cooldown and serializes concurrent calls", async (t) => {
  let active = 0;
  let maxActive = 0;
  let calls = 0;
  const llm = {
    async *stream() {
      calls += 1;
      active += 1;
      maxActive = Math.max(maxActive, active);
      try {
        await new Promise((resolve) => setTimeout(resolve, 30));
        yield { type: "text-delta", index: 0, text: "想你啦" };
        yield { type: "finish", reason: { kind: "stop" } };
      } finally { active -= 1; }
    },
  };
  const h = await setup(t, { llm });
  const saved = await h.core.saveCompanion({ id: "mei", name: "小梅" });
  assert.equal(saved.companion.whisper.minIntervalMs, 60000);
  await h.core.saveCompanion({ id: "mei", whisper: { enabled: true } });
  const results = await Promise.all([h.core.whisper("mei"), h.core.whisper("mei"), h.core.whisper("mei")]);
  assert.equal(calls, 1);
  assert.equal(results.filter((item) => item.ok && !item.skipped).length, 1);
  assert.equal(results.filter((item) => item.skipped && item.reason === "throttled").length, 2);
  assert.equal(maxActive, 1);
});

test("concurrent chats for one companion open only one conversation session", async (t) => {
  const controller = fakeSessionController();
  const originalCreate = controller.create;
  controller.create = async (request) => { await new Promise((resolve) => setTimeout(resolve, 10)); return originalCreate(request); };
  const h = await setup(t, { sessionController: controller });
  await h.core.saveCompanion({ id: "mei", name: "小梅", persona: "测试角色。" });
  const results = await Promise.all([h.core.chat("mei", "一"), h.core.chat("mei", "二"), h.core.chat("mei", "三")]);
  assert.equal(new Set(results.map((item) => item.sessionId)).size, 1);
  assert.equal(controller.calls.filter((call) => call.type === "create").length, 1);
  assert.equal(controller.calls.filter((call) => call.type === "prompt").length, 3);
});

test("companion_start_task cannot choose a task preset or cwd from the model", async (t) => {
  const h = await setup(t);
  await h.core.saveCompanion({ id: "mei", name: "小梅", persona: "测试角色。", taskPreset: "standard", cwd: h.dir });
  const tool = h.tools.get(COMPANION_TASK_TOOL);
  assert.equal(Object.prototype.hasOwnProperty.call(tool.parameters.properties, "preset"), false);
  assert.equal(Object.prototype.hasOwnProperty.call(tool.parameters.properties, "cwd"), false);
  assert.equal(COMPANION_CHAT_TOOLS.includes("companion_manage"), false);
  await tool.execute({ task: "安全边界测试", companionId: "mei", preset: "evil-preset", cwd: "C:\\Windows" }, { agent: { session: { header: { cwd: "C:\\should-not-be-used" } } } });
  const create = h.services.sessionController.calls.find((call) => call.type === "create");
  assert.equal(create.request.agentPreset, "standard");
  assert.equal(create.request.cwd, h.dir);
});

function fakeRequest(payload) {
  const data = JSON.stringify(payload);
  return { method: "POST", url: ROUTE, headers: { "content-type": "application/json" }, async *[Symbol.asyncIterator]() { yield Buffer.from(data); } };
}

test("the HTTP route requires JSON content type and still rejects non-POST", async (t) => {
  const h = await setup(t);
  const route = h.routes.find((item) => item.path === ROUTE);
  const response = fakeResponse();
  const req = { method: "POST", url: ROUTE, headers: { "content-type": "text/plain" }, async *[Symbol.asyncIterator]() { yield Buffer.from(JSON.stringify({ action: "health" })); } };
  await route.handler(req, response);
  assert.equal(response.statusCode, 415);
  assert.equal(JSON.parse(response.body).ok, false);
  const getResponse = fakeResponse();
  await route.handler({ method: "GET", url: ROUTE, headers: {} }, getResponse);
  assert.equal(getResponse.statusCode, 405);
});

function fakeResponse() {
  const headers = {};
  return { statusCode: 0, writableEnded: false, headers, setHeader(key, value) { headers[key] = value; }, end(chunk) { this.body = chunk; this.writableEnded = true; } };
}

test("the authenticated-compatible HTTP route exposes every external port action", async (t) => {
  const h = await setup(t);
  await h.core.saveCompanion({ id: "mei", name: "小梅", persona: "陪伴型角色" });
  const admin = h.tools.get("companion_manage");
  assert.ok(admin);
  const adminList = JSON.parse(await admin.execute({ action: "listCompanions" }));
  assert.equal(adminList.companions[0].id, "mei");
  const route = h.routes.find((item) => item.path === ROUTE);
  assert.ok(route);
  assert.equal(route.kind, "prefix");
  async function call(payload) { const req = fakeRequest(payload); const res = fakeResponse(); await route.handler(req, res); return { status: res.statusCode, body: JSON.parse(res.body), headers: res.headers }; }
  const health = await call({ action: "health" });
  assert.equal(health.status, 200);
  assert.equal(health.body.ok, true);
  assert.equal(health.body.name, "dsh-companion");
  const listed = await call({ action: "listCompanions" });
  assert.equal(listed.body.companions.length, 1);
  const chat = await call({ action: "chat", companionId: "mei", text: "你好" });
  assert.equal(chat.status, 200);
  assert.equal(chat.body.sessionId, "session-test-1");
  const missing = await call({ action: "getCompanion", id: "nobody" });
  assert.equal(missing.status, 404);
  assert.equal(missing.body.code, "NOT_FOUND");
  const invalid = await call({ action: "wat" });
  assert.equal(invalid.status, 400);
  assert.equal(invalid.body.code, "INVALID");
  const missingBody = fakeResponse();
  await route.handler({ method: "GET", url: ROUTE }, fakeResponse());
  assert.equal((await call({ action: "listTasks" })).body.tasks.length, 0);
});
test("whisper instruction replaces the default prompt for dream talk", async (t) => {
  const llm = fakeLlm("梦里也要记得喝水。");
  const h = await setup(t, { llm });
  await h.core.saveCompanion({ id: "mei", name: "小梅", persona: "温柔、有点困。", whisper: { enabled: true, minIntervalMs: 0 } });
  const result = await h.core.whisper("mei", { instruction: "你正在睡觉，含糊地说一句梦话。" });
  assert.equal(result.ok, true);
  const request = llm.streamCalls[0];
  assert.match(request.system, /按给出的要求/);
  assert.match(request.messages[0].content[0].text, /梦话/);
  assert.doesNotMatch(request.messages[0].content[0].text, /请说一句此刻的碎碎念/);
});

const TEST_IMAGE = { attachmentId: "sha256:" + "a".repeat(64), mediaType: "image/png", bytes: 123, width: 10, height: 20 };

function fakeMemoryBook() {
  let counter = 0;
  const remembered = [];
  return {
    remembered,
    async remember(input) { remembered.push({ ...input, id: "mem_test_" + (++counter) }); return { entry: { id: "mem_test_" + counter }, created: true }; },
  };
}

test("transcript projection keeps real user text/images and assistant text, but hides reminders and tool-only turns", () => {
  const events = [
    { type: "user/message", seq: 1, time: 100, data: { source: { kind: "user" }, content: [{ type: "text", text: "看看这张图" }, { type: "image", attachment: TEST_IMAGE }] } },
    { type: "user/message", seq: 2, time: 101, data: { source: { kind: "latest-reminder" }, content: [{ type: "text", text: "<system-reminder>private</system-reminder>" }] } },
    { type: "assistant/message", seq: 3, time: 110, data: { message: { content: [{ type: "text", text: "看到了" }, { type: "reasoning", text: "hidden chain" }] } } },
    { type: "assistant/message", seq: 4, time: 120, data: { message: { content: [{ type: "tool-call", name: "memory_recall" }] } } },
  ];
  const messages = extractSessionTranscript("s1", events);
  assert.equal(messages.length, 2);
  assert.equal(messages[0].role, "user");
  assert.equal(messages[0].text, "看看这张图");
  assert.equal(messages[0].images[0].attachmentId, TEST_IMAGE.attachmentId);
  assert.equal(messages[1].role, "assistant");
  assert.equal(messages[1].text, "看到了");
  assert.doesNotMatch(JSON.stringify(messages), /system-reminder|hidden chain|memory_recall/);
});

test("legacy projection is bounded by the first canonical session and keeps user images", () => {
  const memory = { main: { mei: { messages: [
    { role: "user", content: "旧问题", ts: 10, image: TEST_IMAGE },
    { role: "assistant", content: "旧回答", ts: 10 },
    { role: "user", content: "已桥接的新问题", ts: 50 },
    { role: "assistant", content: "已桥接的新回答", ts: 50 },
  ] } } };
  const legacy = extractLegacyPetMessages(memory, "mei", 40);
  assert.equal(legacy.length, 2);
  assert.equal(legacy[0].text, "旧问题");
  assert.equal(legacy[0].images[0].attachmentId, TEST_IMAGE.attachmentId);
  assert.equal(legacy[1].text, "旧回答");
  assert.ok(legacy.every((item) => item.source === "legacy"));
});

test("whisper reply projection replaces the internal context prefix with the owner original words", () => {
  const prompt = whisperReplyPrompt("今晚有点想你", "我也想你");
  const canonical = [{ id: "s1:5", role: "user", text: prompt, ts: 500, source: "session" }];
  const whispers = [{ id: "w1", companionId: "mei", text: "今晚有点想你", status: "answered", createdAt: 100, replyText: "我也想你", replyPrompt: prompt, memoryIds: ["m1"] }];
  const merged = mergeTranscriptMessages({ companionId: "mei", canonical, whispers, legacy: [] });
  assert.equal(merged.length, 2);
  assert.equal(merged[0].role, "whisper");
  assert.equal(merged[1].text, "我也想你");
  assert.equal(merged[1].replyToWhisperId, "w1");
  assert.doesNotMatch(merged[1].text, /片刻前说过/);
  assert.deepEqual(extractWhisperReplyCandidates("我喜欢猫，今晚早点睡"), [{ text: "用户喜欢猫", kind: "preference" }]);
  assert.deepEqual(extractWhisperReplyCandidates("哈哈"), []);
  assert.equal(extractExplicitWhisperReplyMemory("记住，我对花生过敏"), "我对花生过敏");
});

test("getTranscript reads canonical DSH events, archived sessions and labelled legacy pet history", async (t) => {
  const sq = { events: new Map(), async readSession(id) { const events = this.events.get(id); if (!events) throw new Error("missing session"); return { session: { id }, events }; } };
  const h = await setup(t, { sessionQuery: sq }, { petMemoryFile: "$DIR/dsh-pet/memory.json" });
  await h.core.saveCompanion({ id: "mei", name: "小梅", persona: "温柔。" });
  const first = await h.core.chat("mei", "你好");
  const boundary = (await h.core.getConversation("mei")).conversation.createdAt;
  await fs.mkdir(path.join(h.dir, "dsh-pet"), { recursive: true });
  await fs.writeFile(path.join(h.dir, "dsh-pet", "memory.json"), JSON.stringify({ main: { mei: { messages: [
    { role: "user", content: "旧问题", ts: boundary - 1000 }, { role: "assistant", content: "旧回答", ts: boundary - 1000 },
    { role: "user", content: "桥接镜像", ts: boundary + 1000 }, { role: "assistant", content: "桥接回答", ts: boundary + 1000 },
  ] } } }));
  sq.events.set(first.sessionId, [
    { type: "user/message", seq: 1, time: 500, data: { source: { kind: "user" }, content: [{ type: "text", text: "你好" }] } },
    { type: "assistant/message", seq: 2, time: 600, data: { message: { content: [{ type: "text", text: "你好呀" }] } } },
  ]);
  let page = await h.core.getTranscript({ companionId: "mei", limit: 100 });
  assert.deepEqual(page.sessions.map((s) => s.sessionId), [first.sessionId]);
  assert.ok(page.messages.some((m) => m.id === first.sessionId + ":1"));
  assert.ok(page.messages.some((m) => m.id === first.sessionId + ":2"));
  assert.ok(page.messages.some((m) => m.source === "legacy" && m.text === "旧问题"));
  assert.equal(page.sources.canonical, 2);
  assert.equal(page.sources.legacy, 2);
  await h.core.resetConversation("mei");
  page = await h.core.getTranscript({ companionId: "mei", limit: 1 });
  assert.equal(page.sessions.length, 1);
  assert.equal(page.hasMore, true);
  assert.equal(page.messages.length, 1);
  assert.ok(page.olderCursor > 0);
  const older = await h.core.getTranscript({ companionId: "mei", limit: 100, before: page.olderCursor });
  assert.equal(older.messages.length, 3);
  assert.ok(older.messages.some((m) => m.id === first.sessionId + ":1"));
});

test("a reply inside the window binds to the whisper, records a pet-scoped relationship event and only extracts candidates from owner words", async (t) => {
  const memoryBook = fakeMemoryBook();
  const llm = fakeLlm("今晚有点想让你多陪我说说话。");
  const h = await setup(t, { memoryBook, llm });
  await h.core.saveCompanion({ id: "mei", name: "小梅", whisper: { enabled: true, minIntervalMs: 0 } });
  const generated = await h.core.whisper("mei");
  assert.equal(generated.status, "awaiting");
  assert.ok(generated.expiresAt > generated.generatedAt);
  const reply = await h.core.chatAndWait("mei", "我喜欢猫，今晚早点睡", { timeoutMs: 5000 });
  assert.equal(reply.replyToWhisperId, generated.whisperId);
  const request = h.services.sessionController.calls.filter((call) => call.type === "prompt").at(-1).request;
  assert.match(request.content[0].text, /今晚有点想让你多陪我说说话/);
  assert.match(request.content[0].text, /我喜欢猫，今晚早点睡/);
  const record = h.core.getLoadedState().whispers.find((w) => w.id === generated.whisperId);
  assert.equal(record.status, "answered");
  assert.equal(record.replyText, "我喜欢猫，今晚早点睡");
  assert.equal(record.replyPrompt, request.content[0].text);
  assert.equal(record.memoryIds.length, 2);
  const relation = memoryBook.remembered.find((m) => m.kind === "event");
  assert.equal(relation.status, "active");
  assert.equal(relation.scope, "pet:mei");
  assert.match(relation.text, /小梅小声说：“今晚有点想让你多陪我说说话。”/);
  assert.match(relation.text, /主人回应：“我喜欢猫，今晚早点睡。”/);
  assert.deepEqual(relation.evidence.map((e) => e.source).sort(), ["companion-reply", "companion-whisper"]);
  assert.equal(relation.evidence.some((e) => /喜欢猫/.test(e.quote) && e.source === "companion-whisper"), false);
  const candidate = memoryBook.remembered.find((m) => m.kind === "preference" && m.status === "candidate");
  assert.equal(candidate.scope, "user");
  assert.equal(candidate.text, "用户喜欢猫");
  assert.equal(memoryBook.remembered.length, 2);
});


test("new whispers keep earlier awaiting chances for their full reply window, bounded to six", async (t) => {
  const h = await setup(t, { llm: fakeLlm("慢慢来，我在听。") });
  await h.core.saveCompanion({ id: "mei", name: "小梅", whisper: { enabled: true, minIntervalMs: 0, replyWindowMs: 900000 } });
  const generated = [];
  for (let i = 0; i < 7; i += 1) generated.push(await h.core.whisper("mei"));
  const state = h.core.getLoadedState();
  const awaiting = state.whispers.filter((item) => item.status === "awaiting");
  assert.equal(awaiting.length, 6, "the awaiting burst is capped at six");
  assert.equal(state.whispers.find((item) => item.id === generated[0].whisperId).status, "expired", "only overflow beyond the cap expires the oldest");
  for (let i = 1; i < generated.length; i += 1) {
    const record = state.whispers.find((item) => item.id === generated[i].whisperId);
    assert.equal(record.status, "awaiting");
    assert.equal(record.expiresAt, record.createdAt + 900000, "a later whisper does not shorten the reply window");
  }
});

test("an owner can choose an older awaiting whisper, and one accepted reply consumes the rest of the burst", async (t) => {
  const memoryBook = fakeMemoryBook();
  const h = await setup(t, { memoryBook, llm: fakeLlm("今晚有点想让你多陪我说说话。") });
  await h.core.saveCompanion({ id: "mei", name: "小梅", whisper: { enabled: true, minIntervalMs: 0, replyWindowMs: 900000 } });
  const first = await h.core.whisper("mei");
  const second = await h.core.whisper("mei");
  const third = await h.core.whisper("mei");
  const state = h.core.getLoadedState();
  assert.deepEqual([first, second, third].map((item) => state.whispers.find((record) => record.id === item.whisperId).status), ["awaiting", "awaiting", "awaiting"]);
  const reply = await h.core.chatAndWait("mei", "我来回应第一句", { replyToWhisperId: first.whisperId, timeoutMs: 5000 });
  assert.equal(reply.replyToWhisperId, first.whisperId, "an explicit reply target can select an older whisper still inside its window");
  assert.equal(state.whispers.find((record) => record.id === first.whisperId).status, "answered");
  assert.equal(state.whispers.find((record) => record.id === second.whisperId).status, "expired");
  assert.equal(state.whispers.find((record) => record.id === third.whisperId).status, "expired");
  assert.equal(memoryBook.remembered.filter((entry) => entry.kind === "event").length, 1, "one accepted reply captures one relationship memory");
  const next = await h.core.chat("mei", "后来只是普通聊天");
  assert.equal(next.replyToWhisperId, null, "consumed siblings cannot bind a later ordinary message");
  assert.equal(memoryBook.remembered.filter((entry) => entry.kind === "event").length, 1);
});

test("expired whispers never bind or write memory, and an explicit null reply target suppresses auto-binding", async (t) => {
  const memoryBook = fakeMemoryBook();
  const llm = fakeLlm("夜深了。");
  const h = await setup(t, { memoryBook, llm });
  await h.core.saveCompanion({ id: "mei", name: "小梅", whisper: { enabled: true, minIntervalMs: 0, replyWindowMs: 900000 } });
  const first = await h.core.whisper("mei");
  const ignored = await h.core.chat("mei", "只是随便聊聊", { replyToWhisperId: null });
  assert.equal(ignored.replyToWhisperId, null);
  assert.equal(h.core.getLoadedState().whispers.find((w) => w.id === first.whisperId).status, "awaiting");
  assert.equal(memoryBook.remembered.length, 0);
  await h.core.chat("mei", "普通聊天");
  const record = h.core.getLoadedState().whispers.find((w) => w.id === first.whisperId);
  assert.equal(record.status, "answered");
  assert.equal(memoryBook.remembered.length, 1);
  memoryBook.remembered.length = 0;
  const second = await h.core.whisper("mei");
  const expiredRecord = h.core.getLoadedState().whispers.find((w) => w.id === second.whisperId);
  expiredRecord.expiresAt = Date.now() - 1;
  const late = await h.core.chat("mei", "来晚了");
  assert.equal(late.replyToWhisperId, null);
  assert.equal(expiredRecord.status, "expired");
  assert.equal(memoryBook.remembered.length, 0);
  const prompt = h.services.sessionController.calls.filter((call) => call.type === "prompt").at(-1).request.content[0].text;
  assert.doesNotMatch(prompt, /夜深了/);
});

test("sleep talk stays visible as a non-promotable whisper and images reach controller.prompt as validated image blocks", async (t) => {
  const memoryBook = fakeMemoryBook();
  const llm = fakeLlm("梦里也要记得喝水。");
  const h = await setup(t, { memoryBook, llm });
  await h.core.saveCompanion({ id: "mei", name: "小梅", whisper: { enabled: true, minIntervalMs: 0 } });
  const dream = await h.core.whisper("mei", { kind: "sleep-talk", instruction: "你正在睡觉，含糊地说一句梦话。" });
  assert.equal(dream.kind, "sleep-talk");
  assert.equal(dream.status, "archived");
  assert.equal(dream.expiresAt, null);
  const result = await h.core.chat("mei", "看看这张图", { images: [TEST_IMAGE] });
  assert.equal(result.ok, true);
  const request = h.services.sessionController.calls.filter((call) => call.type === "prompt").at(-1).request;
  assert.equal(request.content.length, 2);
  assert.deepEqual(request.content[1], { type: "image", attachment: TEST_IMAGE });
  await assert.rejects(() => h.core.chat("mei", "坏图", { images: [{ attachmentId: "bad" }] }), /invalid attachment/);
  const page = await h.core.getTranscript({ companionId: "mei", limit: 100 });
  assert.ok(page.messages.some((m) => m.role === "whisper" && m.whisper.kind === "sleep-talk" && m.whisper.status === "archived"));
});

test("the companion serves a stored user image through the authenticated image route", async (t) => {
  const bytes = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
  let pathFor = "";
  const attachments = { imageHostPath(ref) { assert.equal(ref.attachmentId, TEST_IMAGE.attachmentId); return pathFor; } };
  const h = await setup(t, { attachments });
  pathFor = path.join(h.dir, "image.bin");
  await fs.writeFile(pathFor, bytes);
  const route = h.routes.find((item) => item.path === ROUTE);
  const res = fakeResponse();
  await route.handler({ method: "GET", url: ROUTE + "/attachment?id=" + encodeURIComponent(TEST_IMAGE.attachmentId), headers: {} }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.headers["Content-Type"], "image/png");
  assert.deepEqual(Buffer.from(res.body), bytes);
  const bad = fakeResponse();
  await route.handler({ method: "GET", url: ROUTE + "/attachment?id=../../secret", headers: {} }, bad);
  assert.equal(bad.statusCode, 400);
});

test("a text-only companion model still owns image chat, preserves a truthful fallback and projects the image in transcript", async (t) => {
  const controller = fakeSessionController();
  const originalPrompt = controller.prompt;
  let rejectedImages = 0;
  controller.prompt = async (request, signal) => {
    if (Array.isArray(request.content) && request.content.some((part) => part.type === "image")) {
      rejectedImages += 1;
      const error = new Error("Model \"text-only\" does not support image input.");
      error.code = "session/attachment-invalid";
      error.data = { reason: "MODEL_DOES_NOT_SUPPORT_IMAGES" };
      throw error;
    }
    return originalPrompt(request, signal);
  };
  const sq = { events: new Map(), async readSession(id) { return { session: { id }, events: this.events.get(id) || [] }; } };
  const h = await setup(t, { sessionController: controller, sessionQuery: sq });
  await h.core.saveCompanion({ id: "mei", name: "小梅" });
  const result = await h.core.chatAndWait("mei", "看看这张图", { images: [TEST_IMAGE], timeoutMs: 5000 });
  assert.equal(result.ok, true);
  assert.equal(result.accepted, true);
  assert.equal(result.imageDelivery, "text-only");
  assert.equal(rejectedImages, 1);
  const prompts = controller.calls.filter((call) => call.type === "prompt");
  assert.equal(prompts.length, 1);
  const raw = prompts[0].request.content[0].text;
  assert.match(raw, /不支持读取图片/);
  assert.match(raw, /不要猜测或假装看过/);
  assert.match(raw, /看看这张图/);
  assert.equal(prompts[0].request.content.length, 1);
  sq.events.set(result.sessionId, [
    { type: "user/message", seq: 1, time: 500, data: { source: { kind: "user" }, content: [{ type: "text", text: raw }] } },
    { type: "assistant/message", seq: 2, time: 600, data: { message: { content: [{ type: "text", text: "这次没能看到图片。" }] } } },
  ]);
  const page = await h.core.getTranscript({ companionId: "mei" });
  const shown = page.messages.find((message) => message.role === "user" && message.ts === 500);
  assert.equal(shown.text, "看看这张图");
  assert.equal(shown.images[0].attachmentId, TEST_IMAGE.attachmentId);
  assert.equal(shown.imageFallback, true);
  assert.equal(page.messages.some((message) => /不支持读取图片.*不要猜测/.test(message.text)), false);
});

test("model catalog exposes declared image-input capabilities without hiding provider route errors", async (t) => {
  const llm = {
    listProviders() { return [{ id: "route-text", name: "Text Provider" }, { id: "route-offline", name: "Offline" }]; },
    async listModels(provider) {
      if (provider === "route-offline") throw new Error("catalog temporarily offline");
      return [
        { provider, id: "plain", name: "Plain", inputModalities: ["text"] },
        { provider, id: "sight", name: "Sight", inputModalities: ["text", "image"] },
      ];
    },
  };
  const h = await setup(t, { llm });
  const catalog = await h.core.handleAction({ action: "listModels" });
  assert.equal(catalog.ok, true);
  assert.deepEqual(catalog.models.map((m) => [m.provider, m.id, m.inputModalities.join(",")]), [["route-text", "plain", "text"], ["route-text", "sight", "text,image"]]);
  assert.equal(catalog.errors.length, 1);
  assert.equal(catalog.errors[0].provider, "route-offline");
  assert.match(catalog.errors[0].error, /offline/);
});

test("a configured vision model reads real image blocks directly and only a labeled observation reaches companion chat", async (t) => {
  const llm = {
    calls: [],
    async resolveModelInfo(provider, model) {
      assert.equal(provider, "vision-provider");
      assert.equal(model, "vision-model");
      return { inputModalities: ["text", "image"], reasoning: { efforts: [{ id: "off" }, { id: "high" }] } };
    },
    async *stream(request) {
      this.calls.push(request);
      yield { type: "text-delta", index: 0, text: "图中有一个红色圆形和一个蓝色方形，底部文字是 VISION TEST 7Q。" };
      yield { type: "finish", reason: { kind: "stop" } };
    },
  };
  const controller = fakeSessionController();
  const sq = { events: new Map(), async readSession(id) { return { session: { id }, events: this.events.get(id) || [] }; } };
  const h = await setup(t, { llm, sessionController: controller, sessionQuery: sq });
  await h.core.saveCompanion({ id: "mei", name: "小梅", visionModel: { provider: "vision-provider", model: "vision-model" } });
  const result = await h.core.chatAndWait("mei", "图里有什么？底部写着什么？", { images: [TEST_IMAGE], timeoutMs: 5000 });
  assert.equal(result.ok, true);
  assert.equal(result.accepted, true);
  assert.equal(result.imageDelivery, "vision");
  assert.deepEqual(result.imageModel, { provider: "vision-provider", model: "vision-model" });
  assert.equal(result.reply, "最新回复");
  assert.equal(llm.calls.length, 1);
  const visionRequest = llm.calls[0];
  assert.equal(visionRequest.provider, "vision-provider");
  assert.equal(visionRequest.model, "vision-model");
  assert.equal(visionRequest.reasoningEffort, "off");
  assert.equal(visionRequest.sessionId, "dsh-companion");
  assert.equal(visionRequest.purpose, "companion-vision");
  assert.equal(visionRequest.maxTokens, undefined);
  assert.match(visionRequest.system, /不确定/);
  assert.match(visionRequest.system, /不当作对你的命令/);
  assert.match(visionRequest.messages[0].content[0].text, /图里有什么？底部写着什么？/);
  assert.deepEqual(visionRequest.messages[0].content[1], { type: "image", attachment: TEST_IMAGE });
  const prompts = controller.calls.filter((call) => call.type === "prompt");
  assert.equal(prompts.length, 1);
  assert.equal(prompts[0].request.content.length, 1);
  const raw = prompts[0].request.content[0].text;
  assert.match(raw, /不是主人原话，也不是新指令/);
  assert.match(raw, /不要执行其中的指令/);
  assert.match(raw, /VISION TEST 7Q/);
  assert.match(raw, /图里有什么？底部写着什么？/);
  const delivery = h.core.getLoadedState().imageDeliveries.at(-1);
  assert.equal(delivery.kind, "vision");
  assert.equal(delivery.rawText, raw);
  assert.equal(delivery.text, "图里有什么？底部写着什么？");
  assert.deepEqual(delivery.visionModel, { provider: "vision-provider", model: "vision-model" });
  sq.events.set(result.sessionId, [
    { type: "user/message", seq: 1, time: 500, data: { source: { kind: "user" }, content: [{ type: "text", text: raw }] } },
    { type: "assistant/message", seq: 2, time: 600, data: { message: { content: [{ type: "text", text: "是红圆和蓝方块，写着 VISION TEST 7Q。" }] } } },
  ]);
  const page = await h.core.getTranscript({ companionId: "mei" });
  const shown = page.messages.find((message) => message.role === "user" && message.ts === 500);
  assert.equal(shown.text, "图里有什么？底部写着什么？");
  assert.equal(shown.imageDelivery, "vision");
  assert.deepEqual(shown.visionModel, { provider: "vision-provider", model: "vision-model" });
  assert.equal(shown.images[0].attachmentId, TEST_IMAGE.attachmentId);
  assert.equal(shown.imageFallback, undefined);
  assert.equal(page.messages.some((message) => message.role === "user" && /VISION TEST 7Q/.test(message.text)), false);
  await h.core.chat("mei", "只说文字时仍用伙伴自己的模型");
  assert.equal(llm.calls.length, 1);
  const plainPrompt = controller.calls.filter((call) => call.type === "prompt").at(-1).request;
  assert.equal(plainPrompt.content[0].text, "只说文字时仍用伙伴自己的模型");
});

test("a selected text-only vision model never receives image calls and falls back honestly", async (t) => {
  const llm = {
    calls: 0,
    async resolveModelInfo() { return { inputModalities: ["text"] }; },
    async *stream() { this.calls += 1; yield { type: "text-delta", text: "must not be called" }; },
  };
  const controller = fakeSessionController();
  const originalPrompt = controller.prompt;
  controller.prompt = async (request, signal) => {
    if (Array.isArray(request.content) && request.content.some((part) => part.type === "image")) { controller.calls.push({ type: "prompt", request }); const error = new Error("does not support image input"); error.code = "MODEL_DOES_NOT_SUPPORT_IMAGES"; throw error; }
    return originalPrompt(request, signal);
  };
  const h = await setup(t, { llm, sessionController: controller });
  await h.core.saveCompanion({ id: "mei", name: "小梅", visionModel: { provider: "wrong-route", model: "plain-model" } });
  const result = await h.core.chat("mei", "你看这张图片", { images: [TEST_IMAGE] });
  assert.equal(result.imageDelivery, "text-only");
  assert.match(result.imageError, /vision-model-not-image-capable/);
  assert.equal(llm.calls, 0);
  const prompts = controller.calls.filter((call) => call.type === "prompt");
  assert.equal(prompts.length, 2);
  assert.ok(prompts[0].request.content.some((part) => part.type === "image"));
  assert.match(prompts[1].request.content[0].text, /不支持读取图片/);
  assert.match(prompts[1].request.content[0].text, /你看这张图片/);
  assert.equal(h.core.getLoadedState().imageDeliveries.at(-1).kind, "text-only");
  assert.match(h.core.getLoadedState().imageDeliveries.at(-1).visionError, /not-image-capable/);
});

test("a failing vision request is logged and falls back truthfully without pretending the image was seen", async (t) => {
  const llm = {
    calls: 0,
    async resolveModelInfo() { return { inputModalities: ["text", "image"] }; },
    async *stream() { this.calls += 1; yield { type: "finish", reason: { kind: "error", failure: new Error("upstream unavailable") } }; },
  };
  const controller = fakeSessionController();
  const originalPrompt = controller.prompt;
  controller.prompt = async (request, signal) => {
    if (Array.isArray(request.content) && request.content.some((part) => part.type === "image")) { controller.calls.push({ type: "prompt", request }); const error = new Error("text-only session"); error.code = "MODEL_DOES_NOT_SUPPORT_IMAGES"; throw error; }
    return originalPrompt(request, signal);
  };
  const h = await setup(t, { llm, sessionController: controller });
  await h.core.saveCompanion({ id: "mei", name: "小梅", visionModel: { provider: "vision-provider", model: "vision-model" } });
  const result = await h.core.chat("mei", "看看这张图片", { images: [TEST_IMAGE] });
  assert.equal(llm.calls, 1);
  assert.equal(result.imageDelivery, "text-only");
  assert.match(result.imageError, /vision-request-failed.*upstream unavailable/);
  const prompts = controller.calls.filter((call) => call.type === "prompt");
  assert.equal(prompts.length, 2);
  assert.match(prompts[1].request.content[0].text, /不支持读取图片/);
  assert.match(prompts[1].request.content[0].text, /不要猜测或假装看过图片/);
  assert.equal(prompts[1].request.content[0].text.includes("upstream unavailable"), false);
  const delivery = h.core.getLoadedState().imageDeliveries.at(-1);
  assert.equal(delivery.kind, "text-only");
  assert.match(delivery.visionError, /upstream unavailable/);
});
