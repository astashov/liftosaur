#!/bin/bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

if [[ -z "$(node -p "require('$ROOT/localdomain').rollbarClientToken || ''")" ]]; then
  echo "ERROR: rollbarClientToken is not set in localdomain.js, this release would not report errors." >&2
  echo "Add it as rollbarClientToken: \"...\". The value is the client key of the lftRollbarTokens secret." >&2
  exit 1
fi
