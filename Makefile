.PHONY: help dev test test-postgres lint build e2e

help:
	@printf '%s\n' \
	  'make help          Lista os comandos disponíveis' \
	  'make dev           Sobe API e PostgreSQL locais e executa o Vite' \
	  'make test          Executa testes da API (PostgreSQL) e do cliente' \
	  'make test-postgres Executa as classes McpP2/P3/P4 (job test-postgres)' \
	  'make lint          Executa o ESLint do cliente' \
	  'make build         Empacota a API e gera o cliente estático' \
	  'make e2e           Executa o Playwright contra uma API de teste em execução' \
	  '' \
	  'Pré-requisitos e configuração local em docs/guides/setup.md'

dev:
	docker compose -f ops/compose/docker-compose.dev.yml up -d
	bun run --cwd apps/client dev

test:
	cd apps/api && ./mvnw -B test '-Dtest=!McpP2PostgresTest,!McpP3PostgresTest,!McpP4PostgresTest' -Dsurefire.failIfNoSpecifiedTests=false
	bun run --cwd apps/client test

test-postgres:
	scripts/postgres-tests.sh

lint:
	bun run --cwd apps/client lint

build:
	cd apps/api && ./mvnw -B -DskipTests package
	bun run --cwd apps/client build

e2e:
	bun run --cwd apps/client test:e2e
