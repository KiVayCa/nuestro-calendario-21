const tripSections = {
  itinerary: "Itinerario",
  stay: "Alojamiento",
  booking: "Reservas",
  packing: "Equipaje",
  expense: "Gastos",
};

function renderTrips() {
  return advHeader("Nuestros viajes", "Organicen juntos las fechas, actividades y gastos de cada viaje.", "Nuevo viaje", "openTripForm()") +
    '<div class="advList">' + (advCache.trips.map(trip => `
      <article class="advCard" data-advanced-id="${esc(trip.id)}">
        <h3>${esc(trip.title)}</h3>
        <p class="advMeta">${esc(dateES(trip.start_date))} · ${esc(dateES(trip.end_date))}</p>
        <button type="button" class="btn" data-trip="${esc(trip.id)}" onclick="openTrip(this.dataset.trip)">Ver viaje</button>
      </article>`).join("") || '<p class="advEmpty">Todavía no tienen viajes guardados.</p>') + "</div>";
}

function tripButton(label, action, tripId, itemId = "") {
  return `<button type="button" class="btn" data-trip="${esc(tripId)}" data-id="${esc(itemId)}" onclick="${action}">${esc(label)}</button>`;
}

function openTrip(id) {
  const trip = advCache.trips.find(row => row.id === id);
  if (!trip) return;
  const items = advCache.tripItems.filter(row => row.trip_id === id)
    .sort((a,b) => (a.item_date || "9999").localeCompare(b.item_date || "9999") ||
      (a.item_time || "99").localeCompare(b.item_time || "99"));
  const spent = items.filter(row => row.kind === "expense").reduce((sum,row) => sum + Number(row.amount_cop),0);
  const packed = items.filter(row => row.kind === "packing");
  openAdvModal(trip.title, `
    <p class="advMeta">${esc(dateES(trip.start_date))} · ${esc(dateES(trip.end_date))}</p>
    <div class="advActions">
      ${tripButton("Editar viaje", "openTripForm(this.dataset.trip)", id)}
      ${tripButton("Eliminar viaje", "removeTripRecord(this)", id)}
    </div>
    <div class="advCard"><h3>Presupuesto</h3><p>Gastos registrados: <strong>${esc(money(spent))}</strong></p>
      ${trip.budget_cop == null ? '<p class="advMeta">Pueden definir un presupuesto al editar el viaje.</p>' :
      `<p>Presupuesto: ${esc(money(Number(trip.budget_cop)))} ·
        ${spent > Number(trip.budget_cop) ? "Excedido por" : "Disponible"}: <strong>${esc(money(Math.abs(Number(trip.budget_cop)-spent)))}</strong></p>`}
    </div>
    ${Object.entries(tripSections).map(([kind,label]) => `
      <section class="advCard">
        <h3>${esc(label)}${kind === "packing" ? ` · ${packed.filter(row => row.done).length}/${packed.length}` : ""}</h3>
        <button type="button" class="btn" data-trip="${esc(id)}" data-kind="${kind}" onclick="openTripItemForm(this.dataset.trip,this.dataset.kind)">Añadir</button>
        <div class="advList">${items.filter(row => row.kind === kind).map(row => `
          <article class="advItem"><div><strong>${row.done && kind === "packing" ? "✓ " : ""}${esc(row.title)}</strong>
          <div class="advMeta">${[row.item_date ? dateES(row.item_date) : "", row.item_time ? formatTime(row.item_time) : "",
            row.amount_cop == null ? "" : money(Number(row.amount_cop))].filter(Boolean).map(esc).join(" · ")}</div>
          ${row.details ? `<p class="diaryReflection">${esc(row.details)}</p>` : ""}</div>
          <div class="advActions">${kind === "packing" ? tripButton(row.done ? "Marcar pendiente" : "Marcar empacado", "toggleTripPacking(this)", id, row.id) : ""}
            ${tripButton("Editar", "editTripItem(this)", id, row.id)}${tripButton("Eliminar", "removeTripRecord(this)", id, row.id)}
          </div></article>`).join("") || '<p class="advMeta">Sin elementos.</p>'}</div>
      </section>`).join("")}`);
}

function tripInput(name, label, value, type = "text", constraints = "") {
  return `<label for="trip_${name}">${label}</label><input id="trip_${name}" name="${name}" type="${type}" value="${esc(value ?? "")}" ${constraints}>`;
}

function openTripForm(id) {
  const trip = id ? advCache.trips.find(row => row.id === id) : null;
  if (id && !trip) return;
  openAdvModal(trip ? "Editar viaje" : "Nuevo viaje", `
    <form class="advForm" data-trip="${esc(id || "")}" onsubmit="event.preventDefault();saveTripForm(this)">
      ${tripInput("title", "Nombre o destino", trip?.title, "text", 'required maxlength="120"')}
      ${tripInput("start_date", "Salida", trip?.start_date || localISODate(), "date", "required")}
      ${tripInput("end_date", "Regreso", trip?.end_date || localISODate(), "date", "required")}
      ${tripInput("budget_cop", "Presupuesto en COP (opcional)", trip?.budget_cop, "number", 'min="0" max="99999999999" step="1"')}
      <button class="btn primary" type="submit">Guardar viaje</button><p role="status"></p>
    </form>`);
}

