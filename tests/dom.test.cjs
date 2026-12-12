const { JSDOM } = require("jsdom");
const fs = require("fs"),
  assert = require("node:assert/strict");
const root = require("path").join(__dirname, "../public/");
const html = fs
  .readFileSync(root + "index.html", "utf8")
  .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "");
const dom = new JSDOM(html, {
  url: "https://test.example/",
  runScripts: "outside-only",
  pretendToBeVisual: true,
});
const w = dom.window;
const errors = [];
w.addEventListener("error", (e) => {
  errors.push(e.error);
  console.error("DOMERROR", e.error);
});
w.AbortSignal = global.AbortSignal;
w.matchMedia = () => ({
  matches: false,
  addEventListener() {},
  removeEventListener() {},
});
w.HTMLElement.prototype.scrollIntoView = function () {};
w.HTMLElement.prototype.scrollTo = function () {};
w.fetch = async () => ({
  ok: true,
  json: async () => ({
    supabaseUrl: "https://test.example.supabase.co",
    supabaseKey: "test-key",
    environment: "preview",
  }),
});
w.eval(
  fs.readFileSync(
    require("path").join(__dirname, "fixtures/supabase-browser.js"),
    "utf8",
  ),
);
new (require("vm").Script)(
  fs.readFileSync(root + "app.js", "utf8"),
).runInContext(dom.getInternalVMContext());
new (require("vm").Script)(
  fs.readFileSync(root + "places-map.js", "utf8"),
).runInContext(dom.getInternalVMContext());
const wait = () => new Promise((r) => setTimeout(r, 400));
(async () => {
  await wait();
  await wait();
  assert.ok(
    w.document.body.classList.contains("app-ready"),
    "app should finish setup",
  );
  const weddingNav=w.document.querySelector('.advTab[onclick="showAdvancedTab(\'matrimonio\')"]');
  assert.ok(weddingNav.hidden);
  w.showAdvancedTab('matrimonio');assert.ok(w.document.querySelector('.futureModule'));
  w.openAllModules();assert.equal(w.document.querySelector('#advModalBody [data-module="matrimonio"]'),null);w.closeAdvModal();
  for (const tab of [
    "home",
    "calendar",
    "story",
    "memories",
    "libro",
    "letters",
    "capsulas",
    "musica",
    "dreams",
    "challenges",
    "ideas",
    "dates",
    "goals",
    "budget",
    "notifications",
    "question",
    "vinculo",
    "aventuras",
    "juegos",
    "fe",
    "futuro",
    "matrimonio",
    "places",
    "analysis",
    "achievements",
    "private",
    "settings",
  ]) {
    w.showAdvancedTab(tab);
    await wait();
    if(tab==="calendar")assert.ok(w.document.querySelector(".calendarCard .calendarModuleHero h2"));
    else if(tab==="home")assert.ok(w.document.querySelector(".homeWelcome [data-home-photo]"));
    else {
      const content=w.document.getElementById("advancedContent");
      assert.equal(content.querySelectorAll(".bondHero").length,1,tab);
      assert.ok(content.querySelector(".bondHero .bondHeroHeart"),tab);
      assert.ok(content.querySelector(".bondHero h2")?.textContent.trim(),tab);
    }
    if (tab !== "calendar")
      assert.ok(
        w.document.getElementById("advancedContent").textContent.trim(),
        tab,
      );
  }
  w.showAdvancedTab("memories");
  await wait();
  w.showAdvancedTab('libro');assert.ok(w.document.querySelector('.lifeBookCover'));
  w.lifeBookTurn(1);assert.ok(w.document.querySelector('.lifeBookEntry'));
  w.openLifeBookSettings();w.document.getElementById('adv_book_title').value='Nuestra historia de amor';w.saveLifeBookSettings();assert.match(w.document.querySelector('.lifeBookCover').textContent,/Nuestra historia de amor/);
  w.showAdvancedTab('memories');
  assert.ok(w.document.querySelector('#smartMemoriesToday'));
  w.smartMemorySetView('gallery');assert.ok(w.document.querySelector('.smartGalleryTile'));
  w.openSmartSlideshow();assert.ok(w.document.querySelector('.smartSlideshow img'));w.closeAdvModal();
  w.smartMemoryFilter('photo','yes');assert.ok(w.filteredMemories().every(m=>m.photo_url));w.clearMemoryFilters();
  w.smartMemorySetView('list');assert.ok(w.document.querySelector('.advList .advItem'));
  w.showAdvancedTab("capsulas");
  w.openCapsuleForm();
  w.document.getElementById("adv_capsule_title").value="Para nuestro aniversario";
  w.document.getElementById("adv_capsule_message").value="Mensaje secreto <no HTML>";
  const seal=w.saveCapsule();await new Promise(r=>setTimeout(r,40));w.appDialogClose(true);await seal;
  const cap=w.__db.couple_capsules[0];
  assert.equal(w.document.querySelectorAll('.capsuleCard').length,1);
  assert.ok(w.document.querySelector('.capsuleCard button[onclick="openCapsule(this.dataset.id)"]').disabled);
  assert.doesNotMatch(w.document.querySelector('.capsuleModule').textContent,/Mensaje secreto/);
  cap.opens_on='2020-01-01';await w.advLoadAll(['capsules']);w.showAdvancedTab('capsulas');
  await w.openCapsule(cap.id);assert.equal(w.document.getElementById('capsuleMessage').textContent,'Mensaje secreto <no HTML>');
  w.closeAdvModal();await new Promise(r=>setTimeout(r,240));
  w.navigateToItem('letters',cap.id);assert.ok(w.document.querySelector('.capsuleModule'));
  w.__db.couple_music=[{id:'playlist-one',couple_id:'pair',created_by:'user-one',kind:'playlist',title:'Ella y yo',spotify_id:'1234567890123456789012',created_at:'2026-11-28T12:00:00Z'}];
  await w.advLoadAll(['music']);w.showAdvancedTab('musica');
  assert.match(w.document.querySelector('.spotifyEmbed').src,/open\.spotify\.com\/embed\/playlist/);
  w.openMusicForm('dedication');w.document.getElementById('adv_music_title').value='Canción de prueba';w.document.getElementById('adv_music_url').value='https://open.spotify.com/track/1234567890123456789012';w.document.getElementById('adv_music_note').value='Te quiero';await w.saveMusic('dedication','');
  const song=w.__db.couple_music.find(x=>x.kind==='dedication');assert.ok(song);assert.match(w.document.querySelector('.musicList').textContent,/Te quiero/);
  w.navigateToItem('letters',song.id);assert.ok(w.document.querySelector('.soundtrackModule'));
  new (require('vm').Script)(`window.__spotifyPauseCalls=0;spotifyCurrent={owner:spotifyOwner(),access:'fake-access',expires:Date.now()+3600000};spotifyDevice='test-device';spotifyPlayer={pause:async()=>{window.__spotifyPauseCalls++},disconnect(){}};spotifyPlayerState={paused:false,track_window:{current_track:{id:'1234567890123456789012',name:'Prueba musical',artists:[]}}};spotifyPaintMini();`).runInContext(dom.getInternalVMContext());
  const mini=w.document.getElementById('spotifyMiniPlayer');assert.equal(mini.hidden,false);assert.ok(mini.querySelector('.spotifyMiniClose'));
  w.showAdvancedTab('calendar');assert.equal(mini.hidden,false);assert.equal(w.__spotifyPauseCalls,0);
  w.showAdvancedTab('memories');assert.equal(mini.hidden,false);assert.equal(w.__spotifyPauseCalls,0);
  await w.spotifyClosePlayer();assert.equal(mini.hidden,true);assert.equal(w.__spotifyPauseCalls,1);assert.ok(w.spotifySession());
  w.showAdvancedTab('musica');assert.match(w.document.getElementById('spotifyActivate').textContent,/Abrir reproductor/);
  await w.spotifyPlayerButton();assert.equal(mini.hidden,false);assert.equal(w.__spotifyPauseCalls,1);w.spotifyLocalReset();
  w.showAdvancedTab("vinculo");
  assert.equal(w.document.getElementById("knowingSection"),null);
  w.showAdvancedTab("aventuras");
  assert.equal(w.document.querySelector(".gameModule"),null);
  w.showAdvancedTab("juegos");
  assert.equal(w.document.querySelectorAll(".gameMenu button").length,19);
  for(const [kind,selector,count] of [["simon",".simonPad",4],["sudoku",".sudokuCell",81],["tile2048",".tile2048",16],["darts",".dartBoard",1]]){w.gamePickMode(kind);w.startExtraSolo(kind);assert.equal(w.document.querySelectorAll(selector).length,count,kind);assert.ok(w.document.querySelector('.moduleHeroActions button[onclick="restartCurrentGame()"]'));}
  for(let i=0;i<10;i++)w.throwDart();
  await wait();
  assert.ok(w.__db.couple_game_results.some(r=>r.kind==='darts'));
  for(const kind of ["ludo","naval","colors","checkers","snakes","hangman"]){w.gamePickMode(kind);assert.match(w.document.querySelector(".gameModule").textContent,/Invitar a jugar/);assert.ok(w.document.querySelector('.moduleHeroActions button[onclick="restartCurrentGame()"]'));}
  w.gamePickMode("trivia");w.startGameQuiz("trivia");
  assert.equal(w.document.querySelectorAll(".gameQuizOptions button").length,4);
  w.gameAnswer(0);assert.ok(w.document.querySelector(".gameQuizOptions .gameCorrect"));
  const cancelRestart=w.restartCurrentGame();
  await new Promise(r=>setTimeout(r,40));
  w.appDialogClose(false);await cancelRestart;
  assert.ok(w.document.querySelector(".gameQuizOptions .gameCorrect"));
  const confirmRestart=w.restartCurrentGame();
  await new Promise(r=>setTimeout(r,40));
  w.appDialogClose(true);await confirmRestart;
  assert.equal(w.document.querySelector(".gameQuizOptions .gameCorrect"),null);
  w.gamePickMode("puzzle");w.startGamePuzzle(3);
  assert.equal(w.document.querySelectorAll(".gamePuzzleTile").length,9);
  w.gamePuzzleTile(0);w.gamePuzzleTile(1);
  w.gamePickMode("guess");w.startGameQuiz("guess");
  assert.equal(w.document.querySelectorAll(".gameQuizPhoto").length,1);
  w.gamePickMode("roulette");w.spinGameDare();
  assert.match(w.document.querySelector(".gameModule").textContent,/Lo hicimos/);
  w.__db.couple_game_matches=[{id:"match-test",couple_id:"pair",kind:"tic",created_by:"user-one",opponent_id:"user-two",turn_user_id:"user-one",board:Array(9).fill(0),status:"active",move_count:0,created_at:"2026-11-27T12:00:00Z"}];
  await w.advLoadAll(["gameMatches"]);
  w.navigateToItem("aventuras","match-test");
  assert.equal(w.document.querySelector(".advTab.active").getAttribute("onclick"),"showAdvancedTab('juegos')");
  assert.equal(w.document.querySelectorAll(".gameTic .gameCell").length,9);
  w.navigateToItem("juegos","match-test");
  assert.equal(w.document.querySelectorAll(".gameTic .gameCell").length,9);
  w.openGameHelp("connect");
  assert.match(w.document.getElementById("advModalBody").textContent,/La ficha cae hasta abajo/);
  w.closeAdvModal();
  const removeGame=w.archiveGameRecord("match-test");
  await new Promise(r=>setTimeout(r,50));
  w.appDialogClose(true);
  await removeGame;
  assert.ok(w.__db.couple_game_matches[0].archived_at);
  assert.equal(w.document.querySelector(".gameTic"),null);
  const extraBoards={ludo:[Array(8).fill(-1),{die:0,legal:[]}],naval:[Array(50).fill(0),{}],colors:[[],{top:13,counts:[7,7]}],checkers:[Array(64).fill(0),{legal:[64]}],snakes:[[0,0],{die:1}],hangman:[[],{mask:"____",misses:0,scores:[0,0]}]};
  for(const [kind,[board,game_state]] of Object.entries(extraBoards))w.__db.couple_game_matches.push({id:"extra-"+kind,couple_id:"pair",kind,created_by:"user-one",opponent_id:"user-two",turn_user_id:"user-one",board,game_state,status:"active",move_count:0,created_at:"2026-11-28T12:00:00Z"});
  w.__db.couple_game_private=[{id:"hand-one",match_id:"extra-colors",couple_id:"pair",user_id:"user-one",payload:[13,14,15,16,17,18,19],created_at:"2026-11-28T12:00:00Z"}];
  await w.advLoadAll(["gameMatches","gamePrivate"]);
  for(const [kind,selector,count] of [["ludo",".ludoTile",40],["naval",".navalCell",50],["colors",".colorHand button",7],["checkers",".checkerCell",64],["snakes",".snakeTile",100],["hangman",".hangmanLetters button",26]]){w.gamePickMode(kind);assert.equal(w.document.querySelectorAll(selector).length,count,kind);}
  w.showAdvancedTab("aventuras");
  assert.equal(w.document.querySelector('.adventureModule .adventureFilters'),null);
  assert.ok(w.document.querySelector('.adventureModule .adventureRoulette'));
  assert.ok(w.document.querySelector('.adventureModule .adventureCreate'));
  assert.ok(w.document.querySelector('.adventureModule .adventureStamps'));
  assert.ok(w.document.querySelector('.adventureModule .adventureList'));
  w.showAdvancedTab('ideas');
  assert.ok(w.document.querySelector('.adventureModule .adventureStamps'));
  assert.ok(w.document.querySelector('.adventureModule .adventureList'));
  w.showTodayDailyQuestion();
  assert.equal(w.document.querySelectorAll("#knowingSection .knowingQuestion").length,1);
  const knowingKey=w.knowingToday().key;
  w.openKnowingQuestion(knowingKey);
  w.document.getElementById("knowingAnswer").value="Nuestro momento de prueba";
  await w.saveKnowing(knowingKey);
  assert.equal(w.__db.couple_knowing_answers[0].answer,"Nuestro momento de prueba");
  assert.match(w.document.getElementById("knowingSection").textContent,/Nuestro momento de prueba/);
  assert.equal(w.knowingToday().key,knowingKey);
  w.setKnowingCategory("history");
  assert.equal(w.document.querySelectorAll("#knowingSection .knowingQuestion").length,1);
  assert.equal(w.document.querySelectorAll("#knowingSection .knowingQuestion button").length,0);
  w.setKnowingCategory("quiz");
  w.openKnowingQuiz();
  for(let i=0;i<8;i++)w.document.querySelector(`input[name="knowingScene${i}"][value="2"]`).checked=true;
  await w.saveKnowing("love-v1");
  assert.equal(w.__db.couple_knowing_answers[1].answer,"22222222");
  assert.match(w.document.getElementById("knowingSection").textContent,/8\/8/);
  w.showTodayDailyQuestion();
  const currentQuestion=w.todayQuestion();
  assert.ok(currentQuestion.text);
  const previousDay=new Date(Date.parse(currentQuestion.date+"T00:00:00Z")-86400000).toISOString().slice(0,10);
  w.__db.daily_answers=[{id:"daily-partner",couple_id:"pair",user_id:"user-two",question_date:previousDay,question_text:currentQuestion.text,answer:"Respuesta anterior de prueba"}];
  await w.advLoadAll(["dailyAnswers"]);
  assert.match(w.document.getElementById("advancedContent").textContent,/Respuesta anterior de prueba/);
  w.document.getElementById("dailyAnswerInput").value="Respuesta de hoy de prueba";
  await w.saveDailyAnswer();
  assert.equal(w.__db.daily_answers.length,2);
  assert.equal(w.__db.daily_answers[1].question_text,currentQuestion.text);
  assert.equal(w.document.getElementById("dailyAnswerInput"),null);
  assert.match(w.document.getElementById("advancedContent").textContent,/1\/365 preguntas respondidas por ambos/);
  w.showAdvancedTab("memories");
  await wait();
  assert.equal(
    w.document.querySelector("[data-memory-path]").getAttribute("src"),
    "/icon-192.png",
  );
  w.document.getElementById("memorySearch").value = "no match";
  w.applyMemoryFilters();
  assert.equal(w.document.querySelectorAll(".advList [data-memory-path]").length, 0);
  w.clearMemoryFilters();
  w.scheduleIdea("idea-one");
  assert.equal(w.document.getElementById("title").value, "Café en el parque");
  assert.equal(w.document.getElementById("planPlaceId").value, "place-one");
  const category = w.document.getElementById("cat");
  assert.equal(category.options.length, 22);
  category.value = "iglesia";
  await w.savePlan();
  const newPlan = w.__db.plans.find((p) => p.title === "Café en el parque");
  assert.equal(newPlan.category, "iglesia");
  assert.equal(w.categoryIcon("iglesia"), "⛪");
  w.openEditModal(newPlan);
  assert.equal(category.value, "iglesia");
  category.value = "comida";
  await w.savePlan();
  assert.equal(w.__db.plans.find((p) => p.id === newPlan.id).category, "comida");
  w.closeModal();
  w.showAdvancedTab("futuro");
  w.openFutureProject("marriage");
  const suggested=w.document.getElementById("futureSuggested");
  assert.ok(suggested.checked);
  assert.equal(suggested.labels[0].className,"futureSuggestedLabel");
  assert.equal(suggested.getAttribute("aria-describedby"),"futureSuggestions");
  suggested.labels[0].click();
  assert.equal(suggested.checked,false);
  suggested.labels[0].click();
  assert.equal(suggested.checked,true);
  assert.equal(w.document.getElementById("adv_future_title").value,"Nuestro matrimonio");
  w.document.getElementById("adv_future_date").value="2028-04-21";
  w.document.getElementById("adv_future_goal").value="goal-one";
  await w.saveFutureProject("");
  assert.equal(weddingNav.hidden,false);
  assert.equal(w.__db.couple_future_projects[0].goal_id,"goal-one");
  assert.equal(w.__db.couple_future_steps.length,5);
  await w.toggleFutureStep("future-step-0");
  assert.equal(w.__db.couple_future_steps[0].done,true);
  assert.match(w.document.querySelector('[data-advanced-id="future-one"]').textContent,/20%/);
  w.showAdvancedTab('matrimonio');w.openWeddingSettings();
  w.document.getElementById('adv_wedding_project').value='future-one';w.document.getElementById('adv_wedding_goal').value='goal-one';w.document.getElementById('adv_wedding_budget').value='7000000';await w.saveWeddingSettings();
  assert.equal(w.__db.couple_wedding[0].project_id,'future-one');assert.equal(w.weddingDate(),'2028-04-21');
  w.openWeddingItem('guest');w.document.getElementById('adv_wedding_title').value='Invitado de prueba';w.document.getElementById('adv_wedding_party').value='2';w.document.getElementById('adv_wedding_status').value='confirmed';await w.saveWeddingItem('guest','');
  assert.equal(w.weddingTotals().confirmed,2);assert.match(w.document.querySelector('.weddingList').textContent,/Invitado de prueba/);
  w.weddingSetFilter('task');await w.weddingAddSuggestions('task');assert.equal(w.weddingTotals().tasks,6);const weddingTask=w.__db.couple_wedding_items.find(x=>x.kind==='task');await w.weddingToggle(weddingTask.id);assert.equal(w.weddingTotals().done,1);
  w.weddingSetFilter('budget');w.weddingOpenExpense();assert.equal(w.document.getElementById('adv_category').value,'matrimonio');w.closeAdvModal();
  w.navigateToItem('futuro',weddingTask.id);assert.ok(w.document.querySelector('.weddingModule'));
  w.showAdvancedTab('futuro');
  w.scheduleFutureStep("future-step-1");
  assert.equal(w.document.getElementById("date").value,"2028-04-21");
  await w.savePlan();
  assert.ok(w.__db.couple_future_steps[1].plan_id);
  w.closeModal();
  const filter = w.document.getElementById("planCategoryFilter");
  const calendarCard = w.document.querySelector(".calendarCard");
  assert.equal(calendarCard.querySelectorAll("#grid > .day").length, 42);
  assert.deepEqual(Array.from(calendarCard.querySelector(".calendarToolbar").children).map(el => el.classList.contains("calendarAddPlan") ? "add" : el.classList.contains("calendarFilter") ? "filter" : el.classList.contains("calendarMonthHeading") ? "month" : "navigation"), ["add", "filter", "month", "navigation"]);
  assert.equal(calendarCard.querySelector(".calendarFilterLabel").htmlFor, "planCategoryFilter");
  const monthPicker = w.document.getElementById("calendarMonthPicker");
  assert.equal(monthPicker.type, "month");
  let openedNativePicker = false;
  monthPicker.showPicker = () => { openedNativePicker = true; };
  w.openCalendarMonthPicker({ preventDefault() {} });
  assert.ok(openedNativePicker);
  monthPicker.value = "2027-07";
  w.selectCalendarMonth();
  assert.equal(w.document.getElementById("month").textContent, "Julio 2027");
  assert.match(w.document.getElementById("grid").textContent, /Virgen de Chiquinquirá/);
  assert.ok(w.document.querySelectorAll(".calendarRestNumber").length >= 6);
  assert.ok(w.document.querySelector('[data-date="2027-07-12"] .calendarRestNumber'));
  assert.ok(w.document.querySelector('[data-date="2027-07-11"] .calendarRestNumber'));
  assert.equal(w.document.querySelector('[data-date="2027-07-12"] .calendarHolidayLabel').tagName, "BUTTON");
  w.handleDayClick("2027-07-12");
  assert.ok(w.document.getElementById("advModal").classList.contains("show"));
  assert.match(w.document.getElementById("advModalBody").textContent, /patrona de Colombia/);
  assert.match(w.document.getElementById("advModalBody").textContent, /Agregar plan para este día/);
  w.closeAdvModal();
  w.handleDayClick("2027-07-11");
  assert.equal(w.document.getElementById("date").value, "2027-07-11");
  await new Promise(r => setTimeout(r, 100));
  assert.equal(w.document.activeElement.id, "modalTitle", "opening a plan must not focus an input");
  w.document.getElementById("title").focus();
  assert.equal(w.document.activeElement.id, "title");
  w.closeModal();
  assert.equal(monthPicker.value, "2027-07");
  w.today();
  assert.match(monthPicker.value, /^\d{4}-\d{2}$/);
  monthPicker.type = "text";
  w.syncCalendarMonthPicker();
  assert.equal(monthPicker.type, "date");
  monthPicker.value = "2028-04-18";
  w.selectCalendarMonth();
  assert.equal(w.document.getElementById("month").textContent, "Abril 2028");
  assert.equal(monthPicker.value, "2028-04-01");
  monthPicker.type = "month";
  monthPicker.min = "1984-01";
  monthPicker.max = "2199-12";
  w.today();
  filter.value = "comida";
  w.render();
  assert.match(w.document.getElementById("grid").textContent, /🍽️ Café en el parque/);
  filter.value = "iglesia";
  w.render();
  assert.doesNotMatch(w.document.getElementById("grid").textContent, /Café en el parque/);
  filter.value = "";
  w.render();
  w.showAdvancedTab("goals");
  w.openPlansModal("2027-07-11");
  assert.equal(w.document.getElementById("plansModal").style.display, "grid");
  w.closePlansModal();
  assert.ok(w.document.getElementById("plansModal").classList.contains("is-closing"));
  w.openPlansModal("2027-07-12");
  await new Promise(r => setTimeout(r, 230));
  assert.equal(w.document.getElementById("plansModal").style.display, "grid");
  w.closePlansModal();
  const prompt = w.appDialogOpen({ mode: "prompt", message: "Prueba" });
  await new Promise(r => setTimeout(r, 50));
  assert.equal(w.document.activeElement.id, "appDialogTitle");
  w.appDialogClose(null);
  await prompt;
  w.openGoalMovement("goal-one", "add");
  w.document.getElementById("goalMovementAmount").value = "50";
  await w.saveGoalMovement("goal-one", "add");
  assert.equal(w.__db.goals[0].current_amount, 150);
  w.showAdvancedTab("memories");
  w.openAdvancedEdit("memories", "memory-one");
  assert.equal(w.document.getElementById("adv_title").value, "Viaje de prueba");
  w.document.getElementById("adv_title").value = "Recuerdo editado";
  const originalPhotoInput=w.document.getElementById('adv_photo');
  let mapClick,markerDrag,markerPoint,removedMap=false;
  const fakeMap={setView(){return this;},getZoom(){return 15;},on(event,fn){if(event==='click')mapClick=fn;return this;},invalidateSize(){},remove(){removedMap=true;},removeLayer(){}};
  w.L={map:()=>fakeMap,tileLayer:()=>({addTo(){}}),marker:(point)=>{markerPoint=point;return {addTo(){return this;},on(event,fn){markerDrag=fn;return this;},setLatLng(point){markerPoint=point;},getLatLng(){return {lat:4.441234,lng:-75.231234};}};}};
  w.toggleMemoryPlace();
  assert.ok(w.document.getElementById('memoryPlaceMap'));assert.equal(typeof mapClick,'function');
  mapClick({latlng:{lat:4.4389,lng:-75.2322}});
  assert.equal(w.document.getElementById('adv_memory_place_latitude').value,'4.4389');
  assert.equal(w.document.getElementById('adv_memory_place_longitude').value,'-75.2322');
  markerDrag();assert.equal(w.document.getElementById('adv_memory_place_latitude').value,'4.441234');
  assert.equal(w.document.getElementById('adv_memory_place_longitude').value,'-75.231234');
  assert.equal(w.document.getElementById('memoryPlaceSave').getAttribute('onclick'),'saveMemoryPlace()');
  w.document.getElementById('adv_memory_place_title').value='Lugar creado desde recuerdos';
  w.document.getElementById('adv_memory_place_address').value='Ibagué';
  await w.saveMemoryPlace();
  const inlinePlace=w.__db.places.find(p=>p.name==='Lugar creado desde recuerdos');
  assert.equal(inlinePlace.latitude,4.441234);assert.equal(inlinePlace.longitude,-75.231234);assert.equal(removedMap,true);delete w.L;
  assert.ok(inlinePlace);assert.equal(w.document.getElementById('adv_place_id').value,inlinePlace.id);
  assert.equal(w.document.getElementById('adv_title').value,'Recuerdo editado');
  assert.equal(w.document.getElementById('adv_photo'),originalPhotoInput);
  await w.saveAdvancedEdit();
  assert.ok(w.__db.memories.some((m) => m.title === "Recuerdo editado"));
  assert.equal(w.__db.memories.find(m=>m.id==='memory-one').place_id,inlinePlace.id);
  await w.openPhotoFrame("memory",w.__db.memories.find(m=>m.id==="memory-one"));
  w.changePhotoFrame("x",20);
  w.changePhotoFrame("zoom",1.5);
  const frameImage=w.document.getElementById("photoFrameImage");
  assert.equal(frameImage.style.objectPosition,"20% 50%");
  frameImage.dispatchEvent(new w.Event("load"));
  await w.savePhotoFrame();
  const framed=w.__db.memories.find(m=>m.id==="memory-one");
  assert.equal(framed.photo_url,"pair/photo.png");
  assert.equal(framed.photo_x,20);
  assert.equal(framed.photo_zoom,1.5);
  w.showAdvancedTab("dreams");
  w.openDreamForm();
  w.document.getElementById("adv_title").value="Viaje soñado";
  w.document.getElementById("adv_dream_goal").value="goal-one";
  await w.saveDream();
  assert.equal(w.__db.dreams.find(d=>d.title==="Viaje soñado").goal_id,"goal-one");
  w.showAdvancedTab("goals");
  assert.equal(w.document.querySelector(".advTab.active").getAttribute("onclick"),"showAdvancedTab('dreams')");
  w.navigateToItem("ideas","idea-one");
  assert.equal(w.document.querySelector(".advTab.active").getAttribute("onclick"),"showAdvancedTab('aventuras')");
  assert.ok(w.document.querySelector('[data-advanced-id="idea-one"]'));
  w.showAdvancedTab("aventuras");
  w.openAdventureForm("experience");
  assert.equal(w.document.getElementById("adv_photo").type,"file");
  assert.ok(w.document.querySelector('#adv_place_id option[value="place-one"]'));
  w.document.getElementById("adv_title").value="Experiencia con lugar";
  w.document.getElementById("adv_place_id").value="place-one";
  Object.defineProperty(w.document.getElementById("adv_photo"),"files",{value:[new w.File(["fixture"],"aventura.png",{type:"image/png"})]});
  await w.saveMemory();
  assert.equal(w.__db.couple_adventures[0].memory_id,"memory-adventure");
  assert.equal(w.__db.memories.find(m=>m.id==="memory-adventure").place_id,"place-one");
  assert.match(w.__db.memories.find(m=>m.id==="memory-adventure").photo_url,/aventura\.png$/);
  w.showAdvancedTab("memories");
  assert.ok(w.document.querySelector('[data-adventure="adventure-memory"]'));
  w.showAdvancedTab("aventuras");
  assert.match(w.document.querySelector('[data-advanced-id="adventure-memory"]').textContent,/Ver recuerdo/);
  assert.ok(w.document.querySelector('[data-advanced-id="adventure-memory"] img[data-memory-path]'));
  w.__db.couple_adventures.push(
    {id:'adventure-surprise-visible',couple_id:'pair',kind:'surprise',created_by:'user-two',title:'Sorpresa de prueba',category:'especial',status:'pending',adventure_secrets:{details:'Detalle secreto de prueba'},created_at:'2026-11-29T12:00:00Z'},
    {id:'adventure-coupon-visible',couple_id:'pair',kind:'coupon',created_by:'user-one',title:'Cupón de prueba',category:'especial',status:'pending',created_at:'2026-11-29T12:00:00Z'}
  );
  await w.advLoadAll(['adventures']);
  w.showAdvancedTab('ideas');
  for(const id of ['adventure-memory','adventure-surprise-visible','adventure-coupon-visible'])assert.ok(w.document.querySelector(`.adventureList [data-advanced-id="${id}"]`),id);
  assert.doesNotMatch(w.document.querySelector('.adventureModule').textContent,/Detalle secreto de prueba/);
  w.navigateToItem('aventuras','adventure-coupon-visible');
  assert.ok(w.document.querySelector('.adventureRoulette'));
  assert.equal(w.document.querySelectorAll('.adventureModule > .advCard:last-child .adventureList [data-advanced-id]').length,3);
  w.showAdvancedTab("fe");
  w.openFaithLibrary();
  assert.equal(w.document.querySelectorAll(".faithLibraryItem").length,63);
  w.openFaithStudy(22);
  assert.match(w.document.getElementById("advModalBody").textContent,/Oremos juntos/);
  w.closeAdvModal();
  w.openFaithForm("prayer");
  w.document.getElementById("adv_faith_title").value="Petición de prueba";
  w.document.getElementById("adv_faith_body").value="Una nota compartida";
  await w.saveFaithEntry("prayer","");
  assert.ok(w.__db.couple_faith.some(x=>x.kind==="prayer"&&x.title==="Petición de prueba"));
  w.scheduleFaith();
  assert.equal(w.document.getElementById("cat").value,"iglesia");
  assert.equal(w.document.getElementById("title").value,"Orar y leer la Biblia juntos");
  w.closeModal();
  w.showAdvancedTab("story");
  assert.ok(w.document.querySelector(".storyMilestones"));
  assert.ok(w.document.querySelector(".storyChapterList .storyEntry"));
  w.setStoryView("gallery");
  assert.ok(w.document.querySelector(".storyGallery img[data-memory-path]"));
  w.document.getElementById("storySearch").value="no matching record";
  w.applyStoryFilters();
  assert.equal(w.document.querySelectorAll(".storyGallery .storyEntry").length,0);
  w.clearStoryFilters();
  const storyMemory=w.document.querySelector('.storyEntry[data-kind="memory"]');
  w.storyOpen(storyMemory);
  assert.equal(w.document.querySelector(".advTab.active").getAttribute("onclick"),"showAdvancedTab('memories')");
  w.showAdvancedTab("settings");
  w.openPersonalization();
  w.movePersonalModule("vinculo",-1);
  const visibility=w.document.querySelector('.personalModuleControls input[data-module="letters"]');
  visibility.checked=false;w.changePersonalVisibility(visibility);
  const favorite=w.document.querySelectorAll('.personalModuleControls input[data-module="fe"]')[1];
  favorite.checked=true;w.changePersonalShortcut(favorite);
  const homeStats=w.document.querySelector('input[data-section="stats"]');
  homeStats.checked=false;w.changePersonalSection(homeStats);
  w.document.getElementById("adv_personal_density").value="compact";
  w.document.getElementById("adv_personal_text").value="large";
  await w.savePersonalization();
  assert.equal(w.document.querySelector("#advancedNavModules .advTab").getAttribute("onclick"),"showAdvancedTab('vinculo')");
  assert.equal(w.document.querySelector('.advTab[onclick="showAdvancedTab(\'letters\')"]').hidden,true);
  assert.equal(w.document.body.dataset.personalDensity,"compact");
  assert.equal(w.__db.couple_personalization[0].shortcuts[0],"fe");
  w.showAdvancedTab("home");
  assert.ok(w.document.querySelector('.personalShortcuts button[data-module="fe"]'));
  assert.equal(w.document.querySelector(".homeStats").hidden,true);
  w.openAllModules();
  assert.ok(w.document.querySelector('#advModalBody button[data-module="letters"]'));
  w.closeAdvModal();
  w.showAdvancedTab("letters");
  assert.equal(w.document.querySelector('.advTab[onclick="showAdvancedTab(\'letters\')"]').hidden,false);
  w.showAdvancedTab("settings");
  w.openSharedCover();
  w.document.getElementById("adv_cover_title").value="Nuestro lugar <3";
  w.document.getElementById("adv_cover_subtitle").value="Nuestro futuro juntos";
  w.applyHomePhoto=async()=>{};
  await w.saveSharedCover();
  w.showAdvancedTab("home");
  assert.match(w.document.querySelector(".homeWelcome h2").textContent,/Nuestro lugar <3/);
  assert.match(w.document.querySelector(".homeWelcome p").textContent,/Nuestro futuro juntos/);
  w.showAdvancedTab('memories');w.openMemoryForm();
  w.document.getElementById('adv_title').value='Recuerdo con lugar nuevo';
  w.toggleMemoryPlace();w.document.getElementById('adv_memory_place_title').value='Café nuevo';
  await w.saveMemoryPlace();const newPlaceId=w.document.getElementById('adv_place_id').value;
  assert.ok(newPlaceId);await w.saveMemory();
  assert.equal(w.__db.memories.find(m=>m.title==='Recuerdo con lugar nuevo').place_id,newPlaceId);
  w.showAdvancedTab('matrimonio');assert.ok(w.document.querySelector('.weddingModule'));
  w.__db.couple_future_projects[0].category='other';await w.advLoadAll(['futureProjects']);
  assert.equal(weddingNav.hidden,true);assert.ok(w.document.querySelector('.futureModule'));
  assert.equal(w.__db.couple_wedding.length,1);
  w.__db.plans.push(
    {id:'recap-done',couple_id:'pair',title:'Cena del resumen',plan_date:'2026-11-10',completed:true,category:'comida',note:'Una cena muy especial'},
    {id:'recap-pending',couple_id:'pair',title:'Salida pendiente del resumen',plan_date:'2026-11-30',completed:false,category:'viaje'},
    {id:'recap-cancelled',couple_id:'pair',title:'Plan cancelado del resumen',plan_date:'2026-11-19',completed:false,cancelled_occurrences:['2026-11-19'],category:'viaje'}
  );
  await w.loadPlans();await w.openMonthlyRecap('2026-11');
  const recap=w.document.querySelector('.monthlyRecapDetails');
  for(const id of ['recap-done','recap-pending','recap-cancelled','memory-one'])assert.ok(recap.querySelector(`[data-id="${id}"]`),id);
  assert.match(recap.textContent,/Una cena muy especial/);
  assert.ok(recap.querySelector('[data-id="memory-one"] img[data-memory-path]'));
  assert.match(w.document.getElementById('monthlyGoalProgress').textContent,/Cambio neto del mes/);
  await w.openMonthlyRecap('2026-10');assert.equal(w.document.querySelector('.monthlyRecapDetails [data-id="recap-done"]'),null);
  w.closeAdvModal();
  w.showAdvancedTab("chat");
  const chatForm = w.document.querySelector(".chatComposer");
  w.document.getElementById("chatBody").value = "Primer mensaje <de prueba>";
  await w.sendChatMessage(chatForm);
  const firstMessage = w.__db.couple_chat_messages[0];
  assert.match(w.document.getElementById("chatThread").textContent, /Primer mensaje <de prueba>/);
  w.replyInChat(firstMessage.id);
  w.document.getElementById("chatBody").value = "Una respuesta";
  await w.sendChatMessage(chatForm);
  assert.equal(w.__db.couple_chat_messages[1].reply_to, firstMessage.id);
  assert.match(w.document.querySelector("#chatThread blockquote").textContent, /Primer mensaje/);
  w.chatToDraft(firstMessage.id, "memory");
  assert.equal(w.document.getElementById("adv_description").value, firstMessage.body);
  w.closeAdvModal();
  w.chatToDraft(firstMessage.id, "plan");
  assert.equal(w.document.getElementById("noteInput").value, firstMessage.body);
  w.closeModal();
  w.showAdvancedTab("home");
  w.showChatBubble({id:"partner-chat",couple_id:"pair",created_by:"user-two",body:"Hola <desde el chat>"});
  assert.match(w.document.getElementById("chatFloatingBubble").textContent,/Hola <desde el chat>/);
  w.showChatBubble({id:"wrong-chat",couple_id:"other",created_by:"user-two",body:"Otro espacio"});
  assert.doesNotMatch(w.document.getElementById("chatFloatingBubble").textContent,/Otro espacio/);
  w.showAdvancedTab("chat");
  assert.equal(w.document.getElementById("chatFloatingBubble"),null);
  w.setChatAttachment(new w.File(["test"],"foto.png",{type:"image/png"}));
  await w.sendChatMessage(w.document.querySelector(".chatComposer"));
  const attached = w.__db.couple_chat_messages.find(row=>row.attachment_kind==="image");
  assert.match(attached.attachment_path,/^pair\/user-one\//);
  assert.ok(w.document.querySelector(".chatImage[data-chat-media]"));
  const messageMenu = w.document.querySelector(".chatMessageMenu");
  const reactionPicker = w.document.querySelector(".chatReactTrigger").parentElement;
  assert.equal(messageMenu.open, false);
  assert.equal(reactionPicker.open, false);
  messageMenu.querySelector("summary").click();
  assert.equal(messageMenu.open, true);
  reactionPicker.querySelector("summary").click();
  assert.equal(messageMenu.open, false);
  assert.equal(reactionPicker.open, true);
  await w.reactInChat(reactionPicker.querySelector('[data-emoji="❤️"]'));
  assert.equal(w.__db.couple_chat_reactions[0].emoji,"❤️");
  assert.match(w.document.querySelector("#chatThread").textContent, /❤️/);
  assert.ok(w.document.getElementById("connectionStatus").hidden);
  w.document.getElementById("chatSearch").value="Una respuesta";
  w.refreshChatThread();
  assert.equal(w.document.querySelectorAll("#chatThread .chatBubble").length,1);
  w.document.getElementById("chatSearch").value="";
  w.refreshChatThread();
  const draft = w.document.getElementById("chatBody");
  draft.value = "Borrador pendiente";
  draft.setSelectionRange(draft.value.length, draft.value.length);
  const composerPicker = w.document.querySelector(".chatStickerPicker");
  composerPicker.querySelector("summary").click();
  assert.equal(composerPicker.open, true);
  w.insertChatEmoji(composerPicker.querySelector('[data-insert-emoji="❤️"]'));
  assert.equal(composerPicker.open, false);
  assert.equal(draft.value, "Borrador pendiente❤️");
  draft.value = "Borrador pendiente";
  w.replyInChat(firstMessage.id);
  await w.sendChatSticker(w.document.querySelector(".chatStickerGrid button"));
  const stickerMessage = w.__db.couple_chat_messages.find(row=>row.body==="Sticker 💗 Te amo");
  assert.equal(stickerMessage.reply_to,firstMessage.id);
  assert.match(w.document.querySelector(`[data-advanced-id="${stickerMessage.id}"] .chatSticker`).textContent,/Te amo/);
  assert.equal(w.document.getElementById("chatBody").value,"Borrador pendiente");
  assert.equal(w.document.querySelector(".chatReadReceipt"), null);
  firstMessage.read_at = firstMessage.created_at;
  const incoming = { id: "receipt-partner", couple_id: "pair", created_by: "user-two",
    body: "Mensaje para confirmar lectura", created_at: firstMessage.created_at };
  const offscreen = { ...incoming, id: "receipt-offscreen" };
  const visibleMessages = [
    incoming,
    { ...incoming, id: "receipt-sticker", body: "Sticker 💗 Te amo" },
    { ...incoming, id: "receipt-photo", body: "", attachment_kind: "image", attachment_path: "pair/partner/photo.png" },
    { ...incoming, id: "receipt-audio", body: "", attachment_kind: "audio", attachment_path: "pair/partner/audio.webm" },
  ];
  w.__db.couple_chat_messages.push(...visibleMessages, offscreen);
  await w.advLoadAll(["chat"]);
  const receiptThread = w.document.getElementById("chatThread");
  receiptThread.getBoundingClientRect = () => ({ top: 100, bottom: 250 });
  for (const message of visibleMessages) {
    receiptThread.querySelector(`[data-advanced-id="${message.id}"]`).getBoundingClientRect =
      () => ({ top: 120, bottom: 150 });
  }
  receiptThread.querySelector('[data-advanced-id="receipt-offscreen"]').getBoundingClientRect =
    () => ({ top: 260, bottom: 290 });
  await w.markVisibleChatRead();
  assert.ok(visibleMessages.every(message => message.read_at));
  assert.equal(offscreen.read_at, undefined);
  assert.match(w.document.querySelector(".chatReadReceipt").textContent, /Visto/);
  w.openDiaryEntry();
  const diaryForm = w.document.querySelector("#diaryDate").form;
  diaryForm.elements.namedItem("date").value = "2026-12-09";
  diaryForm.elements.namedItem("title").value = "Una tarde juntos";
  diaryForm.elements.namedItem("body").value = "Gracias por acompañarme.";
  diaryForm.elements.namedItem("memory_id").value = "memory-one";
  diaryForm.elements.namedItem("plan_id").value = "recap-done";
  await w.saveDiaryEntry(diaryForm);
  const diaryEntry = w.__db.couple_diary_entries[0];
  assert.equal(diaryEntry.title, "Una tarde juntos");
  assert.equal(diaryEntry.memory_id, "memory-one");
  assert.equal(diaryEntry.plan_id, "recap-done");
  w.showAdvancedTab("diario");
  assert.match(w.document.querySelector(".diaryEntry").textContent, /Gracias por acompañarme/);
  assert.ok(w.document.querySelector('[data-diary-memory="memory-one"]'));
  assert.ok(w.document.querySelector('[data-diary-plan="recap-done"]'));
  const diarySearch = w.document.getElementById("diarySearch");
  diarySearch.value = "ACOMPANARME";
  w.filterDiaryEntries();
  assert.equal(w.document.querySelector(".diaryEntry").hidden, false);
  diarySearch.value = "Sin coincidencia";
  w.filterDiaryEntries();
  assert.equal(w.document.querySelector(".diaryEntry").hidden, true);
  assert.match(w.document.getElementById("diaryEmpty").textContent, /coincidan/);
  diarySearch.value = "una tarde";
  w.document.getElementById("diaryFilter").value = "2026-12-08";
  w.filterDiaryEntries();
  assert.equal(w.document.querySelector(".diaryEntry").hidden, true);
  w.document.getElementById("diaryFilter").value = "2026-12-09";
  w.filterDiaryEntries();
  assert.equal(w.document.querySelector(".diaryEntry").hidden, false);
  w.openDiaryEntry(diaryEntry.id);
  const diaryEdit = w.document.querySelector("#diaryTitle").form;
  diaryEdit.elements.namedItem("title").value = "Una tarde para recordar";
  assert.equal(diaryEdit.elements.namedItem("memory_id").value, "memory-one");
  diaryEdit.elements.namedItem("memory_id").value = "";
  await w.saveDiaryEntry(diaryEdit);
  assert.equal(w.__db.couple_diary_entries[0].title, "Una tarde para recordar");
  assert.equal(w.__db.couple_diary_entries[0].memory_id, null);
  assert.equal(w.__db.couple_diary_entries[0].plan_id, "recap-done");
  const anniversaries = w.document.createElement("div");
  anniversaries.innerHTML = w.renderDiaryAnniversaries([
    { id: "old-entry", title: "La primera salida", entry_date: "2025-12-10" },
    { id: "today-entry", title: "Hoy", entry_date: "2026-12-10" },
    { id: "other-day", title: "Otra fecha", entry_date: "2025-12-11" }
  ], [
    { id: "old-memory", title: "Una tarde <juntos>", memory_date: "2024-12-10" }
  ], "2026-12-10");
  assert.equal(anniversaries.querySelector("details").open, true);
  assert.deepEqual(
    [...anniversaries.querySelectorAll("button")].map(button => [button.dataset.tab, button.dataset.id]),
    [["diario", "old-entry"], ["memories", "old-memory"]]
  );
  assert.match(anniversaries.textContent, /Una tarde <juntos>/);
  assert.ok(w.document.querySelector(`[data-advanced-id="${diaryEntry.id}"]`));
  await w.openMonthlyRecap("2026-11");
  assert.equal(w.document.querySelector('[data-recap-tab="diario"]'), null);
  await w.openMonthlyRecap("2026-12");
  const diaryRecapItem = w.document.querySelector('[data-recap-tab="diario"]');
  assert.equal(diaryRecapItem.dataset.id, diaryEntry.id);
  assert.match(diaryRecapItem.textContent, /Una tarde para recordar/);
  assert.match(diaryRecapItem.textContent, /Gracias por acompañarme/);
  w.openMonthlyRecapItem(diaryRecapItem);
  await new Promise(resolve => w.requestAnimationFrame(resolve));
  assert.ok(w.document.querySelector(".diaryEntry.item-highlight"));
  const partnerEntry = { ...diaryEntry, id: "partner-diary", created_by: "user-two",
    title: "Un día compartido", body: "La reflexión inicial" };
  w.__db.couple_diary_entries.push(partnerEntry);
  await w.advLoadAll(["diary"]);
  const partnerCard = () => w.document.querySelector('[data-advanced-id="partner-diary"]');
  assert.match(partnerCard().textContent, /Añadir mi perspectiva/);
  assert.equal(w.document.querySelector(`[data-advanced-id="${diaryEntry.id}"] [data-entry]`), null);
  w.openDiaryVoice(partnerEntry.id);
  let voiceForm = w.document.querySelector("#diaryVoiceBody").form;
  voiceForm.elements.namedItem("body").value = "Yo recuerdo especialmente la música.";
  await w.saveDiaryVoice(voiceForm);
  assert.equal(w.__db.couple_diary_voices[0].entry_id, partnerEntry.id);
  assert.match(partnerCard().querySelector(".diarySecondVoice").textContent, /especialmente la música/);
  w.openDiaryVoice(partnerEntry.id);
  voiceForm = w.document.querySelector("#diaryVoiceBody").form;
  voiceForm.elements.namedItem("body").value = "También recuerdo las risas.";
  await w.saveDiaryVoice(voiceForm);
  assert.equal(w.__db.couple_diary_voices.length, 1);
  assert.match(partnerCard().querySelector(".diarySecondVoice").textContent, /recuerdo las risas/);
  const perspectiveSearch = w.document.getElementById("diarySearch");
  perspectiveSearch.value = "las risas";
  w.filterDiaryEntries();
  assert.equal(partnerCard().hidden, false);
  perspectiveSearch.value = "";
  w.filterDiaryEntries();
  const favoriteStar = () => partnerCard().querySelector(".diaryFavoriteStar");
  await w.toggleDiaryFavorite(favoriteStar());
  assert.equal(favoriteStar().getAttribute("aria-pressed"), "true");
  assert.equal(w.__db.couple_diary_favorites[0].entry_id, partnerEntry.id);
  w.document.getElementById("diaryFavoritesOnly").checked = true;
  w.filterDiaryEntries();
  assert.equal(partnerCard().hidden, false);
  assert.equal(w.document.querySelector(`[data-advanced-id="${diaryEntry.id}"]`).hidden, true);
  await w.toggleDiaryFavorite(favoriteStar());
  assert.equal(partnerCard().hidden, true);
  assert.equal(w.__db.couple_diary_favorites.length, 0);
  w.navigateToItem("calendar", null, partnerEntry.entry_date);
  const diaryMarker = w.document.querySelector(`[data-diary-date="${partnerEntry.entry_date}"]`);
  assert.ok(diaryMarker);
  w.openCalendarDiary(diaryMarker.dataset.diaryDate);
  assert.equal(w.document.getElementById("diaryFilter").value, partnerEntry.entry_date);
  assert.equal(partnerCard().hidden, false);
  w.showAdvancedTab("calendar");
  w.openModal("2026-12-21");
  w.writeDiaryFromPlanDate();
  assert.equal(w.document.getElementById("diaryDate").value, "2026-12-21");
  w.closeAdvModal();
  w.showAdvancedTab("memories");
  const diaryMemoryButton = w.document.querySelector('[data-diary-source="memory-one"]');
  assert.ok(diaryMemoryButton);
  w.writeDiaryAboutMoment("memory", diaryMemoryButton.dataset.diarySource);
  assert.equal(w.document.getElementById("diaryMemory").value, "memory-one");
  assert.equal(w.document.getElementById("diaryDate").value,
    w.__db.memories.find(memory => memory.id === "memory-one").memory_date);
  w.closeAdvModal();
  w.showAdvancedTab("calendar");
  w.openPlanDetail("recap-done", "2026-11-10");
  w.document.getElementById("diaryFromPlanDetail").click();
  assert.equal(w.document.getElementById("diaryPlan").value, "recap-done");
  assert.equal(w.document.getElementById("diaryDate").value, "2026-11-10");
  w.closeAdvModal();
  w.openYearTogether("2026");
  assert.equal(w.document.querySelectorAll("[data-year-month]").length, 12);
  const december = w.document.querySelector('[data-year-month="2026-12"]');
  assert.match(december.textContent, /2 entradas/);
  const november = w.document.querySelector('[data-year-month="2026-11"]');
  assert.match(november.textContent, /[1-9]\d* planes/);
  await w.openMonthlyRecap(december.dataset.yearMonth, "2026");
  assert.ok(w.document.querySelector('[data-recap-tab="diario"]'));
  assert.match(w.document.getElementById("advModalBody").textContent, /Volver al año/);
  w.closeAdvModal();
  w.showAdvancedTab("wishlist");
  w.openWishlistForm();
  const wishForm = w.document.getElementById("wishTitle").form;
  wishForm.elements.namedItem("title").value = "Un libro para compartir";
  wishForm.elements.namedItem("visibility").value = "shared";
  wishForm.elements.namedItem("priority").value = "high";
  wishForm.elements.namedItem("price").value = "45000";
  wishForm.elements.namedItem("url").value = "https://example.com/libro";
  await w.saveWishlistItem(wishForm);
  const wish = w.__db.couple_wishlist[0];
  const wishCard = () => w.document.querySelector(`[data-advanced-id="${wish.id}"]`);
  assert.equal(wish.visibility, "shared");
  assert.equal(wish.price_cop, 45000);
  assert.equal(wishCard().querySelector("a").href, "https://example.com/libro");
  assert.equal(w.wishlistProductUrl("javascript:alert(1)"), "");
  w.document.getElementById("wishlistScope").value = "personal";
  w.filterWishlist();
  assert.equal(wishCard().hidden, true);
  w.document.getElementById("wishlistScope").value = "shared";
  w.document.getElementById("wishlistPriority").value = "high";
  w.document.getElementById("wishlistStatus").value = "pending";
  w.filterWishlist();
  assert.equal(wishCard().hidden, false);
  await w.changeWishlistItem(wishCard().querySelector('[onclick="changeWishlistItem(this)"]'));
  assert.equal(wish.fulfilled, true);
  assert.equal(wishCard().hidden, true);
  w.document.getElementById("wishlistStatus").value = "fulfilled";
  w.filterWishlist();
  assert.equal(wishCard().hidden, false);
  w.closeAdvModal();
  w.showAdvancedTab("viajes");
  w.openTripForm();
  const newTrip = w.document.getElementById("trip_title").form;
  newTrip.elements.title.value = "Fin de semana";
  newTrip.elements.start_date.value = "2026-12-12";
  newTrip.elements.end_date.value = "2026-12-13";
  newTrip.elements.budget_cop.value = "100000";
  await w.saveTripForm(newTrip);
  const tripId = w.__db.couple_trips[0].id;
  assert.match(w.document.getElementById("advModalBody").textContent, /Alojamiento/);
  w.openTripItemForm(tripId, "expense");
  const expenseForm = w.document.getElementById("trip_title").form;
  expenseForm.elements.title.value = "Transporte";
  expenseForm.elements.amount_cop.value = "35000";
  await w.saveTripForm(expenseForm);
  assert.match(w.document.getElementById("advModalBody").textContent, /65[.,]000/);
  w.openTripItemForm(tripId, "packing");
  const packingForm = w.document.getElementById("trip_title").form;
  packingForm.elements.title.value = "Maleta";
  await w.saveTripForm(packingForm);
  await w.toggleTripPacking(w.document.querySelector('[onclick="toggleTripPacking(this)"]'));
  assert.match(w.document.getElementById("advModalBody").textContent, /Equipaje · 1\/1/);
  w.closeAdvModal();
  w.showAdvancedTab("conexiones");
  for (const [kind, title] of [["habit","Orar juntos"],["quality","Cena sin pantallas"],["topic","Hablar de la semana"]]) {
    w.openConnectionActivity(kind);
    const form = w.document.getElementById("connectionTitle").form;
    form.elements.title.value = title;
    await w.saveConnectionActivity(form);
    assert.match(w.document.getElementById("advancedContent").textContent, new RegExp(title));
  }
  const habit = w.__db.couple_connection_activities.find(row => row.kind === "habit");
  const habitCard = () => w.document.querySelector(`[data-advanced-id="${habit.id}"]`);
  await w.toggleConnectionActivity(habitCard().querySelector('[onclick="toggleConnectionActivity(this)"]'));
  assert.equal(w.__db.couple_habit_weeks[0].activity_id, habit.id);
  assert.match(habitCard().textContent, /Completado/);
  assert.equal(w.connectionWeekStart("2026-12-13"), "2026-12-07");
  assert.equal(w.connectionWeekStart("2026-12-14"), "2026-12-14");
  w.closeAdvModal();
  w.showAdvancedTab("hogar");
  w.openHomePlannerForm();
  const roomForm = w.document.getElementById("homePlannerTitle").form;
  roomForm.elements.title.value = "Sala";
  roomForm.elements.budget_cop.value = "100000";
  await w.saveHomePlannerForm(roomForm);
  const room = w.__db.couple_home_rooms[0];
  w.openHomePlannerForm(room.id, "");
  const purchaseForm = w.document.getElementById("homePlannerTitle").form;
  purchaseForm.elements.title.value = "Mesa";
  purchaseForm.elements.estimate_cop.value = "50000";
  await w.saveHomePlannerForm(purchaseForm);
  const purchase = w.__db.couple_home_purchases[0];
  const purchaseCard = () => w.document.querySelector(`[data-advanced-id="${purchase.id}"]`);
  assert.match(purchaseCard().textContent, /Pendiente/);
  w.openHomePlannerForm(room.id, purchase.id);
  const receiptForm = w.document.getElementById("homePlannerTitle").form;
  receiptForm.elements.paid_cop.value = "42000";
  await w.saveHomePlannerForm(receiptForm);
  assert.match(purchaseCard().textContent, /Comprado/);
  assert.match(w.document.getElementById("advancedContent").textContent, /58[.,]000/);
  w.closeAdvModal();
  w.showAdvancedTab("entretenimiento");
  w.openWatchForm();
  const watchForm = w.document.getElementById("watchTitle").form;
  watchForm.elements.title.value = "Serie para el fin de semana";
  watchForm.elements.kind.value = "series";
  await w.saveWatchForm(watchForm);
  const watched = w.__db.couple_watchlist[0];
  const watchCard = () => w.document.querySelector(`[data-advanced-id="${watched.id}"]`);
  assert.match(watchCard().textContent, /Serie ·\s*Pendiente/);
  w.document.getElementById("watchKind").value = "movie";
  w.filterEntertainment();
  assert.equal(watchCard().hidden, true);
  w.document.getElementById("watchKind").value = "series";
  w.filterEntertainment();
  await w.changeWatchState(watchCard().querySelector('[onclick="changeWatchState(this)"]'));
  assert.ok(watched.watched_on);
  w.openWatchRating(watched.id);
  const ratingForm = w.document.getElementById("watchScore").form;
  ratingForm.elements.score.value = "4";
  await w.saveWatchRating(ratingForm);
  assert.match(watchCard().textContent, /Tú · ★ 4\/5/);
  assert.deepEqual(errors, []);
  console.log(
    "PASS DOM: integrated tabs and legacy routes, photo framing, dream savings, memory edit, plan and goal operations.",
  );
})()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => w.close());
