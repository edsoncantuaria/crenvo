/* Crenvo — constantes e funções puras de data, texto e status, usadas por todas as telas. */
window.Crenvo = window.Crenvo || {};
(function (Crenvo) {
  const t = Crenvo.t;

  Crenvo.STATUS = Object.fromEntries(
    [["rascunho", "rascunho"], ["agendado", "agendado"], ["enviando", "agendado"], ["publicado", "publicado"], ["falha", "falha"]]
      .map(([id, classe]) => [id, { rotulo: t(`status.${id}`), classe }]),
  );
  const PROBLEMAS = Object.fromEntries(
    ["canal_nao_conectado", "instagram_nao_vinculado", "imagem_obrigatoria", "imagem_nao_jpeg"].map((id) => [id, t(`canal.problema.${id}`)]),
  );
  Crenvo.PROBLEMAS = PROBLEMAS;
  /** O mesmo critério do servidor: o que impede este post de ser agendado. */
  Crenvo.problemaDoCanal = (canal, conta, imagem) => {
    if (!conta) return PROBLEMAS.canal_nao_conectado;
    if (canal === "fb") return "";
    if (!conta.igUserId) return PROBLEMAS.instagram_nao_vinculado;
    return imagem ? "" : PROBLEMAS.imagem_obrigatoria;
  };

  Crenvo.TONS_ROTULO = Object.fromEntries(["curto", "caloroso", "direto", "divertido"].map((id) => [id, t(`tom.ajuste.${id}`)]));

  Crenvo.min = (hhmm) => { const [h, m] = hhmm.split(":").map(Number); return h * 60 + m; };
  Crenvo.hhmm = (min) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
  Crenvo.esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  Crenvo.norm = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  Crenvo.reduzMovimento = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  Crenvo.normalizarTag = (t) => t.trim().replace(/^#+/, "").replace(/[^\p{L}\p{N}_]/gu, "").toLowerCase();

  Crenvo.somarDias = (id, n) => { const t = new Date(`${id}T00:00:00Z`); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
  /** `hoje` é o dia do relógio do cliente (vem do servidor); a tela nunca usa o relógio do navegador. */
  Crenvo.diaInfo = (id) => {
    const semana = Crenvo.data.semana(id);
    const d = Number(id.slice(8));
    return {
      id, d,
      sem: new Date(`${id}T00:00:00Z`).getUTCDay(),
      curto: `${semana} ${d}`,
      sel: `${semana}, ${Crenvo.data.curta(id)}`,
      longo: Crenvo.data.longa(id),
      hoje: id === Crenvo.hoje,
    };
  };
  Crenvo.redeDe = (canal) => (canal === "fb" ? "facebook" : "instagram");
  Crenvo.canalDe = (canal) => (Crenvo.regras.canais.find((c) => c.id === canal) || Crenvo.regras.canais[0]).label;
  Crenvo.rotuloDia = (id) => { const i = Crenvo.diaInfo(id); return i.hoje ? t("data.hoje") : i.curto; };
  Crenvo.avatarHtml = (cliente, extra = "") => {
    const letra = Crenvo.esc((cliente && cliente.nome ? cliente.nome : "C").charAt(0).toUpperCase());
    if (cliente && cliente.avatar && cliente.avatar.url) {
      return `<span class="avatar ${extra}"><img src="${Crenvo.esc(cliente.avatar.url)}" alt=""></span>`;
    }
    return `<span class="avatar ${extra}" aria-hidden="true">${letra}</span>`;
  };
})(window.Crenvo);
