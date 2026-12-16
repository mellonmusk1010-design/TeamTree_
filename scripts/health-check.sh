#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
url=${1:-http://127.0.0.1:3000}
curl --fail --silent --show-error --max-time 8 --retry 7 --retry-delay 3 --retry-connrefused "${url%/}/api/health"
printf '\n'
