.DEFAULT_GOAL := help

BACKEND_URL ?= http://127.0.0.1:3001

.PHONY: help install dev build typecheck test check start clean

help: ## Show available frontend targets
	@echo "ORACLE Frontend targets:"
	@awk 'BEGIN {FS = ":.*?## "} /^[a-zA-Z_-]+:.*?## / {printf "  %-12s %s\n", $$1, $$2}' $(MAKEFILE_LIST)

install: ## Verify tools and install dependencies
	@./install.sh

dev: ## Start Vite development server (port 5173)
	@BACKEND_URL=$(BACKEND_URL) npm run dev

build: ## Build production bundle into dist/
	@npm run build

typecheck: ## Run TypeScript type checking
	@npm run typecheck

test: ## Run frontend unit tests
	@npm test

check: typecheck test build ## Run typecheck, unit tests, and production build

start: ## Preview production build (port 4173)
	@BACKEND_URL=$(BACKEND_URL) npm run preview

clean: ## Remove build artifacts
	@rm -rf dist
