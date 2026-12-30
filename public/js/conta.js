/* Crenvo — conta: canal Meta, uso da IA, foto/nome da marca, clientes, atividade, aparência e exportação. */
(function (Crenvo) {
  const $ = (s) => document.querySelector(s);
  const t = Crenvo.t;
  let atividade = [];
  let busca = "";
  let tudo = false;

  function pintarUso(uso) {
    const { custoPorGeracao, tetoDia } = Crenvo.regras;
    $("#m-ger").textContent = uso.geracoes;
    $("#m-custo").textContent = Crenvo.dolar(uso.geracoes * custoPorGeracao, 4);
    $("#m-hoje").textContent = t("conta.hoje", { n: uso.geracoesHoje, teto: tetoDia });
    const medidor = $("#medidor");
    medidor.style.setProperty("--p", Math.min(1, uso.geracoesHoje / tetoDia));
    medidor.setAttribute("aria-valuenow", uso.geracoesHoje);
    medidor.setAttribute("aria-valuemax", tetoDia);
  }
  function pintarAtividade() {
    const textos = atividade.map((a) => ({ ...a, texto: Crenvo.textoDoServidor(a.texto) }));
    const lista = textos.filter((a) => !busca || Crenvo.norm(a.texto).includes(busca));
    const visiveis = tudo || busca ? lista : lista.slice(0, 5);
    $("#atividade").innerHTML = visiveis.length
      ? visiveis.map((a) => `<li><span class="num">${Crenvo.data.diaMes(a.dia)} ${a.hora}</span><span>${Crenvo.esc(a.texto)}</span></li>`).join("")
      : `<li class="atividade__vazia">${t(busca ? "conta.semAtividadeBusca" : "conta.semAtividade")}</li>`;
    $("#contagem").textContent = t("conta.registros", { n: visiveis.length, total: atividade.length });
    $("#ver-mais").hidden = !!busca || lista.length <= 5;
    $("#ver-mais").textContent = t(tudo ? "conta.verMenos" : "conta.verTudo");
  }

  /* ---------- foto e nome da marca ativa ---------- */
  function pintarFotoMarca() {
    const ativo = Crenvo.store.ativo;
    const tem = !!ativo.avatar;
    $("#marca-foto").innerHTML = `
      ${Crenvo.avatarHtml(ativo, "avatar--g")}
      <input class="visually-hidden" type="file" id="foto-marca-arquivo" accept="image/*" tabindex="-1" aria-hidden="true">
      <button type="button" class="btn btn--mini" id="foto-marca-escolher">${Crenvo.icone("imagem")}${t(tem ? "conta.trocarFoto" : "conta.adicionarFoto")}</button>
      ${tem ? `<button type="button" class="link link--quiet" id="foto-marca-remover">${t("comum.remover")}</button>` : `<span class="hint">${t("conta.fotoDica")}</span>`}
    `;
    $("#foto-marca-escolher").addEventListener("click", () => $("#foto-marca-arquivo").click());
    $("#foto-marca-arquivo").addEventListener("change", async (e) => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      try {
        const red = await Crenvo.reduzirImagem(f);
        Crenvo.erroCampo($("#foto-erro"), null, "");
        await Crenvo.store.atualizarCliente(Crenvo.store.ativo.nome, { nome: red.nome, dataUrl: red.url });
        pintarFotoMarca();
        pintarClientes();
        atualizarAvataresCasca();
        atividade = (await Crenvo.store.conta()).atividade;
        pintarAtividade();
        Crenvo.aviso(t("conta.fotoSalva"));
      } catch (erro) {
        Crenvo.erroCampo($("#foto-erro"), null, erro instanceof Crenvo.ApiErro ? Crenvo.mensagemDe(erro) : erro.message);
      }
    });
    const rm = $("#foto-marca-remover");
    if (rm) rm.addEventListener("click", async () => {
      try {
        await Crenvo.store.atualizarCliente(Crenvo.store.ativo.nome, null);
        pintarFotoMarca();
        pintarClientes();
        atualizarAvataresCasca();
        atividade = (await Crenvo.store.conta()).atividade;
        pintarAtividade();
        Crenvo.aviso(t("conta.fotoRemovida"));
      } catch (erro) {
        Crenvo.avisarErro(erro);
      }
    });
  }
  function atualizarAvataresCasca() {
    document.querySelectorAll(".cab__cliente .avatar").forEach((el) => {
      el.outerHTML = Crenvo.avatarHtml(Crenvo.store.ativo);
    });
  }

  async function salvarNome(e) {
    e.preventDefault();
    const nome = $("#negocio").value.trim();
    Crenvo.erroCampo($("#negocio-erro"), $("#negocio"), nome.length >= 2 ? "" : t("campo.nome"));
    if (nome.length < 2) return;
    try {
      await Crenvo.store.atualizarCliente(nome);
      document.querySelectorAll("[data-negocio]").forEach((el) => { el.textContent = nome; });
      document.querySelectorAll(".cab__cliente-nome").forEach((el) => { el.textContent = nome; });
      pintarClientes();
      pintarFotoMarca();
      atividade = (await Crenvo.store.conta()).atividade;
      pintarAtividade();
      Crenvo.aviso(t("conta.nomeSalvo"));
    } catch (erro) {
      Crenvo.avisarErro(erro);
    }
  }
  async function excluirCliente(cliente) {
    const sim = await Crenvo.confirmar({ titulo: t("conta.excluirClienteTitulo", { nome: cliente.nome }), texto: t("conta.excluirClienteTexto"), confirmar: t("conta.excluirClienteBotao"), perigo: true });
    if (!sim) return;
    try {
      Crenvo.store.trocarCliente(cliente.id);
      Crenvo.store.ativo = cliente;
      await Crenvo.store.excluirCliente();
      Crenvo.store.trocarCliente("");
      location.reload();
    } catch (erro) {
      Crenvo.avisarErro(erro);
    }
  }
  function pintarClientes() {
    const { clientes, ativo } = Crenvo.store;
    $("#clientes").innerHTML = clientes.map((c) => `<li><span class="cliente-info">${Crenvo.avatarHtml(c)}<span class="cliente-nome">${Crenvo.esc(c.nome)}${c.id === ativo.id ? ` <span class="mute small">${t("conta.ativo")}</span>` : ""}</span></span><button class="icon-btn" type="button" data-cliente="${c.id}" aria-label="${Crenvo.esc(t("conta.maisPara", { nome: c.nome }))}">${Crenvo.icone("pontos")}</button></li>`).join("");
    $("#clientes").querySelectorAll("[data-cliente]").forEach((b) => {
      const c = clientes.find((x) => x.id === b.dataset.cliente);
      Crenvo.menu(b, clientes.length > 1 ? [{ rotulo: t("conta.excluirClienteMenu"), icone: "lixo", perigo: true, acao: () => excluirCliente(c) }] : [{ rotulo: t("erro.ultimo_cliente"), icone: "alerta", acao: () => {} }]);
    });
  }

  /* ---------- canal ---------- */
  function pintarCanal() {
    const { canal } = Crenvo.store.estado;
    $("#conectado").hidden = !canal;
    $("#f-canal").hidden = !!canal;
    if (!canal) return;
    $("#d-pagina").textContent = canal.pageName;
    $("#d-instagram").textContent = canal.igUsername ? `@${canal.igUsername}` : t("conta.semInstagram");
  }
  async function conectar(e) {
    e.preventDefault();
    const pageId = $("#page-id").value.trim();
    const token = $("#page-token").value.trim();
    const falta = !/^\d{5,30}$/.test(pageId) ? t("campo.pageId") : token.length < 20 ? t("campo.token") : "";
    Crenvo.erroCampo($("#canal-erro"), $("#page-token"), falta);
    if (falta) return;
    const botao = e.submitter;
    botao.disabled = true;
    botao.setAttribute("aria-busy", "true");
    try {
      await Crenvo.store.conectar(pageId, token);
      $("#f-canal").reset();
      pintarCanal();
      Crenvo.aviso(t("conta.paginaConectada"), { href: "agenda.html", rotulo: t("comum.abrirAgenda") });
    } catch (erro) {
      Crenvo.erroCampo($("#canal-erro"), $("#page-token"), Crenvo.mensagemDe(erro));
    } finally {
      botao.disabled = false;
      botao.removeAttribute("aria-busy");
    }
  }
  async function desconectar() {
    const sim = await Crenvo.confirmar({ titulo: t("conta.desconectarTitulo"), texto: t("conta.desconectarTexto"), confirmar: t("conta.desconectar"), perigo: true });
    if (!sim) return;
    try { await Crenvo.store.desconectar(); pintarCanal(); Crenvo.aviso(t("conta.desconectada")); } catch (erro) { Crenvo.avisarErro(erro); }
  }

  /* ---------- abas ---------- */
  function ligarAbas() {
    const abas = [...document.querySelectorAll("[role=tab]")];
    const abrir = (aba) => abas.forEach((a) => {
      const ativa = a === aba;
      a.setAttribute("aria-selected", String(ativa));
      a.tabIndex = ativa ? 0 : -1;
      $(`#${a.getAttribute("aria-controls")}`).hidden = !ativa;
    });
    abas.forEach((aba, i) => {
      aba.addEventListener("click", () => abrir(aba));
      aba.addEventListener("keydown", (e) => {
        const destino = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: abas.length - 1 }[e.key];
        if (destino === undefined) return;
        e.preventDefault();
        const proxima = abas[(destino + abas.length) % abas.length];
        abrir(proxima);
        proxima.focus();
      });
    });
    /* o status do canal na barra superior aponta para conta.html#canal */
    window.addEventListener("hashchange", () => { if (location.hash === "#canal") abrir(abas[0]); });
    $(".cab__canal").addEventListener("click", () => abrir(abas[0]));
  }

  /* ---------- dados ---------- */
  async function excluirConta() {
    const sim = await Crenvo.confirmar({ titulo: t("conta.excluirContaTitulo"), texto: t("conta.excluirContaTexto"), confirmar: t("conta.excluirContaBotao"), perigo: true });
    if (!sim) return;
    try { await Crenvo.store.excluirConta(); location.href = "index.html"; } catch (erro) { Crenvo.avisarErro(erro); }
  }
  Crenvo.montar("conta").then(async () => {
    ligarAbas();
    $("#mais").innerHTML = Crenvo.icone("pontos");
    const dados = await Crenvo.store.conta();
    atividade = dados.atividade;
    pintarUso(dados.uso);
    $("#d-email").textContent = dados.email;
    $("#negocio").value = dados.negocio;
    $("#negocio-label").textContent = dados.negocio;
    pintarFotoMarca();
    pintarClientes();
    pintarAtividade();
    pintarCanal();
    $("#mais-canal").innerHTML = Crenvo.icone("pontos");
    Crenvo.menu($("#mais-canal"), [{ rotulo: t("conta.desconectarMenu"), icone: "lixo", perigo: true, acao: desconectar }]);
    $("#f-canal").addEventListener("submit", conectar);
    document.querySelectorAll("[data-ver]").forEach((b) => b.addEventListener("click", () => {
      const campo = document.getElementById(b.dataset.ver);
      const ver = campo.type === "password";
      campo.type = ver ? "text" : "password";
      b.setAttribute("aria-pressed", String(ver));
      b.setAttribute("aria-label", t(ver ? "conta.ocultarToken" : "conta.mostrarToken"));
      b.innerHTML = Crenvo.icone(ver ? "olhoFechado" : "olho");
    }));
    $("#f-negocio").addEventListener("submit", salvarNome);
    $("#add-cliente").addEventListener("click", () => Crenvo.abrirNovoCliente());
    $("#q").addEventListener("input", (e) => { busca = Crenvo.norm(e.target.value.trim()); pintarAtividade(); });
    $("#ver-mais").addEventListener("click", () => { tudo = !tudo; pintarAtividade(); });
    const radio = $(`#tema input[value="${window.CrenvoTema.atual()}"]`);
    if (radio) radio.checked = true;
    $("#tema").addEventListener("change", (e) => window.CrenvoTema.definir(e.target.value));
    $("#csv").addEventListener("click", () => Crenvo.exportar("csv"));
    $("#json").addEventListener("click", () => Crenvo.exportar("json"));
    $("#sair").addEventListener("click", Crenvo.sair);
    Crenvo.menu($("#mais"), [
      { rotulo: t("conta.excluirContaMenu"), icone: "lixo", perigo: true, acao: excluirConta },
    ]);
    $("#intervalo").textContent = t("conta.hora");
  }).catch((erro) => Crenvo.erroDeCarga(erro));
})(window.Crenvo);
