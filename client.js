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
        'panel.subtitle': '人格档案、只在伴侣内显示的日常对话与碎碎念',
        'close': '关闭',
        'tabs.label': '伴侣面板视图',
        'tabs.profiles': '伴侣档案',
        'tabs.chat': '对话',
        'loading': '正在加载…',
        'loadFailed': '加载伴侣失败：{error}',
        'genericError': '操作失败：{error}',
        'empty.title': '还没有伴侣',
        'empty.body': '创建一个 companion 档案，就能开始聊天。它会拥有只在伴侣里显示的持久对话、人格 preset 和 affect owner。',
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
        'profile.visionModel': '识图模型（可选）',
        'profile.visionModelNone': '不使用独立识图模型',
        'profile.visionModelHelp': '只在消息带图片时调用，普通文字聊天仍用当前会话模型。这里只列出声明支持图片输入的模型；选择其他模型或服务商可能产生额外费用，并把图片发送给该模型。',
        'profile.visionModelLoading': '正在读取可用的识图模型…',
        'profile.visionModelEmpty': '当前没有声明支持图片输入的可用模型。',
        'profile.visionModelMissing': '{model} · {provider}（当前配置，未在可用列表）',
        'profile.visionModelError': '读取识图模型列表失败：{error}',
        'profile.whisper': '碎碎念',
        'profile.whisperEnabled': '开启碎碎念',
        'profile.whisperPrompt': '碎碎念提示词（留空使用人格设定）',
        'profile.whisperMaxChars': '字数上限',
        'profile.whisperMinInterval': '最短间隔（秒）',
        'profile.whisperMinIntervalHelp': '两次碎碎念之间的最短间隔；0 表示不限制。',
        'profile.whisperMemory': '让碎碎念可以被回应成关系回忆',
        'profile.whisperWindow': '回应有效时间（分钟）',
        'profile.whisperMemoryHelp': '有效时间内主人回复，会把这段互动保存为关系回忆；提到的偏好或约定会先进入回忆册候选。梦话不会升级。',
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
        'chat.whisperNote': '碎碎念会出现在对话里；有效时间内回应后会保存关系回忆，长期事实先进入回忆册候选。',
        'chat.whisperNoteDisabled': '碎碎念会出现在对话里；这个伴侣已关闭碎碎念记忆，回应只会是普通聊天。',
        'chat.sessionCurrent': '当前对话',
        'chat.sessionArchived': '历史对话',
        'chat.whisperCreated': '刚刚小声说了一句，已经放进对话里。',
        'chat.whisperAwaiting': '等你回应',
        'chat.whisperAwaitingUntil': '等你回应 · {time} 前有效',
        'chat.whisperAnswered': '已回应 · 已留成一段回忆',
        'chat.whisperReplied': '已回应',
        'chat.whisperExpired': '已经飘散，只留在对话里',
        'chat.whisperDream': '梦话 · 不进入长期记忆',
        'chat.whisperArchived': '留作碎碎念记录',
        'chat.replyingTo': '正在回应它的碎碎念：“{text}”',
        'chat.cancelReply': '改为普通聊天',
        'chat.replyWhisper': '回这一句',
        'chat.replyTag': '你 · 回应碎碎念',
        'chat.legacyNote': '较早的记录来自旧桌宠存档，只读展示；新的对话保存在伴侣的对话记录里。',
        'chat.loadOlder': '加载更早的记录',
        'chat.loadingOlder': '正在加载更早记录…',
        'chat.binding': '日常对话只保存在伴侣面板，不会出现在 DSH 会话列表；需要动手的工作会另开工作会话。',
        'chat.visibleThread': '当前环境不支持面板专用对话，这段聊天暂时沿用普通 DSH 会话。',
        'chat.noBinding': '还没有日常对话；发送第一条消息后会开始。',
        'chat.savedSessions': '包含 {count} 段历史对话',
        'chat.tasks': '托付出去的任务',
        'chat.taskPreset': '{preset} · {time}',
        'chat.imageAlt': '对话图片 {index}',
        'chat.visionNote': '已由识图模型 {model} 读取图片',
        'chat.imageFallbackNote': '图片已保存；当前未能识别内容',
        'chat.transcriptWarning': '部分会话暂时无法读取，已显示其余记录。',
        'chat.whisperDisabled': '这个伴侣没有开启碎碎念。',
        'chat.whisperThrottled': '刚刚已经说过一句碎碎念了，约 {seconds} 秒后再试。',
        'chat.noCompanion': '先创建一个伴侣再开始对话。',
        'chat.reset': '开始新对话',
        'chat.resetDone': '下一条消息会开启一段新的日常对话。',
        'chat.you': '你',
        'chat.companion': '伴侣',
        'chat.whisperLabel': '碎碎念',
        'chat.noReply': '伴侣没有返回文本回复。',
        'chat.timeout': '等待超时，回复可能稍后出现。',
        'chat.error': '发送失败：{error}',
        'chat.note': '日常对话会保留人格、记忆和 affect；需要实际动手时，它会交给独立的工作会话。',
        'chat.openTask': '打开工作会话',
        'chat.session': '会话 {session}',
        'chat.waiting': '等它想一想…',
      },
      en: {
        'dock.label': 'Companion',
        'dock.tooltip': 'Companions: personas, chat, and whispers',
        'panel.title': 'Companion',
        'panel.subtitle': 'Persona profiles, panel-only daily chat, and whispers',
        'close': 'Close',
        'tabs.label': 'Companion panel views',
        'tabs.profiles': 'Profiles',
        'tabs.chat': 'Chat',
        'loading': 'Loading…',
        'loadFailed': 'Could not load companions: {error}',
        'genericError': 'Action failed: {error}',
        'empty.title': 'No companions yet',
        'empty.body': 'Create a companion profile to start chatting. It gets a persistent panel-only conversation, persona preset, and affect owner.',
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
        'profile.visionModel': 'Vision model (optional)',
        'profile.visionModelNone': 'No separate vision model',
        'profile.visionModelHelp': 'Called only for messages with images; text chat keeps using the session model. Only models that declare image input are listed. Choosing another model or provider may add costs and sends the images to that model.',
        'profile.visionModelLoading': 'Loading available vision models…',
        'profile.visionModelEmpty': 'No available model currently declares image input.',
        'profile.visionModelMissing': '{model} · {provider} (configured, not currently listed)',
        'profile.visionModelError': 'Could not load vision models: {error}',
        'profile.whisper': 'Whisper',
        'profile.whisperEnabled': 'Enable whispers',
        'profile.whisperPrompt': 'Whisper prompt (blank uses the persona)',
        'profile.whisperMaxChars': 'Character limit',
        'profile.whisperMinInterval': 'Minimum interval (seconds)',
        'profile.whisperMinIntervalHelp': 'Minimum gap between whispers; 0 disables the cooldown.',
        'profile.whisperMemory': 'Let answers to whispers become relationship memories',
        'profile.whisperWindow': 'Reply window (minutes)',
        'profile.whisperMemoryHelp': 'A reply inside the window saves the exchange as a relationship memory. Mentioned preferences or promises start as Memory Book candidates. Dream talk is never promoted.',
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
        'chat.whisperNote': 'Whispers appear in chat. A reply inside the window becomes a relationship memory; durable facts start as Memory Book candidates.',
        'chat.whisperNoteDisabled': 'Whispers appear in chat. Whisper memory is off for this companion, so replies remain ordinary chat.',
        'chat.sessionCurrent': 'Current conversation',
        'chat.sessionArchived': 'Earlier conversation',
        'chat.whisperCreated': 'A quiet thought was just added to the conversation.',
        'chat.whisperAwaiting': 'Waiting for your reply',
        'chat.whisperAwaitingUntil': 'Waiting for your reply · valid until {time}',
        'chat.whisperAnswered': 'Answered · saved as a memory of the moment',
        'chat.whisperReplied': 'Answered',
        'chat.whisperExpired': 'Faded · kept only as conversation history',
        'chat.whisperDream': 'Dream talk · never becomes long-term memory',
        'chat.whisperArchived': 'Kept as a whisper record',
        'chat.replyingTo': 'Replying to its whisper: “{text}”',
        'chat.cancelReply': 'Just chat instead',
        'chat.replyWhisper': 'Reply to this',
        'chat.replyTag': 'You · replying to a whisper',
        'chat.legacyNote': 'Older entries are read-only history from the former pet archive; new conversation is stored in the companion transcript.',
        'chat.loadOlder': 'Load earlier records',
        'chat.loadingOlder': 'Loading earlier records…',
        'chat.binding': 'Daily chat stays in the companion panel and never appears in the DSH session list; work that needs action gets its own work session.',
        'chat.visibleThread': 'Panel-only chat is unavailable in this environment, so this conversation temporarily uses an ordinary DSH session.',
        'chat.noBinding': 'No daily conversation yet. The first message will start one.',
        'chat.savedSessions': '{count} earlier conversation(s) included',
        'chat.tasks': 'Delegated tasks',
        'chat.taskPreset': '{preset} · {time}',
        'chat.imageAlt': 'Conversation image {index}',
        'chat.visionNote': 'Image read by vision model {model}',
        'chat.imageFallbackNote': 'Image saved; its contents were not recognized',
        'chat.transcriptWarning': 'Some sessions could not be read; the rest of the record is shown.',
        'chat.whisperDisabled': 'Whispers are disabled for this companion.',
        'chat.whisperThrottled': 'A whisper was just generated; try again in about {seconds} seconds.',
        'chat.noCompanion': 'Create a companion before chatting.',
        'chat.reset': 'New conversation',
        'chat.resetDone': 'The next message will start a fresh daily conversation.',
        'chat.you': 'You',
        'chat.companion': 'Companion',
        'chat.whisperLabel': 'Whisper',
        'chat.noReply': 'The companion returned no text reply.',
        'chat.timeout': 'Timed out waiting for a reply.',
        'chat.error': 'Send failed: {error}',
        'chat.note': 'Daily chat keeps the persona, memory and affect; work that needs action goes to a separate work session.',
        'chat.openTask': 'Open work session',
        'chat.session': 'session {session}',
        'chat.waiting': 'Waiting for it to think…',
      },
    };

    const STYLES = [
      '.dsh-companion-trigger { display: inline-flex; align-items: center; gap: 6px; min-height: 24px; padding: 0 9px; border: 0; border-radius: 999px; background: transparent; color: var(--dsw-alias-label-secondary); font: inherit; font-size: 12px; line-height: 24px; cursor: pointer; white-space: nowrap; }',
      '.dsh-companion-trigger:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }',
      '.dsh-companion-trigger-icon { width: 14px; height: 14px; flex: none; display: block; }',
      '.dsh-companion-overlay { position: fixed; inset: 0; z-index: 1300; display: flex; align-items: center; justify-content: center; padding: 16px; background: var(--dsw-alias-bg-mask-1, rgba(0, 0, 0, .24)); }',
      '.dsh-companion-dialog { box-sizing: border-box; width: min(94vw, 920px); height: min(86dvh, 780px); max-height: calc(100dvh - 32px); display: flex; flex-direction: column; gap: 12px; padding: 18px; border: 1px solid var(--dsw-alias-border-l2); border-radius: var(--dsw-radius-lg, 12px); background: var(--dsw-alias-bg-overlay, var(--dsw-alias-bg-layer-1, #fff)); color: var(--dsw-alias-label-primary); box-shadow: 0 20px 60px rgba(0, 0, 0, .28); }',
      '.dsh-companion-dialog:focus { outline: none; }',
      '.dsh-companion-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }',
      '.dsh-companion-title { margin: 0; font-size: 16px; line-height: 22px; font-weight: 600; }',
      '.dsh-companion-sub { margin: 2px 0 0; font-size: 12px; line-height: 18px; color: var(--dsw-alias-label-secondary); }',
      '.dsh-companion-close { flex: none; width: 32px; height: 32px; display: inline-flex; align-items: center; justify-content: center; border: 0; border-radius: 8px; background: transparent; color: var(--dsw-alias-label-secondary); font: inherit; font-size: 20px; line-height: 1; cursor: pointer; }',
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
      '.dsh-companion-message.is-whisper.is-awaiting { border-color: var(--dsw-alias-state-business-primary); color: var(--dsw-alias-label-primary); background: var(--dsw-alias-interactive-bg-hover); }',
      '.dsh-companion-message.is-whisper.is-expired, .dsh-companion-message.is-whisper.is-archived { opacity: .68; }',
      '.dsh-companion-whisper-meta { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; margin-top: 6px; font-size: 11px; line-height: 16px; font-style: normal; }',
      '.dsh-companion-message-images { display: flex; flex-wrap: wrap; gap: 6px; }',
      '.dsh-companion-message-note { display: block; margin-top: 4px; color: var(--dsw-alias-label-secondary); font-size: 11px; line-height: 16px; font-style: normal; }',
      '.dsh-companion-message-image { display: block; max-width: min(100%, 320px); max-height: 260px; margin-top: 6px; border-radius: 8px; object-fit: contain; cursor: zoom-in; }',
      '.dsh-companion-link-btn { appearance: none; display: inline-flex; align-items: center; justify-content: center; min-height: 24px; min-width: 24px; padding: 0 4px; border: 0; background: transparent; color: var(--dsw-alias-label-secondary); font: inherit; font-size: 11px; line-height: 16px; text-decoration: underline; cursor: pointer; }',
      '.dsh-companion-link-btn:hover, .dsh-companion-link-btn:focus-visible { color: var(--dsw-alias-label-primary); }',
      '.dsh-companion-reply-chip { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 6px 10px; border: 1px dashed var(--dsw-alias-border-l3); border-radius: 8px; color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 18px; }',
      '.dsh-companion-reply-chip > span { min-width: 0; overflow-wrap: anywhere; }',
      '.dsh-companion-tasks { border-top: 1px solid var(--dsw-alias-border-l2); padding-top: 6px; color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 18px; }',
      '.dsh-companion-tasks summary { cursor: pointer; }',
      '.dsh-companion-task { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 4px 0; color: var(--dsw-alias-label-primary); }',
      '.dsh-companion-task-main { display: flex; flex-direction: column; min-width: 0; }',
      '.dsh-companion-task-main > span { overflow-wrap: anywhere; }',
      '.dsh-companion-task small { color: var(--dsw-alias-label-secondary); white-space: nowrap; }',
      '.dsh-companion-message.is-pending { opacity: .62; }',
      '.dsh-companion-chat-form { display: flex; gap: 8px; align-items: flex-end; }',
      '.dsh-companion-chat-form .dsh-companion-textarea { flex: 1; min-height: 42px; max-height: 140px; resize: vertical; }',
      '.dsh-companion-chat-button { flex: none; display: flex; gap: 6px; align-items: center; }',
      '.dsh-companion-sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }',
      '.dsh-companion-trigger:focus-visible, .dsh-companion-close:focus-visible, .dsh-companion-tab:focus-visible, .dsh-companion-btn:focus-visible, .dsh-companion-link-btn:focus-visible { outline: 2px solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary)); outline-offset: 2px; }',
      '@media (max-width: 700px) { .dsh-companion-overlay { padding: 0; } .dsh-companion-dialog { width: 100vw; height: 100dvh; max-height: none; border-radius: 0; padding: 12px; gap: 10px; } .dsh-companion-body { grid-template-columns: 1fr; } .dsh-companion-list { max-height: 132px; border-right: 0; border-bottom: 1px solid var(--dsw-alias-border-l2); padding: 0 0 8px; } .dsh-companion-field-row { grid-template-columns: 1fr; } }',
    ].join('\n');

    function visionModelKey(provider, model) {
      return JSON.stringify([String(provider || ''), String(model || '')]);
    }

    function emptyForm() {
      return { id: '', name: '', description: '', persona: '', instructions: '', taskPreset: 'standard', cwd: '', visionModel: null, whisper: { enabled: true, prompt: '', maxChars: 120, minIntervalSec: 60, memoryEnabled: true, replyWindowMin: 15 } };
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
        visionModel: c.visionModel && typeof c.visionModel.provider === 'string' && typeof c.visionModel.model === 'string' && c.visionModel.provider && c.visionModel.model ? { provider: c.visionModel.provider, model: c.visionModel.model } : null,
        whisper: { enabled: w.enabled === true, prompt: w.prompt || '', maxChars: Number.isFinite(w.maxChars) ? w.maxChars : 120, minIntervalSec: Math.max(0, Math.round(interval / 1000)), memoryEnabled: w.memoryEnabled !== false, replyWindowMin: Math.max(1, Math.min(120, Math.round((Number.isFinite(w.replyWindowMs) ? w.replyWindowMs : 900000) / 60000))) },
      };
    }

    function formToPayload(form, creating) {
      const whisper = form.whisper || {};
      const chars = Number(whisper.maxChars);
      const seconds = Number(whisper.minIntervalSec);
      const minutes = Number(whisper.replyWindowMin);
      const payload = {
        name: form.name,
        description: form.description,
        persona: form.persona,
        instructions: form.instructions,
        taskPreset: form.taskPreset,
        cwd: form.cwd,
        visionModel: form.visionModel && form.visionModel.provider && form.visionModel.model ? { provider: form.visionModel.provider, model: form.visionModel.model } : null,
        whisper: {
          enabled: whisper.enabled === true,
          prompt: whisper.prompt,
          maxChars: Number.isFinite(chars) ? chars : 120,
          minIntervalMs: Number.isFinite(seconds) ? Math.max(0, seconds) * 1000 : 60000,
          memoryEnabled: whisper.memoryEnabled !== false,
          replyWindowMs: Number.isFinite(minutes) ? Math.max(1, Math.min(120, minutes)) * 60000 : 900000,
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

    function attachmentUrl(id) {
      try { return new URL('dsh-companion/attachment?id=' + encodeURIComponent(id), document.baseURI).toString(); }
      catch { return 'dsh-companion/attachment?id=' + encodeURIComponent(id); }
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
      const [transcript, setTranscript] = useState([]);
      const [olderCursor, setOlderCursor] = useState(null);
      const [hasOlder, setHasOlder] = useState(false);
      const [tasks, setTasks] = useState([]);
      const [conversation, setConversation] = useState(null);
      const [legacyCount, setLegacyCount] = useState(0);
      const [transcriptWarnings, setTranscriptWarnings] = useState([]);
      const [visionModels, setVisionModels] = useState([]);
      const [visionModelsLoading, setVisionModelsLoading] = useState(false);
      const [visionModelsError, setVisionModelsError] = useState('');
      const [transcriptLoading, setTranscriptLoading] = useState(false);
      const [replyToId, setReplyToId] = useState(null);
      const [pendingText, setPendingText] = useState('');
      const [savedSessions, setSavedSessions] = useState([]);
      const transcriptRequestRef = useRef(0);
      const transcriptForRef = useRef(null);
      const messagesRef = useRef(null);
      const preserveScrollRef = useRef(null);
      const triggerRef = useRef(null);
      const dialogRef = useRef(null);
      const [pendingDelete, setPendingDelete] = useState(false);
      const [isNew, setIsNew] = useState(false);
      const titleId = 'dsh-companion-title-' + String(useId()).replace(/[^a-zA-Z0-9_-]/g, '');

      function say(message) { setNotice(message); setError(''); }
      function clearMessages() { setError(''); setNotice(''); }
      function workSessionNavigator() {
        try { const service = host && typeof host.get === 'function' ? host.get('uiWorkspace') : null; if (service && typeof service.openSession === 'function') return service; } catch { /* optional navigation service */ }
        try { return host && host.uiWorkspace && typeof host.uiWorkspace.openSession === 'function' ? host.uiWorkspace : null; } catch { return null; }
      }
      function openTaskSession(sessionId) {
        const workspace = workSessionNavigator();
        if (!workspace) return;
        setOpen(false);
        try { workspace.openSession(sessionId); } catch { /* navigation failure leaves the panel usable */ }
      }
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
        transcriptRequestRef.current += 1;
        transcriptForRef.current = null;
        setTranscript([]);
        setOlderCursor(null);
        setHasOlder(false);
        setTasks([]);
        setConversation(null);
        setLegacyCount(0);
        setTranscriptWarnings([]);
        setReplyToId(null);
        setPendingText('');
        setSavedSessions([]);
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
      async function loadModels() {
        setVisionModelsLoading(true);
        setVisionModelsError('');
        try {
          const data = await postCompanion({ action: 'listModels' });
          const list = (Array.isArray(data.models) ? data.models : []).filter((item) => item && typeof item.provider === 'string' && typeof item.id === 'string' && Array.isArray(item.inputModalities) && item.inputModalities.includes('image'));
          setVisionModels(list);
        } catch (err) {
          setVisionModelsError(err && err.message ? err.message : String(err || ''));
        } finally { setVisionModelsLoading(false); }
      }
      async function loadTranscript(companionId, options = {}) {
        const id = companionId || selectedId;
        if (!id) return false;
        const requestId = transcriptRequestRef.current + 1;
        transcriptRequestRef.current = requestId;
        transcriptForRef.current = id;
        setTranscriptLoading(true);
        try {
          const payload = { action: 'getTranscript', companionId: id, limit: Number.isFinite(options.limit) ? options.limit : 120 };
          if (Number.isFinite(options.before)) payload.before = options.before;
          const data = await postCompanion(payload);
          if (transcriptRequestRef.current !== requestId) return false;
          const incoming = Array.isArray(data.messages) ? data.messages : [];
          if (options.prepend) {
            setTranscript((previous) => {
              const known = new Set(incoming.map((item) => item.id));
              return incoming.concat(previous.filter((item) => !known.has(item.id)));
            });
          } else setTranscript(incoming);
          setOlderCursor(Number.isFinite(data.olderCursor) ? data.olderCursor : null);
          setHasOlder(data.hasMore === true);
          setConversation(data.conversation || null);
          setLegacyCount(data.sources && Number.isFinite(data.sources.legacy) ? data.sources.legacy : 0);
          setTranscriptWarnings(Array.isArray(data.warnings) ? data.warnings : []);
          setSavedSessions(Array.isArray(data.sessions) ? data.sessions : []);
          return true;
        } catch (err) {
          if (transcriptRequestRef.current === requestId) showError('genericError', err);
          return false;
        } finally {
          if (transcriptRequestRef.current === requestId) setTranscriptLoading(false);
        }
      }
      async function loadTasks(companionId) {
        try {
          const data = await postCompanion({ action: 'listTasks', companionId, limit: 20 });
          if (transcriptForRef.current === companionId) setTasks(Array.isArray(data.tasks) ? data.tasks : []);
        } catch (err) { /* transcript remains usable if task metadata cannot be read */ }
      }
      useEffect(() => {
        if (open) { void load(); void loadModels(); }
      }, [open]);
      useEffect(() => {
        if (!open || tab !== 'chat' || !selectedId) return;
        void loadTranscript(selectedId);
        void loadTasks(selectedId);
      }, [open, tab, selectedId]);
      // 聊天记录按时间正序显示，但进入面板、切换伴侣、发送消息或收到新回复时
      // 默认停在最底部，用户不需要每次都手动把滚动条拉到最新位置。加载更早记录
      // 时 preserveScrollRef 会保留当前视口，避免把正在读的旧消息突然顶走。
      useEffect(() => {
        if (!open || tab !== 'chat') return undefined;
        const scroller = messagesRef.current;
        if (!scroller) return undefined;
        const preserve = preserveScrollRef.current;
        if (preserve) {
          scroller.scrollTop = preserve.top + Math.max(0, scroller.scrollHeight - preserve.height);
          preserveScrollRef.current = null;
        } else {
          scroller.scrollTop = scroller.scrollHeight;
        }
        return undefined;
      }, [open, tab, selectedId, transcript, pendingText, busy]);
      useEffect(() => {
        if (!open) return undefined;
        const previousFocus = document.activeElement;
        const background = document.getElementById('root');
        const priorInert = background ? background.getAttribute('inert') : null;
        const priorAriaHidden = background ? background.getAttribute('aria-hidden') : null;
        if (background) { background.setAttribute('inert', ''); background.setAttribute('aria-hidden', 'true'); }
        const focusTimer = setTimeout(() => { if (dialogRef.current) dialogRef.current.focus(); }, 0);
        function onKey(event) {
          if (event.key === 'Escape') { event.preventDefault(); setOpen(false); return; }
          if (event.key !== 'Tab' || !dialogRef.current) return;
          const focusable = Array.from(dialogRef.current.querySelectorAll('button:not([disabled]),input:not([disabled]),textarea:not([disabled]),select:not([disabled]),a[href],[tabindex]:not([tabindex="-1"])'));
          if (focusable.length === 0) { event.preventDefault(); dialogRef.current.focus(); return; }
          const first = focusable[0]; const last = focusable[focusable.length - 1];
          if (event.shiftKey && (document.activeElement === first || document.activeElement === dialogRef.current)) { event.preventDefault(); last.focus(); }
          else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
        }
        document.addEventListener('keydown', onKey);
        return () => {
          clearTimeout(focusTimer);
          document.removeEventListener('keydown', onKey);
          if (background) {
            if (priorInert === null) background.removeAttribute('inert'); else background.setAttribute('inert', priorInert);
            if (priorAriaHidden === null) background.removeAttribute('aria-hidden'); else background.setAttribute('aria-hidden', priorAriaHidden);
          }
          if (previousFocus && typeof previousFocus.focus === 'function' && document.contains(previousFocus)) previousFocus.focus();
        };
      }, [open]);

      function updateField(key, value) { setForm((previous) => ({ ...previous, [key]: value })); }
      function updateVisionModel(value) {
        if (!value) { updateField('visionModel', null); return; }
        try {
          const pair = JSON.parse(value);
          if (Array.isArray(pair) && typeof pair[0] === 'string' && typeof pair[1] === 'string' && pair[0] && pair[1]) updateField('visionModel', { provider: pair[0], model: pair[1] });
        } catch (err) { /* ignore malformed select values */ }
      }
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
          choose(remaining[0] ? remaining[0].id : null, remaining);
          say('');
        } catch (err) { showError('genericError', err); }
        finally { setBusy(''); }
      }
      async function sendChat() {
        const text = chatText.trim();
        if (!selectedId || !text || busy) return;
        const companionId = selectedId;
        const replyTarget = replyToId;
        setChatText('');
        setPendingText(text);
        setBusy('chat');
        clearMessages();
        try {
          const data = await postCompanion({ action: 'chatAndWait', companionId, text, timeoutMs: 120000, replyToWhisperId: replyTarget || null });
          setReplyToId(null);
          setPendingText('');
          const ok = await loadTranscript(companionId, { limit: 500 });
          await loadTasks(companionId);
          if (ok) {
            if (data.timedOut) say(t('chat.timeout'));
            else if (!(typeof data.reply === 'string' && data.reply.trim())) say(t('chat.noReply'));
          }
        } catch (err) {
          setPendingText('');
          showError('chat.error', err);
          await loadTranscript(companionId, { limit: 500 });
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
          const ok = await loadTranscript(companionId, { limit: 500 });
          if (ok) say(t('chat.whisperCreated'));
        } catch (err) { showError('genericError', err); }
        finally { setBusy(''); }
      }
      async function resetChat() {
        if (!selectedId || busy) return;
        setBusy('reset');
        clearMessages();
        try {
          await postCompanion({ action: 'resetConversation', companionId: selectedId });
          setReplyToId(null);
          const ok = await loadTranscript(selectedId, { limit: 500 });
          if (ok) say(t('chat.resetDone'));
        } catch (err) { showError('genericError', err); }
        finally { setBusy(''); }
      }
      async function loadOlder() {
        if (!selectedId || !hasOlder || !Number.isFinite(olderCursor) || transcriptLoading) return;
        const scroller = messagesRef.current;
        preserveScrollRef.current = scroller ? { top: scroller.scrollTop, height: scroller.scrollHeight } : null;
        const ok = await loadTranscript(selectedId, { before: olderCursor, limit: 120, prepend: true });
        if (!ok) preserveScrollRef.current = null;
      }

      function onTabKeyDown(event) {
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
        event.preventDefault();
        const order = ['profiles', 'chat'];
        let next = tab;
        if (event.key === 'Home') next = order[0];
        else if (event.key === 'End') next = order[order.length - 1];
        else {
          const index = order.indexOf(tab);
          next = order[(index + (event.key === 'ArrowRight' ? 1 : -1) + order.length) % order.length];
        }
        setTab(next);
        const targetId = titleId + '-tab-' + next;
        setTimeout(() => { const target = document.getElementById(targetId); if (target) target.focus(); }, 0);
      }

      function onComposerKeyDown(event) {
        if (event.key !== 'Enter' || event.shiftKey) return;
        if ((event.nativeEvent && event.nativeEvent.isComposing) || event.keyCode === 229) return;
        event.preventDefault();
        void sendChat();
      }

      const selected = companions.find((item) => item.id === selectedId) || null;
      const messages = selectedId ? transcript : [];
      const activeReply = replyToId ? transcript.find((item) => item.role === 'whisper' && item.whisper && item.whisper.id === replyToId && item.whisper.status === 'awaiting') : null;
      const chatDisabled = busy !== '' || !selectedId;
      const whisperDisabled = busy !== '' || !selectedId;
      const creating = isNew || !selectedId || !companions.some((item) => item.id === form.id);

      const trigger = h('button', {
        ref: triggerRef, type: 'button', className: 'dsh-companion-trigger', title: t('dock.tooltip'), 'aria-haspopup': 'dialog',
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
          (() => {
            const configured = form.visionModel && form.visionModel.provider && form.visionModel.model ? form.visionModel : null;
            const configuredKey = configured ? visionModelKey(configured.provider, configured.model) : '';
            const configuredListed = configured && visionModels.some((item) => item.provider === configured.provider && item.id === configured.model);
            const modelStatus = visionModelsLoading ? t('profile.visionModelLoading') : visionModelsError ? t('profile.visionModelError', { error: visionModelsError }) : visionModels.length === 0 ? t('profile.visionModelEmpty') : '';
            return h(React.Fragment, null,
              h('label', { className: 'dsh-companion-field' }, t('profile.visionModel'),
                h('select', { className: 'dsh-companion-input', value: configuredKey, onChange: (event) => updateVisionModel(event.target.value) },
                  h('option', { value: '' }, t('profile.visionModelNone')),
                  configured && !configuredListed ? h('option', { value: configuredKey }, t('profile.visionModelMissing', { model: configured.model, provider: configured.provider })) : null,
                  visionModels.map((item) => h('option', { key: visionModelKey(item.provider, item.id), value: visionModelKey(item.provider, item.id) }, (item.name || item.id) + ' · ' + (item.providerName || item.provider))),
                ),
              ),
              h('p', { className: 'dsh-companion-hint' }, t('profile.visionModelHelp')),
              modelStatus ? h('p', { className: 'dsh-companion-hint', role: visionModelsError ? 'alert' : undefined }, modelStatus) : null,
            );
          })(),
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
              h('label', { className: 'dsh-companion-field' }, t('profile.whisperWindow'),
                h('input', { className: 'dsh-companion-input', type: 'number', min: 1, max: 120, value: form.whisper.replyWindowMin, onChange: (event) => updateWhisper('replyWindowMin', Number(event.target.value)) })),
            ),
            h('p', { className: 'dsh-companion-hint' }, t('profile.whisperMinIntervalHelp')),
            h('label', { className: 'dsh-companion-hint', style: { display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' } },
              h('input', { type: 'checkbox', checked: form.whisper.memoryEnabled !== false, onChange: (event) => updateWhisper('memoryEnabled', event.target.checked) }),
              t('profile.whisperMemory')),
            h('p', { className: 'dsh-companion-hint' }, t('profile.whisperMemoryHelp')),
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

      function whisperStatusText(contract) {
        if (!contract) return '';
        if (contract.kind === 'sleep-talk') return t('chat.whisperDream');
        if (contract.status === 'awaiting') {
          if (Number.isFinite(contract.expiresAt)) {
            const time = new Date(contract.expiresAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            return t('chat.whisperAwaitingUntil', { time });
          }
          return t('chat.whisperAwaiting');
        }
        if (contract.status === 'answered') return Array.isArray(contract.memoryIds) && contract.memoryIds.length > 0 ? t('chat.whisperAnswered') : t('chat.whisperReplied');
        if (contract.status === 'expired') return t('chat.whisperExpired');
        return t('chat.whisperArchived');
      }

      const transcriptRows = messages.map((message) => {
        const contract = message.role === 'whisper' ? message.whisper : null;
        const roleLabel = message.replyToWhisperId
          ? t('chat.replyTag')
          : message.role === 'user' ? t('chat.you') : message.role === 'assistant' ? t('chat.companion') : message.role === 'whisper' ? t('chat.whisperLabel') : '';
        const images = Array.isArray(message.images) ? message.images : [];
        return h('div', { key: message.id || String(message.ts) + '-' + message.role, className: 'dsh-companion-message is-' + message.role + (contract ? ' is-' + contract.status : '') },
          h('span', { className: 'dsh-companion-message-role' }, roleLabel),
          message.text,
          images.length > 0 ? h('div', { className: 'dsh-companion-message-images' }, images.map((image, index) => h('a', {
            key: image.attachmentId + '-' + index, href: attachmentUrl(image.attachmentId), target: '_blank', rel: 'noopener noreferrer',
          }, h('img', { className: 'dsh-companion-message-image', src: attachmentUrl(image.attachmentId), alt: t('chat.imageAlt', { index: index + 1 }), loading: 'lazy' })))) : null,
          message.imageDelivery === 'vision' && message.visionModel ? h('span', { className: 'dsh-companion-message-note' }, t('chat.visionNote', { model: message.visionModel.model })) : message.imageFallback ? h('span', { className: 'dsh-companion-message-note' }, t('chat.imageFallbackNote')) : null,
          contract ? h('div', { className: 'dsh-companion-whisper-meta' },
            h('span', null, whisperStatusText(contract)),
            contract.status === 'awaiting' ? h('button', { type: 'button', className: 'dsh-companion-link-btn', onClick: () => { setReplyToId(contract.id); } }, t('chat.replyWhisper')) : null,
          ) : null);
      });
      const olderButton = hasOlder ? h('button', { type: 'button', className: 'dsh-companion-link-btn', disabled: transcriptLoading, onClick: () => { void loadOlder(); } }, transcriptLoading ? t('chat.loadingOlder') : t('chat.loadOlder')) : null;
      const sessionList = savedSessions.length > 0 ? h('details', { className: 'dsh-companion-tasks' },
        h('summary', null, t('chat.savedSessions', { count: savedSessions.length })),
        savedSessions.slice().reverse().map((session) => h('div', { className: 'dsh-companion-task', key: session.sessionId },
          h('span', null, conversation && session.sessionId === conversation.sessionId ? t('chat.sessionCurrent') : t('chat.sessionArchived')),
          h('small', null, Number.isFinite(session.createdAt) ? new Date(session.createdAt).toLocaleDateString() : ''))),
      ) : null;
      const canOpenWorkSession = !!workSessionNavigator();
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
            h('p', { className: 'dsh-companion-hint' }, !conversation ? t('chat.noBinding') : conversation.surface === 'panel' ? t('chat.binding') : t('chat.visibleThread')),
            sessionList,
            h('p', { className: 'dsh-companion-hint' }, t('chat.note')),
            legacyCount > 0 ? h('p', { className: 'dsh-companion-hint' }, t('chat.legacyNote')) : null,
            transcriptWarnings.length > 0 ? h('p', { className: 'dsh-companion-hint' }, t('chat.transcriptWarning')) : null,
            h('div', { ref: messagesRef, className: 'dsh-companion-messages', role: 'log', 'aria-live': 'polite' },
              olderButton,
              messages.length === 0 && !transcriptLoading ? h('p', { className: 'dsh-companion-status' }, t('chat.empty')) : transcriptRows,
              pendingText ? h('div', { className: 'dsh-companion-message is-user is-pending' }, h('span', { className: 'dsh-companion-message-role' }, t('chat.you')), pendingText) : null,
              busy === 'chat' ? h('p', { className: 'dsh-companion-status' }, t('chat.waiting')) : null,
            ),
            tasks.length > 0 ? h('details', { className: 'dsh-companion-tasks' },
              h('summary', null, t('chat.tasks') + ' (' + tasks.length + ')'),
              tasks.map((task) => h('div', { className: 'dsh-companion-task', key: task.sessionId },
                h('div', { className: 'dsh-companion-task-main' },
                  h('span', null, task.title || task.sessionId),
                  h('small', null, t('chat.taskPreset', { preset: task.preset || 'standard', time: new Date(task.createdAt).toLocaleDateString() }))),
                canOpenWorkSession ? h('button', { type: 'button', className: 'dsh-companion-link-btn', onClick: () => { openTaskSession(task.sessionId); } }, t('chat.openTask')) : null)),
            ) : null,
            activeReply ? h('div', { className: 'dsh-companion-reply-chip' },
              h('span', null, t('chat.replyingTo', { text: activeReply.text })),
              h('button', { type: 'button', className: 'dsh-companion-link-btn', onClick: () => { setReplyToId(null); } }, t('chat.cancelReply')),
            ) : null,
            h('div', { className: 'dsh-companion-chat-form' },
              h('textarea', { className: 'dsh-companion-textarea', rows: 2, value: chatText, placeholder: t('chat.placeholder'), disabled: !selectedId || busy === 'chat', onChange: (event) => setChatText(event.target.value), onKeyDown: onComposerKeyDown }),
              h('div', { className: 'dsh-companion-chat-button' },
                h('button', { type: 'button', className: 'dsh-companion-btn is-primary', disabled: chatDisabled || chatText.trim() === '', onClick: () => { void sendChat(); } }, busy === 'chat' ? t('chat.sending') : t('chat.send')))),
          );

      const dialog = open && typeof document !== 'undefined' ? ReactDOM.createPortal(
        h('div', { className: 'dsh-companion-overlay', onMouseDown: (event) => { if (event.target === event.currentTarget) setOpen(false); } },
          h('section', { ref: dialogRef, className: 'dsh-companion-dialog', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': titleId, tabIndex: -1 },
            h('div', { className: 'dsh-companion-head' },
              h('div', null, h('h2', { id: titleId, className: 'dsh-companion-title' }, t('panel.title')), h('p', { className: 'dsh-companion-sub' }, t('panel.subtitle'))),
              h('button', { type: 'button', className: 'dsh-companion-close', 'aria-label': t('close'), onClick: () => setOpen(false) }, '×')),
            h('div', { className: 'dsh-companion-tabs', role: 'tablist', 'aria-label': t('tabs.label'), onKeyDown: onTabKeyDown },
              h('button', { type: 'button', id: titleId + '-tab-profiles', role: 'tab', 'aria-controls': titleId + '-panel-profiles', 'aria-selected': tab === 'profiles' ? 'true' : 'false', tabIndex: tab === 'profiles' ? 0 : -1, className: 'dsh-companion-tab' + (tab === 'profiles' ? ' is-active' : ''), onClick: () => setTab('profiles') }, t('tabs.profiles')),
              h('button', { type: 'button', id: titleId + '-tab-chat', role: 'tab', 'aria-controls': titleId + '-panel-chat', 'aria-selected': tab === 'chat' ? 'true' : 'false', tabIndex: tab === 'chat' ? 0 : -1, className: 'dsh-companion-tab' + (tab === 'chat' ? ' is-active' : ''), onClick: () => setTab('chat') }, t('tabs.chat'))),
            commonError, commonNotice,
            loading ? h('p', { className: 'dsh-companion-status' }, t('loading')) : h('div', { className: 'dsh-companion-body' + (tab === 'chat' ? ' is-chat' : ''), id: titleId + '-panel-' + tab, role: 'tabpanel', 'aria-labelledby': titleId + '-tab-' + tab }, tab === 'profiles' ? profilesBody : chatBody),
            h('p', { className: 'dsh-companion-hint' }, t(selected && selected.whisper && selected.whisper.memoryEnabled === false ? 'chat.whisperNoteDisabled' : 'chat.whisperNote')),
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
