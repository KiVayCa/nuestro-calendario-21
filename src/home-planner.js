function homePlannerSum(rows, key) {
  return rows.reduce((total, row) => total + Number(row[key] ?? 0), 0);
}

function renderHomePlanner() {
  const {homeRooms: rooms, homePurchases: purchases} = advCache;
  const paid = homePlannerSum(purchases, "paid_cop");
  const pending = homePlannerSum(purchases.filter(item => item.paid_cop == null), "estimate_cop");
  return advHeader("Nuestro hogar", "Organicen los espacios, muebles y compras de su futura vivienda.", "Añadir espacio", "openHomePlannerForm()") +
    `<section class="advCard"><h3>Presupuesto del hogar</h3>
      <p>Asignado a los espacios: <strong>${esc(money(homePlannerSum(rooms, "budget_cop")))}</strong> ·
        Compras realizadas: <strong>${esc(money(paid))}</strong> · Pendiente estimado: <strong>${esc(money(pending))}</strong></p>
    </section>` + (rooms.map(room => {
      const items = purchases.filter(item => item.room_id === room.id);
      const spent = homePlannerSum(items, "paid_cop");
      const balance = Number(room.budget_cop) - spent;
      return `<section class="advCard" data-advanced-id="${esc(room.id)}">
        <h3>${esc(room.title)}</h3>
        ${room.notes ? `<p class="diaryReflection">${esc(room.notes)}</p>` : ""}
        <p class="advMeta">${items.filter(item => item.paid_cop != null).length}/${items.length} compras realizadas
          ${room.budget_cop == null ? "" : ` · Presupuesto ${esc(money(Number(room.budget_cop)))} ·
            ${balance < 0 ? "Excedido por" : "Disponible"} ${esc(money(Math.abs(balance)))}`}</p>
        <div class="advActions">
          ${homePlannerButton("Añadir compra", "openHomePlannerForm(this.dataset.room,'')", room.id)}
          ${homePlannerButton("Editar espacio", "openHomePlannerForm(this.dataset.room)", room.id)}
          ${homePlannerButton("Eliminar espacio", "removeHomePlannerRecord(this)", room.id, null, true)}
        </div>
        <div class="advList">${items.map(item => {
            const product = wishlistProductUrl(item.product_url);
            return `<article class="advItem" data-advanced-id="${esc(item.id)}">
              <div><strong>${esc(item.title)}</strong>
                <p class="advMeta">${item.paid_cop != null ? "✓ Comprado · " + esc(money(Number(item.paid_cop))) :
                  item.estimate_cop != null ? "Pendiente · " + esc(money(Number(item.estimate_cop))) + " estimado" : "Pendiente"}
                </p>${item.notes ? `<p class="diaryReflection">${esc(item.notes)}</p>` : ""}</div>
              <div class="advActions">
                ${product ? `<a class="btn" href="${esc(product)}" target="_blank" rel="noopener noreferrer">Ver enlace ↗</a>` : ""}
                ${homePlannerButton(item.paid_cop == null ? "Registrar compra" : "Editar compra", "openHomePlannerForm(this.dataset.room,this.dataset.id)", room.id, item.id)}
                ${homePlannerButton("Eliminar", "removeHomePlannerRecord(this)", room.id, item.id, true)}
              </div>
            </article>`;
        }).join("") || '<p class="advMeta">Todavía no hay compras planeadas para este espacio.</p>'}</div>
      </section>`;
    }).join("") || '<p class="advEmpty">Añadan el primer espacio para empezar.</p>');
}

function homePlannerButton(label, action, room, id = "", danger = false) {
  return `<button type="button" class="btn${danger ? " danger" : ""}" data-room="${esc(room)}"
    data-id="${esc(id || "")}" onclick="${action}">${label}</button>`;
}

