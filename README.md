# Tavri

> Escreva o brief, revise o texto e as hashtags e deixe o post na grade. O Tavri publica no horário, como uma escaleta de rádio.

[English](README.en.md) · **Português**

![Tavri: escaleta do dia, gaveta de edição e mural](docs/assets/preview.gif)

O Tavri é um gerador e agendador de posts com IA para pequenos negócios e social media freelancers. Você descreve o que quer comunicar (o *brief*), a IA devolve texto e hashtags editáveis, e o post entra numa **escaleta** por horário. Na hora marcada ele é publicado no **Instagram** ou na **Página do Facebook** do cliente pela Graph API da Meta, e o **mural** guarda o histórico com o link da publicação.

## Telas

| Escaleta | Brief | Mural |
|---|---|---|
| ![Escaleta](docs/assets/escaleta.png) | ![Brief](docs/assets/brief.png) | ![Mural](docs/assets/mural.png) |

No celular: ![Escaleta no celular](docs/assets/escaleta-mobile.png)

## O que faz

- **Cadastro, login e recuperação de senha** próprios (e-mail com link de uso único por SMTP).
- **Vários clientes por conta**: cada marca tem sua escaleta, mural, conta Meta conectada, atividade e uso de IA.
- **Brief → texto + hashtags** pela IA, editáveis; "Gerar outra versão" refaz a partir do brief e "Ajustar tom" reescreve o texto atual.
- **Escaleta por horário** (07:00–20:30, passo de 30 min, 1 h entre posts), gaveta de rascunhos e edição de dia, horário e canal.
- **Publicação real pelo relógio**: cron a cada minuto envia para o Instagram (feed ou stories) ou para a Página do Facebook; falha mostra o motivo devolvido pela Meta e permite reagendar. Um post nunca é reenviado sozinho.
- **Foto do celular** vira JPEG reduzido no navegador, recortado na proporção aceita pelo Instagram; busca em todas as listas; exportação CSV e JSON.
- **Limites claros**: 500 caracteres, 12 hashtags, 30 gerações por dia e cliente, estimativa de custo mostrada (≈ US$ 0,00004 por geração).

## Rodar localmente

```bash
npm ci
cp .dev.vars.example .dev.vars   # preencha as chaves (tabela abaixo)
npm run db:migrate:local
npm run dev                      # http://127.0.0.1:8790
```

O servidor local não dispara o cron sozinho. Para publicar o que venceu, chame `curl "http://127.0.0.1:8790/cdn-cgi/local/scheduled"`. A publicação no Instagram precisa de `APP_URL` público em https, porque a Meta baixa a imagem desse endereço.

## Configurar as chaves

| Variável | Para que serve |
|---|---|
| `APP_URL` | Endereço público do app (links de e-mail e imagens enviadas à Meta) |
| `CHANNEL_PROVIDER` | `meta` |
| `CHANNEL_SECRET` | Texto aleatório de 32+ caracteres (`openssl rand -hex 32`); cifra os tokens conectados e assina os links de imagem. Trocar o valor exige reconectar as Páginas |
| `OPENROUTER_API_KEY` | Chave criada em openrouter.ai |
| `OPENROUTER_MODEL`, `OPENROUTER_FALLBACK_MODEL` | Modelo principal e reserva (padrão em `wrangler.toml`: gratuito e barato) |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` | Envio do link de redefinição de senha |

Sem a configuração de um serviço, a ação que depende dele falha com mensagem na tela. Nenhum valor vai para o repositório.

### Instagram e Facebook

1. Tenha uma Página do Facebook. Para o Instagram, ligue a ela uma conta **profissional** (comercial ou criador).
2. Em developers.facebook.com, crie um app e gere um token de acesso **da Página** com `pages_manage_posts`, `pages_read_engagement`, `instagram_basic` e `instagram_content_publish`. Use um token de longa duração. Para Páginas de terceiros, a Meta exige a análise do app.
3. No Tavri, abra **Conta → Canal de publicação**, informe o ID da Página e o token. O Tavri confere os dois na Meta antes de guardar.

O Instagram exige imagem; o Facebook publica com ou sem. Não há webhook: o Tavri só envia.

## Publicar em produção (Cloudflare)

```bash
npx wrangler login
npx wrangler d1 create tavri-db        # copie o database_id para wrangler.toml
# em wrangler.toml, [vars]: troque APP_URL pelo endereço https final
npx wrangler d1 migrations apply tavri-db --remote
for nome in CHANNEL_SECRET OPENROUTER_API_KEY SMTP_HOST SMTP_PORT SMTP_USER SMTP_PASS MAIL_FROM; do
  npx wrangler secret put "$nome"
done
npx wrangler deploy
```

O cron de um minuto já está em `wrangler.toml`. Depois do deploy: crie a conta, peça uma redefinição de senha para conferir o e-mail, conecte a Página e agende um post de teste.

## O que está validado

- Regras de domínio (limites, grade, intervalo, texto e hashtags) em testes unitários.
- Cadastro, login, limites de tentativa, recuperação de senha, dono de cada recurso, geração, agendamento, conexão da Página, publicação, falha e nova tentativa em testes de integração com D1 em memória.
- Fluxos completos no navegador (Playwright): cadastro pela tela, recuperação de senha e publicação contra dublês locais de SMTP, Meta e IA, brief → grade → agulha → mural, edição, exclusão com confirmação, foto, exportação e exclusão da conta.
- Em 390, 768, 1366 e 1440 px: sem rolagem horizontal, sem erro de console, sem requisição externa, alvos de toque de pelo menos 44 px e axe sem violação séria.
- Nome de cliente muito longo não corta nem quebra o cabeçalho.

## Como testar

```bash
npm run check       # tipos + lint
npm test            # Vitest (unitário + integração)
npm run test:e2e    # Playwright, com servidor local e dublês de teste
npm run screenshots # capturas/<tela>-<largura>.png nas 4 larguras
```

É o mesmo conjunto que o CI roda (`.github/workflows/ci.yml`). Nenhum teste usa rede externa nem segredo.

## Decisões

Resumo em [`docs/decisions.md`](docs/decisions.md): fuso fixo e relógio injetável, publicar só pelo cron, canal Meta com token cifrado, IA por variável de ambiente (gratuito primeiro), SMTP nativo, imagens no D1, e por que a interface está só em português.

## Limites conhecidos

- A interface está em português do Brasil; não há EN/ES na UI (este README existe em PT e EN).
- A publicação real foi testada contra um dublê da Graph API; falta a conferência com um app e uma Página da Meta de verdade.
- A conexão é por token colado na tela; não há login "Entrar com Facebook" (OAuth).
- Remover um post do mural não o apaga da rede social.
- Imagens ficam no D1 (até 600 KB cada, após a redução no navegador).

## Stack

Cloudflare Workers + D1, Hono, Drizzle, Zod, TypeScript; frontend estático em HTML, CSS e JS puro (Bricolage Grotesque auto-hospedada); Vitest e Playwright.

## Licença

[MIT](LICENSE)
