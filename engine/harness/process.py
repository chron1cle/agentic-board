"""One-shot CLI execution and shared event parsing."""

from __future__ import annotations

import json
import os
import shutil
import subprocess
import sys
import time
from pathlib import Path

from .base import HarnessAdapter, HarnessRequest, HarnessResult, elapsed
from .profile import attempt_environment


def _kill_windows_tree(pid: int) -> None:
    try:
        subprocess.run(
            ["taskkill", "/F", "/T", "/PID", str(pid)],
            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=10,
        )
    except (OSError, subprocess.TimeoutExpired):
        pass


def _attach_windows_job(process):
    """Best-effort Job Object so descendants terminate automatically if the engine exits."""
    try:
        import ctypes
        k32 = ctypes.windll.kernel32
        job = k32.CreateJobObjectW(None, None)
        if not job:
            return None

        class IO_COUNTERS(ctypes.Structure):
            _fields_ = [(n, ctypes.c_uint64) for n in (
                "ReadOperationCount", "WriteOperationCount", "OtherOperationCount",
                "ReadTransferCount", "WriteTransferCount", "OtherTransferCount",
            )]

        class BASIC_LIMIT(ctypes.Structure):
            _fields_ = [
                ("PerProcessUserTimeLimit", ctypes.c_int64),
                ("PerJobUserTimeLimit", ctypes.c_int64),
                ("LimitFlags", ctypes.c_uint32),
                ("MinimumWorkingSetSize", ctypes.c_size_t),
                ("MaximumWorkingSetSize", ctypes.c_size_t),
                ("ActiveProcessLimit", ctypes.c_uint32),
                ("Affinity", ctypes.c_size_t),
                ("PriorityClass", ctypes.c_uint32),
                ("SchedulingClass", ctypes.c_uint32),
            ]

        class EXTENDED_LIMIT(ctypes.Structure):
            _fields_ = [
                ("BasicLimitInformation", BASIC_LIMIT),
                ("IoInfo", IO_COUNTERS),
                ("ProcessMemoryLimit", ctypes.c_size_t),
                ("JobMemoryLimit", ctypes.c_size_t),
                ("PeakProcessMemoryUsed", ctypes.c_size_t),
                ("PeakJobMemoryUsed", ctypes.c_size_t),
            ]

        info = EXTENDED_LIMIT()
        info.BasicLimitInformation.LimitFlags = 0x2000  # JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE
        k32.SetInformationJobObject(job, 9, ctypes.byref(info), ctypes.sizeof(info))
        k32.AssignProcessToJobObject(job, int(process._handle))
        return job
    except Exception:
        return None


def _execute_windows(argv, workspace, timeout, *, stdin=None, env=None):
    started = time.monotonic()
    job = None
    try:
        flags = getattr(subprocess, "CREATE_NEW_PROCESS_GROUP", 0)
        with subprocess.Popen(
            argv,
            cwd=workspace, env=env, creationflags=flags,
            stdin=subprocess.PIPE if stdin is not None else subprocess.DEVNULL,
            stdout=subprocess.PIPE, stderr=subprocess.PIPE,
            text=True, encoding="utf-8", errors="replace",
        ) as process:
            job = _attach_windows_job(process)
            timed_out = False
            try:
                stdout, stderr = process.communicate(stdin, timeout=timeout)
            except subprocess.TimeoutExpired:
                timed_out = True
                _kill_windows_tree(process.pid)
                process.kill()
                stdout, stderr = process.communicate()
            return HarnessResult(
                exit_code=124 if timed_out else process.returncode,
                seconds=elapsed(started), raw=stdout, timed_out=timed_out, tokens_reported=False,
                error=stderr.strip()[:500] if process.returncode else "",
            )
    except OSError as exc:
        return HarnessResult(exit_code=127, seconds=elapsed(started),
                             error=f"could not start harness: {exc}")
    finally:
        if job:
            try:
                import ctypes
                ctypes.windll.kernel32.CloseHandle(job)
            except Exception:
                pass


def execute(argv, workspace, timeout, *, stdin=None, env=None, profile=None):
    if os.name == "nt":
        return _execute_windows(argv, workspace, timeout, stdin=stdin, env=env)
    started = time.monotonic()
    try:
        read_fd, write_fd = os.pipe()
        with os.fdopen(read_fd, "rb") as reader, os.fdopen(write_fd, "wb") as lifeline:
            guard = Path(__file__).with_name("_guard.py")
            with subprocess.Popen(
                [sys.executable, "-IS", str(guard), str(reader.fileno()), str(profile or ""), *argv],
                cwd=workspace, env=env, start_new_session=True, pass_fds=(reader.fileno(),),
                stdin=subprocess.PIPE if stdin is not None else subprocess.DEVNULL,
                stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                text=True, encoding="utf-8", errors="replace",
            ) as process:
                timed_out = False
                try:
                    stdout, stderr = process.communicate(stdin, timeout=timeout)
                except subprocess.TimeoutExpired:
                    timed_out = True
                    lifeline.close()
                    stdout, stderr = process.communicate()
                finally:
                    lifeline.close()
                return HarnessResult(
                    exit_code=124 if timed_out else process.returncode,
                    seconds=elapsed(started), raw=stdout, timed_out=timed_out, tokens_reported=False,
                    error=stderr.strip()[:500] if process.returncode else "",
                )
    except OSError as exc:
        return HarnessResult(exit_code=127, seconds=elapsed(started),
                             error=f"could not start harness: {exc}")


def object_value(value):
    return value if isinstance(value, dict) else {}


def json_object(text):
    try:
        return object_value(json.loads(text))
    except ValueError:
        return {}


def objects(raw):
    for line in raw.splitlines():
        event = json_object(line)
        if event:
            yield event


def token_count(usage, totals, components):
    usage = object_value(usage)
    for key in totals:
        if count(usage.get(key)) is not None:
            return usage[key]
    values = [count(usage.get(key)) for key in components]
    return sum(value for value in values if value is not None) if any(
        value is not None for value in values) else None


def count(value):
    return value if type(value) is int and value >= 0 else None


class ToolEvents:
    def __init__(self, result):
        self.result = result
        self.seen = set()

    def add(self, name, identifier=None):
        if isinstance(identifier, (str, int)):
            if identifier in self.seen:
                return
            self.seen.add(identifier)
        self.result.tool_calls += 1
        self.result.events.append({"type": "tool.call", "tool": name if isinstance(name, str) else "tool"})


class ProcessAdapter(HarnessAdapter):
    executables: tuple[str, ...] = ()

    def binary(self):
        for name in (self.bin_path,) if self.bin_path else self.executables:
            path = shutil.which(name)
            if path:
                return str(Path(path).absolute())
        return None

    def available(self):
        if self.binary():
            return True, ""
        return False, f"executable unavailable: {self.bin_path or ' or '.join(self.executables)}"

    def label(self):
        return self.model or "configured default"

    def invocation(self, request, model, env):
        raise NotImplementedError

    def run(self, request: HarnessRequest):
        binary = self.binary()
        if not binary:
            return HarnessResult(exit_code=127, error=self.available()[1])
        with attempt_environment(self.name) as (env, profile):
            args, stdin = self.invocation(request, request.model or self.model, env)
            result = execute([binary, *args], request.workspace, request.timeout_s, stdin=stdin, env=env, profile=profile)
        if result.raw or result.ok:
            self.read(result)
        return result
