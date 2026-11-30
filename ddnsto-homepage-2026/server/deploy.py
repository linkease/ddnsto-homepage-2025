#!/usr/bin/env python3
"""Install the isolated auth service on the Nginx host; rollback on failure."""
import argparse
from datetime import datetime, timezone
import json
import http.client
import socket
import ssl
import os
from pathlib import Path
import re
import shutil
import subprocess
import tempfile
import time
import urllib.request
import urllib.parse

BEGIN = '# BEGIN DDNSTO INSTALL AUTH (managed)'
END = '# END DDNSTO INSTALL AUTH (managed)'


def nginx_location(port):
    return '''%s
    location ^~ /__install-auth-api/ {
        proxy_pass http://127.0.0.1:%d;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header Origin $http_origin;
        proxy_set_header X-Install-Request $http_x_install_request;
        proxy_set_header X-Install-Session $http_x_install_session;
        proxy_set_header Cookie "";
        proxy_hide_header Set-Cookie;
        client_max_body_size 8k;
        proxy_connect_timeout 5s;
        proxy_read_timeout 60s;
        proxy_cache off;
        proxy_buffering off;
        access_log off;
    }
    %s''' % (BEGIN, port, END)


def configure_nginx(config, hostname, port):
    # Ignore quoted braces and comments when finding top-level server blocks.
    tokens = list(re.finditer(r'#[^\n]*|"(?:\\.|[^"\\])*"|\'(?:\\.|[^\'\\])*\'|[{};]|[^\s{};#"\']+', config))
    stack, blocks, previous = [], [], None
    for token in tokens:
        value = token.group()
        if value.startswith('#'):
            continue
        if value == '{':
            stack.append((previous.group() if previous else '', token.end()))
        elif value == '}':
            if not stack:
                raise ValueError('Unbalanced Nginx configuration')
            name, start = stack.pop()
            if name == 'server':
                content = config[start:token.start()]
                names = re.findall(r'\bserver_name\s+([^;]+);', content)
                ssl = re.search(r'\blisten\s+[^;]*\bssl\b[^;]*;', content)
                if ssl and any(hostname in namespec.split() for namespec in names):
                    blocks.append((start, token.start(), content))
        previous = token
    if stack or len(blocks) != 1:
        raise ValueError('Expected exactly one matching HTTPS server block')
    start, end, content = blocks[0]
    managed = re.compile(re.escape(BEGIN) + r'.*?' + re.escape(END), re.S)
    if content.count(BEGIN) != content.count(END) or content.count(BEGIN) > 1:
        raise ValueError('Invalid managed Nginx block')
    unmanaged = managed.sub('', content)
    if '/__install-auth-api/' in unmanaged:
        raise ValueError('Existing unmanaged install-auth route; reconcile it before deployment')
    if BEGIN in content:
        content = managed.sub(lambda _: nginx_location(port), content)
    else:
        content = '\n    ' + nginx_location(port) + '\n' + content
    return config[:start] + content + config[end:]


def write_atomic(path, content, mode=0o644):
    with tempfile.NamedTemporaryFile(dir=str(path.parent), delete=False) as handle:
        name = handle.name
        handle.write(content)
    os.chmod(name, mode)
    os.replace(name, path)


def smoke(base, origin, local_tls=False):
    session = None
    class LocalTLSConnection(http.client.HTTPSConnection):
        def connect(self):
            self.sock = socket.create_connection(('127.0.0.1', self.port), self.timeout)
            self.sock = ssl.create_default_context().wrap_socket(self.sock, server_hostname=self.host)
    class LocalTLSHandler(urllib.request.HTTPSHandler):
        def https_open(self, req):
            return self.do_open(LocalTLSConnection, req)
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}), LocalTLSHandler()) if local_tls else urllib.request.build_opener()
    def request(action):
        headers = {'Content-Type': 'application/json', 'Origin': origin, 'X-Install-Request': '1'}
        if session:
            headers['X-Install-Session'] = session
        req = urllib.request.Request(base + '/__install-auth-api/' + action, data=b'{}', headers=headers)
        with opener.open(req, timeout=8) as response:
            if response.status != 200 or response.headers.get('Set-Cookie'):
                raise RuntimeError('Unexpected auth response')
            if response.headers.get('Cache-Control') != 'no-store':
                raise RuntimeError('Auth response must not be cached')
            return json.load(response)
    session = request('create').get('id')
    if not isinstance(session, str) or not re.fullmatch('[a-f0-9]{64}', session):
        raise RuntimeError('Invalid auth create response')
    try:
        request('close')
    finally:
        session = None


