.DEFAULT_GOAL := help

PORT ?= 3001
HOST ?= 127.0.0.1

.PHONY: help install dev build typecheck test check start clean

help: ## Show available backend targets
	@echo "ORACLE Backend targets:"
	@awk 'BEGIN {FS = ":.*?## "} /^[a-zA-Z_-]+:.*?## / {printf "  %-12s %s\n", $$1, $$2}' $(MAKEFILE_LIST)

install: ## Verify tools and install dependencies
	@./install.sh

dev: ## Start backend proxy in watch mode
	@PORT=$(PORT) HOST=$(HOST) npm run dev

build: ## Compile TypeScript sources to dist/
	@npm run build

typecheck: ## Run TypeScript type checking
	@npm run typecheck

test: ## Run backend unit tests
	@npm test

check: typecheck test build ## Run typecheck, unit tests, and production build

start: ## Start compiled backend production server
	@PORT=$(PORT) HOST=$(HOST) npm start

clean: ## Remove build artifacts
	@rm -rf dist
