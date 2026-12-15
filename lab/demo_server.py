"""Local-only demo server: serves menu JSON and echoes test orders."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlsplit
import json
import os
import threading
import webbrowser

ROOT = Path(__file__).resolve().parent

class DemoHandler(SimpleHTTPRequestHandler):
    def do_POST(self):
        if urlsplit(self.path).path != '/demo-order':
            self.send_error(404)
            return
        try:
            length = int(self.headers.get('Content-Length', '0'))
            if not 0 <= length <= 65536:
                self.send_error(413)
                return
            fields = parse_qs(self.rfile.read(length).decode('utf-8'), keep_blank_values=True)
        except (ValueError, UnicodeError):
            self.send_error(400)
            return
        body = json.dumps({'demo': True, 'message': 'Тестовый заказ принят локальным сервером. Реальный заказ не создан.', 'form': {k: v[0] if len(v) == 1 else v for k, v in fields.items()}}, ensure_ascii=False, indent=2).encode('utf-8')
        self.send_response(200)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

if __name__ == '__main__':
    os.chdir(ROOT)
    with ThreadingHTTPServer(('127.0.0.1', 0), DemoHandler) as server:
        url = f'http://127.0.0.1:{server.server_port}/lunch.html?demo=1'
        print('Local demo:', url, flush=True)
        print('Stop server: Ctrl+C', flush=True)
        if '--no-browser' not in __import__('sys').argv:
            threading.Timer(0.4, lambda: webbrowser.open(url)).start()
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
