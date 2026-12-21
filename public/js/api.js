/* Crenvo — chamadas ao servidor e mensagens de erro em português. */
window.Crenvo = window.Crenvo || {};
(function (Crenvo) {
  class ApiErro extends Error {
    constructor(status, dados) {
      super((dados && dados.erro) || "erro");
      this.status = status;
      this.codigo = (dados && dados.erro) || "erro";
      this.dados = dados || {};
    }
  }
  Crenvo.ApiErro = ApiErro;

  /** Chamada JSON. 401 fora das telas públicas leva ao login e nunca resolve (a página sai). */
  Crenvo.api = async function (caminho, { metodo = "GET", corpo } = {}) {
    let resposta;
    try {
      resposta = await fetch(caminho, {
        method: metodo,
        credentials: "same-origin",
        headers: corpo === undefined ? undefined : { "content-type": "application/json" },
        body: corpo === undefined ? undefined : JSON.stringify(corpo),
      });
    } catch {
      throw new ApiErro(0, { erro: "sem_conexao" });
    }
    let dados = null;
    try { dados = await resposta.json(); } catch { /* corpo vazio ou não JSON */ }
    if (resposta.status === 401 && !Crenvo.publica) {
      location.href = `login.html?proximo=${encodeURIComponent(location.pathname + location.search)}`;
      return new Promise(() => {});
    }
    if (!resposta.ok) throw new ApiErro(resposta.status, dados);
    return dados;
  };

  const MENSAGENS = {
    sem_conexao: "Sem conexão com o servidor. Confira a internet e tente de novo.",
    conflito_de_horario: (e) => `Já existe um post às ${e.dados.horaOcupada}. Deixe 1 h de intervalo entre posts do canal.`,
    horario_passado: () => "Esse horário já passou. Escolha um horário futuro.",
    horario_invalido: () => "Escolha um horário da lista (de 30 em 30 minutos).",
    dia_invalido: () => "Esse dia está fora da janela de agendamento.",
    teto_diario: (e) => `Limite de ${e.dados.teto} gerações hoje atingido. Amanhã o contador reinicia.`,
    ia_indisponivel: () => "A IA não respondeu. O brief continua salvo e nada foi cobrado.",
    ia_nao_configurada: () => "A geração por IA não está configurada neste servidor.",
    imagem_invalida: () => "Use uma imagem PNG, JPG ou WebP.",
    imagem_grande: () => "A imagem continua grande demais mesmo depois de reduzida. Tente outra foto.",
    post_publicado: () => "Post já publicado não pode ser editado. Duplique como rascunho.",
    sem_horario_hoje: () => "Não há horário livre hoje. Abra o post e escolha outro dia.",
    muitas_tentativas: () => "Muitas tentativas seguidas. Espere alguns minutos e tente de novo.",
    email_em_uso: () => "Já existe uma conta com esse e-mail. Entre ou recupere a senha.",
    credenciais_invalidas: () => "E-mail ou senha não conferem. Tente de novo ou recupere a senha.",
    token_invalido: () => "Este link expirou ou já foi usado.",
    email_indisponivel: () => "Não foi possível enviar o e-mail agora. Tente de novo em instantes.",
    limite_de_clientes: (e) => `Limite de ${e.dados.limite} clientes atingido.`,
    nome_repetido: () => "Já existe um cliente com esse nome. Use um nome diferente.",
    ultimo_cliente: () => "A conta precisa de pelo menos um cliente.",
    canal_nao_configurado: () => "A publicação não está configurada neste servidor (CHANNEL_PROVIDER e CHANNEL_SECRET).",
    canal_nao_conectado: () => Crenvo.PROBLEMAS.canal_nao_conectado,
    instagram_nao_vinculado: () => Crenvo.PROBLEMAS.instagram_nao_vinculado,
    imagem_obrigatoria: () => Crenvo.PROBLEMAS.imagem_obrigatoria,
    imagem_nao_jpeg: () => Crenvo.PROBLEMAS.imagem_nao_jpeg,
    conexao_recusada: (e) => e.dados.motivo,
    post_enviando: () => "Este post está sendo enviado agora. Espere um instante.",
    dados_invalidos: (e) => ((e.dados.detalhes || [])[0] || {}).mensagem || "Confira os campos e tente de novo.",
  };
  Crenvo.mensagemDe = (erro) => {
    const m = MENSAGENS[erro && erro.codigo];
    if (typeof m === "function") return m(erro);
    return m || "Algo deu errado. Tente de novo.";
  };
})(window.Crenvo);
