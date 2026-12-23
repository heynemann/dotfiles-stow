# Linked file by file by .scripts/ai-config: their folders hold sign-ins.
AI := claude codex opencode pi
PACKAGES := $(filter-out $(AI),$(patsubst %/,%,$(wildcard */)))

stow:
	@stow -t ~ $(PACKAGES)
	@.scripts/ai-config

.PHONY: stow
