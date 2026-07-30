# rootnode-website — Audit Findings

_Session date: 2026-07-28. Branch: `audit/repo-catalog-bootstrap`. HEAD at session start: `1a85ef0b0c9d1913bd1308e08f0ab4ca54be277c`._

_Section 4 (mobile horizontal-scroll cause) updated in a follow-up fix session on branch `fix/mobile-horizontal-overflow` — HEAD at that session start: `cc79a555a21bddddc86f572393b04b3fe37383ef`. The two hypotheses and both caveats below are preserved as the record of reasoning; the resolution is added immediately after §4 as a new §4a. §6's discriminating console probe is superseded by the committed Playwright regression test at [`../tests/viewport-overflow.spec.js`](../tests/viewport-overflow.spec.js)._

This file records diagnostic observations only. No site source was modified this session. Companion file: [`repo-catalog/root_website_repo_catalog_20260728.md`](repo-catalog/root_website_repo_catalog_20260728.md) captures Phase 1 + Phase 2 (repo inventory and stack detection).

Two questions are answered:

1. **Claim surface** — every location where the site asserts a fact that must stay in sync with the shipped `rootnode-skills` release catalog (Phase 3).
2. **Mobile horizontal-scroll cause** — recorded as two competing hypotheses with a discriminating test, not as a ranked list (Phase 4, revised per Phase 5 continuation).

---

## 1. Repository architectural shape (Task 4)

Confirmed by direct inspection at HEAD `1a85ef0b0c9d1913bd1308e08f0ab4ca54be277c`:

