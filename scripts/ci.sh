#!/usr/bin/env bash
# Every blocking check, in the order that fails fastest. Runs the same on any machine.
set -euo pipefail
npm run typecheck
npm test
npm run build
npx wrangler deploy --dry-run --outdir "${TMPDIR:-/tmp}/agentcrewroom-bundle"
echo CI_VALIDATION_PASSED
