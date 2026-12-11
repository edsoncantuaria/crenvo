/* Dial — constantes e funções puras de data, texto e status, usadas por todas as telas. */
window.Dial = window.Dial || {};
(function (Dial) {
  const SEMANA = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
  const SEMANA_LONGA = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
  const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

  Dial.STATUS = {
    rascunho: { rotulo: "Na gaveta", classe: "gaveta" },
    grade: { rotulo: "Na grade", classe: "grade" },
    enviando: { rotulo: "Enviando", classe: "grade" },
    "no-ar": { rotulo: "No ar", classe: "no-ar" },
    falha: { rotulo: "Falhou", classe: "falha" },
  };
  const PROBLEMAS = {
    canal_nao_conectado: "Conecte a Página do Facebook em Conta antes de agendar. Enquanto isso, salve na gaveta.",
    instagram_nao_vinculado: "A Página conectada não tem Instagram profissional ligado. Escolha Facebook ou ligue o Instagram na Meta.",
    imagem_obrigatoria: "O Instagram exige uma imagem. Anexe uma foto ou publique no Facebook.",
    imagem_nao_jpeg: "O Instagram exige JPEG. Troque a imagem para o Dial converter.",
  };
  Dial.PROBLEMAS = PROBLEMAS;
  /** O mesmo critério do servidor: o que impede este post de entrar na grade. */
  Dial.problemaDoCanal = (canal, conta, imagem) => {
    if (!conta) return PROBLEMAS.canal_nao_conectado;
    if (canal === "fb") return "";
    if (!conta.igUserId) return PROBLEMAS.instagram_nao_vinculado;
    return imagem ? "" : PROBLEMAS.imagem_obrigatoria;
  };

  Dial.TONS_ROTULO = { curto: "Mais curto", caloroso: "Mais caloroso", direto: "Mais direto", divertido: "Mais divertido" };

  Dial.min = (hhmm) => { const [h, m] = hhmm.split(":").map(Number); return h * 60 + m; };
  Dial.hhmm = (min) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
  Dial.esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  Dial.norm = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  Dial.reduzMovimento = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  Dial.normalizarTag = (t) => t.trim().replace(/^#+/, "").replace(/[^\p{L}\p{N}_]/gu, "").toLowerCase();

  Dial.somarDias = (id, n) => { const t = new Date(`${id}T00:00:00Z`); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
  /** `hoje` é o dia do relógio do cliente (vem do servidor); a tela nunca usa o relógio do navegador. */
  Dial.diaInfo = (id) => {
    const [, m, d] = id.split("-").map(Number);
    const sem = new Date(`${id}T00:00:00Z`).getUTCDay();
    return {
      id, d, sem, mes: m,
      curto: `${SEMANA[sem]} ${d}`,
      sel: `${SEMANA[sem]}, ${d} ${MESES[m - 1].slice(0, 3)}`,
      longo: `${SEMANA_LONGA[sem]}, ${d} de ${MESES[m - 1]}`,
      hoje: id === Dial.hoje,
    };
  };
  Dial.nomeDoMes = (id) => `${MESES[Number(id.slice(5, 7)) - 1]} de ${id.slice(0, 4)}`;
  Dial.redeDe = (canal) => (canal === "fb" ? "facebook" : "instagram");
  Dial.canalDe = (canal) => (Dial.regras.canais.find((c) => c.id === canal) || Dial.regras.canais[0]).label;
  Dial.rotuloDia = (id) => { const i = Dial.diaInfo(id); return i.hoje ? "hoje" : i.curto; };
  Dial.dolar = (v, casas) => `US$ ${v.toFixed(casas).replace(".", ",")}`;
  Dial.sozinho = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
})(window.Dial);
