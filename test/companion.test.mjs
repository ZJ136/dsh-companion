import test from "node:test";
import assert from "node:assert/strict";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { apply, createCompanionCore, extractLatestAssistantText, COMPANION_CHAT_TOOLS, COMPANION_TASK_TOOL, API_VERSION, ROUTE } from "../index.js";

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
  };
}

function fakeAgentPresets() {
  const registered = [];
  return {
    registered,
    async register(definition) {
      registered.push(definition);
      const dispose = async () => { dispose.disposed = true; };
      dispose.disposed = false;
      return dispose;
    },
    async list() { return registered.map((item) => ({ id: item.id, name: item.name })); },
    presetForSession(session) { return session && session.presetId ? session.presetId : null; },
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
    llm: options.llm || fakeLlm("今天的风很适合发呆。"),
    agentDefaultModel: options.agentDefaultModel || { currentSelection() { return { provider: "test-provider", model: "test-model", reasoningEffort: "low" }; } },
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
  apply(harness.ctx, { storeFile: path.join(dir, "companions.json"), ...config });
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
  await assert.rejects(() => h.core.saveCompanion({ id: "Bad ID", name: "x" }), /id must match/);
  await assert.rejects(() => h.core.saveCompanion({ id: "other", name: "x", whisper: { provider: "only-provider" } }), /provider and whisper\.model/);
  const listed = await h.core.listCompanions({ syncPresets: false });
  assert.equal(listed.companions.length, 1);
  assert.equal(listed.companions[0].persona, "温柔、克制、偶尔有点冷幽默。");
  const updated = await h.core.saveCompanion({ id: "lan", name: "阿澜二号" });
  assert.equal(updated.created, false);
  assert.equal(updated.companion.persona, "温柔、克制、偶尔有点冷幽默。");
  assert.equal(updated.companion.name, "阿澜二号");
  const stored = JSON.parse(await fs.readFile(path.join(h.dir, "companions.json"), "utf8"));
  assert.equal(stored.version, API_VERSION);
  assert.equal(stored.companions[0].name, "阿澜二号");
  const otherContext = makeHarness();
  const reopened = createCompanionCore({ ctx: otherContext.ctx, filePath: path.join(h.dir, "companions.json") });
  assert.equal((await reopened.listCompanions({ syncPresets: false })).companions[0].name, "阿澜二号");
  await reopened.dispose();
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
  const h = await setup(t, { llm });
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
  assert.equal(request.maxTokens, 64);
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
