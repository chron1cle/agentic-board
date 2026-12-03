"""Cross-platform shim for the shared probe diagnosis checker."""
import os
from pathlib import Path
import runpy

_STAGES = Path(os.environ.get("BOARD_STAGES_DIR") or Path(__file__).resolve().parents[2])
runpy.run_path(str(_STAGES / "s039-noisy-diagnosis" / "oracle" / "checker.py"), run_name="__main__")
