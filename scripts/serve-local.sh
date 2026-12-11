#!/usr/bin/env bash
# Sobe o app local (D1 em arquivo) com a IA em modo determinístico, para ver as telas sem chave nem rede.
set -euo pipefail
npx wrangler d1 migrations apply dial-db --local
exec npx wrangler dev --local --port "${PORT:-8790}" --var AI_STUB:1
