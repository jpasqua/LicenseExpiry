import io
import json
import unittest
from unittest.mock import patch
import app


class AppTests(unittest.TestCase):
    def request(self, query):
        result = {}
        def start(status, headers):
            result['status'] = status
        body = b''.join(app.application({'PATH_INFO': '/api/lookup', 'QUERY_STRING': query}, start))
        return result['status'], json.loads(body)

    def test_invalid_input_is_not_forwarded(self):
        with patch('app.lookup') as lookup:
            status, _ = self.request('callsign=..%2Ftest')
        self.assertTrue(status.startswith('400'))
        lookup.assert_not_called()

    def test_normalizes_and_returns_lookup(self):
        with patch('app.lookup', return_value={'callsign': 'W1AW', 'expiration': '2031-02-26'}) as lookup:
            status, data = self.request('callsign=w1aw')
        self.assertTrue(status.startswith('200'))
        lookup.assert_called_once_with('W1AW')
        self.assertEqual(data['expiration'], '2031-02-26')

    def test_provider_response(self):
        payload = {'callsign': 'W1AW', 'expired_date': '2031-02-26', 'status': 'active', 'licensee': {'name': 'Example'}, 'service': 'AM', 'fcc_uls_url': 'https://wireless2.fcc.gov/UlsApp/UlsSearch/license.jsp?licKey=780866'}
        with patch('app.urlopen') as urlopen:
            urlopen.return_value.__enter__.return_value.read.return_value = json.dumps(payload).encode()
            self.assertEqual(app.lookup('W1AW')['expiration'], '2031-02-26')
            self.assertEqual(app.lookup('W1AW')['fcc_url'], payload['fcc_uls_url'])
            payload['fcc_uls_url'] = 'https://example.com/?licKey=780866'
            urlopen.return_value.__enter__.return_value.read.return_value = json.dumps(payload).encode()
            self.assertIsNone(app.lookup('W1AW')['fcc_url'])

    def test_constructs_link_from_license_id(self):
        payload = {'callsign': 'KR4ML', 'license_id': '0005360794'}
        with patch('app.urlopen') as urlopen:
            urlopen.return_value.__enter__.return_value.read.return_value = json.dumps(payload).encode()
            result = app.lookup('KR4ML')
        self.assertEqual(result['fcc_url'], 'https://wireless2.fcc.gov/UlsApp/UlsSearch/license.jsp?licKey=5360794')


if __name__ == '__main__':
    unittest.main()
