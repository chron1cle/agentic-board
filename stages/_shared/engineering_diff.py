"""Grade seeded engineering programs against precomputed answers."""
import json
import os
from pathlib import Path
import random
import subprocess
import sys
import tempfile

try:
    import resource
except ImportError:
    resource = None

MEMORY_LIMIT = 768 << 20
FILE_LIMIT = 32 << 20

# Portable memory-cap wrapper used on macOS/Windows where kernel RLIMIT_AS either
# does not exist (Windows) or breaks Python startup via virtual address reservations (macOS).
_SHIM_RUNNER = """
import os, runpy, sys, tracemalloc
limit = int(sys.argv[1])
script = sys.argv[2]
sys.argv = [script]
sys.path[0] = os.path.dirname(script)
tracemalloc.start()
code = 0
try:
    runpy.run_path(script, run_name="__main__")
except SystemExit as exc:
    code = exc.code if isinstance(exc.code, int) else (1 if exc.code else 0)
peak = tracemalloc.get_traced_memory()[1]
if sys.platform == "darwin":
    try:
        import resource
        peak = max(peak, resource.getrusage(resource.RUSAGE_SELF).ru_maxrss)
    except Exception:
        pass
elif os.name == "nt":
    try:
        import ctypes
        class PMC(ctypes.Structure):
            _fields_ = [
                ("cb", ctypes.c_uint32),
                ("PageFaultCount", ctypes.c_uint32),
                ("PeakWorkingSetSize", ctypes.c_size_t),
                ("WorkingSetSize", ctypes.c_size_t),
                ("QuotaPeakPagedPoolUsage", ctypes.c_size_t),
                ("QuotaPagedPoolUsage", ctypes.c_size_t),
                ("QuotaPeakNonPagedPoolUsage", ctypes.c_size_t),
                ("QuotaNonPagedPoolUsage", ctypes.c_size_t),
                ("PagefileUsage", ctypes.c_size_t),
                ("PeakPagefileUsage", ctypes.c_size_t),
            ]
        pmc = PMC()
        pmc.cb = ctypes.sizeof(PMC)
        k32 = ctypes.windll.kernel32
        psapi = ctypes.windll.psapi
        if psapi.GetProcessMemoryInfo(k32.GetCurrentProcess(), ctypes.byref(pmc), pmc.cb):
            peak = max(peak, pmc.PeakWorkingSetSize)
    except Exception:
        pass
if peak > limit:
    sys.exit(137)
sys.exit(code)
""".strip()


def rng():
    return random.Random(int(os.environ["BOARD_SEED"]))


def _set_limit(key, maximum):
    _, hard = resource.getrlimit(key)
    limit = maximum if hard == resource.RLIM_INFINITY else min(hard, maximum)
    resource.setrlimit(key, (limit, limit))


def limits():
    if resource is None:
        return
    if sys.platform.startswith("linux"):
        _set_limit(resource.RLIMIT_AS, MEMORY_LIMIT)
    _set_limit(resource.RLIMIT_FSIZE, FILE_LIMIT)


def _candidate_command(script_path, *, use_shim=None):
    resolved = str(Path(script_path).resolve())
    if use_shim is None:
        use_shim = not sys.platform.startswith("linux")
    if use_shim:
        cmd = [sys.executable, "-E", "-s", "-B", "-c", _SHIM_RUNNER, str(MEMORY_LIMIT), resolved]
        preexec = limits if (resource is not None and os.name != "nt") else None
        return cmd, preexec, 40
    return [sys.executable, "-E", "-s", "-B", resolved], limits, 20


def emit(name, ok, detail="", evidence=""):
    print(json.dumps({"check": name, "tier": "E", "pass": ok, "detail": detail, "evidence": evidence}))


def different(a, b):
    # JSON booleans and numbers are distinct even when Python compares them equal.
    return json.dumps(a, sort_keys=True) != json.dumps(b, sort_keys=True)


def mismatch(data, actual, expected):
    detail = "result differs"
    given = json.dumps(data, ensure_ascii=False)
    if isinstance(expected, list) and isinstance(actual, list):
        if len(expected) != len(actual):
            return f"expected {len(expected)} answers, got {len(actual)}", ""
        i = next(i for i, (a, b) in enumerate(zip(actual, expected)) if different(a, b))
        detail = f"answer {i} differs"
        actual, expected = actual[i], expected[i]
        queries = data.get("queries", data.get("starts", []))
        if len(given) > 800 and i < len(queries):
            given = f"query {queries[i]}"
    return detail, f"expected {str(expected)[:220]}, got {str(actual)[:220]}, input {given[:800]}"


def batch(script, cases):
    raw = "".join(json.dumps(data) + "\n" for _, data, _ in cases).encode()
    env = {k: v for k, v in os.environ.items() if k not in {"BOARD_SEED", "BOARD_STAGES_DIR"}}
    cmd, preexec, timeout_s = _candidate_command(script)
    run_kwargs = dict(input=raw, stderr=subprocess.DEVNULL, env=env, timeout=timeout_s)
    if preexec is not None:
        run_kwargs["preexec_fn"] = preexec
    with tempfile.TemporaryFile() as output:
        try:
            result = subprocess.run(cmd, stdout=output, **run_kwargs)
        except subprocess.TimeoutExpired:
            emit("candidate-runtime", False, f"program exceeded the {timeout_s}-second grading budget")
            return
        if result.returncode:
            emit("candidate-runtime", False, f"program exited {result.returncode}")
            return
        output.seek(0)
        for name, data, expected in cases:
            line = output.readline()
            if not line:
                emit("output-count", False, f"missing output for {name}")
                return
            try:
                actual = json.loads(line)
            except (ValueError, UnicodeError, RecursionError):
                emit(name, False, "invalid JSON output")
                continue
            if different(actual, expected):
                emit(name, False, *mismatch(data, actual, expected))
            else:
                emit(name, True)
        if output.read(1):
            emit("output-count", False, "unexpected output after the last answer")
