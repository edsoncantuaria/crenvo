# Segurança

## Reportar uma falha

Abra um aviso privado de vulnerabilidade na aba **Security** do repositório, ou escreva para o autor pelo e-mail do perfil do GitHub. Não publique a falha em issue. A resposta inicial sai em até 7 dias.

## O que o projeto já faz

- Senhas com PBKDF2 e sal por usuário; sessão em cookie `HttpOnly`, `SameSite=Lax`, 14 dias, guardada só como hash no banco.
- Recuperação de senha por link de uso único com validade curta; a resposta é igual exista a conta ou não.
- Limite de tentativas: login (5 erros em 15 min por IP + e-mail), cadastro, recuperação e geração com IA.
- Toda rota `/api/clientes/:id/*` confere o dono: recurso de outro usuário responde 404.
- Mutações só aceitam a mesma origem; cabeçalhos de segurança e CSP sem script inline (`public/_headers` e Worker).
- Imagens validadas por assinatura do arquivo (PNG, JPEG, WebP) e por tamanho antes de gravar.
- Nenhum segredo no repositório: `.dev.vars` e `.env*` ficam fora do git; só os nomes das variáveis aparecem nos `.example`.

## Canal Meta

- O token da Página é cifrado (AES-GCM) com chave derivada de `CHANNEL_SECRET`, não volta para o navegador e é apagado ao desconectar ou excluir o cliente. Vai para a Meta no cabeçalho, nunca na URL.
- A imagem enviada à Meta sai por um link assinado que expira em 1 hora.
- Não há webhook: o Crenvo não recebe chamadas de provedores.
