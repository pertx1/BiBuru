#!/usr/bin/env bash
# Tests de permisos y cálculos en SQL (RLS) contra un Postgres local, sin Docker:
#   DATABASE_ADMIN_URL=postgres://postgres:postgres@localhost:5432/postgres npm run test:db
set -euo pipefail
. scripts/db-setup.sh
DATABASE_TEST_URL="$TEST_URL" npx vitest run --no-file-parallelism tests/rls.test.ts tests/business.test.ts tests/production.test.ts tests/tasks.test.ts tests/tasks-antola.test.ts tests/notes.test.ts tests/notifications.test.ts tests/ai.test.ts tests/favorites.test.ts tests/account.test.ts tests/home.test.ts tests/news.test.ts tests/payments.test.ts tests/stock.test.ts tests/mail.test.ts tests/social.test.ts tests/inbox.test.ts tests/order-stock.test.ts tests/messages.test.ts tests/reviews.test.ts tests/widget.test.ts tests/projects.test.ts tests/mcp.test.ts tests/akerra-hoodies.test.ts tests/expense-splits.test.ts tests/savings.test.ts tests/dead-stock-buffer.test.ts tests/channel-fees.test.ts tests/owner-ids.test.ts tests/ruta.test.ts tests/captacion.test.ts tests/creator-tools.test.ts tests/learn.test.ts tests/marketplace.test.ts tests/billing.test.ts tests/launch.test.ts tests/email-affiliates.test.ts tests/ai-studio.test.ts
