/* Crenvo — constantes e funções puras de data, texto e status, usadas por todas as telas. */
window.Crenvo = window.Crenvo || {};
(function (Crenvo) {
  const SEMANA = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
  const SEMANA_LONGA = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
  const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

  Crenvo.STATUS = {
    rascunho: { rotulo: "Rascunho", classe: "rascunho" },
    agendado: { rotulo: "Agendado", classe: "agendado" },
    enviando: { rotulo: "Enviando", classe: "agendado" },
    publicado: { rotulo: "Publicado", classe: "publicado" },
    falha: { rotulo: "Falhou", classe: "falha" },
  };
  const PROBLEMAS = {
    canal_nao_conectado: "Conecte a Página do Facebook em Conta antes de agendar. Enquanto isso, salve como rascunho.",
    instagram_nao_vinculado: "A Página conectada não tem Instagram profissional ligado. Escolha Facebook ou ligue o Instagram na Meta.",
    imagem_obrigatoria: "O Instagram exige uma imagem. Anexe uma foto ou publique no Facebook.",
    imagem_nao_jpeg: "O Instagram exige JPEG. Troque a imagem para o Crenvo converter.",
  };
  Crenvo.PROBLEMAS = PROBLEMAS;
  /** O mesmo critério do servidor: o que impede este post de ser agendado. */
  Crenvo.problemaDoCanal = (canal, conta, imagem) => {
    if (!conta) return PROBLEMAS.canal_nao_conectado;
    if (canal === "fb") return "";
    if (!conta.igUserId) return PROBLEMAS.instagram_nao_vinculado;
    return imagem ? "" : PROBLEMAS.imagem_obrigatoria;
  };

  Crenvo.TONS_ROTULO = { curto: "Mais curto", caloroso: "Mais caloroso", direto: "Mais direto", divertido: "Mais divertido" };

  Crenvo.min = (hhmm) => { const [h, m] = hhmm.split(":").map(Number); return h * 60 + m; };
  Crenvo.hhmm = (min) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
  Crenvo.esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  Crenvo.norm = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  Crenvo.reduzMovimento = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  Crenvo.normalizarTag = (t) => t.trim().replace(/^#+/, "").replace(/[^\p{L}\p{N}_]/gu, "").toLowerCase();

  Crenvo.somarDias = (id, n) => { const t = new Date(`${id}T00:00:00Z`); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
  /** `hoje` é o dia do relógio do cliente (vem do servidor); a tela nunca usa o relógio do navegador. */
  Crenvo.diaInfo = (id) => {
    const [, m, d] = id.split("-").map(Number);
    const sem = new Date(`${id}T00:00:00Z`).getUTCDay();
    return {
      id, d, sem, mes: m,
      curto: `${SEMANA[sem]} ${d}`,
      sel: `${SEMANA[sem]}, ${d} ${MESES[m - 1].slice(0, 3)}`,
      longo: `${SEMANA_LONGA[sem]}, ${d} de ${MESES[m - 1]}`,
      hoje: id === Crenvo.hoje,
    };
  };
  Crenvo.nomeDoMes = (id) => `${MESES[Number(id.slice(5, 7)) - 1]} de ${id.slice(0, 4)}`;
  Crenvo.redeDe = (canal) => (canal === "fb" ? "facebook" : "instagram");
  Crenvo.canalDe = (canal) => (Crenvo.regras.canais.find((c) => c.id === canal) || Crenvo.regras.canais[0]).label;
  Crenvo.rotuloDia = (id) => { const i = Crenvo.diaInfo(id); return i.hoje ? "hoje" : i.curto; };
  Crenvo.dolar = (v, casas) => `US$ ${v.toFixed(casas).replace(".", ",")}`;
  Crenvo.sozinho = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
  Crenvo.avatarHtml = (cliente, extra = "") => {
    const letra = Crenvo.esc((cliente && cliente.nome ? cliente.nome : "C").charAt(0).toUpperCase());
    if (cliente && cliente.avatar && cliente.avatar.url) {
      return `<span class="avatar ${extra}"><img src="${Crenvo.esc(cliente.avatar.url)}" alt=""></span>`;
    }
    return `<span class="avatar ${extra}" aria-hidden="true">${letra}</span>`;
  };
})(window.Crenvo);
