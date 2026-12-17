"""Run Gateway and Agent Harness services together."""

from __future__ import annotations

import argparse
import os
import signal
import subprocess
import sys
import time
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from shared.config.config import settings


def build_uvicorn_cmd(app_target: str, port: int, reload: bool) -> list[str]:
    cmd = [
        sys.executable,
        "-m",
        "uvicorn",
        app_target,
        "--host",
        "0.0.0.0",
        "--port",
        str(port),
    ]
    if reload:
        cmd.append("--reload")
    return cmd


def stop_processes(processes: list[tuple[str, subprocess.Popen[bytes]]]) -> None:
    for name, proc in processes:
        if proc.poll() is None:
            print(f"[run_services] Stopping {name} (pid={proc.pid})...")
            proc.terminate()

    deadline = time.monotonic() + 5.0
    for name, proc in processes:
        if proc.poll() is not None:
            continue
        remaining = max(0.1, deadline - time.monotonic())
        try:
            proc.wait(timeout=remaining)
        except subprocess.TimeoutExpired:
            print(f"[run_services] Force killing {name} (pid={proc.pid})...")
            proc.kill()
            proc.wait()


def main() -> int:
    parser = argparse.ArgumentParser(description="Run Tessa Gateway and Harness services.")
    parser.add_argument(
        "--reload",
        action="store_true",
        default=settings.debug,
        help="Enable uvicorn auto-reload (defaults to settings.debug).",
    )
    args = parser.parse_args()

    services = [
        ("gateway", "gateway.main:app", settings.gateway_port),
        ("harness", "microservices.harness.main:app", settings.harness_port),
        ("intelligence", "microservices.intelligence.main:app", settings.intelligence_port),
    ]

    env = os.environ.copy()
    existing_pythonpath = env.get("PYTHONPATH", "")
    env["PYTHONPATH"] = (
        f"{ROOT_DIR}{os.pathsep}{existing_pythonpath}" if existing_pythonpath else str(ROOT_DIR)
    )

    processes: list[tuple[str, subprocess.Popen[bytes]]] = []

    def handle_signal(signum: int, _frame: object) -> None:
        print(f"\n[run_services] Received signal {signum}, shutting down...")
        stop_processes(processes)
        sys.exit(0)

    signal.signal(signal.SIGINT, handle_signal)
    if hasattr(signal, "SIGTERM"):
        signal.signal(signal.SIGTERM, handle_signal)

    try:
        for name, target, port in services:
            cmd = build_uvicorn_cmd(target, port, args.reload)
            print(f"[run_services] Starting {name} on port {port}: {' '.join(cmd)}")
            proc = subprocess.Popen(cmd, cwd=str(ROOT_DIR), env=env)
            processes.append((name, proc))

        while True:
            for name, proc in processes:
                ret = proc.poll()
                if ret is not None:
                    print(f"[run_services] Service '{name}' exited with code {ret}.")
                    stop_processes(processes)
                    return ret
            time.sleep(0.5)
    except KeyboardInterrupt:
        print("\n[run_services] Interrupted, shutting down...")
        stop_processes(processes)
        return 0


if __name__ == "__main__":
    raise SystemExit(main())
