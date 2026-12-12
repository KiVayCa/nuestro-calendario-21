function renderEntertainment() {
  return advHeader("Entretenimiento", "Elijan qué ver juntos y guarden lo que les gustó.", "Añadir título", "openWatchForm()") +
    `<section class="advCard">
      <div class="diaryFilters">
        <label>Tipo<select id="watchKind" onchange="filterEntertainment()"><option value="">Todos</option><option value="movie">Películas</option><option value="series">Series</option></select></label>
        <label>Estado<select id="watchStatus" onchange="filterEntertainment()"><option value="">Todos</option><option value="pending">Pendientes</option><option value="watched">Vistos</option></select></label>
      </div>
      <p id="watchEmpty" class="advEmpty" role="status" hidden></p>
      <div class="advList">${advCache.watchlist.map(item => {
        const scores = advCache.watchRatings.filter(row => row.watch_id === item.id);
        const own = scores.find(row => row.user_id === user?.id);
        return `<article class="advItem watchItem" data-advanced-id="${esc(item.id)}" data-kind="${item.kind}" data-status="${item.watched_on ? "watched" : "pending"}">
          <div><h3>${esc(item.title)}</h3><p class="advMeta">${item.kind === "movie" ? "Película" : "Serie"} ·
            ${item.watched_on ? "Visto el " + esc(dateES(item.watched_on)) : "Pendiente"}</p>
            ${item.notes ? `<p class="diaryReflection">${esc(item.notes)}</p>` : ""}
            ${scores.length ? `<p class="advMeta">${scores.map(row => {
              const name = row.user_id === user?.id ? "Tú" :
                coupleProfiles.find(profile => profile.user_id === row.user_id)?.display_name || "Tu pareja";
              return `${esc(name)} · ★ ${row.score}/5`;
            }).join(" | ")}</p>` : ""}
          </div>
          <div class="advActions">
            <button type="button" class="btn" data-id="${esc(item.id)}" onclick="changeWatchState(this)">${item.watched_on ? "Volver a pendiente" : "Marcar como visto"}</button>
            ${item.watched_on ? `<button type="button" class="btn" data-id="${esc(item.id)}" onclick="openWatchRating(this.dataset.id)">${own ? "Editar mi calificación" : "Calificar"}</button>` : ""}
            <button type="button" class="btn" data-id="${esc(item.id)}" onclick="openWatchForm(this.dataset.id)">Editar</button>
            <button type="button" class="btn danger" data-id="${esc(item.id)}" onclick="removeWatchItem(this)">Eliminar</button>
          </div></article>`;
      }).join("")}</div>
    </section>`;
}

function filterEntertainment() {
  const kind = $("watchKind").value, status = $("watchStatus").value;
  const cards = [...document.querySelectorAll(".watchItem")];
  for (const card of cards) {
    card.hidden = Boolean((kind && card.dataset.kind !== kind) || (status && card.dataset.status !== status));
  }
  $("watchEmpty").hidden = cards.some(card => !card.hidden);
  $("watchEmpty").textContent = cards.length ? "No hay títulos que coincidan con los filtros." : "Todavía no tienen títulos guardados.";
}

function openWatchForm(id = "") {
  const item = id ? advCache.watchlist.find(row => row.id === id) : null;
  if (id && !item) return;
  openAdvModal(item ? "Editar título" : "Añadir título", `
    <form class="advForm" data-id="${esc(id)}" onsubmit="event.preventDefault();saveWatchForm(this)">
      <label for="watchTitle">Título</label><input id="watchTitle" name="title" maxlength="120" required value="${esc(item?.title || "")}">
      <label for="watchType">Tipo</label><select id="watchType" name="kind">
        <option value="movie">Película</option><option value="series"${item?.kind === "series" || (!item && $("watchKind")?.value === "series") ? " selected" : ""}>Serie</option>
      </select>
      <label for="watchNotes">Notas o plataforma (opcional)</label>
      <textarea id="watchNotes" name="notes" maxlength="1500" rows="4">${esc(item?.notes || "")}</textarea>
      <button type="submit" class="btn primary">Guardar</button><p role="status"></p>
    </form>`);
}

