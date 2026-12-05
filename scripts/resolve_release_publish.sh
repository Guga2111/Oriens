#!/usr/bin/env bash
set -euo pipefail

fail() {
    printf '::error::%s\n' "$1" >&2
    exit 1
}

[[ "$GITHUB_REPOSITORY" == Guga2111/Oriens && "$GITHUB_EVENT_NAME" == push && "$GITHUB_REF" == refs/heads/main ]] ||
    fail "O publicador exige um push à main do Oriens."
[[ "$GITHUB_WORKFLOW_REF" == "Guga2111/Oriens/.github/workflows/release.yml@refs/heads/main" ]] ||
    fail "O publicador exige o workflow Release."
[[ "$GITHUB_SHA" =~ ^[0-9a-f]{40}$ && "$(git rev-parse HEAD)" == "$GITHUB_SHA" ]] ||
    fail "O checkout precisa corresponder ao SHA do evento."
[[ "$RELEASE_APP_SLUG" =~ ^[a-z0-9][a-z0-9-]*$ ]] || fail "GitHub App da release não identificado."

version=$(jq -er '."." // ""' .release-please-manifest.json)
if [[ -z "$version" ]]; then exit 0; fi
parent_version=$(git show HEAD^:.release-please-manifest.json | jq -er '."." // ""')
if [[ "$version" == "$parent_version" ]]; then exit 0; fi
[[ "$version" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || fail "Versão de release inválida."

tag="v$version"
tag_ref="refs/tags/$tag"
revision=$(git ls-remote --exit-code origin "$tag_ref" "$tag_ref^{}" |
    awk -v ref="$tag_ref" '$2 == ref { tag = $1 } $2 == ref "^{}" { peeled = $1 } END { print peeled ? peeled : tag }')
[[ "$revision" == "$GITHUB_SHA" ]] || fail "Reexecute o workflow no SHA exato da tag."
gh api "repos/$GITHUB_REPOSITORY/releases/tags/$tag" |
    jq -e --arg tag "$tag" --arg author "$RELEASE_APP_SLUG[bot]" '
      .tag_name == $tag and .draft == false and .prerelease == false and .author.login == $author
    ' >/dev/null || fail "A release precisa estar publicada e ter sido criada pelo GitHub App configurado."

printf 'ready=true\ntag=%s\nrevision=%s\n' "$tag" "$revision" >> "$GITHUB_OUTPUT"
