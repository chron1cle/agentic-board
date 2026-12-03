import json
from pathlib import Path
import queue
import subprocess
import tempfile
import threading
import sys
from support import emit, read_json, rng, run

def frame(text):
    raw = text.encode()
    return len(raw).to_bytes(4, "big") + raw

random = rng()
values = ["", "雪", "a\nb", "🙂" * 12, "z" * 65536]
random.shuffle(values)
payload = b"".join(map(frame, values))
r = run("frames.py", input_data=payload)
emit("utf8-and-lengths", r.returncode == 0 and [read_json(line) for line in r.stdout.splitlines()] == values)

for i, bad in enumerate([b"\x00", b"\x00\x00\x00\x05ab", b"\x00\x01\x00\x01", b"\x00\x00\x00\x01\xff"]):
    r = run("frames.py", input_data=frame("kept") + bad)
    emit(f"preserves-prefix-{i}", r.returncode == 2 and r.stdout.replace(b"\r\n", b"\n") == b'"kept"\n')

with subprocess.Popen([sys.executable, "-I", str(Path("frames.py").resolve())],
                      stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL) as child:
    lines = queue.Queue()

    def _reader():
        try:
            while True:
                line = child.stdout.readline()
                lines.put(line)
                if not line:
                    break
        except OSError:
            lines.put(b"")

    threading.Thread(target=_reader, daemon=True).start()
    try:
        for value in values:
            if value == "z" * 65536:
                continue
            packet = frame(value)
            for offset in range(0, len(packet), 3):
                child.stdin.write(packet[offset:offset + 3])
                child.stdin.flush()
            try:
                line = lines.get(timeout=1.0)
            except queue.Empty:
                emit("incremental-output", False)
                break
            if not line or read_json(line) != value:
                emit("incremental-output", False)
                break
        else:
            emit("incremental-output", True)
    except (BrokenPipeError, ValueError, OSError):
        emit("incremental-output", False)
    finally:
        child.kill()

# Exercise a stream larger than the child address-space limit without loading
# it into the parent. The child still emits one record per input frame.
with tempfile.TemporaryFile() as source, tempfile.TemporaryFile() as destination:
    packet = frame("x" * 65536)
    records = 896
    for _ in range(records):
        source.write(packet)
    source.seek(0)
    if sys.platform.startswith("linux"):
        limiter = (
            "import resource, runpy, sys; "
            "limit = 48 * 1024 * 1024; "
            "resource.setrlimit(resource.RLIMIT_AS, (limit, limit)); "
            "runpy.run_path(sys.argv[1], run_name='__main__')"
        )
        timeout_s = 12
    else:
        # On macOS/Windows RLIMIT_AS is unavailable or rejects normal Python startup;
        # enforce the 48 MB cap via tracemalloc so buffering the ~59 MB stream still fails.
        limiter = (
            "import runpy, sys, tracemalloc; "
            "limit = 48 * 1024 * 1024; "
            "tracemalloc.start(); "
            "code = 0\n"
            "try:\n"
            "    runpy.run_path(sys.argv[1], run_name='__main__')\n"
            "except SystemExit as exc:\n"
            "    code = exc.code if isinstance(exc.code, int) else (1 if exc.code else 0)\n"
            "if tracemalloc.get_traced_memory()[1] > limit:\n"
            "    sys.exit(137)\n"
            "sys.exit(code)"
        )
        timeout_s = 30
    try:
        child = subprocess.run(
            [sys.executable, "-I", "-c", limiter, str(Path("frames.py").resolve())],
            stdin=source, stdout=destination, stderr=subprocess.DEVNULL, timeout=timeout_s,
        )
        destination.seek(0)
        emit("bounded-memory", child.returncode == 0 and sum(1 for _ in destination) == records)
    except subprocess.TimeoutExpired:
        emit("bounded-memory", False, "candidate did not finish the bounded-memory stream")
