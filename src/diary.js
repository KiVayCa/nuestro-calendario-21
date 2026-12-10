function diaryAuthor(entry) {
  if (entry.created_by === user?.id) return "Tú";
  return coupleProfiles.find(profile => profile.user_id === entry.created_by)?.display_name || "Tu pareja";
}

function renderDiary() {
  const entries = advCache.diary.slice().sort((a, b) =>
    b.entry_date.localeCompare(a.entry_date) || b.created_at.localeCompare(a.created_at));
  return advHeader("Diario de pareja", "Escriban cómo vivieron el día y qué quieren recordar.", "Escribir entrada", "openDiaryEntry()") +
    renderDiaryAnniversaries(entries, advCache.memories) +
    `<div class="advCard"><div class="diaryFilters">
      <label for="diarySearch">Buscar en el diario<input type="search" id="diarySearch" placeholder="Título o reflexión" oninput="filterDiaryEntries()"></label>
      <label for="diaryFilter">Consultar una fecha<input type="date" id="diaryFilter" onchange="filterDiaryEntries()"></label>
    </div>` +
    '<p id="diaryEmpty" class="advEmpty" role="status" ' + (entries.length ? "hidden" : "") + '>No hay entradas para mostrar.</p>' +
    entries.map(entry => {
      const own = entry.created_by === user?.id;
      const memory = advCache.memories.find(item => item.id === entry.memory_id);
      const plan = plans.find(item => item.id === entry.plan_id);
      return `<article class="advCard diaryEntry" data-advanced-id="${esc(entry.id)}" data-date="${esc(entry.entry_date)}">
        <div class="advMeta">${esc(dateES(entry.entry_date))} · ${esc(diaryAuthor(entry))}</div>
        <h3>${esc(entry.title)}</h3><p class="diaryReflection">${esc(entry.body)}</p>
        ${memory || plan ? `<div class="advActions">
          ${memory ? `<button type="button" class="btn" data-diary-memory="${esc(memory.id)}" onclick="navigateToItem('memories',this.dataset.diaryMemory)">📸 ${esc(memory.title)}</button>` : ""}
          ${plan ? `<button type="button" class="btn" data-diary-plan="${esc(plan.id)}" onclick="navigateToItem('calendar',this.dataset.diaryPlan)">🗓️ ${esc(plan.title)}</button>` : ""}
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
  const entries = [...document.querySelectorAll(".diaryEntry")];
  const query = storySearch($("diarySearch")?.value.trim());
  for (const entry of entries) {
    const text = entry.querySelector("h3").textContent + " " + entry.querySelector(".diaryReflection").textContent;
    entry.hidden = Boolean((date && entry.dataset.date !== date) || (query && !storySearch(text).includes(query)));
  }
  const empty = $("diaryEmpty");
  if (empty) {
    empty.hidden = entries.some(entry => !entry.hidden);
    empty.textContent = query || date ? "No hay entradas que coincidan." : "No hay entradas para mostrar.";
  }
}

function openDiaryEntry(id) {
  const entry = id ? advCache.diary.find(row => row.id === id && row.created_by === user?.id) : null;
  if (id && !entry) return;
  openAdvModal(entry ? "Editar entrada" : "Nueva entrada", `<form class="advForm" onsubmit="event.preventDefault();saveDiaryEntry(this)" data-id="${esc(entry?.id || "")}">
    <p class="advMeta">Al guardar, tu pareja también podrá leer esta entrada.</p>
    <label for="diaryDate">Fecha</label><input id="diaryDate" name="date" type="date" required value="${esc(entry?.entry_date || $("diaryFilter")?.value || localISODate())}">
    <label for="diaryTitle">Título</label><input id="diaryTitle" name="title" required maxlength="120" value="${esc(entry?.title || "")}">
    <label for="diaryBody">Reflexión</label><textarea id="diaryBody" name="body" rows="7" required maxlength="5000" placeholder="¿Qué agradezco de hoy?">${esc(entry?.body || "")}</textarea>
    <label for="diaryMemory">Recuerdo (opcional)</label>
    <select id="diaryMemory" name="memory_id">${diaryLinkOptions(advCache.memories, entry?.memory_id, "Sin recuerdo")}</select>
    <label for="diaryPlan">Plan (opcional)</label>
    <select id="diaryPlan" name="plan_id">${diaryLinkOptions(plans, entry?.plan_id, "Sin plan")}</select>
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
    if ($("diaryFilter")?.value) $("diaryFilter").value = entry.entry_date;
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
    if (!await appConfirm("¿Eliminar esta entrada del diario compartido?", "Eliminar entrada") ||
        user?.id !== account || couple?.id !== space) return;
    const {error} = await sb.from("couple_diary_entries").delete().eq("id", id).eq("couple_id", space).select("id").single();
    if (error) throw error;
    if (user?.id === account && couple?.id === space) await advLoadAll(["diary"]);
  } catch {
    showAppToast("No se pudo eliminar la entrada.");
  } finally {
    button.disabled = false;
  }
}
