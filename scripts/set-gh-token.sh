#!/usr/bin/env bash
# Rotate the GitHub token in .env: verify it against the API, then record its
# expiry date so the next rotation is not a guess.
#
# The token is read from stdin, never from an argument — arguments land in
# shell history and are visible in `ps` to every local user.
#
# Usage:
#   read -rs TOKEN && printf '%s' "$TOKEN" | ./scripts/set-gh-token.sh; unset TOKEN
#
# Options:
#   --env-file <path>   file to write (default: .env at the repo root)
#   --check-only        validate and print the summary, write nothing
#
# Classic PATs and fine-grained PATs both report their expiry through the
# github-authentication-token-expiration response header. gh CLI OAuth tokens
# (gho_) do not, which is exactly why they cannot satisfy a rotation policy.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ENV_FILE="$ROOT/.env"
CHECK_ONLY=0
KEY="GITHUB_TOKEN"

while [ $# -gt 0 ]; do
  case "$1" in
    --env-file) ENV_FILE="${2:?--env-file needs a path}"; shift 2 ;;
    --check-only) CHECK_ONLY=1; shift ;;
    -h | --help) sed -n '2,18p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "error: unknown argument: $1" >&2; exit 64 ;;
  esac
done

IFS= read -r TOKEN || true
TOKEN="${TOKEN//[[:space:]]/}"

case "$TOKEN" in
  "") echo "error: no token on stdin" >&2; exit 65 ;;
  ghp_*) KIND="PAT (classic)" ;;
  github_pat_*) KIND="PAT (fine-grained)" ;;
  gho_*) KIND="gh CLI OAuth token" ;;
  *) echo "error: does not look like a GitHub token (expected ghp_, github_pat_ or gho_ prefix)" >&2; exit 65 ;;
esac

HEADERS="$(mktemp)"
BODY="$(mktemp)"
trap 'rm -f "$HEADERS" "$BODY"' EXIT

# --http1.1: some networks kill HTTP/2 error streams (curl 92) on api.github.com.
STATUS="$(curl -sS --http1.1 -o "$BODY" -D "$HEADERS" -w '%{http_code}' \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Accept: application/vnd.github+json' \
  -H 'X-GitHub-Api-Version: 2022-11-28' \
  https://api.github.com/user)" || STATUS="000"

field() {
  awk -v key="$1" 'BEGIN { IGNORECASE = 1 }
    index(tolower($0), tolower(key) ":") == 1 { sub(/^[^:]*:[[:space:]]*/, ""); print }' \
    "$HEADERS" | tr -d '\r'
}

if [ "$STATUS" != "200" ]; then
  echo "error: GitHub rejected the token (HTTP $STATUS)" >&2
  head -c 400 "$BODY" >&2 || true
  echo >&2
  echo "nothing written to $ENV_FILE" >&2
  exit 1
fi

LOGIN="$(sed -n 's/.*"login":[[:space:]]*"\([^"]*\)".*/\1/p' "$BODY" | head -1)"
LOGIN="${LOGIN:-unknown}"
SCOPES="$(field x-oauth-scopes)"
EXPIRES="$(field github-authentication-token-expiration)"
LIMIT="$(field x-ratelimit-limit)"

DAYS_LEFT=""
if [ -n "$EXPIRES" ]; then
  # Header format: "2027-03-02 12:00:00 UTC"
  EXP_DAY="${EXPIRES%% *}"
  if EXP_TS="$(date -u -d "$EXP_DAY" +%s 2>/dev/null)"; then
    DAYS_LEFT=$(((EXP_TS - $(date -u +%s)) / 86400))
  fi
fi

echo "token:   $KIND"
echo "account: $LOGIN"
echo "scopes:  ${SCOPES:-none reported (fine-grained tokens scope per-permission)}"
echo "ratelimit: ${LIMIT:-unknown} req/h"
if [ -n "$EXPIRES" ]; then
  echo "expires: $EXPIRES  (${DAYS_LEFT} days)"
else
  echo "expires: never reported by GitHub — this token cannot satisfy a rotation policy"
fi

if [ "$CHECK_ONLY" = "1" ]; then
  echo "--check-only: nothing written"
  exit 0
fi

TMP="$(mktemp "$ENV_FILE.XXXXXX")"
{
  echo "# Managed by scripts/set-gh-token.sh — rotate by rerunning it, do not hand-edit."
  echo "# Loaded automatically by Bun (see bunfig.toml / bun runtime)."
  echo "# token:   $KIND, account $LOGIN"
  echo "# scopes:  ${SCOPES:-none reported}"
  if [ -n "$EXPIRES" ]; then
    echo "# expires: $EXPIRES (${DAYS_LEFT} days) — renew at https://github.com/settings/tokens"
  else
    echo "# expires: unknown — GitHub reports no expiry for this token type"
  fi
  echo "$KEY=$TOKEN"
  # Keep unrelated keys that a human added, drop any previous token line/comments.
  if [ -f "$ENV_FILE" ]; then
    grep -E '^[A-Za-z_][A-Za-z0-9_]*=' "$ENV_FILE" | grep -v "^$KEY=" || true
  fi
} >"$TMP"

chmod 600 "$TMP"
mv "$TMP" "$ENV_FILE"

echo "wrote $ENV_FILE (mode 600)"
echo "restart the server — process.env is read once at boot (bun run dev will not hot-reload it)"
