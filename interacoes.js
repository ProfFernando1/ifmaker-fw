(() => {
  "use strict";

  const byId = (id) => document.getElementById(id);
  const all = (selector, root = document) => Array.from(root.querySelectorAll(selector));

  function followsHere(event, link) {
    return !event.defaultPrevented && event.button === 0
      && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey
      && !link.hasAttribute("download") && (!link.target || link.target === "_self");
  }

  function setFragment(hash) {
    if (location.hash !== hash) history.pushState(null, "", hash);
  }

  const form = byId("filtros");
  const search = byId("busca");
  const yearSelect = byId("ano");
  const themeSelect = byId("tema");
  const withPhotos = byId("com-fotos");
  const results = byId("resultado");
  const clear = byId("limpar");
  const years = all(".year");
  const records = all(".record");
  const fold = (text) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const index = new Map();
  const automaticallyOpened = new Set();
  const manuallyClosed = new Set();
  const yearGroups = years.map((year) => ({ year, records: all(".record", year) }));
  const newest = Math.max(...records.map((record) => Number(record.dataset.year)));
  const newestGroup = records.find((record) => Number(record.dataset.year) === newest)?.closest(".year");

  for (const record of records) {
    const visibleText = all(".record-title, .record-body > p, figcaption", record).map((part) => part.textContent);
    index.set(record, fold([record.dataset.year, record.dataset.theme, ...visibleText].join(" ")));
    if (record.dataset.fotos === undefined) {
      record.dataset.fotos = String(all(".record-images .zoom", record).length);
    }
    record.querySelector("summary").addEventListener("click", () => {
      automaticallyOpened.delete(record);
      if (record.open) manuallyClosed.add(record);
      else manuallyClosed.delete(record);
    });
  }

  function filter() {
    const terms = fold(search.value.trim()).split(/\s+/).filter(Boolean);
    const active = Boolean(terms.length || yearSelect.value || themeSelect.value || withPhotos?.checked);
    let count = 0;
    for (const record of records) {
      const matches = (!yearSelect.value || record.dataset.year === yearSelect.value)
        && (!themeSelect.value || record.dataset.theme === themeSelect.value)
        && (!withPhotos?.checked || Number(record.dataset.fotos) > 0)
        && terms.every((term) => index.get(record).includes(term));
      record.hidden = !matches;
      if (matches) count++;
    }
    const few = active && count > 0 && count <= 3;
    for (const record of records) {
      if (!few || record.hidden) {
        if (automaticallyOpened.delete(record)) record.open = false;
        manuallyClosed.delete(record);
      } else if (!record.open && !manuallyClosed.has(record)) {
        record.open = true;
        automaticallyOpened.add(record);
      }
    }
    for (const group of yearGroups) {
      const visible = group.records.filter((record) => !record.hidden).length;
      group.year.hidden = visible === 0;
      group.year.open = active ? visible > 0 : group.year === newestGroup;
      group.year.querySelector(".year-count").textContent = visible + (visible === 1 ? " ficha" : " fichas");
    }
    clear.hidden = !active;
    if (!count) results.textContent = "Nenhum resultado. Experimente outro termo ou limpe os filtros.";
    else if (active) results.textContent = count + (count === 1 ? " resultado." : " resultados.");
    else results.textContent = records.length + " projetos e atividades. Escolha um ano para explorar o acervo.";
  }

  function resetFilters(query = "") {
    form.reset();
    search.value = query;
    filter();
  }

  form.addEventListener("submit", (event) => event.preventDefault());
  search.addEventListener("input", filter);
  yearSelect.addEventListener("change", filter);
  themeSelect.addEventListener("change", filter);
  withPhotos?.addEventListener("change", filter);
  clear.addEventListener("click", () => { resetFilters(); search.focus(); });
  filter();
  form.hidden = false;

  for (const link of all("[data-consulta]")) {
    link.addEventListener("click", (event) => {
      if (!followsHere(event, link)) return;
      event.preventDefault();
      resetFilters(link.dataset.consulta);
      setFragment(link.hash);
      byId("acervo").scrollIntoView({ block: "start" });
      search.focus({ preventScroll: true });
    });
  }

  function revealRecord(hash = location.hash) {
    const record = byId(hash.slice(1));
    if (!record?.classList.contains("record")) return;
    if (record.hidden) resetFilters();
    automaticallyOpened.delete(record);
    manuallyClosed.delete(record);
    record.closest(".year").open = true;
    record.open = true;
    record.scrollIntoView({ block: "start" });
    record.querySelector("summary").focus({ preventScroll: true });
  }
  window.addEventListener("hashchange", () => revealRecord());

  const grid = document.querySelector(".equipment-grid");
  const machinePhoto = byId("foto-equipamento");
  const showcase = machinePhoto.closest("a");
  const machineCaption = byId("legenda-equipamento");
  const machineCredit = byId("credito-equipamento");
  const machines = all(".machine", grid);
  const desktop = matchMedia("(min-width: 42.001rem)");
  let activeMachine = machines.find((machine) => machine.open) || machines[0];

  function labelPhoto(link) {
    const width = Number(link.querySelector("img")?.getAttribute("width"));
    const small = link.dataset.small === "true" || (link.dataset.small === undefined && width > 0 && width < 450);
    link.dataset.small = String(small);
    const inlineAction = link.querySelector(".machine-photo-action")?.textContent.trim();
    const action = small ? "Ver foto e crédito" : inlineAction || "Ampliar foto";
    link.setAttribute("aria-label", action + ". " + link.dataset.caption);
  }

  function selectMachine(machine) {
    activeMachine = machine;
    if (!desktop.matches) return;
    for (const other of machines) {
      if (other !== machine && other.open) other.open = false;
    }
    machinePhoto.alt = machine.dataset.alt;
    machinePhoto.src = machine.dataset.image;
    showcase.href = machine.dataset.image;
    showcase.dataset.caption = machine.dataset.caption;
    showcase.dataset.credit = machine.dataset.credit;
    const inlinePhoto = all(".machine-images .zoom", machine).find((link) => link.href === showcase.href);
    showcase.dataset.small = machine.dataset.small || inlinePhoto?.dataset.small || "false";
    const inlineImage = inlinePhoto?.querySelector("img");
    if (inlineImage) {
      machinePhoto.width = Number(inlineImage.getAttribute("width"));
      machinePhoto.height = Number(inlineImage.getAttribute("height"));
    }
    labelPhoto(showcase);
    machineCaption.textContent = machine.dataset.caption;
    machineCredit.textContent = machine.dataset.credit;
  }

  all(".zoom").forEach(labelPhoto);
  machineCaption.setAttribute("aria-live", "polite");
  for (const machine of machines) {
    machine.addEventListener("toggle", () => { if (machine.open) selectMachine(machine); });
  }
  desktop.addEventListener("change", () => {
    if (desktop.matches) selectMachine(activeMachine.open ? activeMachine : machines.find((machine) => machine.open) || machines[0]);
  });
  selectMachine(activeMachine);
  grid.classList.add("is-enhanced");

  const dialog = byId("ampliacao");
  const enlarged = byId("foto-ampliada");
  const caption = byId("legenda-ampliada");
  const credit = byId("credito-ampliado");
  const closePhoto = byId("fechar-foto");
  const previous = byId("foto-anterior");
  const next = byId("foto-proxima");
  const position = byId("posicao-foto");
  const photoRecord = byId("ficha-ampliada");
  let opener = null;
  let sequence = [];
  let current = 0;
  let imageVersion = 0;

  function photoSequence(origin) {
    const machine = origin === showcase ? activeMachine : origin.closest(".machine");
    const scope = machine?.querySelector(".machine-images") || origin.closest(".record-images, .pictures, .machine-images");
    if (!scope) return [origin];
    // The desktop showcase replaces the first inline copy, keeping both views of the ZOE together.
    const unique = new Map();
    for (const link of all(".zoom", scope)) {
      if (link.closest("[hidden]")) continue;
      if (!machine && !link.getClientRects().length) continue;
      if (!unique.has(link.href)) unique.set(link.href, link);
    }
    unique.set(origin.href, origin);
    return Array.from(unique.values());
  }

  function showPhoto(indexInGroup) {
    current = (indexInGroup + sequence.length) % sequence.length;
    const link = sequence[current];
    caption.textContent = link.dataset.caption;
    credit.textContent = link.dataset.credit;
    const version = ++imageVersion;
    enlarged.style.visibility = "hidden";
    enlarged.alt = link.querySelector("img")?.alt || link.dataset.caption;
    enlarged.src = link.href;
    const display = () => { if (version === imageVersion) enlarged.style.visibility = ""; };
    if (enlarged.complete || typeof enlarged.decode !== "function") display();
    else enlarged.decode().then(display, display);
    dialog.dataset.small = link.dataset.small;
    const single = sequence.length === 1;
    if (previous) previous.hidden = single;
    if (next) next.hidden = single;
    if (position) {
      position.hidden = single;
      position.textContent = (current + 1) + " de " + sequence.length;
    }
    if (photoRecord) {
      const related = link.closest(".pictures figure")?.querySelector("[data-ficha]");
      photoRecord.hidden = !related;
      if (related) photoRecord.href = related.href;
      else photoRecord.removeAttribute("href");
    }
  }

  for (const link of all(".zoom")) {
    link.addEventListener("click", (event) => {
      if (!followsHere(event, link) || typeof dialog.showModal !== "function") return;
      event.preventDefault();
      opener = link;
      sequence = photoSequence(link);
      showPhoto(sequence.indexOf(link));
      dialog.showModal();
      closePhoto.focus({ preventScroll: true });
    });
  }
  previous?.addEventListener("click", () => showPhoto(current - 1));
  next?.addEventListener("click", () => showPhoto(current + 1));
  dialog.addEventListener("keydown", (event) => {
    if (sequence.length < 2 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    showPhoto(current + (event.key === "ArrowLeft" ? -1 : 1));
  });
  closePhoto.addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => { if (event.target === dialog) dialog.close(); });
  dialog.addEventListener("close", () => {
    if (dialog.open) return;
    ++imageVersion;
    enlarged.removeAttribute("src");
    enlarged.alt = "";
    caption.textContent = "";
    credit.textContent = "";
    if (opener) opener.focus({ preventScroll: true });
    opener = null;
    sequence = [];
  });

  for (const link of all("[data-ficha], #ficha-ampliada")) {
    link.addEventListener("click", (event) => {
      if (!followsHere(event, link) || !byId(link.hash.slice(1))?.classList.contains("record")) return;
      event.preventDefault();
      const hash = link.hash;
      if (dialog.open) {
        opener = null;
        dialog.close();
      }
      setFragment(hash);
      revealRecord(hash);
    });
  }
  if (location.hash) revealRecord();

  const menu = document.querySelector(".ind-menu");
  const mast = menu.closest(".mast");
  const collapse = () => menu.setAttribute("aria-expanded", "false");
  menu.hidden = false;
  menu.addEventListener("click", () => {
    menu.setAttribute("aria-expanded", String(menu.getAttribute("aria-expanded") !== "true"));
  });
  byId("menu-lab").addEventListener("click", collapse);
  document.addEventListener("click", e => { if (!mast.contains(e.target)) collapse(); });
  mast.addEventListener("focusout", e => { if (!mast.contains(e.relatedTarget)) collapse(); });
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && menu.getAttribute("aria-expanded") === "true") {
      collapse();
      menu.focus();
    }
  });

  const stage = byId("palco-3d");
  const start = byId("iniciar-visita");
  const stop = byId("encerrar-visita");
  const hero = stage.closest(".lab-tour");
  const bar = hero.querySelector(".tour-actions");
  const meta = hero.querySelector(".tour-meta");
  const launch = bar.querySelector(".visit-link");
  const nav = document.querySelector('.mast a[href="#visita"]');
  let visitOrigin = null;
  function tourState(open) {
    hero.classList.toggle("playing", open);
    stop.hidden = bar.hidden = meta.hidden = !open;
    start.hidden = open;
    start.setAttribute("aria-expanded", String(open));
  }
  for (const link of all('#iniciar-visita, [data-visita], [data-modelo], .mast a[href="#visita"]')) {
    link.setAttribute("aria-controls", stage.id);
    link.addEventListener("click", (event) => {
      if (!followsHere(event, link)) return;
      event.preventDefault();
      const href = link === nav ? start.href : link.href;
      let frame = stage.querySelector("iframe");
      if (!frame || link !== nav) {
        visitOrigin = link;
        if (!frame) {
          frame = document.createElement("iframe");
          frame.title = "Visita interativa em 3D ao Laboratório IFMaker de Frederico Westphalen";
          frame.allowFullscreen = true;
          frame.addEventListener("load", () => { stage.removeAttribute("aria-busy"); });
        }
        launch.href = href;
        stage.setAttribute("aria-busy", "true");
        frame.src = href;
        if (!frame.isConnected) stage.append(frame);
        tourState(true);
      }
      stop.focus({preventScroll: true});
      hero.scrollIntoView({block: "start", behavior: "instant"});
    });
  }
  stop.addEventListener("click", () => {
    stage.querySelector("iframe")?.remove();
    stage.removeAttribute("aria-busy");
    tourState(false);
    let origin = visitOrigin?.isConnected ? visitOrigin : start;
    const machine = origin.closest(".machine");
    if (machine) machine.open = true;
    if (!origin.getClientRects().length || origin.tabIndex === -1) origin = start;
    origin.focus({preventScroll: true});
    if (machine) origin.scrollIntoView({block:"center", behavior:"instant"});
    else hero.scrollIntoView({block:"start", behavior:"instant"});
    visitOrigin = null;
  });

  const offline = byId("aviso-offline");
  if (offline) {
    const syncNetwork = () => { offline.hidden = navigator.onLine !== false; };
    syncNetwork();
    window.addEventListener("online", syncNetwork);
    window.addEventListener("offline", syncNetwork);
  }

  const copy = byId("copiar-email");
  const email = byId("email-laboratorio");
  const status = byId("estado-email");
  if (copy && email && status) {
    copy.addEventListener("click", async () => {
      const address = email.textContent.trim();
      if (navigator.clipboard?.writeText) {
        try {
          await navigator.clipboard.writeText(address);
          status.textContent = "E-mail copiado.";
          return;
        } catch { /* A browser can deny clipboard access on a local file. */ }
      }
      const selection = window.getSelection();
      if (!selection) {
        status.textContent = "Use o comando Copiar sobre o endereço de e-mail.";
        return;
      }
      const range = document.createRange();
      range.selectNodeContents(email);
      selection.removeAllRanges();
      selection.addRange(range);
      let copied = false;
      try { copied = document.execCommand("copy"); } catch { /* Keep the address selected for manual copying. */ }
      if (copied) {
        selection.removeAllRanges();
        status.textContent = "E-mail copiado.";
      } else {
        status.textContent = "E-mail selecionado. Use o comando Copiar do navegador.";
      }
    });
    copy.hidden = false;
  }
})();

