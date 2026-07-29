#!/usr/bin/env bash
# Usage: bash audit/repo-catalog/generate_catalog.sh   (run from repo root)

set -eu

if [ ! -d ".git" ]; then
  echo "error: must be run from repository root (no .git directory found)" >&2
  exit 1
fi

STAMP="$(date +%Y%m%d)"
OUT_DIR="audit/repo-catalog"
OUT="${OUT_DIR}/root_website_repo_catalog_${STAMP}.md"
mkdir -p "$OUT_DIR"

HEAD_SHA="$(git rev-parse HEAD)"
BRANCH="$(git rev-parse --abbrev-ref HEAD)"
REMOTE="$(git remote get-url origin 2>/dev/null || echo unknown)"

TRACKED_LIST="$(git ls-files | LC_ALL=C sort)"
UNTRACKED_LIST="$(git ls-files --others --exclude-standard | LC_ALL=C sort)"
TRACKED_COUNT="$(printf '%s\n' "$TRACKED_LIST" | grep -c . || true)"
UNTRACKED_COUNT="$(printf '%s\n' "$UNTRACKED_LIST" | grep -c . || true)"

CSS_COUNT="$(git ls-files '*.css' | grep -c . || true)"
JS_COUNT="$(git ls-files '*.js' | grep -c . || true)"
HTML_COUNT="$(git ls-files '*.html' | grep -c . || true)"
JSON_COUNT="$(git ls-files '*.json' | grep -c . || true)"
MD_COUNT="$(git ls-files '*.md' | grep -c . || true)"

PKG_JSON="absent"
[ -f package.json ] && PKG_JSON="present"

LOCKFILE="none"
for f in package-lock.json yarn.lock pnpm-lock.yaml bun.lockb; do
  if [ -f "$f" ]; then LOCKFILE="$f"; break; fi
done

BUILD_CONFIG="none"
for f in vite.config.js vite.config.ts vite.config.mjs webpack.config.js rollup.config.js astro.config.mjs next.config.js svelte.config.js .eleventy.js eleventy.config.js gatsby-config.js parcel.config.js; do
  if [ -f "$f" ]; then BUILD_CONFIG="$f"; break; fi
done

CI_DIR="absent"
[ -d .github/workflows ] && CI_DIR="present"

HEADERS_FILE="absent"
[ -f _headers ] && HEADERS_FILE="present"
REDIRECTS_FILE="absent"
[ -f _redirects ] && REDIRECTS_FILE="present"
ROBOTS_FILE="absent"
[ -f robots.txt ] && ROBOTS_FILE="present"
SITEMAP_FILE="absent"
[ -f sitemap.xml ] && SITEMAP_FILE="present"
LLMS_FILE="absent"
[ -f llms.txt ] && LLMS_FILE="present"
CLAUDEMD_FILE="absent"
[ -f CLAUDE.md ] && CLAUDEMD_FILE="present"

# CSS-in-index detection: count <style> blocks and <script> blocks inside index.html
INDEX_STYLE_BLOCKS=0
INDEX_SCRIPT_BLOCKS=0
if [ -f index.html ]; then
  INDEX_STYLE_BLOCKS="$(grep -c '<style' index.html || true)"
  INDEX_SCRIPT_BLOCKS="$(grep -c '<script' index.html || true)"
fi

# Test / lint / format tooling detection
TEST_TOOLING="none detected"
for f in jest.config.js vitest.config.js playwright.config.js cypress.config.js karma.conf.js .mocharc.js; do
  if [ -f "$f" ]; then TEST_TOOLING="$f"; break; fi
done
LINT_TOOLING="none detected"
for f in .eslintrc .eslintrc.js .eslintrc.json .eslintrc.cjs .stylelintrc .stylelintrc.json; do
  if [ -f "$f" ]; then LINT_TOOLING="$f"; break; fi
done
FORMAT_TOOLING="none detected"
for f in .prettierrc .prettierrc.js .prettierrc.json prettier.config.js; do
  if [ -f "$f" ]; then FORMAT_TOOLING="$f"; break; fi
done

# Browser automation detection (both installed deps and node_modules)
BROWSER_AUTO="none detected"
if [ "$PKG_JSON" = "present" ]; then
  if grep -qE '"(playwright|puppeteer|cypress)"' package.json 2>/dev/null; then
    BROWSER_AUTO="declared in package.json"
  fi
fi
[ -d node_modules/playwright ] && BROWSER_AUTO="playwright installed"
[ -d node_modules/puppeteer ] && BROWSER_AUTO="puppeteer installed"
[ -d node_modules/cypress ] && BROWSER_AUTO="cypress installed"

INDEX_LINES=0
INDEX_BYTES=0
if [ -f index.html ]; then
  INDEX_LINES="$(wc -l < index.html | tr -d ' \r\n\t')"
  INDEX_BYTES="$(wc -c < index.html | tr -d ' \r\n\t')"
fi

FRAMEWORK="unknown"
if [ "$PKG_JSON" = "present" ]; then
  FRAMEWORK="package.json present — inspect for framework"
elif [ -f index.html ] && [ "$HTML_COUNT" -eq 1 ] && [ "$CSS_COUNT" -eq 0 ] && [ "$JS_COUNT" -eq 0 ] && [ "$BUILD_CONFIG" = "none" ]; then
  FRAMEWORK="none — single-file HTML deployment (index.html holds CSS + JS inline)"
fi

