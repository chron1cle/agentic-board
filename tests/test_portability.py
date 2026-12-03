"""Cross-platform portability checks for stages and oracles (Linux, macOS, Windows)."""

import importlib.util
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

from engine.oracles import Script
from engine.sandbox import Sandbox

REPO = Path(__file__).resolve().parents[1]


def _load_engineering_diff():
    path = REPO / "stages" / "_shared" / "engineering_diff.py"
    spec = importlib.util.spec_from_file_location("engineering_diff_test", path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


class PortabilityTest(unittest.TestCase):
    def test_no_symlinks_under_stages(self):
        symlinks = [
            str(p.relative_to(REPO))
            for p in sorted((REPO / "stages").rglob("*"))
            if p.is_symlink()
        ]
        self.assertEqual(
            symlinks, [],
            f"POSIX symlinks break default Windows checkouts: {symlinks}",
        )

    def test_engineering_diff_portable_shim_passes_normal_and_rejects_oom(self):
        mod = _load_engineering_diff()
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            ok_script = root / "ok.py"
            ok_script.write_text(
                "import json, sys\n"
                "for line in sys.stdin:\n"
                "    print(json.dumps({'echo': json.loads(line)['x']}))\n",
                encoding="utf-8",
            )
            cmd, _, _ = mod._candidate_command(ok_script, use_shim=True)
            res = subprocess.run(
                cmd, input=b'{"x": 42}\n', capture_output=True, timeout=15,
            )
            self.assertEqual(res.returncode, 0, res.stderr.decode("utf-8", "replace"))
            self.assertEqual(json.loads(res.stdout.decode("utf-8")), {"echo": 42})

            # Force a tiny 1 MiB limit and allocate 4 MiB to prove the portable shim enforces memory bounds.
            oom_script = root / "oom.py"
            oom_script.write_text(
                "buf = bytearray(4 * 1024 * 1024)\n"
                "print(len(buf))\n",
                encoding="utf-8",
            )
            oom_cmd = [
                sys.executable, "-E", "-s", "-B", "-c", mod._SHIM_RUNNER,
                str(1 << 20), str(oom_script),
            ]
            oom_res = subprocess.run(oom_cmd, capture_output=True, timeout=15)
            self.assertEqual(oom_res.returncode, 137)

    def test_script_oracle_passes_seed_via_env_without_shell(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            ws = root / "workspace"
            orig = root / "_original"
            oracle_dir = root / "oracle with space"
            ws.mkdir()
            orig.mkdir()
            oracle_dir.mkdir()
            (oracle_dir / "checker.py").write_text(
                "import json, os\n"
                "print(json.dumps({'check': 'seed', 'pass': os.environ.get('BOARD_SEED') == '77'}))\n",
                encoding="utf-8",
            )
            box = Sandbox(root, orig, [])
            box.oracle_dir = oracle_dir
            box.oracle_seed = 77
            checks = Script({"entry": "checker.py"}).run(box)
            self.assertEqual(len(checks), 1)
            self.assertTrue(checks[0].ok, checks[0].detail)


if __name__ == "__main__":
    unittest.main()
