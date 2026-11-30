"""Deployment regression: use real Node and Nginx, never real account credentials."""
import importlib.util
import json
import os
from pathlib import Path
import shutil
import socket
import subprocess
import tempfile
import time
import unittest
from unittest import mock
from types import SimpleNamespace
import urllib.request
import urllib.error

ROOT = Path(__file__).resolve().parents[2]
DEPLOY = ROOT / 'server' / 'deploy.py'


def load_deploy():
    spec = importlib.util.spec_from_file_location('deploy', DEPLOY)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def free_port():
    with socket.socket() as sock:
        sock.bind(('127.0.0.1', 0))
        return sock.getsockname()[1]


class DeploymentTest(unittest.TestCase):
    def test_runtime_packaged_with_deployment_entry(self):
        self.assertTrue(DEPLOY.is_file(), 'Static-only release omits install-auth deployment')

    @unittest.skipUnless(DEPLOY.exists(), 'Deployment entry not implemented yet')
    def test_only_matching_https_vhost_is_changed_and_repeat_is_idempotent(self):
        deploy = load_deploy()
        config = '''server { listen 80; server_name web.example.com; return 301 https://web.example.com; }
server { listen 443 ssl; server_name web.example.com; location /api/ { return 200; } }
server { listen 443 ssl; server_name other.example.com; location / { return 200; } }
'''
        updated = deploy.configure_nginx(config, 'web.example.com', 16209)
        self.assertEqual(updated.count('location ^~ /__install-auth-api/'), 1)
        self.assertEqual(updated.splitlines()[0], config.splitlines()[0])
        self.assertIn('location /api/ { return 200; }', updated)
        self.assertIn(config.splitlines()[2], updated)
        self.assertEqual(deploy.configure_nginx(updated, 'web.example.com', 16209), updated)
        with self.assertRaises(ValueError):
            deploy.configure_nginx(config, 'missing.example.com', 16209)
        with self.assertRaises(ValueError):
            deploy.configure_nginx(config + config, 'web.example.com', 16209)

    def test_https_failure_restores_previous_release_unit_and_vhost(self):
        deploy = load_deploy()
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            app = root / 'app'
            app.mkdir()
            old = app / 'old-release'
            old.mkdir()
            (app / 'current').symlink_to(old)
            vhost = root / 'vhost.conf'
            original = 'server { listen 443 ssl; server_name web.example.com; location / { return 200; } }'
            vhost.write_text(original)
            service = root / 'auth.service'
            service.write_text('old unit')
            args = SimpleNamespace(origin='https://web.example.com', node='/usr/bin/node',
                                   vhost=str(vhost), nginx='/usr/sbin/nginx', root=str(app), port=16209)
            commands = []
            def run(command, **kwargs):
                commands.append(list(command))
                return SimpleNamespace(returncode=0)
            def paths(value):
                return service if str(value) == '/etc/systemd/system/ddnsto-install-auth.service' else Path(value)
            def smoke(base, origin, local_tls=False):
                if local_tls:
                    raise RuntimeError('HTTPS route rejected')
            with mock.patch.object(deploy, 'Path', side_effect=paths), \
                    mock.patch.object(deploy.os, 'geteuid', return_value=0), \
                    mock.patch.object(deploy.subprocess, 'check_output', return_value='24.14.0'), \
                    mock.patch.object(deploy.subprocess, 'run', side_effect=run), \
                    mock.patch.object(deploy, 'smoke', side_effect=smoke), \
                    mock.patch.object(deploy.time, 'sleep'):
                with self.assertRaisesRegex(RuntimeError, 'HTTPS route rejected'):
                    deploy.deploy(args)
            self.assertEqual(vhost.read_text(), original)
            self.assertEqual(service.read_text(), 'old unit')
            self.assertEqual((app / 'current').resolve(), old)
            self.assertEqual(commands.count(['systemctl', 'restart', 'ddnsto-install-auth']), 2)
            self.assertEqual(commands.count(['/usr/sbin/nginx', '-s', 'reload']), 2)
            self.assertNotIn(['systemctl', 'disable', 'ddnsto-install-auth'], commands)

    @unittest.skipUnless(shutil.which('nginx'), 'nginx is required for ingress regression')
    def test_real_ingress_creates_isolated_sessions_and_preserves_console_route(self):
        port, backend, tls_port = free_port(), free_port(), free_port()
        origin = 'https://web.example.com'
        # Before the fix this reproduces the deployed static-only route (HTTP 405).
        location = load_deploy().nginx_location(backend) if DEPLOY.exists() else ''
        with tempfile.TemporaryDirectory() as folder:
            tmp = Path(folder)
            tmp.chmod(0o755)
            (tmp / 'index.html').write_text('homepage')
            subprocess.run(['openssl', 'req', '-x509', '-newkey', 'rsa:2048', '-nodes',
                            '-keyout', str(tmp / 'key.pem'), '-out', str(tmp / 'cert.pem'),
                            '-days', '1', '-subj', '/CN=web.example.com',
                            '-addext', 'subjectAltName=DNS:web.example.com'],
                           check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            conf = tmp / 'nginx.conf'
            conf.write_text('''pid %s/nginx.pid;
error_log %s/error.log;
events {}
http { access_log off; server { listen 127.0.0.1:%s; listen 127.0.0.1:%s ssl;
ssl_certificate %s/cert.pem; ssl_certificate_key %s/key.pem; root %s;
location /api/ { return 200 'console unchanged'; }
%s
location / { try_files $uri /index.html; }
} }
''' % (tmp, tmp, port, tls_port, tmp, tmp, tmp, location))
            env = dict(os.environ, INSTALL_AUTH_ORIGIN=origin, INSTALL_AUTH_PORT=str(backend))
            node = subprocess.Popen(['node', str(ROOT / 'server/start.mjs')], env=env,
                                    stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
            nginx = subprocess.Popen(['nginx', '-p', folder, '-c', str(conf), '-g', 'daemon off;'],
                                     stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
            try:
                def request(action, session=None, request_origin=origin):
                    headers = {'Content-Type': 'application/json', 'X-Install-Request': '1',
                               'Origin': request_origin, 'Cookie': 'sessionid=console-fixture'}
                    if session:
                        headers['X-Install-Session'] = session
                    req = urllib.request.Request('http://127.0.0.1:%s/__install-auth-api/%s' % (port, action),
                                                 data=b'{}', headers=headers)
                    try:
                        return urllib.request.urlopen(req, timeout=3)
                    except urllib.error.HTTPError as error:
                        return error
                for _ in range(60):
                    try:
                        with socket.create_connection(('127.0.0.1', backend), timeout=.1):
                            pass
                        with socket.create_connection(('127.0.0.1', port), timeout=.1):
                            break
                    except OSError:
                        time.sleep(.05)
                with mock.patch.dict(os.environ, SSL_CERT_FILE=str(tmp / 'cert.pem')):
                    load_deploy().smoke('https://web.example.com:' + str(tls_port), origin, local_tls=True)
                with request('create') as first:
                    self.assertEqual(first.status, 200, 'Dedicated install-auth route is missing or broken')
                    self.assertIsNone(first.headers.get('Set-Cookie'))
                    self.assertEqual(first.headers.get('Cache-Control'), 'no-store')
                    a = json.load(first)['id']
                with request('create') as second:
                    b = json.load(second)['id']
                self.assertNotEqual(a, b)
                with request('create', request_origin='https://wrong.example.com') as rejected:
                    self.assertEqual(rejected.status, 403)
                with request('close', a) as closed:
                    self.assertEqual(closed.status, 200)
                with request('status', a) as expired:
                    self.assertEqual(expired.status, 410)
                with request('close', b):
                    pass
                with urllib.request.urlopen('http://127.0.0.1:%s/api/profile/' % port) as console:
                    self.assertEqual(console.read(), b'console unchanged')
            finally:
                for process in (nginx, node):
                    process.terminate()
                    process.communicate(timeout=5)


if __name__ == '__main__':
    unittest.main()
