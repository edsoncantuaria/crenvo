/* Crenvo — camadas flutuantes: popover ⓘ, menu, calendário, tooltip próprio, modais e aviso. Fecham com Esc e clique fora. */
window.Crenvo = window.Crenvo || {};
(function (Crenvo) {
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

  /* Chevron de estado com morph de mola (reduced-motion troca direto). */
  Crenvo.morphChevron = function (botao, seta, tamanho = 16, espessura = 2.2) {
    if (!botao || !seta) return;
    seta.innerHTML = `<svg width="${tamanho}" height="${tamanho}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${espessura}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>`;
    const caminho = seta.querySelector("path");
    let t = botao.getAttribute("aria-expanded") === "true" ? 1 : 0;
    let velocidade = 0;
    let quadro = 0;
    const pintar = () => { caminho.setAttribute("d", `m6 ${9 + 6 * t} 6 ${6 - 12 * t} 6 ${12 * t - 6}`); };
    pintar();
    new MutationObserver(() => {
      const alvo = botao.getAttribute("aria-expanded") === "true" ? 1 : 0;
      cancelAnimationFrame(quadro);
      if (Crenvo.reduzMovimento()) { t = alvo; velocidade = 0; pintar(); return; }
      let anterior = performance.now();
      const passo = (agora) => {
        const dt = Math.min(0.032, (agora - anterior) / 1000);
        anterior = agora;
        velocidade += (320 * (alvo - t) - 26 * velocidade) * dt;
        t += velocidade * dt;
        pintar();
        if (Math.abs(alvo - t) > 0.001 || Math.abs(velocidade) > 0.01) quadro = requestAnimationFrame(passo);
        else { t = alvo; velocidade = 0; pintar(); }
      };
      quadro = requestAnimationFrame(passo);
    }).observe(botao, { attributes: true, attributeFilter: ["aria-expanded"] });
  };

  /* Tooltip próprio (substitui title= nativo). */
  let dicaEl = null;
  function esconderDica() { if (dicaEl) { dicaEl.remove(); dicaEl = null; } }
  function mostrarDica(alvo) {
    esconderDica();
    const texto = alvo.dataset.tip;
    if (!texto) return;
    if (alvo.dataset.tipSoColapsada === "1" && !document.body.classList.contains("sb-colapsada")) return;
    dicaEl = document.createElement("div");
    dicaEl.className = "dica-flutuante";
    dicaEl.setAttribute("role", "tooltip");
    dicaEl.textContent = texto;
    document.body.appendChild(dicaEl);
    const r = alvo.getBoundingClientRect();
    const x = Math.min(window.innerWidth - dicaEl.offsetWidth - 8, r.right + 10);
    const y = Math.max(8, Math.min(window.innerHeight - dicaEl.offsetHeight - 8, r.top + (r.height - dicaEl.offsetHeight) / 2));
    dicaEl.style.left = `${x}px`;
    dicaEl.style.top = `${y}px`;
  }
  Crenvo.iniciarTooltips = function (raiz) {
    (raiz || document).querySelectorAll("[data-tip]").forEach((el) => {
      if (el.dataset.tipPronto) return;
      el.dataset.tipPronto = "1";
      el.addEventListener("mouseenter", () => mostrarDica(el));
      el.addEventListener("mouseleave", esconderDica);
      el.addEventListener("focus", () => mostrarDica(el));
      el.addEventListener("blur", esconderDica);
      el.addEventListener("click", esconderDica);
    });
  };

  /* calendário próprio */
  Crenvo.calendario = function (gatilho, { valor, contagem, aoEscolher }) {
    gatilho.setAttribute("aria-haspopup", "dialog");
    gatilho.setAttribute("aria-expanded", "false");
    gatilho.addEventListener("click", () => {
      const atual = valor();
      let mes = atual.slice(0, 7);
      const el = document.createElement("div");
      el.className = "pop cal";
      el.setAttribute("role", "dialog");
      el.setAttribute("aria-label", "Escolher o dia da agenda");
      const desenhar = () => {
        const primeiro = `${mes}-01`;
        const total = new Date(Date.UTC(Number(mes.slice(0, 4)), Number(mes.slice(5, 7)), 0)).getUTCDate();
        const { de, ate } = Crenvo.store.estado.janela;
        let dias = "";
        for (let n = 0; n < total; n++) {
          const id = Crenvo.somarDias(primeiro, n);
          const info = Crenvo.diaInfo(id);
          const q = contagem(id);
          const fora = id < de || id > ate;
          dias += `<button type="button" data-dia="${id}" ${fora ? "disabled" : ""} aria-pressed="${id === atual}" ${info.hoje ? 'aria-current="date"' : ""} aria-label="${info.longo}${info.hoje ? ", hoje" : ""}, ${q ? Crenvo.sozinho(q, "post", "posts") : "sem posts"}">${info.d}${q ? "<i></i>" : ""}</button>`;
        }
        const anterior = Crenvo.somarDias(primeiro, -1).slice(0, 7);
        const proximo = Crenvo.somarDias(primeiro, total).slice(0, 7);
        el.innerHTML = `<div class="cal__topo"><button type="button" class="icon-btn" data-mes="${anterior}" aria-label="Mês anterior" ${`${anterior}-31` < de ? "disabled" : ""}>${Crenvo.icone("esq")}</button><p class="cal__mes" aria-live="polite">${Crenvo.nomeDoMes(primeiro)}</p><button type="button" class="icon-btn" data-mes="${proximo}" aria-label="Próximo mês" ${`${proximo}-01` > ate ? "disabled" : ""}>${Crenvo.icone("dir")}</button></div><div class="cal__grade">${["D", "S", "T", "Q", "Q", "S", "S"].map((l) => `<span aria-hidden="true">${l}</span>`).join("")}${"<span></span>".repeat(Crenvo.diaInfo(primeiro).sem)}${dias}</div><p class="cal__legenda"><i></i> dia com posts</p>`;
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

  /* popover ⓘ */
  Crenvo.iniciarInfo = function (raiz) {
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

  /* menu próprio */
  Crenvo.menu = function (gatilho, itens) {
    gatilho.setAttribute("aria-haspopup", "menu");
    gatilho.setAttribute("aria-expanded", "false");
    gatilho.addEventListener("click", () => {
      esconderDica();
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
        const prefixo = it.avatarHtml || Crenvo.icone(it.marcado === undefined ? it.icone || "seta" : it.marcado ? "check" : "vazio");
        b.innerHTML = `${prefixo}<span>${Crenvo.esc(it.rotulo)}</span>`;
        b.addEventListener("click", () => { fechar(); it.acao(); });
        el.appendChild(b);
      });
      if (abrir(el, gatilho, true)) {
        const primeiro = el.querySelector("button");
        if (primeiro) primeiro.focus();
      }
    });
  };

  /* modal próprio de confirmação (alertdialog) */
  Crenvo.confirmar = function ({ titulo, texto, confirmar, perigo }) {
    return new Promise((resolver) => {
      fechar();
      const antes = document.activeElement;
      const scrim = document.createElement("div");
      scrim.className = "scrim";
      scrim.innerHTML = `<div class="modal ${perigo ? "modal--perigo" : ""}" role="alertdialog" aria-modal="true" aria-labelledby="m-t" aria-describedby="m-d"><h2 id="m-t" class="h3">${Crenvo.esc(titulo)}</h2><p id="m-d">${Crenvo.esc(texto)}</p><div class="acoes"><button type="button" class="btn" data-n>Cancelar</button><button type="button" class="btn ${perigo ? "btn--danger-solid" : "btn--primary"}" data-s>${Crenvo.esc(confirmar)}</button></div></div>`;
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

  /* modal próprio de novo cliente com foto/logo opcional da marca */
  Crenvo.pedirCliente = function () {
    return new Promise((resolver) => {
      fechar();
      const antes = document.activeElement;
      let imagem = null;
      const scrim = document.createElement("div");
      scrim.className = "scrim";
      scrim.innerHTML = `<form class="modal" role="dialog" aria-modal="true" aria-labelledby="m-t" novalidate>
        <h2 id="m-t" class="h3">Novo cliente</h2>
        <div class="field">
          <label for="m-campo">Nome do negócio</label>
          <input class="input" id="m-campo" maxlength="80" autocomplete="off" aria-describedby="m-erro">
          <p class="err" id="m-erro" hidden></p>
        </div>
        <div class="field">
          <span class="label">Foto ou logo da marca <span class="hint">· opcional</span></span>
          <div class="marca-foto" id="m-foto-wrap">
            <span class="avatar avatar--claro avatar--g" id="m-avatar" aria-hidden="true">M</span>
            <input class="visually-hidden" type="file" id="m-arquivo" accept="image/*" tabindex="-1" aria-hidden="true">
            <button type="button" class="btn btn--mini" id="m-escolher">${Crenvo.icone("imagem")}Escolher foto</button>
            <button type="button" class="link link--quiet" id="m-remover" hidden>Remover</button>
          </div>
          <p class="err" id="m-foto-erro" hidden></p>
        </div>
        <div class="acoes">
          <button type="button" class="btn" data-n>Cancelar</button>
          <button type="submit" class="btn btn--primary">Criar cliente</button>
        </div>
      </form>`;
      document.body.appendChild(scrim);
      const campo = scrim.querySelector("#m-campo");
      const erro = scrim.querySelector("#m-erro");
      const fotoErro = scrim.querySelector("#m-foto-erro");
      const avatar = scrim.querySelector("#m-avatar");
      const arquivo = scrim.querySelector("#m-arquivo");
      const remover = scrim.querySelector("#m-remover");
      const sair = (valor) => { scrim.remove(); document.removeEventListener("keydown", teclas, true); if (antes && antes.focus) antes.focus(); resolver(valor); };
      function teclas(e) { if (e.key === "Escape") { e.stopPropagation(); sair(null); } }
      document.addEventListener("keydown", teclas, true);
      scrim.querySelector("[data-n]").addEventListener("click", () => sair(null));
      scrim.addEventListener("pointerdown", (e) => { if (e.target === scrim) sair(null); });
      campo.addEventListener("input", () => {
        if (!imagem) avatar.textContent = (campo.value.trim().charAt(0) || "M").toUpperCase();
        Crenvo.erroCampo(erro, campo, "");
      });
      scrim.querySelector("#m-escolher").addEventListener("click", () => arquivo.click());
      arquivo.addEventListener("change", async () => {
        const f = arquivo.files && arquivo.files[0];
        if (!f || !Crenvo.reduzirImagem) return;
        try {
          const red = await Crenvo.reduzirImagem(f);
          imagem = { nome: red.nome, dataUrl: red.url };
          avatar.innerHTML = `<img src="${red.url}" alt="">`;
          remover.hidden = false;
          Crenvo.erroCampo(fotoErro, null, "");
        } catch (err) {
          Crenvo.erroCampo(fotoErro, null, err.message);
        }
      });
      remover.addEventListener("click", () => {
        imagem = null;
        arquivo.value = "";
        avatar.textContent = (campo.value.trim().charAt(0) || "M").toUpperCase();
        remover.hidden = true;
      });
      scrim.querySelector("form").addEventListener("submit", (e) => {
        e.preventDefault();
        const nome = campo.value.trim();
        if (nome.length < 2) { Crenvo.erroCampo(erro, campo, "Diga o nome do negócio."); campo.focus(); return; }
        sair({ nome, imagem });
      });
      campo.focus();
    });
  };

  Crenvo.aviso = function (texto, link) {
    let raiz = document.querySelector(".toasts");
    if (!raiz) { raiz = document.createElement("div"); raiz.className = "toasts"; raiz.setAttribute("role", "status"); raiz.setAttribute("aria-live", "polite"); document.body.appendChild(raiz); }
    const t = document.createElement("div");
    t.className = "toast";
    t.innerHTML = `<span>${Crenvo.esc(texto)}</span>${link ? `<a href="${link.href}">${Crenvo.esc(link.rotulo)}</a>` : ""}`;
    raiz.appendChild(t);
    setTimeout(() => t.remove(), 5200);
  };

  document.addEventListener("DOMContentLoaded", () => { Crenvo.iniciarInfo(); Crenvo.iniciarTooltips(); });
})(window.Crenvo);
