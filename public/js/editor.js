/* Tavri — editor de post compartilhado (gaveta da escaleta e tela de brief): título, texto, hashtags, imagem, canal, dia e horário. */
window.Tavri = window.Tavri || {};
(function (Tavri) {
  const TIPOS_DE_IMAGEM = "image/*";

  /* Chevron de estado com morph de mola (sem bundler: equivalente à mão, sem CDN).
     Fechado/aberto seguem o aria-expanded do botão; reduced-motion troca direto. */
  function morphChevron(botao, seta, tamanho, espessura) {
    seta.innerHTML =
      '<svg width="' + tamanho + '" height="' + tamanho + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + espessura + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
    const caminho = seta.querySelector('path');
    let t = botao.getAttribute('aria-expanded') === 'true' ? 1 : 0;
    let velocidade = 0;
    let quadro = 0;
    const pintar = () => {
      caminho.setAttribute('d', 'm6 ' + (9 + 6 * t) + ' 6 ' + (6 - 12 * t) + ' 6 ' + (12 * t - 6));
    };
    pintar();
    new MutationObserver(() => {
      const alvo = botao.getAttribute('aria-expanded') === 'true' ? 1 : 0;
      cancelAnimationFrame(quadro);
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
        t = alvo;
        velocidade = 0;
        pintar();
        return;
      }
      let anterior = performance.now();
      const passo = (agora) => {
        const dt = Math.min(0.032, (agora - anterior) / 1000);
        anterior = agora;
        velocidade += (320 * (alvo - t) - 26 * velocidade) * dt;
        t += velocidade * dt;
        pintar();
        if (Math.abs(alvo - t) > 0.001 || Math.abs(velocidade) > 0.01) {
          quadro = requestAnimationFrame(passo);
        } else {
          t = alvo;
          velocidade = 0;
          pintar();
        }
      };
      quadro = requestAnimationFrame(passo);
    }).observe(botao, { attributes: true, attributeFilter: ['aria-expanded'] });
  }

  Tavri.morphChevron = morphChevron;

  function opcoes(valores, escolhido, vazio) {
    const itens = vazio ? [["", "Escolher"], ...valores] : valores;
    return itens.map(([v, rotulo]) => `<li role="option" data-valor="${v}" aria-selected="${v === escolhido}">${rotulo}</li>`).join("");
  }
  function selecao(nome, id, lock, rotuloAtual, lista) {
    return `<div class="selecao" data-selecao>
      <button type="button" class="select selecao-botao" id="${id(nome)}" data-selecao-botao aria-haspopup="listbox" aria-expanded="false" ${lock}><span data-selecao-rotulo>${rotuloAtual}</span><span class="selecao-seta" aria-hidden="true"></span></button>
      <ul class="selecao-lista" data-selecao-lista role="listbox" hidden>${lista}</ul>
    </div>`;
  }
  function rotuloDe(valores, escolhido, vazio) {
    const achado = valores.find(([v]) => v === escolhido);
    return achado ? achado[1] : vazio ? "Escolher" : "";
  }
  function ligarSelecoes(raiz, valoresIniciais) {
    raiz.querySelectorAll("[data-selecao]").forEach((caixa) => {
      const botao = caixa.querySelector("[data-selecao-botao]");
      morphChevron(botao, botao.querySelector(".selecao-seta"), 16, 2.6);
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
        } else if (e.key === "Escape") fechar();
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
  const dias = () => Array.from({ length: Tavri.regras.diasAFrente + 1 }, (_, n) => { const i = Tavri.diaInfo(Tavri.somarDias(Tavri.hoje, n)); return [i.id, i.hoje ? i.sel.replace(/^\S+/, "Hoje,").replace(",,", ",") : i.sel]; });

  function html(o, post, id, lock) {
    const ia = o.somenteLeitura ? "" : `
        <div class="ia-linha">
          <button type="button" class="btn btn--mini" data-regerar>${Tavri.icone("brilho")}Gerar outra versão</button>
          <button type="button" class="btn btn--mini" data-ajustar>Ajustar tom${Tavri.icone("baixo")}</button>
          <button type="button" class="link link--quiet" data-desfazer hidden>Desfazer</button>
          <button data-info="${Tavri.esc(o.origemDaVersao)} Cada versão nova conta no teto de ${Tavri.regras.tetoDia} gerações por dia. Revise antes de salvar." data-rotulo="Como funciona gerar outra versão"></button>
        </div>`;
    const agenda = `
      <div class="agenda" data-campo style="--area: agenda">
        <div class="field"><label for="${id("canal")}">Canal de destino <button data-info="Para onde o post vai quando a agulha passar, na conta conectada em Conta. O Instagram exige uma imagem." data-rotulo="Sobre o canal de destino"></button></label>${selecao("canal", id, lock, rotuloDe(Tavri.regras.canais.map((c) => [c.id, c.label]), post.canal), opcoes(Tavri.regras.canais.map((c) => [c.id, c.label]), post.canal))}</div>
        <div class="dupla">
          <div class="field"><label for="${id("dia")}">Dia</label>${selecao("dia", id, lock, rotuloDe(dias(), post.dia, true), opcoes(dias(), post.dia, true))}</div>
          <div class="field"><label for="${id("hora")}">Horário</label>${selecao("hora", id, lock, rotuloDe(Tavri.regras.horarios.map((h) => [h, h]), post.hora, true), opcoes(Tavri.regras.horarios.map((h) => [h, h]), post.hora, true))}</div>
        </div>
        ${o.dica ? `<p class="hint" id="${id("dica")}">${Tavri.esc(o.dica)}</p>` : ""}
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
        <input class="input" id="${id("titulo")}" maxlength="${Tavri.regras.tituloMax}" autocomplete="off" ${lock} aria-describedby="${id("erro-titulo")}">
        <p class="err" id="${id("erro-titulo")}" hidden></p>
      </div>
      <div class="field" data-campo style="--area: texto">
        <label for="${id("texto")}">Texto do post</label>
        <textarea class="textarea" id="${id("texto")}" rows="3" ${lock} aria-describedby="${id("cont")} ${id("erro-texto")}"></textarea>
        <div class="meta"><span class="hint">Limite do Tavri</span><span class="num hint contador" id="${id("cont")}"></span></div>${ia}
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
  Tavri.editor = function (raiz, post, opcoesEditor) {
    const o = Object.assign({ prefixo: "ed", somenteLeitura: false, aoMudar: null, gerarOutra: null, origemDaVersao: "Reescreve o texto atual com outra redação." }, opcoesEditor);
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
      cont.textContent = `${n} / ${Tavri.regras.limite}`;
      cont.classList.toggle("estouro", n > Tavri.regras.limite);
      cont.setAttribute("aria-label", `${n} de ${Tavri.regras.limite} caracteres${n > Tavri.regras.limite ? ", acima do limite" : ""}`);
    }
    function pintarTags() {
      $("[data-chips]").innerHTML = tags.length ? tags.map((t, i) => `<li class="chip"><span>#${Tavri.esc(t)}</span>${o.somenteLeitura ? "" : `<button type="button" class="icon-btn" data-rm="${i}" aria-label="Remover #${Tavri.esc(t)}">${Tavri.icone("fechar")}</button>`}</li>`).join("") : '<li class="hint">Sem hashtags.</li>';
    }
    function pintarAnexo(resumo) {
      const escolher = o.somenteLeitura ? "" : `<input class="visually-hidden" type="file" id="${id("arquivo")}" accept="${TIPOS_DE_IMAGEM}" tabindex="-1" aria-hidden="true"><button type="button" class="btn btn--mini" data-escolher-arquivo>${Tavri.icone("imagem")}${imagem ? "Trocar" : "Anexar imagem"}</button>`;
      $("[data-anexo]").innerHTML = imagem
        ? `<img class="anexo__mini" src="${imagem.url}" alt="Imagem anexada: ${Tavri.esc(imagem.nome)}"><span class="anexo__nome">${Tavri.esc(imagem.nome)}${resumo ? `<br><span class="anexo__info">${Tavri.esc(resumo)}</span>` : ""}</span>${escolher}${o.somenteLeitura ? "" : `<button type="button" class="icon-btn" data-sem-imagem aria-label="Remover imagem ${Tavri.esc(imagem.nome)}">${Tavri.icone("fechar")}</button>`}`
        : `${escolher}<span class="hint">${o.somenteLeitura ? "Sem imagem." : "Pode ser uma foto do celular: o Tavri reduz sozinho."}</span>`;
    }
    function pintarPrevia() {
      $("[data-previa-cab]").innerHTML = `<span class="previa__avatar" aria-hidden="true">${Tavri.esc(Tavri.store.ativo.nome.charAt(0))}</span><span class="previa__quem"><strong>${Tavri.esc(Tavri.store.ativo.nome)}</strong><span>${Tavri.canalDe(canal.value)}</span></span>`;
      const img = $("[data-previa-img]");
      img.hidden = !imagem;
      if (imagem) img.src = imagem.url;
      $("[data-previa-falta]").hidden = !!imagem || canal.value === "fb";
      $("[data-previa-texto]").textContent = texto.value.trim() || "O texto do post aparece aqui.";
      $("[data-previa-tags]").textContent = tags.map((t) => `#${t}`).join(" ");
    }
    const pintarExigencia = () => { $("[data-exigencia]").textContent = canal.value === "fb" ? "· opcional no Facebook" : "· obrigatória no Instagram"; };
    const mudou = () => { pintarExigencia(); pintarPrevia(); if (o.aoMudar) o.aoMudar(); };
    const erroImagem = (m) => Tavri.erroCampo($(`#${id("erro-img")}`), null, m);

    async function anexar(arquivo) {
      if (!arquivo) return;
      const rotulo = $("[data-escolher-arquivo]");
      rotulo.setAttribute("aria-busy", "true");
      try {
        const reduzida = await Tavri.reduzirImagem(arquivo);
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
      const t = Tavri.normalizarTag(entrada.value);
      entrada.value = "";
      if (t && !tags.includes(t) && tags.length < Tavri.regras.maxTags) { tags.push(t); pintarTags(); mudou(); }
      entrada.focus();
    }

    /** "Gerar outra versão" e "Ajustar tom": o servidor reescreve e a vaga no teto diário é reservada lá. */
    async function reescrever(modo) {
      const botoes = raiz.querySelectorAll("[data-regerar], [data-ajustar]");
      botoes.forEach((b) => { b.disabled = true; });
      $("[data-regerar]").setAttribute("aria-busy", "true");
      try {
        const nova = modo === "regerar" && o.gerarOutra ? await o.gerarOutra() : await Tavri.store.reescrever(texto.value.trim(), modo, tags);
        anterior = texto.value;
        texto.value = nova.texto;
        $("[data-desfazer]").hidden = false;
        contar();
        mudou();
        Tavri.aviso("Texto reescrito. Revise antes de salvar.");
      } catch (erro) {
        Tavri.aviso(Tavri.mensagemDe(erro));
      } finally {
        botoes.forEach((b) => { b.disabled = false; });
        $("[data-regerar]").removeAttribute("aria-busy");
      }
    }

    texto.addEventListener("input", () => { contar(); Tavri.erroCampo($(`#${id("erro-texto")}`), texto, ""); mudou(); });
    titulo.addEventListener("input", () => { Tavri.erroCampo($(`#${id("erro-titulo")}`), titulo, ""); mudou(); });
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
      Tavri.menu($("[data-ajustar]"), Object.entries(Tavri.TONS_ROTULO).map(([modo, rotulo]) => ({ rotulo, icone: "brilho", acao: () => reescrever(modo) })));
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
    Tavri.iniciarInfo(raiz);
    inicial = assinatura();

    return {
      foco: (opcoesDeFoco) => texto.focus(opcoesDeFoco),
      valores,
      /** Há alteração ainda não salva? */
      sujo: () => assinatura() !== inicial,
      /** Valida no cliente; `agendar` exige dia/hora livres no intervalo de 60 min. */
      validar(ignorarId, agendar) {
        return Tavri.validarPost({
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
})(window.Tavri);
