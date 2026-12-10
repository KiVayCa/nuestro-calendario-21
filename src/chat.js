const chatEmojis = ["❤️", "🥰", "😂", "👍", "😮", "🫂"];
const chatStickers = [
  ["💗", "Te amo"],
  ["🫂", "Un abrazo para ti"],
  ["👑", "Mi princesa"],
  ["💭", "Pienso en ti"],
  ["😘", "Besito"],
  ["💞", "Tú y yo · #21"],
  ["🐺", "Tu lobito"],
  ["🙏", "Oro por nosotros"],
];

function chatStickerBody([emoji, label]) {
  return "Sticker " + emoji + " " + label;
}
const chatMediaTypes = new Map([
  ...["jpeg", "png", "webp", "gif"].map(type => ["image/" + type, "image"]),
  ...["webm", "ogg", "mpeg", "mp4", "wav", "aac", "x-m4a"].map(type => ["audio/" + type, "audio"]),
]);
const chatSignedMedia = new Map();
let chatAttachment = null, chatRecording = null, chatAudioRequest = 0, chatSending = false;
let chatBubbleMessages = [], chatBubbleTimer;
let chatReadTimer, chatReadObserver, chatReadPending = false;

function renderCoupleChat() {
  return advHeader("Nuestro chat", "La conversación de ustedes dos.") +
    '<section class="advCard coupleChat" aria-label="Conversación"><label class="chatSearch">Buscar mensajes<input id="chatSearch" type="search" placeholder="Buscar en la conversación" oninput="refreshChatThread()"></label><div id="chatThread" role="log" aria-label="Mensajes">' +
    chatMessageCards() + '</div><form class="chatComposer" onsubmit="event.preventDefault();sendChatMessage(this)">' +
    '<input type="hidden" id="chatReplyId"><div id="chatReplyPreview" hidden></div>' +
    '<label for="chatBody">Mensaje</label><textarea id="chatBody" rows="3" maxlength="2000" placeholder="Escribe un mensaje"></textarea>' +
    '<div class="chatTools"><label class="btn chatFile">📎 Foto o audio<input type="file" id="chatFile" accept="image/jpeg,image/png,image/webp,image/gif,audio/*" onchange="chooseChatFile(this)"></label>' +
    '<button type="button" class="btn" id="chatRecord" onclick="toggleChatAudio()">🎙 Grabar audio</button><span id="chatAttachmentLabel"></span><button type="button" class="btn" id="chatRemoveAttachment" hidden onclick="clearChatAttachment()">Quitar adjunto</button></div>' +
    '<details class="chatStickerPicker chatDisclosure"><summary class="btn chatIcon" aria-label="Emojis y stickers" title="Emojis y stickers">☺</summary><div class="chatComposerPicker"><strong>Emojis</strong><div class="chatReactionPicker">' +
    chatEmojis.map(emoji => `<button type="button" class="btn chatEmoji" data-insert-emoji="${emoji}" onclick="insertChatEmoji(this)">${emoji}</button>`).join("") +
    '</div><strong>Stickers</strong><div class="chatStickerGrid">' +
    chatStickers.map(([emoji, label], index) => `<button type="button" class="chatSticker" data-index="${index}" onclick="sendChatSticker(this)"><span aria-hidden="true">${emoji}</span><strong>${esc(label)}</strong></button>`).join("") +
    '</div></div></details><button type="submit" class="btn primary">Enviar</button><p id="chatStatus" role="status"></p></form></section>';
}

function chatSnippet(message) {
  if (message.deleted_at) return "Mensaje eliminado";
  return message.body?.trim() || (message.attachment_kind === "image" ? "📷 Foto" : "🎙 Audio");
}

function chatAuthor(message) {
  return message.created_by === user?.id ? "Tú" : coupleProfiles.find(profile => profile.user_id === message.created_by)?.display_name || "Tu pareja";
}

