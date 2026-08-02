#!/usr/bin/env bash
# Lumen Solutions LLC — site deploy. SHIM.
#
# There is one save now. August 2, 2026 (S128), Richard's call: "two saves which must become one."
#
# This script used to be the site's own deploy path, and it was the weak twin: `set -e`,
# `git add -A`, and a bare `git push` straight at the mount, with no index check, no deletion
# guard, no HEAD-moved check and no verify. It pushed to a PUBLIC PRODUCTION SURFACE with less
# protection than the private constellation repo had. That asymmetry was the whole defect.
#
# `scripts/save.sh` now runs both repos through the same five tripwires. Called with no arguments
# it saves lumen-core and the site together; the site half only fires if the site actually
# changed. This shim exists because llc-site F1 documents `./deploy.sh "message"` and the muscle
# memory is real — it forwards, it does not duplicate.
#
# Direct equivalent:  bash scripts/save.sh 'your message' --site

set -uo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
MSG="${1:-site deploy $(date '+%Y-%m-%d %H:%M')}"

echo "deploy.sh is a shim — forwarding to the one save."
exec bash "$ROOT/scripts/save.sh" "$MSG" --site
