# Project-2C Current State

## Current phase

Phase 6 — polish and release, open. Its Issues are in the milestone "Phase 6 — Hoàn thiện & phát hành" on GitHub; their order and the exact next step are in HANDOFF (the pinned `handoff` Issue). G7 of Phase 6 (the final merge and the v1.0 release) is not approved yet. Phases 1 to 5 are closed; Phase 5 closed at G7 on 2026-10-11 (`docs/metrics/phase-5.md`). This section changes when a phase opens or closes; it gives no counts or progress percentage, which GitHub holds.

## Canonical repository

`AlexH-AI/Project-2C` (public since 2026-09-27; `main` protected by ruleset `protect-main` + pre-push hook)

## Canonical accepted branch

`main`

## Local workspace convention

`C:\workspace\Project-2C`

## Cross-machine synchronization

GitHub is the source of truth for Home PC <-> Office laptop continuity.

## Execution model

Claude Code and Neon (Gemini 4 Neon in Antigravity) write spec, code, tests, reviews and docs under the same rules (ADR-0001 M19), each with a queue pipeline: `auto-issues` (M11, M18) and `agy-issues` (M19). No other agent writes code. A second reviewer reads every code PR of a pipeline: Neon, or GPT in its place, in `auto-issues` (M17, M20); GPT in `agy-issues` (M22). Neon reviews at phase close (M16); GPT joins it in deep review round 7 (M26). The OWNER picks the model and effort of each session (M1) and turns subagents / Workflow on (M8). Both agents work on their own except at the OWNER's gates G1–G8. See `docs/PROJECT-PLAN.md` §4.1 and §7.2.

## Current OWNER decisions

One line per decision about the product or the release, newest last, at most 300 characters: date · decision · link to the OWNER's comment · where the rule lives (ADR-0001 M23). The OWNER's words, the options dropped and the reasons stay in that GitHub comment; a process decision goes to an appendix of ADR-0001. Approving a table of Issues, the order of a queue, note labels or the size of a PR is not recorded here.

- 2026-12-22 · The history of the decisions leaves this file and the feedback spec for `docs/state/archive/`; from now on the story stays on GitHub · https://github.com/AlexH-AI/Project-2C/issues/2037#issuecomment-7957403462 · ADR-0001 M23.
- 2026-12-25 · The MacBook does not become a third dev machine (Mac-8 dropped); the Mac app still ships with the Windows one, built by CI · https://github.com/AlexH-AI/Project-2C/issues/2113#issuecomment-8071262464 · ADR-0019, appendix of 25/12/2026.
- 2026-12-26 · Khách hàng theo nhóm of Tổng quan: total, bar with shares, table with the moves up, in place of the tiles and stacked columns; built during review round 7 · https://github.com/AlexH-AI/Project-2C/issues/2121#issuecomment-8091008314 · `docs/design/phase-4-chi-so.md` §2.

**Decisions of 2026-09-26 to 2026-12-22** are kept word for word, with an index by date, in `docs/state/archive/project-state-quyet-dinh-2026-12-22.md`. A document that cites an entry of this file by one of those dates means that archive. A broad search skips the folder (`.ignore`): name it, e.g. `rg <word> docs/state/archive`.

### Where the rule in force lives

| Area | Read |
|---|---|
| Who works, gates G1–G8, pipelines, reviews, the notes ledger | ADR-0001: its table "Hiệu lực các phụ lục", then the appendix |
| Product requirements Q1–Q16, plan by phase | `docs/PROJECT-PLAN.md` |
| Numbers, periods, life cycles, Team & nhân sự | ADR-0007, `docs/design/phase-4-chi-so.md`, `docs/golden/` |
| KYC | ADR-0008 |
| AI: provider, key, prompts, blocklists, English AI | ADR-0009, `docs/design/phase-5-ai.md`, `docs/design/phase-5-prompts.md`, `docs/design/phase-6-ai-tieng-anh.md` |
| Reports and Excel | ADR-0011, feedback spec §7.1 |
| Look, motion, app name | ADR-0013, `docs/design/mockups/README.md` |
| Data, files, backup, large data | ADR-0016, ADR-0020, `docs/design/phase-3-du-lieu.md` |
| Trash, delete and restore | `docs/design/phase-6-hoan-thien.md` §4.2 |
| Two languages and currency | ADR-0018, feedback spec §11 |
| macOS, installers, release form | ADR-0019 |
| The trial feedback (parts A–G) and what is left of it | `docs/design/phase-6-phan-hoi-dung-thu.md`, §10.1 for the work left |
| Answers to each deep review round | the synthesis of the round in `docs/reviews/` |
| Acceptance rows, known differences from the mockups | `docs/testing/nghiem-thu-v1.md` |

## Next decision

State of the session, order of the work and exact next step: HANDOFF, the pinned issue labelled `handoff`. Open Issues: the open milestone on GitHub. Phase plan: `docs/PROJECT-PLAN.md` §5.

## Notes

- ADR-0003 still mentions `/resume` and branch protection; the actual practice is `/session-start` and the pre-push hook + ruleset. Left as-is (accepted ADR text); `CLAUDE.md` and the plan are current.
