const wishlistPriorities = { high: "Alta", normal: "Normal", low: "Baja" };

function wishlistProductUrl(value) {
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) && !url.username && !url.password ? url.href : "";
  } catch {
    return "";
  }
}

function renderWishlist() {
  const items = advCache.wishlist;
  return advHeader("Lista de deseos", "Guarden ideas de regalo y cosas que quieran disfrutar juntos.", "Añadir deseo", "openWishlistForm()") + `
    <section class="advCard">
      <div class="diaryFilters wishlistFilters">
        <label>Lista<select id="wishlistScope" onchange="filterWishlist()">
          <option value="all">Todas</option><option value="personal">Mi lista personal</option><option value="shared">Compartida</option>
        </select></label>
        <label>Prioridad<select id="wishlistPriority" onchange="filterWishlist()">
          <option value="all">Todas</option>${Object.entries(wishlistPriorities).map(([key, label]) => `<option value="${key}">${label}</option>`).join("")}
        </select></label>
        <label>Estado<select id="wishlistStatus" onchange="filterWishlist()">
          <option value="all">Todos</option><option value="pending">Pendientes</option><option value="fulfilled">Cumplidos</option>
        </select></label>
      </div>
      <p id="wishlistEmpty" class="advEmpty" role="status" hidden></p>
      <div class="advList">${items.map(item => {
        const own = item.created_by === user?.id;
        const product = wishlistProductUrl(item.product_url);
        const status = item.fulfilled ? "fulfilled" : "pending";
        return `<article class="advItem wishlistItem" data-advanced-id="${esc(item.id)}"
          data-scope="${esc(item.visibility)}" data-priority="${esc(item.priority)}" data-status="${status}">
          <div>
            <h3>${esc(item.title)}</h3>
            <div class="advMeta">${item.visibility === "shared" ? "Compartida" : "Personal"} ·
              Prioridad ${esc(wishlistPriorities[item.priority])} · ${item.fulfilled ? "Cumplido" : "Pendiente"}${item.price_cop != null ? " · " + esc(money(Number(item.price_cop))) : ""}</div>
            ${item.note ? `<p class="diaryReflection">${esc(item.note)}</p>` : ""}
          </div>
          <div class="advActions">
            ${product ? `<a class="btn" href="${esc(product)}" target="_blank" rel="noopener noreferrer">Ver enlace ↗</a>` : ""}
            ${own ? `<button class="btn" type="button" data-id="${esc(item.id)}" onclick="openWishlistForm(this.dataset.id)">Editar</button>
              <button class="btn" type="button" data-id="${esc(item.id)}" onclick="changeWishlistItem(this)">${item.fulfilled ? "Volver a pendiente" : "Marcar como cumplido"}</button>
              <button class="btn danger" type="button" data-id="${esc(item.id)}" onclick="changeWishlistItem(this,true)">Eliminar</button>` : ""}
          </div>
        </article>`;
      }).join("")}</div>
    </section>`;
}

function filterWishlist() {
  const empty = $("wishlistEmpty");
  if (!empty) return;
  const items = [...document.querySelectorAll(".wishlistItem")];
  const filters = {
    scope: $("wishlistScope").value,
    priority: $("wishlistPriority").value,
    status: $("wishlistStatus").value,
  };
  for (const item of items) {
    item.hidden = Object.entries(filters).some(([key, value]) => value !== "all" && value !== item.dataset[key]);
  }
  empty.hidden = items.some(item => !item.hidden);
  empty.textContent = items.length ? "No hay deseos que coincidan con los filtros." : "Todavía no hay deseos guardados.";
}

