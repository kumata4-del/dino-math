"""A page of tools/ in real Chrome, with the sources served by vite."""
import contextlib
import pathlib
import socket
import subprocess
import sys
import time
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tests"))
from chrome import chrome  # noqa: E402

GPU = ("--use-angle=d3d11", "--ignore-gpu-blocklist", "--enable-gpu")


@contextlib.contextmanager
def tool(page_name: str, query: str = ""):
    # vite allows one server for a project, so it starts and ends inside the Chrome lock.
    with chrome(*GPU) as browser:
        with socket.socket() as s:
            s.bind(("127.0.0.1", 0))
            port = s.getsockname()[1]
        vite = subprocess.Popen(["node", "node_modules/vite/bin/vite.js", "--port", str(port), "--strictPort", "--host", "127.0.0.1", "--logLevel", "error"], cwd=ROOT)
        url = f"http://127.0.0.1:{port}/tools/{page_name}"
        try:
            for _ in range(100):
                try:
                    urllib.request.urlopen(url, timeout=1)
                    break
                except OSError:
                    time.sleep(0.1)
            page = browser.new_page(viewport={"width": 1600, "height": 1200})
            page.on("console", lambda m: m.type in ("error", "warning") and print(m.type, m.text[:1500]))
            page.on("pageerror", lambda e: print("exception", e))
            page.goto(url + query)
            page.wait_for_function("document.title === 'ready'", timeout=60000)
            yield page
        finally:
            vite.terminate()
            vite.wait()