function chatMessageCards(query = "") {
  const messages = advCache.chat || [];
  const byId = new Map(messages.map(message => [message.id, message]));
  if (!messages.length) return '<p class="advEmpty">Aquí aparecerá su primer mensaje.</p>';
  const shown = query ? messages.filter(message => !message.deleted_at && storySearch(chatSnippet(message)).includes(query)) : messages;
  if (!shown.length) return '<p class="advEmpty">No hay mensajes que coincidan.</p>';
  return shown.slice().reverse().map(message => {
    const own = message.created_by === user?.id;
    const sticker = !message.attachment_path && chatStickers.find(item => chatStickerBody(item) === message.body);
    const reply = byId.get(message.reply_to);
    const author = chatAuthor(message);
    const time = new Date(message.created_at).toLocaleString("es-CO", {timeZone:"America/Bogota", dateStyle:"short", timeStyle:"short"});
    if (message.deleted_at) return `<article class="chatBubble" data-advanced-id="${esc(message.id)}"><small>${esc(author)} · ${esc(time)}</small><p>Mensaje eliminado</p></article>`;
    const reactions = (advCache.chatReactions || []).filter(row => row.message_id === message.id && row.emoji);
    const ownEmoji = reactions.find(row => row.created_by === user?.id)?.emoji;
    const media = message.attachment_path ? (message.attachment_kind === "image" ?
      `<img class="chatImage" alt="Foto del chat" loading="lazy" data-chat-media="${esc(message.attachment_path)}">` :
      `<audio controls preload="none" aria-label="Audio del chat" data-chat-media="${esc(message.attachment_path)}"></audio>`) : "";
    return `<article class="chatBubble ${own ? "chatOwn" : ""}" data-advanced-id="${esc(message.id)}"${!own && !message.read_at ? ' data-chat-unread' : ''}>
      <small>${esc(author)} · ${esc(time)}${message.edited_at ? " · Editado" : ""}${own && message.read_at ? ' <span class="chatReadReceipt">✓✓ Visto</span>' : ""}</small>
      ${reply ? `<blockquote>${esc(chatSnippet(reply).slice(0, 150))}</blockquote>` : ""}
      ${sticker ? `<div class="chatSticker"><span aria-hidden="true">${sticker[0]}</span><strong>${esc(sticker[1])}</strong></div>` : message.body ? `<p>${esc(message.body)}</p>` : ""}${media}
      <div class="chatMessageControls">
        <details class="chatDisclosure">
          <summary class="btn chatIcon chatReactTrigger" aria-label="Reaccionar al mensaje" title="Reaccionar al mensaje">
            ${reactions.length ? chatEmojis.filter(emoji => reactions.some(row => row.emoji === emoji)).join(" ") + " <small>" + reactions.length + "</small>" : "☺"}
          </summary>
          <div class="chatReactionPicker">${chatEmojis.map(emoji => `<button type="button" class="btn chatEmoji" data-id="${esc(message.id)}" data-emoji="${emoji}" aria-pressed="${ownEmoji === emoji}" aria-label="Reaccionar ${emoji}" onclick="reactInChat(this)">${emoji}</button>`).join("")}</div>
        </details>
        <details class="chatDisclosure chatMessageMenu">
          <summary class="btn chatIcon" aria-label="Opciones del mensaje" title="Opciones del mensaje">⋯</summary>
          <div class="chatMessageActions"><button type="button" class="btn" data-id="${esc(message.id)}" onclick="replyInChat(this.dataset.id)">Responder</button>
      ${own && message.body && !sticker ? `<button type="button" class="btn" data-id="${esc(message.id)}" onclick="changeChatMessage(this.dataset.id,false)">Editar</button>` : ""}
      ${own ? `<button type="button" class="btn danger" data-id="${esc(message.id)}" onclick="changeChatMessage(this.dataset.id,true)">Eliminar</button>` : ""}
      <button type="button" class="btn" data-id="${esc(message.id)}" onclick="chatToDraft(this.dataset.id,'memory')">Crear recuerdo</button>
      <button type="button" class="btn" data-id="${esc(message.id)}" onclick="chatToDraft(this.dataset.id,'plan')">Crear plan</button></div>
        </details>
      </div></article>`;
  }).join("");
}

