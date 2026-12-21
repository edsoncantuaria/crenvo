#!/usr/bin/env bash
# Sobe o app local (D1 em arquivo). IA, canal e e-mail vêm do .dev.vars.
set -euo pipefail
npx wrangler d1 migrations apply crenvo-db --local
exec npx wrangler dev --local --port "${PORT:-8790}"
