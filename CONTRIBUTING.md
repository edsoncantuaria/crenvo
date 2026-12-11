# Contribuindo

1. `npm ci`, `cp .dev.vars.example .dev.vars`, `npm run db:migrate:local`, `npm run dev` (abre em `http://127.0.0.1:8790`). As chaves estão descritas no README; os testes não precisam delas.
2. Antes de abrir um PR: `npm run check`, `npm test` e `npm run test:e2e` precisam passar (é o mesmo comando do CI).
3. Mudou o schema (`src/db/schema.ts`)? Rode `npm run db:generate` e commite a migration.
4. Arquivos de produção ≤ 300 linhas (acima de 500 é defeito), uma responsabilidade por arquivo, sem `any`, sem `console.log`. Regra de negócio vai em módulo testável (`src/domain`, `src/services`), não na rota.
5. Texto de interface em português do Brasil, com acentos, e sem controle que não faz nada. Confirmação e aviso usam o modal do próprio produto, nunca `alert`/`confirm`/`prompt`.
6. Animação só com `transform` e `opacity`, respeitando `prefers-reduced-motion`.
7. Commits pequenos, mensagem em português dizendo o porquê.
