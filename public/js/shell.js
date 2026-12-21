/* Crenvo — casca das telas: barra superior de agenda verde-oliva, seletor de marca com foto, status do canal Meta e barra inferior mobile. Auditoria navbar lote B (21/12/2026): a sidebar escura convergia com a da Nuncia; destinos viram horários na linha do dia. */
window.Crenvo = window.Crenvo || {};
(function (Crenvo) {

  /** Marca e ícones declarados no HTML (data-marca, data-icone). */
  Crenvo.marcar = function () {
    document.querySelectorAll("[data-icone]").forEach((el) => { el.innerHTML = Crenvo.icone(el.dataset.icone); });
    document.querySelectorAll("[data-marca]").forEach((el) => {
      el.innerHTML = `${Crenvo.marca}<span>Crenvo</span>`;
      el.setAttribute("aria-label", "Crenvo, página inicial");
    });
  };

  /** Mostra (ou limpa) o erro de um campo e marca `aria-invalid` no controle. */
  Crenvo.erroCampo = function (erro, controle, texto) {
    if (!erro) return;
    erro.hidden = !texto;
    erro.innerHTML = texto ? `${Crenvo.icone("alerta")}<span>${Crenvo.esc(texto)}</span>` : "";
    if (!controle) return;
    if (texto) controle.setAttribute("aria-invalid", "true");
    else controle.removeAttribute("aria-invalid");
  };

  async function criarNovoCliente() {
    const dados = await Crenvo.pedirCliente();
    if (!dados) return;
    try {
      await Crenvo.store.novoCliente(dados.nome, dados.imagem);
      location.href = "agenda.html";
    } catch (erro) {
      Crenvo.aviso(Crenvo.mensagemDe(erro));
    }
  }
  Crenvo.abrirNovoCliente = criarNovoCliente;

  function seletorDeCliente() {
    const { clientes, ativo } = Crenvo.store;
    const botao = document.createElement("button");
    botao.type = "button";
    botao.className = "sb-cliente";
    botao.setAttribute("aria-label", `Trocar de cliente. Atual: ${ativo.nome}`);
    botao.dataset.tip = ativo.nome;
    botao.innerHTML = `${Crenvo.avatarHtml(ativo)}<span class="sb-cliente__nome">${Crenvo.esc(ativo.nome)}</span>${Crenvo.icone("baixo")}`;
    Crenvo.menu(botao, () => clientes.map((c) => ({
      rotulo: c.nome,
      marcado: c.id === ativo.id,
      avatarHtml: Crenvo.avatarHtml(c, "avatar--claro"),
      acao: () => { if (c.id !== ativo.id) { Crenvo.store.trocarCliente(c.id); location.reload(); } },
    })).concat(["-", { rotulo: "Novo cliente…", icone: "mais", acao: criarNovoCliente }]));
    return botao;
  }

  const DESTINOS = [
    { id: "agenda", href: "agenda.html", rotulo: "Agenda", icone: "agenda" },
    { id: "brief", href: "brief.html", rotulo: "Novo post", icone: "novo" },
    { id: "publicados", href: "publicados.html", rotulo: "Publicados", icone: "publicados" },
    { id: "conta", href: "conta.html", rotulo: "Conta", icone: "conta" },
  ];

  function montarSidebar(ativa) {
    const sb = document.getElementById("sidebar");
    if (!sb) return;
    const { canal } = Crenvo.store.estado;
    const canalTexto = canal ? (canal.igUsername ? `@${canal.igUsername}` : canal.pageName) : "Conectar canal Meta";
    sb.innerHTML = `
      <div class="sidebar__topo">
        <a class="brand" data-marca href="agenda.html"></a>
      </div>
      <div data-cliente-slot></div>
      <nav class="sb-nav" aria-label="Seções">
        ${DESTINOS.map((d) => `<a href="${d.href}" ${ativa === d.id ? 'aria-current="page"' : ""}>${Crenvo.icone(d.icone)}<span>${d.rotulo}</span></a>`).join("")}
      </nav>
      <div class="sb-pe">
        <a class="sb-canal ${canal ? "sb-canal--ok" : ""}" href="conta.html#canal">
          <span class="sb-canal__ponto" aria-hidden="true"></span>
          <span class="sb-canal__txt">${Crenvo.esc(canalTexto)}</span>
        </a>
      </div>`;
    sb.querySelector("[data-cliente-slot]").replaceWith(seletorDeCliente());
  }

  function montarMobile(ativa) {
    const topo = document.getElementById("topo-mobile");
    if (topo) {
      topo.innerHTML = `<a class="brand" data-marca href="agenda.html"></a><div data-cliente-mobile></div>`;
      topo.querySelector("[data-cliente-mobile]").replaceWith(seletorDeCliente());
    }
    const nav = document.getElementById("nav-mobile");
    if (nav) {
      nav.innerHTML = DESTINOS.map((d) => `<a href="${d.href}" ${ativa === d.id ? 'aria-current="page"' : ""}>${Crenvo.icone(d.icone)}<span>${d.rotulo}</span></a>`).join("");
    }
  }

  /** Carrega o estado do servidor e monta a casca da tela `ativa`. */
  Crenvo.montar = async function (ativa) {
    Crenvo.marcar();
    await Crenvo.store.iniciar();
    montarSidebar(ativa);
    montarMobile(ativa);
    Crenvo.marcar();
    document.querySelectorAll("[data-negocio]").forEach((el) => { el.textContent = Crenvo.store.ativo.nome; });
    Crenvo.iniciarInfo();
    Crenvo.iniciarTooltips();
  };

  /** Falha ao carregar a tela: mensagem clara e saída sem perda de dados. */
  Crenvo.erroDeCarga = function (erro) {
    const raiz = document.querySelector(".conteudo") || document.body;
    const motivo = erro && erro.codigo === "sem_conexao" ? "A conexão caiu antes da resposta." : "O servidor não respondeu como esperado.";
    raiz.innerHTML = `<div class="vazio" role="alert"><h2 class="h3">Não foi possível carregar esta tela</h2><p>${motivo} Os posts continuam salvos; nada foi perdido nem publicado.</p><button class="btn btn--primary" type="button" data-recarregar>Tentar de novo</button></div>`;
    raiz.querySelector("[data-recarregar]").addEventListener("click", () => location.reload());
  };
})(window.Crenvo);
