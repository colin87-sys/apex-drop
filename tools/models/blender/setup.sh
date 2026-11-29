#!/usr/bin/env bash
# Install Blender (as the `bpy` Python module, headless) for the HD texture bake step.
# Usage: bash tools/models/blender/setup.sh [venv-dir]   (default: ~/.apex-bpy)
# Needs Python 3.11 and PyPI access. Takes ~1 minute (bpy wheel is ~350 MB).
set -euo pipefail
VENV="${1:-$HOME/.apex-bpy}"
PY="$(command -v python3.11 || true)"
[ -n "$PY" ] || { echo "python3.11 is required for bpy 4.2"; exit 1; }
if command -v uv >/dev/null; then
  uv venv -q -p "$PY" "$VENV"
  VIRTUAL_ENV="$VENV" uv pip install -q bpy==4.2.0
else
  "$PY" -m venv "$VENV"
  "$VENV/bin/pip" install -q bpy==4.2.0
fi
"$VENV/bin/python" -c "import bpy; print('Blender', bpy.app.version_string, 'ready at', '$VENV')"
