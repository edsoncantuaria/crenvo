/* Crenvo — conta: canal Meta, uso da IA, foto/nome da marca, clientes, atividade, aparência e exportação. */
(function (Crenvo) {
  const $ = (s) => document.querySelector(s);
  let atividade = [];
  let busca = "";
  let tudo = false;

  function pintarUso(uso) {
    const { custoPorGeracao, tetoDia } = Crenvo.regras;
    $("#m-ger").textContent = uso.geracoes;
    $("#m-custo").textContent = Crenvo.dolar(uso.geracoes * custoPorGeracao, 4);
    $("#m-hoje").textContent = `Hoje: ${uso.geracoesHoje} de ${tetoDia} gerações`;
    const medidor = $("#medidor");
    medidor.style.setProperty("--p", Math.min(1, uso.geracoesHoje / tetoDia));
    medidor.setAttribute("aria-valuenow", uso.geracoesHoje);
    medidor.setAttribute("aria-valuemax", tetoDia);
  }
  function pintarAtividade() {
    const lista = atividade.filter((a) => !busca || Crenvo.norm(a.texto).includes(busca));
    const visiveis = tudo || busca ? lista : lista.slice(0, 5);
    $("#atividade").innerHTML = visiveis.length
      ? visiveis.map((a) => `<li><span class="num">${a.dia.slice(8)}/${a.dia.slice(5, 7)} ${a.hora}</span><span>${Crenvo.esc(a.texto)}</span></li>`).join("")
      : `<li class="atividade__vazia">${busca ? "Nada na atividade com essa busca." : "Ainda não há atividade."}</li>`;
    $("#contagem").textContent = `${visiveis.length} de ${atividade.length} registros`;
    $("#ver-mais").hidden = !!busca || lista.length <= 5;
    $("#ver-mais").textContent = tudo ? "Ver menos" : "Ver tudo";
  }

  /* ---------- foto e nome da marca ativa ---------- */
  function pintarFotoMarca() {
    const ativo = Crenvo.store.ativo;
    const tem = !!ativo.avatar;
    $("#marca-foto").innerHTML = `
      ${Crenvo.avatarHtml(ativo, "avatar--claro avatar--g")}
      <input class="visually-hidden" type="file" id="foto-marca-arquivo" accept="image/*" tabindex="-1" aria-hidden="true">
      <button type="button" class="btn btn--mini" id="foto-marca-escolher">${Crenvo.icone("imagem")}${tem ? "Trocar foto" : "Adicionar foto"}</button>
      ${tem ? `<button type="button" class="link link--quiet" id="foto-marca-remover">Remover</button>` : `<span class="hint">Logo ou foto da marca</span>`}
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
        Crenvo.aviso("Foto da marca salva.");
      } catch (erro) {
        Crenvo.erroCampo($("#foto-erro"), null, erro.message || Crenvo.mensagemDe(erro));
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
        Crenvo.aviso("Foto da marca removida.");
      } catch (erro) {
        Crenvo.aviso(Crenvo.mensagemDe(erro));
      }
    });
  }
  function atualizarAvataresCasca() {
    document.querySelectorAll(".sb-cliente .avatar").forEach((el) => {
      el.outerHTML = Crenvo.avatarHtml(Crenvo.store.ativo);
    });
  }

  async function salvarNome(e) {
    e.preventDefault();
    const nome = $("#negocio").value.trim();
    Crenvo.erroCampo($("#negocio-erro"), $("#negocio"), nome.length >= 2 ? "" : "Diga o nome do negócio.");
    if (nome.length < 2) return;
    try {
      await Crenvo.store.atualizarCliente(nome);
      document.querySelectorAll("[data-negocio]").forEach((el) => { el.textContent = nome; });
      document.querySelectorAll(".sb-cliente__nome").forEach((el) => { el.textContent = nome; });
      pintarClientes();
      pintarFotoMarca();
      atividade = (await Crenvo.store.conta()).atividade;
      pintarAtividade();
      Crenvo.aviso("Nome salvo.");
    } catch (erro) {
      Crenvo.aviso(Crenvo.mensagemDe(erro));
    }
  }
  async function excluirCliente(cliente) {
    const sim = await Crenvo.confirmar({ titulo: `Excluir ${cliente.nome}?`, texto: "A agenda, os rascunhos, o histórico de publicados e a atividade desse cliente serão apagados e não podem ser recuperados. Exporte antes se quiser guardar.", confirmar: "Excluir cliente", perigo: true });
    if (!sim) return;
    try {
      Crenvo.store.trocarCliente(cliente.id);
      Crenvo.store.ativo = cliente;
      await Crenvo.store.excluirCliente();
      Crenvo.store.trocarCliente("");
      location.reload();
    } catch (erro) {
      Crenvo.aviso(Crenvo.mensagemDe(erro));
    }
  }
  function pintarClientes() {
    const { clientes, ativo } = Crenvo.store;
    $("#clientes").innerHTML = clientes.map((c) => `<li><span class="cliente-info">${Crenvo.avatarHtml(c, "avatar--claro")}<span class="cliente-nome">${Crenvo.esc(c.nome)}${c.id === ativo.id ? ' <span class="mute small">· ativo</span>' : ""}</span></span><button class="icon-btn" type="button" data-cliente="${c.id}" aria-label="Mais ações para ${Crenvo.esc(c.nome)}">${Crenvo.icone("pontos")}</button></li>`).join("");
    $("#clientes").querySelectorAll("[data-cliente]").forEach((b) => {
      const c = clientes.find((x) => x.id === b.dataset.cliente);
      Crenvo.menu(b, clientes.length > 1 ? [{ rotulo: "Excluir cliente…", icone: "lixo", perigo: true, acao: () => excluirCliente(c) }] : [{ rotulo: "A conta precisa de pelo menos um cliente", icone: "alerta", acao: () => {} }]);
    });
  }

  /* ---------- canal ---------- */
  function pintarCanal() {
    const { canal } = Crenvo.store.estado;
    $("#conectado").hidden = !canal;
    $("#f-canal").hidden = !!canal;
    if (!canal) return;
    $("#d-pagina").textContent = canal.pageName;
    $("#d-instagram").textContent = canal.igUsername ? `@${canal.igUsername}` : "Sem Instagram profissional ligado";
  }
  async function conectar(e) {
    e.preventDefault();
    const pageId = $("#page-id").value.trim();
    const token = $("#page-token").value.trim();
    const falta = !/^\d{5,30}$/.test(pageId) ? "O ID da Página tem só números." : token.length < 20 ? "Cole o token de acesso da Página." : "";
    Crenvo.erroCampo($("#canal-erro"), $("#page-token"), falta);
    if (falta) return;
    const botao = e.submitter;
    botao.disabled = true;
    botao.setAttribute("aria-busy", "true");
    try {
      await Crenvo.store.conectar(pageId, token);
      $("#f-canal").reset();
      pintarCanal();
      Crenvo.aviso("Página conectada. Já é possível agendar.", { href: "agenda.html", rotulo: "Abrir agenda" });
    } catch (erro) {
      Crenvo.erroCampo($("#canal-erro"), $("#page-token"), Crenvo.mensagemDe(erro));
    } finally {
      botao.disabled = false;
      botao.removeAttribute("aria-busy");
    }
  }
  async function desconectar() {
    const sim = await Crenvo.confirmar({ titulo: "Desconectar a Página?", texto: "O token é apagado. Os posts já agendados falham no horário até conectar novamente.", confirmar: "Desconectar", perigo: true });
    if (!sim) return;
    try { await Crenvo.store.desconectar(); pintarCanal(); Crenvo.aviso("Página desconectada."); } catch (erro) { Crenvo.aviso(Crenvo.mensagemDe(erro)); }
  }

  /* ---------- dados ---------- */
  async function exportar(formato, nome) {
    try {
      const blob = await Crenvo.store.baixar(formato);
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = nome;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      Crenvo.aviso(`Arquivo ${nome} gerado.`);
    } catch (erro) {
      Crenvo.aviso(Crenvo.mensagemDe(erro));
    }
  }
  async function excluirConta() {
    const sim = await Crenvo.confirmar({ titulo: "Excluir a conta?", texto: "Todos os clientes, agendas, rascunhos, publicados e a atividade serão apagados e não podem ser recuperados. Exporte antes se quiser guardar.", confirmar: "Excluir conta", perigo: true });
    if (!sim) return;
    try { await Crenvo.store.excluirConta(); location.href = "index.html"; } catch (erro) { Crenvo.aviso(Crenvo.mensagemDe(erro)); }
  }
  async function sair() {
    try { await Crenvo.store.sair(); } finally { location.href = "login.html"; }
  }

  Crenvo.montar("conta").then(async () => {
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
    Crenvo.menu($("#mais-canal"), [{ rotulo: "Desconectar…", icone: "lixo", perigo: true, acao: desconectar }]);
    $("#f-canal").addEventListener("submit", conectar);
    document.querySelectorAll("[data-ver]").forEach((b) => b.addEventListener("click", () => {
      const campo = document.getElementById(b.dataset.ver);
      const ver = campo.type === "password";
      campo.type = ver ? "text" : "password";
      b.setAttribute("aria-pressed", String(ver));
      b.setAttribute("aria-label", ver ? "Ocultar token" : "Mostrar token");
      b.innerHTML = Crenvo.icone(ver ? "olhoFechado" : "olho");
    }));
    if (location.hash === "#canal") $("#canal").scrollIntoView();
    $("#f-negocio").addEventListener("submit", salvarNome);
    $("#add-cliente").addEventListener("click", () => Crenvo.abrirNovoCliente());
    $("#q").addEventListener("input", (e) => { busca = Crenvo.norm(e.target.value.trim()); pintarAtividade(); });
    $("#ver-mais").addEventListener("click", () => { tudo = !tudo; pintarAtividade(); });
    const radio = $(`#tema input[value="${window.CrenvoTema.atual()}"]`);
    if (radio) radio.checked = true;
    $("#tema").addEventListener("change", (e) => window.CrenvoTema.definir(e.target.value));
    $("#csv").addEventListener("click", () => exportar("csv", "crenvo-agenda.csv"));
    $("#json").addEventListener("click", () => exportar("json", "crenvo-agenda.json"));
    $("#sair").addEventListener("click", sair);
    Crenvo.menu($("#mais"), [
      { rotulo: "Excluir conta…", icone: "lixo", perigo: true, acao: excluirConta },
    ]);
    $("#intervalo").textContent = `${Crenvo.regras.intervalo / 60} hora`;
  }).catch((erro) => Crenvo.erroDeCarga(erro));
})(window.Crenvo);
