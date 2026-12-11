function openCalendarDiary(date, write = false) {
  if (!date || dateKeyLocal(parseDateOnly(date)) !== date) return;
  showAdvancedTab("diario");
  $("diaryFilter").value = date;
  filterDiaryEntries();
  if (write) openDiaryEntry();
}

function writeDiaryFromPlanDate() {
  const date = $("date");
  if (!date.value || !date.checkValidity()) {
    date.reportValidity();
    return;
  }
  closeModal();
  openCalendarDiary(date.value, true);
}

function diaryAuthor(entry) {
  if (entry.created_by === user?.id) return "Tú";
  return coupleProfiles.find(profile => profile.user_id === entry.created_by)?.display_name || "Tu pareja";
}

function renderDiary() {
  const favorites = new Set(advCache.diaryFavorites.map(row => row.entry_id));
  const voices = new Map(advCache.diaryVoices.map(voice => [voice.entry_id, voice]));
  const entries = advCache.diary.slice().sort((a, b) =>
    b.entry_date.localeCompare(a.entry_date) || b.created_at.localeCompare(a.created_at));
  return advHeader("Diario de pareja", "Escriban cómo vivieron el día y qué quieren recordar.", "Escribir entrada", "openDiaryEntry()") +
    '<div class="advActions"><button type="button" class="btn" onclick="openYearTogether()">📆 Nuestro año juntos</button></div>' +
    renderDiaryAnniversaries(entries, advCache.memories) +
    `<div class="advCard"><div class="diaryFilters">
      <label for="diarySearch">Buscar en el diario<input type="search" id="diarySearch" placeholder="Título o reflexión" oninput="filterDiaryEntries()"></label>
      <label for="diaryFilter">Consultar una fecha<input type="date" id="diaryFilter" onchange="filterDiaryEntries()"></label>
      <label class="diaryFavoritesFilter"><input type="checkbox" id="diaryFavoritesOnly" onchange="filterDiaryEntries()"> Solo mis favoritos</label>
    </div>` +
    '<p id="diaryEmpty" class="advEmpty" role="status" ' + (entries.length ? "hidden" : "") + '>No hay entradas para mostrar.</p>' +
    entries.map(entry => {
      const own = entry.created_by === user?.id;
      const voice = voices.get(entry.id);
      const favorite = favorites.has(entry.id);
      const memory = advCache.memories.find(item => item.id === entry.memory_id);
      const plan = plans.find(item => item.id === entry.plan_id);
      return `<article class="advCard diaryEntry" data-advanced-id="${esc(entry.id)}" data-date="${esc(entry.entry_date)}">
        <div class="diaryEntryHeader">
          <div class="advMeta">${esc(dateES(entry.entry_date))} · ${esc(diaryAuthor(entry))}</div>
          <button type="button" class="btn diaryFavoriteStar" aria-label="Favorito personal" aria-pressed="${favorite}"
            title="${favorite ? "Quitar de mis favoritos" : "Añadir a mis favoritos"}"
            data-entry-id="${esc(entry.id)}" onclick="toggleDiaryFavorite(this)">${favorite ? "★" : "☆"}</button>
        </div>
        <h3>${esc(entry.title)}</h3><p class="diaryReflection">${esc(entry.body)}</p>
        ${voice ? `<section class="diarySecondVoice" aria-label="Segunda voz">
          <strong>${esc(voice.created_by === user?.id ? "Tu perspectiva" : "Perspectiva de " + diaryAuthor(voice))}</strong>
          <p class="diaryReflection">${esc(voice.body)}</p>
        </section>` : ""}
        ${memory || plan ? `<div class="advActions">
          ${memory ? `<button type="button" class="btn" data-diary-memory="${esc(memory.id)}" onclick="navigateToItem('memories',this.dataset.diaryMemory)">📸 ${esc(memory.title)}</button>` : ""}
          ${plan ? `<button type="button" class="btn" data-diary-plan="${esc(plan.id)}" onclick="navigateToItem('calendar',this.dataset.diaryPlan)">🗓️ ${esc(plan.title)}</button>` : ""}
        </div>` : ""}
        ${!own && (!voice || voice.created_by === user?.id) ? `<div class="advActions">
          <button type="button" class="btn" data-entry="${esc(entry.id)}" onclick="openDiaryVoice(this.dataset.entry)">${voice ? "Editar mi perspectiva" : "Añadir mi perspectiva"}</button>
          ${voice ? `<button type="button" class="btn danger" data-id="${esc(voice.id)}" onclick="deleteDiaryVoice(this)">Quitar mi perspectiva</button>` : ""}
        </div>` : ""}
        ${own ? `<div class="advActions"><button type="button" class="btn" data-id="${esc(entry.id)}" onclick="openDiaryEntry(this.dataset.id)">Editar</button><button type="button" class="btn danger" data-id="${esc(entry.id)}" onclick="deleteDiaryEntry(this)">Eliminar</button></div>` : ""}
      </article>`;
    }).join("") + "</div>";
}

