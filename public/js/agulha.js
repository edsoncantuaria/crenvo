/* Dial — agulha da escaleta: mede onde as faixas estão, posiciona a agulha pelo horário e anima o relógio da demonstração. */
window.Dial = window.Dial || {};
(function (Dial) {
  const PASSA = 10; // minutos que a agulha leva para atravessar uma faixa depois do horário dela
  const $ = (s) => document.querySelector(s);

  /** Pontos (minuto, y) da agulha: dentro de uma faixa só depois do horário dela, entre faixas pelo vão. */
  function pontos() {
    const regua = $(".regua");
    const faixas = regua ? [...regua.querySelectorAll(".slot:not([hidden])")] : [];
    if (!faixas.length) return [];
    const base = regua.getBoundingClientRect().top;
    const vao = parseFloat(getComputedStyle(regua).getPropertyValue("--vao")); // o espaço entre faixas é onde a agulha anda
    const a = faixas.map((s) => { const r = s.querySelector(".faixa").getBoundingClientRect(); return { t: Dial.min(s.dataset.hora), topo: r.top - base, fim: r.bottom - base }; });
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
    a.style.transform = `translateY(${yDe(Dial.min(hhmm), p)}px)`;
    $("#agulha-hora").textContent = hhmm;
  }

  const observador = new ResizeObserver(() => { if (!Dial.agulha.animando) posicionar(Dial.store.estado.relogio); });
  const proximaFaixa = () => {
    const { posts, hoje, relogio } = Dial.store.estado;
    return posts.filter((p) => p.dia === hoje && p.status === "grade" && Dial.min(p.hora) > Dial.min(relogio)).sort((a, b) => a.hora.localeCompare(b.hora))[0];
  };

  function voarParaMural(el) {
    const alvo = [...document.querySelectorAll("[data-conta]")].find((x) => x.offsetParent);
    if (!alvo || !el.offsetParent || Dial.reduzMovimento()) return;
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
    el.querySelector(".status").className = `status status--${Dial.STATUS[novo].classe}`;
    el.querySelector(".status").textContent = Dial.STATUS[novo].rotulo;
    if (!falhou) voarParaMural(el);
  }

  /** Faz a agulha andar de `de` até `para` (minutos) e vira cada post em `passam` quando ela cruza o horário dele. */
  function animar(de, para, passam, aoTerminar) {
    const final = Dial.hhmm(para);
    const terminar = () => { posicionar(final); aoTerminar(); };
    if (Dial.reduzMovimento()) { passam.forEach(({ post, falhou }) => viraNoAr(post, falhou)); terminar(); return; }
    $("#agulha").scrollIntoView({ block: "center" });
    const p = pontos();
    const dur = Math.min(2600, Math.max(1100, (para - de) * 14));
    const inicio = performance.now();
    (function tic(t) {
      const f = Math.min(1, (t - inicio) / dur);
      posicionar(Dial.hhmm(Math.round(de + (para - de) * f)), p);
      if (f < 1) requestAnimationFrame(tic);
    })(inicio);
    passam.forEach((x) => setTimeout(() => viraNoAr(x.post, x.falhou), dur * ((Dial.min(x.post.hora) - de) / (para - de))));
    setTimeout(terminar, dur + 60);
  }

  /** Botão "Avançar até HH:MM" do relógio simulado (só clientes de demonstração). `aoMudar` repinta a escaleta. */
  function ligarRelogioDemo({ irParaHoje, aoMudar }) {
    const botao = $("#avancar");
    const rotular = () => {
      const prox = proximaFaixa();
      botao.disabled = Dial.agulha.animando || !prox;
      botao.textContent = prox ? `Avançar até as ${prox.hora}` : "Sem mais posts hoje";
      $("#agora").textContent = Dial.store.estado.relogio;
    };
    botao.addEventListener("click", async () => {
      const alvo = proximaFaixa();
      if (!alvo || Dial.agulha.animando) return;
      if (!(await irParaHoje())) return;
      const de = Dial.min(Dial.store.estado.relogio);
      const para = Dial.min(alvo.hora) + PASSA;
      Dial.agulha.animando = true;
      rotular();
      let resposta;
      try { resposta = await Dial.store.avancar(Dial.hhmm(para)); } catch (erro) { Dial.agulha.animando = false; rotular(); Dial.aviso(Dial.mensagemDe(erro)); return; }
      const passam = resposta.publicados.map((id) => ({ post: Dial.store.post(id), falhou: false })).concat(resposta.falharam.map((id) => ({ post: Dial.store.post(id), falhou: true })));
      animar(de, para, passam, async () => {
        await Dial.store.recarregar();
        Dial.agulha.animando = false;
        aoMudar();
        Dial.atualizarConta(true);
        Dial.aviso(`${Dial.sozinho(passam.length, "post entrou", "posts entraram")} no ar na demo às ${alvo.hora}.`, { href: "mural.html", rotulo: "Ver mural" });
      });
    });
    return rotular;
  }

  Dial.agulha = { animando: false, posicionar, observar: (el) => { observador.disconnect(); if (el) observador.observe(el); }, ligarRelogioDemo, proximaFaixa, PASSA };
})(window.Dial);