| Fact | Value | Evidence |
|---|---|---|
| Total tracked file count | **20** | Enumeration in the [catalog `Tracked files` table](repo-catalog/root_website_repo_catalog_20260728.md#tracked-files); count computed from that itemization. `git ls-files \| wc -l` returns the same. |
| CSS files outside `index.html` | **0** | `git ls-files '*.css'` returns empty. Glob `**/*.css` returns no files. |
| JS files outside `index.html` | **0** | `git ls-files '*.js'` returns empty. Glob `**/*.js` returns no files. |
| Other tracked `.html` files | **0** | `git ls-files '*.html'` returns exactly `index.html`. |
| `package.json` present anywhere | **no** | Glob `**/package*.json` returns no files. |
| Any lockfile present | **no** | Glob `**/*lock*` returns only `.claude/scheduled_tasks.lock`, a Claude Code harness runtime file (transient, not a package lockfile). |
| Any build config present | **no** | Glob `**/{vite,webpack,rollup,esbuild,parcel,astro,next,nuxt,svelte,eleventy,gatsby,gulpfile,Gruntfile,tsconfig,jsconfig}*` returns no files. |
| CI workflows (`.github/workflows/`) | **absent** | Glob `.github/**/*` returns no files. |
| Total `index.html` line count | **1584** | `wc -l < index.html` returns 1584. Cross-checked with Python `splitlines()` which returns 1584. |

**Verdict.** The site is a genuinely single-file, zero-dependency, zero-build static HTML deployment. `index.html` (151 KB) holds all CSS in one `<style>` block (`index.html:107-513`), all client JS in the trailing `<script>` block (`index.html:1051-1582`), and three additional `<script type="application/ld+json">` blocks in `<head>` (`index.html:51-63`, `:66-80`, `:83-106`). No package manager, no preprocessing, no build-time validation surface. **Every edit lands in this one 1584-line file.** This is load-bearing for any fix session — there is no smaller edit surface than the whole file.

---

## 2. Claim-surface centralization verdict (Task 5)

**Verdict: SCATTERED.** Skill counts, version strings, Skill names, and release URLs are hand-authored in 8+ distinct surfaces of the same file with no shared constant or template driving them. A one-line change to the shipped catalog (e.g. Skill count moves from 27 to 28, or version moves from v3.0 to v3.1) requires **N edits, not one.**

**The "27 Skills" claim appears in 10 distinct hardcoded locations** (from the Phase 3 table below):

1. `index.html:8` (meta description)
2. `index.html:18` (og:description)
3. `index.html:30` (twitter:description)
4. `index.html:73` (WebSite JSON-LD `description`)
5. `index.html:92` (SoftwareApplication JSON-LD `description`)
6. `index.html:542` (hero stats line)
7. `index.html:771` (skills intro paragraph)
8. `index.html:940` (numbers metric `data-count="27"`)
9. `llms.txt:5` (opening prose) and `llms.txt:9` (feature bullet)
10. `og-image.svg:41` (SVG text element)

**The `v3.0` version string is baked into 30 `releaseUrl` string literals** in the JS data blocks (`LAYERS_DATA` at `index.html:1053-1327` and `SKILLS_DATA` at `index.html:1330-1375`) plus one `softwareVersion` in the SoftwareApplication JSON-LD (`index.html:91`). There is no constant / variable — every URL is a literal.

**Partial centralization exists** but does not save the visible surface: `SKILLS_DATA` (19 Skill entries) and `LAYERS_DATA` populate the slide-in detail panel via `renderPanel(...)` (see `index.html:1418+`), but the visible skills tables at `index.html:780-889`, the SEO-only DOM block at `:985-1029`, and the numbers block at `:938-944` are **all separately hand-authored** and do not read from the JS data. A change to a single Skill's description must be made in at least three places within `index.html` alone (visible table, SEO block, JS data), plus `llms.txt`.

**Consequence for the fix session:** the full Phase 3 table below is the shopping list. A "sync the site to the shipped catalog" task cannot be completed with a single edit or a single search-and-replace; it requires walking the table below and making the corresponding edits per-row. There is one internal-inconsistency finding (see below) that is a bug regardless of what the shipped catalog says.

### Internal inconsistency — bug regardless of shipped catalog state

- **`behavioral-tuning` tendency count disagrees with itself.** `index.html:809` (Skills table, publicly visible) says **"ten Claude behavioral tendencies"**; `index.html:1009` (SEO block), `index.html:1351` (JS data), and `index.html:992` (SEO Custom Instructions layer block) all say **"eight Claude behavioral tendencies"**; `index.html:943` (numbers metric) shows **10** behavioral countermeasures; `llms.txt:12` says **10 behavioral countermeasures**. Values in use: 8 and 10. If "tendencies" and "countermeasures" are meant to correspond one-to-one, this is a direct contradiction. If they are distinct concepts, the site does not explain the distinction anywhere.
- **`SKILLS_DATA` header comment says "19 Skills, 5 groups"** (`index.html:1329`), but the visible catalog claim is "27 Skills". Reconciliation: `SKILLS_DATA` intentionally excludes 8 Skills that live only in `LAYERS_DATA` (full-stack-audit, project-brief, session-handoff, handoff-trigger-check, profile-builder, critic-gate, mode-router, repo-hygiene). 19 + 8 = 27. Reconciliation is arithmetically clean but the internal comment silently disagrees with public copy, which is a maintenance hazard.
- **Release tag URL scheme inconsistency.** 17 Skills use `.../releases/tag/rootnode-<name>/v3.0`. Two Skills — `skill-builder` (`index.html:1291`, `:1345`) and `cc-design` (`index.html:1302`) — drop the `rootnode-` prefix in their release-tag URLs. If the shipped catalog is uniform either way, at least one set of URLs points at a non-existent tag.

---

## 3. Phase 3 claim-surface table

Every location asserting a fact that must stay in sync with the shipped `rootnode-skills` release. Verification against the shipped catalog is out of scope for this session — perform in the sync/fix session against the `audit/repo-catalog/` directory of the `rootnode-skills` repo.

**Totals computed from itemization below: 133 SYNC-CRITICAL, 6 INCIDENTAL, 139 rows total.**

| # | file | line | claim | class |
|---|---|---|---|---|
| 1 | index.html | 8 | meta description asserts 27 Skills | SYNC-CRITICAL |
| 2 | index.html | 18 | og:description asserts 27 Skills | SYNC-CRITICAL |
| 3 | index.html | 30 | twitter:description asserts 27 Skills | SYNC-CRITICAL |
| 4 | index.html | 73 | WebSite JSON-LD description asserts 27 Skills | SYNC-CRITICAL |
| 5 | index.html | 82-106 | SoftwareApplication JSON-LD: `softwareVersion: "v3.0"`, description asserts 27 Skills, `downloadUrl` points to catalog root | SYNC-CRITICAL |
| 6 | index.html | 130 | CSS comment: "Architecture v3.0 — 4-scope tokens (v14 prototype)" | INCIDENTAL |
| 7 | index.html | 256 | CSS comment: "Architecture diagram v3.0" | INCIDENTAL |
| 8 | index.html | 526 | nav link href to `github.com/drayline/rootnode-skills` | SYNC-CRITICAL |
| 9 | index.html | 542 | hero stats: "27 Skills · 92 Blocks · Open Source" | SYNC-CRITICAL |
| 10 | index.html | 542 | GitHub stars badge references `drayline/rootnode-skills` | SYNC-CRITICAL |
| 11 | index.html | 544 | primary CTA button href to catalog | SYNC-CRITICAL |
| 12 | index.html | 564 | section heading: "Two surfaces. Four scopes." — asserts 4 scopes | SYNC-CRITICAL |
| 13 | index.html | 567 | asserts a Skill exists that audits 5 layers at once | SYNC-CRITICAL |
| 14 | index.html | 568 | asserts `rootnode-full-stack-audit` is the only cross-scope Skill in the catalog | SYNC-CRITICAL |
| 15 | index.html | 571 | HTML comment: "Architecture Diagram v3.0 (4 scopes + cross-layer + dual-surface)" | INCIDENTAL |
| 16 | index.html | 576-748 | architecture-diagram pill labels: `full-stack-audit`, `global-audit`, `context-budget`, `memory-optimization`, `skill-builder ⇄`, `project-audit`, `behavioral-tuning`, `anti-pattern-detection`, `prompt-compilation`, `prompt-validation`, `blocks`, `domain-packs`, `project-brief`, `session-handoff`, `handoff-trigger-check`, `profile-builder`, `cc-design ⇄`, `critic-gate`, `mode-router`, `repo-hygiene` (each pill = one Skill named + its scope/layer mapping) | SYNC-CRITICAL |
| 17 | index.html | 771 | intro: "27 Skills published on GitHub" | SYNC-CRITICAL |
| 18 | index.html | 783 | `rootnode-prompt-compilation` — described as four-stage Parse/Select/Construct/Validate | SYNC-CRITICAL |
| 19 | index.html | 784 | `rootnode-skill-builder` — six workflows | SYNC-CRITICAL |
| 20 | index.html | 785 | `rootnode-cc-design` — five modes | SYNC-CRITICAL |
| 21 | index.html | 795 | `rootnode-project-audit` — six dimensions | SYNC-CRITICAL |
| 22 | index.html | 796 | `rootnode-global-audit` — 5 global layers × 6 dimensions | SYNC-CRITICAL |
| 23 | index.html | 797 | `rootnode-anti-pattern-detection` — seven structural anti-patterns | SYNC-CRITICAL |
| 24 | index.html | 798 | `rootnode-prompt-validation` — six-dimension scoring | SYNC-CRITICAL |
| 25 | index.html | 799 | `rootnode-repo-hygiene` — 14-category sweep + 7-layer leak check | SYNC-CRITICAL |
| 26 | index.html | 809 | `rootnode-behavioral-tuning` — "**ten** Claude behavioral tendencies" (contradicts L1009/L1351/L992) | SYNC-CRITICAL |
| 27 | index.html | 810 | `rootnode-memory-optimization` — Memory/CI/knowledge/User Preferences rebalance | SYNC-CRITICAL |
| 28 | index.html | 811 | `rootnode-context-budget` — two-pool architecture | SYNC-CRITICAL |
| 29 | index.html | 821 | `rootnode-full-stack-audit` — unified Project+Global+Cross-Layer | SYNC-CRITICAL |
| 30 | index.html | 831 | `rootnode-project-brief` — T1/Chat | SYNC-CRITICAL |
| 31 | index.html | 832 | `rootnode-session-handoff` — T1/Chat | SYNC-CRITICAL |
| 32 | index.html | 842 | `rootnode-handoff-trigger-check` — 7-condition gate | SYNC-CRITICAL |
| 33 | index.html | 843 | `rootnode-profile-builder` — consumed by mode-router + critic-gate | SYNC-CRITICAL |
| 34 | index.html | 853 | `rootnode-critic-gate` — profile-driven gate | SYNC-CRITICAL |
| 35 | index.html | 854 | `rootnode-mode-router` — profile-driven router | SYNC-CRITICAL |
| 36 | index.html | 869 | `rootnode-block-selection` — decision-tree router | SYNC-CRITICAL |
| 37 | index.html | 870 | `rootnode-identity-blocks` — 8 identity approaches | SYNC-CRITICAL |
| 38 | index.html | 871 | `rootnode-reasoning-blocks` — 18 reasoning variants × 6 categories | SYNC-CRITICAL |
| 39 | index.html | 872 | `rootnode-output-blocks` — 10 output format specs | SYNC-CRITICAL |
| 40 | index.html | 882 | `rootnode-domain-business-strategy` — T1/Chat | SYNC-CRITICAL |
| 41 | index.html | 883 | `rootnode-domain-software-engineering` — T1/Chat | SYNC-CRITICAL |
| 42 | index.html | 884 | `rootnode-domain-content-communications` — T1/Chat | SYNC-CRITICAL |
| 43 | index.html | 885 | `rootnode-domain-research-analysis` — T1/Chat | SYNC-CRITICAL |
| 44 | index.html | 886 | `rootnode-domain-agentic-context` — T1/Chat | SYNC-CRITICAL |
| 45 | index.html | 894 | "Browse the Skills on GitHub" CTA link to catalog | SYNC-CRITICAL |
| 46 | index.html | 909 | in-practice row: "cross-layer alignment across all nine layers" | SYNC-CRITICAL |
| 47 | index.html | 910 | `cc-design` DESIGN mode produces a CLAUDE.md draft with R1–R5 required sections | SYNC-CRITICAL |
| 48 | index.html | 911 | `handoff-trigger-check` — 7-condition gate enumerated | SYNC-CRITICAL |
| 49 | index.html | 912 | `repo-hygiene` — 14-category sweep + 7-layer leak check | SYNC-CRITICAL |
| 50 | index.html | 923 | "Anti-pattern detection checks for seven structural patterns" | SYNC-CRITICAL |
| 51 | index.html | 928 | Skill builder — 9-dimension quality gate | SYNC-CRITICAL |
| 52 | index.html | 929 | Block selection — 18 reasoning variants | SYNC-CRITICAL |
| 53 | index.html | 939 | metric: `data-count="92"` prompt blocks | SYNC-CRITICAL |
| 54 | index.html | 940 | metric: `data-count="27"` Claude Skills | SYNC-CRITICAL |
| 55 | index.html | 941 | metric: `data-count="5"` domain packs | SYNC-CRITICAL |
| 56 | index.html | 942 | metric: `data-count="4"` architectural scopes | SYNC-CRITICAL |
| 57 | index.html | 943 | metric: `data-count="10"` behavioral countermeasures | SYNC-CRITICAL |
| 58 | index.html | 959 | roadmap card: `rootnode-for-code plugin` (future Skill / bundle) | INCIDENTAL |
| 59 | index.html | 978 | footer/CTA: catalog URL | SYNC-CRITICAL |
| 60 | index.html | 992 | SEO block asserts "5-layer prompt architecture", "six dimensions", "**eight** behavioral tendencies" (contradicts L809) | SYNC-CRITICAL |
| 61 | index.html | 995 | SEO block asserts `rootnode-full-stack-audit` Project+Global+Cross-Layer | SYNC-CRITICAL |
| 62 | index.html | 997 | SEO block asserts critic-gate, mode-router, repo-hygiene names + 14+7 counts | SYNC-CRITICAL |
| 63 | index.html | 1002 | SEO skill block: `rootnode-project-audit` — six-dim rubric | SYNC-CRITICAL |
| 64 | index.html | 1003 | SEO skill block: `rootnode-global-audit` — 5 layers, 6-dim, 8 failure modes | SYNC-CRITICAL |
| 65 | index.html | 1004 | SEO skill block: full-stack-audit — nine layers | SYNC-CRITICAL |
| 66 | index.html | 1005 | SEO skill block: anti-pattern-detection — 7 patterns | SYNC-CRITICAL |
| 67 | index.html | 1006 | SEO skill block: prompt-validation — six-dim scorecard | SYNC-CRITICAL |
| 68 | index.html | 1007 | SEO skill block: prompt-compilation — four-stage | SYNC-CRITICAL |
| 69 | index.html | 1008 | SEO skill block: skill-builder | SYNC-CRITICAL |
| 70 | index.html | 1009 | SEO skill block: behavioral-tuning — "**eight** behavioral tendencies" (contradicts L809) | SYNC-CRITICAL |
| 71 | index.html | 1010 | SEO skill block: memory-optimization | SYNC-CRITICAL |
| 72 | index.html | 1011 | SEO skill block: context-budget — two-pool | SYNC-CRITICAL |
| 73 | index.html | 1012 | SEO skill block: block-selection — 8/18/10 counts | SYNC-CRITICAL |
| 74 | index.html | 1013 | SEO skill block: identity-blocks — Eight approaches | SYNC-CRITICAL |
| 75 | index.html | 1014 | SEO skill block: reasoning-blocks — Eighteen variants × six categories | SYNC-CRITICAL |
| 76 | index.html | 1015 | SEO skill block: output-blocks — Ten formats | SYNC-CRITICAL |
| 77 | index.html | 1016 | SEO skill block: domain-business-strategy | SYNC-CRITICAL |
| 78 | index.html | 1017 | SEO skill block: domain-software-engineering | SYNC-CRITICAL |
| 79 | index.html | 1018 | SEO skill block: domain-content-communications | SYNC-CRITICAL |
| 80 | index.html | 1019 | SEO skill block: domain-research-analysis | SYNC-CRITICAL |
| 81 | index.html | 1020 | SEO skill block: domain-agentic-context | SYNC-CRITICAL |
| 82 | index.html | 1021 | SEO skill block: cc-design — five modes enumerated | SYNC-CRITICAL |
| 83 | index.html | 1022 | SEO skill block: repo-hygiene — 14 + 7 counts | SYNC-CRITICAL |
| 84 | index.html | 1023 | SEO skill block: project-brief | SYNC-CRITICAL |
| 85 | index.html | 1024 | SEO skill block: session-handoff | SYNC-CRITICAL |
| 86 | index.html | 1025 | SEO skill block: handoff-trigger-check — 7 conditions enumerated | SYNC-CRITICAL |
| 87 | index.html | 1026 | SEO skill block: profile-builder — depends on mode-router + critic-gate | SYNC-CRITICAL |
| 88 | index.html | 1027 | SEO skill block: critic-gate | SYNC-CRITICAL |
| 89 | index.html | 1028 | SEO skill block: mode-router | SYNC-CRITICAL |
| 90 | index.html | 1045 | footer nav: catalog URL | SYNC-CRITICAL |
| 91 | index.html | 1066 | `LAYERS_DATA` releaseUrl: `.../rootnode-full-stack-audit/v3.0` | SYNC-CRITICAL |
| 92 | index.html | 1167 | conversation-context copy: "block libraries (4 Skills) and domain packs (5 Skills)" | SYNC-CRITICAL |
| 93 | index.html | 1176, 1184 | `LAYERS_DATA`: name `rootnode-project-brief`, releaseUrl `.../rootnode-project-brief/v3.0` | SYNC-CRITICAL |
| 94 | index.html | 1187, 1195 | `LAYERS_DATA`: name `rootnode-session-handoff`, releaseUrl `.../rootnode-session-handoff/v3.0` | SYNC-CRITICAL |
| 95 | index.html | 1200, 1205, 1208 | `LAYERS_DATA`: `rootnode-handoff-trigger-check` + 7-condition gate + releaseUrl | SYNC-CRITICAL |
| 96 | index.html | 1211, 1219 | `LAYERS_DATA`: `rootnode-profile-builder` + releaseUrl | SYNC-CRITICAL |
| 97 | index.html | 1241, 1274 | prose in `LAYERS_DATA`: critic-gate + mode-router + repo-hygiene 14+7 counts | SYNC-CRITICAL |
| 98 | index.html | 1248, 1256 | `LAYERS_DATA`: `rootnode-critic-gate` + releaseUrl | SYNC-CRITICAL |
| 99 | index.html | 1259, 1267 | `LAYERS_DATA`: `rootnode-mode-router` + releaseUrl | SYNC-CRITICAL |
| 100 | index.html | 1270, 1278 | `LAYERS_DATA`: `rootnode-repo-hygiene` + releaseUrl | SYNC-CRITICAL |
| 101 | index.html | 1283, 1287, 1291 | `LAYERS_DATA`: `rootnode-skill-builder ⇄` + Six workflows + releaseUrl `.../skill-builder/v3.0` (**drops `rootnode-` prefix**) | SYNC-CRITICAL |
| 102 | index.html | 1288 | prose: "three pre-build gates, the 9-dimension quality gate" | SYNC-CRITICAL |
| 103 | index.html | 1294, 1298, 1302 | `LAYERS_DATA`: `rootnode-cc-design ⇄` + Five modes + releaseUrl `.../cc-design/v3.0` (**drops `rootnode-` prefix**) | SYNC-CRITICAL |
| 104 | index.html | 1307, 1313, 1314 | `LAYERS_DATA`: `blocks (4 Skills)` + connects to 4 block Skill IDs + releaseUrl `#block-libraries` | SYNC-CRITICAL |
| 105 | index.html | 1317, 1323, 1324 | `LAYERS_DATA`: `domain-packs (5 Skills)` + connects to 5 domain Skill IDs + releaseUrl `#domain-packs` | SYNC-CRITICAL |
| 106 | index.html | 1329 | internal comment: "SKILLS DATA (**19 Skills**, 5 groups)" — silently disagrees with public "27 Skills" | SYNC-CRITICAL |
| 107 | index.html | 1334 | `SKILLS_DATA`: project-audit + description + releaseUrl | SYNC-CRITICAL |
| 108 | index.html | 1335 | `SKILLS_DATA`: global-audit + 5-layer + 6-dim + 8 failure modes + releaseUrl | SYNC-CRITICAL |
| 109 | index.html | 1336 | `SKILLS_DATA`: full-stack-audit + nine layers + releaseUrl | SYNC-CRITICAL |
| 110 | index.html | 1337 | `SKILLS_DATA`: anti-pattern-detection + 7 patterns + releaseUrl | SYNC-CRITICAL |
| 111 | index.html | 1338 | `SKILLS_DATA`: prompt-validation + 6-dim + releaseUrl | SYNC-CRITICAL |
| 112 | index.html | 1344 | `SKILLS_DATA`: prompt-compilation + four-stage + releaseUrl | SYNC-CRITICAL |
| 113 | index.html | 1345 | `SKILLS_DATA`: skill-builder + releaseUrl `.../skill-builder/v3.0` (**drops `rootnode-` prefix**) | SYNC-CRITICAL |
| 114 | index.html | 1351 | `SKILLS_DATA`: behavioral-tuning + "**eight** Claude behavioral tendencies" + releaseUrl (contradicts L809) | SYNC-CRITICAL |
| 115 | index.html | 1352 | `SKILLS_DATA`: memory-optimization + Stability/Universality tests + releaseUrl | SYNC-CRITICAL |
| 116 | index.html | 1353 | `SKILLS_DATA`: context-budget + two-pool ~66,500 token RAG threshold + releaseUrl | SYNC-CRITICAL |
| 117 | index.html | 1359 | `SKILLS_DATA`: block-selection + 8/18/10 counts + releaseUrl | SYNC-CRITICAL |
| 118 | index.html | 1360 | `SKILLS_DATA`: identity-blocks + Eight approaches + releaseUrl | SYNC-CRITICAL |
| 119 | index.html | 1361 | `SKILLS_DATA`: reasoning-blocks + Eighteen variants × six categories + releaseUrl | SYNC-CRITICAL |
| 120 | index.html | 1362 | `SKILLS_DATA`: output-blocks + Ten formats + releaseUrl | SYNC-CRITICAL |
| 121 | index.html | 1368 | `SKILLS_DATA`: domain-business-strategy + 11 approaches (3+4+4) + releaseUrl | SYNC-CRITICAL |
| 122 | index.html | 1369 | `SKILLS_DATA`: domain-software-engineering + 11 approaches + releaseUrl | SYNC-CRITICAL |
| 123 | index.html | 1370 | `SKILLS_DATA`: domain-content-communications + 11 approaches + releaseUrl | SYNC-CRITICAL |
| 124 | index.html | 1371 | `SKILLS_DATA`: domain-research-analysis + 11 approaches + releaseUrl | SYNC-CRITICAL |
| 125 | index.html | 1372 | `SKILLS_DATA`: domain-agentic-context + **12** approaches + releaseUrl | SYNC-CRITICAL |
| 126 | index.html | 1514 | JS fallback URL: `https://github.com/drayline/rootnode-skills` | SYNC-CRITICAL |
| 127 | llms.txt | 3 | tagline: "The architecture system for Claude" (brand-locked, not catalog-count) | INCIDENTAL |
| 128 | llms.txt | 5 | opening prose: 27 Skills | SYNC-CRITICAL |
| 129 | llms.txt | 9 | feature bullet: 27 Claude Skills | SYNC-CRITICAL |
| 130 | llms.txt | 10 | feature bullet: 4 architectural scopes with enumerated layers | SYNC-CRITICAL |
| 131 | llms.txt | 11 | feature bullet: 2 surfaces | SYNC-CRITICAL |
| 132 | llms.txt | 12 | feature bullet: 10 behavioral countermeasures | SYNC-CRITICAL |
| 133 | llms.txt | 13 | feature bullet: 5 domain packs | SYNC-CRITICAL |
| 134 | llms.txt | 17 | catalog URL | SYNC-CRITICAL |
| 135 | llms.txt | 22-49 | full Skill list by category (22 named Skills across Build/Diagnose/Optimize/Cross-Layer/Bridge/Cross-Boundary/Runtime/Block Libraries/Domain Packs) | SYNC-CRITICAL |
| 136 | llms.txt | 34 | positioning: full-stack-audit is the sole cross-scope Skill | SYNC-CRITICAL |
| 137 | llms.txt | 57-59 | roadmap: daily-triad + weekly-audit, `rootnode-for-code` plugin, Calibration Engine | INCIDENTAL |
| 138 | og-image.svg | 41 | OG image text: "27 Skills · 4 scopes · open source" | SYNC-CRITICAL |
| 139 | README.md | 3 | catalog URL | SYNC-CRITICAL |

**Verification:** counted from the itemization above: 6 rows classified INCIDENTAL (rows 6, 7, 15, 58, 127, 137). Remaining 133 rows classified SYNC-CRITICAL. `139 − 6 = 133`.

### Open questions (classification judgment calls)

- **Rows 6, 7, 15 (CSS/HTML comments containing `v3.0`)** — classified INCIDENTAL because these are internal design-iteration labels. A reasonable reader could see them as reinforcing the v3.0 catalog-version claim. If the catalog moves off v3.0, these comments become stale but do not lie to end-users. Reclassify SYNC-CRITICAL if you treat authored comments as public documentation surface.
- **Row 58 (`rootnode-for-code plugin` roadmap card)** — classified INCIDENTAL because it appears under Roadmap. The name uses the catalog naming convention and could be mistaken for a shipped Skill. If the catalog ships a Skill by this name (or explicitly does not), reclassify SYNC-CRITICAL at that point.
- **Row 137 (llms.txt roadmap block)** — INCIDENTAL as written; describes future work, not current state.

---

## 4. Overflow — two competing hypotheses (Task 1)

Both hypotheses are recorded as **`INFERENCE — pending runtime measurement`**. Neither is a finding. The Phase 5 continuation explicitly superseded the earlier ranked list because in-flow content overflowing a clipped ancestor gets clipped, not scrolled — so if `body { overflow-x: hidden }` at `index.html:182` is propagating to the viewport, only content that escapes body's containing block can still produce horizontal scroll. A `position: fixed` element is exactly that shape. This is a mechanism argument, not a measurement.

### H1 — Fixed-position panel escapes body clipping — `INFERENCE — pending runtime measurement`

**Mechanism.** `.slide-panel` at `index.html:397` is `position: fixed; right: 0; width: 480px; transform: translateX(100%)`, overridden to `width: 100%` on mobile at `index.html:485`. Fixed positioning resolves against the initial containing block. `overflow-x: hidden` on `body` at `index.html:182` does not clip a fixed-position descendant because it does not establish a containing block for it. `html` carries no `overflow-x` declaration anywhere in the file.

**Supporting evidence.**
- `index.html:397` — `.slide-panel { position: fixed; top: 0; right: 0; width: 480px; height: 100vh; transform: translateX(100%); ... }`
- `index.html:485` — mobile override: `.slide-panel { width: 100%; }`
- `index.html:182` — `body { ... overflow-x: hidden; }` (present)
- `index.html` full-file grep — no `html { overflow-x: ...}` declaration

**Predicted fix (shape only; design is out of scope for this session).** Constrain the panel so it does not paint past the viewport when closed, and/or set `html { overflow-x: hidden }`, and/or set `html, body { overflow-x: clip }` (modern equivalent that does not create a scroll container).

**Discriminating observation.** The console probe returns `.slide-panel` (or a descendant, e.g., `.panel-overlay` or a slide-panel inner element) as an out-of-bounds element. The in-flow candidates from H2 do not appear.

### H2 — In-flow content exceeds viewport and body clipping is not in effect — `INFERENCE — pending runtime measurement`

**Mechanism.** The architecture-diagram row minimum-width arithmetic exceeds the mobile viewport inner width even before considering other in-flow elements. This hypothesis requires that `body`'s `overflow-x: hidden` is *not* propagating to the viewport as clipping — see Caveat B below for the specific browser-level mechanism by which that can happen.

**Supporting evidence.**
- `index.html:269` — `.pill { white-space: nowrap; ... }` — pill labels cannot break internally.
- `index.html:491` — mobile: `.row__name { width: 130px; flex-shrink: 0; }` — fixed name column occupies 130px inside a row that is `display: flex` and spans `width: 100%`.
- `index.html:315` — `.row__pills { display: flex; flex-wrap: wrap; flex: 1; min-width: 0; ... gap: 0.35rem; }` — pills wrap between each other but a single long pill (e.g. `anti-pattern-detection`, `domain-content-communications`) cannot shrink.
- Arithmetic on 320px viewport: `.container { padding: 0 var(--space-sm) }` = 16px each side ⇒ 288px inner width. Row minimum = 130px name + ~26px gap/padding + ~144px widest pill ≈ **300px** > **288px** = overflow.
- Full-file grep — **no `overflow-wrap`, `word-break`, or `word-wrap` declaration exists anywhere in the stylesheet.** Long unbreakable tokens (e.g. `rootnode-domain-content-communications`, 37 chars, in `<code>` cells at `index.html:882-886` and `:1016-1020`) will not break mid-token in browsers by default.
- `index.html:337` — `.dual-band__modes { display: flex; flex-shrink: 0; }` with six nowrap pills inside `.dual-band__row` also contributes.

**Predicted fix (shape only).** `overflow-wrap: break-word` (or `word-break: break-word`) on `.pill` and on `<code>` elements inside tables; relax the fixed `.row__name` width at mobile breakpoints (allow it to shrink, or reduce below the fixed pill minimums); consider `min-width: 0` on `.dual-band__modes` or letting it wrap.

**Discriminating observation.** The console probe returns `.pill`, `.row__name`, `code`, or `.dual-band__modes` elements as out-of-bounds. `.slide-panel` does not appear.

---

## 4a. RESOLVED — measurement outcome (fix session, branch `fix/mobile-horizontal-overflow`)

**Verdict.** **H2 confirmed** as the primary cause on Chromium; **Caveat B confirmed mechanically**; **H1 was not the Chromium cause** and is downgraded to an iOS-Safari-only open item (see below). Baseline measurement at HEAD `cc79a555a21bddddc86f572393b04b3fe37383ef`, from [`../tests/viewport-overflow.spec.js`](../tests/viewport-overflow.spec.js) run at 320px viewport (headless Chromium via Playwright, file:// load of `index.html`):

- `scrollWidth = 514`, `clientWidth = 320`, diff = 194.
- `html: overflow-x = visible, overflow-y = visible` (no root clip).
- `body: overflow-x = hidden, overflow-y = auto` — this **is Caveat B**, mechanically confirmed. Body's used `overflow-y` computed to `auto` (not `visible`) because `overflow-x` was set and `overflow-y` was left default; body became its own scroll container, and its `overflow-x: hidden` at [`index.html:182`](../index.html#L182) never propagated to the viewport clip. The declaration was doing something other than what it appeared to do.
- Top offenders by right edge (bounding rect crosses viewport):
  - `aside#slidePanel.slide-panel` at `right=608 (+288)` — fixed-position, **does not contribute to scrollWidth** per spec; Chromium follows spec here. Present as a bounding-rect fact only.
  - `table.skills-table` at `left=41, right=514, w=473` — **the primary cause of `scrollWidth = 514`**. Establishes the same `scrollWidth = 514` at 320/375/414 viewports because its min-content is fixed by content atoms, not viewport width.
  - `span.dual-band__modes` at `w=391` — secondary in-flow contributor.
  - `div.hero__glow` at `left=-240, w=800` — decorative `position: absolute` inside a clipped ancestor; does not contribute to `scrollWidth`.

**Root cause chain, in-flow (H2).** Traced from `.skills-table` inward:

1. **Col 1 (`.skills-table td:first-child`)** — long identifier `<code>` strings (e.g. `rootnode-domain-content-communications` at [`index.html:884`](../index.html#L884)) had no wrap rule. Mobile CSS sets `white-space: normal` on the td at [`index.html:503`](../index.html#L503), but the `<code>` at [`index.html:361`](../index.html#L361) had no `overflow-wrap` and did not break at min-content sizing.
2. **Col 4 (last-child, "What it does")** — one specific content string, `Parse/Select/Construct/Validate` at [`index.html:783`](../index.html#L783), is 31 characters with no CSS-recognized break opportunities (slashes are not default break points). It set col 4's min-content to ~229 px, holding the table at `w=429` even after col 1 was fixed.
3. **`.dual-band__modes` at [`index.html:337`](../index.html#L337)** — declared `flex-shrink: 0`, preventing it from shrinking below its content width of 391 px inside a mobile viewport.
4. **`.row` at [`index.html:303`](../index.html#L303) and `.cross-band` at [`index.html:297`](../index.html#L297)** — flex containers with no `flex-wrap: wrap` at mobile. Combined with `.row__name { width: 130px; flex-shrink: 0 }` at [`index.html:491`](../index.html#L491), the fixed-width name plus `.row__note` and `.row__pills` summed above viewport width and forced the row to overflow internally. `.row__pills` could not always shrink because individual `.pill` elements are `white-space: nowrap` and one pill's natural width could exceed the row-pills container.

**Applied fix — CSS-only, no markup or content edits.** Each edit reports before/after:

| # | Line | Change | Rationale |
|---|---|---|---|
| 1 | 182 | `body { ...; overflow-x: hidden; }` → `body { ...; }` (removed the overflow-x declaration) | Caveat B cleanup. The declaration was masking nothing meaningful (body became its own scroll container) and was misleading. With the real overflow fixed, removing it is safe and prevents future overflow from being silently absorbed. |
| 2 | 337 | `.dual-band__modes { display: flex; gap: 0.28rem; flex-wrap: wrap; flex-shrink: 0; }` → `.dual-band__modes { display: flex; gap: 0.28rem; flex-wrap: wrap; flex-shrink: 1; min-width: 0; }` | Allow the modes row to shrink below its natural content width on mobile. `flex-wrap: wrap` already present handles the wrapping. |
| 3 | 492 (in mobile media block) | `.row { gap: 0.55rem; padding: 0.4rem 0.65rem 0.4rem 0.95rem; }` → adds `flex-wrap: wrap;` | Row can now wrap when children (name + pills + note) exceed viewport width. |
| 4 | 495 (new line) | Added `.row__note { flex-basis: 100%; }` at mobile | Forces the trailing note ("Supporting Skills activate through natural language" etc.) to its own line inside a wrapped row rather than pushing sibling elements off-viewport. |
| 5 | 496 (new line) | Added `.cross-band { flex-wrap: wrap; }` at mobile | Same wrap behavior for cross-band which had the same layout shape. |
| 6 | 498 (existing `.cross-band__note` mobile rule) | Added `margin-left: 0;` | The base `margin-left: auto` (`index.html:300`) was pushing the note against the right edge in a wrapped flex row, which forced the row wider than viewport before the wrap could take effect. |
| 7 | 499 (new line) | Added `.pill { overflow-wrap: anywhere; white-space: normal; max-width: 100%; }` at mobile | Long individual pill labels (up to ~161 px) could exceed their `.row__pills` container on mobile. This lets pill text break inside the pill when needed and clamps the pill's max width to its container. |
| 8 | 503 (existing `.skills-subsection` mobile rule) | Added `overflow-x: auto;` | Scroll-wrapper approach explicitly permitted by the fix-session brief. `.skills-table` may still be wider than the subsection on very narrow viewports (its `Parse/Select/Construct/Validate` cell has no CSS-recognized break opportunity); when it is, the table scrolls horizontally within the subsection rather than pushing the whole page. |

Edits 1–2 were applied to the base stylesheet; edits 3–8 all landed inside the existing `@media (max-width: 640px)` block starting at [`index.html:471`](../index.html#L471), keeping the desktop and tablet layouts untouched.

**Interim iterations discarded.** Two earlier attempted rules were reverted after visual verification showed regressions and the scroll-wrapper made them unnecessary:

- `overflow-wrap: anywhere` on `.skills-table td` (added, then reverted) — cleared the overflow numerically but broke prose text into single-character-per-line stacks at 320 px because it affects min-content sizing.
- `overflow-wrap: anywhere` on `.skills-table td code` (added, then reverted) — same aggressive-wrap effect on the identifier column; the scroll-wrapper on `.skills-subsection` handles the same class of overflow without imposing that break behavior, and the natural hyphen breaks in `rootnode-*` identifiers now render as expected.

**Verified state.**

- Playwright test at [`../tests/viewport-overflow.spec.js`](../tests/viewport-overflow.spec.js) passes at 320 px, 375 px, and 414 px viewport widths.
- Final measurement at each width: `scrollWidth = clientWidth`; no in-flow element crosses the viewport.
- `body` computed styles now: `overflow-x: visible; overflow-y: visible` (Caveat B condition dissolved because the misleading declaration was removed).
- `html` computed styles unchanged: `overflow-x: visible; overflow-y: visible`.
- Visual verification via full-page and per-section screenshots at all three widths: hero, prose, architecture diagram, in-practice, skills tables, roadmap, and footer all render without collapse or overlap. Skills tables scroll horizontally within their `.skills-subsection` on the narrowest viewports where their min-content still exceeds the container.

**H1 as remaining open item, not fixed in this pass.** The measurement showed `.slide-panel` and its descendants (`.slide-panel__inner`, `.slide-panel__close`) with bounding rects extending well past the viewport (`right = 608` at 320 px, up to `right = 787` at 414 px) even in the closed/hidden state. On Chromium these do not contribute to `scrollWidth`, consistent with the CSS spec's treatment of fixed-position elements. Caveat A remains: on iOS Safari, fixed-position elements can contribute to ICB scrollable overflow in some layouts, and the current transform (`translateX(100%)` on a `width: 100%` mobile panel) is exactly the shape most likely to trigger that. **This session did not exercise iOS Safari and cannot rule out an H1 regression there.** A follow-up session with real-device iOS Safari access (or Safari's responsive design mode with a mobile UA) should re-run the same measurement; if the panel appears as a `scrollWidth` contributor, the constraint is to keep the panel off-screen without letting its layout box extend past viewport — candidates include shifting the panel's origin (`right: -100%; transform: none`) instead of transforming across viewport width, or applying `overflow: clip` on an ancestor that does contain fixed descendants.

---

## 5. Caveats on the hypotheses (Task 2)

Both caveats limit H1 and both belong adjacent to the hypotheses. Neither dismisses H1; each defines a condition under which H1's mechanism argument does not fire and H2's arithmetic reasserts itself directly.

### Caveat A — H1 depends on a browser deviation

Per the CSS specification, fixed-position elements do not contribute to the scrollable overflow region at all. Under strict spec compliance, an off-screen fixed `.slide-panel` cannot cause horizontal scroll on the root scrolling element. **H1 therefore requires the known iOS Safari deviation specifically**, where fixed elements *do* contribute to the ICB scrollable region in certain layouts.

Implication for the probe: if the operator runs the probe on **Android Chrome** and the probe returns nothing, that does not falsify H1 — it means the probe was run on the wrong browser. H1's discriminating observation must be sought on iOS Safari (or via Safari's remote inspector against a real iOS device, or via desktop Safari's responsive design mode with a mobile user agent). Android Chrome and desktop Chrome are unlikely to reproduce H1 even if H1 is the true root cause on iOS.

### Caveat B — `body` clipping may not be in effect at all

Per CSS 2.1 §11.1.1 and the CSS Overflow Module: when `overflow-x: hidden` is applied to `body` and `overflow-y` is `visible` (the default), the used value of `overflow-y` computes to `auto`. This can cause `body` to become **its own scroll container** rather than propagating clipping to the viewport (the initial containing block / html).

If that is what is happening in this stylesheet — and it may be, because `index.html:182` sets only `overflow-x: hidden` on `body` with no explicit `overflow-y` — then body's clipping never reaches the viewport, and H2's arithmetic overflow of in-flow content directly produces horizontal scroll on `html`. In that case H1's mechanism argument dissolves (H1 assumed body's clipping was in effect for in-flow content but not for fixed content) and H2 is the true cause.

The discriminating console probe below resolves this ambiguity: whichever set of elements it returns as out-of-bounds identifies the true cause.

---

## 6. Discriminating test procedure (Task 3) — SUPERSEDED

**This section is superseded by the committed regression test at [`../tests/viewport-overflow.spec.js`](../tests/viewport-overflow.spec.js).** The manual console probe below is preserved as the record of the original diagnostic; the automated Playwright test runs the same measurement (bounding-rect scan + computed `body`/`html` overflow properties) at 320/375/414 viewports on headless Chromium via a scoped install in [`../tests/`](../tests/) that does not affect the Cloudflare Pages static-serve config at the repo root. The Chromium test does **not** cover Caveat A (iOS Safari fixed-position contribution to ICB scrollable overflow); the manual iOS procedure below remains the only way to exercise that.

**Run this against the deployed site at [https://rootnode.design](https://rootnode.design) on an actual mobile browser** (or a desktop browser's device emulation set to 320px viewport width, though a real mobile browser is preferred because of Caveat A). If iOS Safari is available, run it there — that is the specific browser most likely to expose H1.

Steps:
1. Open the deployed site in the browser.
2. If using desktop DevTools device emulation: set the viewport to 320px × 568px (iPhone SE) and load the page.
3. Open the browser console.
4. Paste and run:

```js
const vw = document.documentElement.clientWidth;
[...document.querySelectorAll('*')]
  .map(el => ({ el, r: el.getBoundingClientRect() }))
  .filter(({ r }) => r.right > vw + 1 || r.left < -1)
  .forEach(({ el, r }) => console.log(
    Math.round(r.left), Math.round(r.right), vw,
    el.tagName + '.' + [...el.classList].join('.'), el
  ));
console.log('scrollWidth', document.documentElement.scrollWidth, 'clientWidth', vw);
```

5. Read the output:
   - If `scrollWidth === clientWidth`, the page is not horizontally scrolling on this browser+viewport. Try iOS Safari specifically; the symptom may only reproduce there.
   - If out-of-bounds elements are reported, note which selector class family they belong to:
     - `.slide-panel`, `.panel-overlay`, or a slide-panel descendant → **H1 is the cause.**
     - `.pill`, `.row__name`, `<code>`, `.dual-band__modes`, or a similar in-flow element → **H2 is the cause.**
     - A mix → both contribute; address both in the fix.

**The fix session should not begin until this probe has run**, because a fix applied to both hypotheses would resolve the symptom without identifying the cause, and the next content change that reintroduces a similar pattern would reintroduce the symptom without a diagnostic trail.

---

## 7. Sundry findings

Recorded here rather than left in-flight. Not root-cause for either question above.

### 7.1 `.gitignore` has UTF-16 corruption at end of file

`.gitignore` line 23 (as displayed by `Read`) contains what appears to be a UTF-16-encoded filename appended to what is otherwise a UTF-8 file. Raw bytes from `Path('.gitignore').read_bytes()[-100:]`:

```
b'*.pyc\r\n.venv/\r\na\x00r\x00c\x00h\x00i\x00t\x00e\x00c\x00t\x00u\x00r\x00e\x00-\x00s\x00e\x00c\x00t\x00i\x00o\x00n\x00-\x00p\x00r\x00o\x00t\x00o\x00t\x00y\x00p\x00e\x00-\x00v\x001\x004\x00.\x00h\x00t\x00m\x00l\x00\r\n\x00\r\n\x00\r\n'
```

The trailing bytes are `architecture-section-prototype-v14.html` encoded as UTF-16LE (each ASCII char followed by `\x00`), with UTF-16 CRLF terminators. Most likely cause: PowerShell `>>` redirect using default UTF-16 encoding was used to append a filename to `.gitignore` at some point, then subsequent commits partially cleaned up but left the encoded bytes in place. `git log --oneline` shows commits `6cb3f25 chore: gitignore v14 prototype (rebuild scaffolding)` and `5f04f30 chore: remove unused v14 gitignore entry + ensure UTF-8 encoding` — the second was intended to fix this but did not fully clean the trailing bytes.

**Impact:** currently `.gitignore` still functions for the UTF-8 patterns above the corruption. The corrupted line does not match any real filename, so `git` behavior is unaffected. Cosmetic bug in the file; not blocking anything.

### 7.2 CLAUDE.md references `/assets/` directory that does not exist

`CLAUDE.md` at line under "Authority matrix" and again in the repository-structure block lists `/assets/` as a Tier 1 asset directory. Verified: no `assets/` directory exists at repo root. Favicons and OG images sit at repo root, not under `assets/`. The reference in `CLAUDE.md` is aspirational (planned structure) or stale — not a defect per se, but a discrepancy between CLAUDE.md's stated structure and actual state.

### 7.3 CSP header allows `img.shields.io` — confirms GitHub-stars badge dependency

`_headers` line 7 CSP `img-src` includes `https://img.shields.io`. This confirms the site depends on `img.shields.io` for the hero GitHub-stars badge (`index.html:542`). Any future work that removes the shields.io badge should also tighten the CSP.

### 7.4 CSP also allows `cloudflareinsights.com` — no matching script tag in `index.html`

`_headers` line 7 CSP allows `https://static.cloudflareinsights.com` for scripts and `https://cloudflareinsights.com` for connect. Verified: no `<script>` tag in `index.html` references either. Cloudflare Pages likely injects the Cloudflare Web Analytics beacon server-side at edge; if that is intentional, no action needed. If not, the CSP is broader than the site's actual behavior warrants.

---

## 4b. FOLLOW-UP — mobile skills-table readability (fix session `feat/mobile-table-cards`, 2026-07-29)

_HEAD at session start: `8b8960287ae282cbd9b2476a73c8c99531d9ddee`._

The §4a fix eliminated **page-level** horizontal overflow. The follow-up problem was that the deployed alternative — per-table `overflow-x: auto` on `.skills-subsection` — was still forcing users to scroll individual tables sideways on phones to read compressed columns, and the four-column skills-tables were unreadable at mobile widths regardless of scroll. Operator judgment: this data is record-shaped (one Skill at a time), not matrix-shaped (nobody scans down the TIER column), so the columnar structure preserved by the per-table scroller was not carrying weight against the interaction cost.

**Phase 1 baseline (branch `feat/mobile-table-cards` at session start, from an ad-hoc probe removed post-verification):**

| Viewport | Total element-level scrollers | `.skills-subsection` (overflow-x=auto, the deployed scroller) | `.row__dest` (ellipsis truncation) | `.hero__bg` (decorative clip) |
|---|---|---|---|---|
| 320 | 14 | 9 | 4 | 1 |
| 375 | 14 | 9 | 4 | 1 |
| 414 | 12 | 7 | 4 | 1 |

`.compose-table` did **not** appear as a scroller at any width — the 2-column In-practice tables fit at mobile without treatment. No card conversion applied there.

Widest `.skills-subsection` internal scrollWidth = 521 px; at the existing 640 px mobile breakpoint (viewport inner ~560 px after `.container` + `.skills-subsection` padding) a 521 px table just fits. **Chosen breakpoint: 640 px** — reused the existing mobile media block at [`../index.html:471`](../index.html#L471); above 640 nothing changes.

**Truncation reachability audit (Phase 3):**

| Selector | file:line | Truncation kind | Reachable? | Disposition |
|---|---|---|---|---|
| `.row__dest` | [`index.html:321`](../index.html#L321) | `text-overflow: ellipsis` inside `<button class="row" data-detail="...">` | Yes — the enclosing button fires `openPanel()` at [`index.html:1388`](../index.html#L1388), which renders the full detail from `LAYERS_DATA` / `SKILLS_DATA`. Verified by tracing the click handler | Leave alone. Truncation is by design; full detail reachable in one tap. |
| `.pill` (`white-space: nowrap` at :269) | [`index.html:269`](../index.html#L269) | Not a truncation — nowrap without `overflow: hidden`; mobile override at [`index.html:499`](../index.html#L499) removes nowrap so pill text can break | n/a | No change. Already handled by §4a fix. |
| `.skills-table td:first-child` (`white-space: nowrap` at :359) | [`index.html:359`](../index.html#L359) | Not a truncation on mobile — mobile override at [`index.html:506`](../index.html#L506) sets `white-space: normal` on the same cell | n/a | Superseded by the card treatment below (that cell is now a card heading with `overflow-wrap: break-word`). |
| `.skills-table td:nth-child(2),(3)` (`white-space: nowrap`) | [`index.html:360`](../index.html#L360) | Not a truncation — short strings (`T1`, `Chat`, `Both ⇄`) that fit without wrapping. No `overflow: hidden` paired. | n/a | Preserved in the card badges (nowrap keeps `Both ⇄` intact on the badge). |

Only one true ellipsis truncation in the entire stylesheet, and it is reachable.

**Fix — CSS-only, no markup or content edits, no desktop-style changes.** All rules landed inside the existing `@media (max-width: 640px)` block:

All changes below are inside the existing `@media (max-width: 640px)` block (opens at [`../index.html:471`](../index.html#L471), closes at line 519 post-fix). Line numbers refer to the **post-fix** state.

**Deletions** (all under `.skills-table` in the mobile block; each was superseded by the card rules below):

- `.skills-table th, .skills-table td { padding: var(--space-xs) var(--space-sm); }` — padding lives on the card `tr` now.
- `.skills-table th { font-size: 10px; }` — thead is sr-only-clipped, no visible font to size.
- `.skills-table td:first-child { font-size: 12px; white-space: normal; }` — superseded by the card-heading rule.
- `.skills-table td:nth-child(2), :nth-child(3) { font-size: 11px; width: 50px; }` — superseded by the inline-badge rule; fixed 50 px column width is meaningless once cells are block.
- `.skills-table td:last-child { font-size: 13px; }` — superseded by the description-paragraph rule.
- `.skills-subsection` had `overflow-x: auto` removed from the same mobile block (kept padding + border-radius) — this neutralizes the deployed table-scroller alternative below the breakpoint. Cards do not overflow, so scroll is unnecessary; leaving it in place would mask any failure of the treatment.

**Additions** (in the same mobile block, post-fix line numbers):

| # | Line | Rule | Rationale |
|---|---|---|---|
| A1 | 502 | `.dual-band__head { flex-wrap: wrap; row-gap: 0.2rem; }` | The `DUAL-` / `SURFACE` mid-token break happened because the label did not fit alongside the italic sub inside a non-wrapping flex head at 320 px, so it wrapped at its own hyphen. With head-wrap on, label stays intact on line 1 and the sub wraps to line 2. |
| A2 | 503 | `.dual-band__label { white-space: nowrap; }` | Belt-and-suspenders with A1 — even if the wrap doesn't kick in, the label itself will not break mid-token. |
| A3 | 505 | `.skills-subsection` — kept padding + border-radius, dropped `overflow-x: auto` (deletion listed above; final rule shape is `.skills-subsection { padding: var(--space-sm) var(--space-md); border-radius: 8px; }`) | See deletion note. |
| A4 | 511 | `.skills-table, .skills-table thead, .skills-table tbody, .skills-table tr, .skills-table th, .skills-table td { display: block; }` | Standard responsive-table technique — collapses table semantics for layout while keeping the HTML structure intact for accessibility. |
| A5 | 512 | `.skills-table thead { position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; overflow: hidden; clip: rect(0,0,0,0); white-space: nowrap; border: 0; }` | Hides thead visually while keeping column semantics in the accessibility tree. Explicitly not `display: none`. |
| A6 | 513 | `.skills-table tr.skills-table__row { background: rgba(255,255,255,0.02); border: 1px solid rgba(255,255,255,0.06); border-radius: 8px; padding: var(--space-sm) var(--space-md); margin-bottom: var(--space-sm); }` | Each row becomes a visible card. Reuses the same subtle background pattern as `.skills-subsection` itself. |
| A7 | 514 | `.skills-table tr.skills-table__row:last-child { margin-bottom: 0; }` | Removes trailing space after the last card in each subsection. |
| A8 | 515 | `.skills-table td { padding: 0; border-bottom: none; }` | Reset cell chrome now that padding + border live on the card `tr`. |
| A9 | 516 | `.skills-table td:first-child { font-family: var(--font-mono); font-size: 13px; color: var(--gold-500); font-weight: 500; white-space: normal; overflow-wrap: break-word; margin-bottom: var(--space-xs); width: auto; }` | Card heading. `break-word` lets long identifiers like `rootnode-domain-content-communications` break at hyphens without forcing the card wider. |
| A10 | 517 | `.skills-table td:nth-child(2), .skills-table td:nth-child(3) { display: inline-block; width: auto; font-family: var(--font-mono); font-size: 11px; color: var(--gray-400); background: var(--dark-700); border: 1px solid var(--dark-600); border-radius: 4px; padding: 0.15rem 0.45rem; margin-right: 0.4rem; white-space: nowrap; }` | Tier + Surface become inline badges on one line. `nowrap` keeps `Both ⇄` intact. No `::before` label — values are self-describing. |
| A11 | 518 | `.skills-table td:last-child { display: block; margin-top: var(--space-sm); font-size: var(--text-small); color: var(--gray-300); line-height: 1.6; overflow-wrap: break-word; }` | Description as full-width paragraph. `break-word` catches the one unbreakable atom in the content (`Parse/Select/Construct/Validate` at [`../index.html:783`](../index.html#L783)) that would otherwise push the description cell wider than the card. |

Two `.compose-table` instances in the In-practice section were **not** touched — they are 2-column and fit at mobile without card treatment. Confirmed by their absence from the Phase 1 baseline scroller list.

**Test — element-level assertion added:**

[`../tests/viewport-overflow.spec.js`](../tests/viewport-overflow.spec.js) now has two assertions per viewport:

- **(A)** Existing page-level: `documentElement.scrollWidth <= clientWidth`. Applies at every viewport, including desktop.
- **(B)** New element-level (mobile only, below 640 px): no element may have `scrollWidth > clientWidth + 1`, excluding an explicit allowlist of three known-decorative or a11y-only clip patterns:
    - `.hero__bg` and descendants — decorative clip container for the `.hero__glow` radial-gradient (glow is 800 px by design; hero__bg clips it visually; no user content).
    - `.row__dest` — the ellipsis truncation confirmed reachable via tap in the Phase 3 audit.
    - `thead` and descendants — the sr-only clip pattern used in the mobile card treatment. Standard accessibility artifact; `scrollWidth > clientWidth` here is technical, not a UX bug.

Extending the allowlist requires stating the reason inline; the allowlist is not a general-purpose exception mechanism.

The test viewport list gained a `1200 × 800` desktop entry that runs assertion (A) only (assertion (B) is skipped above the breakpoint by design — desktop tables may legitimately scroll if introduced later). This is the regression check for the promise that nothing changes above the breakpoint.

**Verified state.** All four viewports (320, 375, 414, 1200) pass. Screenshots at each width reviewed: at mobile widths every skills-table row renders as a card with skill-name heading, T*/Surface inline badges, and a full-width description paragraph — no horizontal scroll inside any element. At desktop, the skills-tables render as tables with the original SKILL / TIER / SURFACE / WHAT IT DOES columns, unchanged from the pre-fix baseline. `⇄ DUAL-SURFACE` label renders on a single line at mobile with the italic sub wrapping below.

**Rejected alternative recorded on operator judgment.** Per-table `overflow-x: auto` on `.skills-subsection` — the fix landed in §4a — was the standard alternative for record-vs-matrix mobile tables and is the right pattern for a genuine comparison matrix where reading across columns is the point. Operator assessment after living with the deployed version: this data is not matrix-shaped for the reader, and horizontal-scrolling as an interaction cost exceeds what preserved column structure was buying. Recorded here so the decision has its rationale attached and a future session that considers reverting has the context.

---

## 4c. FOLLOW-UP — layer-map component polish (session `feat/layer-map-polish`, 2026-07-29)

_HEAD at session start: `c38e69ba889ce25cabc821399763a49670d16afc`._

Four refinement defects remained in the architecture diagram (`.arch-diagram-v3`, [`../index.html:257`](../index.html#L257)) after the §4a/§4b work: labels breaking mid-token at mobile, pills breaking internally, ellipsis truncation in bridge/trigger rows, and misaligned mode-pill rows in the DUAL-SURFACE card at wide widths.

**Phase 1 baseline** (from an ad-hoc probe removed post-verification; line-count measured via `Range.getClientRects().length` for precision, since padded pill heights false-positive against simple height thresholds):

| Viewport | Internally-wrapped pills in layer-map | Multi-line labels | Dual-band modes-x mismatch |
|---|---|---|---|
| 320 | 25 (long identifiers in `.row__pills`, one `pill--lg` in `.row__name`, one in `.dual-band__pill-slot`) | 10 (all `section-head__label`, `sub-head__label`, and long `row__name` values) | not applicable — mobile stacks modes on own line |
| 375 | 8 | 10 | not applicable |
| 414 | 2 | 9 | not applicable |
| 1024 | 0 | 4 (row__name inline-flex probe artifact) | modesX = 544 (skill-builder) vs 581 (cc-design) — 37 px apart |
| 1440 | 0 | 4 (same artifact) | modesX = 752 (skill-builder) vs 789 (cc-design) — 37 px apart |

Descriptions were already aligned at both mobile and wide widths (fixed `.dual-band__pill-slot` width of 145 px / 120 px). The wide-width defect was specifically the mode-pill row: modes were the third flex child on the same line as the description, so their x-position depended on the description's actual rendered width, which varied by row content. Descriptions started at the same x (aligned) but ended at different x — pushing modes to different starting positions.

**Truncation reachability audit (Phase 3 re-verified).** Only one true ellipsis truncation exists in the stylesheet: `.row__dest` at [`../index.html:321`](../index.html#L321). Enclosing `<button class="row" data-detail="...">` fires `openPanel()` at [`../index.html:1388`](../index.html#L1388) which renders the full detail from `LAYERS_DATA`. Verified in the §4b audit; nothing changed. **Disposition: leave alone, remains in the test allowlist.** Grep confirms no `-webkit-line-clamp` or other truncation patterns anywhere.

**Fix — CSS-only, no markup and no copy changes.**

Base-CSS additions (apply at all viewports):

| # | Line | Change | Rationale |
|---|---|---|---|
| B1 | 331 | `.dual-band__row` — added `flex-wrap: wrap; row-gap: 0.35rem` and changed `align-items: center` → `align-items: baseline` | The row must be able to wrap so the mode-pill child can land on its own line. Baseline alignment reads better when the row wraps because the pill and description align on their text baselines. |
| B2 | 341 | `.dual-band__modes` — added `flex-basis: 100%; margin-left: calc(145px + 0.85rem)` | Forces modes onto their own line and indents them to the description's left edge (145 px pill-slot + 0.85rem row gap). Fixes the DUAL-SURFACE alignment defect at wide widths — every row's modes now start at the same x as its own description, and modes across rows align because the indent is a constant. Mobile overrides `margin-left` to 0 so modes sit at row-left when everything is stacked. |

Mobile-block edits (inside `@media (max-width: 640px)` starting at [`../index.html:471`](../index.html#L471)):

| # | Line | Change | Rationale |
|---|---|---|---|
| M1 | 503–504 | Added `.section-head { flex-wrap: wrap; row-gap: 0.2rem }` and `.section-head__label { letter-spacing: 0.14em; white-space: nowrap }` | Scope labels (`GLOBAL SCOPE`, `PROJECT SCOPE`, `CONVERSATION SCOPE`) were breaking across two lines at 320/375. `nowrap` on the label plus a slightly tighter letter-spacing (0.18em → 0.14em) fits them on one line; `flex-wrap` lets the italic sub wrap below when it doesn't fit. |
| M2 | 507–508 | Added `.sub-head { flex-wrap: wrap; row-gap: 0.15rem; margin-left: 0 }` and `.sub-head__label { letter-spacing: 0.12em; white-space: nowrap }` | `↪ BRIDGES` and `↘ CROSS-BOUNDARY` were breaking mid-token (`CROSS-` / `BOUNDARY`) and orphaning the glyph onto its own line at 320. `nowrap` keeps the glyph attached to the token; tighter letter-spacing (0.16em → 0.12em) gives the label room. |
| M3 | 512–518 | Rewrote `.row` mobile styles for label-stacking: `gap: 0.35rem`, `padding: 0.55rem 0.75rem 0.55rem 1.1rem`, `flex-wrap: wrap`, `align-items: flex-start` (was center). Added `.row__name { width: auto; flex-basis: 100%; font-size: 0.82rem }`, `.row__pills { flex-basis: 100% }`, `.row--context .row__pills { flex-basis: 100%; flex: 1 1 100% }`, `.row__dest { flex-basis: 100% }`. Kept `.row__line { display: none }` and `.row__note { flex-basis: 100% }`. | Removes the 130 px label column that could not fit letter-spaced uppercase at 320 px. Row label now takes its own line at full width; pill group takes the next line at full width, so pills flow two-up when they fit rather than stacking one-per-line. Top-aligning removes the dead-space defect where a short label sat vertically centered against a tall pill stack. |
| M4 | 521–523 | Rewrote `.cross-band` mobile: `flex-wrap: wrap; align-items: flex-start; row-gap: 0.25rem`. `.cross-band__label { width: auto; flex-basis: 100%; font-size: 0.62rem; letter-spacing: 0.12em; white-space: nowrap }`. `.cross-band__note { font-size: 0.72rem; margin-left: 0; flex-basis: 100% }`. | Same stacking treatment; also fixes `CROSS-LAYER` breaking mid-token (letter-spacing tightened, nowrap on label). |
| M5 | 528–532 | Rewrote `.dual-band__pill-slot { width: auto; flex-basis: 100% }`, added `.dual-band__desc { flex-basis: 100% }`, added `.dual-band__modes { margin-left: 0 }` (overriding the base-CSS indent that only applies at desktop). Kept `.dual-band__head { flex-wrap: wrap; row-gap: 0.2rem }` and `.dual-band__label { white-space: nowrap }` from prior session. | Stacks the dual-band the same way — pill on line 1, description on line 2, modes on line 3 at row-left (not indented). |
| M6 | 539 | Replaced `.pill { overflow-wrap: anywhere; white-space: normal; max-width: 100% }` with `.pill { white-space: nowrap; overflow-wrap: normal; max-width: 100% }`. | The prior mobile rule allowed pills to break internally when the row-pills column was too narrow. Once M3–M5 hand pill groups the full scope-card width, individual pills fit comfortably without breaking — so nowrap is safe and restores the atomic-token appearance (`handoff-` / `trigger-check` → `handoff-trigger-check`, `skill-builder ⇄` intact). `max-width: 100%` remains as insurance against a hypothetical pill that exceeds its container. |

No pill needed a font-size reduction at 320 px to fit: the widest pill (`anti-pattern-detection`, ~155 px natural width) fits comfortably in the ~250 px scope-card inner width at 320 px viewport once M3 hands it a full-width pill row.

**Test additions in [`../tests/viewport-overflow.spec.js`](../tests/viewport-overflow.spec.js).**

- Third assertion (C, all viewports): no `.pill` inside `.arch-diagram-v3` may render on more than one visual line. Measured via `Range.getClientRects().length` (scoped to text-only content — padding does not false-positive as it does with a bounding-height check).
- Viewport list changed from `320 / 375 / 414 / 1200` to `320 / 375 / 414 / 1024 / 1440` — the two desktop widths provide regression coverage for the wide-viewport DUAL-SURFACE alignment work and for the promise that above-breakpoint styles are otherwise untouched. Test count went 4 → 5.

**Verified state.** All 5 viewports pass. Post-fix probe re-run confirms:

- Internally-wrapped pills: 0 at every viewport (was 25 / 8 / 2 / 0 / 0).
- Multi-line real labels: 0 (the 4 remaining "labels" flagged by the probe are `.row__name` items containing `.row__lead-pill` inline-flex children — a Range-measurement artifact where inline-flex content returns multiple client rects even when it visibly renders on one line; screenshot at 1440 confirms they render on one line).
- Dual-band modes-x at 1440: 456 for both rows (was 752/789, a 37-px misalignment). At 1024: 248 for both (was 544/581). Fully aligned.

Screenshots at 320/375/414/1024/1440 reviewed: no mid-token label breaks, no internally-wrapped pills, no orphaned glyphs, pill groups pair up when width allows, DUAL-SURFACE reads as one visual group per Skill with description and modes aligned. Desktop tables (`.skills-table`) and In-practice compose-tables verified unchanged from the §4b baseline.

**Nothing changed** in copy, information structure, claim-surface strings, or the table→card treatment from §4b.

---

## 4d. FOLLOW-UP — slide-panel scroll + cross-layer panel title (session `fix/panel-scroll-crosslayer`, 2026-07-30)

_HEAD at session start: `c260bde0f5e47f98f938e07a123c6f973b20423f`._

Two independent defects observed by the operator on the deployed site.

**Defect A: Chrome-mobile slide-panel unscrollable to bottom.** On Chrome mobile the `rootnode-project-brief` detail panel could be dragged but rubber-banded back to the top on release, leaving the "View on GitHub →" CTA below the fold and unreachable. Not reproduced on Safari.

**Defect B: Cross-layer panel did not name its Skill.** Clicking the CROSS-LAYER band opened a detail panel with title "Cross-Layer" and no `full-stack-audit` reference anywhere in the visible content.

### Phase 1 measurements (headless Chromium; caveat: no dynamic toolbar to reproduce A1 numerically here)

At 375 × 667 with the project-brief panel open, from an ad-hoc probe removed post-verification:

- **Panel authored declaration:** `height: 100vh` at [`../index.html:401`](../index.html#L401). Computed to `667px` in headless (matches `window.innerHeight` and `visualViewport.height` because there is no dynamic toolbar).
- **Panel is the scroll container:** `overflow-y: auto`, computed `overscroll-behavior: auto` (no containment).
- **No inner scroll container:** `.slide-panel__inner` has `overflow-y: visible`; treewalker across the panel subtree found zero elements with `overflow-y: auto` or `scroll` besides the panel itself.
- **Body scroll-lock:** `document.body.style.overflow = "hidden"` applied inline by [`openPanel()` at `../index.html:1452`](../index.html#L1452). Confirmed active while panel is open.
- **CTA position:** "View on GitHub →" link at panel-local `bottom=912` while `panel.clientHeight=667` and `panel.scrollHeight=952`. Link is **beyond the viewport fold** but **within the scroll extent** — content exists, it's just below the fold and the gesture cannot reach it.
- Same shape at 414 × 736: link `bottom=842`, `clientHeight=736`, `scrollHeight=882`.

**Verdict — both mechanisms supported, complementary:**

- **A1 (vh sizing).** `height: 100vh` on Chrome mobile resolves against the *large* viewport (as if dynamic toolbars were retracted), so the panel's physical box extends behind the address bar; content near its bottom is unreachable even in principle. Not directly reproducible in headless because there is no dynamic toolbar — confirmed by inference from the CSS and the operator's observation ("Chrome's bottom navigation bar obscures the bottom of the panel").
- **A2 (scroll chaining).** Panel has `overscroll-behavior: auto` (default, no containment), body is scroll-locked. Scroll gestures at the panel's bottom edge chain to the document, which is locked, so they rubber-band and snap back on release — matching "the panel bounces back and I can't reach the bottom" exactly. Directly consistent with the CSS state.

Both fires from the same underlying cause (panel intended to be the reachable-to-its-bottom modal but not structurally isolated from the toolbar-affected outer viewport nor from the scroll-locked document).

### Fix A — CSS-only

Single line changed at [`../index.html:401`](../index.html#L401). Rule before:

```
.slide-panel { position: fixed; top: 0; right: 0; width: 480px; max-width: 90vw; height: 100vh; ...; overflow-y: auto; ...; }
```

Rule after (comment omitted for the summary; verbatim in the file):

```
.slide-panel { position: fixed; top: 0; right: 0; width: 480px; max-width: 90vw; height: 100vh; height: 100dvh; ...; overflow-y: auto; overscroll-behavior: contain; ...; }
```

Two changes plus a fallback:

- `height: 100vh` retained as the first declaration so engines without dynamic-viewport-unit support (CSS Values Level 4 dvh landed in Chrome 108, Safari 15.4, Firefox 101; all shipped by mid-2022 — the fallback covers older versions that might still be in the wild) get the old behaviour rather than an invalid property.
- `height: 100dvh` follows so supporting engines override with the dynamic viewport height, which reflows against the currently-visible viewport as the toolbar retracts or expands.
- `overscroll-behavior: contain` prevents scroll-chaining. Combined with the existing body scroll-lock, this stops the rubber-band at the panel's boundary.

**Viewport unit choice: `dvh` over `svh`.** The panel's purpose is being reachable to its bottom; filling the visible area matches that intent. `svh` (small viewport height) never exceeds the visible area and never reflows, but it also never fills the space when the toolbar is retracted — leaving a permanent gap for a panel that already had unreachable-bottom issues. `dvh` reflows momentarily during toolbar transitions (a minor visual cost, and Chrome's toolbar is stable while a modal panel is open since the outer document scroll is locked) but always fills the visible area. `dvh` is the better fit here.

**Verification limit, stated honestly.** Headless Chromium has no dynamic toolbar, so the `vh` vs `dvh` behavioural difference cannot be reproduced in the automated suite. The test asserts the structural precondition (the CSS declaration includes a dynamic or small viewport unit; see assertion E below); real-device Chrome-mobile confirmation is an open operator step, added to the same list as the pre-existing iOS Safari Caveat A follow-up from PR #2.

### Other `100vh` sightings

Grep for `100vh|100dvh|100svh|min-height:\s*100` returned exactly two matches:

- [`../index.html:401`](../index.html#L401) `.slide-panel` — fixed. See above.
- [`../index.html:217`](../index.html#L217) `.hero { min-height: 100vh; ... }` — **different defect class.** The hero is not `position: fixed`; it is a scrollable, in-flow section. On Chrome mobile the hero renders slightly taller than the immediately-visible area but users scroll past it, and content is not trapped behind the toolbar (there is no content to be trapped — the section just fills the visible viewport at load, then scrolls out of the way). Reported per Phase 2, not fixed this session.

### Fix B — LAYERS_DATA record shape

The `.cross-band` markup at [`../index.html:623–627`](../index.html#L623) contains a visible `pill--lg` with the text `full-stack-audit`, matching the shape of Bridge/Trigger rows (which also carry a Skill-name pill as their visible label). But the corresponding LAYERS_DATA entry at [`../index.html:1105–1116`](../index.html#L1105) had `name: "Cross-Layer"` — a layer-style title, not a Skill-style title. The panel's title read "Cross-Layer" and did not mention `full-stack-audit` anywhere in visible text (the release URL used the Skill name, but the URL itself is not displayed — only the "View on GitHub →" anchor).

Every other Skill-representing band in the layer-map (Bridge rows `project-brief`, `session-handoff`; Trigger rows `handoff-trigger-check`, `profile-builder`; Runtime rows `critic-gate`, `mode-router`, `repo-hygiene`; Dual-band rows `skill-builder`, `cc-design`) uses `name: "rootnode-*"` and renders the Skill name as the panel title. Cross-layer was the sole exception.

**Change, one line:**

```
// Before  (../index.html:1106)
"cross-layer": {
  name: "Cross-Layer",

// After
"cross-layer": {
  name: "rootnode-full-stack-audit",
```

No new copy was authored. `rootnode-full-stack-audit` already appears verbatim in the codebase at least twice: as the release-tag path in the same record's `releaseUrl` field ([`../index.html:1116`](../index.html#L1116)) and as the Skill identifier in the Cross-Layer subsection of the Skills table ([`../index.html:822`](../index.html#L822)). This edit reuses an existing identifier.

The badge `"CROSS-LAYER"` stays, so readers still see the section label prominently; the title now names the Skill that operates across scopes. Same shape as Bridge/Trigger entries: badge = band label, title = Skill name.

### Broader LAYERS_DATA gap check (Phase 3 requirement)

Enumerated all 22 `name:` entries in LAYERS_DATA (from `grep '^\s*name:' index.html`). Categorized:

- **12 true-layer entries** (title is a layer name, layer-map representation is a `.row` with clickable Skill pills next to it): User Preferences, Styles, Global Memory, Skills, MCP Connectors, Project Memory, Custom Instructions, Knowledge Files, Conversation Context, Global User Settings, Repo — the pattern is correct (title = layer name, Skills are reachable via the row's own pill children which fall through to `openSkillPanel` via `findSkillById`). No change needed.
- **9 Skill-titled entries** (title starts with `rootnode-`, layer-map representation is a Bridge/Trigger/Runtime/Dual-band row whose main visible element IS the Skill pill): project-brief, session-handoff, handoff-trigger-check, profile-builder, critic-gate, mode-router, repo-hygiene, skill-builder ⇄, cc-design ⇄ — pattern is correct.
- **2 collection-labelled entries** (`blocks (4 Skills)`, `domain-packs (5 Skills)`): the label indicates a group of Skills, not a single Skill; the individual Skills are reached via `SKILLS_DATA` fallback when their pills are clicked. Not a defect; different pattern.
- **1 fixed entry** (cross-layer, above).

**Verdict: the cross-layer defect is a one-off**, not one instance of a broader gap. The `19 Skills, 5 groups` comment noted in the previous session's claim-surface audit ([`../audit/root_WEBSITE_FINDINGS_20260728.md#2`](root_WEBSITE_FINDINGS_20260728.md)) refers to `SKILLS_DATA`, not `LAYERS_DATA`, and reflects the intentional two-tier design where individual Skills that appear as pills in scope rows have their records in `SKILLS_DATA` rather than `LAYERS_DATA`. All 27 Skills remain reachable via panel — no coverage gap.

Reconciliation with the shipped `rootnode-skills` release catalog remains a separate session that needs the Skills-repo checkout in scope; recorded here as unchanged.

### Test additions (see [`../tests/viewport-overflow.spec.js`](../tests/viewport-overflow.spec.js))

Assertions (D) through (G) added; existing (A) / (B) / (C) unchanged. Test count 5 → 7.

- **(D) Panel content reachability** — with the project-brief panel open at 375 px, every focusable element inside it (walked via the standard `a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])` selector) must have its bottom edge within `panel.scrollHeight`, and the panel must have `overflow-y: auto` or `scroll`. Sanity check: the "View on GitHub" CTA must be findable in the focusables list.
- **(E) Panel dynamic viewport unit** — static CSS-string check that the `.slide-panel` rule's `height` declaration includes a `dvh` / `svh` / `lvh` unit. Runs once, does not need a browser session. Fallback `height: 100vh` line preceding the dynamic-unit line is explicitly allowed.
- **(F) Panel scroll containment** — computed `overscroll-behavior` on `.slide-panel` must be `contain` or `none`.
- **(G) Cross-layer panel names its Skill** — opening the CROSS-LAYER band's panel yields a title matching `/^rootnode-/` and its content contains the substring `full-stack-audit`. Regression guard against a future edit that reverts either the record shape or the badge/title convention.

### Verified state

All 7 tests pass. Screenshots at 375 (project-brief panel scrolled to top, project-brief panel scrolled to bottom, cross-layer panel) and 1440 (project-brief panel) reviewed:

- Panel scrolled to top shows the badge, the `rootnode-project-brief` title, and the start of the description.
- Panel scrolled to bottom shows the "Activates on" / "Connects to" pills and the "View on GitHub →" CTA — CTA is now visible in headless Chromium's scroll extent; A2 rubber-band cannot occur because of `overscroll-behavior: contain`.
- Cross-layer panel at 375 shows badge `CROSS-LAYER` and title **`rootnode-full-stack-audit`** — Defect B resolved.
- Panel at 1440 renders exactly as before the fix (480 px wide, right-anchored, full visible height) — no desktop regression.

### Open items (added to the list, not replacing existing entries)

- **Chrome mobile real-device confirmation for Defect A.** Headless Chromium cannot reproduce the dynamic-toolbar behaviour, so structural assertion (E) is what the automated suite can guarantee. Operator confirmation on a real Android or iOS Chrome device is the remaining verification step.
- **iOS Safari real-device check** (open since PR #2, Caveat A on `.slide-panel` scrollWidth contribution to ICB overflow) — still open.
- **Claim-surface reconciliation** against the shipped `rootnode-skills` release catalog — deferred to a separate session that needs the Skills repo in scope.

Nothing changed in copy, information structure, claim-surface strings, or any PR #2–#4 styling. Only edits this session: two lines of CSS on `.slide-panel` and one word inside the cross-layer LAYERS_DATA record.

---

_End of findings._
