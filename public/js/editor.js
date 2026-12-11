/* Dial — editor de post compartilhado (gaveta da escaleta e tela de brief): título, texto, hashtags, imagem, canal, dia e horário. */
window.Dial = window.Dial || {};
(function (Dial) {
  const TIPOS_DE_IMAGEM = "image/*";

  function opcoes(valores, escolhido, vazio) {
    return `${vazio ? '<option value="">Escolher</option>' : ""}${valores.map(([v, rotulo]) => `<option value="${v}" ${v === escolhido ? "selected" : ""}>${rotulo}</option>`).join("")}`;
  }
  const opcoesDia = (dia) => opcoes(Array.from({ length: Dial.regras.diasAFrente + 1 }, (_, n) => { const i = Dial.diaInfo(Dial.somarDias(Dial.hoje, n)); return [i.id, i.hoje ? i.sel.replace(/^\S+/, "Hoje,").replace(",,", ",") : i.sel]; }), dia, true);

  function html(o, post, id, lock) {
    const ia = o.somenteLeitura ? "" : `
        <div class="ia-linha">
          <button type="button" class="btn btn--mini" data-regerar>${Dial.icone("brilho")}Gerar outra versão</button>
          <button type="button" class="btn btn--mini" data-ajustar>Ajustar tom${Dial.icone("baixo")}</button>
          <button type="button" class="link link--quiet" data-desfazer hidden>Desfazer</button>
          <button data-info="${Dial.esc(o.origemDaVersao)} Cada versão nova conta no teto de ${Dial.regras.tetoDia} gerações por dia. Revise antes de salvar." data-rotulo="Como funciona gerar outra versão"></button>
        </div>`;
    const agenda = `
      <div class="agenda" data-campo style="--area: agenda">
        <div class="field"><label for="${id("canal")}">Canal de destino <button data-info="Para onde o post vai quando a agulha passar, na conta conectada em Conta. O Instagram exige uma imagem." data-rotulo="Sobre o canal de destino"></button></label><select class="select" id="${id("canal")}" ${lock}>${opcoes(Dial.regras.canais.map((c) => [c.id, c.label]), post.canal)}</select></div>
        <div class="dupla">
          <div class="field"><label for="${id("dia")}">Dia</label><select class="select" id="${id("dia")}" ${lock}>${opcoesDia(post.dia)}</select></div>
          <div class="field"><label for="${id("hora")}">Horário</label><select class="select" id="${id("hora")}" ${lock}>${opcoes(Dial.regras.horarios.map((h) => [h, h]), post.hora, true)}</select></div>
        </div>
        ${o.dica ? `<p class="hint" id="${id("dica")}">${Dial.esc(o.dica)}</p>` : ""}
        <p class="err" id="${id("erro-agenda")}" hidden></p>
      </div>`;
    const anexo = `
      <div class="field" data-campo style="--area: imagem">
        <span class="label" id="${id("lbl-img")}">Imagem <span class="hint" data-exigencia></span></span>
        <div class="anexo" data-anexo aria-labelledby="${id("lbl-img")}"></div>
        <p class="err" id="${id("erro-img")}" hidden></p>
      </div>`;
    return `${agenda}${anexo}
      <div class="field" data-campo style="--area: titulo">
        <label for="${id("titulo")}">Título na escaleta</label>
        <input class="input" id="${id("titulo")}" maxlength="${Dial.regras.tituloMax}" autocomplete="off" ${lock} aria-describedby="${id("erro-titulo")}">
        <p class="err" id="${id("erro-titulo")}" hidden></p>
      </div>
      <div class="field" data-campo style="--area: texto">
        <label for="${id("texto")}">Texto do post</label>
        <textarea class="textarea" id="${id("texto")}" rows="3" ${lock} aria-describedby="${id("cont")} ${id("erro-texto")}"></textarea>
        <div class="meta"><span class="hint">Limite do Dial</span><span class="num hint contador" id="${id("cont")}"></span></div>${ia}
        <p class="err" id="${id("erro-texto")}" hidden></p>
      </div>
      <div class="field" data-campo style="--area: tags">
        <span class="label" id="${id("lbl-tags")}">Hashtags</span>
        <ul class="chips" aria-labelledby="${id("lbl-tags")}" data-chips></ul>
        ${o.somenteLeitura ? "" : `<div class="add"><label class="visually-hidden" for="${id("nova")}">Nova hashtag</label><input class="input" id="${id("nova")}" placeholder="Nova hashtag" autocomplete="off" maxlength="30"><button type="button" class="btn" data-add>Adicionar</button></div>`}
      </div>
      <div class="field" data-campo style="--area: previa">
        <span class="label">Prévia final <button data-info="Como o post fica quando vai ao ar: imagem, texto e hashtags juntos, no canal escolhido. Atualiza enquanto você edita." data-rotulo="Sobre a prévia final"></button></span>
        <figure class="previa" data-previa>
          <figcaption class="previa__cab" data-previa-cab></figcaption>
          <div class="previa__corpo"><img class="previa__img" data-previa-img alt="" hidden><p class="previa__falta" data-previa-falta hidden>O Instagram só publica com imagem. Anexe uma para agendar.</p><div><p data-previa-texto></p><p class="tags" data-previa-tags></p></div></div>
        </figure>
      </div>`;
  }

  /** Monta o editor em `raiz`. Opções: prefixo (evita ids repetidos), somenteLeitura, limite (minutos do prazo do brief),
   *  dica, aoMudar, gerarOutra (async; devolve { texto } a partir do brief; sem ela, reescreve o texto atual). */
  Dial.editor = function (raiz, post, opcoesEditor) {
    const o = Object.assign({ prefixo: "ed", somenteLeitura: false, aoMudar: null, gerarOutra: null, origemDaVersao: "Reescreve o texto atual com outra redação." }, opcoesEditor);
    const id = (n) => `${o.prefixo}-${n}`;
    raiz.innerHTML = html(o, post, id, o.somenteLeitura ? "disabled" : "");
    const $ = (s) => raiz.querySelector(s);
    const campo = (n) => $(`#${id(n)}`);
    const texto = campo("texto");
    const titulo = campo("titulo");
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
      cont.textContent = `${n} / ${Dial.regras.limite}`;
      cont.classList.toggle("estouro", n > Dial.regras.limite);
      cont.setAttribute("aria-label", `${n} de ${Dial.regras.limite} caracteres${n > Dial.regras.limite ? ", acima do limite" : ""}`);
    }
    function pintarTags() {
      $("[data-chips]").innerHTML = tags.length ? tags.map((t, i) => `<li class="chip"><span>#${Dial.esc(t)}</span>${o.somenteLeitura ? "" : `<button type="button" class="icon-btn" data-rm="${i}" aria-label="Remover #${Dial.esc(t)}">${Dial.icone("fechar")}</button>`}</li>`).join("") : '<li class="hint">Sem hashtags.</li>';
    }
    function pintarAnexo(resumo) {
      const escolher = o.somenteLeitura ? "" : `<input class="visually-hidden" type="file" id="${id("arquivo")}" accept="${TIPOS_DE_IMAGEM}"><label class="btn btn--mini" for="${id("arquivo")}">${Dial.icone("imagem")}${imagem ? "Trocar" : "Anexar imagem"}</label>`;
      $("[data-anexo]").innerHTML = imagem
        ? `<img class="anexo__mini" src="${imagem.url}" alt="Imagem anexada: ${Dial.esc(imagem.nome)}"><span class="anexo__nome">${Dial.esc(imagem.nome)}${resumo ? `<br><span class="anexo__info">${Dial.esc(resumo)}</span>` : ""}</span>${escolher}${o.somenteLeitura ? "" : `<button type="button" class="icon-btn" data-sem-imagem aria-label="Remover imagem ${Dial.esc(imagem.nome)}">${Dial.icone("fechar")}</button>`}`
        : `${escolher}<span class="hint">${o.somenteLeitura ? "Sem imagem." : "Pode ser uma foto do celular: o Dial reduz sozinho."}</span>`;
    }
    function pintarPrevia() {
      $("[data-previa-cab]").innerHTML = `<span class="previa__avatar" aria-hidden="true">${Dial.esc(Dial.store.ativo.nome.charAt(0))}</span><span class="previa__quem"><strong>${Dial.esc(Dial.store.ativo.nome)}</strong><span>${Dial.canalDe(canal.value)}</span></span>`;
      const img = $("[data-previa-img]");
      img.hidden = !imagem;
      if (imagem) img.src = imagem.url;
      $("[data-previa-falta]").hidden = !!imagem || canal.value === "fb";
      $("[data-previa-texto]").textContent = texto.value.trim() || "O texto do post aparece aqui.";
      $("[data-previa-tags]").textContent = tags.map((t) => `#${t}`).join(" ");
    }
    const pintarExigencia = () => { $("[data-exigencia]").textContent = canal.value === "fb" ? "· opcional no Facebook" : "· obrigatória no Instagram"; };
    const mudou = () => { pintarExigencia(); pintarPrevia(); if (o.aoMudar) o.aoMudar(); };
    const erroImagem = (m) => Dial.erroCampo($(`#${id("erro-img")}`), null, m);

    async function anexar(arquivo) {
      if (!arquivo) return;
      const rotulo = $(`label[for="${id("arquivo")}"]`);
      rotulo.setAttribute("aria-busy", "true");
      try {
        const reduzida = await Dial.reduzirImagem(arquivo);
        erroImagem("");
        imagem = { nome: reduzida.nome, url: reduzida.url };
        pintarAnexo(reduzida.resumo);
        mudou();
      } catch (erro) {
        erroImagem(erro.message);
        rotulo.removeAttribute("aria-busy");
      }
      const novo = $(`label[for="${id("arquivo")}"]`);
      if (novo) novo.focus();
    }
    function adicionar() {
      const entrada = campo("nova");
      const t = Dial.normalizarTag(entrada.value);
      entrada.value = "";
      if (t && !tags.includes(t) && tags.length < Dial.regras.maxTags) { tags.push(t); pintarTags(); mudou(); }
      entrada.focus();
    }

    /** "Gerar outra versão" e "Ajustar tom": o servidor reescreve e a vaga no teto diário é reservada lá. */
    async function reescrever(modo) {
      const botoes = raiz.querySelectorAll("[data-regerar], [data-ajustar]");
      botoes.forEach((b) => { b.disabled = true; });
      $("[data-regerar]").setAttribute("aria-busy", "true");
      try {
        const nova = modo === "regerar" && o.gerarOutra ? await o.gerarOutra() : await Dial.store.reescrever(texto.value.trim(), modo, tags);
        anterior = texto.value;
        texto.value = nova.texto;
        $("[data-desfazer]").hidden = false;
        contar();
        mudou();
        Dial.aviso("Texto reescrito. Revise antes de salvar.");
      } catch (erro) {
        Dial.aviso(Dial.mensagemDe(erro));
      } finally {
        botoes.forEach((b) => { b.disabled = false; });
        $("[data-regerar]").removeAttribute("aria-busy");
      }
    }

    texto.addEventListener("input", () => { contar(); Dial.erroCampo($(`#${id("erro-texto")}`), texto, ""); mudou(); });
    titulo.addEventListener("input", () => { Dial.erroCampo($(`#${id("erro-titulo")}`), titulo, ""); mudou(); });
    raiz.addEventListener("change", (e) => { if (e.target.matches("select")) mudou(); });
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
      Dial.menu($("[data-ajustar]"), Object.entries(Dial.TONS_ROTULO).map(([modo, rotulo]) => ({ rotulo, icone: "brilho", acao: () => reescrever(modo) })));
      $("[data-desfazer]").addEventListener("click", (e) => { texto.value = anterior; e.currentTarget.hidden = true; contar(); mudou(); texto.focus(); });
      $("[data-anexo]").addEventListener("change", (e) => { if (e.target.type === "file") anexar(e.target.files[0]); });
      $("[data-anexo]").addEventListener("click", (e) => {
        if (!e.target.closest("[data-sem-imagem]")) return;
        imagem = null;
        erroImagem("");
        pintarAnexo();
        mudou();
        $(`label[for="${id("arquivo")}"]`).focus();
      });
    }
    contar();
    pintarTags();
    pintarAnexo();
    pintarExigencia();
    pintarPrevia();
    Dial.iniciarInfo(raiz);
    inicial = assinatura();

    return {
      foco: (opcoesDeFoco) => texto.focus(opcoesDeFoco),
      valores,
      /** Há alteração ainda não salva? */
      sujo: () => assinatura() !== inicial,
      /** Valida no cliente; `agendar` exige dia/hora livres no intervalo de 60 min. */
      validar(ignorarId, agendar) {
        return Dial.validarPost({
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
})(window.Dial);
