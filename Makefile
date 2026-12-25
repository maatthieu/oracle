.DEFAULT_GOAL := help

BACKEND_PORT ?= 3001
BACKEND_HOST ?= 127.0.0.1
BACKEND_URL ?= http://$(BACKEND_HOST):$(BACKEND_PORT)

.PHONY: help install dev build typecheck test check start clean

help: ## Show available root targets
	@echo "ORACLE Radar Console targets:"
	@awk 'BEGIN {FS = ":.*?## "} /^[a-zA-Z_-]+:.*?## / {printf "  %-12s %s\n", $$1, $$2}' $(MAKEFILE_LIST)

install: ## Verify tools and install all component dependencies
	@./install.sh

dev: ## Start backend and frontend in development mode
	@trap 'kill 0' INT TERM EXIT; \
	$(MAKE) -C backend dev PORT=$(BACKEND_PORT) HOST=$(BACKEND_HOST) & \
	$(MAKE) -C frontend dev BACKEND_URL=$(BACKEND_URL) & \
	wait

build: ## Build backend and frontend production bundles
	@$(MAKE) -C backend build
	@$(MAKE) -C frontend build

typecheck: ## Run TypeScript checks across all components
	@$(MAKE) -C backend typecheck
	@$(MAKE) -C frontend typecheck

test: ## Run unit tests across all components
	@$(MAKE) -C backend test
	@$(MAKE) -C frontend test

check: typecheck test build ## Run typecheck, unit tests, and production build

start: ## Run built backend and frontend preview servers
	@trap 'kill 0' INT TERM EXIT; \
	$(MAKE) -C backend start PORT=$(BACKEND_PORT) HOST=$(BACKEND_HOST) & \
	$(MAKE) -C frontend start BACKEND_URL=$(BACKEND_URL) & \
	wait

clean: ## Remove build artifacts across all components
	@$(MAKE) -C backend clean
	@$(MAKE) -C frontend clean
