"""Run with Python 3.10+, stdlib only. Tests bind ephemeral loopback ports."""
import contextlib
from http.client import HTTPConnection
from http.server import ThreadingHTTPServer
from io import StringIO
from pathlib import Path
import runpy
import socket
import sys
from threading import Thread
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
WEB = runpy.run_path(str(ROOT / "examples/http_server.py"))
CHAT = runpy.run_path(str(ROOT / "examples/chat/server.py"))
UDP = runpy.run_path(str(ROOT / "examples/udp.py"))
LOCAL = ("127.0.0.1", 0)


@contextlib.contextmanager
def background(server):
    with server:
        thread = Thread(target=server.serve_forever, args=(0.02,), daemon=True)
        thread.start()
        try:
            yield server.server_address
        finally:
            server.shutdown()
            thread.join(2)


def run(path, *args):
    out = StringIO()
    with contextlib.redirect_stdout(out), patch.object(sys, "argv", [path, *args]):
        runpy.run_path(str(ROOT / path), run_name="__main__")
    return out.getvalue()


class Practice(unittest.TestCase):
    def test_lan(self):
        self.assertEqual(run("projects/lan.py").count("True"), 2)
        report = run("projects/lan.py", "192.168.20.10/24", "192.168.20.130/25")
        self.assertIn("True", report)
        self.assertIn("False", report)

    def test_udp(self):
        # A valid-looking reply from a different port and an old ACK must both be ignored.
        with socket.socket(type=socket.SOCK_DGRAM) as server, socket.socket(type=socket.SOCK_DGRAM) as client:
            server.bind(LOCAL)
            client.bind(LOCAL)
            target = server.getsockname()
            with socket.socket(type=socket.SOCK_DGRAM) as other:
                other.bind(LOCAL)
                other.sendto(b"ACK sample 1", client.getsockname())
            server.sendto(b"ACK sample 0", client.getsockname())
            with self.assertRaises(TimeoutError):
                UDP["exchange"](client, target, 1, timeout=0.1)
            server.sendto(b"ACK sample 2", client.getsockname())
            self.assertEqual(UDP["exchange"](client, target, 2), "ACK sample 2")

    def test_chat(self):
        self.assertTrue(CHAT["ChatServer"].daemon_threads)
        with background(CHAT["ChatServer"](LOCAL, CHAT["Chat"])) as addr:
            with socket.create_connection(addr, 2) as first, first.makefile("rb") as a:
                first.sendall(b"ready\n")
                self.assertEqual(a.readline(), b"ready\n")
                with socket.create_connection(addr, 2) as second, second.makefile("rb") as b:
                    packet = "网络".encode() + b"\nsecond line\n"
                    second.sendall(packet[:2])
                    second.sendall(packet[2:])
                    for stream in (a, b):
                        self.assertEqual(stream.readline() + stream.readline(), packet)
                    second.sendall(b"x" * 1024 + b"\n")
                    self.assertEqual(b.readline(), b"")
                first.sendall(b"still online\n")
                self.assertEqual(a.readline(), b"still online\n")

    def test_http_and_monitor(self):
        with background(ThreadingHTTPServer(LOCAL, WEB["Handler"])) as addr:
            conn = HTTPConnection(*addr, timeout=2)
            with contextlib.closing(conn):
                for path, status, mime in [("/", 200, "text/html"),
                                           ("/style.css", 200, "text/css"),
                                           ("/api?lang=zh", 200, "application/json"),
                                           ("/missing", 404, "text/html")]:
                    conn.request("GET", path)
                    response = conn.getresponse()
                    body = response.read()
                    self.assertEqual(response.status, status)
                    self.assertEqual(response.headers.get_content_type(), mime)
                    self.assertEqual(int(response.getheader("Content-Length")), len(body))
                    if path == "/":
                        self.assertIn(b'href="/style.css"', body)
            def local(host, port, timeout):
                self.assertEqual((host, port), ("127.0.0.1", 9126))
                return HTTPConnection(*addr, timeout=timeout)
            with patch("http.client.HTTPConnection", local), patch("time.sleep"):
                healthy = run("projects/monitor.py")
                missing = run("projects/monitor.py", "/missing")
            self.assertIn("样本数 5，成功 5，失败 0，成功率 100%", healthy)
            self.assertIn("中位数", healthy)
            self.assertIn("样本数 5，成功 0，失败 5，成功率 0%", missing)
            self.assertNotIn("中位数", missing)


if __name__ == "__main__":
    unittest.main(verbosity=2)
