function openMemoryFromPlan(date, addAnother = false) {
  const plan = currentPlan;
  if (!plan) return;
  const existing = advCache.memories.find(
    (memory) =>
      memory.source_plan_id === plan.id &&
      memory.source_occurrence_date === date,
  );
  closeDetailModal();
  if (existing && !addAnother) return openOutingAlbum(plan.id, date);
  window.openMemoryForm();
  $("adv_title").value = plan.title;
  $("adv_memory_date").value = date;
  $("adv_description").value = plan.note || "";
  if ($("adv_place_id")) $("adv_place_id").value = plan.place_id || "";
  const origin = document.createElement("input");
  origin.type = "hidden";
  origin.id = "memoryOrigin";
  origin.dataset.plan = plan.id;
  origin.dataset.date = date;
  origin.dataset.location = plan.location || "";
  $("advModalBody").append(origin);
}

function memoryPlanLink(memory) {
  if (
    !memory.source_plan_id ||
    !plans.some((plan) => plan.id === memory.source_plan_id)
  )
    return "";
  return `<button type="button" class="btn" data-plan="${esc(memory.source_plan_id)}"
    data-date="${esc(memory.source_occurrence_date)}"
    onclick="showAdvancedTab('calendar');openPlanDetail(this.dataset.plan,this.dataset.date)">Ver plan original</button>`;
}

function placeMemoryButton(place) {
  const count = advCache.memories.filter(
    (memory) => memory.place_id === place.id,
  ).length;
  if (!count) return "";
  return `<button type="button" class="btn" data-place="${esc(place.id)}"
    onclick="openPlaceMemories(this.dataset.place)">📸 Recuerdos (${count})</button>`;
}

function openPlaceMemories(id) {
  const place = advCache.places.find((item) => item.id === id);
  if (!place) return;
  const list = advCache.memories.filter((memory) => memory.place_id === id);
  openAdvModal(
    place.name,
    list
      .map(
        (memory) => `<div class="advItem">
    <div>${memory.photo_url ? `<img class="advPhoto" alt="${esc(memory.title)}" data-memory-path="${esc(memory.photo_url)}">` : ""}
    <strong>${esc(memory.title)}</strong><p>${dateES(memory.memory_date)}</p>
    <button class="btn" data-memory="${esc(memory.id)}" onclick="closeAdvModal();navigateToItem('memories',this.dataset.memory)">Abrir recuerdo</button></div></div>`,
      )
      .join(""),
  );
  hydrateMemoryImages();
}

function goalProjection(goal, date = countdownToday()) {
  if (!Number(goal.target_amount)) return "";
  const remaining = Math.max(
    0,
    Number(goal.target_amount) - Number(goal.current_amount || 0),
  );
  if (!remaining) return '<div class="advMeta">Monto objetivo alcanzado</div>';
  const days = Math.round(
    (Date.parse(goal.target_date) - Date.parse(date)) / 86400000,
  );
  const suggestion = !goal.target_date
    ? ""
    : days < 0
      ? " · Fecha objetivo vencida"
      : " · Ahorro mensual sugerido: " +
        money(Math.ceil(remaining / Math.max(1, Math.ceil(days / 30))));
  return `<div class="advMeta">Faltan ${money(remaining)}${suggestion}</div>`;
}

function monthlyRecapCard(showDetails = true, month = countdownToday().slice(0, 7)) {
  const completed = analysisOccurrences(month).filter(
    (plan) => plan.completed && !plan.cancelled,
  );
  const memories = advCache.memories.filter((memory) =>
    memory.memory_date?.startsWith(month),
  );
  const featured =
    memories.find((memory) => memory.favorite && memory.photo_url) ||
    memories.find((memory) => memory.photo_url);
  return `<section class="advCard"><h3>Así va nuestro mes</h3>
    <p>${completed.length} planes completados · ${memories.length} recuerdos</p>
    ${
      featured
        ? `<button class="btn" data-memory="${esc(featured.id)}" onclick="closeAdvModal();navigateToItem('memories',this.dataset.memory)">
      <img class="advPhoto" data-memory-path="${esc(featured.photo_url)}" alt="" loading="lazy">
      ${esc(featured.title)}</button>`
        : ""
    }
    ${showDetails ? '<button class="btn" type="button" onclick="openMonthlyRecap()">Ver resumen del mes</button> <button class="btn" type="button" onclick="openYearTogether()">Nuestro año juntos</button>' : ""}
  </section>`;
}

