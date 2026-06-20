import os
import pytest
import requests

BASE_URL = (os.environ.get('EXPO_PUBLIC_BACKEND_URL') or os.environ.get('EXPO_BACKEND_URL', '')).rstrip('/')

@pytest.fixture(scope='session')
def base_url():
    assert BASE_URL, 'EXPO_PUBLIC_BACKEND_URL not configured'
    return BASE_URL

@pytest.fixture(scope='session')
def api_client():
    s = requests.Session()
    s.headers.update({'Content-Type': 'application/json'})
    return s

@pytest.fixture(scope='session')
def auth_token(api_client, base_url):
    r = api_client.post(f'{base_url}/api/auth/login', json={'username': 'admin', 'password': 'admin123'})
    assert r.status_code == 200, f'login failed: {r.status_code} {r.text}'
    return r.json()['access_token']

@pytest.fixture(scope='session')
def auth_headers(auth_token):
    return {'Authorization': f'Bearer {auth_token}', 'Content-Type': 'application/json'}
