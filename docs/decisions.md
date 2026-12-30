# Decisões

## Identidade e arquitetura de interface (Crenvo)

- **Mesa de publicação clara.** Fundo `#F7F6F9`, superfície branca, fios finos e acento uva (`#5B2A6E`); tema escuro com `#C79BD9`. Todos os valores vêm de `public/css/tokens.css`.
- **A prévia do post é o centro.** Na landing ela fica ao lado da linha do tempo do dia, com horário e situação de cada post.
- **Barra superior única.** Cliente, três destinos, canal, idioma e menu da conta; sem sidebar e sem barra inferior. No celular os destinos ocupam a segunda linha.
- **Tipografia e ícones locais.** Bitter e Mulish em `public/fonts/`; um único módulo (`public/js/icones.js`) com Boxicons; licenças em `public/licenses/`.
- **Movimento curto.** Só `opacity` e `transform`: entrada na linha do tempo, modal/drawer e menus; movimento reduzido mostra o estado final.
- **Três idiomas sem build.** Dicionários em `public/js/idiomas/`, cookie `crenvo_lang`, inglês como padrão; o HTML traz o texto em inglês.
- **Mensagens do servidor.** Atividade e erros seguem gravados em português (sem migração); a tela traduz os textos conhecidos.
- **Foto da marca.** Cada cliente pode ter foto/logo opcional (migração `0001_crenvo_client_avatar.sql`).
- **Nome de cliente único por conta** (`nome_repetido`).
- **Canal, dia, horário e imagem antes do texto longo** no editor.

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
- **Geração em português.** A IA continua escrevendo em pt-BR, qualquer que seja o idioma da interface.
- **Sem pagamento.** O produto não cobra dentro do app; não há checkout nem assinatura.
