/* Tavri — casca das telas: marca, topo fixo com cliente e navegação, contador do mural. */
window.Tavri = window.Tavri || {};
(function (Tavri) {
  /** Marca e ícones declarados no HTML (data-marca, data-icone). Vale também para as telas públicas. */
  Tavri.marcar = function () {
    document.querySelectorAll("[data-icone]").forEach((el) => { el.innerHTML = Tavri.icone(el.dataset.icone); });
    document.querySelectorAll("[data-marca]").forEach((el) => {
      el.innerHTML = `${Tavri.marca}<span>Tavri</span>`;
      el.setAttribute("aria-label", "Tavri, página inicial");
    });
  };

  /** Mostra (ou limpa) o erro de um campo e marca `aria-invalid` no controle. */
  Tavri.erroCampo = function (erro, controle, texto) {
    erro.hidden = !texto;
    erro.innerHTML = texto ? `${Tavri.icone("alerta")}<span>${texto}</span>` : "";
    if (!controle) return;
    if (texto) controle.setAttribute("aria-invalid", "true");
    else controle.removeAttribute("aria-invalid");
  };

  function seletorDeCliente() {
    const { clientes, ativo } = Tavri.store;
    const botao = document.createElement("button");
    botao.type = "button";
    botao.className = "cliente";
    botao.setAttribute("aria-label", `Trocar de cliente. Atual: ${ativo.nome}`);
    botao.title = ativo.nome;
    botao.innerHTML = `<span>${Tavri.esc(ativo.nome)}</span>${Tavri.icone("baixo")}`;
    Tavri.menu(botao, () => clientes.map((c) => ({
      rotulo: c.nome,
      marcado: c.id === ativo.id,
      acao: () => { if (c.id !== ativo.id) { Tavri.store.trocarCliente(c.id); location.reload(); } },
    })).concat(["-", { rotulo: "Novo cliente…", icone: "mais", acao: novoCliente }]));
    return botao;
  }
  async function novoCliente() {
    const nome = await Tavri.pedirTexto({
      titulo: "Novo cliente",
      rotulo: "Nome do negócio",
      confirmar: "Criar cliente",
      valida: (t) => (t.length < 2 ? "Diga o nome do negócio." : ""),
    });
    if (!nome) return;
    try {
      await Tavri.store.novoCliente(nome);
      location.href = "escaleta.html";
    } catch (erro) {
      Tavri.aviso(Tavri.mensagemDe(erro));
    }
  }

  /** Na barra de baixo (celular), "Brief" vira o botão "Novo post": a ação principal sempre à mão, sem cobrir linhas. */
  function navegacao(ativa, base) {
    const item = (id, href, texto, extra) => `<a href="${href}" ${ativa === id ? 'aria-current="page"' : ""}>${texto}${extra || ""}</a>`;
    const n = Tavri.store.noArHoje();
    const escaleta = item("escaleta", "escaleta.html", "Escaleta");
    const mural = item("mural", "mural.html", "Mural", ` <span class="conta" data-conta aria-label="${n} no ar hoje">${n}</span>`);
    if (!base) return `${escaleta}${item("brief", "brief.html", "Brief")}${mural}`;
    return `${escaleta}${mural}<a class="nav__novo" href="brief.html" ${ativa === "brief" ? 'aria-current="page"' : ""}>${Tavri.icone("mais")}Novo post</a>`;
  }

  /** Mantém `--topo-h` igual à altura real do topo fixo: a gaveta, a barra compacta e o rolar usam essa medida. */
  function medirTopo(topo) {
    const aplicar = () => document.documentElement.style.setProperty("--topo-h", `${topo.offsetHeight}px`);
    aplicar();
    new ResizeObserver(aplicar).observe(topo);
  }

  /** Carrega o estado do servidor e monta o topo e a navegação da tela `ativa`. */
  Tavri.montar = async function (ativa) {
    Tavri.marcar();
    await Tavri.store.iniciar();
    const mast = document.querySelector(".mast");
    mast.innerHTML = `<div class="mast__in"><a class="brand" data-marca href="escaleta.html"></a><span data-cliente></span><nav class="nav--topo" aria-label="Seções (topo)">${navegacao(ativa)}</nav><div class="mast__fim"><a class="conta-link" href="conta.html" ${ativa === "conta" ? 'aria-current="page"' : ""}>${Tavri.icone("conta")}<span>Conta</span></a></div></div>`;
    Tavri.marcar();
    mast.querySelector("[data-cliente]").replaceWith(seletorDeCliente());
    const raiz = document.getElementById("nav-raiz");
    if (raiz) raiz.innerHTML = `<nav class="nav" aria-label="Seções">${navegacao(ativa, true)}</nav>`;
    document.querySelectorAll("[data-negocio]").forEach((el) => { el.textContent = Tavri.store.ativo.nome; });
    const topo = document.getElementById("topo-fixo");
    medirTopo(topo);
    Tavri.iniciarInfo();
  };

  /** Falha ao carregar a tela: mensagem honesta e uma saída (nada foi perdido nem publicado). */
  Tavri.erroDeCarga = function (erro) {
    const raiz = document.querySelector(".conteudo") || document.body;
    const motivo = erro && erro.codigo === "sem_conexao" ? "A conexão caiu antes da resposta." : "O servidor não respondeu como esperado.";
    raiz.innerHTML = `<div class="vazio" role="alert"><h2 class="h3">Não foi possível carregar esta tela</h2><p>${motivo} Seus posts estão salvos; nada foi perdido nem publicado.</p><button class="btn btn--primary" type="button" data-recarregar>Tentar de novo</button></div>`;
    raiz.querySelector("[data-recarregar]").addEventListener("click", () => location.reload());
  };

  Tavri.atualizarConta = function (animar) {
    const n = Tavri.store.noArHoje();
    document.querySelectorAll("[data-conta]").forEach((el) => {
      el.textContent = n;
      el.setAttribute("aria-label", `${n} no ar hoje`);
      if (animar) { el.classList.remove("bump"); void el.offsetWidth; el.classList.add("bump"); }
    });
  };
})(window.Tavri);
