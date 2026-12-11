# Dial

> Escreva o brief, revise o texto e as hashtags e deixe o post na grade. O Dial publica no horário, como uma escaleta de rádio.

[English](README.en.md) · **Português**

![Dial: escaleta do dia, gaveta de edição e mural](docs/assets/preview.gif)

Dial é um gerador e agendador de posts com IA para pequenos negócios e social media freelancers. Você descreve o que quer comunicar (o *brief*), a IA devolve texto e hashtags editáveis, e o post entra numa **escaleta** por horário. Na hora marcada ele vai ao ar no **mural** do próprio Dial.

> **Demonstração:** o canal de publicação é um mural dentro do Dial. Nenhuma rede social real é acessada e nada é publicado em conta de ninguém. Os dados de exemplo (3 clientes fictícios, relógio simulado) vêm rotulados como demonstração.

## Telas

| Escaleta | Brief | Mural |
|---|---|---|
| ![Escaleta](docs/assets/escaleta.png) | ![Brief](docs/assets/brief.png) | ![Mural](docs/assets/mural.png) |

No celular: ![Escaleta no celular](docs/assets/escaleta-mobile.png)

## O que faz

- **Cadastro, login e recuperação de senha** próprios (e-mail com link de uso único por SMTP).
- **Vários clientes por conta**: cada marca tem sua escaleta, mural, atividade e uso de IA.
- **Brief → texto + hashtags** pela IA, editáveis; "Gerar outra versão" refaz a partir do brief e "Ajustar tom" reescreve o texto atual.
- **Escaleta por horário** (07:00–20:30, passo de 30 min, 1 h entre posts), gaveta de rascunhos e edição de dia, horário e canal.
- **Publicação pelo relógio**: cron a cada minuto e a cada leitura; falha mostra o motivo e permite "Tentar de novo".
- **Foto do celular** é reduzida no navegador antes de enviar; busca em todas as listas; exportação CSV e JSON.
- **Limites claros**: 500 caracteres, 12 hashtags, 30 gerações por dia e cliente, estimativa de custo mostrada (≈ US$ 0,00004 por geração).

## Quickstart

```bash
npm ci
cp .dev.vars.example .dev.vars   # ponha AI_STUB=1 para rodar sem chave de IA
npm run db:migrate:local
npm run dev                      # http://127.0.0.1:8790
```

Para usar IA de verdade, preencha `OPENROUTER_API_KEY` em `.dev.vars`. O modelo vem de `OPENROUTER_MODEL` (gratuito por padrão) com `OPENROUTER_FALLBACK_MODEL` (barato) como reserva. Para o e-mail de recuperação de senha, preencha `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` e `MAIL_FROM`. Nada disso vai para o repositório.

Depois de criar a conta, abra **Conta → Carregar dados de demonstração** para ver a escaleta cheia.

## O que está validado

- Regras de domínio (limites, grade, intervalo, texto e hashtags) em testes unitários.
- Cadastro, login, limites de tentativa, recuperação de senha, dono de cada recurso, geração, agendamento, publicação, falha e nova tentativa em testes de integração com D1 em memória.
- Fluxos completos no navegador (Playwright): cadastro pela tela, recuperação de senha com SMTP de teste, brief → grade → agulha → mural, edição, exclusão com confirmação, foto, exportação, demonstração e exclusão da conta.
- Em 390, 768, 1366 e 1440 px: sem rolagem horizontal, sem erro de console, sem requisição externa, alvos de toque de pelo menos 44 px e axe sem violação séria.
- Nome de cliente muito longo não corta nem quebra o cabeçalho.

## Como testar

```bash
npm run check       # tipos + lint
npm test            # Vitest (unitário + integração)
npm run test:e2e    # Playwright, com servidor local e SMTP de teste
npm run screenshots # capturas/<tela>-<largura>.png nas 4 larguras
```

É o mesmo conjunto que o CI roda (`.github/workflows/ci.yml`). Nenhum teste usa rede externa nem segredo.

## Decisões

Resumo em [`docs/decisions.md`](docs/decisions.md): fuso fixo e relógio injetável, publicar na leitura e no cron, IA por variável de ambiente (gratuito primeiro), SMTP nativo, imagens no D1, e por que a interface está só em português.

## Limites conhecidos

- A interface está em português do Brasil; não há EN/ES na UI (este README existe em PT e EN).
- O canal é só o mural de demonstração; integrar uma rede social real exige uma implementação de `Channel` (`src/services/channel.ts`).
- Imagens ficam no D1 (até 600 KB cada, após a redução no navegador).

## Stack

Cloudflare Workers + D1, Hono, Drizzle, Zod, TypeScript; frontend estático em HTML, CSS e JS puro (Bricolage Grotesque auto-hospedada); Vitest e Playwright.

## Licença

[MIT](LICENSE)