function renderDiaryAnniversaries(entries, memories, today = countdownToday()) {
  const monthDay = today.slice(5);
  const moments = [
    ...entries.map(item => ({ item, date: item.entry_date, tab: "diario", label: "Diario" })),
    ...memories.map(item => ({ item, date: item.memory_date, tab: "memories", label: "Recuerdo" })),
  ].filter(({ date }) => date && date.slice(0, 4) < today.slice(0, 4) && date.slice(5) === monthDay)
    .sort((a, b) => b.date.localeCompare(a.date));
  return `<details class="advCard diaryAnniversaries"${moments.length ? " open" : ""}>
    <summary>Un día como hoy</summary>
    ${moments.length ? `<ul>${moments.map(({ item, date, tab, label }) => `<li>
      <button type="button" class="btn" data-tab="${tab}" data-id="${esc(item.id)}"
        onclick="navigateToItem(this.dataset.tab,this.dataset.id)">
        <small class="advMeta">${esc(dateES(date))} · ${label}</small>
        <strong>${esc(item.title)}</strong>
      </button>
    </li>`).join("")}</ul>` : '<p class="advMeta">Todavía no hay entradas ni recuerdos de esta fecha en años anteriores.</p>'}
  </details>`;
}

function filterDiaryEntries() {
  const date = $("diaryFilter")?.value;
  const favoritesOnly = $("diaryFavoritesOnly")?.checked;
  const entries = [...document.querySelectorAll(".diaryEntry")];
  const query = storySearch($("diarySearch")?.value.trim());
  for (const entry of entries) {
    const text = [...entry.querySelectorAll("h3, .diaryReflection")].map(part => part.textContent).join(" ");
    entry.hidden = Boolean((date && entry.dataset.date !== date) || (query && !storySearch(text).includes(query)) ||
      (favoritesOnly && !entry.querySelector('.diaryFavoriteStar[aria-pressed="true"]')));
  }
  const empty = $("diaryEmpty");
  if (empty) {
    empty.hidden = entries.some(entry => !entry.hidden);
    empty.textContent = query || date ? "No hay entradas que coincidan." :
      favoritesOnly ? "Todavía no tienes entradas favoritas." : "No hay entradas para mostrar.";
  }
}

async function toggleDiaryFavorite(button) {
  const account = user?.id, space = couple?.id, entry = button.dataset.entryId;
  if (!account || !space || button.disabled) return;
  const favorite = button.getAttribute("aria-pressed") === "true";
  button.disabled = true;
  try {
    const table = sb.from("couple_diary_favorites");
    const {error} = favorite
      ? await table.delete().eq("couple_id", space).eq("user_id", account).eq("entry_id", entry)
      : await table.insert({ couple_id:space, user_id:account, entry_id:entry });
    if (error && (favorite || error.code !== "23505")) throw error;
    if (user?.id !== account || couple?.id !== space) return;
    await advLoadAll(["diaryFavorites"]);
  } catch {
    showAppToast("No se pudo actualizar tu favorito.");
  } finally {
    button.disabled = false;
  }
}

