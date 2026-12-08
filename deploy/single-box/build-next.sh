#!/usr/bin/env bash
# Build one Next.js app image with real NEXT_PUBLIC_* values.
#
#   deploy/single-box/build-next.sh <client|admin|community> <env-file> [tag]
#
# <env-file> is a dotenv file (for example the output of `vercel env pull`). Only names that
# Dockerfile.next declares as ARG are passed, so secrets in the same file never enter the image.
# NEXT_PUBLIC_* values are inlined into the browser bundle at build time, so the values here
# are the ones users will get.
set -euo pipefail

app="${1:?app: client | admin | community}"
envfile="${2:?path to a dotenv file}"
tag="${3:-local/pms-${app}:test}"

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
root="$(cd "$here/../.." && pwd)"
dockerfile="$here/Dockerfile.next"

[ -f "$envfile" ] || { echo "env file not found: $envfile" >&2; exit 1; }

args=()
for name in $(grep -oE '^ARG NEXT_PUBLIC_[A-Z0-9_]+' "$dockerfile" | cut -d' ' -f2); do
  line="$(grep -E "^${name}=" "$envfile" | tail -n1 || true)"
  [ -n "$line" ] || continue
  value="${line#*=}"
  value="${value%$'\r'}"
  value="${value%\"}"; value="${value#\"}"
  value="${value%\'}"; value="${value#\'}"
  args+=(--build-arg "${name}=${value}")
  echo "build-arg: ${name} (set)"
done

docker buildx build --load -f "$dockerfile" --build-arg "APP=${app}" "${args[@]}" -t "$tag" "$root"
