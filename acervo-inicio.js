(() => {
  function abrirEquipamento() {
    const item = document.getElementById(location.hash.slice(1));
    if (!item?.classList.contains("machine")) return;
    item.open = true;
    item.scrollIntoView({ block: "start" });
    item.querySelector("summary").focus({ preventScroll: true });
  }
  window.addEventListener("hashchange", abrirEquipamento);
  abrirEquipamento();
})();
