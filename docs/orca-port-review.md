# Porting review: orca-nagne-custom → herdr-nagne-custom

Date: 2026-12-17. Sources read: orca-nagne-custom `main` at `26e2a42` (Focus 0.9.11), its `archive-main` history, README, `plugin/README.md`, `plugin/CHANGELOG.md`, `docs/CODEMAP.md`, `sync/README.md`; this kit at `34796c8`; herdr-app's `herdr.d.ts`, `herdr-app commands`, default `keys.json` and the shipped `picker`, `worktree`, `workspace-status` mods.

orca-nagne-custom is not a fork of Orca's source. It is five independent pieces on top of stock Orca: the **Focus** plugin (most of the work, 0.3 → 0.9.11), **sidebar presets**, **tab shortcuts**, **`orca.yaml` worktree defaults**, and **global config sync** for Claude Code and Codex. Paired servers, terminals and status-bar work all live inside Focus.

## Verdicts

Effort: S = under a day, one mod; M = a few days or a new mod; L = new subsystem or upstream herdr change.

| # | orca-nagne-custom feature | Where it lives | herdr / this kit today | Verdict | Effort · risk |
|---|---|---|---|---|---|
| 1 | Focus: one list of agents across paired computers with Needs you / Working / Done states | `plugin/src/focus/model.ts`, `remote.ts`, `desktop.ts` | herdr-core machines sync every remote space natively; `agent-folders` shows each state, the machine on each row and counts beside the title | Already there | — |
| 2 | Focus: status bar count with breakdown, click opens the panel; up to three jump shortcuts (`focus.go1..3`, needs-you first) | `worker.ts` `statusBarText`, `updateJumpButtons`, `openRow` | Status bar showed `N agents · N needs you` as plain text; herdr has `agent.next/prev` but no "go to the one that needs me" | **Portable now — implemented** | S · low |
| 3 | Focus: search across computers (every word must match) and status filter | `panel.tsx` `resultsFor` | herdr's shipped `picker` (Cmd+P) filters tabs, spaces and agents on every machine, needs-you first | Already there | — |
| 4 | Focus: Quiet fold for workspaces idle > 72 h | `model.ts` `groupByAge` | `picker` folds quiet spaces into "earlier"; `tab.settle` puts a tab away until an agent in it needs you; `agent-folders` dims idle agents | Already there (equivalent) | — |
| 5 | Focus: stars keep a workspace on top | `focus.pins` | `terminal.pin` → Pinned group in `agent-folders`, shared by every herdr client | Already there | — |
| 6 | Focus: open a row; with no running terminal, open a plain shell in the checkout | `worker.ts` `openRow`, `remote.ts` `resolveTerminal` | Row click runs `pane.focus`; `projects` opens or makes the space; `terminal.keep` reattaches a pane-less terminal | Already there | — |
| 7 | Focus: stop terminals / remove a secondary checkout with two confirmations, protect primary and `main` | `close.ts`, `close-panel.tsx` | `space.close` and `terminal.kill` ask first; herdr's `worktree` mod has `remove` | Already there (upstream herdr) | — |
| 8 | Focus: "Seen" follow-up dot kept after you open a finished row; *Keep a finished row (minutes)* | `model.ts` `advanceSeen`, `focus.state` | herdr turns Done into Idle as soon as you look; nothing remembers "I still have to come back here" | Not at all (decided by rule 2) | — |
| 9 | Focus: *Mark N as seen* (bulk acknowledge without opening) | `panel.tsx` `visibleCompletions` | No mod API clears Done without showing the agent | Does not fit (needs a herdr-app API) | L · upstream |
| 10 | Focus: desktop notification when an agent finishes / needs input | `worker.ts` `publish` | herdr posts its own toast for both; no OS-level badge | Already there (in-app); Dock badge implemented (rule 6) | S · low |
| 11 | Focus: environment display names (`local = 🏠 Home`) | plugin settings | herdr machine names are chosen at `hc machine add <name>`; status bar says "This computer" | Already there | — |
| 12 | Focus: duplicate names told apart by a short path (`studio/api` vs `shop/api`) | `model.ts` `locations` | Rows show `space · tab` plus the machine; two same-named repos on one machine look alike | Not at all (rule 8: rename the space) | — |
| 13 | Focus: bots with mascots, linked bot ↔ project | `avatar.ts`, `assets/mascots/` | herdr has no bots | Does not fit | — |
| 14 | Focus: CLI polling of paired servers, 15 s cache, Windows CLI path | `remote.ts`, `desktop.ts` | herdr-core keeps remote documents live; kit already supports Windows | Does not fit (not needed) | — |
| 15 | Focus: IME-safe search field (Hangul composition) | `frame.ts` `morph` | gpui `Input` handles composition natively | Does not fit (not needed) | — |
| 16 | Sidebar presets: 🏠 Home / 🏢 Work project groups with colors | `sidebar.json`, `bin/sidebar.mjs` | `agent-folders` has colored folders with rules; `projects` lists one root on this computer only | Later (rule 9: shape fixed, waits on installer support) | M · medium |
| 17 | Tab shortcuts: cycle tabs of the same type / all types | `keybindings.macos.snippet.json` | herdr's default keys already bind `cmd-shift-[ ]` to `tab.prev/next` and `cmd-alt-[ ]` to `space.prev/next`; herdr tabs have no "type" | Already there | — |
| 18 | `orca.yaml`: setup check and default tabs (Agent + Git status) per repo | `orca.yaml` | `space.new` / `tab.new` take `argv`; no per-repo default tabs | Not at all (rule 7) | — |
| 19 | Agent Dashboard setting (Orca built-in) | README | herdr's Agents list is that dashboard | Already there | — |
| 20 | Global config sync for Claude Code and Codex | `sync/` | Machine-wide, IDE-independent; its `sync_check.py` hook already runs in herdr sessions | Does not fit (belongs where it is) | — |

