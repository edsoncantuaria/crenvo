# Decisões

## Identidade e arquitetura de interface (Crenvo)

- **Mesa de pauta editorial**: sidebar verde-oliva profundo (`#223026`) colapsável para trilho de 64 px (estado lembrado no navegador, tooltips próprios e barra inferior fixa no celular), conteúdo em papel frio esverdeado (`#F2F5F1`) e acento âmbar escuro (`#9A5608`) contido em ação primária e status ativo.
- **Tipografia local**: `Onest Variable` auto-hospedada em `public/fonts/`, peso máximo 600, sem CDN, com números tabulares em horários e métricas.
- **Ícones de pacote**: ícones oficiais do `lucide-static` e marca própria derivada de `calendar-clock`.
- **Linguagem direta do domínio**: Agenda, Novo post, Rascunhos, Publicados e Conta — sem metáforas que confundam a operação.
- **Foto da marca**: cada cliente/marca pode ter foto/logo opcional (migração `0001_crenvo_client_avatar.sql`), exibida no seletor da sidebar, em Conta e na prévia do post.
- **Nome de cliente único por conta** (`nome_repetido`).
- **Canal, dia, horário e imagem antes do texto longo** no editor: agendar sem ver quando é o erro mais caro.

## Referências de estrutura

| Referência | O que espelha | Onde | Divergência |
|---|---|---|---|
| cloudflare/templates | Worker em `src/index.ts` com Hono, `wrangler.toml` com `[assets]`, `[[d1_databases]]` e `[triggers]` | `wrangler.toml`, `src/index.ts` | `run_worker_first` só nas rotas que exigem sessão; páginas públicas saem direto dos assets |
| cloudflare/workers-sdk (D1) | Migrations SQL em `migrations/` aplicadas por `wrangler d1 migrations apply`; schema tipado com Drizzle | `migrations/`, `src/db/schema.ts` | Banco local em arquivo para E2E (`--persist-to`), em memória (Miniflare) para Vitest |
| cloudflare/workers-sdk (cron) | Handler `scheduled` no mesmo Worker | `src/index.ts`, `src/scheduler.ts` | A leitura de estado não publica: com canal externo, só o cron envia |
| cloudflare/templates | Rotas finas por assunto, regras puras em `src/domain` | `src/routes/*`, `src/services/*`, `src/domain/*` | Sem acesso a banco em `src/domain` |

## Decisões de produto e técnica

- **Fuso fixo.** O negócio roda em America/Sao_Paulo (UTC-3). O post guarda `dia` e `hora` locais e o relógio é injetável (`NOW_ISO`) para testes determinísticos.
- **Publicar só pelo cron.** O cron de 1 minuto reserva o post (`agendado` → `enviando`) com atualização condicional antes de chamar a rede, impedindo envio duplicado. Se o envio fica preso por mais de 10 minutos, vira "Falhou" e a pessoa decide: reenviar sozinho poderia publicar duas vezes.
- **Canal real escolhido por ambiente.** `CHANNEL_PROVIDER=meta` usa a Graph API (Instagram e Página). Os testes apontam `META_GRAPH_URL` para um dublê; não há canal falso no código do app.
- **Token colado, não OAuth.** A pessoa informa ID e token da Página, verificados na hora e guardados com AES-GCM. OAuth exigiria um app da Meta aprovado do operador.
- **Imagem por link assinado.** A Meta baixa a imagem de `/midia/:id` com assinatura HMAC válida por 1 hora.
- **Sem webhook.** O Crenvo só envia; não recebe eventos da Meta.
- **IA por variável de ambiente.** `OPENROUTER_MODEL` (gratuito) e `OPENROUTER_FALLBACK_MODEL` (barato); timeout de 20 s; erros `ia_indisponivel` e `ia_nao_configurada` com mensagem clara.
- **Teto de gerações por dia e cliente (30).** A reserva é atômica e é devolvida se a IA falhar. O custo mostrado (US$ 0,00004 por geração) é estimativa, não fatura.
- **E-mail por SMTP nativo.** Cliente SMTP pequeno sobre `cloudflare:sockets` (STARTTLS, TLS implícito ou sem TLS), com proteção contra injeção de cabeçalho.
- **Imagens no D1 em base64.** Limite de 600 KB no servidor; o navegador reduz fotos (JPEG, até 1280 px, ~420 KB, proporção entre 4:5 e 1,91:1) antes de enviar. Validação por assinatura do arquivo.
- **Interface só em português.** A UI está em pt-BR (READMEs em PT e EN).
- **Sem pagamento.** O produto não cobra dentro do app; não há checkout nem assinatura.
