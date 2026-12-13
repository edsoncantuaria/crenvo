/* Tavri — agulha da escaleta: mede onde as faixas estão, posiciona a agulha pelo horário e anima o que entra no ar. */
window.Tavri = window.Tavri || {};
(function (Tavri) {
  const PASSA = 10; // minutos que a agulha leva para atravessar uma faixa depois do horário dela
  const $ = (s) => document.querySelector(s);

  /** Pontos (minuto, y) da agulha: dentro de uma faixa só depois do horário dela, entre faixas pelo vão. */
  function pontos() {
    const regua = $(".regua");
    const faixas = regua ? [...regua.querySelectorAll(".slot[data-hora]:not([hidden])")] : [];
    if (!faixas.length) return [];
    const base = regua.getBoundingClientRect().top;
    const vao = parseFloat(getComputedStyle(regua).getPropertyValue("--vao")); // o espaço entre faixas é onde a agulha anda
    const a = faixas.map((s) => { const r = s.querySelector(".faixa").getBoundingClientRect(); return { t: Tavri.min(s.dataset.hora), topo: r.top - base, fim: r.bottom - base }; });
    const lista = [[a[0].t - 60, a[0].topo - vao / 2]];
    a.forEach((f, i) => { lista.push([f.t, f.topo], [a[i + 1] ? Math.min(f.t + PASSA, a[i + 1].t - 1) : f.t + PASSA, f.fim]); });
    const ult = a[a.length - 1];
    lista.push([ult.t + PASSA + 60, ult.fim + vao / 2]);
    return lista;
  }
  function yDe(min, p) {
    if (min <= p[0][0]) return p[0][1];
    for (let i = 1; i < p.length; i++) {
      const [t0, y0] = p[i - 1], [t1, y1] = p[i];
      if (min <= t1) return t1 === t0 ? y1 : y0 + ((min - t0) / (t1 - t0)) * (y1 - y0);
    }
    return p[p.length - 1][1];
  }
  function posicionar(hhmm, medidos) {
    const a = $("#agulha");
    if (!a) return;
    const p = medidos || pontos();
    a.hidden = !p.length;
    if (!p.length) return;
    a.style.transform = `translateY(${yDe(Tavri.min(hhmm), p)}px)`;
    $("#agulha-hora").textContent = hhmm;
  }

  const observador = new ResizeObserver(() => { if (!Tavri.agulha.animando) posicionar(Tavri.store.estado.relogio); });
  function voarParaMural(el) {
    const alvo = [...document.querySelectorAll("[data-conta]")].find((x) => x.offsetParent);
    if (!alvo || !el.offsetParent || Tavri.reduzMovimento()) return;
    const r = el.getBoundingClientRect();
    const t = alvo.getBoundingClientRect();
    const clone = el.cloneNode(true);
    clone.removeAttribute("data-id");
    clone.tabIndex = -1;
    clone.setAttribute("aria-hidden", "true");
    clone.classList.add("voo");
    Object.assign(clone.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, position: "fixed" });
    document.body.appendChild(clone);
    const dx = t.left + t.width / 2 - r.left, dy = t.top + t.height / 2 - r.top;
    requestAnimationFrame(() => requestAnimationFrame(() => { clone.style.transform = `translate(${dx}px, ${dy}px) scale(0.04)`; clone.style.opacity = "0"; }));
    setTimeout(() => clone.remove(), 800);
  }
  function viraNoAr(post, falhou) {
    const el = document.querySelector(`.faixa[data-id="${post.id}"]`);
    if (!el) return;
    const novo = falhou ? "falha" : "no-ar";
    el.dataset.status = novo;
    el.querySelector(".status").className = `status status--${Tavri.STATUS[novo].classe}`;
    el.querySelector(".status").textContent = Tavri.STATUS[novo].rotulo;
    if (!falhou) voarParaMural(el);
  }

  /** Na chegada, o mostrador "sintoniza": a agulha desce do começo da grade visível até a hora atual. */
  function varrer(hhmm) {
    const p = $("#agulha") ? pontos() : [];
    if (!p.length || Tavri.reduzMovimento()) { posicionar(hhmm); return; }
    const de = p[0][0], para = Tavri.min(hhmm);
    const inicio = performance.now();
    Tavri.agulha.animando = true;
    (function tic(t) {
      const f = Math.min(1, Math.max(0, (t - inicio) / 720));
      posicionar(Tavri.hhmm(Math.round(de + (para - de) * (1 - (1 - f) ** 3))), p);
      if (f < 1) requestAnimationFrame(tic);
      else { Tavri.agulha.animando = false; posicionar(hhmm); }
    })(inicio);
  }

  /** O que mudou desde a última leitura entra no ar (ou falha) na frente da pessoa. */
  function virar(antes, depois) {
    const mudaram = depois.filter((p) => (p.status === "no-ar" || p.status === "falha") && antes.has(p.id) && antes.get(p.id) !== p.status);
    mudaram.forEach((p) => viraNoAr(p, p.status === "falha"));
    return mudaram.filter((p) => p.status === "no-ar").length;
  }

  Tavri.agulha = { animando: false, posicionar, observar: (el) => { observador.disconnect(); if (el) observador.observe(el); }, varrer, virar };
})(window.Tavri);