def deploy(args):
    if os.geteuid() != 0:
        raise ValueError('Run on the Nginx host as root (or sudo)')
    parsed = urllib.parse.urlsplit(args.origin)
    if (parsed.scheme != 'https' or not parsed.hostname or parsed.path or parsed.query
            or parsed.fragment or parsed.username or parsed.password
            or not re.fullmatch(r'https://[A-Za-z0-9.-]+(?::[0-9]+)?', args.origin)):
        raise ValueError('origin must be a bare public HTTPS origin')
    for value in (args.node, args.root, args.vhost, args.nginx):
        if not re.fullmatch(r'/[A-Za-z0-9_./-]+', value):
            raise ValueError('Deployment paths must be absolute, without shell metacharacters')
    if not 1024 <= args.port <= 65535:
        raise ValueError('port must be between 1024 and 65535')
    version = subprocess.check_output([args.node, '-p', 'process.versions.node'], text=True).strip()
    if tuple(map(int, version.split('.'))) < (22, 23, 4):
        raise ValueError('Node >=22.23.4 is required on the server')
    source = Path(__file__).resolve().parent
    for name in ('start.mjs', 'install-auth.mjs'):
        if not (source / name).is_file():
            raise ValueError('Missing runtime file: ' + name)
    vhost = Path(args.vhost).resolve(strict=True)
    old_vhost = vhost.read_bytes()
    new_vhost = configure_nginx(old_vhost.decode(), parsed.hostname, args.port).encode()
    run = lambda *command: subprocess.run(command, check=True)
    run(args.nginx, '-t')
    root = Path(args.root)
    root.mkdir(parents=True, exist_ok=True, mode=0o755)
    current = root / 'current'
    if current.exists() and not current.is_symlink():
        raise ValueError('current must be a managed release symlink')
    old_current = os.readlink(current) if current.is_symlink() else None
    service = Path('/etc/systemd/system/ddnsto-install-auth.service')
    old_service = service.read_bytes() if service.exists() else None
    # Keep an on-disk backup so an operator can roll back after successful deployment.
    backup = Path(tempfile.mkdtemp(prefix='backup-', dir=str(root)))
    (backup / 'nginx.conf').write_bytes(old_vhost)
    if old_service is not None:
        (backup / 'ddnsto-install-auth.service').write_bytes(old_service)
    (backup / 'previous-release').write_text(old_current or '')
    release = Path(tempfile.mkdtemp(prefix='release-' + datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%S') + '-', dir=str(root)))
    release.chmod(0o755)
    for name in ('start.mjs', 'install-auth.mjs'):
        shutil.copyfile(source / name, release / name)
        (release / name).chmod(0o644)
    unit = '''[Unit]
Description=DDNSTO isolated installation QR authentication
Wants=network-online.target
After=network-online.target

[Service]
Type=simple
DynamicUser=yes
WorkingDirectory=%s/current
ExecStart=%s %s/current/start.mjs
Environment=INSTALL_AUTH_ORIGIN=%s
Environment=INSTALL_AUTH_PORT=%d
Restart=on-failure
RestartSec=3
NoNewPrivileges=yes
PrivateTmp=yes
ProtectSystem=strict
ProtectHome=yes
UMask=0077

[Install]
WantedBy=multi-user.target
''' % (root, args.node, root, args.origin, args.port)
    was_active = subprocess.run(['systemctl', 'is-active', '--quiet', 'ddnsto-install-auth']).returncode == 0
    was_enabled = subprocess.run(['systemctl', 'is-enabled', '--quiet', 'ddnsto-install-auth']).returncode == 0
    def switch(target):
        link = root / 'current.next'
        link.unlink(missing_ok=True)
        link.symlink_to(target)
        os.replace(link, current)
    try:
        write_atomic(vhost, new_vhost, vhost.stat().st_mode & 0o777)
        run(args.nginx, '-t')
        switch(str(release))
        write_atomic(service, unit.encode())
        run('systemctl', 'daemon-reload')
        run('systemctl', 'restart', 'ddnsto-install-auth')
        for attempt in range(20):
            try:
                smoke('http://127.0.0.1:' + str(args.port), args.origin)
                break
            except Exception:
                if attempt == 19:
                    raise
                time.sleep(.25)
        run(args.nginx, '-s', 'reload')
        # Verify this host's real HTTPS vhost, including its certificate and route.
        for attempt in range(10):
            try:
                smoke(args.origin, args.origin, local_tls=True)
                break
            except Exception:
                if attempt == 9:
                    raise
                time.sleep(.25)
        run('systemctl', 'enable', 'ddnsto-install-auth')
        print('install-auth deployed; local and HTTPS create/close passed; backup=' + str(backup))
    except Exception:
        write_atomic(vhost, old_vhost, vhost.stat().st_mode & 0o777)
        if old_current is not None:
            switch(old_current)
        else:
            current.unlink(missing_ok=True)
        if old_service is not None:
            write_atomic(service, old_service)
        else:
            service.unlink(missing_ok=True)
        # Best-effort recovery must not hide the original failure.
        subprocess.run(['systemctl', 'daemon-reload'])
        subprocess.run(['systemctl', 'restart' if was_active else 'stop', 'ddnsto-install-auth'])
        if not was_enabled:
            subprocess.run(['systemctl', 'disable', 'ddnsto-install-auth'])
        subprocess.run([args.nginx, '-t'])
        subprocess.run([args.nginx, '-s', 'reload'])
        raise


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--origin', required=True)
    parser.add_argument('--check', action='store_true', help='Check public create/close without deploying')
    parser.add_argument('--node', help='System-accessible Node >=22.23.4 absolute path')
    parser.add_argument('--vhost', help='Existing HTTPS vhost file on this host')
    parser.add_argument('--nginx', default='/usr/sbin/nginx')
    parser.add_argument('--root', default='/opt/ddnsto-install-auth')
    parser.add_argument('--port', type=int, default=16209)
    args = parser.parse_args()
    if args.check:
        smoke(args.origin, args.origin)
        print('install-auth HTTPS create/close passed')
    else:
        if not args.node or not args.vhost:
            parser.error('--node and --vhost are required for deployment')
        deploy(args)


if __name__ == '__main__':
    main()
