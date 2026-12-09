"""Embeddable FCC license expiry lookup, served as a WSGI application."""
import json
import os
from datetime import date
from pathlib import Path
import re
from urllib.error import HTTPError, URLError
from urllib.parse import parse_qs
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parent
CALLSIGN = re.compile(r'[A-Z0-9]{3,10}\Z')


def lookup(call):
    request = Request('https://opencallbook.com/api/v1/licenses/' + call,
                      headers={'Accept': 'application/json', 'User-Agent': 'KR4ML-LicenseExpiry/1.0'})
    with urlopen(request, timeout=10) as response:
        data = json.loads(response.read(262145))
    if not isinstance(data, dict) or data.get('callsign', '').upper() != call:
        raise ValueError('Unexpected lookup response')
    expiry = data.get('expired_date')
    if expiry:
        date.fromisoformat(expiry)
    licensee = data.get('licensee') or {}
    fcc_url = data.get('fcc_uls_url')
    if not isinstance(fcc_url, str) or not re.fullmatch(
            r'https://wireless2\.fcc\.gov/UlsApp/UlsSearch/license\.jsp\?licKey=[0-9]+', fcc_url):
        fcc_url = None
    license_id = data.get('license_id')
    if not isinstance(license_id, str) or not re.fullmatch(r'[0-9]{1,12}', license_id) or int(license_id) == 0:
        license_id = None
    if not fcc_url and license_id:
        fcc_url = 'https://wireless2.fcc.gov/UlsApp/UlsSearch/license.jsp?licKey=' + str(int(license_id))
    return {'callsign': call, 'name': licensee.get('name', ''), 'status': data.get('status', ''),
            'expiration': expiry, 'service': data.get('service', ''), 'fcc_url': fcc_url}


def application(environ, start_response):
    path = environ.get('PATH_INFO', '/')
    if not path and environ.get('SCRIPT_NAME'):
        start_response('302 Found', [('Location', environ['SCRIPT_NAME'] + '/'), ('Content-Length', '0')])
        return [b'']
    status, content_type = '200 OK', 'text/html; charset=utf-8'
    try:
        if path in ('', '/'):
            body = (ROOT / 'templates/index.html').read_bytes()
        elif path in ('/static/app.js', '/static/style.css'):
            body = (ROOT / path.lstrip('/')).read_bytes()
            content_type = 'text/javascript; charset=utf-8' if path.endswith('.js') else 'text/css; charset=utf-8'
        elif path == '/api/lookup':
            content_type = 'application/json; charset=utf-8'
            call = parse_qs(environ.get('QUERY_STRING', '')).get('callsign', [''])[0].strip().upper()
            if not CALLSIGN.fullmatch(call):
                status, result = '400 Bad Request', {'error': 'Enter a valid call sign using letters and numbers.'}
            else:
                try:
                    result = lookup(call)
                except HTTPError as exc:
                    status = '404 Not Found' if exc.code == 404 else '503 Service Unavailable'
                    result = {'error': 'No license found for that call sign.' if exc.code == 404 else 'Lookup is temporarily unavailable. Please try again later.'}
                except (URLError, OSError, ValueError, TypeError, KeyError, json.JSONDecodeError):
                    status, result = '503 Service Unavailable', {'error': 'Lookup is temporarily unavailable. Please try again later.'}
            body = json.dumps(result).encode()
        else:
            status, content_type, body = '404 Not Found', 'text/plain; charset=utf-8', b'Not found.'
    except OSError:
        status, content_type, body = '500 Internal Server Error', 'text/plain; charset=utf-8', b'Resource unavailable.'
    start_response(status, [('Content-Type', content_type), ('Content-Length', str(len(body))),
                            ('Cache-Control', 'no-store'), ('X-Content-Type-Options', 'nosniff')])
    return [body]


if __name__ == '__main__':
    from wsgiref.simple_server import make_server
    port = int(os.environ.get('PORT', '8000'))
    with make_server('127.0.0.1', port, application) as server:
        print(f'License lookup running at http://127.0.0.1:{port}/', flush=True)
        server.serve_forever()
