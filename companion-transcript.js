/**
 * Pure helpers for companion transcripts and whisper-derived memories.
 * The canonical conversation remains the DSH session log; these functions only
 * project display records and conservative memory candidates from it.
 */
const ATTACHMENT_ID = /^sha256:[a-f0-9]{64}$/;
const MEDIA_TYPES = new Set(["image/png", "image/jpeg", "image/webp", "image/gif"]);

function objectData(value) {
  if (typeof value === "string") { try { return JSON.parse(value); } catch { return null; } }
  return value && typeof value === "object" ? value : null;
}

export function normalizeAttachment(value) {
  if (!value || typeof value !== "object") return null;
  const id = typeof value.attachmentId === "string" ? value.attachmentId : "";
  if (!ATTACHMENT_ID.test(id)) return null;
  const mediaType = typeof value.mediaType === "string" && MEDIA_TYPES.has(value.mediaType) ? value.mediaType : "image/png";
  const number = (v) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.trunc(v) : 0);
  return { attachmentId: id, mediaType, bytes: number(value.bytes), width: number(value.width), height: number(value.height) };
}

function textFromContent(content) {
  if (!Array.isArray(content)) return "";
  return content.filter((part) => part && part.type === "text" && typeof part.text === "string").map((part) => part.text).join("\n").trim();
}

function imagesFromContent(content) {
  if (!Array.isArray(content)) return [];
  const out = [];
  for (const part of content) {
    if (!part || part.type !== "image") continue;
    const ref = normalizeAttachment(part.attachment || part.image || part);
    if (ref) out.push(ref);
  }
  return out;
}

/** Project only human-visible user/assistant text and user images from DSH session events. */
export function extractSessionTranscript(sessionId, events) {
  const out = [];
  for (const raw of Array.isArray(events) ? events : []) {
    if (!raw || typeof raw !== "object") continue;
    const data = objectData(raw.data);
    if (!data) continue;
    if (raw.type === "user/message") {
      const source = data.source && typeof data.source === "object" ? data.source : {};
      if (source.kind !== "user") continue;
      const text = textFromContent(data.content);
      const images = imagesFromContent(data.content);
      if (!text && images.length === 0) continue;
      out.push({ id: String(sessionId) + ":" + String(raw.seq), role: "user", text, ts: Number.isFinite(raw.time) ? raw.time : 0, source: "session", ...(images.length ? { images } : {}) });
    } else if (raw.type === "assistant/message") {
      const message = data.message && typeof data.message === "object" ? data.message : data;
      const text = textFromContent(message.content);
      if (!text) continue;
      out.push({ id: String(sessionId) + ":" + String(raw.seq), role: "assistant", text, ts: Number.isFinite(raw.time) ? raw.time : 0, source: "session" });
    }
  }
  return out;
}

/** Read old dsh-pet local messages as a labelled, read-only legacy transcript before the first companion session. */
export function extractLegacyPetMessages(memory, petId, beforeTs) {
  if (!memory || typeof memory !== "object" || !petId) return [];
  const found = [];
  let ordinal = 0;
  for (const bucket of Object.values(memory)) {
    if (!bucket || typeof bucket !== "object" || Array.isArray(bucket)) continue;
    const entry = bucket[petId];
    if (!entry || !Array.isArray(entry.messages)) continue;
    for (const message of entry.messages) {
      ordinal += 1;
      if (!message || typeof message !== "object" || typeof message.content !== "string") continue;
      const role = message.role === "user" || message.role === "assistant" ? message.role : null;
      if (!role || message.content.trim() === "") continue;
      const ts = Number.isFinite(message.ts) ? message.ts : 0;
      if (beforeTs !== null && ts >= beforeTs) continue;
      const image = role === "user" ? normalizeAttachment(message.image) : null;
      found.push({ id: "legacy:" + petId + ":" + String(ts) + ":" + role + ":" + String(ordinal), role, text: message.content, ts, source: "legacy", ordinal, ...(image ? { images: [image] } : {}), ...(typeof message.meme === "string" ? { meme: message.meme } : {}), ...(typeof message.action === "string" ? { action: message.action } : {}) });
    }
  }
  found.sort((a, b) => a.ts - b.ts || a.ordinal - b.ordinal);
  return found.map(({ ordinal: _ordinal, ...message }) => message);
}

export function whisperReplyPrompt(whisperText, replyText) {
  return "（你片刻前说过：“" + String(whisperText) + "”。主人现在在回应这句话。）\n\n" + String(replyText);
}