function editTripItem(button) {
  const item = advCache.tripItems.find(row => row.id === button.dataset.id && row.trip_id === button.dataset.trip);
  if (item) openTripItemForm(item.trip_id, item.kind, item.id);
}

function openTripItemForm(tripId, kind, id = "") {
  if (!Object.hasOwn(tripSections, kind) || !advCache.trips.some(row => row.id === tripId)) return;
  const item = id ? advCache.tripItems.find(row => row.id === id && row.trip_id === tripId) : null;
  if (id && !item) return;
  openAdvModal(tripSections[kind], `
    <form class="advForm" data-trip="${esc(tripId)}" data-kind="${kind}" data-id="${esc(id)}" onsubmit="event.preventDefault();saveTripForm(this)">
      ${tripInput("title", "Nombre", item?.title, "text", 'required maxlength="120"')}
      ${kind !== "packing" ? tripInput("item_date", "Fecha (opcional)", item?.item_date, "date") : ""}
      ${["itinerary","stay","booking"].includes(kind) ? tripInput("item_time", "Hora (opcional)", item?.item_time, "time") : ""}
      ${kind === "expense" ? tripInput("amount_cop", "Valor en COP", item?.amount_cop, "number", 'required min="0" max="99999999999" step="1"') : ""}
      <label for="trip_details">Detalles (opcional)</label><textarea id="trip_details" name="details" maxlength="1500" rows="4">${esc(item?.details || "")}</textarea>
      <button class="btn primary" type="submit">Guardar</button><p role="status"></p>
      ${tripButton("Volver al viaje", "openTrip(this.dataset.trip)", tripId)}
    </form>`);
}

async function saveTripForm(form) {
  const button = form.querySelector('[type="submit"]');
  if (button.disabled || !form.reportValidity()) return;
  const fields = new FormData(form);
  const read = name => String(fields.get(name) || "").trim();
  const amount = name => read(name) === "" ? null : Number(read(name));
  const { trip, kind, id } = form.dataset;
  const patch = kind ? {
    title: read("title"), details: read("details"), item_date: read("item_date") || null,
    item_time: read("item_time") || null, amount_cop: amount("amount_cop"),
  } : { title: read("title"), start_date: read("start_date"), end_date: read("end_date"), budget_cop: amount("budget_cop") };
  const status = form.querySelector("[role=status]");
  if (!patch.title || (!kind && patch.end_date < patch.start_date)) {
    status.textContent = !patch.title ? "Escribe un nombre." : "La fecha de regreso debe ser igual o posterior a la salida.";
    return;
  }
  await mutateTrip(button, kind ? id : trip, trip, kind, patch, false, status);
}

async function toggleTripPacking(button) {
  const item = advCache.tripItems.find(row => row.id === button.dataset.id && row.trip_id === button.dataset.trip && row.kind === "packing");
  if (item) await mutateTrip(button, item.id, item.trip_id, item.kind, {done: !item.done});
}

async function removeTripRecord(button) {
  const {id, trip} = button.dataset;
  await mutateTrip(button, id || trip, trip, id ? "item" : "", {}, true);
}

async function mutateTrip(button, id, tripId, kind, patch, remove = false, status = null) {
  const account = user?.id, space = couple?.id;
  if (!account || !space || button.disabled) return;
  const sameSession = () => account === user?.id && space === couple?.id;
  button.disabled = true;
  try {
    if (remove && !await appConfirm(kind ? "¿Eliminar este elemento?" : "¿Eliminar el viaje y todo lo que contiene?", "Confirmar eliminación")) return;
    if (!sameSession()) return;
    const table = sb.from(kind ? "couple_trip_items" : "couple_trips");
    const query = id ? (remove ? table.delete() : table.update(patch)).eq("id", id).eq("couple_id", space) :
      table.insert({ ...patch, couple_id:space, created_by:account, ...(kind ? {trip_id:tripId,kind} : {}) });
    const {data,error} = await query.select("id").single();
    if (error) throw error;
    if (!sameSession()) return;
    await advLoadAll(["trips","tripItems"]);
    if (!sameSession() || !button.isConnected) return;
    if (remove && !kind) closeAdvModal();
    else openTrip(kind ? tripId : data.id);
  } catch {
    if (sameSession()) {
      if (status?.isConnected) status.textContent = "No se pudo guardar el cambio.";
      else showAppToast("No se pudo guardar el cambio.");
    }
  } finally {
    button.disabled = false;
  }
}