async function saveWatchForm(form) {
  const fields = new FormData(form);
  const patch = {title:String(fields.get("title")).trim(),kind:fields.get("kind"),notes:String(fields.get("notes")).trim()};
  const status = form.querySelector("[role=status]");
  if (!form.reportValidity() || !patch.title) {
    status.textContent = "Escribe un título.";
    return;
  }
  await runWatchChange(form.querySelector("button"), (space, account) => {
    const table = sb.from("couple_watchlist");
    const query = form.dataset.id ? table.update(patch).eq("id",form.dataset.id).eq("couple_id",space) :
      table.insert({...patch,couple_id:space,created_by:account});
    return query.select("id").single();
  }, status);
}

async function changeWatchState(button) {
  const item = advCache.watchlist.find(row => row.id === button.dataset.id);
  if (!item) return;
  await runWatchChange(button, space => sb.from("couple_watchlist").update({watched_on:item.watched_on ? null : countdownToday()})
    .eq("id",item.id).eq("couple_id",space).select("id").single());
}

async function removeWatchItem(button) {
  if (!await appConfirm("¿Eliminar el título y sus calificaciones?", "Eliminar título") || !button.isConnected) return;
  await runWatchChange(button, space => sb.from("couple_watchlist").delete()
    .eq("id",button.dataset.id).eq("couple_id",space).select("id").single());
}

function openWatchRating(id) {
  const item = advCache.watchlist.find(row => row.id === id && row.watched_on);
  if (!item) return;
  const own = advCache.watchRatings.find(row => row.watch_id === id && row.user_id === user?.id);
  openAdvModal("Mi calificación", `
    <form class="advForm" data-id="${esc(id)}" onsubmit="event.preventDefault();saveWatchRating(this)">
      <p class="advMeta">${esc(item.title)}</p>
      <label for="watchScore">Estrellas</label><select id="watchScore" name="score" required>
        <option value="">Elige una calificación</option>
        ${[1,2,3,4,5].map(value => `<option value="${value}"${own?.score === value ? " selected" : ""}>${value}/5</option>`).join("")}
      </select>
      <button type="submit" class="btn primary">Guardar mi calificación</button><p role="status"></p>
    </form>`);
}

async function saveWatchRating(form) {
  const id = form.dataset.id, score = Number(form.elements.namedItem("score").value);
  if (!form.reportValidity() || ![1,2,3,4,5].includes(score)) return;
  await runWatchChange(form.querySelector("button"), async (space, account) => {
    const table = () => sb.from("couple_watch_ratings");
    const update = () => table().update({score}).eq("couple_id",space).eq("watch_id",id).eq("user_id",account).select("id").single();
    const own = advCache.watchRatings.some(row => row.watch_id === id && row.user_id === account);
    if (own) return update();
    const result = await table().insert({couple_id:space,watch_id:id,user_id:account,score});
    if (result.error?.code === "23505" && user?.id === account && couple?.id === space) return update();
    return result;
  }, form.querySelector("[role=status]"));
}

async function runWatchChange(button, operation, status = null) {
  const account = user?.id, space = couple?.id;
  if (!account || !space || button.disabled) return;
  const sameSession = () => account === user?.id && space === couple?.id;
  button.disabled = true;
  try {
    const {error} = await operation(space, account);
    if (error) throw error;
    if (!sameSession()) return;
    if (status?.isConnected) closeAdvModal();
    await advLoadAll(["watchlist","watchRatings"]);
  } catch {
    if (!sameSession()) return;
    if (status?.isConnected) status.textContent = "No se pudo guardar el cambio.";
    else showAppToast("No se pudo guardar el cambio.");
  } finally {
    button.disabled = false;
  }
}