/** Combine DSH-session records, labelled legacy pet records and companion whispers in chronological order. */
export function mergeTranscriptMessages(options) {
  const whispers = Array.isArray(options.whispers) ? options.whispers : [];
  const canonical = Array.isArray(options.canonical) ? options.canonical.map((m) => ({ ...m })) : [];
  const deliveries = new Map((Array.isArray(options.imageDeliveries) ? options.imageDeliveries : []).filter((d) => d && d.companionId === options.companionId && typeof d.rawText === "string" && Array.isArray(d.images)).map((d) => [d.rawText, d]));
  for (const message of canonical) {
    if (message.role !== "user") continue;
    const delivery = deliveries.get(message.text);
    if (delivery) {
      message.text = delivery.text;
      message.images = delivery.images;
      if (delivery.kind === "vision") { message.imageDelivery = "vision"; message.visionModel = delivery.visionModel || null; }
      else { message.imageFallback = true; message.imageDelivery = "text-only"; }
    }
  }
  const answered = new Map(whispers.filter((w) => w && w.status === "answered" && typeof w.replyPrompt === "string" && typeof w.replyText === "string").map((w) => [w.replyPrompt, w]));
  for (const message of canonical) {
    if (message.role !== "user") continue;
    const linked = answered.get(message.text);
    if (linked) { message.text = linked.replyText; message.replyToWhisperId = linked.id; }
  }
  const whisperMessages = whispers.filter((w) => w && w.companionId === options.companionId && typeof w.text === "string").map((w) => ({
    id: "whisper:" + w.id, role: "whisper", text: w.text, ts: Number.isFinite(w.createdAt) ? w.createdAt : 0, source: "whisper",
    whisper: { id: w.id, kind: w.kind || "manual", status: w.status || "expired", createdAt: w.createdAt, expiresAt: w.expiresAt ?? null, answeredAt: w.answeredAt ?? null, memoryIds: Array.isArray(w.memoryIds) ? w.memoryIds : [], replyToWhisperId: w.replyToWhisperId || null },
  }));
  const order = { legacy: 0, session: 1, whisper: 2 };
  const all = [...(options.legacy || []), ...canonical, ...whisperMessages];
  all.sort((a, b) => a.ts - b.ts || (order[a.source] ?? 9) - (order[b.source] ?? 9) || String(a.id).localeCompare(String(b.id)));
  return all;
}

export function extractExplicitWhisperReplyMemory(text) {
  const source = String(text == null ? "" : text).replace(/\r\n?/g, "\n").trim();
  if (!source) return null;
  let match = source.match(/^(?:请|麻烦)?(?:你)?(?:帮我)?记住(?:一下)?[\s：:，,]*([^了吗吧没呀啊].+)$/s);
  if (!match) match = source.match(/^(?:please\s+)?remember(?:\s+that)?\s*[：:,]?\s*(.+)$/is);
  if (!match) return null;
  const value = match[1].replace(/^[：:，,\s]+/, "").trim();
  if (!value || /^(?:了|吗|吧|没)/.test(value)) return null;
  return value.slice(0, 1000);
}

function candidateValue(raw) {
  let value = String(raw || "").trim().replace(/^["“”'‘’「」『』]+|["“”'‘’「」『』]+$/g, "");
  value = value.replace(/[，,。.!！?？;；]+$/g, "").trim();
  if (!value || value.length > 80) return "";
  if (/[?？]$/.test(String(raw || "").trim())) return "";
  if (/(?:什么|哪|谁|怎么|多少|吗|呢)/.test(value)) return "";
  return value;
}

/** Conservative candidate extraction; only mirrors phrases the owner actually said in their reply. */
export function extractWhisperReplyCandidates(text) {
  const source = String(text == null ? "" : text).replace(/\r\n?/g, "\n").trim();
  if (!source) return [];
  const found = [];
  const seen = new Set();
  const add = (candidateText, kind) => {
    const value = candidateText.replace(/\s+/g, " ").trim();
    if (!value) return;
    const key = kind + "|" + value.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    found.push({ text: value.slice(0, 300), kind });
  };
  const sentences = source.split(/[。！!？?\n]+/).map((part) => part.trim()).filter(Boolean);
  for (const sentence of sentences) {
    if (/[?？]$/.test(sentence)) continue;
    let m = sentence.match(/我(?:很|特别|非常)?不(?:太)?喜欢([^，。！？；\n]{1,40})/);
    if (m) { const v = candidateValue(m[1]); if (v) add("用户不喜欢" + v, "preference"); continue; }
    m = sentence.match(/我(?:很|特别|非常|最)?喜欢([^，。！？；\n]{1,40})/);
    if (m) { const v = candidateValue(m[1]); if (v) add("用户喜欢" + v, "preference"); continue; }
    m = sentence.match(/我的名字(?:是|叫)([^，。！？；\n]{1,30})/);
    if (m) { const v = candidateValue(m[1]); if (v) add("用户的名字是" + v, "fact"); continue; }
    m = sentence.match(/我(?:现在)?住在([^，。！？；\n]{1,40})/);
    if (m) { const v = candidateValue(m[1]); if (v) add("用户住在" + v, "fact"); continue; }
    m = sentence.match(/我的生日(?:是|在)([^，。！？；\n]{1,40})/);
    if (m) { const v = candidateValue(m[1]); if (v) add("用户的生日是" + v, "event"); continue; }
    m = sentence.match(/我(?:养了?|有一只)([^，。！？；\n]{1,30})/);
    if (m) { const v = candidateValue(m[1]); if (v) add("用户养了" + v, "relation"); continue; }
    m = sentence.match(/\bI (?:really |also )?(?:like|love) ([^.!?\n]{1,60})/i);
    if (m) { const v = candidateValue(m[1]); if (v) add("User likes " + v, "preference"); continue; }
    m = sentence.match(/\bI (?:really )?(?:don't|do not) like ([^.!?\n]{1,60})/i);
    if (m) { const v = candidateValue(m[1]); if (v) add("User does not like " + v, "preference"); continue; }
    m = sentence.match(/\bI live in ([^.!?\n]{1,60})/i);
    if (m) { const v = candidateValue(m[1]); if (v) add("User lives in " + v, "fact"); continue; }
    m = sentence.match(/\bMy name is ([^.!?\n]{1,40})/i);
    if (m) { const v = candidateValue(m[1]); if (v) add("User's name is " + v, "fact"); continue; }
  }
  return found;
}

export function relationshipMemoryForWhisper(companionName, whisper, replyText) {
  const pet = companionName || "伴侣";
  const sentence = (value) => { const text = String(value).trim(); return /[。！？!?…”」』]$/.test(text) ? text : text + "。"; };
  return pet + "小声说：“" + sentence(whisper.text) + "”\n主人回应：“" + sentence(replyText) + "”";
}
