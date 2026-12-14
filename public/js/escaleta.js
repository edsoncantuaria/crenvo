/* Tavri — escaleta: régua de horas, linhas densas, gaveta integrada, busca e combobox de status. */
(function (Tavri) {
  const $ = (s) => document.querySelector(s);
  const params = new URLSearchParams(location.search);
  const OPCOES = [["", "Todos"], ["rascunho", "Na gaveta"], ["grade", "Na grade"], ["no-ar", "No ar"], ["falha", "Falhou"]];
  let dia = "";
  let janela = ""; // primeiro dos três dias mostrados nas abas
  let gavetaAberta = false; // colapsada por padrão: a grade do dia vem primeiro
  let busca = "";
  let filtro = "";
  let tudo = false; // mostra a manhã que já passou
  let painel = null;
  let diaPintado = ""; // as faixas só deslizam quando o dia muda, não a cada tecla da busca

  const estado = () => Tavri.store.estado;
  const doDia = () => estado().posts.filter((p) => p.dia === dia && p.status !== "rascunho").sort((a, b) => a.hora.localeCompare(b.hora));
  const casa = (p) => (!filtro || p.status === filtro) && (!busca || Tavri.norm(`${p.titulo} ${p.texto} ${p.tags.join(" ")}`).includes(busca));
  const corteDaManha = () => (dia !== estado().hoje || tudo || busca || filtro ? Tavri.regras.horaInicio : Math.max(Tavri.regras.horaInicio, Math.floor(Tavri.min(estado().relogio) / 60) - 1));
  const rotuloFiltro = (valor) => (OPCOES.find((o) => o[0] === valor) || OPCOES[0])[1];

  /* ---------- cabeçalho, dias, filtros ---------- */
  function pintarDias() {
    const { janela: limites } = estado();
    if (dia < janela) janela = dia;
    else if (dia > Tavri.somarDias(janela, 2)) janela = Tavri.somarDias(dia, -2);
    $("#dias").innerHTML = [0, 1, 2].map((n) => {
      const d = Tavri.diaInfo(Tavri.somarDias(janela, n));
      const rotulo = d.hoje ? `<span class="d-longo">${d.curto} · hoje</span><span class="d-curto">Hoje</span>` : d.curto;
      return `<label><input type="radio" name="dia" value="${d.id}" ${d.id === dia ? "checked" : ""}><span>${rotulo}</span></label>`;
    }).join("");
    $("#titulo-dia").textContent = Tavri.diaInfo(dia).longo;
    [$("#dia-ant"), $("#mini-ant")].forEach((b) => { b.disabled = dia <= limites.de; });
    [$("#dia-prox"), $("#mini-prox")].forEach((b) => { b.disabled = dia >= limites.ate; });
  }
  async function irPara(novo) {
    if (novo === dia) return true;
    if (!(await painel.fecharSeguro())) { pintarDias(); return false; }
    dia = novo;
    pintarDias();
    pintar();
    return true;
  }
  const vizinho = (n) => () => irPara(Tavri.somarDias(dia, n));
  const definirFiltro = (valor) => { filtro = valor; pintar(); };
  const limparBusca = () => { busca = ""; $("#q").value = ""; $("#q-mini").value = ""; };

  function contasDeStatus(posts) {
    const gaveta = estado().posts.filter((p) => p.status === "rascunho").length;
    return {
      "": posts.length + gaveta,
      rascunho: gaveta,
      grade: posts.filter((p) => p.status === "grade").length,
      "no-ar": posts.filter((p) => p.status === "no-ar").length,
      falha: posts.filter((p) => p.status === "falha").length,
    };
  }
  function opcoesMenuFiltro() {
    const contas = contasDeStatus(doDia());
    return OPCOES.map(([valor, rotulo]) => ({
      rotulo: `${rotulo} (${contas[valor]})`,
      marcado: filtro === valor,
      acao: () => definirFiltro(valor),
    }));
  }
  function pintarControlesFiltro(posts, visiveis, naGaveta) {
    const btn = $("#filtro-status");
    const rotulo = rotuloFiltro(filtro);
    $("#filtro-status-rotulo").textContent = filtro ? rotulo : "Status: Todos";
    btn.classList.toggle("filtro-select--ativo", !!filtro);

    const falhas = posts.filter((p) => p.status === "falha").length;
    const chips = [];
    if (filtro) {
      chips.push(`<button type="button" class="filtro-chip" data-limpar-filtro aria-label="Remover filtro ${Tavri.esc(rotulo)}"><span>${Tavri.esc(rotulo)}</span>${Tavri.icone("fechar")}</button>`);
    }
    if (busca) {
      const termo = $("#q").value.trim();
      chips.push(`<button type="button" class="filtro-chip" data-limpar-busca aria-label="Limpar busca"><span>“${Tavri.esc(termo)}”</span>${Tavri.icone("fechar")}</button>`);
    }
    if (falhas > 0 && filtro !== "falha") {
      chips.push(`<button type="button" class="kpi-excecao" data-ir-falha><span class="kpi-excecao__ponto" aria-hidden="true"></span>${Tavri.sozinho(falhas, "falhou", "falharam")}</button>`);
    }
    const textoContagem = contagem(posts, visiveis, naGaveta);
    $("#filtro-chips").innerHTML = chips.join("");
    $("#contagem").textContent = textoContagem;
    $("#barra-chips").hidden = !chips.length && !textoContagem;
  }

  /* ---------- régua, linhas densas e gaveta integrada ---------- */
  function contagem(posts, visiveis, naGaveta) {
    const rascunhos = estado().posts.filter((p) => p.status === "rascunho").length;
    if (filtro === "rascunho") return busca ? `${naGaveta} de ${rascunhos} na gaveta` : `${rascunhos} na gaveta`;
    if (filtro) return `${visiveis.length} de ${posts.length} posts neste dia`;
    if (busca) return `${visiveis.length} de ${posts.length} posts neste dia · ${naGaveta} de ${rascunhos} na gaveta`;
    return "";
  }
  const botaoRetentar = (p) => {
    const hora = Tavri.store.proximoLivre(estado().hoje, p.id);
    return `<button type="button" class="btn btn--mini faixa__acao" data-retentar="${p.id}">${hora ? `Tentar às ${hora}` : "Reagendar"}</button>`;
  };
  /** Linha densa da escaleta (ou da gaveta integrada): clique abre o drawer de detalhe/edição. */
  function faixaHtml(p, naGaveta) {
    const st = Tavri.STATUS[p.status];
    const falha = p.status === "falha" ? `<span class="motivo">${Tavri.esc(p.erro)}</span>` : "";
    const miniatura = p.imagem ? `<img class="miniatura" src="${p.imagem.url}" alt="" width="36" height="36" loading="lazy" decoding="async">` : "";
    const acao = naGaveta ? "Agendar" : p.status === "no-ar" || p.status === "enviando" ? "Ver post" : "Editar";
    const horaCol = naGaveta
      ? `<span class="slot__hora slot__hora--gaveta">Sem hora</span>`
      : `<span class="slot__hora num">${p.hora}</span>`;
    const slotAttr = naGaveta ? `class="slot slot--gaveta"` : `class="slot" data-hora="${p.hora}" ${casa(p) ? "" : "hidden"}`;
    const labelHora = naGaveta ? "Na gaveta" : `${st.rotulo}, às ${p.hora}`;
    return `<li ${slotAttr}>${horaCol}<div class="faixa ${naGaveta ? "faixa--gaveta" : ""}" data-id="${p.id}" data-status="${p.status}"><button type="button" class="faixa__abrir" aria-label="${acao}: ${Tavri.esc(p.titulo)}, ${labelHora}">${miniatura}<span class="faixa__texto"><span class="tit">${Tavri.esc(p.titulo)}</span><span class="trecho">${Tavri.esc(p.texto)}</span>${falha}</span><span class="faixa__meta"><span class="etiqueta">${Tavri.icone(Tavri.redeDe(p.canal))}<span class="etiqueta__txt">${Tavri.canalDe(p.canal)}</span></span><span class="status status--${st.classe}">${st.rotulo}</span></span></button>${p.status === "falha" ? botaoRetentar(p) : ""}</div></li>`;
  }
  function gavetaIntegradaHtml(rascunhos) {
    if (filtro && filtro !== "rascunho") return "";
    if (!rascunhos.length) {
      if (filtro !== "rascunho") return "";
      if (busca) {
        return `<div class="vazio"><h3>Nenhum rascunho encontrado</h3><p>Nada na gaveta combina com a busca atual.</p><button class="btn" type="button" id="limpar">Limpar busca e filtro</button></div>`;
      }
      return `<div class="vazio"><h3>Gaveta vazia</h3><p>Rascunhos sem dia e horário ficam aqui até entrar na grade.</p><div class="vazio__acoes"><a class="btn btn--primary" href="brief.html">Novo post</a></div></div>`;
    }
    const expandida = filtro === "rascunho" || gavetaAberta;
    const itens = expandida ? rascunhos.map((p) => faixaHtml(p, true)).join("") : "";
    return `<div class="gaveta-trilha" id="gaveta-lista"><div class="gaveta-trilha__cab"><button class="gaveta-toggle" type="button" id="gaveta-toggle" aria-expanded="${expandida}" aria-controls="rascunhos"><span>Na gaveta</span><span class="num mute" id="n-gaveta">${rascunhos.length}</span>${Tavri.icone("baixo")}</button></div><ol class="slots slots--gaveta" id="rascunhos" ${expandida ? "" : "hidden"}>${itens}</ol></div>`;
  }
  function vazioDoDia() {
    const vazia = estado().posts.length === 0;
    return `<div class="vazio"><h3>${vazia ? "Sua escaleta está vazia" : "Nada na grade neste dia"}</h3><p>Descreva o que quer comunicar e o Tavri monta o texto e as hashtags. Revise e escolha o horário.</p><div class="vazio__acoes"><a class="btn btn--primary" href="brief.html">Novo post</a></div></div>`;
  }
  function resumoDaManha(posts, corte) {
    const antes = posts.filter((p) => Tavri.min(p.hora) < corte);
    if (antes.length) {
      const falhas = antes.filter((p) => p.status === "falha").length;
      return `<div class="passado"><p>Antes das ${String(corte / 60).padStart(2, "0")}:00: ${antes.filter((p) => p.status === "no-ar").length} no ar${falhas ? `, ${falhas} falhou` : ""}.</p><button class="link" type="button" id="mostrar">Mostrar a manhã</button></div>`;
    }
    return tudo && dia === estado().hoje && corte < 12 * 60 ? `<div class="passado"><p>Grade completa do dia.</p><button class="link" type="button" id="recolher">Recolher a manhã</button></div>` : "";
  }
  function ligarAcoesPalco() {
    const liga = (id, fn) => { const el = $(id); if (el) el.addEventListener("click", fn); };
    liga("#mostrar", () => { tudo = true; pintar(); });
    liga("#recolher", () => { tudo = false; pintar(); });
    liga("#limpar", () => { limparBusca(); filtro = ""; pintar(); });
    liga("#gaveta-toggle", () => {
      gavetaAberta = !gavetaAberta;
      pintar();
      const btn = $("#gaveta-toggle");
      if (btn) btn.focus();
    });
  }
  function pintar() {
    const palco = $("#palco");
    const posts = doDia();
    const visiveis = posts.filter(casa);
    const mostraGaveta = !filtro || filtro === "rascunho";
    const rascunhos = mostraGaveta ? estado().posts.filter((p) => p.status === "rascunho" && casa(p)) : [];
    const naGaveta = rascunhos.length;
    $("#aviso-canal").hidden = !!estado().canal;
    pintarControlesFiltro(posts, visiveis, naGaveta);
    pintarMini();

    const blocoGaveta = gavetaIntegradaHtml(rascunhos);
    if (filtro === "rascunho") {
      Tavri.agulha.observar(null);
      palco.innerHTML = blocoGaveta;
      ligarAcoesPalco();
      marcar(painel.aberto() && painel.aberto().post.id);
      return;
    }
    if (!posts.length) {
      Tavri.agulha.observar(null);
      palco.innerHTML = `${blocoGaveta}${vazioDoDia()}`;
      ligarAcoesPalco();
      marcar(painel.aberto() && painel.aberto().post.id);
      return;
    }
    const corte = corteDaManha() * 60;
    const agulha = dia === estado().hoje ? `<div class="agulha" id="agulha" aria-hidden="true"><b id="agulha-hora">${estado().relogio}</b></div>` : "";
    const nada = (busca || filtro) && !visiveis.length && !naGaveta
      ? `<div class="vazio" style="margin-bottom:16px"><h3>Nenhum post encontrado</h3><p>Nada neste dia combina com a busca ou o filtro atual.</p><button class="btn" type="button" id="limpar">Limpar busca e filtro</button></div>`
      : "";
    palco.innerHTML = `${nada}${blocoGaveta}${resumoDaManha(posts, corte)}<div class="regua"><ol class="slots">${posts.filter((p) => Tavri.min(p.hora) >= corte).map((p) => faixaHtml(p, false)).join("")}</ol>${agulha}</div>`;
    const novoDia = dia !== diaPintado;
    if (novoDia) { diaPintado = dia; $(".regua .slots").classList.add("entrando"); }
    Tavri.agulha.observar(agulha ? $(".regua") : null);
    if (novoDia) Tavri.agulha.varrer(estado().relogio);
    else Tavri.agulha.posicionar(estado().relogio);
    ligarAcoesPalco();
    marcar(painel.aberto() && painel.aberto().post.id);
  }
  /** A linha em edição fica marcada enquanto o drawer lateral está aberto. */
  function marcar(id) {
    document.querySelectorAll("[data-id].ativa").forEach((el) => el.classList.remove("ativa"));
    if (id) document.querySelectorAll(`[data-id="${id}"]`).forEach((el) => el.classList.add("ativa"));
  }
  /** Depois de salvar, excluir ou duplicar: recarrega o estado, vai ao dia do post e avisa. */
  function depois(resultado) {
    if (resultado && resultado.dia) dia = resultado.dia;
    pintarDias();
    pintar();
    Tavri.atualizarConta(false);
    if (resultado && resultado.id) document.querySelector(`.faixa[data-id="${resultado.id}"]`)?.classList.add("chegou");
    if (resultado && resultado.aviso) Tavri.aviso(resultado.aviso);
  }
  async function retentar(id) {
    try {
      const p = await Tavri.store.tentarDeNovo(id);
      dia = p.dia;
      depois({ aviso: `Na grade de novo: hoje às ${p.hora}.` });
    } catch (erro) {
      if (erro.codigo === "sem_horario_hoje") painel.tentarAbrir(id, document.querySelector(`[data-retentar="${id}"]`));
      else Tavri.aviso(Tavri.mensagemDe(erro));
    }
  }

  /* ---------- barra compacta (celular): data, busca e filtro à mão ao rolar ---------- */
  function pintarMini() {
    const d = Tavri.diaInfo(dia);
    $("#mini-dia").textContent = `${d.curto}${d.hoje ? " · hoje" : ""}${filtro ? ` · ${rotuloFiltro(filtro)}` : ""}`;
  }
  function alternarBuscaMini(mostrar) {
    $("#mini-busca").hidden = !mostrar;
    $("#mini-dia").hidden = mostrar;
    if (mostrar) $("#q-mini").focus();
  }
  function ligarBarraMini() {
    Tavri.menu($("#mini-filtro"), opcoesMenuFiltro);
    $("#mini-abrir-busca").addEventListener("click", () => alternarBuscaMini($("#mini-busca").hidden));
    $("#q-mini").addEventListener("input", (e) => { $("#q").value = e.target.value; busca = Tavri.norm(e.target.value.trim()); pintar(); });
    $("#q-mini").addEventListener("keydown", (e) => { if (e.key === "Escape") { e.stopPropagation(); alternarBuscaMini(false); $("#mini-abrir-busca").focus(); } });
    new IntersectionObserver(([e]) => $("#barra-mini").classList.toggle("visivel", !e.isIntersecting && e.boundingClientRect.top < 0), { rootMargin: "-120px 0px 0px 0px" }).observe($(".barra"));
  }

  function ligarEventos() {
    $("#dias").addEventListener("change", (e) => irPara(e.target.value));
    ["#dia-ant", "#mini-ant"].forEach((q) => $(q).addEventListener("click", vizinho(-1)));
    ["#dia-prox", "#mini-prox"].forEach((q) => $(q).addEventListener("click", vizinho(1)));
    Tavri.calendario($("#dia-cal"), { valor: () => dia, contagem: (id) => estado().posts.filter((p) => p.dia === id && p.status !== "rascunho").length, aoEscolher: irPara });
    Tavri.morphChevron($("#filtro-status"), $("#filtro-status .selecao-seta"), 16, 2.6);
    Tavri.menu($("#filtro-status"), opcoesMenuFiltro);
    $("#q").addEventListener("input", (e) => { $("#q-mini").value = e.target.value; busca = Tavri.norm(e.target.value.trim()); pintar(); });
    $("#abrir-busca").addEventListener("click", (e) => {
      const aberta = $(".barra").classList.toggle("com-busca");
      e.currentTarget.setAttribute("aria-expanded", String(aberta));
      if (aberta) $("#q").focus();
    });
    $("#filtro-chips").addEventListener("click", (e) => {
      if (e.target.closest("[data-limpar-filtro]")) { definirFiltro(""); return; }
      if (e.target.closest("[data-limpar-busca]")) { limparBusca(); pintar(); return; }
      if (e.target.closest("[data-ir-falha]")) { definirFiltro("falha"); }
    });
    $("#palco").addEventListener("click", (e) => {
      const r = e.target.closest("[data-retentar]");
      if (r) { retentar(r.dataset.retentar); return; }
      const f = e.target.closest(".faixa__abrir");
      if (f) painel.tentarAbrir(f.parentElement.dataset.id, f);
    });
  }

  /** Relê o estado: o que o servidor publicou vira "No ar" na tela, sem recarregar a página. */
  async function atualizar() {
    if (document.hidden || Tavri.agulha.animando || painel.aberto()) return;
    const antes = new Map(estado().posts.map((p) => [p.id, p.status]));
    try { await Tavri.store.recarregar(); } catch { return; /* tenta de novo na próxima volta */ }
    const publicados = Tavri.agulha.virar(antes, estado().posts);
    if (publicados) Tavri.aviso(`${Tavri.sozinho(publicados, "post entrou", "posts entraram")} no ar.`, { href: "mural.html", rotulo: "Ver mural" });
    setTimeout(() => { pintar(); Tavri.atualizarConta(publicados > 0); }, publicados ? 760 : 0);
  }
  function acompanharRelogio() {
    setInterval(atualizar, 20000);
    document.addEventListener("visibilitychange", atualizar);
  }

  Tavri.montar("escaleta").then(() => {
    const { hoje, janela: limites } = estado();
    const pedido = params.get("dia");
    dia = pedido && pedido >= limites.de && pedido <= limites.ate ? pedido : hoje;
    janela = hoje;
    painel = Tavri.criarPainel({ depois, marcar });
    ligarEventos();
    ligarBarraMini();
    pintarDias();
    pintar();
    Tavri.atualizarConta(false);
    acompanharRelogio();
  }).catch((erro) => Tavri.erroDeCarga(erro));
})(window.Tavri);
