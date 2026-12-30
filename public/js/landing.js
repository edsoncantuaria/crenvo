/* Crenvo — landing: prévia interativa (brief → rascunho → agendado → publicado), teste de tom e perguntas. */
(function (Crenvo) {
  Crenvo.publica = true;
  const $ = (s) => document.querySelector(s);
  const t = Crenvo.t;
  Crenvo.marcar();

  /* prévia do hero: cada etapa muda o post e o horário de 18:00 na linha do tempo */
  const ETAPAS = ["rascunho", "rascunho", "agendado", "publicado"];
  let etapa = 1;
  const avancar = $("#demo-avancar");
  const status = $("#demo-status");
  const slot = $("#demo-slot");

  function animar(el, classe) {
    el.classList.remove(classe);
    void el.offsetWidth; // reinicia a animação
    el.classList.add(classe);
  }
  function pintarPrevia() {
    const situacao = ETAPAS[etapa];
    const n = etapa + 1;
    document.querySelectorAll("#demo-etapas [data-etapa]").forEach((el) => {
      el.classList.toggle("ativa", Number(el.dataset.etapa) === etapa);
    });
    $("#demo-texto").textContent = t(etapa === 0 ? "demo.semTexto" : "demo.texto");
    $("#demo-tags").textContent = etapa === 0 ? "" : t("demo.tags");
    status.textContent = t(`status.${situacao}`);
    status.classList.remove("status--rascunho", "status--agendado", "status--publicado");
    status.classList.add(`status--${situacao}`);
    $("#demo-resumo").textContent = t(`demo.resumo${n}`);
    avancar.textContent = t(`demo.botao${n}`);
  }
  pintarPrevia();
  avancar.addEventListener("click", () => {
    const antes = ETAPAS[etapa];
    etapa = (etapa + 1) % ETAPAS.length;
    pintarPrevia();
    if (ETAPAS[etapa] !== antes) animar(status, "troca");
    animar(slot, "entra");
  });

  /* teste de recado e tom */
  const form = $("#teste");
  function pintarAmostra() {
    const recado = t(`teste.r${form.querySelector("[name=recado]:checked").value}`);
    const tom = form.querySelector("[name=tom]:checked").value;
    const { texto, tags } = Crenvo.amostra(recado, tom);
    $("#saida-texto").textContent = texto;
    $("#saida-tags").textContent = tags.map((tag) => `#${tag}`).join(" ");
    $("#saida-cont").textContent = t("teste.contador", { n: texto.length, max: Crenvo.LIMITE_AMOSTRA });
  }
  form.addEventListener("change", pintarAmostra);
  pintarAmostra();

  /* perguntas com disclosure próprio */
  document.querySelectorAll("#faq .faq__btn").forEach((btn) => {
    const painel = document.getElementById(btn.getAttribute("aria-controls"));
    btn.addEventListener("click", () => {
      const aberto = btn.getAttribute("aria-expanded") === "true";
      btn.setAttribute("aria-expanded", String(!aberto));
      painel.hidden = aberto;
    });
  });

  $("#custo-post").textContent = Crenvo.dolar(0.0003, 4);
  Crenvo.iniciarInfo();
})(window.Crenvo);