function openYearTogether(year = countdownToday().slice(0, 4)) {
  const years = new Set([countdownToday().slice(0, 4)]);
  const dates = [
    ...advCache.memories.map(memory => memory.memory_date),
    ...advCache.diary.map(entry => entry.entry_date),
    ...plans.flatMap(plan => [plan.plan_date, ...(plan.completed_occurrences || [])]),
  ];
  for (const date of dates) if (/^\d{4}-/.test(date || "")) years.add(date.slice(0, 4));
  if (!years.has(year)) return;

  const monthRows = Array.from({ length: 12 }, (_, index) => ({
    month: year + "-" + String(index + 1).padStart(2, "0"),
    memories: 0, diary: 0, plans: 0,
  }));
  const months = new Map(monthRows.map(row => [row.month, row]));
  const count = (date, key) => {
    const row = months.get(date?.slice(0, 7));
    if (row) row[key]++;
  };
  for (const memory of advCache.memories) count(memory.memory_date, "memories");
  for (const entry of advCache.diary) count(entry.entry_date, "diary");
  for (const plan of getPlanOccurrencesForRange(year + "-01-01", year + "-12-31")) {
    if (plan.completed && !plan.cancelled) count(plan._occurrenceDate, "plans");
  }

  const totals = monthRows.reduce((sum, row) => ({
    memories: sum.memories + row.memories, diary: sum.diary + row.diary, plans: sum.plans + row.plans,
  }), { memories: 0, diary: 0, plans: 0 });
  openAdvModal("Nuestro año juntos", `
    <div class="yearTogether">
      <label for="yearTogetherSelect">Año</label>
      <select id="yearTogetherSelect" onchange="openYearTogether(this.value)">
        ${[...years].sort().reverse().map(value => `<option${value === year ? " selected" : ""}>${value}</option>`).join("")}
      </select>
      <div class="adventureStats">
        <div><strong>${totals.plans}</strong><span>planes realizados</span></div>
        <div><strong>${totals.memories}</strong><span>recuerdos</span></div>
        <div><strong>${totals.diary}</strong><span>entradas del diario</span></div>
      </div>
      <div class="yearTogetherMonths">
        ${monthRows.map(row => `<button type="button" class="btn" data-year-month="${row.month}"
          onclick="openMonthlyRecap(this.dataset.yearMonth,this.dataset.yearMonth.slice(0,4))">
          <strong>${esc(albumMonthLabel(row.month))}</strong>
          <small>${row.plans} planes · ${row.memories} recuerdos · ${row.diary} entradas</small>
        </button>`).join("")}
      </div>
    </div>`);
}

function monthlyRecapItem(title, date, tab, id, options = {}) {
  const meta = [date ? dateES(date) : "", options.meta, options.status].filter(Boolean).join(" · ");
  return `<button type="button" class="storyEntry" data-recap-tab="${esc(tab)}" data-id="${esc(id)}" data-date="${esc(date || "")}" onclick="openMonthlyRecapItem(this)">
    <div class="storyThumbWrap">${options.photo ? `<img class="storyThumb" data-memory-path="${esc(options.photo)}" alt="Foto de ${esc(title)}" loading="lazy" style="${photoFrameStyle(options)}">` : `<span class="storyThumb storyNoPhoto">${esc(options.icon || "♡")}</span>`}</div>
    <div class="storyEntryContent"><small>${esc(meta)}</small><strong>${esc(title)}</strong>${options.description ? `<p>${esc(options.description)}</p>` : ""}<span class="storyOpenHint">Ver detalle ↗</span></div></button>`;
}

function openMonthlyRecapItem(button) {
  closeAdvModal();
  navigateToItem(button.dataset.recapTab, button.dataset.id, button.dataset.date);
}

function monthlyRecapSection(title, rows, empty) {
  return `<section class="advCard monthlyRecapSection"><h3>${esc(title)} <span class="adventureBadge">${rows.length}</span></h3><div class="monthlyRecapList">${rows.join("") || `<p class="advEmpty">${esc(empty)}</p>`}</div></section>`;
}

