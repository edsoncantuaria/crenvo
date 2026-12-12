# Decisões

## Revisão de UX após a reprovação do app

- Área de trabalho em manteiga (`--campo: #f8f0b0`), não creme: a identidade do Tavri é a mesma da landing, com menos saturação.
- Nome de cliente é único por conta (`nome_repetido`).
- Na gaveta lateral e no rascunho, canal, dia, horário e imagem vêm antes do texto longo: agendar sem ver quando é o erro mais caro.
- No celular, "Novo brief" mora na barra de baixo (o botão flutuante cobria cartões) e os rascunhos vêm depois da régua.
- A contagem fica dentro de cada filtro, no lugar de uma frase separada.

## Referências de estrutura

Repositórios de referência desta issue: `cloudflare/workers-sdk` (exemplos e templates de Worker + D1) e `cloudflare/templates`.

| Referência | O que espelhei | Onde | Divergência |
|---|---|---|---|
| cloudflare/templates | Worker em `src/index.ts` com Hono, `wrangler.toml` com `[assets]`, `[[d1_databases]]` e `[triggers]` | `wrangler.toml`, `src/index.ts` | `run_worker_first` só nas rotas que exigem sessão; as demais páginas saem direto dos assets |
| cloudflare/workers-sdk (D1) | Migrations SQL em `migrations/` aplicadas por `wrangler d1 migrations apply`; schema tipado com Drizzle | `migrations/`, `src/db/schema.ts` | Banco local em arquivo para E2E (`--persist-to`), em memória (Miniflare) para Vitest |
| cloudflare/workers-sdk (testes) | Vitest com D1 em memória, sem rede | `test/helpers/db.ts`, `vitest.config.ts` | `cloudflare:sockets` trocado por um dublê via alias, porque o Vitest roda em Node |
| cloudflare/workers-sdk (cron) | Handler `scheduled` no mesmo Worker | `src/index.ts`, `src/scheduler.ts` | A leitura de estado não publica: com canal externo, só o cron envia |
| cloudflare/templates | Rotas em arquivos finos por assunto, regra em serviços | `src/routes/*`, `src/services/*` | Regras puras (limites, grade, validação) ficam em `src/domain`, sem acesso a banco |

## Decisões de produto e técnica

- **Fuso fixo.** O negócio roda em America/Sao_Paulo (UTC-3). O post guarda `dia` e `hora` locais e o relógio é injetável (`NOW_ISO`), o que permite testar a agulha sem esperar.
- **Publicar só pelo cron.** O cron de 1 minuto reserva o post (`na-grade` → `enviando`) com atualização condicional antes de chamar a rede, o que impede envio duplicado. Se o envio fica preso por mais de 10 minutos, vira "Falhou" e a pessoa decide: reenviar sozinho poderia publicar duas vezes.
- **Canal real escolhido por ambiente.** `CHANNEL_PROVIDER=meta` usa a Graph API (Instagram e Página). Os testes apontam `META_GRAPH_URL` para um dublê; não há canal falso no código do app.
- **Token colado, não OAuth.** A pessoa informa ID e token da Página, verificados na hora e guardados com AES-GCM. OAuth exigiria um app da Meta aprovado do operador.
- **Imagem por link assinado.** A Meta baixa a imagem de `/midia/:id` com assinatura HMAC válida por 1 hora.
- **Sem webhook.** O Tavri só envia; não recebe eventos da Meta.
- **IA por variável de ambiente.** `OPENROUTER_MODEL` (gratuito) e `OPENROUTER_FALLBACK_MODEL` (barato); timeout de 20 s; erros `ia_indisponivel` e `ia_nao_configurada` com mensagem clara. Os testes apontam `OPENROUTER_URL` para um dublê.
- **Teto de gerações por dia e cliente (30).** A reserva é atômica e é devolvida se a IA falhar. O custo mostrado (US$ 0,00004 por geração) é estimativa, não fatura.
- **E-mail por SMTP nativo.** Cliente SMTP pequeno sobre `cloudflare:sockets` (STARTTLS, TLS implícito ou sem TLS), com proteção contra injeção de cabeçalho. Em vez de um relay externo, a recuperação de senha depende só de variáveis de ambiente.
- **Imagens no D1 em base64.** Limite de 600 KB no servidor; o navegador reduz fotos do celular (JPEG, até 1280 px, ~420 KB, proporção entre 4:5 e 1,91:1) antes de enviar. Evita um segundo serviço (R2) para o volume deste produto. Validação por assinatura do arquivo.
- **Interface só em português.** A UI não tem EN/ES: o público é de pequenos negócios e social media no Brasil. Os READMEs existem em PT e EN. Adicionar idiomas é trabalho de tradução dos textos em `public/` e das mensagens em `src/`.
- **Frontend estático sem framework.** HTML, CSS e JS puro servidos pelo Workers Assets, com CSP sem script inline. Uma família tipográfica (Bricolage Grotesque, auto-hospedada).
- **Sem pagamento.** O produto não cobra; não há integração de pagamento.

## Itens do portão de qualidade anterior

| Item | Como ficou |
|---|---|
| Dia, horário e canal editáveis no editor | Três seletores no drawer de edição e no brief |
| "+ Novo brief" visível na escaleta | Botão no topo (desktop) e botão flutuante (celular) |
| Cliente ativo no cabeçalho do celular | Seletor de cliente no topo, com "Novo cliente…" |
| "Regerar com IA" × "Gerar de novo" | Dois rótulos distintos: "Gerar outra versão" (novo texto do brief) e "Ajustar tom" (reescreve o texto atual) |
| Limite de 400 KB na imagem | Aceita foto comum e reduz sozinho |
| Amarelo saturado no app | Fundo neutro quente (creme) nas telas internas; cor primária só na ação principal |
| Drawer abaixo do cabeçalho, com cobertura leve | Drawer e cobertura começam abaixo do topo fixo; chanfro do card selecionado preservado |
| Navegação fixa ao rolar | Topo fixo (cabeçalho) |
| Trecho e miniatura nos cards | Card mostra trecho, miniatura real e "Editar" |
| Cartão cortado pela barra do celular | Espaço inferior reservado |

## Código limpo: antes e depois

Medido com `_padrao/medir_codigo.py`: os arquivos de produção (incluindo `public/js`) ficam dentro de 300 linhas, zero `any`/`@ts-ignore`, nenhum log de depuração e nenhuma pendência marcada. Não há "antes": o código nasceu dentro dessas metas, e o CI roda `check`, testes e E2E.