function refreshChatThread(scrollToLatest = false) {
  const thread = $("chatThread");
  if (!thread) return;
  const follow = scrollToLatest || thread.scrollHeight - thread.scrollTop - thread.clientHeight < 48;
  const cards = chatMessageCards(storySearch($("chatSearch")?.value.trim() || ""));
  if (thread.chatMarkup !== cards) {
    thread.innerHTML = cards;
    thread.chatMarkup = cards;
    hydrateChatMedia(thread);
  }
  updateChatAttachmentLabel();
  if (follow) thread.scrollTop = thread.scrollHeight;
  observeUnreadChatMessages(thread);
  scheduleChatRead();
}

function observeUnreadChatMessages(thread) {
  chatReadObserver?.disconnect();
  if (!thread || !window.IntersectionObserver) return;
  chatReadObserver ||= new IntersectionObserver(scheduleChatRead);
  for (const card of thread.querySelectorAll("[data-chat-unread]")) {
    chatReadObserver.observe(card);
  }
}

function scheduleChatRead() {
  if (chatReadTimer || advancedTab !== "chat" || document.visibilityState !== "visible") return;
  chatReadTimer = setTimeout(() => {
    chatReadTimer = null;
    void markVisibleChatRead();
  }, 100);
}

document.addEventListener("visibilitychange", scheduleChatRead);
document.addEventListener("scroll", scheduleChatRead, { capture: true, passive: true });
window.visualViewport?.addEventListener("resize", scheduleChatRead);
window.visualViewport?.addEventListener("scroll", scheduleChatRead);
window.addEventListener("resize", scheduleChatRead);

async function markVisibleChatRead() {
  const thread = $("chatThread");
  const space = couple?.id;
  const account = user?.id;
  if (!thread || !space || !account || advancedTab !== "chat" ||
      document.visibilityState !== "visible" || chatReadPending) return;
  const bounds = thread.getBoundingClientRect();
  const viewportTop = window.visualViewport?.offsetTop || 0;
  const viewportHeight = window.visualViewport?.height || window.innerHeight;
  const top = Math.max(viewportTop, bounds.top);
  const bottom = Math.min(viewportTop + viewportHeight, bounds.bottom);
  if (top >= bottom) return;
  const ids = [...thread.querySelectorAll("[data-chat-unread]")].filter(card => {
    const rect = card.getBoundingClientRect();
    return rect.top < bottom && rect.bottom > top;
  }).map(card => card.dataset.advancedId);
  if (!ids.length) return;
  const batch = ids.slice(0, 100);
  chatReadPending = true;
  try {
    const {error} = await sb.rpc("mark_couple_chat_read", {
      p_couple_id: space,
      p_message_ids: batch,
    });
    if (error || user?.id !== account || couple?.id !== space) return;
    const readIds = new Set(batch);
    for (const card of $("chatThread")?.querySelectorAll("[data-chat-unread]") || []) {
      if (readIds.has(card.dataset.advancedId)) {
        chatReadObserver?.unobserve(card);
        card.removeAttribute("data-chat-unread");
      }
    }
    scheduleChatRead();
  } catch {
    // A later refresh or scroll retries the receipt.
  } finally {
    chatReadPending = false;
  }
}

function replyInChat(id, focus = true) {
  const message = advCache.chat.find(row => row.id === id);
  const preview = $("chatReplyPreview");
  if (!preview) return;
  $("chatReplyId").value = message?.id || "";
  preview.hidden = !message;
  preview.innerHTML = message ? `<span>En respuesta a ${esc(chatSnippet(message).slice(0, 150))}</span>
    <button class="btn" type="button" onclick="replyInChat('')">Quitar respuesta</button>` : "";
  if (message && focus) $("chatBody").focus();
}

document.addEventListener("click", event => {
  const toggle = event.target.closest(".chatDisclosure > summary");
  for (const panel of document.querySelectorAll(".chatDisclosure[open]")) {
    if (toggle?.parentElement === panel) continue;
    if (!panel.contains(event.target) || event.target.closest(".chatMessageActions button, [data-emoji]")) {
      panel.open = false;
    }
  }
});

