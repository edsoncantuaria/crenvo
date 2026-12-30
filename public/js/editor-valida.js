/* Crenvo — validação do editor no navegador. O servidor repete todas as regras; aqui é para avisar sem esperar. */
window.Crenvo = window.Crenvo || {};
(function (Crenvo) {
  const t = Crenvo.t;

  /** Texto do problema com o dia e a hora escolhidos, ou "" quando cabe na agenda. */
  Crenvo.problemaDeAgenda = function (v, { limite, ignorarId }) {
    const { hoje, relogio } = Crenvo.store.estado;
    if (!v.dia || !v.hora) return t("val.diaHora");
    if (limite && v.dia === hoje && Crenvo.min(v.hora) >= limite) return t("val.prazo", { hora: Crenvo.hhmm(limite) });
    if (v.dia === hoje && Crenvo.min(v.hora) <= Crenvo.min(relogio)) return t("val.passou", { hora: relogio });
    const c = Crenvo.store.conflito(v.dia, v.hora, ignorarId);
    return c ? t("erro.conflito_de_horario", { horaOcupada: c.hora }) : "";
  };

  /** Valida título, texto e (se `agendar`) dia/hora. Foca o primeiro campo com problema. */
  Crenvo.validarPost = function ({ v, campos, erros, agendar, limite, ignorarId }) {
    const max = Crenvo.regras.limite;
    const titulo = v.titulo ? "" : t("campo.titulo");
    let texto = "";
    if (!v.texto) texto = t("campo.texto");
    else if (v.texto.length > max) texto = t("val.estouro", { n: v.texto.length - max });
    const agenda = agendar ? Crenvo.problemaDeAgenda(v, { limite, ignorarId }) || Crenvo.problemaDoCanal(v.canal, Crenvo.store.estado.canal, v.imagem) : "";
    Crenvo.erroCampo(erros.titulo, campos.titulo, titulo);
    Crenvo.erroCampo(erros.texto, campos.texto, texto);
    Crenvo.erroCampo(erros.agenda, null, agenda);
    if (titulo) campos.titulo.focus();
    else if (texto) campos.texto.focus();
    else if (agenda) campos.dia.focus();
    return !titulo && !texto && !agenda;
  };
})(window.Crenvo);
