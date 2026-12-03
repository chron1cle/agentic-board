"""Cross-platform shim for the shared base migration checker."""
import os
from pathlib import Path
import runpy

_STAGES = Path(os.environ.get("BOARD_STAGES_DIR") or Path(__file__).resolve().parents[2])
runpy.run_path(str(_STAGES / "s025-safe-migration" / "oracle" / "checker.py"), run_name="__main__")