document.addEventListener("keydown", event => {
  if (event.key !== "Escape") return;
  const panel = event.target.closest(".chatDisclosure[open]");
  if (!panel) return;
  panel.open = false;
  panel.querySelector("summary").focus();
});

function insertChatEmoji(button) {
  const input = $("chatBody");
  const emoji = button.dataset.insertEmoji;
  const start = input.selectionStart;
  if (input.value.length - (input.selectionEnd - start) + emoji.length > input.maxLength) return;
  input.setRangeText(emoji, start, input.selectionEnd, "end");
  button.closest("details").open = false;
  input.focus();
}

async function sendChatSticker(button) {
  const sticker = chatStickers[Number(button.dataset.index)];
  const form = button.closest("form");
  if (sticker && form && await sendChatMessage(form, sticker)) button.closest("details").open = false;
}

async function sendChatMessage(form, sticker = null) {
  if (!user || !couple) return;
  const input = form.querySelector("#chatBody");
  const button = form.querySelector("button[type=submit]");
  const status = form.querySelector("#chatStatus");
  const body = sticker ? chatStickerBody(sticker) : input.value.trim();
  const attachment = sticker ? null : chatAttachment;
  if ((!body && !attachment) || body.length > 2000 || button.disabled || chatSending || chatRecording) return;
  const account = user.id, space = couple.id;
  button.disabled = true;
  chatSending = true;
  status.textContent = "Enviando…";
  try {
    let media = {};
    if (attachment) {
      const path = `${space}/${account}/${crypto.randomUUID()}`;
      const {error} = await sb.storage.from("couple-chat-media").upload(path, attachment.file, {contentType:attachment.type,upsert:false});
      if (error) throw error;
      if (user?.id !== account || couple?.id !== space) return;
      media = {attachment_path:path, attachment_kind:attachment.kind};
    }
    const {data, error} = await sb.from("couple_chat_messages").insert({
      couple_id: space,
      created_by: account,
      body,
      reply_to: form.querySelector("#chatReplyId").value || null,
      ...media,
    }).select().single();
    if (error) throw error;
    if (user?.id !== account || couple?.id !== space) return;
    if (attachment && chatAttachment === attachment) clearChatAttachment();
    if (form.isConnected) {
      if (!sticker && input.value.trim() === body) input.value = "";
      form.querySelector("#chatReplyId").value = "";
      form.querySelector("#chatReplyPreview").hidden = true;
      status.textContent = "Mensaje enviado.";
    }
    if (data?.id && !advCache.chat.some(message => message.id === data.id)) advCache.chat.unshift(data);
    refreshChatThread(true);
    if (data?.id) void createPartnerNotification({event_type:"chat_message",title:"Nuevo mensaje en Nuestro chat",body:"Abre el chat para leerlo.",target_tab:"chat",target_id:data.id});
    await advLoadAll(["chat"]);
    return true;
  } catch {
    if (form.isConnected) status.textContent = "No se pudo enviar el mensaje. Inténtalo de nuevo.";
  } finally {
    chatSending = false;
    button.disabled = false;
  }
}

function chatToDraft(id, kind) {
  const message = advCache.chat.find(row => row.id === id);
  if (!message || message.deleted_at) return;
  if (kind === "memory") {
    window.openMemoryForm();
    $("adv_description").value = message.body;
  } else if (kind === "plan") {
    window.openModal(localISODate());
    $("noteInput").value = message.body;
  }
}

