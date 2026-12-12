/* Tavri — escaleta: régua de horas, faixas, filtros e busca; a gaveta lateral e a agulha moram em painel.js e agulha.js. */
(function (Tavri) {
  const $ = (s) => document.querySelector(s);
  const params = new URLSearchParams(location.search);
  const OPCOES = [["", "Todos"], ["rascunho", "Na gaveta"], ["grade", "Na grade"], ["no-ar", "No ar"], ["falha", "Falhou"]];
  let dia = "";
  let janela = ""; // primeiro dos três dias mostrados nas abas
  let gavetaAberta = window.innerWidth >= 700;
  let busca = "";
  let filtro = "";
  let tudo = false; // mostra a manhã que já passou
  let painel = null;
  let diaPintado = ""; // as faixas só deslizam quando o dia muda, não a cada tecla da busca

  const estado = () => Tavri.store.estado;
  const doDia = () => estado().posts.filter((p) => p.dia === dia && p.status !== "rascunho").sort((a, b) => a.hora.localeCompare(b.hora));
  const casa = (p) => (!filtro || p.status === filtro) && (!busca || Tavri.norm(`${p.titulo} ${p.texto} ${p.tags.join(" ")}`).includes(busca));
  const corteDaManha = () => (dia !== estado().hoje || tudo || busca || filtro ? Tavri.regras.horaInicio : Math.max(Tavri.regras.horaInicio, Math.floor(Tavri.min(estado().relogio) / 60) - 1));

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
  const definirFiltro = (valor) => { filtro = valor; $(`#filtro input[value="${valor}"]`).checked = true; pintar(); };
  const limparBusca = () => { busca = ""; $("#q").value = ""; $("#q-mini").value = ""; };

  /* ---------- gaveta de rascunhos ---------- */
  function pintarGaveta() {
    const mostra = !filtro || filtro === "rascunho";
    const lista = mostra ? estado().posts.filter((p) => p.status === "rascunho" && casa(p)) : [];
    $("#gaveta-lista").hidden = !mostra;
    $("#n-gaveta").textContent = `· ${lista.length}`;
    $("#rascunhos").innerHTML = lista.length
      ? lista.map((p) => `<button class="rascunho" type="button" data-id="${p.id}"><span>${Tavri.esc(p.titulo)}</span><span class="rascunho__acao">${Tavri.icone("relogio")}Agendar</span></button>`).join("")
      : `<p class="hint">${busca ? "Nenhum rascunho com essa busca." : "A gaveta guarda rascunhos sem dia e horário. Um brief novo cria o primeiro."}</p>`;
    aplicarGaveta();
    return lista.length;
  }
  /** No celular a gaveta começa recolhida e abre pelo título. */
  function aplicarGaveta() {
    $("#rascunhos").hidden = !gavetaAberta;
    $("#gaveta-toggle").setAttribute("aria-expanded", String(gavetaAberta));
  }

  /* ---------- régua ---------- */
  function contagem(posts, visiveis, naGaveta) {
    const rascunhos = estado().posts.filter((p) => p.status === "rascunho").length;
    if (filtro === "rascunho") return busca ? `${naGaveta} de ${rascunhos} na gaveta` : `${rascunhos} na gaveta`;
    if (filtro) return `${visiveis.length} de ${posts.length} posts neste dia`;
    if (busca) return `${visiveis.length} de ${posts.length} posts neste dia · ${naGaveta} de ${rascunhos} na gaveta`;
    return "";
  }
  /** O número de cada filtro fica no próprio filtro: posts do dia e, na gaveta, todos os rascunhos. */
  function pintarContas(posts) {
    document.querySelectorAll("#filtro [data-n]").forEach((el) => {
      const st = el.dataset.n;
      const gaveta = estado().posts.filter((p) => p.status === "rascunho").length;
      el.textContent = st === "rascunho" ? gaveta : st ? posts.filter((p) => p.status === st).length : posts.length + gaveta;
    });
  }
  const botaoRetentar = (p) => {
    const hora = Tavri.store.proximoLivre(estado().hoje, p.id);
    return `<button type="button" class="btn faixa__acao" data-retentar="${p.id}">${hora ? `Tentar de novo às ${hora}` : "Reagendar"}</button>`;
  };
  /** Cartão: status e canal, título, trecho da legenda, miniatura real e a pista de que abre para editar. */
  function faixaHtml(p) {
    const st = Tavri.STATUS[p.status];
    const falha = p.status === "falha" ? `<span class="motivo">${Tavri.esc(p.erro)}</span>` : "";
    const miniatura = p.imagem ? `<img class="miniatura" src="${p.imagem.url}" alt="" width="64" height="64" loading="lazy" decoding="async">` : "";
    const acao = p.status === "no-ar" || p.status === "enviando" ? "Ver post" : "Editar";
    return `<li class="slot" data-hora="${p.hora}" ${casa(p) ? "" : "hidden"}><span class="slot__hora num">${p.hora}</span><div class="faixa" data-id="${p.id}" data-status="${p.status}"><button type="button" class="faixa__abrir" aria-label="${acao}: ${Tavri.esc(p.titulo)}, ${st.rotulo}, às ${p.hora}"><span class="linha1"><span class="status status--${st.classe}">${st.rotulo}</span><span class="etiqueta">${Tavri.icone(Tavri.redeDe(p.canal))}${Tavri.canalDe(p.canal)}</span></span><span class="faixa__corpo"><span class="faixa__texto"><span class="tit">${Tavri.esc(p.titulo)}</span><span class="trecho">${Tavri.esc(p.texto)}</span><span class="marcas">${p.tags.map((t) => `#${Tavri.esc(t)}`).join(" ")}</span>${falha}</span>${miniatura}</span><span class="faixa__editar">${acao}${Tavri.icone("dir")}</span></button>${p.status === "falha" ? botaoRetentar(p) : ""}</div></li>`;
  }
  function vazioDoDia() {
    const vazia = estado().posts.length === 0;
    return `<div class="vazio"><h3>${vazia ? "Sua escaleta está vazia" : "Nada na grade neste dia"}</h3><p>Descreva o que quer comunicar e o Tavri monta o texto e as hashtags. Você revisa e escolhe o horário.</p><div class="vazio__acoes"><a class="btn btn--primary" href="brief.html">Escrever um brief</a></div></div>`;
  }
  function resumoDaManha(posts, corte) {
    const antes = posts.filter((p) => Tavri.min(p.hora) < corte);
    if (antes.length) {
      const falhas = antes.filter((p) => p.status === "falha").length;
      return `<div class="passado"><p>Antes das ${String(corte / 60).padStart(2, "0")}:00: ${antes.filter((p) => p.status === "no-ar").length} no ar${falhas ? `, ${falhas} falhou` : ""}.</p><button class="link" type="button" id="mostrar">Mostrar a manhã</button></div>`;
    }
    return tudo && dia === estado().hoje && corte < 12 * 60 ? `<div class="passado"><p>Grade completa do dia.</p><button class="link" type="button" id="recolher">Recolher a manhã</button></div>` : "";
  }
  function pintar() {
    const naGaveta = pintarGaveta();
    $("#grade").hidden = filtro === "rascunho";
    const palco = $("#palco");
    const posts = doDia();
    const visiveis = posts.filter(casa);
    $("#aviso-canal").hidden = !!estado().canal;
    $("#contagem").textContent = contagem(posts, visiveis, naGaveta);
    pintarContas(posts);
    pintarMini();
    if (!posts.length) { palco.innerHTML = vazioDoDia(); return; }
    const corte = corteDaManha() * 60;
    const agulha = dia === estado().hoje ? `<div class="agulha" id="agulha" aria-hidden="true"><b id="agulha-hora">${estado().relogio}</b></div>` : "";
    const nada = (busca || filtro) && !visiveis.length ? `<div class="vazio" style="margin-bottom:16px"><h3>Nenhum post encontrado</h3><p>Nada neste dia combina com a busca ou o filtro atual.</p><button class="btn" type="button" id="limpar">Limpar busca e filtro</button></div>` : "";
    palco.innerHTML = `${nada}${resumoDaManha(posts, corte)}<div class="regua"><ol class="slots">${posts.filter((p) => Tavri.min(p.hora) >= corte).map(faixaHtml).join("")}</ol>${agulha}</div>`;
    const novoDia = dia !== diaPintado;
    if (novoDia) { diaPintado = dia; $(".slots").classList.add("entrando"); }
    Tavri.agulha.observar(agulha ? $(".regua") : null);
    if (novoDia) Tavri.agulha.varrer(estado().relogio);
    else Tavri.agulha.posicionar(estado().relogio);
    const liga = (id, fn) => { const el = $(id); if (el) el.addEventListener("click", fn); };
    liga("#mostrar", () => { tudo = true; pintar(); });
    liga("#recolher", () => { tudo = false; pintar(); });
    liga("#limpar", () => { limparBusca(); filtro = ""; $("#filtro input[value='']").checked = true; pintar(); });
    marcar(painel.aberto() && painel.aberto().post.id);
  }
  /** O card em edição fica marcado enquanto a gaveta lateral está aberta. */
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
    const atual = OPCOES.find((o) => o[0] === filtro);
    const d = Tavri.diaInfo(dia);
    $("#mini-dia").textContent = `${d.curto}${d.hoje ? " · hoje" : ""}${filtro ? ` · ${atual[1]}` : ""}`;
  }
  function alternarBuscaMini(mostrar) {
    $("#mini-busca").hidden = !mostrar;
    $("#mini-dia").hidden = mostrar;
    if (mostrar) $("#q-mini").focus();
  }
  function ligarBarraMini() {
    Tavri.menu($("#mini-filtro"), () => OPCOES.map(([valor, rotulo]) => ({ rotulo, marcado: filtro === valor, acao: () => definirFiltro(valor) })));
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
    $("#filtro").addEventListener("change", (e) => definirFiltro(e.target.value));
    $("#q").addEventListener("input", (e) => { $("#q-mini").value = e.target.value; busca = Tavri.norm(e.target.value.trim()); pintar(); });
    $("#abrir-busca").addEventListener("click", (e) => {
      const aberta = $(".barra").classList.toggle("com-busca");
      e.currentTarget.setAttribute("aria-expanded", String(aberta));
      if (aberta) $("#q").focus();
    });
    $("#gaveta-toggle").addEventListener("click", () => { gavetaAberta = !gavetaAberta; aplicarGaveta(); });
    $("#rascunhos").addEventListener("click", (e) => { const b = e.target.closest("[data-id]"); if (b) painel.tentarAbrir(b.dataset.id, b); });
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
