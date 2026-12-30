/* Crenvo — chamadas ao servidor e mensagens de erro no idioma da tela. */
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
  Crenvo.api = async function (caminho, { metodo = "GET", corpo, sinal } = {}) {
    let resposta;
    try {
      resposta = await fetch(caminho, {
        method: metodo,
        signal: sinal,
        credentials: "same-origin",
        headers: corpo === undefined ? undefined : { "content-type": "application/json" },
        body: corpo === undefined ? undefined : JSON.stringify(corpo),
      });
    } catch (erro) {
      if (erro.name === "AbortError") throw erro;
      throw new ApiErro(0, { erro: "sem_conexao" });
    }
    let dados = null;
    try { dados = await resposta.json(); } catch (erro) {
      if (erro.name === "AbortError") throw erro; /* o resto é corpo vazio ou não JSON */
    }
    if (resposta.status === 401 && !Crenvo.publica) {
      location.href = `login.html?proximo=${encodeURIComponent(location.pathname + location.search)}`;
      return new Promise(() => {});
    }
    if (!resposta.ok) throw new ApiErro(resposta.status, dados);
    return dados;
  };

  Crenvo.mensagemDe = (erro) => {
    const codigo = erro && erro.codigo;
    const dados = (erro && erro.dados) || {};
    const existe = (chave) => chave in Crenvo.IDIOMAS.en;
    if (codigo === "conexao_recusada") return Crenvo.textoDoServidor(dados.motivo);
    if (codigo === "dados_invalidos") {
      const campo = String(((dados.detalhes || [])[0] || {}).campo || "").split(".").pop();
      if (existe(`campo.${campo}`)) return Crenvo.t(`campo.${campo}`);
    }
    if (Crenvo.PROBLEMAS[codigo]) return Crenvo.PROBLEMAS[codigo];
    return Crenvo.t(existe(`erro.${codigo}`) ? `erro.${codigo}` : "erro.generico", dados);
  };
})(window.Crenvo);
