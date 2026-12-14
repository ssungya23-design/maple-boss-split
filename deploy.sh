#!/usr/bin/env bash
# Deploy/update https://ssungya23-design.github.io/maple-boss-split/
#
# Read this first — the deployment shape is not the usual "Pages from main":
#   * The connected GitHub credential is a GitHub App installation token. It CANNOT
#     create repositories, cannot enable Pages, and cannot push .github/workflows.
#     (repo create -> "Resource not accessible by integration (createRepository)";
#      POST/PUT /repos/{o}/{r}/pages -> 403; workflow push -> rejected without `workflows` permission)
#   * Pages got enabled by pushing a `gh-pages` branch, which legacy Pages auto-published.
#     The live site is built from the `gh-pages` branch, root (/). Build type: legacy.
#   * So every content change must land on BOTH `main` (the repo's default branch) and
#     `gh-pages` (what Pages actually serves). That is what this script does.
#   * Do not delete the `gh-pages` branch: the site goes down with it.
#
# Usage: bash work/maple-boss-split/deploy.sh [source.html]
set -uo pipefail
REPO="ssungya23-design/maple-boss-split"
SITE="https://ssungya23-design.github.io/maple-boss-split/"
cd "$(dirname "$0")"
SRC="${1:-../../apps/maple-boss-split/index.html}"

if [ -f "$SRC" ]; then cp "$SRC" ./index.html; fi
git add -A
if ! git diff --cached --quiet; then
  git -c user.name="ssungya23-design" -c user.email="ssungya23-design@users.noreply.github.com" \
      commit -q -m "Update index.html"
fi

git remote remove origin 2>/dev/null
git remote add origin "https://github.com/${REPO}.git"
git push origin main 2>&1
git push origin main:gh-pages --force 2>&1

echo "== build =="
for i in $(seq 1 24); do
  st=$(gh api "/repos/${REPO}/pages" --jq '.status' 2>/dev/null)
  echo "[$i] $st"
  [ "$st" = "built" ] && break
  sleep 10
done

echo "== verify =="
for i in $(seq 1 12); do
  code=$(curl -s -o /tmp/pages_idx.html -w '%{http_code}' -L "$SITE")
  echo "[$i] HTTP $code ($(wc -c < /tmp/pages_idx.html) bytes)"
  [ "$code" = "200" ] && { sha256sum ./index.html /tmp/pages_idx.html; break; }
  sleep 10
done
