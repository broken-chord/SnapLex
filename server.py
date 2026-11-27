"""
SnapLex local launcher server (Python standard library only, zero dependencies).
- Single-instance check on port 8770: if SnapLex is already running, just open the browser!
- Safe for windowless launch via pythonw.exe (no black console window when started from Desktop shortcut)
- Explicitly sets .js/.css/.svg/.webmanifest MIME types
- Auto-detects LAN IPv4 for same-Wi-Fi mobile access
"""

import http.server
import os
import socket
import socketserver
import sys
import threading
import urllib.request
import webbrowser


class SnapLexHandler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".js": "application/javascript; charset=utf-8",
        ".mjs": "application/javascript; charset=utf-8",
        ".css": "text/css; charset=utf-8",
        ".html": "text/html; charset=utf-8",
        ".svg": "image/svg+xml",
        ".ico": "image/x-icon",
        ".webmanifest": "application/manifest+json; charset=utf-8",
        ".json": "application/json; charset=utf-8",
        ".png": "image/png",
        ".jpg": "image/jpeg",
        ".jpeg": "image/jpeg",
        ".webp": "image/webp",
    }

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def log_message(self, format, *args):
        # Avoid crashes under pythonw.exe where sys.stderr may be None
        if sys.stderr is not None:
            try:
                super().log_message(format, *args)
            except Exception:
                pass


class ReusableThreadingHTTPServer(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True
    allow_reuse_address = True


def safe_print(*args, **kwargs):
    if sys.stdout is not None:
        try:
            print(*args, **kwargs)
        except Exception:
            pass


def is_snaplex_already_running(port: int = 8770) -> bool:
    try:
        with urllib.request.urlopen(f"http://127.0.0.1:{port}/manifest.webmanifest", timeout=0.8) as resp:
            body = resp.read(512).decode("utf-8", errors="ignore")
            return resp.status == 200 and "SnapLex" in body
    except Exception:
        return False


def detect_lan_ip() -> str:
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
            s.connect(("8.8.8.8", 80))
            return s.getsockname()[0]
    except OSError:
        return ""


def bind_server(start_port: int = 8770, max_tries: int = 10):
    last_err = None
    for port in range(start_port, start_port + max_tries):
        try:
            httpd = ReusableThreadingHTTPServer(("0.0.0.0", port), SnapLexHandler)
            return httpd, port
        except OSError as exc:
            last_err = exc
    raise last_err


def main():
    script_dir = os.path.dirname(os.path.abspath(__file__))
    os.chdir(script_dir)

    # Reuse existing running SnapLex instance on 8770 so IndexedDB & settings stay unified
    if is_snaplex_already_running(8770):
        local_url = "http://127.0.0.1:8770"
        safe_print(f"SnapLex 已在运行，直接打开: {local_url}")
        if os.environ.get("SNAPLEX_NO_BROWSER") != "1":
            webbrowser.open(local_url)
        return

    try:
        httpd, port = bind_server(8770, 10)
    except OSError as exc:
        safe_print(f"[错误] 无法绑定本地端口 (8770-8779): {exc}")
        sys.exit(1)

    local_url = f"http://127.0.0.1:{port}"
    lan_ip = detect_lan_ip()

    safe_print("============================================================")
    safe_print("  SnapLex · 实景英语图鉴")
    safe_print(f"  电脑访问地址: {local_url}")
    if lan_ip and not lan_ip.startswith("127."):
        safe_print(f"  同 Wi-Fi 手机访问: http://{lan_ip}:{port}")
    safe_print("  (保持本窗口打开即可使用，按 Ctrl+C 或关闭窗口停止服务)")
    safe_print("============================================================")
    if sys.stdout is not None:
        try:
            sys.stdout.flush()
        except Exception:
            pass

    if os.environ.get("SNAPLEX_NO_BROWSER") != "1":
        threading.Timer(0.35, lambda: webbrowser.open(local_url)).start()

    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        safe_print("\n服务已停止。")
    finally:
        httpd.server_close()


if __name__ == "__main__":
    main()
