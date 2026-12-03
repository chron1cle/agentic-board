"""Cross-platform shim for shared oracle helper network_cases."""
import os
from pathlib import Path
import sys

_STAGES = Path(os.environ.get("BOARD_STAGES_DIR") or Path(__file__).resolve().parents[2])
_SHARED = str(_STAGES / "_shared")
if _SHARED not in sys.path:
    sys.path.insert(0, _SHARED)
from network_cases import *  # noqa: F401,F403
