import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("client bundle registers the companion dock and provides zh/en dictionaries", async () => {
  let definition = null;
  const previousWindow = globalThis.window;
  globalThis.window = { __ModuleLoader__: { load(value) { definition = value; } } };
  try {
    await import("../client.js");
  } finally {
    globalThis.window = previousWindow;
  }
  assert.ok(definition);
  assert.equal(definition.id, "@local/dsh-companion");
  const react = {
    createElement: () => ({}),
    Fragment: Symbol.for("react.fragment"),
    useState: () => [undefined, () => {}],
    useEffect: () => {},
    useId: () => "test-id",
    useRef: () => ({ current: null }),
  };
  const plugin = definition.factory((name) => {
    if (name === "react") return react;
    if (name === "react-dom") return { createPortal: () => ({}) };
    throw new Error("unexpected module: " + name);
  });
  assert.deepEqual(plugin.inject, ["slots", "locale"]);
  let registeredLocale = null;
  let registeredSlot = null;
  let injectedSlot = null;
  const ctx = {
    effect(fn) { const cleanup = fn(); if (typeof cleanup === "function") { /* test lifetime only */ } },
    locale: { register(namespace, dict) { registeredLocale = { namespace, dict }; return () => {}; } },
    slots: {
      inject(name, callback) { injectedSlot = name; callback(); return () => {}; },
      register(options, component) { registeredSlot = { options, component }; return () => {}; },
    },
  };
  plugin.apply(ctx);
  assert.equal(registeredLocale.namespace, "dshCompanion");
  assert.deepEqual(Object.keys(registeredLocale.dict).sort(), ["en", "zh"]);
  assert.deepEqual(Object.keys(registeredLocale.dict.zh).sort(), Object.keys(registeredLocale.dict.en).sort());
  assert.equal(registeredLocale.dict.zh["dock.label"], "伴侣");
  assert.equal(injectedSlot, "conversation.composer.dock");
  assert.equal(registeredSlot.options.name, "conversation.composer.dock");
  assert.equal(registeredSlot.options.id, "companion");
  assert.equal(registeredSlot.options.locale, "dshCompanion");
  assert.equal(typeof registeredSlot.component, "function");

  const pkg = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8"));
  assert.equal(pkg.version, "0.5.0");
  assert.equal(pkg.exports["./client"], "./client.js");
  assert.equal(pkg.dsh.client.platform, "web");
  assert.equal(pkg.dsh.client.immediately, true);
  assert.ok(pkg.files.includes("client.js"));

  // UX regression guards: explicit whisper reply arming, focus-handled modal, proper tabs, IME-safe Enter, saved session visibility.
  const source = await readFile(new URL("../client.js", import.meta.url), "utf8");
  assert.match(source, /isComposing/);
  assert.match(source, /setAttribute\('inert'/);
  assert.match(source, /role: 'tabpanel'/);
  assert.match(source, /aria-controls/);
  assert.match(source, /savedSessions/);
  assert.equal(source.includes("setReplyDismissedId"), false);
  assert.equal(registeredLocale.dict.zh["chat.whisperNoteDisabled"].includes("普通聊天"), true);
  assert.equal(typeof registeredLocale.dict.en["chat.whisperNoteDisabled"], "string");

  // Daily chat is presented as a companion-panel conversation; work sessions remain openable tasks.
  assert.match(source, /workSessionNavigator/);
  assert.match(source, /openTaskSession\(task\.sessionId\)/);
  assert.match(source, /chat\.openTask/);
  assert.equal(source.includes("else if (data.sessionId) say(t('chat.session'"), false);
  assert.equal(registeredLocale.dict.zh["chat.binding"].includes("不会出现在 DSH 会话列表"), true);
  assert.equal(registeredLocale.dict.en["chat.binding"].includes("never appears in the DSH session list"), true);
  assert.equal(typeof registeredLocale.dict.zh["chat.openTask"], "string");
  assert.equal(typeof registeredLocale.dict.en["chat.visibleThread"], "string");

  // Vision-model settings and truthful delivery notes must remain wired in both languages.
  assert.match(source, /action: 'listModels'/);
  assert.match(source, /visionModelKey/);
  assert.match(source, /profile\.visionModelHelp/);
  assert.match(source, /chat\.visionNote/);
  assert.equal(registeredLocale.dict.zh["profile.visionModelHelp"].includes("额外费用"), true);
  assert.equal(registeredLocale.dict.en["profile.visionModelHelp"].includes("image input"), true);
  assert.equal(typeof registeredLocale.dict.en["chat.imageFallbackNote"], "string");
});
