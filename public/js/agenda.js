/* Crenvo — agenda: pauta por horário, rascunhos colapsáveis, busca, filtro por status e onboarding guiado. */
(function (Crenvo) {
  const $ = (s) => document.querySelector(s);
  const params = new URLSearchParams(location.search);
  const t = Crenvo.t;
  const OPCOES = [["", "todos"], ["rascunho", "rascunhos"], ["agendado", "agendados"], ["publicado", "publicados"], ["falha", "falharam"]].map(([valor, chave]) => [valor, t(`agenda.${chave}`)]);
  let dia = "";
  let janela = "";
  let rascunhosAbertos = false;
  let busca = "";
  let filtro = "";
  let tudo = false;
  let painel = null;

  const estado = () => Crenvo.store.estado;
  const doDia = () => estado().posts.filter((p) => p.dia === dia && p.status !== "rascunho").sort((a, b) => a.hora.localeCompare(b.hora));
  const casa = (p) => (!filtro || p.status === filtro) && (!busca || Crenvo.norm(`${p.titulo} ${p.texto} ${p.tags.join(" ")}`).includes(busca));
  const corteDaManha = () => (dia !== estado().hoje || tudo || busca || filtro ? Crenvo.regras.horaInicio : Math.max(Crenvo.regras.horaInicio, Math.floor(Crenvo.min(estado().relogio) / 60) - 1));
  const rotuloFiltro = (valor) => (OPCOES.find((o) => o[0] === valor) || OPCOES[0])[1];

  function pintarDias() {
    const { janela: limites } = estado();
    if (dia < janela) janela = dia;
    else if (dia > Crenvo.somarDias(janela, 2)) janela = Crenvo.somarDias(dia, -2);
    $("#dias").innerHTML = [0, 1, 2].map((n) => {
      const d = Crenvo.diaInfo(Crenvo.somarDias(janela, n));
      const rotulo = d.hoje ? `<span class="d-longo">${t("data.hojeCom", { data: d.curto })}</span><span class="d-curto">${t("data.hojeCurto")}</span>` : d.curto;
      return `<label><input type="radio" name="dia" value="${d.id}" ${d.id === dia ? "checked" : ""}><span>${rotulo}</span></label>`;
    }).join("");
    $("#titulo-dia").textContent = Crenvo.diaInfo(dia).longo;
    $("#dia-ant").disabled = dia <= limites.de;
    $("#dia-prox").disabled = dia >= limites.ate;
  }
  async function irPara(novo) {
    if (novo === dia) return true;
    if (!(await painel.fecharSeguro())) { pintarDias(); return false; }
    dia = novo;
    pintarDias();
    pintar();
    return true;
  }
  const vizinho = (n) => () => irPara(Crenvo.somarDias(dia, n));
  const definirFiltro = (valor) => { filtro = valor; pintar(); };
  const limparBusca = () => { busca = ""; $("#q").value = ""; };

  function contasDeStatus(posts) {
    const rascunhos = estado().posts.filter((p) => p.status === "rascunho").length;
    return {
      "": posts.length + rascunhos,
      rascunho: rascunhos,
      agendado: posts.filter((p) => p.status === "agendado").length,
      publicado: posts.filter((p) => p.status === "publicado").length,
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
  function pintarControlesFiltro(posts, visiveis, nRascunhos) {
    const btn = $("#filtro-status");
    const rotulo = rotuloFiltro(filtro);
    $("#filtro-status-rotulo").textContent = filtro ? rotulo : t("agenda.statusFiltro", { rotulo });
    btn.classList.toggle("filtro-select--ativo", !!filtro);

    const falhas = posts.filter((p) => p.status === "falha").length;
    const chips = [];
    if (filtro) {
      chips.push(`<button type="button" class="filtro-chip" data-limpar-filtro aria-label="${Crenvo.esc(t("agenda.removerFiltro", { rotulo }))}"><span>${Crenvo.esc(rotulo)}</span>${Crenvo.icone("fechar")}</button>`);
    }
    if (busca) {
      const termo = $("#q").value.trim();
      chips.push(`<button type="button" class="filtro-chip" data-limpar-busca aria-label="${t("agenda.limparBusca")}"><span>“${Crenvo.esc(termo)}”</span>${Crenvo.icone("fechar")}</button>`);
    }
    if (falhas > 0 && filtro !== "falha") {
      chips.push(`<button type="button" class="kpi-excecao" data-ir-falha><span class="kpi-excecao__ponto" aria-hidden="true"></span>${t("agenda.falhas", { n: falhas })}</button>`);
    }
    const textoContagem = contagem(posts, visiveis, nRascunhos);
    $("#filtro-chips").innerHTML = chips.join("");
    $("#contagem").textContent = textoContagem;
    $("#barra-chips").hidden = !chips.length && !textoContagem;
  }

  function contagem(posts, visiveis, nRascunhos) {
    const totalRascunhos = estado().posts.filter((p) => p.status === "rascunho").length;
    if (filtro === "rascunho") return busca ? t("agenda.contaRascunhosBusca", { n: nRascunhos, total: totalRascunhos }) : t("agenda.contaRascunhos", { total: totalRascunhos });
    if (filtro) return t("agenda.contaDia", { n: visiveis.length, total: posts.length });
    if (busca) return t("agenda.contaTudo", { n: visiveis.length, total: posts.length, nr: nRascunhos, tr: totalRascunhos });
    return "";
  }
  const botaoRetentar = (p) => {
    const hora = Crenvo.store.proximoLivre(estado().hoje, p.id);
    return `<button type="button" class="btn btn--mini bloco__acao" data-retentar="${p.id}">${hora ? t("agenda.tentarAs", { hora }) : t("painel.reagendar")}</button>`;
  };
  function blocoHtml(p, isRascunho) {
    const st = Crenvo.STATUS[p.status];
    const falha = p.status === "falha" ? `<span class="motivo">${Crenvo.esc(Crenvo.textoDoServidor(p.erro))}</span>` : "";
    const miniatura = p.imagem ? `<img class="miniatura" src="${p.imagem.url}" alt="" width="42" height="42" loading="lazy" decoding="async">` : "";
    const acao = t(isRascunho ? "agenda.acaoAgendar" : p.status === "publicado" || p.status === "enviando" ? "agenda.acaoVer" : "agenda.acaoEditar");
    const horaCol = isRascunho
      ? `<span class="slot__hora slot__hora--rascunho">${t("agenda.semHora")}</span>`
      : `<span class="slot__hora num">${p.hora}</span>`;
    const slotAttr = isRascunho ? `class="slot slot--rascunho"` : `class="slot" data-hora="${p.hora}" ${casa(p) ? "" : "hidden"}`;
    const labelHora = isRascunho ? t("status.rascunho") : t("agenda.rotuloHora", { status: st.rotulo, hora: p.hora });
    return `<li ${slotAttr}>${horaCol}<div class="bloco ${isRascunho ? "bloco--rascunho" : ""}" data-id="${p.id}" data-status="${p.status}"><button type="button" class="bloco__abrir" aria-label="${acao}: ${Crenvo.esc(p.titulo)}, ${labelHora}">${miniatura}<span class="bloco__texto"><span class="tit">${Crenvo.esc(p.titulo)}</span><span class="trecho">${Crenvo.esc(p.texto)}</span>${falha}</span><span class="bloco__meta"><span class="etiqueta">${Crenvo.icone(Crenvo.redeDe(p.canal))}<span class="etiqueta__txt">${Crenvo.canalDe(p.canal)}</span></span><span class="status status--${st.classe}">${st.rotulo}</span></span></button>${p.status === "falha" ? botaoRetentar(p) : ""}</div></li>`;
  }
  function rascunhosHtml(rascunhos) {
    if (filtro && filtro !== "rascunho") return "";
    if (!rascunhos.length) {
      if (filtro !== "rascunho") return "";
      if (busca) {
        return `<div class="vazio"><h3>${t("agenda.rascunhosNada")}</h3><p>${t("agenda.rascunhosNadaTexto")}</p><button class="btn" type="button" id="limpar">${t("agenda.limparTudo")}</button></div>`;
      }
      return `<div class="vazio"><h3>${t("agenda.semRascunhos")}</h3><p>${t("agenda.semRascunhosTexto")}</p><div class="vazio__acoes"><a class="btn btn--primary" href="brief.html">${t("comum.novoPost")}</a></div></div>`;
    }
    const expandida = filtro === "rascunho" || rascunhosAbertos;
    const itens = expandida ? rascunhos.map((p) => blocoHtml(p, true)).join("") : "";
    return `<div class="rascunhos-bloco" id="rascunhos-lista"><div class="rascunhos-bloco__cab"><button class="rascunhos-toggle" type="button" id="rascunhos-toggle" aria-expanded="${expandida}" aria-controls="rascunhos"><span>${t("agenda.rascunhos")}</span><span class="num mute" id="n-rascunhos">${rascunhos.length}</span>${Crenvo.icone("baixo")}</button></div><ol class="slots slots--rascunhos" id="rascunhos" ${expandida ? "" : "hidden"}>${itens}</ol></div>`;
  }
  function vazioDoDia() {
    const semPosts = estado().posts.length === 0;
    if (semPosts && !estado().canal) {
      return `<div class="inicio-guia">
        <div>
          <p class="eyebrow">${t("agenda.primeirosPassos")}</p>
          <h2 class="h3">${t("agenda.configure")}</h2>
        </div>
        <ol class="inicio-guia__passos">
          <li class="inicio-guia__passo">
            <div><strong>${t("agenda.passo1")}</strong><p class="small mute">${t("agenda.passo1Texto")}</p></div>
            <a class="btn" href="conta.html#canal">${t("comum.conectarCanal")}</a>
          </li>
          <li class="inicio-guia__passo">
            <div><strong>${t("agenda.passo2")}</strong><p class="small mute">${t("agenda.passo2Texto")}</p></div>
            <a class="btn btn--primary" href="brief.html">${t("comum.novoPost")}</a>
          </li>
        </ol>
      </div>`;
    }
    return `<div class="vazio"><h3>${t(semPosts ? "agenda.vazia" : "agenda.nadaNoDia")}</h3><p>${t("agenda.vaziaTexto")}</p><div class="vazio__acoes"><a class="btn btn--primary" href="brief.html">${t("comum.novoPost")}</a></div></div>`;
  }
  function resumoDaManha(posts, corte) {
    const antes = posts.filter((p) => Crenvo.min(p.hora) < corte);
    if (antes.length) {
      const falhas = antes.filter((p) => p.status === "falha").length;
      const frase = t(falhas ? "agenda.antesFalha" : "agenda.antes", { hora: `${String(corte / 60).padStart(2, "0")}:00`, n: antes.filter((p) => p.status === "publicado").length, f: falhas });
      return `<div class="passado"><p>${frase}</p><button class="link" type="button" id="mostrar">${t("agenda.mostrarManha")}</button></div>`;
    }
    return tudo && dia === estado().hoje && corte < 12 * 60 ? `<div class="passado"><p>${t("agenda.completa")}</p><button class="link" type="button" id="recolher">${t("agenda.recolherManha")}</button></div>` : "";
  }
  function ligarAcoesPalco() {
    const liga = (id, fn) => { const el = $(id); if (el) el.addEventListener("click", fn); };
    liga("#mostrar", () => { tudo = true; pintar(); });
    liga("#recolher", () => { tudo = false; pintar(); });
    liga("#limpar", () => { limparBusca(); filtro = ""; pintar(); });
    liga("#rascunhos-toggle", () => {
      rascunhosAbertos = !rascunhosAbertos;
      pintar();
      const btn = $("#rascunhos-toggle");
      if (btn) btn.focus();
    });
  }
  function pintar() {
    const palco = $("#palco");
    const posts = doDia();
    const visiveis = posts.filter(casa);
    const mostraRascunhos = !filtro || filtro === "rascunho";
    const rascunhos = mostraRascunhos ? estado().posts.filter((p) => p.status === "rascunho" && casa(p)) : [];
    const nRascunhos = rascunhos.length;
    $("#aviso-canal").hidden = !!estado().canal;
    pintarControlesFiltro(posts, visiveis, nRascunhos);

    const blocoRascunhos = rascunhosHtml(rascunhos);
    if (filtro === "rascunho") {
      Crenvo.relogio.observar(null);
      palco.innerHTML = blocoRascunhos;
      ligarAcoesPalco();
      marcar(painel.aberto() && painel.aberto().post.id);
      return;
    }
    if (!posts.length) {
      Crenvo.relogio.observar(null);
      palco.innerHTML = `${blocoRascunhos}${vazioDoDia()}`;
      ligarAcoesPalco();
      marcar(painel.aberto() && painel.aberto().post.id);
      return;
    }
    const corte = corteDaManha() * 60;
    const agoraLinha = dia === estado().hoje ? `<div class="agora-linha" id="agora-linha" aria-hidden="true"><b id="agora-hora">${estado().relogio}</b></div>` : "";
    const nada = (busca || filtro) && !visiveis.length && !nRascunhos
      ? `<div class="vazio vazio--antes"><h3>${t("agenda.nada")}</h3><p>${t("agenda.nadaTexto")}</p><button class="btn" type="button" id="limpar">${t("agenda.limparTudo")}</button></div>`
      : "";
    palco.innerHTML = `${nada}${blocoRascunhos}${resumoDaManha(posts, corte)}<div class="pauta"><ol class="slots">${posts.filter((p) => Crenvo.min(p.hora) >= corte).map((p) => blocoHtml(p, false)).join("")}</ol>${agoraLinha}</div>`;
    Crenvo.relogio.observar(agoraLinha ? $(".pauta") : null);
    Crenvo.relogio.posicionar(estado().relogio);
    ligarAcoesPalco();
    marcar(painel.aberto() && painel.aberto().post.id);
  }
  function marcar(id) {
    document.querySelectorAll("[data-id].ativa").forEach((el) => el.classList.remove("ativa"));
    if (id) document.querySelectorAll(`[data-id="${id}"]`).forEach((el) => el.classList.add("ativa"));
  }
  function depois(resultado) {
    if (resultado && resultado.dia) dia = resultado.dia;
    pintarDias();
    pintar();
    if (resultado && resultado.id) document.querySelectorAll(`.slot [data-id="${resultado.id}"]`).forEach((el) => el.parentElement.classList.add("entra"));
    if (resultado && resultado.aviso) Crenvo.aviso(resultado.aviso);
  }
  async function retentar(id) {
    try {
      const p = await Crenvo.store.tentarDeNovo(id);
      dia = p.dia;
      depois({ aviso: t("agenda.reagendadoHoje", { hora: p.hora }) });
    } catch (erro) {
      if (erro.codigo === "sem_horario_hoje") painel.tentarAbrir(id, document.querySelector(`[data-retentar="${id}"]`));
      else Crenvo.avisarErro(erro);
    }
  }

  function ligarEventos() {
    $("#dias").addEventListener("change", (e) => irPara(e.target.value));
    $("#dia-ant").addEventListener("click", vizinho(-1));
    $("#dia-prox").addEventListener("click", vizinho(1));
    Crenvo.calendario($("#dia-cal"), { valor: () => dia, contagem: (id) => estado().posts.filter((p) => p.dia === id && p.status !== "rascunho").length, aoEscolher: irPara });
    $("#filtro-status .selecao-seta").innerHTML = Crenvo.icone("baixo");
    Crenvo.menu($("#filtro-status"), opcoesMenuFiltro);
    $("#q").addEventListener("input", (e) => { busca = Crenvo.norm(e.target.value.trim()); pintar(); });
    $("#filtro-chips").addEventListener("click", (e) => {
      if (e.target.closest("[data-limpar-filtro]")) { definirFiltro(""); return; }
      if (e.target.closest("[data-limpar-busca]")) { limparBusca(); pintar(); return; }
      if (e.target.closest("[data-ir-falha]")) { definirFiltro("falha"); }
    });
    $("#palco").addEventListener("click", (e) => {
      const r = e.target.closest("[data-retentar]");
      if (r) { retentar(r.dataset.retentar); return; }
      const f = e.target.closest(".bloco__abrir");
      if (f) painel.tentarAbrir(f.parentElement.dataset.id, f);
    });
  }

  async function atualizar() {
    if (document.hidden || painel.aberto()) return;
    const antes = new Map(estado().posts.map((p) => [p.id, p.status]));
    try { await Crenvo.store.recarregar(); } catch { return; }
    const publicados = Crenvo.relogio.novosPublicados(antes, estado().posts);
    if (publicados) Crenvo.aviso(t("agenda.publicou", { n: publicados }), { href: "publicados.html", rotulo: t("agenda.verPublicados") });
    pintar();
  }
  function acompanharRelogio() {
    setInterval(atualizar, 20000);
    document.addEventListener("visibilitychange", atualizar);
  }

  Crenvo.montar("agenda").then(() => {
    const { hoje, janela: limites } = estado();
    const pedido = params.get("dia");
    dia = pedido && pedido >= limites.de && pedido <= limites.ate ? pedido : hoje;
    janela = hoje;
    painel = Crenvo.criarPainel({ depois, marcar });
    ligarEventos();
    pintarDias();
    pintar();
    acompanharRelogio();
  }).catch((erro) => Crenvo.erroDeCarga(erro));
})(window.Crenvo);
