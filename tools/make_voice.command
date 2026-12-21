#!/bin/bash
# Regenerates voice/<lang>/*.wav. Double-click in Finder or run in Terminal.
cd "$(dirname "$0")"
if [ ! -x .venv/bin/python ]; then python3 -m venv .venv && .venv/bin/pip install -q numpy || exit 1; fi
exec .venv/bin/python make_voice.py "$@"
