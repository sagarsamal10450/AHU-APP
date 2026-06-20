import os
import pytest

# ---------- Auth ----------
class TestAuth:
    def test_login_success(self, api_client, base_url):
        r = api_client.post(f'{base_url}/api/auth/login', json={'username': 'admin', 'password': 'admin123'})
        assert r.status_code == 200
        d = r.json()
        assert 'access_token' in d and d['user']['username'] == 'admin'
        assert d['user']['role'] == 'Administrator'

    def test_login_bad_password(self, api_client, base_url):
        r = api_client.post(f'{base_url}/api/auth/login', json={'username': 'admin', 'password': 'wrong'})
        assert r.status_code == 401

    def test_me_authenticated(self, api_client, base_url, auth_headers):
        r = api_client.get(f'{base_url}/api/auth/me', headers=auth_headers)
        assert r.status_code == 200
        assert r.json()['username'] == 'admin'

    def test_unauthorized_kpis(self, api_client, base_url):
        r = api_client.get(f'{base_url}/api/dashboard/kpis')
        assert r.status_code in (401, 403)

    def test_unauthorized_ahus(self, api_client, base_url):
        r = api_client.get(f'{base_url}/api/ahus')
        assert r.status_code in (401, 403)


# ---------- Dashboard ----------
class TestDashboard:
    def test_kpis(self, api_client, base_url, auth_headers):
        r = api_client.get(f'{base_url}/api/dashboard/kpis', headers=auth_headers)
        assert r.status_code == 200
        d = r.json()
        for k in ['total_ahus','running_ahus','critical_ahus','energy_today','total_power','total_fans']:
            assert k in d, f'missing {k}'
        assert d['total_ahus'] == 8
        assert d['critical_ahus'] >= 1

    def test_energy_trend(self, api_client, base_url, auth_headers):
        r = api_client.get(f'{base_url}/api/dashboard/energy-trend', headers=auth_headers)
        assert r.status_code == 200
        s = r.json()['series']
        assert isinstance(s, list) and len(s) == 24
        assert 'hour' in s[0] and 'value' in s[0]

    def test_area_dp(self, api_client, base_url, auth_headers):
        r = api_client.get(f'{base_url}/api/dashboard/area-dp', headers=auth_headers)
        assert r.status_code == 200
        s = r.json()['series']
        assert isinstance(s, list) and len(s) > 0


# ---------- AHUs ----------
class TestAHUs:
    def test_list_ahus(self, api_client, base_url, auth_headers):
        r = api_client.get(f'{base_url}/api/ahus', headers=auth_headers)
        assert r.status_code == 200
        ahus = r.json()
        assert len(ahus) == 8
        ids = [a['id'] for a in ahus]
        assert 'AHU-01' in ids and 'AHU-07' in ids

    def test_filter_critical(self, api_client, base_url, auth_headers):
        r = api_client.get(f'{base_url}/api/ahus?status=critical', headers=auth_headers)
        assert r.status_code == 200
        ahus = r.json()
        assert len(ahus) >= 1
        assert all(a['status'] == 'critical' for a in ahus)

    def test_get_ahu_by_id(self, api_client, base_url, auth_headers):
        r = api_client.get(f'{base_url}/api/ahus/AHU-01', headers=auth_headers)
        assert r.status_code == 200
        assert r.json()['id'] == 'AHU-01'

    def test_get_ahu_404(self, api_client, base_url, auth_headers):
        r = api_client.get(f'{base_url}/api/ahus/AHU-999', headers=auth_headers)
        assert r.status_code == 404

    def test_ahu_trend(self, api_client, base_url, auth_headers):
        r = api_client.get(f'{base_url}/api/ahus/AHU-01/trend', headers=auth_headers)
        assert r.status_code == 200
        d = r.json()
        for k in ['rpm', 'temperature', 'power']:
            assert k in d and isinstance(d[k], list) and len(d[k]) == 24


# ---------- Fans ----------
class TestFans:
    def test_list_fans(self, api_client, base_url, auth_headers):
        r = api_client.get(f'{base_url}/api/fans', headers=auth_headers)
        assert r.status_code == 200
        fans = r.json()
        assert len(fans) == 6
        for f in fans:
            for k in ['vibration_x', 'vibration_y', 'vibration_z']:
                assert k in f


# ---------- Alarms ----------
class TestAlarms:
    def test_list_alarms_sorted_desc(self, api_client, base_url, auth_headers):
        r = api_client.get(f'{base_url}/api/alarms', headers=auth_headers)
        assert r.status_code == 200
        alarms = r.json()
        assert len(alarms) == 8
        ts = [a['timestamp'] for a in alarms]
        assert ts == sorted(ts, reverse=True)

    def test_acknowledge_alarm(self, api_client, base_url, auth_headers):
        alarms = api_client.get(f'{base_url}/api/alarms', headers=auth_headers).json()
        target = next((a for a in alarms if not a['acknowledged']), None)
        assert target is not None
        r = api_client.post(f'{base_url}/api/alarms/{target["id"]}/acknowledge', headers=auth_headers)
        assert r.status_code == 200
        # verify persistence
        after = api_client.get(f'{base_url}/api/alarms', headers=auth_headers).json()
        match = next(a for a in after if a['id'] == target['id'])
        assert match['acknowledged'] is True

    def test_whatsapp_alarm_logged(self, api_client, base_url, auth_headers):
        alarms = api_client.get(f'{base_url}/api/alarms', headers=auth_headers).json()
        target = alarms[0]
        r = api_client.post(
            f'{base_url}/api/alarms/{target["id"]}/whatsapp',
            json={'phone': '+919876543210', 'alarm_id': target['id']},
            headers=auth_headers,
        )
        assert r.status_code == 200
        d = r.json()
        assert d['status'] == 'logged'
        body = d['body']
        assert target['severity'].upper() in body
        assert target['asset_id'] in body
        assert target['title'] in body

    def test_whatsapp_404(self, api_client, base_url, auth_headers):
        r = api_client.post(
            f'{base_url}/api/alarms/bogus-id/whatsapp',
            json={'phone': '+919876543210', 'alarm_id': 'bogus-id'},
            headers=auth_headers,
        )
        assert r.status_code == 404


# ---------- Settings ----------
class TestSettings:
    def test_get_settings(self, api_client, base_url, auth_headers):
        r = api_client.get(f'{base_url}/api/settings', headers=auth_headers)
        assert r.status_code == 200
        d = r.json()
        assert 'whatsapp_enabled' in d and 'whatsapp_phone' in d

    def test_put_settings_persists(self, api_client, base_url, auth_headers):
        current = api_client.get(f'{base_url}/api/settings', headers=auth_headers).json()
        new = dict(current)
        new['whatsapp_phone'] = '+919999988888'
        new['auto_refresh_seconds'] = 15
        r = api_client.put(f'{base_url}/api/settings', json=new, headers=auth_headers)
        assert r.status_code == 200
        again = api_client.get(f'{base_url}/api/settings', headers=auth_headers).json()
        assert again['whatsapp_phone'] == '+919999988888'
        assert again['auto_refresh_seconds'] == 15
        # restore
        api_client.put(f'{base_url}/api/settings', json=current, headers=auth_headers)
