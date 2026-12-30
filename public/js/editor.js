/* Crenvo — editor de post compartilhado (drawer da agenda e tela Novo post): canal, dia, horário, imagem, título, texto, hashtags e prévia. */
window.Crenvo = window.Crenvo || {};
(function (Crenvo) {
  const TIPOS_DE_IMAGEM = "image/*";
  const t = Crenvo.t;

  function opcoes(valores, escolhido, vazio) {
    const itens = vazio ? [["", t("ed.escolher")], ...valores] : valores;
    return itens.map(([v, rotulo]) => `<li role="option" data-valor="${v}" aria-selected="${v === escolhido}">${rotulo}</li>`).join("");
  }
  function selecao(nome, id, lock, rotuloAtual, lista) {
    return `<div class="selecao" data-selecao>
      <button type="button" class="select selecao-botao" id="${id(nome)}" data-selecao-botao aria-haspopup="listbox" aria-expanded="false" ${lock}><span data-selecao-rotulo>${rotuloAtual}</span><span class="selecao-seta" aria-hidden="true">${Crenvo.icone("baixo")}</span></button>
      <ul class="selecao-lista" data-selecao-lista role="listbox" hidden>${lista}</ul>
    </div>`;
  }
  function rotuloDe(valores, escolhido, vazio) {
    const achado = valores.find(([v]) => v === escolhido);
    return achado ? achado[1] : vazio ? t("ed.escolher") : "";
  }
  function ligarSelecoes(raiz, valoresIniciais) {
    raiz.querySelectorAll("[data-selecao]").forEach((caixa) => {
      const botao = caixa.querySelector("[data-selecao-botao]");
      const lista = caixa.querySelector("[data-selecao-lista]");
      const itens = [...lista.querySelectorAll("[role=option]")];
      botao.value = valoresIniciais[botao.id] ?? "";
      let ativa = Math.max(0, itens.findIndex((i) => i.getAttribute("aria-selected") === "true"));
      const pintar = () => itens.forEach((i, n) => i.classList.toggle("ativa", n === ativa));
      const fechar = () => { lista.hidden = true; botao.setAttribute("aria-expanded", "false"); };
      const abrir = () => {
        if (botao.disabled) return;
        ativa = Math.max(0, itens.findIndex((i) => i.getAttribute("aria-selected") === "true"));
        pintar(); lista.hidden = false; botao.setAttribute("aria-expanded", "true");
        lista.scrollIntoView({ block: "nearest" });
        const fora = (e) => { if (!caixa.contains(e.target)) { fechar(); document.removeEventListener("mousedown", fora); } };
        document.addEventListener("mousedown", fora);
      };
      const escolher = (item) => {
        itens.forEach((i) => i.setAttribute("aria-selected", String(i === item)));
        botao.querySelector("[data-selecao-rotulo]").textContent = item.textContent.trim();
        botao.value = item.dataset.valor;
        fechar(); botao.focus();
        botao.dispatchEvent(new Event("change", { bubbles: true }));
      };
      botao.addEventListener("click", () => (lista.hidden ? abrir() : fechar()));
      botao.addEventListener("keydown", (e) => {
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          e.preventDefault();
          if (lista.hidden) abrir();
          else { ativa = Math.min(itens.length - 1, Math.max(0, ativa + (e.key === "ArrowDown" ? 1 : -1))); pintar(); itens[ativa].scrollIntoView({ block: "nearest" }); }
        } else if (e.key === "Escape") { if (!lista.hidden) { e.stopPropagation(); fechar(); } }
        else if ((e.key === "Enter" || e.key === " ") && !lista.hidden) { e.preventDefault(); escolher(itens[ativa]); }
        else if (e.key === "Home" && !lista.hidden) { ativa = 0; pintar(); }
        else if (e.key === "End" && !lista.hidden) { ativa = itens.length - 1; pintar(); }
      });
      itens.forEach((item, n) => {
        item.addEventListener("mouseenter", () => { ativa = n; pintar(); });
        item.addEventListener("mousedown", (e) => { e.preventDefault(); escolher(item); });
      });
    });
  }
  const dias = () => Array.from({ length: Crenvo.regras.diasAFrente + 1 }, (_, n) => {
    const i = Crenvo.diaInfo(Crenvo.somarDias(Crenvo.hoje, n));
    return [i.id, i.hoje ? t("data.hojeSel", { data: Crenvo.data.curta(i.id) }) : i.sel];
  });

  function html(o, post, id, lock) {
    const ia = o.somenteLeitura ? "" : `
        <div class="ia-linha">
          <button type="button" class="btn btn--mini" data-regerar>${Crenvo.icone("atualizar")}${t("ed.outraVersao")}</button>
          <button type="button" class="btn btn--mini" data-ajustar>${t("ed.ajustarTom")}${Crenvo.icone("baixo")}</button>
          <button type="button" class="link link--quiet" data-desfazer hidden>${t("ed.desfazer")}</button>
          <button data-info="${Crenvo.esc(t("ed.versaoInfo", { origem: o.origemDaVersao, teto: Crenvo.regras.tetoDia }))}" data-rotulo="${t("ed.versaoRotulo")}"></button>
        </div>`;
    const agenda = `
      <div class="agenda" data-campo>
        <div class="field"><label for="${id("canal")}">${t("ed.canal")} <button data-info="${t("ed.canalInfo")}" data-rotulo="${t("ed.canalRotulo")}"></button></label>${selecao("canal", id, lock, rotuloDe(Crenvo.regras.canais.map((c) => [c.id, c.label]), post.canal), opcoes(Crenvo.regras.canais.map((c) => [c.id, c.label]), post.canal))}</div>
        <div class="dupla">
          <div class="field"><label for="${id("dia")}">${t("ed.dia")}</label>${selecao("dia", id, lock, rotuloDe(dias(), post.dia, true), opcoes(dias(), post.dia, true))}</div>
          <div class="field"><label for="${id("hora")}">${t("ed.horario")}</label>${selecao("hora", id, lock, rotuloDe(Crenvo.regras.horarios.map((h) => [h, h]), post.hora, true), opcoes(Crenvo.regras.horarios.map((h) => [h, h]), post.hora, true))}</div>
        </div>
        ${o.dica ? `<p class="hint" id="${id("dica")}">${Crenvo.esc(o.dica)}</p>` : ""}
        <p class="err" id="${id("erro-agenda")}" hidden></p>
      </div>`;
    const anexo = `
      <div class="field" data-campo>
        <span class="label" id="${id("lbl-img")}">${t("ed.imagem")} <span class="hint" data-exigencia></span></span>
        <div class="anexo" data-anexo aria-labelledby="${id("lbl-img")}"></div>
        <p class="err" id="${id("erro-img")}" hidden></p>
      </div>`;
    return `${agenda}${anexo}
      <div class="field" data-campo>
        <label for="${id("titulo")}">${t("ed.titulo")}</label>
        <input class="input" id="${id("titulo")}" maxlength="${Crenvo.regras.tituloMax}" autocomplete="off" ${lock} aria-describedby="${id("erro-titulo")}">
        <p class="err" id="${id("erro-titulo")}" hidden></p>
      </div>
      <div class="field" data-campo>
        <label for="${id("texto")}">${t("ed.texto")}</label>
        <textarea class="textarea" id="${id("texto")}" rows="3" ${lock} aria-describedby="${id("cont")} ${id("erro-texto")}"></textarea>
        <div class="meta"><span class="hint">${t("ed.limite")}</span><span class="num hint contador" id="${id("cont")}"></span></div>${ia}
        <p class="err" id="${id("erro-texto")}" hidden></p>
      </div>
      <div class="field" data-campo>
        <span class="label" id="${id("lbl-tags")}">${t("ed.hashtags")}</span>
        <ul class="chips" aria-labelledby="${id("lbl-tags")}" data-chips></ul>
        ${o.somenteLeitura ? "" : `<div class="add"><label class="visually-hidden" for="${id("nova")}">${t("ed.novaHashtag")}</label><input class="input" id="${id("nova")}" placeholder="${t("ed.novaHashtag")}" autocomplete="off" maxlength="30"><button type="button" class="btn" data-add>${t("ed.adicionar")}</button></div>`}
      </div>
      <div class="field" data-campo>
        <span class="label">${t("ed.previa")} <button data-info="${t("ed.previaInfo")}" data-rotulo="${t("ed.previaRotulo")}"></button></span>
        <figure class="previa" data-previa>
          <figcaption class="previa__cab" data-previa-cab></figcaption>
          <div class="previa__corpo"><img class="previa__img" data-previa-img alt="" hidden><p class="previa__falta" data-previa-falta hidden>${t("ed.previaFalta")}</p><div><p data-previa-texto></p><p class="tags" data-previa-tags></p></div></div>
        </figure>
      </div>`;
  }

  Crenvo.editor = function (raiz, post, opcoesEditor) {
    const o = Object.assign({ prefixo: "ed", somenteLeitura: false, aoMudar: null, gerarOutra: null, origemDaVersao: t("ed.origemAtual") }, opcoesEditor);
    const id = (n) => `${o.prefixo}-${n}`;
    raiz.innerHTML = html(o, post, id, o.somenteLeitura ? "disabled" : "");
    const $ = (s) => raiz.querySelector(s);
    const campo = (n) => $(`#${id(n)}`);
    const texto = campo("texto");
    const titulo = campo("titulo");
    ligarSelecoes(raiz, { [id("canal")]: post.canal, [id("dia")]: post.dia, [id("hora")]: post.hora });
    const canal = campo("canal");
    let tags = post.tags.slice();
    let imagem = post.imagem || null;
    let anterior = null;
    texto.value = post.texto;
    titulo.value = post.titulo;

    const valores = () => ({ titulo: titulo.value.trim(), texto: texto.value.trim(), tags: tags.slice(), dia: campo("dia").value, hora: campo("hora").value, canal: canal.value, imagem });
    const assinatura = () => JSON.stringify(Object.assign(valores(), { imagem: imagem && imagem.url }));
    let inicial = "";

    function contar() {
      const n = texto.value.length;
      const cont = campo("cont");
      cont.textContent = `${n} / ${Crenvo.regras.limite}`;
      cont.classList.toggle("estouro", n > Crenvo.regras.limite);
      cont.setAttribute("aria-label", t(n > Crenvo.regras.limite ? "ed.contadorAcima" : "ed.contadorRotulo", { n, max: Crenvo.regras.limite }));
    }
    function pintarTags() {
      $("[data-chips]").innerHTML = tags.length ? tags.map((tag, i) => `<li class="chip"><span>#${Crenvo.esc(tag)}</span>${o.somenteLeitura ? "" : `<button type="button" class="icon-btn" data-rm="${i}" aria-label="${Crenvo.esc(Crenvo.t("ed.removerTag", { tag }))}">${Crenvo.icone("fechar")}</button>`}</li>`).join("") : `<li class="hint">${t("ed.semHashtags")}</li>`;
    }
    function pintarAnexo(resumo) {
      const escolher = o.somenteLeitura ? "" : `<input class="visually-hidden" type="file" id="${id("arquivo")}" accept="${TIPOS_DE_IMAGEM}" tabindex="-1" aria-hidden="true"><button type="button" class="btn btn--mini" data-escolher-arquivo>${Crenvo.icone("imagem")}${t(imagem ? "ed.trocar" : "ed.anexar")}</button>`;
      $("[data-anexo]").innerHTML = imagem
        ? `<img class="anexo__mini" src="${imagem.url}" alt="${Crenvo.esc(t("ed.anexada", { nome: imagem.nome }))}"><span class="anexo__nome">${Crenvo.esc(imagem.nome)}${resumo ? `<br><span class="anexo__info">${Crenvo.esc(resumo)}</span>` : ""}</span>${escolher}${o.somenteLeitura ? "" : `<button type="button" class="icon-btn" data-sem-imagem aria-label="${Crenvo.esc(t("ed.removerImagem", { nome: imagem.nome }))}">${Crenvo.icone("fechar")}</button>`}`
        : `${escolher}<span class="hint">${t(o.somenteLeitura ? "ed.semImagem" : "ed.fotoDica")}</span>`;
    }
    function pintarPrevia() {
      $("[data-previa-cab]").innerHTML = `${Crenvo.avatarHtml(Crenvo.store.ativo, "")}<span class="previa__quem"><strong>${Crenvo.esc(Crenvo.store.ativo.nome)}</strong><span>${Crenvo.canalDe(canal.value)}</span></span>`;
      const img = $("[data-previa-img]");
      img.hidden = !imagem;
      if (imagem) img.src = imagem.url;
      $("[data-previa-falta]").hidden = !!imagem || canal.value === "fb";
      $("[data-previa-texto]").textContent = texto.value.trim() || t("ed.previaVazia");
      $("[data-previa-tags]").textContent = tags.map((tag) => `#${tag}`).join(" ");
    }
    const pintarExigencia = () => { $("[data-exigencia]").textContent = t(canal.value === "fb" ? "ed.opcionalFb" : "ed.obrigatoriaIg"); };
    const mudou = () => { pintarExigencia(); pintarPrevia(); if (o.aoMudar) o.aoMudar(); };
    const erroImagem = (m) => Crenvo.erroCampo($(`#${id("erro-img")}`), null, m);

    async function anexar(arquivo) {
      if (!arquivo) return;
      const rotulo = $("[data-escolher-arquivo]");
      rotulo.setAttribute("aria-busy", "true");
      try {
        const reduzida = await Crenvo.reduzirImagem(arquivo);
        erroImagem("");
        imagem = { nome: reduzida.nome, url: reduzida.url };
        pintarAnexo(reduzida.resumo);
        mudou();
      } catch (erro) {
        erroImagem(erro.message);
        rotulo.removeAttribute("aria-busy");
      }
      const novo = $("[data-escolher-arquivo]");
      if (novo) novo.focus();
    }
    function adicionar() {
      const entrada = campo("nova");
      const tag = Crenvo.normalizarTag(entrada.value);
      entrada.value = "";
      if (tag && !tags.includes(tag) && tags.length < Crenvo.regras.maxTags) { tags.push(tag); pintarTags(); mudou(); }
      entrada.focus();
    }

    async function reescrever(modo) {
      const botoes = raiz.querySelectorAll("[data-regerar], [data-ajustar]");
      botoes.forEach((b) => { b.disabled = true; });
      $("[data-regerar]").setAttribute("aria-busy", "true");
      try {
        const nova = modo === "regerar" && o.gerarOutra ? await o.gerarOutra() : await Crenvo.store.reescrever(texto.value.trim(), modo, tags);
        anterior = texto.value;
        texto.value = nova.texto;
        $("[data-desfazer]").hidden = false;
        contar();
        mudou();
        Crenvo.aviso(t("ed.reescrito"));
      } catch (erro) {
        Crenvo.avisarErro(erro);
      } finally {
        botoes.forEach((b) => { b.disabled = false; });
        $("[data-regerar]").removeAttribute("aria-busy");
      }
    }

    texto.addEventListener("input", () => { contar(); Crenvo.erroCampo($(`#${id("erro-texto")}`), texto, ""); mudou(); });
    titulo.addEventListener("input", () => { Crenvo.erroCampo($(`#${id("erro-titulo")}`), titulo, ""); mudou(); });
    raiz.addEventListener("change", (e) => { if (e.target.matches("[data-selecao-botao]")) mudou(); });
    $("[data-chips]").addEventListener("click", (e) => {
      const b = e.target.closest("[data-rm]");
      if (!b) return;
      tags.splice(Number(b.dataset.rm), 1);
      pintarTags();
      mudou();
      const nova = campo("nova");
      if (nova) nova.focus();
    });
    if (!o.somenteLeitura) {
      $("[data-add]").addEventListener("click", adicionar);
      campo("nova").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); adicionar(); } });
      $("[data-regerar]").addEventListener("click", () => reescrever("regerar"));
      Crenvo.menu($("[data-ajustar]"), Object.entries(Crenvo.TONS_ROTULO).map(([modo, rotulo]) => ({ rotulo, icone: "brilho", acao: () => reescrever(modo) })));
      $("[data-desfazer]").addEventListener("click", (e) => { texto.value = anterior; e.currentTarget.hidden = true; contar(); mudou(); texto.focus(); });
      $("[data-anexo]").addEventListener("change", (e) => { if (e.target.type === "file") anexar(e.target.files[0]); });
      $("[data-anexo]").addEventListener("click", (e) => { if (e.target.closest("[data-escolher-arquivo]")) campo("arquivo").click(); });
      $("[data-anexo]").addEventListener("click", (e) => {
        if (!e.target.closest("[data-sem-imagem]")) return;
        imagem = null;
        erroImagem("");
        pintarAnexo();
        mudou();
        $("[data-escolher-arquivo]").focus();
      });
    }
    contar();
    pintarTags();
    pintarAnexo();
    pintarExigencia();
    pintarPrevia();
    Crenvo.iniciarInfo(raiz);
    inicial = assinatura();

    return {
      foco: (opcoesDeFoco) => texto.focus(opcoesDeFoco),
      valores,
      sujo: () => assinatura() !== inicial,
      validar(ignorarId, agendar) {
        return Crenvo.validarPost({
          v: valores(),
          campos: { titulo, texto, dia: campo("dia") },
          erros: { titulo: $(`#${id("erro-titulo")}`), texto: $(`#${id("erro-texto")}`), agenda: $(`#${id("erro-agenda")}`) },
          agendar,
          limite: o.limite,
          ignorarId,
        });
      },
    };
  };
})(window.Crenvo);
