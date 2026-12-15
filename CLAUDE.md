# MANDATORY FIRST STEP (all AI clients)
Before any plan, build, status claim or change, read from repo oookkkaaayyy/hbnf-site the BOOT block of PROJECT_MEMORY/START_HERE.md, then only the context pack for your lane (`lr` for Local Roots, `du` for Dyed & Unattached): `node scripts/ctx.mjs show <lane>` in an hbnf-site clone, or file PROJECT_MEMORY/context/<lane>.md on branch `context-packs`. Search with `node scripts/ctx.mjs find "<terms>"` before calling anything missing or not done, then check the live systems. Never rebuild anything LEDGER marks done. Before ending a session, update LEDGER.md, SESSION_LOG.md and continue/<lane>.md there (DECISIONS.md only for Andrew's decisions). This repo is public: never put secrets or business-private details here.


## UI layout guard (mandatory for any visible change)
Run the shared Playwright layout guard from the public hbnf-site repo (scripts/layout_guard) against the branch preview before merging: `node scripts/layout_guard/guard.mjs --site lr --base-url https://<branch>.local-roots.pages.dev/`. It must report 0 failures (text overlaps, clipped text, content outside its panel, horizontal scroll, tap targets under 40px, controls closer than 4px, text under 11px, contrast under 4.5:1, broken images, console errors). Put structural fixes in the shared CSS (end of app/src/skin.css), not per page.


## Chat length and handoff (mandatory)
Apply PROJECT_MEMORY/HANDOFF_PROTOCOL.md (private repo oookkkaaayyy/hbnf-site) in every chat. When the chat is long (compaction, large transcript, major checkpoint), do the handoff audit yourself, update PROJECT_MEMORY/continue/<lane>.md, pass `node scripts/ctx.mjs verify`, then tell Andrew `Handoff ready. Start a new chat now.` with the new-chat prompt. Search WHERE_THINGS_ARE.md on demand. This repo is public: never put secrets or business-private details here.