function monthlyRecapDetails(month) {
  const within = value => storyDate(value).startsWith(month);
  const occurrences = analysisOccurrences(month);
  const completed = occurrences.filter(p=>p.completed&&!p.cancelled);
  const pending = occurrences.filter(p=>!p.completed&&!p.cancelled);
  const cancelled = occurrences.filter(p=>p.cancelled);
  const memories = (advCache.memories||[]).filter(m=>within(m.memory_date)).sort((a,b)=>b.memory_date.localeCompare(a.memory_date));
  const diaryEntries = advCache.diary.filter(entry => within(entry.entry_date))
    .sort((a, b) => b.entry_date.localeCompare(a.entry_date) || b.created_at.localeCompare(a.created_at));
  const diaryRows = diaryEntries.map(entry => monthlyRecapItem(
    entry.title, entry.entry_date, "diario", entry.id, {
      icon: "📖",
      meta: diaryAuthor(entry),
      description: entry.body.length > 180 ? entry.body.slice(0, 180).trimEnd() + "…" : entry.body,
    },
  ));
  const planRow = p => monthlyRecapItem(p.title,p._occurrenceDate,"calendar",p.id,{icon:categoryIcon(p.category),meta:[p.category,p.plan_time?formatTime(p.plan_time):"",p.location].filter(Boolean).join(" · "),status:p.cancelled?"Cancelado":p.completed?"Completado":"Pendiente",description:p.note||""});
  const end = new Date(analysisMonthOffset(month,1)+"-01T12:00:00Z");end.setUTCDate(0);
  const dates = getImportantDateOccurrencesForRange(month+"-01",end.toISOString().slice(0,10)).sort((a,b)=>a.date.localeCompare(b.date));
  const adventures = (advCache.adventures||[]).map(a=>({a,date:storyDate(a.status==="done"?adventureMemory(a)?.memory_date||a.completed_at||a.target_date||a.created_at:a.target_date||adventureMemory(a)?.memory_date||a.completed_at||a.created_at)})).filter(x=>within(x.date)).sort((a,b)=>a.date.localeCompare(b.date));
  const milestones = collectStoryEntries().filter(e=>within(e.date)&&["dream","challenge","letter"].includes(e.kind));
  const expenses = (advCache.expenses||[]).filter(e=>within(e.spent_on));
  const sum = rows=>rows.reduce((total,e)=>total+Number(e.amount||0),0);
  const income=sum(expenses.filter(e=>e.entry_type==="income")),spending=sum(expenses.filter(e=>e.entry_type!=="income"));
  return `<div class="monthlyRecapDetails">
    <div class="adventureStats monthlyRecapStats"><div><strong>${completed.length}</strong><span>planes realizados</span></div><div><strong>${pending.length}</strong><span>planes pendientes</span></div><div><strong>${memories.length}</strong><span>recuerdos</span></div></div>
    ${monthlyRecapSection("✅ Planes realizados",completed.map(planRow),"Todavía no hay planes completados en este mes.")}
    ${monthlyRecapSection("📸 Nuestros recuerdos",memories.map(m=>monthlyRecapItem(m.title,m.memory_date,"memories",m.id,{...m,photo:m.photo_url,icon:"📸",meta:[advCache.places.find(p=>p.id===m.place_id)?.name||m.location,m.category].filter(Boolean).join(" · "),description:m.description})),"Todavía no hay recuerdos en este mes.")}
    ${monthlyRecapSection("📖 Diario de pareja", diaryRows, "Todavía no hay reflexiones en este mes.")}
    ${monthlyRecapSection("🗓️ Planes pendientes",pending.map(planRow),"No hay planes pendientes en este mes.")}
    ${cancelled.length?monthlyRecapSection("🚫 Planes cancelados",cancelled.map(planRow),""):""}
    ${monthlyRecapSection("💕 Fechas especiales",dates.map(d=>monthlyRecapItem(d.title,d.date,"dates",d.id,{icon:"💕",meta:d.category})),"No hay fechas especiales este mes.")}
    ${monthlyRecapSection("🧭 Nuestras aventuras",adventures.map(({a,date})=>monthlyRecapItem(adventureTitle(a),date,"aventuras",a.id,{icon:a.kind==="coupon"?"🎟️":a.kind==="surprise"?"🎁":"🧭",status:adventureStatus[a.status]||a.status,description:a.kind==="surprise"?"Los detalles de la sorpresa se conservan en Nuestras aventuras.":adventureDetails(a)})),"No se registraron aventuras este mes.")}
    ${monthlyRecapSection("✨ Sueños, retos y cartas abiertas",milestones.map(e=>monthlyRecapItem(e.title,e.date,storyTypes[e.kind][2],e.id,{icon:storyTypes[e.kind][0],meta:storyTypes[e.kind][1],description:e.description})),"Todavía no hay hitos registrados en este mes.")}
    <section class="advCard monthlyRecapSection"><h3>🧾 Presupuesto del mes</h3><p>Ingresos: <strong>${esc(money(income))}</strong> · Gastos: <strong>${esc(money(spending))}</strong></p><p>Saldo: <strong>${esc(money(income-spending))}</strong> · ${expenses.length} movimientos</p><div class="monthlyRecapList">${expenses.map(e=>`<div class="advItem"><div><strong>${esc(e.title)}</strong><div class="advMeta">${esc(dateES(e.spent_on))} · ${esc(e.category||"Otros")}</div></div><strong>${e.entry_type==="income"?"+":"−"}${esc(money(e.amount))}</strong></div>`).join("")||'<p class="advEmpty">No hay movimientos este mes.</p>'}</div><button class="btn" type="button" onclick="closeAdvModal();budgetSelectedMonth='${month}';showAdvancedTab('budget')">Ver presupuesto</button></section>
    </div>`;
}

