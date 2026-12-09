(() => {
  "use strict";
  const el = (id) => document.getElementById(id);
  const normalize = (text) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR");
  const form = el("filtros-fotos");
  const query = el("palavras");
  const year = el("ano-foto");
  const project = el("projeto-foto");
  const origin = el("origem-foto");
  const pager = el("paginacao");
  const pageChoice = el("pagina-foto");
  const dialog = el("foto-ampliada");
  const grid = el("grade-fotos");
  const videoDetails = el("lista-videos");
  const controls = { q: query, ano: year, projeto: project, origem: origin };
  const photos = Array.from(grid.querySelectorAll(".photo-card"), (card) => {
    const projects = card.dataset.projetos.split(" ").filter(Boolean);
    return { card, id: card.dataset.id, projects, search: normalize(card.textContent + " " + card.dataset.credito) };
  });
  const perPage = 24;
  let filtered = photos;
  let page = 1;
  let current = null;
  let focusCard = null;

  function stateInAddress() {
    const params = new URLSearchParams();
    for (const [name, field] of Object.entries(controls)) {
      if (field.value.trim()) params.set(name, field.value.trim());
    }
    if (page > 1) params.set("pagina", String(page));
    if (current) params.set("foto", current.id);
    const hash = params.toString();
    const next = location.pathname + location.search + (hash ? "#" + hash : "");
    try { history.replaceState(history.state, "", next); }
    catch { /* The gallery also works on browsers with restricted local history. */ }
  }

  function list() {
    const terms = normalize(query.value.trim()).split(/\s+/).filter(Boolean);
    filtered = photos.filter(({ card, search, projects }) => {
      const projectFits = !project.value || (project.value === "sem-projeto" ? !projects.length : projects.includes(project.value));
      return projectFits && (!year.value || card.dataset.ano === year.value)
        && (!origin.value || card.dataset.origem === origin.value) && terms.every((term) => search.includes(term));
    });
  }

  function showPage() {
    const pages = Math.max(1, Math.ceil(filtered.length / perPage));
    page = Math.max(1, Math.min(page, pages));
    const start = (page - 1) * perPage;
    const visible = new Set(filtered.slice(start, start + perPage));
    for (const photo of photos) photo.card.hidden = !visible.has(photo);
    const status = el("contagem-fotos");
    if (filtered.length === 0) status.textContent = "Nenhuma fotografia encontrada.";
    else if (filtered.length === 1) status.textContent = "1 fotografia.";
    else status.textContent = (start + 1) + "–" + Math.min(start + perPage, filtered.length) + " de " + filtered.length + " fotografias.";
    el("sem-fotos").hidden = filtered.length > 0;
    el("limpar-fotos").hidden = !Object.values(controls).some((field) => field.value);
    if (pageChoice.length !== pages) {
      pageChoice.replaceChildren();
      for (let n = 1; n <= pages; n++) pageChoice.add(new Option(String(n), String(n)));
    }
    pageChoice.value = String(page);
    el("total-paginas").textContent = "de " + pages;
    el("pagina-anterior").disabled = page === 1;
    el("pagina-seguinte").disabled = page === pages;
    pager.hidden = pages <= 1;
  }

  function showPhoto(photo, updateAddress = true) {
    if (!photo || typeof dialog.showModal !== "function") return;
    const pos = filtered.indexOf(photo);
    if (pos < 0) return;
    const card = photo.card;
    const anchor = card.querySelector(".photo-target");
    const caption = card.querySelector(".photo-caption-text").textContent;
    const img = el("foto-grande");
    current = photo;
    focusCard = photo;
    page = Math.floor(pos / perPage) + 1;
    showPage();
    img.src = anchor.href;
    img.alt = caption;
    el("legenda-ampliada").textContent = caption;
    el("data-ampliada").textContent = card.querySelector(".photo-date").textContent;
    el("credito-ampliado").textContent = card.dataset.credito;
    el("indice-ampliado").textContent = "Fotografia " + (pos + 1) + " de " + filtered.length;
    el("abrir-arquivo").href = anchor.href;
    const original = el("abrir-original");
    original.hidden = !card.dataset.original;
    if (card.dataset.original) original.href = card.dataset.original;
    else original.removeAttribute("href");
    el("anterior-ampliada").disabled = pos === 0;
    el("seguinte-ampliada").disabled = pos === filtered.length - 1;
    const links = card.querySelector(".photo-projects");
    const equipment = card.querySelector(".equipment-related");
    el("projetos-ampliados").replaceChildren(...[links, equipment].filter(Boolean).map(node => node.cloneNode(true)));
    if (!dialog.open) { dialog.showModal(); el("fechar-foto").focus(); }
    if (updateAddress) stateInAddress();
  }

  function movePhoto(delta) { showPhoto(filtered[filtered.indexOf(current) + delta]); }
  const isPlainClick = (e) => e.button === 0 && !e.metaKey && !e.ctrlKey && !e.altKey && !e.shiftKey;
  grid.addEventListener("click", (event) => {
    const link = event.target.closest("a.photo-target");
    if (!link || !isPlainClick(event) || typeof dialog.showModal !== "function") return;
    event.preventDefault();
    showPhoto(filtered.find((photo) => photo.card === link.closest(".photo-card")));
  });
  el("fechar-foto").addEventListener("click", () => dialog.close());
  el("anterior-ampliada").addEventListener("click", () => movePhoto(-1));
  el("seguinte-ampliada").addEventListener("click", () => movePhoto(1));
  dialog.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      movePhoto(event.key === "ArrowLeft" ? -1 : 1);
    }
  });
  dialog.addEventListener("click", (event) => {
    if (event.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) dialog.close();
  });
  dialog.addEventListener("close", () => {
    if (dialog.open || !current) return;
    current = null;
    stateInAddress();
    const link = focusCard?.card.querySelector(".photo-target");
    if (link && !focusCard.card.hidden) link.focus();
  });
  function changeFilter() { page = 1; list(); showPage(); stateInAddress(); }
  query.addEventListener("input", changeFilter);
  for (const field of [year, project, origin]) field.addEventListener("change", changeFilter);
  form.addEventListener("submit", (e) => e.preventDefault());
  el("limpar-fotos").addEventListener("click", () => { form.reset(); changeFilter(); query.focus(); });
  function changePage(next) {
    page = next; showPage(); stateInAddress();
    el("titulo-colecao").focus({ preventScroll: true });
    el("colecao").scrollIntoView({ block: "start" });
  }
  el("pagina-anterior").addEventListener("click", () => changePage(page - 1));
  el("pagina-seguinte").addEventListener("click", () => changePage(page + 1));
  pageChoice.addEventListener("change", () => changePage(Number(pageChoice.value)));

  function readAddress() {
    const fragment = location.hash.slice(1);
    const isVideo = fragment === "videos" || /^video-a\d+$/.test(fragment);
    if (isVideo) {
      videoDetails.open = true;
      requestAnimationFrame(() => el(fragment)?.scrollIntoView({ block: "start" }));
      if (!current) return;
    }
    const params = new URLSearchParams(fragment);
    if (fragment.startsWith("foto-")) params.set("foto", fragment.slice(5));
    for (const [name, field] of Object.entries(controls)) {
      field.value = params.get(name) || "";
      if (field.tagName === "SELECT" && field.selectedIndex < 0) field.value = "";
    }
    const pageParam = Number(params.get("pagina"));
    page = Number.isSafeInteger(pageParam) && pageParam > 0 ? pageParam : 1;
    list(); showPage();
    const photo = filtered.find((entry) => entry.id === params.get("foto"));
    if (photo) { showPhoto(photo, false); return; }
    if (dialog.open) { current = null; dialog.close(); }
    if (params.has("projeto") || params.has("ano") || params.has("origem") || params.has("pagina")) {
      requestAnimationFrame(() => el("colecao").scrollIntoView({ block: "start" }));
    }
  }
  showPage();
  form.hidden = false;
  window.addEventListener("hashchange", readAddress);
  el("ir-videos").addEventListener("click", () => { videoDetails.open = true; });
  readAddress();
})();
