# dotfiles-stow
GNU Stow version of dotfiles. Run `make` to link everything into your home.

## Claude Code, Codex, OpenCode and Pi

`make` links these settings file by file (`.scripts/ai-config`), so changes made in the
tools show up in `git diff` here:

| Package | Shared |
| --- | --- |
| `claude` | `~/.claude/settings.json`, and `CLAUDE.md`, `agents`, `commands`, `skills` and similar when you add them |
| `codex` | `~/.codex/config.toml` and profiles, `AGENTS.md`, `prompts`, `skills` |
| `opencode` | `~/.config/opencode/opencode.json`, `AGENTS.md`, `agents`, `commands`, `skills` |
| `pi` | `~/.pi/agent/settings.json`, `AGENTS.md`, `extensions`, `prompts`, `skills` |

To share a new file, create it in the package here and run `make`. Everything not listed in
`.gitignore` stays on its computer: sign-ins, history, caches and installed plugins. A Git
filter leaves out the folders Codex trusts and other local state, and a pre-commit hook
refuses lines that look like credentials or home folders.

OpenCode replaces its link with a file when it saves settings. `make` takes that file in and
links it again.

On a computer where hep already set these tools up, let it take its settings out first. It
refuses to write to a file that has become a link:

```sh
hep uninstall gateway --env qa --harness claude-code,codex
```

Move away what is left of `~/.claude/settings.json` and `~/.codex/*.toml`, or take it in with
`stow --adopt` as `make` explains. You stay signed in.

Then, on every computer:

1. Install [hep](https://github.com/hepdevorg/hep-cli) 0.1.24 or later, and run `hep login --env qa`.
2. Run `make`.
3. Run `hep install gateway --env qa --harness claude-code,codex,opencode,pi`. This also writes
   the Gateway extensions of OpenCode and Pi, which depend on the installed hep.
4. In Claude Code and Codex, accept the `hepos` marketplace and the `hep-qa` plugin.

## Shorter command output with Hypa

Claude Code and every omp profile shorten large Bash output with
[Hypa](https://github.com/Hypabolic/Hypa) before the model reads it. The rules are in
`hypa/.local/bin/hypa-compress-output`. Commands run unchanged, and the shortened result names
the file with the full output, kept for 7 days in `~/.cache/hypa-compress-output`. In omp this
only covers what omp's own shell minimizer leaves alone.

Install `hypa` and `python3`, then run `make`. Do not run `hypa init`: it replaces the link to
`~/.claude/settings.json` with a file, and its hook approves the commands it rewrites and stops
them after 30 seconds. For a new omp profile, link the extension:

```sh
ln -s ../../../../agent/extensions/hypa-compress-output.ts omp/.omp/profiles/<name>/agent/extensions/
```

## hep UX architect

The `hep` oh-my-pi profile provides the `ux-architect` sub-agent in
`omp/.omp/profiles/hep/agent/agents/ux-architect.md`. GNU Stow exposes it at
`~/.omp/profiles/hep/agent/agents/ux-architect.md`; it is not a default-profile agent.
It inherits the calling session's model and preloads `information-architecture`
and `ux-heuristics`.

Launch `omp --profile hep` and ask, for example:

> Use ux-architect to review the console's sidebar, settings taxonomy, page
> content priorities, and cross-page filter and metric consistency. Recommend
> changes without editing application files.

The agent is advisory by default. Explicitly assign implementation or recording
accepted decisions when needed. It uses the project's existing canonical UX
document (`design.md` for HEPG), rather than creating parallel design documents.
Use a new session to refresh the advertised agent and skill inventory; existing
sessions can discover the agent at task dispatch.

Install or restore its skills only in the isolated profile store:

```sh
cd ~/.omp/profiles/hep/skills-sh
npx skills add julianoczkowski/designer-skills --skill information-architecture -a pi -y
npx skills add wondelai/skills --skill ux-heuristics -a pi -y
```

Verification: both skills were registered by `skills ls -a pi`; a real
`ux-architect` task confirmed skill preloading and exercised a fictional
navigation/filter/metric/draft consistency scenario. This checks setup and role
behavior, not the usability of the live console.

## hep visual design companions

The same profile adds `visual-designer` and `design-system-steward`. Both inherit
the calling model; neither spawns nested agents or approves on the user's behalf.

| Agent | Responsibility |
| --- | --- |
| `ux-architect` | Task flows, navigation/settings, content priorities and interaction semantics. |
| `visual-designer` | Isolated browser-rendered mockups, matched before/after screenshots, and visual acceptance against the approved revision. |
| `design-system-steward` | Shared HEP tokens, fonts, components, package compatibility/releases and cross-product consistency. |

Shared source and local review tooling live in the private
[hep-design-system](https://github.com/hepdevorg/hep-design-system) repository,
normally checked out at `~/src/hep/hep-design-system`. Its README and
`docs/review-workflow.md` own the actual build/capture/check commands. Start the
loopback-only review studio there and use the web page to approve or request
changes to an immutable proposal revision. A new source/evidence revision
invalidates old approval; a model must never click Approve or fabricate a record.

Example assignment:

> Use ux-architect to define the task and page contract, visual-designer to
> publish an isolated mockup with before/after evidence, and
> design-system-steward to review shared-component impact. Send me the local
> review URL and wait for approval before implementing product UI changes.

All products share one HEP visual identity; the generic visual skills' novelty
advice does not authorize a per-product font, palette or theme. Product UX rules
remain in that product's canonical document; shared visual/component rules
belong in the shared repo. Visual approval does not grant publication, merge or
deployment authority.

Runtime role smokes discovered both agents with their preloaded skills and
confirmed the cross-product consistency and human-approval boundaries. Those
fictional exercises are not live UI or package verification.