/* A montagem termina exatamente na perspectiva dos três atalhos. */
;(() => {
  const root=document.documentElement;
  clearTimeout(window.ifmakerIntroGuard);
  const movie=document.getElementById('montagem');
  const toggle=document.getElementById('montagem-play');
  const skip=document.getElementById('montagem-fim');
  const controls=toggle.parentElement;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const icons={
    play:'<path fill="currentColor" stroke="none" d="M6 4a1.5 1.5 0 0 1 2.3-1.2l12 8a1.5 1.5 0 0 1 0 2.4l-12 8A1.5 1.5 0 0 1 6 20Z"/>',
    pause:'<path stroke-width="3.8" d="M8 5v14m8-14v14"/>',
    again:'<path d="M3 4v6h6M3.5 9.5A9 9 0 1 1 4 16"/>'
  };
  let active=false,resume=false,started=false,guard=0,session=0;
  function button(icon,label){
    toggle.innerHTML='<svg width="16" height="16" viewBox="0 0 24 24" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" fill="none" aria-hidden="true">'+icons[icon]+'</svg>'+label;
    toggle.setAttribute('aria-label',icon==='pause'?'Pausar montagem':icon==='play'?'Continuar montagem':label);
  }
  function finish(){
    clearTimeout(guard);
    active=resume=false;
    session++;
    movie.pause();
    root.classList.remove('assembling');
    if(document.activeElement===skip)toggle.focus({preventScroll:true});
    skip.hidden=true;
    button('again',started?'Rever montagem':'Ver montagem');
  }
  function play(fresh=false){
    const id=++session;
    if(!movie.src)movie.src=movie.dataset.src;
    if(fresh)movie.currentTime=0;
    active=true;
    movie.muted=true;
    skip.hidden=false;
    root.classList.add('assembling');
    button('pause','Pausar');
    clearTimeout(guard);
    guard=setTimeout(()=>{if(movie.readyState<2)finish()},9000);
    movie.play().then(()=>{if(id===session)started=true}).catch(()=>{if(id===session)finish()});
  }
  function pause(){
    session++;
    movie.pause();
    button('play','Continuar');
  }
  movie.addEventListener('ended',finish);
  movie.addEventListener('error',()=>{finish();controls.hidden=true});
  movie.addEventListener('playing',()=>clearTimeout(guard));
  toggle.addEventListener('click',()=>{if(active&&!movie.paused)pause();else play(!active)});
  skip.addEventListener('click',finish);
  document.addEventListener('click',e=>{
    if(active&&e.target.closest('#iniciar-visita,[data-visita],[data-modelo],.mast a[href="#visita"]'))finish();
  },true);
  document.addEventListener('visibilitychange',()=>{
    if(!active)return;
    if(document.hidden){resume=!movie.paused;if(resume)pause()}
    else if(resume){resume=false;play()}
  });
  reduce.addEventListener?.('change',e=>{if(e.matches)finish()});
  controls.hidden=false;
  if(root.classList.contains('assembling')&&!reduce.matches)play(true);
  else finish();
})();