async function openMonthlyRecap(month = countdownToday().slice(0, 7), returnYear = "") {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return;
  const account = user?.id;
  const space = couple?.id;
  if (!space) return;
  openAdvModal(
    albumMonthLabel(month),
    `${/^\d{4}$/.test(returnYear) ? `<button class="btn" type="button" onclick="openYearTogether('${returnYear}')">‹ Volver al año</button>` : ""}
    <div class="monthlyRecapNav"><button class="btn" type="button" onclick="openMonthlyRecap('${analysisMonthOffset(month,-1)}','${/^\d{4}$/.test(returnYear) ? returnYear : ""}')" aria-label="Mes anterior">‹</button><strong>${esc(albumMonthLabel(month))}</strong><button class="btn" type="button" onclick="openMonthlyRecap('${analysisMonthOffset(month,1)}','${/^\d{4}$/.test(returnYear) ? returnYear : ""}')" aria-label="Mes siguiente">›</button></div>
    ${monthlyRecapCard(false,month)}
    ${monthlyRecapDetails(month)}
    <section class="advCard"><h3>Avance de las metas este mes</h3><div id="monthlyGoalProgress" aria-live="polite">Cargando…</div></section>`,
  );
  hydrateMemoryImages();
  const container = $("monthlyGoalProgress");
  let data,error;
  try {({data,error}=await sb.rpc("monthly_goal_progress",{p_couple:space,p_start:month+"-01"}));}
  catch(e){error=e;}
  if (!container.isConnected || account !== user?.id || space !== couple?.id)
    return;
  if (error || !Array.isArray(data)) {
    container.textContent = "No se pudo cargar el avance de las metas.";
    return;
  }
  const changes = new Map(data.map((row) => [row.goal_id, Number(row.change)]));
  container.innerHTML =
    advCache.goals
      .map((goal) => {
        const change = changes.get(goal.id) || 0;
        return `<div class="advItem"><div><strong>${esc(goal.title)}</strong>
      <div class="advMeta">Cambio neto del mes: ${change > 0 ? "+" : ""}${money(change)}</div>
      ${goalProjection(goal)}</div></div>`;
      })
      .join("") || "<p>Todavía no hay metas.</p>";
}

function outingMemories(id, date) {
  return advCache.memories.filter(
    (memory) =>
      memory.source_plan_id === id && memory.source_occurrence_date === date,
  );
}

function openOutingAlbum(id, date) {
  const plan = plans.find((item) => item.id === id);
  if (!plan) return;
  const memories = outingMemories(id, date);
  openAdvModal(
    plan.title + " · " + dateES(date),
    `<div class="advActions">
    <button class="btn primary" type="button" data-plan="${esc(id)}" data-date="${esc(date)}"
      onclick="addOutingMemory(this)">Añadir foto o nota</button>
    <button class="btn" type="button" data-plan="${esc(id)}" data-date="${esc(date)}"
      onclick="downloadOutingAlbum(this)">Descargar PDF</button></div>
    <div class="advList">${memories
      .map(
        (memory) => `<article class="advCard"><h3>${esc(memory.title)}</h3>
      ${memory.photo_url ? `<img class="advPhoto" data-memory-path="${esc(memory.photo_url)}" alt="${esc(memory.title)}">` : ""}
      <p>${esc(memory.description || "")}</p><button class="btn" type="button" data-id="${esc(memory.id)}" onclick="closeAdvModal();navigateToItem('memories',this.dataset.id)">Ver recuerdo</button>
    </article>`,
      )
      .join("")}</div>`,
  );
  hydrateMemoryImages();
}

function addOutingMemory(button) {
  const plan = plans.find((item) => item.id === button.dataset.plan);
  if (!plan) return;
  currentPlan = plan;
  openMemoryFromPlan(button.dataset.date, true);
}

async function downloadOutingAlbum(button) {
  const { plan, date } = button.dataset;
  const memories = outingMemories(plan, date);
  if (!memories.length) return;
  const account = user?.id;
  const space = couple?.id;
  const active = () =>
    button.isConnected && user?.id === account && couple?.id === space;
  await runCalendarTool(button, async () => {
    const { blob, missing } = await buildMemoryAlbum(
      [[date.slice(0, 7), memories]],
      (status) => {
        button.textContent = status;
      },
      active,
      plans.find((item) => item.id === plan)?.title,
    );
    if (!active()) return;
    const anchor = document.createElement("a");
    const url = URL.createObjectURL(blob);
    anchor.href = url;
    anchor.download = "album-salida-" + date + ".pdf";
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    button.textContent = missing
      ? "PDF descargado con fotos pendientes"
      : "Descargar PDF";
  });
}
