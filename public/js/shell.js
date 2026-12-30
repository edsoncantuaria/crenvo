/* Crenvo — casca das telas: marca, seletor de idioma e barra superior (cliente, destinos, canal e menu da conta). */
window.Crenvo = window.Crenvo || {};
(function (Crenvo) {
  const t = Crenvo.t;

  function seletorDeIdioma() {
    const botao = document.createElement("button");
    botao.type = "button";
    botao.className = "idioma";
    botao.setAttribute("aria-label", `${t("idioma.rotulo")}: ${Crenvo.NOMES_DE_IDIOMA[Crenvo.lingua]} (${Crenvo.lingua.toUpperCase()})`);
    botao.innerHTML = `${Crenvo.icone("idioma")}<span>${Crenvo.lingua.toUpperCase()}</span>`;
    Crenvo.menu(botao, Object.entries(Crenvo.NOMES_DE_IDIOMA).map(([id, nome]) => ({
      rotulo: nome,
      marcado: id === Crenvo.lingua,
      acao: () => Crenvo.definirLingua(id),
    })));
    return botao;
  }

  /** Marca, ícones e seletor de idioma declarados no HTML (data-marca, data-icone, data-idioma). */
  Crenvo.marcar = function () {
    document.querySelectorAll("[data-icone]").forEach((el) => { el.innerHTML = Crenvo.icone(el.dataset.icone); });
    document.querySelectorAll("[data-marca]").forEach((el) => {
      el.innerHTML = `${Crenvo.marca}<span>Crenvo</span>`;
      el.setAttribute("aria-label", t("comum.inicioMarca"));
    });
    document.querySelectorAll("[data-idioma]").forEach((el) => el.replaceWith(seletorDeIdioma()));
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

  /** Falha de uma ação: aviso que fica na tela até ser fechado. */
  Crenvo.avisarErro = (erro) => Crenvo.aviso(Crenvo.mensagemDe(erro), null, { erro: true });

  async function criarNovoCliente() {
    const dados = await Crenvo.pedirCliente();
    if (!dados) return;
    try {
      await Crenvo.store.novoCliente(dados.nome, dados.imagem);
      location.href = "agenda.html";
    } catch (erro) {
      Crenvo.avisarErro(erro);
    }
  }
  Crenvo.abrirNovoCliente = criarNovoCliente;

  Crenvo.exportar = async function (formato) {
    const nome = `crenvo-agenda.${formato}`;
    try {
      const blob = await Crenvo.store.baixar(formato);
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = nome;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      Crenvo.aviso(t("conta.arquivo", { nome }));
    } catch (erro) {
      Crenvo.avisarErro(erro);
    }
  };

  Crenvo.sair = async function () {
    try {
      await Crenvo.store.sair();
      location.href = "login.html";
    } catch (erro) {
      Crenvo.avisarErro(erro);
    }
  };

  function seletorDeCliente() {
    const { clientes, ativo } = Crenvo.store;
    const botao = document.createElement("button");
    botao.type = "button";
    botao.className = "cab__cliente";
    botao.setAttribute("aria-label", t("cab.trocarCliente", { nome: ativo.nome }));
    botao.innerHTML = `${Crenvo.avatarHtml(ativo)}<span class="cab__cliente-nome">${Crenvo.esc(ativo.nome)}</span><span class="seta">${Crenvo.icone("baixo")}</span>`;
    Crenvo.menu(botao, () => clientes.map((c) => ({
      rotulo: c.nome,
      marcado: c.id === ativo.id,
      avatarHtml: Crenvo.avatarHtml(c),
      acao: () => { if (c.id !== ativo.id) { Crenvo.store.trocarCliente(c.id); location.reload(); } },
    })).concat(["-", { rotulo: t("cab.novoCliente"), icone: "mais", acao: criarNovoCliente }]));
    return botao;
  }

  const DESTINOS = [
    { id: "agenda", href: "agenda.html", icone: "agenda" },
    { id: "brief", href: "brief.html", icone: "novo", chave: "nav.novo" },
    { id: "publicados", href: "publicados.html", icone: "publicados" },
  ];

  function montarCabecalho(ativa) {
    const cab = document.getElementById("cabecalho");
    if (!cab) return;
    const { canal } = Crenvo.store.estado;
    const canalTexto = canal ? (canal.igUsername ? `@${canal.igUsername}` : canal.pageName) : t("cab.conectarMeta");
    const destinos = DESTINOS.map((d) => `<a href="${d.href}" ${ativa === d.id ? 'aria-current="page"' : ""}>${Crenvo.icone(d.icone)}<span>${t(d.chave || `nav.${d.id}`)}</span></a>`).join("");
    cab.innerHTML = `
      <a class="brand" data-marca href="agenda.html"></a>
      <div data-cliente-slot></div>
      <nav class="cab__nav" aria-label="${t("nav.secoes")}">${destinos}</nav>
      <a class="cab__canal ${canal ? "cab__canal--ok" : ""}" href="conta.html#canal" aria-label="${Crenvo.esc(t("cab.canal", { canal: canalTexto }))}">
        <span class="cab__ponto" aria-hidden="true"></span>
        <span class="cab__canal-txt">${Crenvo.esc(canalTexto)}</span>
      </a>
      <div data-idioma></div>
      <button type="button" class="cab__conta ${ativa === "conta" ? "cab__conta--ativa" : ""}" aria-label="${t("cab.menuConta")}">${Crenvo.icone("conta")}</button>`;
    cab.querySelector("[data-cliente-slot]").replaceWith(seletorDeCliente());
    Crenvo.menu(cab.querySelector(".cab__conta"), [
      { rotulo: t("cab.contaUso"), icone: "conta", acao: () => { location.href = "conta.html"; } },
      { rotulo: t("cab.sair"), icone: "sair", acao: Crenvo.sair },
    ]);
  }

  /** Carrega o estado do servidor e monta a casca da tela `ativa`. */
  Crenvo.montar = async function (ativa) {
    Crenvo.marcar();
    await Crenvo.store.iniciar();
    montarCabecalho(ativa);
    Crenvo.marcar();
    document.querySelectorAll("[data-negocio]").forEach((el) => { el.textContent = Crenvo.store.ativo.nome; });
    Crenvo.iniciarInfo();
  };

  /** Falha ao carregar a tela: mensagem clara e saída sem perda de dados (a sessão continua). */
  Crenvo.erroDeCarga = function (erro) {
    const raiz = document.querySelector(".conteudo") || document.body;
    if (erro && erro.codigo === "sem_cliente") {
      raiz.innerHTML = `<div class="vazio"><h2 class="h3">${t("cliente.nenhum")}</h2><p>${t("cliente.nenhumTexto")}</p><button class="btn btn--primary" type="button" data-novo-cliente>${t("cab.novoCliente")}</button></div>`;
      raiz.querySelector("[data-novo-cliente]").addEventListener("click", criarNovoCliente);
      return;
    }
    console.error(erro);
    const motivo = t(erro && erro.codigo === "sem_conexao" ? "carga.conexao" : "carga.servidor");
    raiz.innerHTML = `<div class="vazio" role="alert"><h2 class="h3">${t("carga.titulo")}</h2><p>${motivo} ${t("carga.salvos")}</p><button class="btn btn--primary" type="button" data-recarregar>${t("comum.tentarNovamente")}</button></div>`;
    raiz.querySelector("[data-recarregar]").addEventListener("click", () => location.reload());
  };
})(window.Crenvo);
