window.__ModuleLoader__.load({
  id: '@local/dsh-companion',
  factory(require) {
    const React = require('react');
    const ReactDOM = require('react-dom');
    const h = React.createElement;
    const { useState, useEffect, useId, useRef } = React;
    const NS = 'dshCompanion';

    const DICT = {
      zh: {
        'dock.label': '伴侣',
        'dock.tooltip': '伴侣：管理人格、对话与碎碎念',
        'panel.title': '伴侣',
        'panel.subtitle': '人格档案、DSH 会话对话与碎碎念',
        'close': '关闭',
        'tabs.label': '伴侣面板视图',
        'tabs.profiles': '伴侣档案',
        'tabs.chat': '对话',
        'loading': '正在加载…',
        'loadFailed': '加载伴侣失败：{error}',
        'genericError': '操作失败：{error}',
        'empty.title': '还没有伴侣',
        'empty.body': '创建一个 companion 档案，就能开始聊天。它会拥有独立的 DSH 会话、人格 preset 和 affect owner。',
        'new': '新建伴侣',
        'profiles.heading': '伴侣档案',
        'profiles.empty': '还没有档案。',
        'profile.id': 'ID（可选）',
        'profile.idHelp': '小写字母、数字和连字符；留空自动生成。',
        'profile.name': '名称',
        'profile.description': '简介',
        'profile.persona': '人格设定',
        'profile.instructions': '补充指令',
        'profile.taskPreset': '任务 preset',
        'profile.cwd': '工作目录（可选）',
        'profile.whisper': '碎碎念',
        'profile.whisperEnabled': '开启碎碎念',
        'profile.whisperPrompt': '碎碎念提示词（留空使用人格设定）',
        'profile.whisperMaxChars': '字数上限',
        'profile.whisperMinInterval': '最短间隔（秒）',
        'profile.whisperMinIntervalHelp': '两次碎碎念之间的最短间隔；0 表示不限制。',
        'profile.save': '保存',
        'profile.saving': '保存中…',
        'profile.saved': '已保存。',
        'profile.delete': '删除',
        'profile.deleteConfirm': '确认删除这个伴侣？它不会删除已有 DSH 会话和 Memory Book 记录。',
        'profile.deleteYes': '确认删除',
        'profile.deleteNo': '取消',
        'profile.selectHint': '从左侧选择或新建一个伴侣档案。',
        'profile.derived': 'preset：{preset} · affect owner：{owner}',
        'profile.optional': '可选',
        'chat.title': '对话',
        'chat.select': '选择伴侣',
        'chat.empty': '还没有对话。可以先打个招呼。',
        'chat.placeholder': '对伴侣说点什么…',
        'chat.send': '发送',
        'chat.sending': '正在等待回复…',
        'chat.whisper': '碎碎念',
        'chat.whispering': '正在想…',
        'chat.whisperNote': '碎碎念不会调用工具，也不会写入记忆。',
        'chat.whisperDisabled': '这个伴侣没有开启碎碎念。',
        'chat.whisperThrottled': '刚刚已经说过一句碎碎念了，约 {seconds} 秒后再试。',
        'chat.noCompanion': '先创建一个伴侣再开始对话。',
        'chat.reset': '开始新对话',
        'chat.resetDone': '下一条消息会开启一个新会话。',
        'chat.you': '你',
        'chat.companion': '伴侣',
        'chat.whisperLabel': '碎碎念',
        'chat.noReply': '伴侣没有返回文本回复。',
        'chat.timeout': '等待超时，回复可能稍后出现。',
        'chat.error': '发送失败：{error}',
        'chat.note': '对话使用伴侣自己的 DSH 会话：有记忆、affect 和任务派发能力。',
        'chat.session': '会话 {session}',
        'chat.waiting': '等它想一想…',
      },
      en: {
        'dock.label': 'Companion',
        'dock.tooltip': 'Companions: personas, chat, and whispers',
        'panel.title': 'Companion',
        'panel.subtitle': 'Persona profiles, DSH session chat, and whispers',
        'close': 'Close',
        'tabs.label': 'Companion panel views',
        'tabs.profiles': 'Profiles',
        'tabs.chat': 'Chat',
        'loading': 'Loading…',
        'loadFailed': 'Could not load companions: {error}',
        'genericError': 'Action failed: {error}',
        'empty.title': 'No companions yet',
        'empty.body': 'Create a companion profile to start chatting. It gets its own DSH session, persona preset, and affect owner.',
        'new': 'New companion',
        'profiles.heading': 'Companion profiles',
        'profiles.empty': 'No profiles yet.',
        'profile.id': 'ID (optional)',
        'profile.idHelp': 'Lowercase letters, digits, and hyphens; leave blank to generate one.',
        'profile.name': 'Name',
        'profile.description': 'Description',
        'profile.persona': 'Persona',
        'profile.instructions': 'Additional instructions',
        'profile.taskPreset': 'Task preset',
        'profile.cwd': 'Working directory (optional)',
        'profile.whisper': 'Whisper',
        'profile.whisperEnabled': 'Enable whispers',
        'profile.whisperPrompt': 'Whisper prompt (blank uses the persona)',
        'profile.whisperMaxChars': 'Character limit',
        'profile.whisperMinInterval': 'Minimum interval (seconds)',
        'profile.whisperMinIntervalHelp': 'Minimum gap between whispers; 0 disables the cooldown.',
        'profile.save': 'Save',
        'profile.saving': 'Saving…',
        'profile.saved': 'Saved.',
        'profile.delete': 'Delete',
        'profile.deleteConfirm': 'Delete this companion? Existing DSH sessions and Memory Book records are not deleted.',
        'profile.deleteYes': 'Delete',
        'profile.deleteNo': 'Cancel',
        'profile.selectHint': 'Choose or create a companion profile.',
        'profile.derived': 'preset: {preset} · affect owner: {owner}',
        'profile.optional': 'optional',
        'chat.title': 'Chat',
        'chat.select': 'Companion',
        'chat.empty': 'No messages yet. Say hello.',
        'chat.placeholder': 'Message your companion…',
        'chat.send': 'Send',
        'chat.sending': 'Waiting for a reply…',
        'chat.whisper': 'Whisper',
        'chat.whispering': 'Thinking…',
        'chat.whisperNote': 'Whispers cannot use tools and do not write memories.',
        'chat.whisperDisabled': 'Whispers are disabled for this companion.',
        'chat.whisperThrottled': 'A whisper was just generated; try again in about {seconds} seconds.',
        'chat.noCompanion': 'Create a companion before chatting.',
        'chat.reset': 'New conversation',
        'chat.resetDone': 'The next message will start a new session.',
        'chat.you': 'You',
        'chat.companion': 'Companion',
        'chat.whisperLabel': 'Whisper',
        'chat.noReply': 'The companion returned no text reply.',
        'chat.timeout': 'Timed out waiting for a reply.',
        'chat.error': 'Send failed: {error}',
        'chat.note': 'Chat runs in the companion’s own DSH session with memory, affect, and task dispatch.',
        'chat.session': 'session {session}',
        'chat.waiting': 'Waiting for it to think…',
      },
    };

    const STYLES = [
      '.dsh-companion-trigger { display: inline-flex; align-items: center; gap: 6px; height: 22px; padding: 0 9px; border: 0; border-radius: 999px; background: transparent; color: var(--dsw-alias-label-secondary); font: inherit; font-size: 12px; line-height: 22px; cursor: pointer; white-space: nowrap; }',
      '.dsh-companion-trigger:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }',
      '.dsh-companion-trigger-icon { width: 14px; height: 14px; flex: none; display: block; }',
      '.dsh-companion-overlay { position: fixed; inset: 0; z-index: 1300; display: flex; align-items: center; justify-content: center; padding: 16px; background: var(--dsw-alias-bg-mask-1, rgba(0, 0, 0, .24)); }',
      '.dsh-companion-dialog { box-sizing: border-box; width: min(94vw, 920px); height: min(86dvh, 780px); max-height: calc(100dvh - 32px); display: flex; flex-direction: column; gap: 12px; padding: 18px; border: 1px solid var(--dsw-alias-border-l2); border-radius: var(--dsw-radius-lg, 12px); background: var(--dsw-alias-bg-overlay, var(--dsw-alias-bg-layer-1, #fff)); color: var(--dsw-alias-label-primary); box-shadow: 0 20px 60px rgba(0, 0, 0, .28); }',
      '.dsh-companion-dialog:focus { outline: none; }',
      '.dsh-companion-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }',
      '.dsh-companion-title { margin: 0; font-size: 16px; line-height: 22px; font-weight: 600; }',
      '.dsh-companion-sub { margin: 2px 0 0; font-size: 12px; line-height: 18px; color: var(--dsw-alias-label-secondary); }',
      '.dsh-companion-close { flex: none; width: 28px; height: 28px; display: inline-flex; align-items: center; justify-content: center; border: 0; border-radius: 8px; background: transparent; color: var(--dsw-alias-label-secondary); font: inherit; font-size: 20px; line-height: 1; cursor: pointer; }',
      '.dsh-companion-close:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }',
      '.dsh-companion-tabs { display: flex; gap: 4px; padding-bottom: 4px; border-bottom: 1px solid var(--dsw-alias-border-l2); }',
      '.dsh-companion-tab { appearance: none; border: 0; border-radius: 8px; background: transparent; color: var(--dsw-alias-label-secondary); padding: 6px 10px; font: inherit; font-size: 12px; line-height: 18px; cursor: pointer; }',
      '.dsh-companion-tab:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }',
      '.dsh-companion-tab.is-active { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); font-weight: 600; }',
      '.dsh-companion-body { flex: 1; min-height: 0; display: grid; grid-template-columns: 210px minmax(0, 1fr); gap: 12px; }',
      '.dsh-companion-body.is-chat { grid-template-columns: minmax(0, 1fr); }',
      '.dsh-companion-list { min-height: 0; overflow: auto; padding-right: 8px; border-right: 1px solid var(--dsw-alias-border-l2); display: flex; flex-direction: column; gap: 6px; }',
      '.dsh-companion-list-item { box-sizing: border-box; width: 100%; padding: 8px 10px; border: 1px solid var(--dsw-alias-border-l2); border-radius: 10px; background: transparent; color: var(--dsw-alias-label-primary); font: inherit; text-align: left; cursor: pointer; }',
      '.dsh-companion-list-item:hover { background: var(--dsw-alias-interactive-bg-hover); border-color: var(--dsw-alias-border-l3); }',
      '.dsh-companion-list-item.is-active { border-color: var(--dsw-alias-state-business-primary); background: var(--dsw-alias-interactive-bg-hover); }',
      '.dsh-companion-list-name { display: block; font-size: 13px; line-height: 19px; font-weight: 600; overflow-wrap: anywhere; }',
      '.dsh-companion-list-id { display: block; margin-top: 2px; color: var(--dsw-alias-label-secondary); font-size: 10px; line-height: 15px; overflow-wrap: anywhere; }',
      '.dsh-companion-pane { min-height: 0; overflow: auto; display: flex; flex-direction: column; gap: 10px; }',
      '.dsh-companion-field { display: flex; flex-direction: column; gap: 4px; color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 18px; }',
      '.dsh-companion-field-row { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }',
      '.dsh-companion-input, .dsh-companion-textarea, .dsh-companion-select { box-sizing: border-box; width: 100%; padding: 8px 10px; border: 1px solid var(--dsw-alias-border-l2); border-radius: 8px; background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary); font: inherit; font-size: 13px; line-height: 18px; }',
      '.dsh-companion-input:focus, .dsh-companion-textarea:focus, .dsh-companion-select:focus { outline: 2px solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary)); outline-offset: 2px; }',
      '.dsh-companion-input::placeholder, .dsh-companion-textarea::placeholder { color: var(--dsw-alias-label-secondary); }',
      '.dsh-companion-textarea { min-height: 64px; resize: vertical; }',
      '.dsh-companion-hint { margin: 0; color: var(--dsw-alias-label-secondary); font-size: 11px; line-height: 16px; }',
      '.dsh-companion-actions { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }',
      '.dsh-companion-btn { appearance: none; height: 34px; padding: 0 14px; border: 1px solid var(--dsw-alias-border-l2); border-radius: 999px; background: transparent; color: var(--dsw-alias-label-primary); font: inherit; font-size: 12px; line-height: 32px; cursor: pointer; white-space: nowrap; }',
      '.dsh-companion-btn:hover { background: var(--dsw-alias-interactive-bg-hover); border-color: var(--dsw-alias-border-l3); }',
      '.dsh-companion-btn.is-primary { border-color: var(--dsw-alias-label-primary); background: var(--dsw-alias-label-primary); color: var(--dsw-alias-bg-layer-1); }',
      '.dsh-companion-btn:disabled { opacity: .42; cursor: default; }',
      '.dsh-companion-btn.is-danger { color: var(--dsw-alias-label-secondary); }',
      '.dsh-companion-status { margin: 0; color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 18px; }',
      '.dsh-companion-status.is-error { color: var(--dsw-alias-label-primary); font-weight: 600; }',
      '.dsh-companion-empty { padding: 24px 12px; display: flex; flex-direction: column; align-items: flex-start; gap: 8px; }',
      '.dsh-companion-empty-title { margin: 0; font-size: 15px; line-height: 22px; font-weight: 600; }',
      '.dsh-companion-empty-body { margin: 0; max-width: 480px; color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 19px; }',
      '.dsh-companion-chat { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 8px; }',
      '.dsh-companion-chat-toolbar { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px; }',
      '.dsh-companion-chat-toolbar .dsh-companion-select { width: auto; min-width: 150px; }',
      '.dsh-companion-messages { flex: 1; min-height: 160px; overflow: auto; display: flex; flex-direction: column; gap: 8px; padding: 4px 0; }',
      '.dsh-companion-message { max-width: 86%; padding: 8px 11px; border: 1px solid var(--dsw-alias-border-l2); border-radius: 12px; font-size: 13px; line-height: 19px; white-space: pre-wrap; overflow-wrap: anywhere; }',
      '.dsh-companion-message.is-user { align-self: flex-end; border-color: transparent; background: var(--dsw-alias-interactive-bg-hover); }',
      '.dsh-companion-message.is-assistant { align-self: flex-start; }',
      '.dsh-companion-message.is-whisper { align-self: flex-start; border-style: dashed; color: var(--dsw-alias-label-secondary); font-style: italic; }',
      '.dsh-companion-message.is-error { align-self: flex-start; border-color: var(--dsw-alias-border-l3); color: var(--dsw-alias-label-secondary); }',
      '.dsh-companion-message-role { display: block; margin-bottom: 2px; color: var(--dsw-alias-label-secondary); font-size: 10px; line-height: 14px; font-style: normal; }',
      '.dsh-companion-chat-form { display: flex; gap: 8px; align-items: flex-end; }',
      '.dsh-companion-chat-form .dsh-companion-textarea { flex: 1; min-height: 42px; max-height: 140px; resize: vertical; }',
      '.dsh-companion-chat-button { flex: none; display: flex; gap: 6px; align-items: center; }',
      '.dsh-companion-sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }',
      '@media (max-width: 700px) { .dsh-companion-overlay { padding: 0; } .dsh-companion-dialog { width: 100vw; height: 100dvh; max-height: none; border-radius: 0; padding: 12px; gap: 10px; } .dsh-companion-body { grid-template-columns: 1fr; } .dsh-companion-list { max-height: 132px; border-right: 0; border-bottom: 1px solid var(--dsw-alias-border-l2); padding: 0 0 8px; } .dsh-companion-field-row { grid-template-columns: 1fr; } }',
    ].join('\n');

    function emptyForm() {
      return { id: '', name: '', description: '', persona: '', instructions: '', taskPreset: 'standard', cwd: '', whisper: { enabled: true, prompt: '', maxChars: 120, minIntervalSec: 60 } };
    }

    function formFromCompanion(c) {
      const w = c && c.whisper ? c.whisper : {};
      const interval = Number.isFinite(w.minIntervalMs) ? w.minIntervalMs : 60000;
      return {
        id: c.id || '',
        name: c.name || '',
        description: c.description || '',
        persona: c.persona || '',
        instructions: c.instructions || '',
        taskPreset: c.taskPreset || 'standard',
        cwd: c.cwd || '',
        whisper: { enabled: w.enabled === true, prompt: w.prompt || '', maxChars: Number.isFinite(w.maxChars) ? w.maxChars : 120, minIntervalSec: Math.max(0, Math.round(interval / 1000)) },
      };
    }

    function formToPayload(form, creating) {
      const whisper = form.whisper || {};
      const chars = Number(whisper.maxChars);
      const seconds = Number(whisper.minIntervalSec);
      const payload = {
        name: form.name,
        description: form.description,
        persona: form.persona,
        instructions: form.instructions,
        taskPreset: form.taskPreset,
        cwd: form.cwd,
        whisper: {
          enabled: whisper.enabled === true,
          prompt: whisper.prompt,
          maxChars: Number.isFinite(chars) ? chars : 120,
          minIntervalMs: Number.isFinite(seconds) ? Math.max(0, seconds) * 1000 : 60000,
        },
      };
      if (creating) {
        const id = String(form.id || '').trim();
        if (id) payload.id = id;
      } else {
        payload.id = form.id;
      }
      return payload;
    }

    function routeUrl() {
      try { return new URL('dsh-companion', document.baseURI).toString(); }
      catch { return '/dsh-companion'; }
    }

    async function postCompanion(payload, signal) {
      const response = await fetch(routeUrl(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        ...(signal ? { signal } : {}),
      });
      let body = null;
      try { body = await response.json(); } catch { body = null; }
      if (!response.ok || !body || body.ok !== true) {
        const error = new Error(body && body.error ? body.error : 'request failed');
        error.status = response.status;
        error.code = body && body.code ? body.code : undefined;
        throw error;
      }
      return body;
    }

    function CompanionDock({ t, host }) {
      const [open, setOpen] = useState(false);
      const [tab, setTab] = useState('profiles');
      const [companions, setCompanions] = useState([]);
      const [selectedId, setSelectedId] = useState(null);
      const [form, setForm] = useState(emptyForm);
      const [loading, setLoading] = useState(false);
      const [busy, setBusy] = useState('');
      const [error, setError] = useState('');
      const [notice, setNotice] = useState('');
      const [chatText, setChatText] = useState('');
      const [transcripts, setTranscripts] = useState({});
      const [pendingDelete, setPendingDelete] = useState(false);
      const [isNew, setIsNew] = useState(false);
      const titleId = 'dsh-companion-title-' + String(useId()).replace(/[^a-zA-Z0-9_-]/g, '');

      function say(message) { setNotice(message); setError(''); }
      function clearMessages() { setError(''); setNotice(''); }
      function showError(prefixKey, err) {
        const message = err && err.message ? err.message : String(err || '');
        setError(t(prefixKey, { error: message }));
        setNotice('');
      }
      function rememberCompanion(next) {
        if (!next) return;
        setCompanions((previous) => {
          const exists = previous.some((item) => item.id === next.id);
          const list = exists ? previous.map((item) => item.id === next.id ? next : item) : [next].concat(previous);
          return list.slice().sort((a, b) => String(a.name || a.id).localeCompare(String(b.name || b.id)));
        });
      }
      function choose(id, list) {
        const all = list || companions;
        const found = all.find((item) => item.id === id) || null;
        setSelectedId(found ? found.id : null);
        setForm(found ? formFromCompanion(found) : emptyForm());
        setPendingDelete(false);
        setIsNew(false);
      }
      async function load() {
        setLoading(true);
        setError('');
        try {
          const data = await postCompanion({ action: 'listCompanions' });
          const list = Array.isArray(data.companions) ? data.companions : [];
          setCompanions(list);
          const next = list.find((item) => item.id === selectedId) || list[0] || null;
          choose(next ? next.id : null, list);
        } catch (err) {
          showError('loadFailed', err);
        } finally {
          setLoading(false);
        }
      }
      useEffect(() => {
        if (open) void load();
      }, [open]);
      useEffect(() => {
        if (!open) return undefined;
        function onKey(event) { if (event.key === 'Escape') { setOpen(false); } }
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
      }, [open]);

      function updateField(key, value) { setForm((previous) => ({ ...previous, [key]: value })); }
      function updateWhisper(key, value) { setForm((previous) => ({ ...previous, whisper: { ...previous.whisper, [key]: value } })); }
      function startNew() {
        clearMessages();
        setSelectedId(null);
        setForm(emptyForm());
        setPendingDelete(false);
        setIsNew(true);
        setTab('profiles');
        say(t('profile.selectHint'));
      }
      async function save() {
        if (busy) return;
        setBusy('save');
        clearMessages();
        try {
          const creating = isNew || !form.id || !companions.some((item) => item.id === form.id);
          const data = await postCompanion({ action: 'saveCompanion', companion: formToPayload(form, creating) });
          const saved = data.companion;
          rememberCompanion(saved);
          setSelectedId(saved.id);
          setForm(formFromCompanion(saved));
          setPendingDelete(false);
          setIsNew(false);
          say(t('profile.saved'));
        } catch (err) { showError('genericError', err); }
        finally { setBusy(''); }
      }
      async function removeCompanion() {
        if (!selectedId || busy) return;
        setBusy('delete');
        clearMessages();
        try {
          await postCompanion({ action: 'removeCompanion', id: selectedId });
          const remaining = companions.filter((item) => item.id !== selectedId);
          setCompanions(remaining);
          setTranscripts((previous) => { const next = { ...previous }; delete next[selectedId]; return next; });
          choose(remaining[0] ? remaining[0].id : null, remaining);
          say('');
        } catch (err) { showError('genericError', err); }
        finally { setBusy(''); }
      }
      function pushTranscript(companionId, message) {
        setTranscripts((previous) => ({ ...previous, [companionId]: (previous[companionId] || []).concat(message) }));
      }
      async function sendChat() {
        const text = chatText.trim();
        if (!selectedId || !text || busy) return;
        const companionId = selectedId;
        setChatText('');
        setBusy('chat');
        clearMessages();
        pushTranscript(companionId, { role: 'user', text, ts: Date.now() });
        try {
          const data = await postCompanion({ action: 'chatAndWait', companionId, text, timeoutMs: 120000 });
          let reply = typeof data.reply === 'string' ? data.reply.trim() : '';
          if (!reply) reply = data.timedOut ? t('chat.timeout') : t('chat.noReply');
          pushTranscript(companionId, { role: 'assistant', text: reply, ts: Date.now(), sessionId: data.sessionId || '', timedOut: data.timedOut === true });
          if (data.sessionId) say(t('chat.session', { session: data.sessionId }));
        } catch (err) {
          const message = err && err.message ? err.message : String(err || '');
          pushTranscript(companionId, { role: 'error', text: t('chat.error', { error: message }), ts: Date.now() });
          setError(t('chat.error', { error: message }));
        } finally { setBusy(''); }
      }
      async function whisper() {
        if (!selectedId || busy) return;
        const companionId = selectedId;
        setBusy('whisper');
        clearMessages();
        try {
          const data = await postCompanion({ action: 'whisper', companionId });
          if (data.skipped) {
            if (data.reason === 'throttled') say(t('chat.whisperThrottled', { seconds: Math.max(1, Math.ceil((Number(data.retryInMs) || 0) / 1000)) }));
            else say(t('chat.whisperDisabled'));
            return;
          }
          pushTranscript(companionId, { role: 'whisper', text: data.text, ts: Date.now() });
          say(t('chat.whisperNote'));
        } catch (err) { showError('genericError', err); }
        finally { setBusy(''); }
      }
      async function resetChat() {
        if (!selectedId || busy) return;
        setBusy('reset');
        clearMessages();
        try {
          await postCompanion({ action: 'resetConversation', companionId: selectedId });
          setTranscripts((previous) => ({ ...previous, [selectedId]: [] }));
          say(t('chat.resetDone'));
        } catch (err) { showError('genericError', err); }
        finally { setBusy(''); }
      }

      const selected = companions.find((item) => item.id === selectedId) || null;
      const messages = selectedId ? (transcripts[selectedId] || []) : [];
      const chatDisabled = busy !== '' || !selectedId;
      const whisperDisabled = busy !== '' || !selectedId;
      const creating = isNew || !selectedId || !companions.some((item) => item.id === form.id);

      const trigger = h('button', {
        type: 'button', className: 'dsh-companion-trigger', title: t('dock.tooltip'), 'aria-haspopup': 'dialog',
        'aria-expanded': open ? 'true' : 'false', onClick: () => setOpen((value) => !value),
      },
        h('svg', { viewBox: '0 0 18 18', width: 14, height: 14, fill: 'none', className: 'dsh-companion-trigger-icon', 'aria-hidden': true },
          h('path', { d: 'M9 2.25c-3.73 0-6.75 2.42-6.75 5.4 0 1.5.76 2.86 2.08 3.86L3.7 14.7l2.94-1.5c.74.2 1.52.31 2.36.31 3.73 0 6.75-2.42 6.75-5.4S12.73 2.25 9 2.25Z', stroke: 'currentColor', strokeWidth: 1.3, strokeLinejoin: 'round' }),
          h('circle', { cx: 6.6, cy: 7.7, r: 0.8, fill: 'currentColor' }), h('circle', { cx: 11.4, cy: 7.7, r: 0.8, fill: 'currentColor' }),
        ),
        h('span', null, t('dock.label')),
      );

      const commonError = error ? h('p', { className: 'dsh-companion-status is-error', role: 'alert' }, error) : null;
      const commonNotice = notice ? h('p', { className: 'dsh-companion-status', role: 'status', 'aria-live': 'polite' }, notice) : null;

      function profileFields() {
        return h(React.Fragment, null,
          h('div', { className: 'dsh-companion-field-row' },
            h('label', { className: 'dsh-companion-field' }, t('profile.name'),
              h('input', { className: 'dsh-companion-input', value: form.name, maxLength: 80, onChange: (event) => updateField('name', event.target.value), placeholder: '小梅' })),
            h('label', { className: 'dsh-companion-field' }, t('profile.id'),
              h('input', { className: 'dsh-companion-input', value: form.id, disabled: !creating, maxLength: 24, onChange: (event) => updateField('id', event.target.value), placeholder: t('profile.idHelp') })),
          ),
          creating ? h('p', { className: 'dsh-companion-hint' }, t('profile.idHelp')) : null,
          h('label', { className: 'dsh-companion-field' }, t('profile.description'),
            h('input', { className: 'dsh-companion-input', value: form.description, maxLength: 500, onChange: (event) => updateField('description', event.target.value) })),
          h('label', { className: 'dsh-companion-field' }, t('profile.persona'),
            h('textarea', { className: 'dsh-companion-textarea', rows: 4, value: form.persona, onChange: (event) => updateField('persona', event.target.value), placeholder: '说话温暖、简短，像朋友一样。' })),
          h('label', { className: 'dsh-companion-field' }, t('profile.instructions'),
            h('textarea', { className: 'dsh-companion-textarea', rows: 2, value: form.instructions, onChange: (event) => updateField('instructions', event.target.value) })),
          h('div', { className: 'dsh-companion-field-row' },
            h('label', { className: 'dsh-companion-field' }, t('profile.taskPreset'),
              h('input', { className: 'dsh-companion-input', value: form.taskPreset, maxLength: 64, onChange: (event) => updateField('taskPreset', event.target.value), placeholder: 'standard' })),
            h('label', { className: 'dsh-companion-field' }, t('profile.cwd'),
              h('input', { className: 'dsh-companion-input', value: form.cwd, onChange: (event) => updateField('cwd', event.target.value), placeholder: 'C:\\optional\\workspace' })),
          ),
          h('fieldset', { style: { border: 0, padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 } },
            h('legend', { className: 'dsh-companion-hint', style: { padding: 0, marginBottom: 4 } }, t('profile.whisper')),
            h('label', { className: 'dsh-companion-hint', style: { display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' } },
              h('input', { type: 'checkbox', checked: form.whisper.enabled === true, onChange: (event) => updateWhisper('enabled', event.target.checked) }),
              t('profile.whisperEnabled')),
            h('label', { className: 'dsh-companion-field' }, t('profile.whisperPrompt'),
              h('textarea', { className: 'dsh-companion-textarea', rows: 2, value: form.whisper.prompt, onChange: (event) => updateWhisper('prompt', event.target.value) })),
            h('div', { className: 'dsh-companion-field-row' },
              h('label', { className: 'dsh-companion-field' }, t('profile.whisperMaxChars'),
                h('input', { className: 'dsh-companion-input', type: 'number', min: 20, max: 400, value: form.whisper.maxChars, onChange: (event) => updateWhisper('maxChars', Number(event.target.value)) })),
              h('label', { className: 'dsh-companion-field' }, t('profile.whisperMinInterval'),
                h('input', { className: 'dsh-companion-input', type: 'number', min: 0, max: 86400, value: form.whisper.minIntervalSec, onChange: (event) => updateWhisper('minIntervalSec', Number(event.target.value)) })),
            ),
            h('p', { className: 'dsh-companion-hint' }, t('profile.whisperMinIntervalHelp')),
          ),
          selected ? h('p', { className: 'dsh-companion-hint' }, t('profile.derived', { preset: selected.presetId, owner: selected.owner })) : null,
          h('div', { className: 'dsh-companion-actions' },
            h('button', { type: 'button', className: 'dsh-companion-btn is-primary', disabled: busy !== '', onClick: () => { void save(); } }, busy === 'save' ? t('profile.saving') : t('profile.save')),
            selected ? h('button', { type: 'button', className: 'dsh-companion-btn', disabled: busy !== '', onClick: () => { setTab('chat'); clearMessages(); } }, t('chat.title')) : null,
            selected && !pendingDelete ? h('button', { type: 'button', className: 'dsh-companion-btn is-danger', disabled: busy !== '', onClick: () => { setPendingDelete(true); clearMessages(); } }, t('profile.delete')) : null,
          ),
          pendingDelete ? h('div', { className: 'dsh-companion-actions' },
            h('span', { className: 'dsh-companion-hint' }, t('profile.deleteConfirm')),
            h('button', { type: 'button', className: 'dsh-companion-btn is-danger', disabled: busy === 'delete', onClick: () => { void removeCompanion(); } }, t('profile.deleteYes')),
            h('button', { type: 'button', className: 'dsh-companion-btn', disabled: busy === 'delete', onClick: () => setPendingDelete(false) }, t('profile.deleteNo')),
          ) : null,
        );
      }

      const profilesBody = companions.length === 0 && !isNew
        ? h('div', { className: 'dsh-companion-empty' },
            h('p', { className: 'dsh-companion-empty-title' }, t('empty.title')),
            h('p', { className: 'dsh-companion-empty-body' }, t('empty.body')),
            h('button', { type: 'button', className: 'dsh-companion-btn is-primary', onClick: startNew }, t('new')),
          )
        : h(React.Fragment, null,
            h('div', { className: 'dsh-companion-list' },
              h('button', { type: 'button', className: 'dsh-companion-btn', onClick: startNew }, t('new')),
              companions.length === 0 ? h('p', { className: 'dsh-companion-hint' }, t('profiles.empty')) : null,
              companions.map((item) => h('button', {
                key: item.id, type: 'button', className: 'dsh-companion-list-item' + (item.id === selectedId ? ' is-active' : ''),
                onClick: () => { clearMessages(); choose(item.id); setIsNew(false); setTab('profiles'); },
              }, h('span', { className: 'dsh-companion-list-name' }, item.name || item.id), h('span', { className: 'dsh-companion-list-id' }, item.id))),
            ),
            h('div', { className: 'dsh-companion-pane' },
              h('p', { className: 'dsh-companion-hint' }, selected ? selected.description || t('profile.derived', { preset: selected.presetId, owner: selected.owner }) : t('profile.selectHint')),
              profileFields(),
            ),
          );

      const chatBody = companions.length === 0
        ? h('div', { className: 'dsh-companion-empty' },
            h('p', { className: 'dsh-companion-empty-title' }, t('empty.title')),
            h('p', { className: 'dsh-companion-empty-body' }, t('chat.noCompanion')),
            h('button', { type: 'button', className: 'dsh-companion-btn is-primary', onClick: startNew }, t('new')),
          )
        : h('div', { className: 'dsh-companion-chat' },
            h('div', { className: 'dsh-companion-chat-toolbar' },
              h('label', { className: 'dsh-companion-field', style: { flexDirection: 'row', alignItems: 'center', gap: 8 } }, t('chat.select'),
                h('select', { className: 'dsh-companion-select', value: selectedId || '', onChange: (event) => { clearMessages(); choose(event.target.value); } },
                  h('option', { value: '', disabled: true }, t('chat.select')),
                  companions.map((item) => h('option', { key: item.id, value: item.id }, item.name || item.id)))),
              h('div', { className: 'dsh-companion-actions' },
                h('button', { type: 'button', className: 'dsh-companion-btn', disabled: !selectedId || busy !== '', onClick: () => { void whisper(); } }, busy === 'whisper' ? t('chat.whispering') : t('chat.whisper')),
                h('button', { type: 'button', className: 'dsh-companion-btn', disabled: !selectedId || busy !== '', onClick: () => { void resetChat(); } }, t('chat.reset')),
              )),
            h('p', { className: 'dsh-companion-hint' }, t('chat.note')),
            h('div', { className: 'dsh-companion-messages', role: 'log', 'aria-live': 'polite' },
              messages.length === 0 ? h('p', { className: 'dsh-companion-status' }, t('chat.empty')) : messages.map((message, index) => h('div', {
                key: String(index) + '-' + message.ts, className: 'dsh-companion-message is-' + message.role,
              }, h('span', { className: 'dsh-companion-message-role' }, message.role === 'user' ? t('chat.you') : message.role === 'assistant' ? t('chat.companion') : message.role === 'whisper' ? t('chat.whisperLabel') : ''), message.text)),
              busy === 'chat' ? h('p', { className: 'dsh-companion-status' }, t('chat.waiting')) : null,
            ),
            h('div', { className: 'dsh-companion-chat-form' },
              h('textarea', { className: 'dsh-companion-textarea', rows: 2, value: chatText, placeholder: t('chat.placeholder'), disabled: !selectedId || busy === 'chat', onChange: (event) => setChatText(event.target.value), onKeyDown: (event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); void sendChat(); } } }),
              h('div', { className: 'dsh-companion-chat-button' },
                h('button', { type: 'button', className: 'dsh-companion-btn is-primary', disabled: chatDisabled || chatText.trim() === '', onClick: () => { void sendChat(); } }, busy === 'chat' ? t('chat.sending') : t('chat.send')))),
          );

      const dialog = open && typeof document !== 'undefined' ? ReactDOM.createPortal(
        h('div', { className: 'dsh-companion-overlay', onMouseDown: (event) => { if (event.target === event.currentTarget) setOpen(false); } },
          h('section', { className: 'dsh-companion-dialog', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': titleId, tabIndex: -1 },
            h('div', { className: 'dsh-companion-head' },
              h('div', null, h('h2', { id: titleId, className: 'dsh-companion-title' }, t('panel.title')), h('p', { className: 'dsh-companion-sub' }, t('panel.subtitle'))),
              h('button', { type: 'button', className: 'dsh-companion-close', 'aria-label': t('close'), onClick: () => setOpen(false) }, '×')),
            h('div', { className: 'dsh-companion-tabs', role: 'tablist', 'aria-label': t('tabs.label') },
              h('button', { type: 'button', role: 'tab', 'aria-selected': tab === 'profiles' ? 'true' : 'false', className: 'dsh-companion-tab' + (tab === 'profiles' ? ' is-active' : ''), onClick: () => setTab('profiles') }, t('tabs.profiles')),
              h('button', { type: 'button', role: 'tab', 'aria-selected': tab === 'chat' ? 'true' : 'false', className: 'dsh-companion-tab' + (tab === 'chat' ? ' is-active' : ''), onClick: () => setTab('chat') }, t('tabs.chat'))),
            commonError, commonNotice,
            loading ? h('p', { className: 'dsh-companion-status' }, t('loading')) : h('div', { className: 'dsh-companion-body' + (tab === 'chat' ? ' is-chat' : '') }, tab === 'profiles' ? profilesBody : chatBody),
            h('p', { className: 'dsh-companion-hint' }, t('chat.whisperNote')),
          ),
        ), document.body) : null;

      return h(React.Fragment, null,
        h('style', { dangerouslySetInnerHTML: { __html: STYLES } }),
        trigger,
        dialog,
      );
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, DICT), 'dsh-companion: dictionaries');
        const BoundCompanionDock = (props) => h(CompanionDock, Object.assign({ host: ctx }, props));
        ctx.slots.inject('conversation.composer.dock', () => ctx.slots.register({
          name: 'conversation.composer.dock', id: 'companion', order: 35, locale: NS,
        }, BoundCompanionDock));
      },
    };
  },
});
