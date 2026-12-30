# Crenvo

> Escreva o brief, revise o texto e as hashtags e agende o post por horário. O Crenvo publica no Instagram e na Página do Facebook pela Graph API da Meta.

[English](README.md) · **Português** · [Español](README.es.md)

O Crenvo é um gerador e agendador de posts com IA para pequenos negócios e social media freelancers. Um brief curto gera texto e hashtags editáveis; cada marca tem sua própria agenda por horário, foto/logo, canal Meta conectado, histórico de publicados, atividade e uso de IA.

## Telas

| Agenda | Novo post | Publicados |
|---|---|---|
| ![Agenda](docs/assets/agenda.png) | ![Novo post](docs/assets/brief.png) | ![Publicados](docs/assets/publicados.png) |

No celular: ![Agenda no celular](docs/assets/agenda-mobile.png)

## O que faz

- **Interface em inglês (padrão), português do Brasil e espanhol**, com seletor em todas as telas, preferência em cookie, datas e números do idioma e e-mail de redefinição traduzido.
- **Cadastro, login e recuperação de senha** próprios (e-mail com link de uso único por SMTP).
- **Vários clientes por conta (até 20 marcas)**: cada marca tem foto/logo opcional, agenda, histórico de publicados, conta Meta conectada, atividade e uso de IA isolados.
- **Brief → texto + hashtags** pela IA, editáveis; "Gerar outra versão" refaz a partir do brief e "Ajustar tom" reescreve o texto atual.
- **Agenda por horário** (07:00–20:30, passo de 30 min, 1 h entre posts), bloco colapsável de rascunhos, remarcação de dia/horário/canal, cancelamento de agendamento sem perder o post e busca/filtro por status.
- **Publicação real pelo relógio**: cron a cada minuto envia para o Instagram (feed ou stories) ou para a Página do Facebook; falha mostra o motivo devolvido pela Meta e permite reagendar. Um post nunca é reenviado sozinho.
- **Foto do celular** vira JPEG reduzido no navegador, recortado na proporção aceita pelo Instagram; exportação CSV e JSON por cliente.
- **Limites claros**: 500 caracteres, 12 hashtags, 30 gerações por dia e cliente, estimativa de custo mostrada (≈ US$ 0,00004 por geração). Não há cobrança dentro do app.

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
| `OPENROUTER_MODEL`, `OPENROUTER_FALLBACK_MODEL` | Modelo principal e reserva (padrão em `wrangler.toml`: gratuito primeiro, barato depois) |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` | Envio do link de redefinição de senha |

Variáveis opcionais lidas pelo código, quando necessário: `SMTP_TLS` (`starttls` por padrão, `implicit` ou `none`; `wrangler.toml` define `starttls`), `OPENROUTER_URL` e `META_GRAPH_URL` (endereços-base das APIs, apontando para dublês nos testes), `REGISTER_LIMIT_PER_HOUR` (cadastros por hora e IP, padrão 10) e `NOW_ISO` (relógio fixo para testes automatizados).

Sem a configuração de um serviço, a ação que depende dele falha com mensagem clara na tela. Nenhum valor vai para o repositório.

### Instagram e Facebook

1. Tenha uma Página do Facebook. Para o Instagram, ligue a ela uma conta **profissional** (comercial ou criador).
2. Em developers.facebook.com, crie um app e gere um token de acesso **da Página** com `pages_manage_posts`, `pages_read_engagement`, `instagram_basic` e `instagram_content_publish`. Use um token de longa duração. Para Páginas de terceiros, a Meta exige a análise do app.
3. No Crenvo, abra **Conta → Canal de publicação**, informe o ID da Página e o token. O Crenvo confere os dois na Meta antes de guardar.

O Instagram exige imagem; o Facebook publica com ou sem. Não há webhook: o Crenvo só envia.

## Publicar em produção (Cloudflare)

```bash
npx wrangler login
npx wrangler d1 create crenvo-db        # copie o database_id para wrangler.toml
# em wrangler.toml, [vars]: troque APP_URL pelo endereço https final
npx wrangler d1 migrations apply crenvo-db --remote
for nome in CHANNEL_SECRET OPENROUTER_API_KEY SMTP_HOST SMTP_PORT SMTP_USER SMTP_PASS MAIL_FROM; do
  npx wrangler secret put "$nome"
done
npx wrangler deploy
```

O cron de um minuto já está em `wrangler.toml`. Depois do deploy: crie a conta, peça uma redefinição de senha para conferir o e-mail, conecte a Página e agende um post de teste.

## O que está validado

- Regras de domínio (limites, agenda, intervalo, texto e hashtags) em testes unitários.
- Cadastro, login, limites de tentativa, recuperação de senha, dono de cada recurso, foto da marca, geração, agendamento, conexão da Página, publicação, falha e nova tentativa em testes de integração com D1 em memória.
- Fluxos completos no navegador (Playwright): cadastro pela tela, recuperação de senha, jornada completa criada no fluxo (marca com foto → canal → brief → agenda → remarcar → cancelar agendamento → publicar via dublê → Publicados → relogar), validação do editor, exclusão com confirmação, foto reduzida no navegador, exportação CSV/JSON e isolamento entre contas.
- Em 390, 768, 1024, 1280 e 1440 px: sem rolagem horizontal (nos três idiomas), sem erro de console, sem requisição externa, alvos com tamanho mínimo e axe sem violação séria.

## Como testar

```bash
npm run check       # tipos + lint
npm test            # Vitest (unitário + integração)
npm run build       # dry-run do bundle Worker
npm run test:e2e    # Playwright, com servidor local e dublês de teste
npm run screenshots # regenera as capturas do produto (capturas/, docs/assets/, public/img/)
```

É o mesmo conjunto que o CI roda (`.github/workflows/ci.yml`). Nenhum teste usa rede externa nem segredo.

## Decisões

Resumo em [`docs/decisions.md`](docs/decisions.md): fuso fixo e relógio injetável, publicar só pelo cron, canal Meta com token cifrado, IA por variável de ambiente (gratuito primeiro), SMTP nativo, imagens no D1 e interface em três idiomas.

## Limites conhecidos

- O texto gerado pela IA sai no idioma escolhido no formulário de novo post (inglês, português do Brasil ou espanhol); a reescrita mantém o idioma do texto.
- A publicação real foi testada contra um dublê da Graph API; falta a conferência com um app e uma Página da Meta de verdade.
- A conexão é por token colado na tela; não há login "Entrar com Facebook" (OAuth).
- Remover um post do histórico de Publicados não o apaga da rede social.
- Imagens de posts e avatares de marcas ficam no D1 (até 600 KB cada, após a redução no navegador).

## Stack

Cloudflare Workers + D1, Hono, Drizzle, Zod, TypeScript; frontend estático em HTML, CSS e JS puro (Bitter e Mulish auto-hospedadas, Boxicons); Vitest e Playwright.

## Licença

[MIT](LICENSE)

## Ecossistema

Funciona completo sozinho. Integração declarada, onde há fluxo real: vídeo
pronto do produto de Shorts (Falvi) entra como mídia de post agendado aqui, e
matéria publicada do produto editorial (Pautra) pode virar post. Não há
fluxo de lead/cliente, então não há integração com o hub de conversa
(Ostiva). Hoje o produto é conectável pela API HTTP; esses conectores ainda
não estão implementados e nenhuma tela depende deles.