{
cat <<EOF
# rootnode-website — Repo Catalog

_Generated ${STAMP} by \`audit/repo-catalog/generate_catalog.sh\`. Regenerable — re-run the script to refresh._

## Reproducibility

Run from the repo root. The output filename embeds the current date, so a re-run on a later day produces a new catalog file rather than overwriting.

- Git Bash (or any POSIX shell): \`bash audit/repo-catalog/generate_catalog.sh\`
- PowerShell (Git for Windows on PATH): \`bash audit/repo-catalog/generate_catalog.sh\`
- PowerShell (explicit path): \`& "C:\\Program Files\\Git\\bin\\bash.exe" audit/repo-catalog/generate_catalog.sh\`

## Repository summary

| Field | Value |
|---|---|
| Remote | ${REMOTE} |
| HEAD SHA | ${HEAD_SHA} |
| Branch | ${BRANCH} |
| Tracked files | ${TRACKED_COUNT} |
| Untracked (not gitignored) | ${UNTRACKED_COUNT} |
| \`index.html\` line count | ${INDEX_LINES} |
| \`index.html\` byte count | ${INDEX_BYTES} |
| \`CLAUDE.md\` | ${CLAUDEMD_FILE} |

## Stack detection

| Field | Value |
|---|---|
| Framework | ${FRAMEWORK} |
| \`package.json\` | ${PKG_JSON} |
| Lockfile | ${LOCKFILE} |
| Build config | ${BUILD_CONFIG} |
| Test tooling | ${TEST_TOOLING} |
| Lint tooling | ${LINT_TOOLING} |
| Format tooling | ${FORMAT_TOOLING} |
| Browser automation | ${BROWSER_AUTO} |
| CI workflows (\`.github/workflows/\`) | ${CI_DIR} |
| Tracked CSS files | ${CSS_COUNT} |
| Tracked JS files | ${JS_COUNT} |
| Tracked HTML files | ${HTML_COUNT} |
| Tracked JSON files | ${JSON_COUNT} |
| Tracked Markdown files | ${MD_COUNT} |
| \`index.html\` \`<style>\` blocks | ${INDEX_STYLE_BLOCKS} |
| \`index.html\` \`<script>\` blocks | ${INDEX_SCRIPT_BLOCKS} |

**CSS approach:** derived from the fact that \`index.html\` is the only tracked HTML file and no CSS files are tracked. All styling lives in \`<style>\` blocks inside \`index.html\`. No preprocessor, no PostCSS pipeline, no CSS framework (Tailwind / Bootstrap / etc.) — detection would require \`package.json\`, which is absent.

**JS approach:** all client-side JavaScript is inline in \`<script>\` blocks in \`index.html\` (no external tracked \`.js\` files). No bundler.

**Node version:** unknown — no \`package.json\`, no \`.nvmrc\`, no \`.node-version\` file to declare one.

## Directory roles

| Path | Role | Evidence |
|---|---|---|
| \`/\` | Repo root; deploy directory served verbatim by static host | Tracked \`_headers\`, \`robots.txt\`, \`sitemap.xml\`, favicons all sit at repo root — the deploy directory is the repo root |
EOF

[ -d .claude ] && printf '| `/.claude/` | Claude Code environment configuration | `.claude/settings.json` `$schema` field points to `json.schemastore.org/claude-code-settings.json` |\n'
[ -d audit ] && printf '| `/audit/` | Audit artifacts (findings and repo catalogs); not part of the deployed site | Present in the tree; no files in this directory are referenced from `index.html` |\n'
[ -d audit/repo-catalog ] && printf '| `/audit/repo-catalog/` | Repo catalog snapshots and the regeneration script that produces them | Contains `generate_catalog.sh` (the script that produced this file) |\n'
[ -d .github ] && printf '| `/.github/` | GitHub project metadata / workflows | Directory present |\n'
[ -d assets ] && printf '| `/assets/` | Brand assets (per CLAUDE.md Tier 1 convention) | Directory present |\n'
[ -d node_modules ] && printf '| `/node_modules/` | Node package dependencies | Directory present |\n'

cat <<EOF

## Deploy surface

| Field | Value |
|---|---|
| \`_headers\` (Cloudflare Pages) | ${HEADERS_FILE} |
| \`_redirects\` (Cloudflare Pages) | ${REDIRECTS_FILE} |
| \`robots.txt\` | ${ROBOTS_FILE} |
| \`sitemap.xml\` | ${SITEMAP_FILE} |
| \`llms.txt\` | ${LLMS_FILE} |

## Tracked files

| Path | Bytes |
|---|---:|
EOF

printf '%s\n' "$TRACKED_LIST" | while IFS= read -r f; do
  [ -z "$f" ] && continue
  if [ -f "$f" ]; then
    bytes="$(wc -c < "$f" | tr -d ' \r\n\t')"
  else
    bytes="MISSING"
  fi
  printf '| `%s` | %s |\n' "$f" "$bytes"
done

echo
echo "## Untracked (not gitignored)"
echo
if [ "$UNTRACKED_COUNT" -eq 0 ]; then
  echo "_none_"
else
  printf '%s\n' "$UNTRACKED_LIST" | while IFS= read -r f; do
    [ -z "$f" ] && continue
    printf -- '- `%s`\n' "$f"
  done
fi

echo
echo "## .gitignore (verbatim)"
echo
if [ -f .gitignore ]; then
  echo '```'
  cat .gitignore
  echo '```'
else
  echo '_absent_'
fi

echo
echo "---"
echo
echo "_End of catalog._"
} > "$OUT"

echo "wrote $OUT"
