# Changelog

Formato baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/).

## Não lançado

- Identidade nova: mesa de publicação clara com acento uva, Bitter nos títulos, Mulish na interface e ícones Boxicons; tema claro, escuro ou automático.
- Barra superior única (cliente, Agenda, Novo post, Publicados, canal, idioma); Conta passa para o menu do avatar.
- Landing com a prévia do post ao lado da linha do tempo do dia.
- Interface em inglês (padrão), português do Brasil e espanhol, inclusive mensagens do servidor mostradas na tela e e-mail de redefinição.
- Drawer e modais travam a página e devolvem o foco; avisos de erro ficam até serem fechados; a leitura da agenda cancela a anterior.
- Novo post ganha "Idioma do post" (inglês, português do Brasil, espanhol); a reescrita mantém o idioma do texto.
- Motivos de falha aninhados e o CSV seguem o idioma da interface.
- Conta em três abas: canal e uso, marca e clientes, atividade e preferências.
- Limite por IP passa a usar o último item de `x-forwarded-for` quando não há `cf-connecting-ip`.
- Publicação real no Instagram e na Página do Facebook pela Graph API da Meta, com conexão por cliente.
- Removidos o modo demonstração, o relógio simulado e o gerador de texto falso; os dublês ficam só nos testes.
- Publicação só pelo cron, sem envio duplicado.
- Interface renovada: mesa de pauta editorial com sidebar colapsável, agenda por horário, rascunhos colapsáveis, editor em drawer com prévia da publicação e foto/logo por marca.
- **Renomeação do projeto: Tavri → Crenvo** — novo nome e identidade, cookie de sessão crenvo_session, banco D1 crenvo-db, migração de foto da marca e de status legados.
- Clientes com nome repetido passam a ser recusados.
- **Renomeação do projeto: Dial → Tavri** — novo nome, cookie de sessão alterado de `dial_session` para `tavri_session`, banco D1 renomeado para `tavri-db`, e-mail `MAIL_FROM` atualizado para `tavri@exemplo.test`.

## [1.0.0] - 2026-12-11

### Adicionado
- Cadastro, login, saída e recuperação de senha por e-mail (SMTP próprio sobre `cloudflare:sockets`).
- Contas com vários clientes (marcas), cada um com escaleta, mural, atividade e uso de IA.
- Brief → texto e hashtags pela IA (OpenRouter: modelo gratuito primeiro, barato como reserva), editáveis antes de agendar.
- Escaleta por horário (07:00–20:30, passo de 30 min, 1 h entre posts), gaveta de rascunhos, drawer de edição com dia, horário e canal.
- Publicação no mural de demonstração pelo relógio (cron a cada minuto e a cada leitura), com falha e "Tentar de novo".
- Foto do celular reduzida no navegador antes do envio; busca em todas as listas; exportação CSV e JSON.
- Dados de demonstração rotulados (3 clientes fictícios, relógio simulado).
- Testes: unitários e de integração (Vitest + D1 em memória) e E2E (Playwright, 4 larguras, axe).
