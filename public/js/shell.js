/* Dial — casca das telas: marca, topo fixo com cliente e navegação, contador do mural. */
window.Dial = window.Dial || {};
(function (Dial) {
  /** Marca e ícones declarados no HTML (data-marca, data-icone). Vale também para as telas públicas. */
  Dial.marcar = function () {
    document.querySelectorAll("[data-icone]").forEach((el) => { el.innerHTML = Dial.icone(el.dataset.icone); });
    document.querySelectorAll("[data-marca]").forEach((el) => {
      el.innerHTML = `${Dial.marca}<span>Dial</span>`;
      el.setAttribute("aria-label", "Dial, página inicial");
    });
  };

  /** Mostra (ou limpa) o erro de um campo e marca `aria-invalid` no controle. */
  Dial.erroCampo = function (erro, controle, texto) {
    erro.hidden = !texto;
    erro.innerHTML = texto ? `${Dial.icone("alerta")}<span>${texto}</span>` : "";
    if (!controle) return;
    if (texto) controle.setAttribute("aria-invalid", "true");
    else controle.removeAttribute("aria-invalid");
  };

  function seletorDeCliente() {
    const { clientes, ativo } = Dial.store;
    const botao = document.createElement("button");
    botao.type = "button";
    botao.className = "cliente";
    botao.setAttribute("aria-label", `Trocar de cliente. Atual: ${ativo.nome}`);
    botao.title = ativo.nome;
    botao.innerHTML = `<span>${Dial.esc(ativo.nome)}</span>${Dial.icone("baixo")}`;
    Dial.menu(botao, () => clientes.map((c) => ({
      rotulo: c.nome,
      marcado: c.id === ativo.id,
      acao: () => { if (c.id !== ativo.id) { Dial.store.trocarCliente(c.id); location.reload(); } },
    })).concat(["-", { rotulo: "Novo cliente…", icone: "mais", acao: novoCliente }]));
    return botao;
  }
  async function novoCliente() {
    const nome = await Dial.pedirTexto({
      titulo: "Novo cliente",
      rotulo: "Nome do negócio",
      confirmar: "Criar cliente",
      valida: (t) => (t.length < 2 ? "Diga o nome do negócio." : ""),
    });
    if (!nome) return;
    try {
      await Dial.store.novoCliente(nome);
      location.href = "escaleta.html";
    } catch (erro) {
      Dial.aviso(Dial.mensagemDe(erro));
    }
  }

  /** Na barra de baixo (celular), "Brief" vira o botão "Novo brief": a ação principal sempre à mão, sem cobrir cartões. */
  function navegacao(ativa, base) {
    const item = (id, href, texto, extra) => `<a href="${href}" ${ativa === id ? 'aria-current="page"' : ""}>${texto}${extra || ""}</a>`;
    const n = Dial.store.noArHoje();
    const escaleta = item("escaleta", "escaleta.html", "Escaleta");
    const mural = item("mural", "mural.html", "Mural", ` <b class="conta" data-conta aria-label="${n} no ar hoje">${n}</b>`);
    if (!base) return `${escaleta}${item("brief", "brief.html", "Brief")}${mural}`;
    return `${escaleta}${mural}<a class="nav__novo" href="brief.html" ${ativa === "brief" ? 'aria-current="page"' : ""}>${Dial.icone("mais")}Novo brief</a>`;
  }

  /** Fora da escaleta o aviso de demonstração continua no topo, com o mesmo relógio simulado. */
  function faixaDemo(topo) {
    if (!Dial.store.ativo.demo || topo.querySelector(".faixa-demo")) return;
    topo.insertAdjacentHTML("afterbegin", `<div class="faixa-demo" role="region" aria-label="Modo demonstração"><p class="faixa-demo__info"><span class="faixa-demo__selo">Demo</span><span class="faixa-demo__rot">Relógio simulado</span><span class="num faixa-demo__hora">${Dial.store.estado.relogio}</span><button data-info="Este cliente é de demonstração: os dados são fictícios e o relógio é simulado. Você avança o relógio pela escaleta." data-rotulo="Sobre o modo demonstração"></button></p></div>`);
  }

  /** Mantém `--topo-h` igual à altura real do topo fixo: a gaveta, a barra compacta e o rolar usam essa medida. */
  function medirTopo(topo) {
    const aplicar = () => document.documentElement.style.setProperty("--topo-h", `${topo.offsetHeight}px`);
    aplicar();
    new ResizeObserver(aplicar).observe(topo);
  }

  /** Carrega o estado do servidor e monta o topo e a navegação da tela `ativa`. */
  Dial.montar = async function (ativa) {
    Dial.marcar();
    await Dial.store.iniciar();
    const mast = document.querySelector(".mast");
    mast.innerHTML = `<div class="mast__in"><a class="brand" data-marca href="escaleta.html"></a><span data-cliente></span><nav class="nav--topo" aria-label="Seções (topo)">${navegacao(ativa)}</nav><div class="mast__fim"><a class="conta-link" href="conta.html" ${ativa === "conta" ? 'aria-current="page"' : ""}>${Dial.icone("conta")}<span>Conta</span></a></div></div>`;
    Dial.marcar();
    mast.querySelector("[data-cliente]").replaceWith(seletorDeCliente());
    const raiz = document.getElementById("nav-raiz");
    if (raiz) raiz.innerHTML = `<nav class="nav" aria-label="Seções">${navegacao(ativa, true)}</nav>`;
    document.querySelectorAll("[data-negocio]").forEach((el) => { el.textContent = Dial.store.ativo.nome; });
    document.querySelectorAll("[data-so-demo]").forEach((el) => { el.hidden = !Dial.store.ativo.demo; });
    const topo = document.getElementById("topo-fixo");
    faixaDemo(topo);
    medirTopo(topo);
    Dial.iniciarInfo();
  };

  /** Falha ao carregar a tela: mensagem honesta e uma saída (nada foi perdido nem publicado). */
  Dial.erroDeCarga = function (erro) {
    const raiz = document.querySelector(".conteudo") || document.body;
    const motivo = erro && erro.codigo === "sem_conexao" ? "A conexão caiu antes da resposta." : "O servidor não respondeu como esperado.";
    raiz.innerHTML = `<div class="vazio" role="alert"><h2 class="h3">Não consegui carregar esta tela</h2><p>${motivo} Seus posts estão salvos; nada foi perdido nem publicado.</p><button class="btn btn--primary" type="button" data-recarregar>Tentar de novo</button></div>`;
    raiz.querySelector("[data-recarregar]").addEventListener("click", () => location.reload());
  };

  Dial.atualizarConta = function (animar) {
    const n = Dial.store.noArHoje();
    document.querySelectorAll("[data-conta]").forEach((el) => {
      el.textContent = n;
      el.setAttribute("aria-label", `${n} no ar hoje`);
      if (animar) { el.classList.remove("bump"); void el.offsetWidth; el.classList.add("bump"); }
    });
  };
})(window.Dial);