## Implemented

**Go to the agent that needs you** (row 2). `agent-folders.attention` moves to the next agent that needs you, then to Done agents not looked at yet, in the Agents list's order, skipping machines herdr marks unavailable, and cycles on each press. The status bar's `N needs you` and new `N done` counts are clickable and run it. Optional key: `alt-shift-down` in `keys.agent-navigation.json`. Code: `mods/agent-folders/navigation.mjs` (`nextAttention`), `mods/agent-folders/main.js`, `mods/status-plus/main.js`; tests in `scripts/test-navigation.mjs`.

## The standard: decide by herdr's own character

The owner asked for a standard that fits herdr and for decisions made by it (2026-12-17). Each rule comes from upstream herdr-app at `11ca88ff` (2026-12-16): `defaults/AGENTS.md` (the guide herdr writes into `~/.config/herdr-app/AGENTS.md`), `defaults/keys.json` (Linux and Windows), `defaults/keys.macos.json`, `defaults/mods/workspace-status/main.js`, `api/herdr.d.ts` and `CHANGELOG.md`.

1. **Herdr's words and order for agent state.** Four statuses, `blocked > done > working > idle`; people read "needs you", "done", "working". `done` means finished while nobody looked and turns `idle` once someone looks, on any client. Counts follow upstream's status row: `1 agent`, `2 agents`, `1 needs you`, `2 need you`. Colors come from `theme()` (`blocked`, `done`, `working`, `idle`). *(AGENTS.md "The model: spaces, tabs, terminals", Agents; workspace-status `render`.)*
2. **Herdr's state stays herdr's.** What every client shares lives in herdr-core: pins (`terminal.pin`, "kept with the terminal, so every Herdr client shows them"), labels. What one screen has seen lives in herdr's `view.json` ("focus, zoom, recent spaces, settled tabs and seen attention stay on this screen"). A kit mod never keeps a second copy of either. Kit state goes in `shared("<mod>.<key>")` or a terminal label `<mod>.<key>=`. *(AGENTS.md "The files" table, "The model"; herdr.d.ts `terminal.pin`.)*
3. **One action, one command.** A mod exposes an action as `<mod>.<command>` through `nextCommand()`, named after the herdr command it varies (`agent-folders.next` ~ `agent.next`) or herdr's own word for the idea. A click runs the same command a key does. Navigation order belongs to the mod that shows the list (`setAgentOrder`). *(AGENTS.md "Keys", "Agent navigation order".)*
4. **Placement settings are layout props, stored as given.** Per-block configuration goes in the layout block's `props`, never machine-qualified. The kit ships no machine names, account names or personal paths. *(AGENTS.md "The model": "Mod pane props are stored as given"; CONTRIBUTING.md "Style".)*
5. **Keys follow herdr's map and leave programs their keys.** On Linux and Windows, Alt moves between things: `alt-down`/`alt-up` agents, `alt-]`/`alt-[` tabs, `alt-arrows`/`alt-hjkl` panes. Shift on the same key is the stronger variant (`alt-shift-hjkl` swaps panes). `ctrl-shift-<letter>` opens or acts at app level, `ctrl-<digit>` picks a tab and `alt-<digit>` picks a space. On macOS the same moves use Cmd: `cmd-]` agents, `cmd-shift-]` tabs, `cmd-alt-]` spaces, `cmd-alt-arrows` panes. Plain Ctrl+letters, Ctrl+Alt (AltGr), Option+letters/digits on a Mac and the terminal section's word moves belong to programs; herdr says "don't pick these on your own". Kit navigation keys are opt-in snippets in `layout:supervisor`. *(defaults/keys.json, keys.macos.json; AGENTS.md "Keys".)*
6. **Show things where herdr shows them, once.** The agent count is in the status row (or the Agents heading in layouts without one). The Dock badge is for "how many agents need you"; herdr sets none and the last call wins, so exactly one kit mod owns it. *(AGENTS.md layouts, "App icon badge"; CHANGELOG 0.1.16, #1027.)*
7. **No per-repo config files.** Herdr configures behavior in its own `settings.json` (for example `worktrees.directory`, read for the space's machine), in layout props and in command arguments (`space.new {argv, task}`, the worktree dialog's `{branch, tab, argv}`). It reads nothing from inside a repo. The kit adds worker templates (`hw`), not repo files. *(AGENTS.md "The person: settings.json" `worktrees`, "Commands".)*
8. **Herdr names things.** A space nobody named is called after its repo or folder and follows it. `space.rename` gives it a name that stays. Lists show herdr's names as they are, plus the machine. *(AGENTS.md "The model", Spaces.)*
9. **Machines are herdr's.** Herdr orders and groups spaces by machine: this one first, then the others by name. `sheet-side` groups by machine, and the `spaces` sidebar is drag-ordered within each machine. Remote work goes through `exec`/`readTextFile` with `on:` or `hc --on`. Lists skip `temporary` machines and pass over `unavailable` ones. *(AGENTS.md "The model", "Layouts", "The herdr module".)*

## Decisions by the standard

| Open item | Decision | Rule | When |
|---|---|---|---|
| Jump key | Keep `alt-shift-down` on every platform. On Linux and Windows `alt-down` is herdr's own `agent.next`, and Shift on the same key is the stronger variant. On macOS herdr's agent keys are `cmd-[`/`cmd-]`, with `cmd-shift-]` and `cmd-alt-]` taken. `alt-shift-down` is unbound there and types no character. The name `agent-folders.attention` stays: "attention" is herdr's word for needs-you and done (`seen attention`). | 3, 5 | Kept (commit `b15ba19`) |
| Status bar wording | The counts read like upstream's: `1 agent`, `2 need you`, `1 done`. | 1 | Now |
| Seen follow-up marks | Not built. "Seen" is herdr's per-screen attention state, and a kit copy would disagree with herdr's own. For "come back to this", pin the agent (`terminal.pin`, shared by every client) or settle its tab. | 2 | Not at all |
| Dock badge | `status-plus` owns it: the number of agents that need you, herdr's own example `setBadge(blocked ? String(blocked) : null)`. It is set only when the count changes and cleared when `status-plus` closes (layout switch, quit). | 1, 6 | Now |
| Home / Work project groups across machines | Herdr already groups and orders spaces by machine. The kit's Projects list stays a launcher for folders on this computer. A Projects list for another machine has a fixed shape, one `projects` block per machine with `props {root, machine}`. It waits on two things: the installer keeps only one `root` today (`ROOT_RE` in `bin/install.js`), and the list must ask the remote machine's OS before choosing PowerShell or `ls`. | 4, 9 | Later |
| Per-repo default tabs (`orca.yaml`) | Not built. Herdr reads nothing from repos. Start agents with `hw` templates or `space.new {argv, task}`. | 7 | Not at all |
| Duplicate-name disambiguation | Not built. Herdr names unnamed spaces after their repo. When two look alike, `space.rename` one (F2 / Shift+F2), and every list shows the new name. | 8 | Not at all |

Nothing here changes upstream herdr or needs a new herdr-app or herdr-core API.
