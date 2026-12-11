/* Dial — conta: custo da IA, negócio, clientes, atividade, aparência e dados. */
(function (Dial) {
  const $ = (s) => document.querySelector(s);
  let atividade = [];
  let busca = "";
  let tudo = false;

  function pintarUso(uso) {
    const { custoPorGeracao, tetoDia } = Dial.regras;
    $("#m-ger").textContent = uso.geracoes;
    $("#m-custo").textContent = Dial.dolar(uso.geracoes * custoPorGeracao, 4);
    $("#m-hoje").textContent = `Hoje: ${uso.geracoesHoje} de ${tetoDia} gerações`;
    const medidor = $("#medidor");
    medidor.style.setProperty("--p", Math.min(1, uso.geracoesHoje / tetoDia));
    medidor.setAttribute("aria-valuenow", uso.geracoesHoje);
    medidor.setAttribute("aria-valuemax", tetoDia);
  }
  function pintarAtividade() {
    const lista = atividade.filter((a) => !busca || Dial.norm(a.texto).includes(busca));
    const visiveis = tudo || busca ? lista : lista.slice(0, 5);
    $("#atividade").innerHTML = visiveis.length
      ? visiveis.map((a) => `<li><span class="num">${a.dia.slice(8)}/${a.dia.slice(5, 7)} ${a.hora}</span><span>${Dial.esc(a.texto)}</span></li>`).join("")
      : `<li class="atividade__vazia">${busca ? "Nada na atividade com essa busca." : "Ainda não há atividade."}</li>`;
    $("#contagem").textContent = `${visiveis.length} de ${atividade.length} registros`;
    $("#ver-mais").hidden = !!busca || lista.length <= 5;
    $("#ver-mais").textContent = tudo ? "Ver menos" : "Ver tudo";
  }

  /* ---------- negócio e clientes ---------- */
  async function salvarNome(e) {
    e.preventDefault();
    const nome = $("#negocio").value.trim();
    Dial.erroCampo($("#negocio-erro"), $("#negocio"), nome.length >= 2 ? "" : "Diga o nome do negócio.");
    if (nome.length < 2) return;
    try {
      await Dial.store.renomear(nome);
      atividade = (await Dial.store.conta()).atividade;
      pintarAtividade();
      Dial.aviso("Nome salvo.");
    } catch (erro) {
      Dial.aviso(Dial.mensagemDe(erro));
    }
  }
  async function excluirCliente(cliente) {
    const sim = await Dial.confirmar({ titulo: `Excluir ${cliente.nome}?`, texto: "A escaleta, os rascunhos, o mural e a atividade desse cliente são apagados e não dá para recuperar. Exporte antes se quiser guardar.", confirmar: "Excluir cliente", perigo: true });
    if (!sim) return;
    try {
      Dial.store.trocarCliente(cliente.id);
      Dial.store.ativo = cliente;
      await Dial.store.excluirCliente();
      Dial.store.trocarCliente("");
      location.reload();
    } catch (erro) {
      Dial.aviso(Dial.mensagemDe(erro));
    }
  }
  function pintarClientes() {
    const { clientes, ativo } = Dial.store;
    $("#clientes").innerHTML = clientes.map((c) => `<li><span class="cliente-nome">${Dial.esc(c.nome)}${c.demo ? ' <span class="selo-demo">demonstração</span>' : ""}${c.id === ativo.id ? ' <span class="mute small">· ativo</span>' : ""}</span><button class="icon-btn" type="button" data-cliente="${c.id}" aria-label="Mais ações para ${Dial.esc(c.nome)}">${Dial.icone("pontos")}</button></li>`).join("");
    $("#clientes").querySelectorAll("[data-cliente]").forEach((b) => {
      const c = clientes.find((x) => x.id === b.dataset.cliente);
      Dial.menu(b, clientes.length > 1 ? [{ rotulo: "Excluir cliente…", icone: "lixo", perigo: true, acao: () => excluirCliente(c) }] : [{ rotulo: "A conta precisa de pelo menos um cliente", icone: "alerta", acao: () => {} }]);
    });
  }

  /* ---------- dados ---------- */
  async function exportar(formato, nome) {
    try {
      const blob = await Dial.store.baixar(formato);
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = nome;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      Dial.aviso(`Arquivo ${nome} gerado.`);
    } catch (erro) {
      Dial.aviso(Dial.mensagemDe(erro));
    }
  }
  async function carregarDemo() {
    const sim = await Dial.confirmar({ titulo: "Carregar os dados de demonstração?", texto: "Entram três clientes fictícios (padaria, estúdio de pilates e brechó) com escaleta de exemplo. Se já estiverem aqui, voltam ao estado inicial. Os seus clientes reais não mudam.", confirmar: "Carregar demonstração" });
    if (!sim) return;
    try { await Dial.store.carregarDemo(); location.href = "escaleta.html"; } catch (erro) { Dial.aviso(Dial.mensagemDe(erro)); }
  }
  async function excluirConta() {
    const sim = await Dial.confirmar({ titulo: "Excluir a conta?", texto: "Todos os clientes, escaletas, rascunhos, murais e a atividade são apagados e não dá para recuperar. Exporte antes se quiser guardar.", confirmar: "Excluir conta", perigo: true });
    if (!sim) return;
    try { await Dial.store.excluirConta(); location.href = "index.html"; } catch (erro) { Dial.aviso(Dial.mensagemDe(erro)); }
  }
  async function sair() {
    try { await Dial.store.sair(); } finally { location.href = "login.html"; }
  }

  Dial.montar("conta").then(async () => {
    $("#mais").innerHTML = Dial.icone("pontos");
    const dados = await Dial.store.conta();
    atividade = dados.atividade;
    pintarUso(dados.uso);
    $("#d-email").textContent = dados.email;
    $("#negocio").value = dados.negocio;
    $("#negocio-label").textContent = dados.negocio;
    pintarClientes();
    pintarAtividade();
    $("#f-negocio").addEventListener("submit", salvarNome);
    $("#q").addEventListener("input", (e) => { busca = Dial.norm(e.target.value.trim()); pintarAtividade(); });
    $("#ver-mais").addEventListener("click", () => { tudo = !tudo; pintarAtividade(); });
    const radio = $(`#tema input[value="${window.DialTema.atual()}"]`);
    if (radio) radio.checked = true;
    $("#tema").addEventListener("change", (e) => window.DialTema.definir(e.target.value));
    $("#csv").addEventListener("click", () => exportar("csv", "dial-escaleta.csv"));
    $("#json").addEventListener("click", () => exportar("json", "dial-escaleta.json"));
    $("#sair").addEventListener("click", sair);
    Dial.menu($("#mais"), [
      { rotulo: "Carregar dados de demonstração…", icone: "voltar", acao: carregarDemo },
      "-",
      { rotulo: "Excluir conta…", icone: "lixo", perigo: true, acao: excluirConta },
    ]);
    $("#intervalo").textContent = `${Dial.regras.intervalo / 60} hora`;
  }).catch((erro) => Dial.erroDeCarga(erro));
})(window.Dial);