function showChatBubble(message) {
  if (!user || !couple || !message?.id || message.couple_id !== couple.id ||
      message.created_by === user.id || message.deleted_at || advancedTab === "chat" ||
      document.visibilityState !== "visible") return;
  chatBubbleMessages = [message, ...chatBubbleMessages.filter(row => row.id !== message.id)].slice(0, 3);
  let bubble = $("chatFloatingBubble");
  if (!bubble) {
    bubble = document.createElement("aside");
    bubble.id = "chatFloatingBubble";
    bubble.setAttribute("aria-label", "Mensajes nuevos");
    bubble.setAttribute("aria-live", "polite");
    document.body.append(bubble);
  }
  bubble.innerHTML = `<div class="chatFloatHeading"><strong>💬 Nuestro chat</strong><button type="button" class="btn" aria-label="Cerrar aviso" onclick="dismissChatBubble()">×</button></div>
    ${chatBubbleMessages.map(row => `<button type="button" class="chatFloatMessage" data-id="${esc(row.id)}" onclick="openChatBubbleMessage(this.dataset.id)"><strong>${esc(chatAuthor(row))}</strong><span>${esc(chatSnippet(row).slice(0, 160))}</span></button>`).join("")}`;
  clearTimeout(chatBubbleTimer);
  chatBubbleTimer = setTimeout(dismissChatBubble, 16000);
}

function dismissChatBubble() {
  clearTimeout(chatBubbleTimer);
  chatBubbleMessages = [];
  $("chatFloatingBubble")?.remove();
}

async function openChatBubbleMessage(id) {
  const account = user?.id, space = couple?.id;
  if (!account || !space) return;
  dismissChatBubble();
  await advLoadAll(["chat"]);
  if (user?.id === account && couple?.id === space) navigateToItem("chat", id);
}

function updateChatAttachmentLabel() {
  const label = $("chatAttachmentLabel"), remove = $("chatRemoveAttachment"), record = $("chatRecord");
  if (label) label.textContent = chatAttachment?.file.name || "";
  if (remove) remove.hidden = !chatAttachment;
  if (record) {
    record.disabled = chatRecording?.stoppedAt != null;
    record.textContent = record.disabled ? "Preparando audio…" :
      chatRecording ? "⏹ Detener grabación" : "🎙 Grabar audio";
  }
}

function clearChatAttachment() {
  chatAttachment = null;
  const input = $("chatFile");
  if (input) input.value = "";
  updateChatAttachmentLabel();
}

function chooseChatFile(input) {
  const file = input.files?.[0];
  if (file) setChatAttachment(file);
  input.value = "";
}

function setChatAttachment(file) {
  const type = file.type.split(";")[0].toLowerCase(), kind = chatMediaTypes.get(type);
  if (!kind || !file.size || file.size > 10 * 1024 * 1024) {
    showAppToast("Elige una foto o un audio compatible de hasta 10 MB.");
    return;
  }
  chatAttachment = {file, kind, type};
  updateChatAttachmentLabel();
}

async function toggleChatAudio() {
  if (chatRecording) return stopChatAudio(false);
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
    showAppToast("Puedes adjuntar un audio desde tu dispositivo.");
    return;
  }
  const request = ++chatAudioRequest;
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({audio:true});
    if (request !== chatAudioRequest || advancedTab !== "chat" || !user) {
      stream.getTracks().forEach(track => track.stop());
      return;
    }
    const type = ["audio/webm", "audio/mp4", "audio/ogg"].find(value => MediaRecorder.isTypeSupported(value));
    if (!type) throw new Error("Formato de grabación no disponible");
    const recorder = new MediaRecorder(stream, {mimeType:type}), chunks = [];
    const recording = {recorder, stream, startAt:performance.now(), stoppedAt:null, timer:null};
    recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
    recorder.onstop = async () => {
      const end = recording.stoppedAt ?? performance.now();
      clearTimeout(recording.timer);
      stream.getTracks().forEach(track => track.stop());
      try {
        if (request !== chatAudioRequest || !chunks.length) return;
        const audio = new Blob(chunks, {type});
        const duration = Math.max(1, Math.round(end - recording.startAt));
        const file = type === "audio/webm"
          ? await ysFixWebmDuration(audio, duration, {logger:false})
          : audio;
        if (request === chatAudioRequest) {
          setChatAttachment(new File([file], "Nota de voz." + type.split("/")[1], {type}));
        }
      } finally {
        if (chatRecording === recording) {
          chatRecording = null;
          updateChatAttachmentLabel();
        }
      }
    };
    recorder.onerror = () => {
      if (chatRecording === recording) stopChatAudio(true);
      showAppToast("La grabación se interrumpió.");
    };
    recorder.start();
    chatRecording = recording;
    recording.timer = setTimeout(() => stopChatAudio(false), 60000);
    updateChatAttachmentLabel();
  } catch {
    stream?.getTracks().forEach(track => track.stop());
    if (request === chatAudioRequest) showAppToast("No se pudo grabar. Revisa el permiso del micrófono.");
  }
}

