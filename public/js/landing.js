/* Crenvo — landing: bancada interativa (brief → rascunho → agendado → publicado), prova de tom, pauta na rolagem e FAQ próprio. */
(function (Crenvo) {
  Crenvo.publica = true;
  const $ = (s) => document.querySelector(s);
  Crenvo.marcar();

  /* 1. Bancada interativa do hero */
  const ETAPAS = [
    {
      rotuloStatus: "Rascunho",
      classe: "rascunho",
      texto: "Rascunho inicial aguardando geração a partir do brief.",
      tags: "#padaria #paofrances",
      resumo: "Etapa 1 de 4 · brief escrito em duas linhas",
      botao: "Gerar texto e hashtags",
    },
    {
      rotuloStatus: "Rascunho",
      classe: "rascunho",
      texto: "Hoje, das 14h30 às 18h, 10 pães franceses por R$ 12 só no balcão. Vale passar antes de esfriar.",
      tags: "#padaria #paofrances #promocao",
      resumo: "Etapa 2 de 4 · texto e hashtags prontos para revisão",
      botao: "Agendar para 14:30",
    },
    {
      rotuloStatus: "Agendado",
      classe: "agendado",
      texto: "Hoje, das 14h30 às 18h, 10 pães franceses por R$ 12 só no balcão. Vale passar antes de esfriar.",
      tags: "#padaria #paofrances #promocao",
      resumo: "Etapa 3 de 4 · agendado para 14:30 com 1 h de intervalo",
      botao: "Publicar no horário",
    },
    {
      rotuloStatus: "Publicado",
      classe: "publicado",
      texto: "Hoje, das 14h30 às 18h, 10 pães franceses por R$ 12 só no balcão. Vale passar antes de esfriar.",
      tags: "#padaria #paofrances #promocao",
      resumo: "Etapa 4 de 4 · publicado no Instagram e salvo no histórico",
      botao: "Recomeçar exemplo",
    },
  ];
  let etapa = 1;
  const previa = $("#bancada-previa");
  const statusEl = $("#bancada-status");
  const resumoEl = $("#bancada-resumo");
  const btnAvancar = $("#bancada-avancar");
  const slotEl = $("#bancada-slot");

  function pintarBancada() {
    const e = ETAPAS[etapa];
    document.querySelectorAll("#bancada-etapas [data-etapa]").forEach((el) => {
      el.classList.toggle("ativa", Number(el.dataset.etapa) === etapa);
    });
    if (!Crenvo.reduzMovimento() && previa) {
      previa.classList.add("trocando");
      setTimeout(() => previa.classList.remove("trocando"), 180);
    }
    $("#bancada-texto").textContent = e.texto;
    $("#bancada-tags").textContent = e.tags;
    statusEl.className = `status status--${e.classe}`;
    statusEl.textContent = e.rotuloStatus;
    resumoEl.textContent = e.resumo;
    btnAvancar.textContent = e.botao;
    if (slotEl) {
      slotEl.classList.remove("bancada__linha--entrando");
      void slotEl.offsetWidth;
      if (!Crenvo.reduzMovimento()) slotEl.classList.add("bancada__linha--entrando");
    }
  }
  if (btnAvancar) {
    pintarBancada();
    btnAvancar.addEventListener("click", () => {
      etapa = (etapa + 1) % ETAPAS.length;
      pintarBancada();
    });
  }

  /* 2. Prova interativa de recado + tom */
  const form = $("#teste");
  function pintarAmostra() {
    const recado = form.querySelector("[name=recado]:checked").value;
    const tom = form.querySelector("[name=tom]:checked").value;
    const { texto, tags } = Crenvo.amostra(recado, tom);
    $("#saida-texto").textContent = texto;
    $("#saida-tags").textContent = tags.map((t) => `#${t}`).join(" ");
    $("#saida-cont").textContent = `${texto.length} / ${Crenvo.LIMITE_AMOSTRA} caracteres`;
  }
  if (form) {
    form.addEventListener("change", pintarAmostra);
    pintarAmostra();
  }

  /* 3. Pauta da semana que entra na rolagem (estática se prefers-reduced-motion) */
  const itensSemana = [...document.querySelectorAll("#semana-grade .semana-item")];
  if (itensSemana.length && !Crenvo.reduzMovimento() && "IntersectionObserver" in window) {
    itensSemana.forEach((el) => el.classList.add("aguardando"));
    const obs = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) {
          itensSemana.forEach((el, idx) => {
            el.style.transitionDelay = `${idx * 70}ms`;
            el.classList.add("visivel");
          });
          obs.disconnect();
        }
      });
    }, { threshold: 0.05 });
    obs.observe($("#semana-grade"));
  }

  /* 4. FAQ com disclosure próprio (sem <details>) + chevron com morph */
  document.querySelectorAll("#faq .faq__btn").forEach((btn) => {
    const painel = document.getElementById(btn.getAttribute("aria-controls"));
    Crenvo.morphChevron(btn, btn.querySelector(".faq__seta"), 16, 2.2);
    btn.addEventListener("click", () => {
      const aberto = btn.getAttribute("aria-expanded") === "true";
      btn.setAttribute("aria-expanded", String(!aberto));
      if (painel) painel.hidden = aberto;
    });
  });

  Crenvo.iniciarInfo();
})(window.Crenvo);
