/* Tavri — landing: agulha ligada à rolagem (vai e volta) e exemplos de rascunho. */
(function (Tavri) {
  const $ = (s) => document.querySelector(s);
  Tavri.publica = true;
  Tavri.marcar();

  const INI = 7, FIM = 17, DE = 9 * 60 + 30, ATE = 16 * 60 + 20, PARADO = 12 * 60 + 40;
  const horas = $("#horas");
  for (let h = INI; h <= FIM - 1; h++) horas.insertAdjacentHTML("beforeend", `<li style="top:${(h - INI) * 10}%"><span class="num">${String(h).padStart(2, "0")}:00</span></li>`);

  const palco = $("#palco-hero");
  const regua = $("#regua");
  const faixas = [...document.querySelectorAll(".fx")];
  let pendente = false;

  function progresso() {
    if (window.matchMedia("(min-width: 900px)").matches) {
      const curso = palco.offsetHeight - palco.firstElementChild.offsetHeight;
      return curso > 0 ? -palco.getBoundingClientRect().top / curso : 0;
    }
    const topo = regua.getBoundingClientRect().top + window.scrollY;
    return (window.scrollY - Math.max(0, topo - window.innerHeight * 0.5)) / (window.innerHeight * 0.6);
  }
  function pintar() {
    pendente = false;
    const f = Math.max(0, Math.min(1, progresso()));
    const min = Tavri.reduzMovimento() ? PARADO : Math.round(DE + (ATE - DE) * f);
    $("#agulha").style.transform = `translateY(${((min - INI * 60) / ((FIM - INI) * 60)) * regua.clientHeight}px)`;
    $("#agulha-hora").textContent = Tavri.hhmm(min);
    let n = 0;
    faixas.forEach((el) => {
      const noAr = Number(el.dataset.min) <= min;
      if (noAr) n += 1;
      if (el.classList.contains("no-ar") === noAr) return;
      el.classList.toggle("no-ar", noAr);
      const st = el.querySelector(".status");
      st.className = `status status--${noAr ? "no-ar" : "grade"}`;
      st.textContent = noAr ? "No ar" : "Na grade";
    });
    const texto = `${n} ${n === 1 ? "post" : "posts"} no mural`;
    if ($("#no-mural").textContent !== texto) $("#no-mural").textContent = texto;
  }
  const agendar = () => { if (!pendente) { pendente = true; requestAnimationFrame(pintar); } };
  window.addEventListener("scroll", agendar, { passive: true });
  window.addEventListener("resize", agendar);
  window.matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change", agendar);
  pintar();

  function amostra() {
    const dados = new FormData($("#teste"));
    const g = Tavri.amostra(dados.get("recado"), dados.get("tom"));
    $("#saida-texto").textContent = g.texto;
    $("#saida-tags").textContent = g.tags.map((t) => `#${t}`).join(" ");
    $("#saida-cont").textContent = `${g.texto.length} / ${Tavri.LIMITE_AMOSTRA} caracteres`;
  }
  $("#teste").addEventListener("change", amostra);
  amostra();
})(window.Tavri);