function stopChatAudio(discard) {
  if (discard) chatAudioRequest++;
  const recording = chatRecording;
  if (!recording) return;
  if (discard) chatRecording = null;
  if (recording.stoppedAt != null) {
    updateChatAttachmentLabel();
    return;
  }
  recording.stoppedAt = performance.now();
  clearTimeout(recording.timer);
  if (recording.recorder.state !== "inactive") recording.recorder.stop();
  recording.stream.getTracks().forEach(track => track.stop());
  updateChatAttachmentLabel();
}

function resetChatSession() {
  stopChatAudio(true);
  clearChatAttachment();
  dismissChatBubble();
  chatSignedMedia.clear();
}

async function hydrateChatMedia(thread) {
  const account = user?.id, space = couple?.id;
  for (const media of thread.querySelectorAll("[data-chat-media]")) {
    const path = media.dataset.chatMedia;
    let signed = chatSignedMedia.get(path);
    try {
      if (!signed || signed.expires < Date.now()) {
        const {data,error} = await sb.storage.from("couple-chat-media").createSignedUrl(path, 300);
        if (error || !data?.signedUrl) throw error || new Error("Adjunto no disponible");
        if (user?.id !== account || couple?.id !== space) return;
        signed = {url:data.signedUrl,expires:Date.now()+240000};
        chatSignedMedia.set(path,signed);
      }
      if (media.isConnected && user?.id === account && couple?.id === space) media.src = signed.url;
    } catch {
      if (media.isConnected) media.replaceWith(document.createTextNode("Adjunto no disponible"));
    }
  }
}

async function reactInChat(button) {
  const {id, emoji} = button.dataset;
  if (!user || !couple || button.disabled || !chatEmojis.includes(emoji)) return;
  const account = user.id, space = couple.id;
  const existing = advCache.chatReactions.find(row => row.message_id === id && row.created_by === account);
  const reaction = existing?.emoji === emoji ? null : emoji;
  button.disabled = true;
  try {
    const table = () => sb.from("couple_chat_reactions");
    const update = () => table().update({emoji:reaction}).eq("message_id",id).eq("created_by",account).eq("couple_id",space);
    let result = existing ? await update() : await table().insert({couple_id:space,message_id:id,created_by:account,emoji:reaction});
    if (!existing && result.error?.code === "23505" && user?.id === account && couple?.id === space) result = await update();
    if (result.error) throw result.error;
    if (user?.id === account && couple?.id === space) await advLoadAll(["chatReactions"]);
  } catch {
    showAppToast("No se pudo guardar la reacción.");
  } finally {button.disabled = false;}
}

async function changeChatMessage(id, remove) {
  const account = user?.id, space = couple?.id;
  const message = advCache.chat.find(row => row.id === id && row.created_by === account && !row.deleted_at);
  if (!message) return;
  const now = new Date().toISOString();
  let patch;
  if (remove) {
    if (!await appConfirm("¿Eliminar este mensaje para ambos?", "Eliminar mensaje")) return;
    patch = {body:"",deleted_at:now};
  } else {
    const value = await appPrompt("Edita el texto del mensaje.","Editar mensaje",message.body,"Mensaje");
    if (typeof value !== "string") return;
    const body = value.trim();
    if (!body || body.length > 2000) return showAppToast("Escribe entre 1 y 2.000 caracteres.");
    patch = {body,edited_at:now};
  }
  if (user?.id !== account || couple?.id !== space) return;
  try {
    const {error} = await sb.from("couple_chat_messages").update(patch).eq("id",id).eq("couple_id",space).select("id").single();
    if (error) throw error;
    if (user?.id === account && couple?.id === space) await advLoadAll(["chat"]);
  } catch {
    showAppToast("No se pudo actualizar el mensaje.");
  }
}