function writeDiaryAboutMoment(kind, id, date) {
  if (kind === "memory") {
    const memory = advCache.memories.find(item => item.id === id);
    if (memory) openDiaryEntry(null, { memory_id: id, entry_date: memory.memory_date });
  } else if (kind === "plan") {
    const plan = plans.find(item => item.id === id);
    if (!plan) return;
    closeDetailModal();
    openDiaryEntry(null, { plan_id: id, entry_date: date || plan.plan_date });
  }
}

function openDiaryEntry(id, draft = {}) {
  const entry = id ? advCache.diary.find(row => row.id === id && row.created_by === user?.id) : null;
  if (id && !entry) return;
  openAdvModal(entry ? "Editar entrada" : "Nueva entrada", `<form class="advForm" onsubmit="event.preventDefault();saveDiaryEntry(this)" data-id="${esc(entry?.id || "")}">
    <p class="advMeta">Al guardar, tu pareja también podrá leer esta entrada.</p>
    <label for="diaryDate">Fecha</label><input id="diaryDate" name="date" type="date" required value="${esc(entry?.entry_date || draft.entry_date || $("diaryFilter")?.value || localISODate())}">
    <label for="diaryTitle">Título</label><input id="diaryTitle" name="title" required maxlength="120" value="${esc(entry?.title || "")}">
    <label for="diaryBody">Reflexión</label><textarea id="diaryBody" name="body" rows="7" required maxlength="5000" placeholder="¿Qué agradezco de hoy?">${esc(entry?.body || "")}</textarea>
    <label for="diaryMemory">Recuerdo (opcional)</label>
    <select id="diaryMemory" name="memory_id">${diaryLinkOptions(advCache.memories, entry?.memory_id ?? draft.memory_id, "Sin recuerdo")}</select>
    <label for="diaryPlan">Plan (opcional)</label>
    <select id="diaryPlan" name="plan_id">${diaryLinkOptions(plans, entry?.plan_id ?? draft.plan_id, "Sin plan")}</select>
    <button type="submit" class="btn primary">Guardar entrada</button><p role="status"></p></form>`);
}

function diaryLinkOptions(items, selected, emptyLabel) {
  const options = futureLinkOptions(items, emptyLabel);
  return options.map(([id, title]) =>
    `<option value="${id}"${id && id === esc(selected || "") ? " selected" : ""}>${title}</option>`
  ).join("");
}

async function saveDiaryEntry(form) {
  const account = user?.id, space = couple?.id;
  const button = form.querySelector("button");
  const status = form.querySelector("[role=status]");
  if (!account || !space || button.disabled) return;
  const entry = {
    entry_date: form.elements.namedItem("date").value,
    title: form.elements.namedItem("title").value.trim(),
    body: form.elements.namedItem("body").value.trim(),
    memory_id: form.elements.namedItem("memory_id").value || null,
    plan_id: form.elements.namedItem("plan_id").value || null,
  };
  if (!entry.entry_date || !entry.title || !entry.body) {
    status.textContent = "Completa la fecha, el título y la reflexión.";
    return;
  }
  const id = form.dataset.id;
  button.disabled = true;
  try {
    const table = sb.from("couple_diary_entries");
    const query = id ? table.update(entry).eq("id", id).eq("couple_id", space) :
      table.insert({...entry, couple_id:space, created_by:account});
    const {error} = await query.select("id").single();
    if (error) throw error;
    if (user?.id !== account || couple?.id !== space) return;
    if (form.isConnected) closeAdvModal();
    if (advancedTab === "diario" && $("diaryFilter")?.value) $("diaryFilter").value = entry.entry_date;
    await advLoadAll(["diary"]);
    showAppToast("Entrada guardada.");
  } catch {
    if (form.isConnected) status.textContent = "No se pudo guardar. Puedes volver a intentarlo.";
  } finally {
    button.disabled = false;
  }
}

