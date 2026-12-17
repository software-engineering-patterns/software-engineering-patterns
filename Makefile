# Software Engineering Patterns: content and website tasks.
# Content lives in locales/; the SvelteKit website lives in
# software-engineering-patterns.github.io/ and copies the content in when it builds.

SITE := software-engineering-patterns.github.io

.PHONY: help validate index install content dev build preview check publish

help: ## List the tasks
	@grep -E '^[a-z-]+:.*## ' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*## "} {printf "  %-10s %s\n", $$1, $$2}'

validate: ## Validate every entry in locales/en-us/patterns/ and every translated entry
	node bin/validate.mjs
	node bin/validate-locale.mjs zh-cn
	node bin/validate-locale.mjs zh-001
	node bin/validate-locale.mjs hi-in
	node bin/validate-locale.mjs hi-001
	node bin/validate-locale.mjs ar-eg
	node bin/validate-locale.mjs ar-001
	node bin/validate-locale.mjs es-mx
	node bin/validate-locale.mjs es-001
	node bin/validate-locale.mjs es-es

index: ## Regenerate each locale's patterns/index.md
	node bin/generate-index.mjs

install: ## Install the website dependencies
	cd $(SITE) && pnpm install

content: ## Copy the content into the website and rebuild its manifests
	cd $(SITE) && pnpm run content

dev: ## Run the website locally with live reload
	cd $(SITE) && pnpm run dev

build: validate index ## Validate, then build the static website into $(SITE)/build/
	cd $(SITE) && pnpm run build

preview: ## Serve the built website locally at http://localhost:4173, as GitHub Pages would
	python3 -m http.server --directory $(SITE)/build 4173

check: ## Type-check the website
	cd $(SITE) && pnpm run check

publish: ## Build and publish the website to GitHub Pages (see bin/publish)
	bin/publish