function openWishlistForm(id) {
  const item = id ? advCache.wishlist.find(row => row.id === id && row.created_by === user?.id) : null;
  if (id && !item) return;
  const scope = item?.visibility || ($("wishlistScope")?.value === "shared" ? "shared" : "personal");
  openAdvModal(item ? "Editar deseo" : "Nuevo deseo", `
    <form class="advForm" data-id="${esc(item?.id || "")}" onsubmit="event.preventDefault();saveWishlistItem(this)">
      <label for="wishTitle">Nombre</label><input id="wishTitle" name="title" value="${esc(item?.title || "")}" required maxlength="120">
      <label for="wishScope">Lista</label><select id="wishScope" name="visibility">
        <option value="personal"${scope === "personal" ? " selected" : ""}>Personal · solo yo</option>
        <option value="shared"${scope === "shared" ? " selected" : ""}>Compartida · ambos pueden verla</option>
      </select>
      <label for="wishPriority">Prioridad</label><select id="wishPriority" name="priority">
        ${Object.entries(wishlistPriorities).map(([key, label]) => `<option value="${key}"${key === (item?.priority || "normal") ? " selected" : ""}>${label}</option>`).join("")}
      </select>
      <label for="wishPrice">Precio estimado en COP (opcional)</label><input id="wishPrice" name="price" type="number" min="0" max="99999999999" step="1" value="${esc(item?.price_cop ?? "")}">
      <label for="wishUrl">Enlace (opcional)</label><input id="wishUrl" name="url" type="url" maxlength="2048" value="${esc(item?.product_url || "")}">
      <label for="wishNote">Nota (opcional)</label><textarea id="wishNote" name="note" rows="3" maxlength="1000">${esc(item?.note || "")}</textarea>
      <button class="btn primary" type="submit">Guardar deseo</button><p role="status"></p>
    </form>`);
}

async function saveWishlistItem(form) {
  const account = user?.id, space = couple?.id;
  const button = form.querySelector("button");
  const status = form.querySelector("[role=status]");
  if (!account || !space || button.disabled) return;
  const read = name => form.elements.namedItem(name).value.trim();
  const link = read("url");
  const url = link ? wishlistProductUrl(link) : null;
  const price = read("price");
  const item = {
    title: read("title"), note: read("note"), visibility: read("visibility"),
    priority: read("priority"), product_url: url, price_cop: price === "" ? null : Number(price),
  };
  if (!form.reportValidity() || !item.title || (link && !url)) {
    status.textContent = "Revisa el nombre, el precio y que el enlace empiece por https:// o http://.";
    return;
  }
  button.disabled = true;
  try {
    const table = sb.from("couple_wishlist");
    const query = form.dataset.id ? table.update(item).eq("id", form.dataset.id).eq("couple_id", space)
      : table.insert({ ...item, couple_id: space, created_by: account });
    const {error} = await query.select("id").single();
    if (error) throw error;
    if (account !== user?.id || space !== couple?.id) return;
    if (form.isConnected) closeAdvModal();
    await advLoadAll(["wishlist"]);
    showAppToast("Deseo guardado.");
  } catch {
    if (form.isConnected) status.textContent = "No se pudo guardar el deseo. Intenta de nuevo.";
  } finally {
    button.disabled = false;
  }
}

async function changeWishlistItem(button, remove = false) {
  const account = user?.id, space = couple?.id;
  const item = advCache.wishlist.find(row => row.id === button.dataset.id && row.created_by === account);
  if (!item || !space || button.disabled) return;
  button.disabled = true;
  try {
    if (remove && !await appConfirm("¿Eliminar este deseo?", "Eliminar deseo")) return;
    if (account !== user?.id || space !== couple?.id) return;
    const table = sb.from("couple_wishlist");
    const query = remove ? table.delete() : table.update({ fulfilled: !item.fulfilled });
    const {error} = await query.eq("id", item.id).eq("couple_id", space).select("id").single();
    if (error) throw error;
    if (account === user?.id && space === couple?.id) await advLoadAll(["wishlist"]);
  } catch {
    showAppToast("No se pudo actualizar el deseo.");
  } finally {
    button.disabled = false;
  }
}
