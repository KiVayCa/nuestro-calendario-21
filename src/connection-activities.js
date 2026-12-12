const connectionActivityKinds = {
  habit: {title: "Hábitos compartidos", add: "Añadir hábito", finish: "Completar esta semana"},
  quality: {title: "Tiempo de calidad", add: "Reservar tiempo", finish: "Marcar como realizado"},
  topic: {title: "Conversaciones pendientes", add: "Añadir tema", finish: "Marcar como conversado"},
};

function connectionWeekStart(today = countdownToday()) {
  const date = new Date(today + "T12:00:00Z");
  date.setUTCDate(date.getUTCDate() - (date.getUTCDay() + 6) % 7);
  return date.toISOString().slice(0,10);
}

function renderConnectionActivities() {
  const week = connectionWeekStart();
  const completedHabits = new Set(advCache.habitWeeks.filter(row => row.week_start === week).map(row => row.activity_id));
  return advHeader("Nuestra conexión", "Acuerden cómo cuidarse y aparten tiempo para estar juntos.") +
    Object.entries(connectionActivityKinds).map(([kind, group]) => {
      const entries = advCache.connectionActivities.filter(row => row.kind === kind).sort((a,b) =>
        Number(a.completed) - Number(b.completed) || (a.scheduled_on || "").localeCompare(b.scheduled_on || ""));
      return `<section class="advCard">
        <h3>${group.title}</h3>
        ${kind === "habit" ? `<p class="advMeta">Semana del ${esc(dateES(week))} ·
          ${entries.filter(row => completedHabits.has(row.id)).length}/${entries.length} completados</p>` : ""}
        <button type="button" class="btn" data-kind="${kind}" onclick="openConnectionActivity(this.dataset.kind)">${group.add}</button>
        <div class="advList">${entries.map(row => {
          const done = kind === "habit" ? completedHabits.has(row.id) : row.completed;
          return `<article class="advItem" data-advanced-id="${esc(row.id)}">
            <div><h4>${esc(row.title)}</h4>
              <p class="advMeta">${[row.scheduled_on ? dateES(row.scheduled_on) : "", row.scheduled_at ? formatTime(row.scheduled_at) : "",
                done ? "✓ Completado" : "Pendiente"].filter(Boolean).map(esc).join(" · ")}</p>
              ${row.notes ? `<p class="diaryReflection">${esc(row.notes)}</p>` : ""}
            </div>
            <div class="advActions">
              <button type="button" class="btn" data-id="${esc(row.id)}" onclick="toggleConnectionActivity(this)">${done ? "Volver a pendiente" : group.finish}</button>
              <button type="button" class="btn" data-id="${esc(row.id)}" data-kind="${kind}" onclick="openConnectionActivity(this.dataset.kind,this.dataset.id)">Editar</button>
              <button type="button" class="btn danger" data-id="${esc(row.id)}" onclick="removeConnectionActivity(this)">Eliminar</button>
            </div>
          </article>`;
        }).join("") || '<p class="advMeta">Todavía no hay elementos.</p>'}</div>
      </section>`;
    }).join("");
}

function openConnectionActivity(kind, id = "") {
  if (!Object.hasOwn(connectionActivityKinds, kind)) return;
  const row = id ? advCache.connectionActivities.find(item => item.id === id && item.kind === kind) : null;
  if (id && !row) return;
  openAdvModal(row ? "Editar" : connectionActivityKinds[kind].add, `
    <form class="advForm" data-kind="${kind}" data-id="${esc(id)}" onsubmit="event.preventDefault();saveConnectionActivity(this)">
      <label for="connectionTitle">Nombre</label>
      <input id="connectionTitle" name="title" required maxlength="120" value="${esc(row?.title || "")}">
      ${kind === "quality" ? `<label for="connectionDate">Fecha</label>
        <input id="connectionDate" name="date" type="date" required value="${esc(row?.scheduled_on || countdownToday())}">
        <label for="connectionTime">Hora (opcional)</label>
        <input id="connectionTime" name="time" type="time" value="${esc(row?.scheduled_at?.slice(0,5) || "")}">` : ""}
      <label for="connectionNotes">${kind === "topic" ? "Ideas o acuerdos" : "Notas"} (opcional)</label>
      <textarea id="connectionNotes" name="notes" maxlength="2000" rows="4">${esc(row?.notes || "")}</textarea>
      <button type="submit" class="btn primary">Guardar</button><p role="status"></p>
    </form>`);
}

async function saveConnectionActivity(form) {
  const {kind,id} = form.dataset;
  const fields = new FormData(form);
  const title = String(fields.get("title") || "").trim();
  const status = form.querySelector("[role=status]");
  if (!form.reportValidity() || !title) {
    status.textContent = "Completa los campos requeridos.";
    return;
  }
  await runConnectionChange(form.querySelector("button"), async (space, account) => {
    const patch = {title, notes:String(fields.get("notes") || "").trim(),
      scheduled_on:fields.get("date") || null, scheduled_at:fields.get("time") || null};
    const table = sb.from("couple_connection_activities");
    const query = id ? table.update(patch).eq("id",id).eq("couple_id",space) :
      table.insert({...patch,kind,couple_id:space,created_by:account});
    return query.select("id").single();
  }, status);
}

async function toggleConnectionActivity(button) {
  const row = advCache.connectionActivities.find(item => item.id === button.dataset.id);
  if (!row) return;
  await runConnectionChange(button, async (space, account) => {
    if (row.kind !== "habit") return sb.from("couple_connection_activities").update({completed:!row.completed})
      .eq("id",row.id).eq("couple_id",space).select("id").single();
    const week = connectionWeekStart();
    const done = advCache.habitWeeks.some(item => item.activity_id === row.id && item.week_start === week);
    const table = sb.from("couple_habit_weeks");
    if (done) return table.delete().eq("couple_id",space).eq("activity_id",row.id).eq("week_start",week);
    const result = await table.insert({couple_id:space,activity_id:row.id,week_start:week,created_by:account});
    return result.error?.code === "23505" ? {error:null} : result;
  });
}

async function removeConnectionActivity(button) {
  const id = button.dataset.id;
  if (!await appConfirm("¿Eliminar este elemento y su registro de actividad?", "Confirmar eliminación") || !button.isConnected) return;
  await runConnectionChange(button, space => sb.from("couple_connection_activities").delete()
    .eq("id",id).eq("couple_id",space).select("id").single());
}

async function runConnectionChange(button, operation, status = null) {
  const account = user?.id, space = couple?.id;
  if (!account || !space || button.disabled) return;
  const sameSession = () => account === user?.id && space === couple?.id;
  button.disabled = true;
  try {
    const {error} = await operation(space, account);
    if (error) throw error;
    if (!sameSession()) return;
    if (status?.isConnected) closeAdvModal();
    await advLoadAll(["connectionActivities","habitWeeks"]);
  } catch {
    if (!sameSession()) return;
    if (status?.isConnected) status.textContent = "No se pudo guardar el cambio.";
    else showAppToast("No se pudo guardar el cambio.");
  } finally {
    button.disabled = false;
  }
}
