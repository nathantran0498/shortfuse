"""Optional local launcher for the downloaded QUARTERS playtest (Python 3.8+)."""
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
import webbrowser

if __name__ == '__main__':
    web = Path(__file__).resolve().parent/'web'
    if not (web/'index.html').is_file():
        raise SystemExit('Extract the QUARTERS folder before launching.')
    handler = partial(SimpleHTTPRequestHandler, directory=str(web))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server:
        url = f'http://127.0.0.1:{server.server_port}/'
        print('QUARTERS   ', url, '  |  Ctrl+C to stop', flush=True)
        webbrowser.open(url)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
