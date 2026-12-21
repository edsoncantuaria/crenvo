/* Crenvo — linha discreta do horário atual na agenda (elemento funcional, sem metáfora). */
window.Crenvo = window.Crenvo || {};
(function (Crenvo) {
  let observador = null;

  function posicionar(hhmm) {
    const linha = document.getElementById("agora-linha");
    const pauta = document.querySelector(".pauta");
    if (!linha || !pauta) return;
    const min = Crenvo.min(hhmm);
    const linhas = [...pauta.querySelectorAll(".slot[data-hora]:not([hidden])")];
    let y = 0;
    for (const s of linhas) {
      if (Crenvo.min(s.dataset.hora) <= min) y = s.offsetTop + s.offsetHeight;
      else break;
    }
    linha.style.setProperty("--y", `${Math.max(0, y - 10)}px`);
    const horaEl = document.getElementById("agora-hora");
    if (horaEl) horaEl.textContent = hhmm;
  }

  function observar(el) {
    if (observador) { observador.disconnect(); observador = null; }
    if (!el) return;
    observador = new ResizeObserver(() => {
      if (Crenvo.store.estado) posicionar(Crenvo.store.estado.relogio);
    });
    observador.observe(el);
  }

  /** Conta quantos posts passaram de agendado/enviando para publicado entre duas leituras. */
  function novosPublicados(antes, depois) {
    return depois.filter((p) => p.status === "publicado" && antes.get(p.id) !== "publicado").length;
  }

  Crenvo.relogio = { posicionar, observar, novosPublicados };
})(window.Crenvo);
