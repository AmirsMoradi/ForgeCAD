import base64
import json
import mimetypes
import os
from pathlib import Path
import subprocess
import sys
import traceback
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from threading import Lock, Thread
from urllib.parse import urlsplit
# Embedded CPython starts from ForgeCAD.exe, outside .venv/Scripts.
if __name__ == '__main__' and '--ide' in sys.argv:
    import site
    site.addsitedir(str(Path(__file__).resolve().parent / '.venv' / 'Lib' / 'site-packages'))

from geometry import build, parameters

DIST = Path(__file__).resolve().parent/'dist'
LOCK = Lock()


class Handler(BaseHTTPRequestHandler):
    def send(self, code, body, mime='text/plain'):
        self.send_response(code)
        self.send_header('Content-Type', mime)
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('Content-Security-Policy', "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'")
        self.end_headers()
        self.wfile.write(body)

    def json(self, code, data):
        self.send(code,json.dumps(data).encode(),'application/json')

    def allowed(self):
        host = '127.0.0.1:' + str(self.server.server_port)
        return self.headers.get('Host') == host and self.headers.get('Origin') in (None,'http://'+host)

    def do_GET(self):
        if not self.allowed():
            return self.send(403,b'Forbidden')
        path = urlsplit(self.path).path
        name = 'index.html' if path=='/' else path[1:]
        if not name or Path(name).name != name or ':' in name or not (DIST/name).is_file():
            return self.send(404,b'Not found')
        mime = {'.js':'text/javascript','.css':'text/css','.woff2':'font/woff2'}.get(Path(name).suffix)
        self.send(200,(DIST/name).read_bytes(),mime or mimetypes.guess_type(name)[0] or 'application/octet-stream')

    def do_POST(self):
        if not self.allowed() or self.path!='/api/build' or self.headers.get_content_type()!='application/json':
            return self.send(403,b'Forbidden')
        try:
            size = int(self.headers.get('Content-Length','0'))
            if not 0<size<=2048:
                return self.send(413,b'Invalid size')
            p = parameters(json.loads(self.rfile.read(size)))
            with LOCK:
                result = build(p)
        except ValueError as exc:
            return self.json(422,dict(error=str(exc)))
        except Exception:
            traceback.print_exc()
            return self.json(500,dict(error='ساخت مدل ناموفق بود. ابعاد را بررسی کن.'))
        self.json(200,{k:base64.b64encode(v).decode() if isinstance(v,bytes) else v for k,v in result.items()})


def desktop(server, url):
    root = DIST.parent
    exe = root / 'node_modules/electron/dist/electron.exe'
    if not exe.is_file():
        raise SystemExit('Electron is missing. Run Setup.cmd, then try again.')
    env = dict(os.environ, FORGECAD_URL=url)
    env.pop('ELECTRON_RUN_AS_NODE', None)
    worker = Thread(target=server.serve_forever, daemon=True)
    worker.start()
    try:
        with subprocess.Popen([str(exe), str(root)], cwd=root, env=env) as window:
            try:
                return window.wait()
            except KeyboardInterrupt:
                window.terminate()
                return window.wait(timeout=8)
    finally:
        server.shutdown()


def main():
    only_server = '--server' in sys.argv
    port = 8765 if only_server and '--ide' not in sys.argv else 0
    with ThreadingHTTPServer(('127.0.0.1', port), Handler) as server:
        url = f'http://127.0.0.1:{server.server_port}/'
        print('ForgeCAD 0.2', url, flush=True)
        if not only_server:
            return desktop(server, url)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == '__main__':
    sys.exit(main())
