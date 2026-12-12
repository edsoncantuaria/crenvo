/* Tavri — camadas flutuantes: popover ⓘ, menu, calendário, modal próprio e aviso. Fecham com Esc e clique fora. */
window.Tavri = window.Tavri || {};
(function (Tavri) {
  /* fechar camadas flutuantes com Esc / clique fora */
  let aberta = null;
  function fechar() { if (aberta) { const { el, gatilho } = aberta; aberta = null; el.remove(); gatilho.setAttribute("aria-expanded", "false"); } }
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && aberta) { const g = aberta.gatilho; fechar(); g.focus(); } });
  document.addEventListener("pointerdown", (e) => { if (aberta && !aberta.el.contains(e.target) && !aberta.gatilho.contains(e.target)) fechar(); });
  function posicionar(el, gatilho, alinharDireita) {
    document.body.appendChild(el);
    const r = gatilho.getBoundingClientRect();
    const largura = el.offsetWidth;
    let x = alinharDireita ? r.right - largura : r.left;
    x = Math.max(8, Math.min(x, document.documentElement.clientWidth - largura - 8));
    let y = r.bottom + 6 + window.scrollY;
    if (r.bottom + el.offsetHeight + 12 > window.innerHeight && r.top > el.offsetHeight + 12) y = r.top - el.offsetHeight - 6 + window.scrollY;
    el.style.left = `${x + window.scrollX}px`;
    el.style.top = `${y}px`;
  }
  function abrir(el, gatilho, direita) {
    if (aberta && aberta.gatilho === gatilho) { fechar(); return false; }
    fechar();
    posicionar(el, gatilho, direita);
    gatilho.setAttribute("aria-expanded", "true");
    aberta = { el, gatilho };
    return true;
  }

  /* calendário do mês: dias com posts levam um ponto; as setas andam de mês dentro da janela do servidor */
  Tavri.calendario = function (gatilho, { valor, contagem, aoEscolher }) {
    gatilho.setAttribute("aria-haspopup", "dialog");
    gatilho.setAttribute("aria-expanded", "false");
    gatilho.addEventListener("click", () => {
      const atual = valor();
      let mes = atual.slice(0, 7);
      const el = document.createElement("div");
      el.className = "pop cal";
      el.setAttribute("role", "dialog");
      el.setAttribute("aria-label", "Escolher o dia da escaleta");
      const desenhar = () => {
        const primeiro = `${mes}-01`;
        const total = new Date(Date.UTC(Number(mes.slice(0, 4)), Number(mes.slice(5, 7)), 0)).getUTCDate();
        const { de, ate } = Tavri.store.estado.janela;
        let dias = "";
        for (let n = 0; n < total; n++) {
          const id = Tavri.somarDias(primeiro, n);
          const info = Tavri.diaInfo(id);
          const q = contagem(id);
          const fora = id < de || id > ate;
          dias += `<button type="button" data-dia="${id}" ${fora ? "disabled" : ""} aria-pressed="${id === atual}" ${info.hoje ? 'aria-current="date"' : ""} aria-label="${info.longo}${info.hoje ? ", hoje" : ""}, ${q ? Tavri.sozinho(q, "post", "posts") : "sem posts"}">${info.d}${q ? "<i></i>" : ""}</button>`;
        }
        const anterior = Tavri.somarDias(primeiro, -1).slice(0, 7);
        const proximo = Tavri.somarDias(primeiro, total).slice(0, 7);
        el.innerHTML = `<div class="cal__topo"><button type="button" class="icon-btn" data-mes="${anterior}" aria-label="Mês anterior" ${`${anterior}-31` < de ? "disabled" : ""}>${Tavri.icone("esq")}</button><p class="cal__mes" aria-live="polite">${Tavri.nomeDoMes(primeiro)}</p><button type="button" class="icon-btn" data-mes="${proximo}" aria-label="Próximo mês" ${`${proximo}-01` > ate ? "disabled" : ""}>${Tavri.icone("dir")}</button></div><div class="cal__grade">${["D", "S", "T", "Q", "Q", "S", "S"].map((l) => `<span aria-hidden="true">${l}</span>`).join("")}${"<span></span>".repeat(Tavri.diaInfo(primeiro).sem)}${dias}</div><p class="cal__legenda"><i></i> dia com posts</p>`;
      };
      desenhar();
      if (abrir(el, gatilho, true)) (el.querySelector('[aria-pressed="true"]') || el.querySelector("[data-dia]:not([disabled])")).focus();
      el.addEventListener("click", (e) => {
        const m = e.target.closest("[data-mes]");
        if (m) { mes = m.dataset.mes; desenhar(); return; }
        const b = e.target.closest("[data-dia]");
        if (b) { fechar(); gatilho.focus(); aoEscolher(b.dataset.dia); }
      });
    });
  };

  /* popover ⓘ: <button class="info" data-info="texto"> */
  Tavri.iniciarInfo = function (raiz) {
    (raiz || document).querySelectorAll("button[data-info]").forEach((b) => {
      if (b.dataset.pronto) return;
      b.dataset.pronto = "1";
      b.type = "button";
      b.innerHTML = "<i>i</i>";
      b.classList.add("info");
      b.setAttribute("aria-expanded", "false");
      b.setAttribute("aria-label", b.dataset.rotulo || "Mais informações");
      b.addEventListener("click", () => {
        const el = document.createElement("div");
        el.className = "pop";
        el.setAttribute("role", "note");
        el.textContent = b.dataset.info;
        abrir(el, b, false);
      });
    });
  };

  /* menu ⋯ : itens { rotulo, icone, perigo, marcado, acao }; `itens` pode ser uma função (lida a cada abertura) */
  Tavri.menu = function (gatilho, itens) {
    gatilho.setAttribute("aria-haspopup", "menu");
    gatilho.setAttribute("aria-expanded", "false");
    gatilho.addEventListener("click", () => {
      const el = document.createElement("div");
      el.className = "menu";
      el.setAttribute("role", "menu");
      (typeof itens === "function" ? itens() : itens).forEach((it) => {
        if (it === "-") { el.appendChild(document.createElement("hr")); return; }
        const b = document.createElement("button");
        b.type = "button";
        b.setAttribute("role", "menuitem");
        if (it.perigo) b.className = "perigo";
        if (it.marcado !== undefined) { b.setAttribute("role", "menuitemradio"); b.setAttribute("aria-checked", String(it.marcado)); }
        b.innerHTML = `${Tavri.icone(it.marcado === undefined ? it.icone || "seta" : it.marcado ? "check" : "vazio")}<span>${Tavri.esc(it.rotulo)}</span>`;
        b.addEventListener("click", () => { fechar(); it.acao(); });
        el.appendChild(b);
      });
      if (abrir(el, gatilho, true)) el.querySelector("button").focus();
    });
  };

  /* modal próprio (alertdialog) — substitui alert/confirm/prompt */
  Tavri.confirmar = function ({ titulo, texto, confirmar, perigo }) {
    return new Promise((resolver) => {
      fechar();
      const antes = document.activeElement;
      const scrim = document.createElement("div");
      scrim.className = "scrim";
      scrim.innerHTML = `<div class="modal ${perigo ? "modal--perigo" : ""}" role="alertdialog" aria-modal="true" aria-labelledby="m-t" aria-describedby="m-d"><h2 id="m-t" class="h3">${Tavri.esc(titulo)}</h2><p id="m-d">${Tavri.esc(texto)}</p><div class="acoes"><button type="button" class="btn" data-n>Cancelar</button><button type="button" class="btn ${perigo ? "btn--danger-solid" : "btn--primary"}" data-s>${Tavri.esc(confirmar)}</button></div></div>`;
      document.body.appendChild(scrim);
      const sim = scrim.querySelector("[data-s]");
      const nao = scrim.querySelector("[data-n]");
      const sair = (valor) => { scrim.remove(); document.removeEventListener("keydown", teclas, true); if (antes && antes.focus) antes.focus(); resolver(valor); };
      function teclas(e) {
        if (e.key === "Escape") { e.stopPropagation(); sair(false); }
        if (e.key === "Tab") { const f = [nao, sim]; const i = f.indexOf(document.activeElement); e.preventDefault(); f[(i + (e.shiftKey ? -1 : 1) + 2) % 2].focus(); }
      }
      document.addEventListener("keydown", teclas, true);
      nao.addEventListener("click", () => sair(false));
      sim.addEventListener("click", () => sair(true));
      scrim.addEventListener("pointerdown", (e) => { if (e.target === scrim) sair(false); });
      (perigo ? nao : sim).focus();
    });
  };

  Tavri.aviso = function (texto, link) {
    let raiz = document.querySelector(".toasts");
    if (!raiz) { raiz = document.createElement("div"); raiz.className = "toasts"; raiz.setAttribute("role", "status"); raiz.setAttribute("aria-live", "polite"); document.body.appendChild(raiz); }
    const t = document.createElement("div");
    t.className = "toast";
    t.innerHTML = `<span>${Tavri.esc(texto)}</span>${link ? `<a href="${link.href}">${Tavri.esc(link.rotulo)}</a>` : ""}`;
    raiz.appendChild(t);
    setTimeout(() => t.remove(), 5200);
  };

  document.addEventListener("DOMContentLoaded", () => Tavri.iniciarInfo());

  /* modal próprio com um campo de texto (novo cliente, por exemplo); resolve com o texto ou null */
  Tavri.pedirTexto = function ({ titulo, rotulo, confirmar, valida }) {
    return new Promise((resolver) => {
      fechar();
      const antes = document.activeElement;
      const scrim = document.createElement("div");
      scrim.className = "scrim";
      scrim.innerHTML = `<form class="modal" role="dialog" aria-modal="true" aria-labelledby="m-t" novalidate><h2 id="m-t" class="h3">${Tavri.esc(titulo)}</h2><div class="field"><label for="m-campo">${Tavri.esc(rotulo)}</label><input class="input" id="m-campo" maxlength="80" autocomplete="off" aria-describedby="m-erro"><p class="err" id="m-erro" hidden></p></div><div class="acoes"><button type="button" class="btn" data-n>Cancelar</button><button type="submit" class="btn btn--primary">${Tavri.esc(confirmar)}</button></div></form>`;
      document.body.appendChild(scrim);
      const campo = scrim.querySelector("#m-campo");
      const erro = scrim.querySelector("#m-erro");
      const sair = (valor) => { scrim.remove(); document.removeEventListener("keydown", teclas, true); if (antes && antes.focus) antes.focus(); resolver(valor); };
      function teclas(e) { if (e.key === "Escape") { e.stopPropagation(); sair(null); } }
      document.addEventListener("keydown", teclas, true);
      scrim.querySelector("[data-n]").addEventListener("click", () => sair(null));
      scrim.addEventListener("pointerdown", (e) => { if (e.target === scrim) sair(null); });
      scrim.querySelector("form").addEventListener("submit", (e) => {
        e.preventDefault();
        const texto = campo.value.trim();
        const problema = valida(texto);
        erro.hidden = !problema;
        erro.textContent = problema || "";
        if (problema) { campo.setAttribute("aria-invalid", "true"); campo.focus(); return; }
        sair(texto);
      });
      campo.focus();
    });
  };
})(window.Tavri);
