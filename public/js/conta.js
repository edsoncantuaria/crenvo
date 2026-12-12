/* Tavri — conta: custo da IA, negócio, clientes, atividade, aparência e dados. */
(function (Tavri) {
  const $ = (s) => document.querySelector(s);
  let atividade = [];
  let busca = "";
  let tudo = false;

  function pintarUso(uso) {
    const { custoPorGeracao, tetoDia } = Tavri.regras;
    $("#m-ger").textContent = uso.geracoes;
    $("#m-custo").textContent = Tavri.dolar(uso.geracoes * custoPorGeracao, 4);
    $("#m-hoje").textContent = `Hoje: ${uso.geracoesHoje} de ${tetoDia} gerações`;
    const medidor = $("#medidor");
    medidor.style.setProperty("--p", Math.min(1, uso.geracoesHoje / tetoDia));
    medidor.setAttribute("aria-valuenow", uso.geracoesHoje);
    medidor.setAttribute("aria-valuemax", tetoDia);
  }
  function pintarAtividade() {
    const lista = atividade.filter((a) => !busca || Tavri.norm(a.texto).includes(busca));
    const visiveis = tudo || busca ? lista : lista.slice(0, 5);
    $("#atividade").innerHTML = visiveis.length
      ? visiveis.map((a) => `<li><span class="num">${a.dia.slice(8)}/${a.dia.slice(5, 7)} ${a.hora}</span><span>${Tavri.esc(a.texto)}</span></li>`).join("")
      : `<li class="atividade__vazia">${busca ? "Nada na atividade com essa busca." : "Ainda não há atividade."}</li>`;
    $("#contagem").textContent = `${visiveis.length} de ${atividade.length} registros`;
    $("#ver-mais").hidden = !!busca || lista.length <= 5;
    $("#ver-mais").textContent = tudo ? "Ver menos" : "Ver tudo";
  }

  /* ---------- negócio e clientes ---------- */
  async function salvarNome(e) {
    e.preventDefault();
    const nome = $("#negocio").value.trim();
    Tavri.erroCampo($("#negocio-erro"), $("#negocio"), nome.length >= 2 ? "" : "Diga o nome do negócio.");
    if (nome.length < 2) return;
    try {
      await Tavri.store.renomear(nome);
      atividade = (await Tavri.store.conta()).atividade;
      pintarAtividade();
      Tavri.aviso("Nome salvo.");
    } catch (erro) {
      Tavri.aviso(Tavri.mensagemDe(erro));
    }
  }
  async function excluirCliente(cliente) {
    const sim = await Tavri.confirmar({ titulo: `Excluir ${cliente.nome}?`, texto: "A escaleta, os rascunhos, o mural e a atividade desse cliente são apagados e não dá para recuperar. Exporte antes se quiser guardar.", confirmar: "Excluir cliente", perigo: true });
    if (!sim) return;
    try {
      Tavri.store.trocarCliente(cliente.id);
      Tavri.store.ativo = cliente;
      await Tavri.store.excluirCliente();
      Tavri.store.trocarCliente("");
      location.reload();
    } catch (erro) {
      Tavri.aviso(Tavri.mensagemDe(erro));
    }
  }
  function pintarClientes() {
    const { clientes, ativo } = Tavri.store;
    $("#clientes").innerHTML = clientes.map((c) => `<li><span class="cliente-nome">${Tavri.esc(c.nome)}${c.id === ativo.id ? ' <span class="mute small">· ativo</span>' : ""}</span><button class="icon-btn" type="button" data-cliente="${c.id}" aria-label="Mais ações para ${Tavri.esc(c.nome)}">${Tavri.icone("pontos")}</button></li>`).join("");
    $("#clientes").querySelectorAll("[data-cliente]").forEach((b) => {
      const c = clientes.find((x) => x.id === b.dataset.cliente);
      Tavri.menu(b, clientes.length > 1 ? [{ rotulo: "Excluir cliente…", icone: "lixo", perigo: true, acao: () => excluirCliente(c) }] : [{ rotulo: "A conta precisa de pelo menos um cliente", icone: "alerta", acao: () => {} }]);
    });
  }

  /* ---------- canal ---------- */
  function pintarCanal() {
    const { canal } = Tavri.store.estado;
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
    Tavri.erroCampo($("#canal-erro"), $("#page-token"), falta);
    if (falta) return;
    const botao = e.submitter;
    botao.disabled = true;
    botao.setAttribute("aria-busy", "true");
    try {
      await Tavri.store.conectar(pageId, token);
      $("#f-canal").reset();
      pintarCanal();
      Tavri.aviso("Página conectada. Já dá para agendar.", { href: "escaleta.html", rotulo: "Abrir escaleta" });
    } catch (erro) {
      Tavri.erroCampo($("#canal-erro"), $("#page-token"), Tavri.mensagemDe(erro));
    } finally {
      botao.disabled = false;
      botao.removeAttribute("aria-busy");
    }
  }
  async function desconectar() {
    const sim = await Tavri.confirmar({ titulo: "Desconectar a Página?", texto: "O token é apagado. Os posts já agendados falham no horário até você conectar de novo.", confirmar: "Desconectar", perigo: true });
    if (!sim) return;
    try { await Tavri.store.desconectar(); pintarCanal(); Tavri.aviso("Página desconectada."); } catch (erro) { Tavri.aviso(Tavri.mensagemDe(erro)); }
  }

  /* ---------- dados ---------- */
  async function exportar(formato, nome) {
    try {
      const blob = await Tavri.store.baixar(formato);
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = nome;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      Tavri.aviso(`Arquivo ${nome} gerado.`);
    } catch (erro) {
      Tavri.aviso(Tavri.mensagemDe(erro));
    }
  }
  async function excluirConta() {
    const sim = await Tavri.confirmar({ titulo: "Excluir a conta?", texto: "Todos os clientes, escaletas, rascunhos, murais e a atividade são apagados e não dá para recuperar. Exporte antes se quiser guardar.", confirmar: "Excluir conta", perigo: true });
    if (!sim) return;
    try { await Tavri.store.excluirConta(); location.href = "index.html"; } catch (erro) { Tavri.aviso(Tavri.mensagemDe(erro)); }
  }
  async function sair() {
    try { await Tavri.store.sair(); } finally { location.href = "login.html"; }
  }

  Tavri.montar("conta").then(async () => {
    $("#mais").innerHTML = Tavri.icone("pontos");
    const dados = await Tavri.store.conta();
    atividade = dados.atividade;
    pintarUso(dados.uso);
    $("#d-email").textContent = dados.email;
    $("#negocio").value = dados.negocio;
    $("#negocio-label").textContent = dados.negocio;
    pintarClientes();
    pintarAtividade();
    pintarCanal();
    $("#mais-canal").innerHTML = Tavri.icone("pontos");
    Tavri.menu($("#mais-canal"), [{ rotulo: "Desconectar…", icone: "lixo", perigo: true, acao: desconectar }]);
    $("#f-canal").addEventListener("submit", conectar);
    if (location.hash === "#canal") $("#canal").scrollIntoView();
    $("#f-negocio").addEventListener("submit", salvarNome);
    $("#q").addEventListener("input", (e) => { busca = Tavri.norm(e.target.value.trim()); pintarAtividade(); });
    $("#ver-mais").addEventListener("click", () => { tudo = !tudo; pintarAtividade(); });
    const radio = $(`#tema input[value="${window.TavriTema.atual()}"]`);
    if (radio) radio.checked = true;
    $("#tema").addEventListener("change", (e) => window.TavriTema.definir(e.target.value));
    $("#csv").addEventListener("click", () => exportar("csv", "tavri-escaleta.csv"));
    $("#json").addEventListener("click", () => exportar("json", "tavri-escaleta.json"));
    $("#sair").addEventListener("click", sair);
    Tavri.menu($("#mais"), [
      { rotulo: "Excluir conta…", icone: "lixo", perigo: true, acao: excluirConta },
    ]);
    $("#intervalo").textContent = `${Tavri.regras.intervalo / 60} hora`;
  }).catch((erro) => Tavri.erroDeCarga(erro));
})(window.Tavri);