function openHomePlannerForm(roomId = "", itemId) {
  const purchase = itemId !== undefined;
  const room = advCache.homeRooms.find(row => row.id === roomId);
  const row = purchase ? advCache.homePurchases.find(item => item.id === itemId && item.room_id === roomId) : room;
  if ((roomId && !room) || (itemId && !row)) return;
  const amountField = (key, label) => `<label for="homePlanner_${key}">${label}</label>
    <input id="homePlanner_${key}" name="${key}" type="number" min="0" max="99999999999" step="1" value="${esc(row?.[key] ?? "")}">`;
  openAdvModal(purchase ? (row ? "Editar compra" : "Añadir compra") : (row ? "Editar espacio" : "Añadir espacio"), `
    <form class="advForm" data-room="${esc(roomId)}" data-purchase="${purchase}" data-id="${esc(row?.id || "")}"
      onsubmit="event.preventDefault();saveHomePlannerForm(this)">
      <label for="homePlannerTitle">Nombre</label>
      <input id="homePlannerTitle" name="title" required maxlength="120" value="${esc(row?.title || "")}">
      ${purchase ? amountField("estimate_cop", "Precio estimado en COP (opcional)") +
        amountField("paid_cop", "Valor pagado en COP (déjalo vacío si está pendiente)") + `
        <label for="homePlannerUrl">Enlace de la tienda (opcional)</label>
        <input id="homePlannerUrl" name="url" type="url" maxlength="2048" value="${esc(row?.product_url || "")}">` :
        amountField("budget_cop", "Presupuesto en COP (opcional)")}
      <label for="homePlannerNotes">Notas (opcional)</label>
      <textarea id="homePlannerNotes" name="notes" rows="4" maxlength="1500">${esc(row?.notes || "")}</textarea>
      <button type="submit" class="btn primary">Guardar</button><p role="status"></p>
    </form>`);
}

async function saveHomePlannerForm(form) {
  const purchase = form.dataset.purchase === "true";
  const fields = new FormData(form);
  const get = name => String(fields.get(name) ?? "").trim();
  const amount = name => get(name) === "" ? null : Number(get(name));
  const title = get("title"), link = get("url"), url = wishlistProductUrl(link);
  const status = form.querySelector("[role=status]");
  if (!form.reportValidity() || !title || (link && !url)) {
    status.textContent = "Revisa el nombre, los valores y el enlace.";
    return;
  }
  const patch = {title,notes:get("notes"), ...(purchase ?
    {product_url:url || null,estimate_cop:amount("estimate_cop"),paid_cop:amount("paid_cop")} :
    {budget_cop:amount("budget_cop")})};
  await changeHomePlanner(form.querySelector("button"), purchase, form.dataset.id, form.dataset.room, patch, status);
}

async function removeHomePlannerRecord(button) {
  const {id,room} = button.dataset;
  if (!await appConfirm(id ? "¿Eliminar esta compra?" : "¿Eliminar el espacio y sus compras?", "Confirmar eliminación") ||
      !button.isConnected) return;
  await changeHomePlanner(button, Boolean(id), id || room, room, null);
}

async function changeHomePlanner(button, purchase, id, room, patch, status) {
  const account = user?.id, space = couple?.id;
  if (!account || !space || button.disabled) return;
  const sameSession = () => account === user?.id && space === couple?.id;
  button.disabled = true;
  try {
    const table = sb.from(purchase ? "couple_home_purchases" : "couple_home_rooms");
    const query = id ? (patch ? table.update(patch) : table.delete()).eq("id",id).eq("couple_id",space) :
      table.insert({...patch,couple_id:space,created_by:account,...(purchase ? {room_id:room} : {})});
    const {error} = await query.select("id").single();
    if (error) throw error;
    if (!sameSession()) return;
    if (status?.isConnected) closeAdvModal();
    await advLoadAll(["homeRooms","homePurchases"]);
  } catch {
    if (!sameSession()) return;
    if (status?.isConnected) status.textContent = "No se pudo guardar el cambio.";
    else showAppToast("No se pudo guardar el cambio.");
  } finally {
    button.disabled = false;
  }
}
