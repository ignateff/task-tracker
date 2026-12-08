#!/usr/bin/env bash
set -euo pipefail

image="fusion-task-tracker-smoke:$$"
container=""
cleanup() {
  if [[ -n "$container" ]]; then docker rm -f "$container" >/dev/null; fi
  docker image rm "$image" >/dev/null 2>&1 || true
}
trap cleanup EXIT

docker build --tag "$image" .
container=$(docker run --detach --publish 127.0.0.1::80 "$image")
address=$(docker port "$container" 80/tcp)
base="http://${address}"
health=$(curl -fsS --retry 8 --retry-all-errors --retry-delay 1 --max-time 3 "$base/health.json")
printf '%s\n' "$health" |
  node --input-type=module -e 'import fs from "node:fs"; if (JSON.parse(fs.readFileSync(0, "utf8")).status !== "ok") process.exitCode = 1'
html=$(curl -fsS "$base/")
asset=$(sed -n 's/.*src="\(\/assets\/[^"]*\.js\)".*/\1/p' <<<"$html")
test -n "$asset"
curl -fsS "$base$asset" >/dev/null
