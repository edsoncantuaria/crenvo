/* Crenvo — camadas flutuantes: popover ⓘ, menu, calendário, modais e aviso. Fecham com Esc e clique fora. */
window.Crenvo = window.Crenvo || {};
(function (Crenvo) {
  const t = Crenvo.t;
  let aberta = null;
  let travas = 0;

  /** Saída animada: a camada sai da árvore de acessibilidade na hora e do DOM depois de 140 ms. */
  Crenvo.retirar = function (el) {
    if (Crenvo.reduzMovimento()) { el.remove(); return; }
    el.inert = true;
    el.setAttribute("aria-hidden", "true");
    el.classList.add("saindo");
    setTimeout(() => el.remove(), 140);
  };

  /** Trava o `body` e torna inerte tudo fora das `camadas`. Devolve a função que desfaz. */
  Crenvo.isolar = function (...camadas) {
    const alvos = [...document.body.children].filter((el) => !camadas.includes(el) && !el.inert && !el.matches("script, .toasts, .menu, .pop"));
    alvos.forEach((el) => { el.inert = true; });
    travas += 1;
    document.body.classList.add("travado");
    let solto = false;
    return () => {
      if (solto) return;
      solto = true;
      alvos.forEach((el) => { el.inert = false; });
      travas -= 1;
      if (!travas) document.body.classList.remove("travado");
    };
  };

  function fechar() { if (aberta) { const { el, gatilho } = aberta; aberta = null; Crenvo.retirar(el); gatilho.setAttribute("aria-expanded", "false"); } }
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && aberta) { const g = aberta.gatilho; e.stopImmediatePropagation(); fechar(); g.focus(); } });
  document.addEventListener("pointerdown", (e) => { if (aberta && !aberta.el.contains(e.target) && !aberta.gatilho.contains(e.target)) fechar(); });

  function posicionar(el, gatilho, alinharDireita) {
    /* na barra superior fixa a camada acompanha a janela; no resto, o documento */
    const fixo = !!gatilho.closest(".cab, .topo-site, .entrada__topo");
    if (fixo) el.style.position = "fixed";
    document.body.appendChild(el);
    const r = gatilho.getBoundingClientRect();
    const largura = el.offsetWidth;
    const altura = el.offsetHeight;
    let x = alinharDireita ? r.right - largura : r.left;
    x = Math.max(8, Math.min(x, document.documentElement.clientWidth - largura - 8));
    let y = r.bottom + 6;
    if (y + altura > window.innerHeight - 8) y = r.top - altura - 6 >= 8 ? r.top - altura - 6 : Math.max(8, window.innerHeight - altura - 8);
    el.style.left = `${x + (fixo ? 0 : window.scrollX)}px`;
    el.style.top = `${y + (fixo ? 0 : window.scrollY)}px`;
  }
  function abrir(el, gatilho, direita) {
    if (aberta && aberta.gatilho === gatilho) { fechar(); return false; }
    fechar();
    posicionar(el, gatilho, direita);
    gatilho.setAttribute("aria-expanded", "true");
    aberta = { el, gatilho };
    return true;
  }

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
      el.setAttribute("aria-label", t("cal.titulo"));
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
          dias += `<button type="button" data-dia="${id}" ${fora ? "disabled" : ""} aria-pressed="${id === atual}" ${info.hoje ? 'aria-current="date"' : ""} aria-label="${info.longo}${info.hoje ? `, ${t("data.hoje")}` : ""}, ${q ? t("cal.posts", { n: q }) : t("cal.semPosts")}">${info.d}${q ? "<i></i>" : ""}</button>`;
        }
        const anterior = Crenvo.somarDias(primeiro, -1).slice(0, 7);
        const proximo = Crenvo.somarDias(primeiro, total).slice(0, 7);
        el.innerHTML = `<div class="cal__topo"><button type="button" class="icon-btn" data-mes="${anterior}" aria-label="${t("cal.mesAnterior")}" ${`${anterior}-31` < de ? "disabled" : ""}>${Crenvo.icone("esq")}</button><p class="cal__mes" aria-live="polite">${Crenvo.data.mes(primeiro)}</p><button type="button" class="icon-btn" data-mes="${proximo}" aria-label="${t("cal.mesProximo")}" ${`${proximo}-01` > ate ? "disabled" : ""}>${Crenvo.icone("dir")}</button></div><div class="cal__grade">${[0, 1, 2, 3, 4, 5, 6].map((n) => `<span aria-hidden="true">${Crenvo.data.inicial(Crenvo.somarDias("2026-01-04", n))}</span>`).join("")}${"<span></span>".repeat(Crenvo.diaInfo(primeiro).sem)}${dias}</div><p class="cal__legenda"><i></i> ${t("cal.legenda")}</p>`;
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
      b.setAttribute("aria-label", b.dataset.rotulo || t("comum.maisInfo"));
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

  /** Modal com cabeçalho, corpo (única área que rola) e rodapé; devolve o foco ao sair. */
  function abrirModal(marcacao, resolver, aoCancelar) {
    fechar();
    const antes = document.activeElement;
    const scrim = document.createElement("div");
    scrim.className = "scrim";
    scrim.innerHTML = marcacao;
    document.body.appendChild(scrim);
    const soltar = Crenvo.isolar(scrim);
    const sair = (valor) => {
      soltar();
      Crenvo.retirar(scrim);
      document.removeEventListener("keydown", teclas, true);
      if (antes && antes.focus) antes.focus();
      resolver(valor);
    };
    function teclas(e) { if (e.key === "Escape") { e.stopImmediatePropagation(); sair(aoCancelar); } }
    document.addEventListener("keydown", teclas, true);
    scrim.addEventListener("pointerdown", (e) => { if (e.target === scrim) sair(aoCancelar); });
    scrim.querySelector("[data-n]").addEventListener("click", () => sair(aoCancelar));
    return { scrim, sair };
  }

  /* modal próprio de confirmação (alertdialog) */
  Crenvo.confirmar = function ({ titulo, texto, confirmar, perigo }) {
    return new Promise((resolver) => {
      const { scrim, sair } = abrirModal(`<div class="modal" role="alertdialog" aria-modal="true" aria-labelledby="m-t" aria-describedby="m-d"><div class="modal__cab"><h2 id="m-t" class="h3">${Crenvo.esc(titulo)}</h2></div><div class="modal__corpo"><p id="m-d">${Crenvo.esc(texto)}</p></div><div class="modal__pe"><button type="button" class="btn" data-n>${t("comum.cancelar")}</button><button type="button" class="btn ${perigo ? "btn--perigo" : "btn--primary"}" data-s>${Crenvo.esc(confirmar)}</button></div></div>`, resolver, false);
      const sim = scrim.querySelector("[data-s]");
      const nao = scrim.querySelector("[data-n]");
      sim.addEventListener("click", () => sair(true));
      (perigo ? nao : sim).focus();
    });
  };

  /* modal próprio de novo cliente com foto/logo opcional da marca */
  Crenvo.pedirCliente = function () {
    return new Promise((resolver) => {
      let imagem = null;
      const { scrim, sair } = abrirModal(`<form class="modal" role="dialog" aria-modal="true" aria-labelledby="m-t" novalidate>
        <div class="modal__cab"><h2 id="m-t" class="h3">${t("cliente.novo")}</h2></div>
        <div class="modal__corpo">
          <div class="field">
            <label for="m-campo">${t("cliente.nomeNegocio")}</label>
            <input class="input" id="m-campo" maxlength="80" autocomplete="off" aria-describedby="m-erro">
            <p class="err" id="m-erro" hidden></p>
          </div>
          <div class="field">
            <span class="label">${t("cliente.foto")} <span class="hint">${t("cliente.opcional")}</span></span>
            <div class="marca-foto" id="m-foto-wrap">
              <span class="avatar avatar--g" id="m-avatar" aria-hidden="true">C</span>
              <input class="visually-hidden" type="file" id="m-arquivo" accept="image/*" tabindex="-1" aria-hidden="true">
              <button type="button" class="btn btn--mini" id="m-escolher">${Crenvo.icone("imagem")}${t("cliente.escolherFoto")}</button>
              <button type="button" class="link link--quiet" id="m-remover" hidden>${t("comum.remover")}</button>
            </div>
            <p class="err" id="m-foto-erro" hidden></p>
          </div>
        </div>
        <div class="modal__pe">
          <button type="button" class="btn" data-n>${t("comum.cancelar")}</button>
          <button type="submit" class="btn btn--primary">${t("cliente.criar")}</button>
        </div>
      </form>`, resolver, null);
      const campo = scrim.querySelector("#m-campo");
      const erro = scrim.querySelector("#m-erro");
      const fotoErro = scrim.querySelector("#m-foto-erro");
      const avatar = scrim.querySelector("#m-avatar");
      const arquivo = scrim.querySelector("#m-arquivo");
      const remover = scrim.querySelector("#m-remover");
      campo.addEventListener("input", () => {
        if (!imagem) avatar.textContent = (campo.value.trim().charAt(0) || "C").toUpperCase();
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
        avatar.textContent = (campo.value.trim().charAt(0) || "C").toUpperCase();
        remover.hidden = true;
      });
      scrim.querySelector("form").addEventListener("submit", (e) => {
        e.preventDefault();
        const nome = campo.value.trim();
        if (nome.length < 2) { Crenvo.erroCampo(erro, campo, t("campo.nome")); campo.focus(); return; }
        sair({ nome, imagem });
      });
      campo.focus();
    });
  };

  /** Aviso no canto inferior direito. Os de erro ficam até serem fechados. */
  Crenvo.aviso = function (texto, link, { erro = false } = {}) {
    let raiz = document.querySelector(".toasts");
    if (!raiz) { raiz = document.createElement("div"); raiz.className = "toasts"; raiz.setAttribute("role", "status"); raiz.setAttribute("aria-live", "polite"); document.body.appendChild(raiz); }
    const toast = document.createElement("div");
    toast.className = `toast ${erro ? "toast--erro" : ""}`;
    toast.innerHTML = `<span>${Crenvo.esc(texto)}</span>${link ? `<a href="${link.href}">${Crenvo.esc(link.rotulo)}</a>` : ""}${erro ? `<button type="button" class="toast__fechar" aria-label="${t("comum.fecharAviso")}">${Crenvo.icone("fechar")}</button>` : ""}`;
    raiz.appendChild(toast);
    if (erro) toast.querySelector(".toast__fechar").addEventListener("click", () => toast.remove());
    else setTimeout(() => toast.remove(), 5200);
  };

  document.addEventListener("DOMContentLoaded", () => Crenvo.iniciarInfo());
})(window.Crenvo);
