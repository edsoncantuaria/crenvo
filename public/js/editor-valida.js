/* Crenvo — validação do editor no navegador. O servidor repete todas as regras; aqui é para avisar sem esperar. */
window.Crenvo = window.Crenvo || {};
(function (Crenvo) {
  const horaPorExtenso = (min) => (min % 60 ? Crenvo.hhmm(min) : `${min / 60}h`);

  /** Texto do problema com o dia e a hora escolhidos, ou "" quando cabe na agenda. */
  Crenvo.problemaDeAgenda = function (v, { limite, ignorarId }) {
    const { hoje, relogio } = Crenvo.store.estado;
    if (!v.dia || !v.hora) return "Escolha o dia e o horário para agendar.";
    if (limite && v.dia === hoje && Crenvo.min(v.hora) >= limite) return `O brief diz que vale até as ${horaPorExtenso(limite)}. Escolha um horário antes disso.`;
    if (v.dia === hoje && Crenvo.min(v.hora) <= Crenvo.min(relogio)) return `Esse horário já passou hoje. Escolha um depois das ${relogio}.`;
    const c = Crenvo.store.conflito(v.dia, v.hora, ignorarId);
    return c ? `Já existe um post às ${c.hora}. Deixe 1 h de intervalo entre posts do canal.` : "";
  };

  /** Valida título, texto e (se `agendar`) dia/hora. Foca o primeiro campo com problema. */
  Crenvo.validarPost = function ({ v, campos, erros, agendar, limite, ignorarId }) {
    const max = Crenvo.regras.limite;
    const titulo = v.titulo ? "" : "Dê um título curto ao post: é o que aparece na agenda.";
    let texto = "";
    if (!v.texto) texto = "Escreva o texto antes de salvar.";
    else if (v.texto.length > max) texto = `O texto passa ${v.texto.length - max} caracteres do limite. Corte um trecho.`;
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