async function deleteDiaryEntry(button) {
  const account = user?.id, space = couple?.id, id = button.dataset.id;
  if (button.disabled || !space || !advCache.diary.some(entry => entry.id === id && entry.created_by === account)) return;
  button.disabled = true;
  try {
    const warning = advCache.diaryVoices.some(voice => voice.entry_id === id)
      ? "¿Eliminar esta entrada del diario y las dos reflexiones que contiene?"
      : "¿Eliminar esta entrada del diario compartido?";
    if (!await appConfirm(warning, "Eliminar entrada") ||
        user?.id !== account || couple?.id !== space) return;
    const {error} = await sb.from("couple_diary_entries").delete().eq("id", id).eq("couple_id", space).select("id").single();
    if (error) throw error;
    if (user?.id === account && couple?.id === space) await advLoadAll(["diary", "diaryVoices", "diaryFavorites"]);
  } catch {
    showAppToast("No se pudo eliminar la entrada.");
  } finally {
    button.disabled = false;
  }
}

function openDiaryVoice(id) {
  const entry = advCache.diary.find(row => row.id === id && row.created_by !== user?.id);
  const voice = advCache.diaryVoices.find(row => row.entry_id === id);
  if (!entry || (voice && voice.created_by !== user?.id)) return;
  openAdvModal(voice ? "Editar mi perspectiva" : "Añadir mi perspectiva", `
    <form class="advForm" data-entry="${esc(id)}" data-id="${esc(voice?.id || "")}" onsubmit="event.preventDefault();saveDiaryVoice(this)">
      <p class="advMeta">${esc(entry.title)} · ${esc(dateES(entry.entry_date))}</p>
      <label for="diaryVoiceBody">¿Cómo lo viviste tú?</label>
      <textarea id="diaryVoiceBody" name="body" maxlength="5000" rows="7" required>${esc(voice?.body || "")}</textarea>
      <button type="submit" class="btn primary">Guardar mi perspectiva</button>
      <p role="status"></p>
    </form>`);
}

async function saveDiaryVoice(form) {
  const account = user?.id, space = couple?.id;
  const button = form.querySelector("button");
  const status = form.querySelector("[role=status]");
  const body = form.elements.namedItem("body").value.trim();
  const { entry, id } = form.dataset;
  if (!account || !space || button.disabled) return;
  if (!body || body.length > 5000) {
    status.textContent = "Escribe una reflexión de entre 1 y 5.000 caracteres.";
    return;
  }
  button.disabled = true;
  try {
    const table = sb.from("couple_diary_voices");
    const query = id ? table.update({body}).eq("id", id).eq("couple_id", space)
      : table.insert({entry_id:entry, couple_id:space, created_by:account, body});
    const {error} = await query.select("id").single();
    if (error) throw error;
    if (user?.id !== account || couple?.id !== space) return;
    if (form.isConnected) closeAdvModal();
    await advLoadAll(["diaryVoices"]);
    showAppToast("Perspectiva guardada.");
  } catch {
    if (form.isConnected) status.textContent = "No se pudo guardar tu perspectiva. Inténtalo de nuevo.";
  } finally {
    button.disabled = false;
  }
}

async function deleteDiaryVoice(button) {
  const account = user?.id, space = couple?.id, id = button.dataset.id;
  if (button.disabled || !space || !advCache.diaryVoices.some(row => row.id === id && row.created_by === account)) return;
  button.disabled = true;
  try {
    if (!await appConfirm("¿Quitar tu perspectiva de esta entrada?", "Quitar perspectiva") ||
        user?.id !== account || couple?.id !== space) return;
    const {error} = await sb.from("couple_diary_voices").delete().eq("id", id).eq("couple_id", space).select("id").single();
    if (error) throw error;
    if (user?.id === account && couple?.id === space) await advLoadAll(["diaryVoices"]);
  } catch {
    showAppToast("No se pudo quitar tu perspectiva.");
  } finally {
    button.disabled = false;
  }
}
