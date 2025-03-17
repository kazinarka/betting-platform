#!/usr/bin/make

cwd = $(shell pwd)

#cluster = mainnet-beta
cluster = devnet
keypair = id.json
name := Putin and Trump in March\#1
description := Will Putin and Trump meet in March? Events
left := YES
right := NO
fee = 50
referee = id.json
start_in = 0
end_in = 264
token = EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v
# token =

.DEFAULT_GOAL: help

help: ## Show this help
	@printf "\033[33m%s:\033[0m\n" 'Available commands'
	@awk 'BEGIN {FS = ":.*?## "} /^[a-zA-Z_-]+:.*?## / {printf "  \033[32m%-18s\033[0m %s\n", $$1, $$2}' $(MAKEFILE_LIST)

# ----------------------------------------------------------------------------------------------------------------------

.PHONY: betting
betting: ## Create new betting
	cd packages/cli && pnpm i && pnpm cli \
  		-c "$(cluster)" -k "$(keypair)" \
  		manager create-betting \
  		-n "$(name)" -d "$(description)" \
  		-L "$(left)" -R "$(right)" \
  		-f "$(fee)" -rw "$(referee)" \
  		-s "$(start_in)" -e "$(end_in)" \
  		$(if $(token), -t "$(token)")
