function renderCoupleChat() {
  return advHeader("Nuestro chat", "La conversación de ustedes dos.") +
    '<section class="advCard coupleChat" aria-label="Conversación"><div id="chatThread" role="log" aria-label="Mensajes">' +
    chatMessageCards() + '</div><form class="chatComposer" onsubmit="event.preventDefault();sendChatMessage(this)">' +
    '<input type="hidden" id="chatReplyId"><div id="chatReplyPreview" hidden></div>' +
    '<label for="chatBody">Mensaje</label><textarea id="chatBody" rows="3" maxlength="2000" required placeholder="Escribe un mensaje"></textarea>' +
    '<button type="submit" class="btn primary">Enviar</button><p id="chatStatus" role="status"></p></form></section>';
}

function chatMessageCards() {
  const messages = advCache.chat || [];
  const byId = new Map(messages.map(message => [message.id, message]));
  if (!messages.length) return '<p class="advEmpty">Aquí aparecerá su primer mensaje.</p>';
  return messages.slice().reverse().map(message => {
    const own = message.created_by === user?.id;
    const reply = byId.get(message.reply_to);
    const author = own ? "Tú" : coupleProfiles.find(profile => profile.user_id === message.created_by)?.display_name || "Tu pareja";
    const time = new Date(message.created_at).toLocaleString("es-CO", {timeZone:"America/Bogota", dateStyle:"short", timeStyle:"short"});
    return `<article class="chatBubble ${own ? "chatOwn" : ""}" data-advanced-id="${esc(message.id)}">
      <small>${esc(author)} · ${esc(time)}</small>
      ${reply ? `<blockquote>${esc(reply.body.slice(0, 150))}</blockquote>` : ""}
      <p>${esc(message.body)}</p>
      <div class="advActions"><button type="button" class="btn" data-id="${esc(message.id)}" onclick="replyInChat(this.dataset.id)">Responder</button>
      <button type="button" class="btn" data-id="${esc(message.id)}" onclick="chatToDraft(this.dataset.id,'memory')">Crear recuerdo</button>
      <button type="button" class="btn" data-id="${esc(message.id)}" onclick="chatToDraft(this.dataset.id,'plan')">Crear plan</button></div></article>`;
  }).join("");
}

function refreshChatThread(scrollToLatest = false) {
  const thread = $("chatThread");
  if (!thread) return;
  const follow = scrollToLatest || thread.scrollHeight - thread.scrollTop - thread.clientHeight < 48;
  const cards = chatMessageCards();
  if (thread.innerHTML !== cards) thread.innerHTML = cards;
  if (follow) thread.scrollTop = thread.scrollHeight;
}

function replyInChat(id, focus = true) {
  const message = advCache.chat.find(row => row.id === id);
  const preview = $("chatReplyPreview");
  if (!preview) return;
  $("chatReplyId").value = message?.id || "";
  preview.hidden = !message;
  preview.innerHTML = message ? `<span>En respuesta a ${esc(message.body.slice(0, 150))}</span>
    <button class="btn" type="button" onclick="replyInChat('')">Quitar respuesta</button>` : "";
  if (message && focus) $("chatBody").focus();
}

async function sendChatMessage(form) {
  if (!user || !couple) return;
  const input = form.querySelector("#chatBody");
  const button = form.querySelector("button[type=submit]");
  const status = form.querySelector("#chatStatus");
  const body = input.value.trim();
  if (!body || body.length > 2000 || button.disabled) return;
  const account = user.id, space = couple.id;
  button.disabled = true;
  status.textContent = "Enviando…";
  try {
    const {data, error} = await sb.from("couple_chat_messages").insert({
      couple_id: space,
      created_by: account,
      body,
      reply_to: form.querySelector("#chatReplyId").value || null,
    }).select().single();
    if (error) throw error;
    if (user?.id !== account || couple?.id !== space) return;
    if (form.isConnected) {
      if (input.value.trim() === body) input.value = "";
      form.querySelector("#chatReplyId").value = "";
      form.querySelector("#chatReplyPreview").hidden = true;
      status.textContent = "Mensaje enviado.";
    }
    if (data?.id && !advCache.chat.some(message => message.id === data.id)) advCache.chat.unshift(data);
    refreshChatThread(true);
    await advLoadAll(["chat"]);
  } catch {
    if (form.isConnected) status.textContent = "No se pudo enviar el mensaje. Inténtalo de nuevo.";
  } finally {
    button.disabled = false;
  }
}

function chatToDraft(id, kind) {
  const message = advCache.chat.find(row => row.id === id);
  if (!message) return;
  if (kind === "memory") {
    window.openMemoryForm();
    $("adv_description").value = message.body;
  } else if (kind === "plan") {
    window.openModal(localISODate());
    $("noteInput").value = message.body;
  }
}
