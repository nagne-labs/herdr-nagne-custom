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
| 8 | Focus: "Seen" follow-up dot kept after you open a finished row; *Keep a finished row (minutes)* | `model.ts` `advanceSeen`, `focus.state` | herdr turns Done into Idle as soon as you look; nothing remembers "I still have to come back here" | Portable later — needs a decision | M · medium |
| 9 | Focus: *Mark N as seen* (bulk acknowledge without opening) | `panel.tsx` `visibleCompletions` | No mod API clears Done without showing the agent | Does not fit (needs a herdr-app API) | L · upstream |
| 10 | Focus: desktop notification when an agent finishes / needs input | `worker.ts` `publish` | herdr posts its own toast for both; no OS-level badge | Already there (in-app). A Dock badge (`setBadge`) is possible, see decisions | S · low |
| 11 | Focus: environment display names (`local = 🏠 Home`) | plugin settings | herdr machine names are chosen at `hc machine add <name>`; status bar says "This computer" | Already there | — |
| 12 | Focus: duplicate names told apart by a short path (`studio/api` vs `shop/api`) | `model.ts` `locations` | Rows show `space · tab` plus the machine; two same-named repos on one machine look alike | Portable later (low value) | S · low |
| 13 | Focus: bots with mascots, linked bot ↔ project | `avatar.ts`, `assets/mascots/` | herdr has no bots | Does not fit | — |
| 14 | Focus: CLI polling of paired servers, 15 s cache, Windows CLI path | `remote.ts`, `desktop.ts` | herdr-core keeps remote documents live; kit already supports Windows | Does not fit (not needed) | — |
| 15 | Focus: IME-safe search field (Hangul composition) | `frame.ts` `morph` | gpui `Input` handles composition natively | Does not fit (not needed) | — |
| 16 | Sidebar presets: 🏠 Home / 🏢 Work project groups with colors | `sidebar.json`, `bin/sidebar.mjs` | `agent-folders` has colored folders with rules; `projects` lists one root on this computer only | Portable later — needs a decision | M · medium |
| 17 | Tab shortcuts: cycle tabs of the same type / all types | `keybindings.macos.snippet.json` | herdr's default keys already bind `cmd-shift-[ ]` to `tab.prev/next` and `cmd-alt-[ ]` to `space.prev/next`; herdr tabs have no "type" | Already there | — |
| 18 | `orca.yaml`: setup check and default tabs (Agent + Git status) per repo | `orca.yaml` | `space.new` / `tab.new` take `argv`; no per-repo default tabs | Portable later — needs a decision | M · medium |
| 19 | Agent Dashboard setting (Orca built-in) | README | herdr's Agents list is that dashboard | Already there | — |
| 20 | Global config sync for Claude Code and Codex | `sync/` | Machine-wide, IDE-independent; its `sync_check.py` hook already runs in herdr sessions | Does not fit (belongs where it is) | — |

## Implemented

**Go to the agent that needs you** (row 2). `agent-folders.attention` moves to the next agent that needs you, then to Done agents not looked at yet, in the Agents list's order, skipping machines herdr marks unavailable, and cycles on each press. The status bar's `N needs you` and new `N done` counts are clickable and run it. Optional key: `alt-shift-down` in `keys.agent-navigation.json`. Code: `mods/agent-folders/navigation.mjs` (`nextAttention`), `mods/agent-folders/main.js`, `mods/status-plus/main.js`; tests in `scripts/test-navigation.mjs`.

## Decisions for the owner

1. **Seen follow-ups (row 8).** Should a Done agent you opened keep a gray "come back" mark in the Agents list until you clear it or it works again? It needs a shared-state key per terminal and a clear control. Yes / no, and whether it expires.
2. **Dock badge (row 10).** Show the needs-you count on the Dock icon with `setBadge`? The last mod to call it wins, so only one mod should own it.
3. **Home / Work project groups (row 16).** Should `projects` list folders from other machines too (one root per machine, headed by machine name and color)? That needs a props shape change in `layouts/supervisor.json`.
4. **Per-repo default tabs (row 18).** Should opening a project from `projects` start extra tabs (for example a `git status` tab) from a file in the repo, as `orca.yaml` does? Which file name and format.
5. **Key for the jump.** `alt-shift-down` is a guess that avoids readline and Claude Code keys; change it if you prefer another.
