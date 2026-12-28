#!/usr/bin/env python3
"""Serve Lunaria's portable game and a two-seat relay on a private LAN."""

import argparse
import collections
import errno
import json
import math
import os
import re
import secrets
import shutil
import socket
import threading
import time
from dataclasses import dataclass, field
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

HTML = 'Lunaria-Arcade.html'
PORT = 8765
MAX_ROOMS, MAX_THREADS = 24, 88
MAX_DATA, MAX_REQUEST = 16384, 18432
MAX_QUEUE_COUNT, MAX_QUEUE_BYTES = 120, 256 * 1024
WAIT_ROOM, QUIET_SEAT, TOMBSTONE, LONG_POLL = 1800, 240, 30, 10
ID_RE = re.compile(r'[A-Za-z0-9_-]{22,64}\Z')
CODE_RE = re.compile(r'[0-9]{6}\Z')
ACTIONS = {'create', 'join', 'poll', 'send', 'leave'}


class ApiError(Exception):
    def __init__(self, status, code):
        super().__init__(code)
        self.status, self.code = status, code


def require(condition, code='protocol-error', status=400):
    if not condition:
        raise ApiError(status, code)


def ident(value):
    return isinstance(value, str) and ID_RE.fullmatch(value) is not None


def sequence(value):
    return type(value) is int and 0 <= value <= 9007199254740991


def valid_data(root):
    if type(root) is not dict:
        return False
    stack, nodes = [(root, 0)], 0
    while stack:
        value, depth = stack.pop()
        nodes += 1
        if depth > 14 or nodes > 2500:
            return False
        if isinstance(value, dict):
            if any(k in ('__proto__', 'constructor', 'prototype') for k in value):
                return False
            stack.extend((v, depth + 1) for v in value.values())
        elif isinstance(value, list):
            if len(value) > 1200:
                return False
            stack.extend((v, depth + 1) for v in value)
        elif type(value) in (int, float):
            try:
                if not math.isfinite(value):
                    return False
            except OverflowError:
                return False
    return True


@dataclass
class Seat:
    request: str
    token: str = field(default_factory=lambda: secrets.token_urlsafe(24))
    seen: float = field(default_factory=time.monotonic)
    sent: int = 0
    ack: int = 0
    inbox: collections.deque = field(default_factory=collections.deque)
    size: int = 0
    polling: bool = False


@dataclass
class Room:
    code: str
    host: Seat
    created: float = field(default_factory=time.monotonic)
    guest: Seat = None
    closed: float = None
    reason: str = 'disconnected'


class Rooms:
    def __init__(self):
        self.rooms = {}
        self.changed = threading.Condition()
        self.bad_joins = {}

    def _close(self, room, reason):
        if room.closed is None:
            room.closed, room.reason = time.monotonic(), reason
            for seat in (room.host, room.guest):
                if seat:
                    seat.inbox.clear()
                    seat.size = 0
            self.changed.notify_all()

    def _sweep(self, now):
        for code, room in list(self.rooms.items()):
            if room.closed is not None:
                if now - room.closed > TOMBSTONE:
                    del self.rooms[code]
                continue
            if not room.guest and now - room.created > WAIT_ROOM:
                self._close(room, 'connection-timeout')
            elif any(now - seat.seen > QUIET_SEAT for seat in (room.host, room.guest) if seat):
                self._close(room, 'disconnected')
        for ip, (_, since) in list(self.bad_joins.items()):
            if now - since > 60:
                del self.bad_joins[ip]

    def _session(self, room, payload):
        token = payload.get('token')
        require(ident(token), 'room-unavailable', 404)
        for seat, role in [(room.host, 'host'), (room.guest, 'guest')]:
            if seat and secrets.compare_digest(seat.token, token):
                return seat, role
        raise ApiError(404, 'room-unavailable')

    @staticmethod
    def _granted(room, seat, role):
        return {'code': room.code, 'role': role, 'token': seat.token}

    def handle(self, action, payload, ip):
        with self.changed:
            now = time.monotonic()
            self._sweep(now)
            if action == 'create':
                key = payload.get('request')
                require(ident(key))
                for room in self.rooms.values():
                    if room.closed is None and secrets.compare_digest(key, room.host.request):
                        room.host.seen = now
                        return self._granted(room, room.host, 'host')
                require(sum(r.closed is None for r in self.rooms.values()) < MAX_ROOMS, 'room-limit', 503)
                # Reuse capacity occupied by recent closed rooms under load.
                if len(self.rooms) >= 2 * MAX_ROOMS:
                    for dead in list(self.rooms.values()):
                        if dead.closed is not None:
                            del self.rooms[dead.code]
                while True:
                    code = f'{secrets.randbelow(1000000):06d}'
                    if code not in self.rooms:
                        break
                room = Room(code=code, host=Seat(key))
                self.rooms[code] = room
                return self._granted(room, room.host, 'host')

            code = payload.get('code')
            require(isinstance(code, str) and CODE_RE.fullmatch(code), 'invalid-code')
            room = self.rooms.get(code)
            if action == 'join':
                key = payload.get('request')
                require(ident(key))
                count, since = self.bad_joins.get(ip, (0, now))
                require(count < 18, 'rate-limited', 429)
                if room is None or room.closed is not None:
                    if len(self.bad_joins) < 250 or ip in self.bad_joins:
                        self.bad_joins[ip] = (count + 1, since)
                    raise ApiError(404, 'room-unavailable')
                if room.guest:
                    require(secrets.compare_digest(key, room.guest.request), 'room-full', 409)
                else:
                    require(not secrets.compare_digest(key, room.host.request), 'protocol-error', 409)
                    room.guest = Seat(key)
                    self.changed.notify_all()
                room.guest.seen = now
                return self._granted(room, room.guest, 'guest')

            require(room is not None, 'room-unavailable', 404)
            seat, role = self._session(room, payload)
            if action == 'leave':
                self._close(room, 'disconnected')
                return {'ok': True}
            if room.closed is not None:
                return {'closed': True, 'reason': room.reason}
            seat.seen = now
            other = room.guest if role == 'host' else room.host

            if action == 'send':
                n, data = payload.get('n'), payload.get('data')
                require(sequence(n) and n > 0 and valid_data(data))
                if n <= seat.sent:
                    return {'ack': n}
                require(other is not None and n == seat.sent + 1, 'protocol-error', 409)
                try:
                    size = len(json.dumps(data, separators=(',', ':'), ensure_ascii=False, allow_nan=False).encode())
                except (UnicodeError, ValueError):
                    raise ApiError(400, 'protocol-error') from None
                require(size <= MAX_DATA, 'message-too-large', 413)
                require(len(other.inbox) < MAX_QUEUE_COUNT and other.size + size <= MAX_QUEUE_BYTES, 'backpressure', 429)
                other.inbox.append((n, data, size))
                other.size += size
                seat.sent = n
                self.changed.notify_all()
                return {'ack': n}

            require(action == 'poll')
            after = payload.get('after')
            require(sequence(after) and after <= (other.sent if other else 0))
            require(not seat.polling, 'poll-pending', 409)
            if after > seat.ack:
                seat.ack = after
                while seat.inbox and seat.inbox[0][0] <= after:
                    seat.size -= seat.inbox.popleft()[2]
            # Only the client knows whether it has already observed the join.
            # A host polling before join is released even if there is no message.
            knows_open = payload.get('opened', False)
            require(type(knows_open) is bool)
            def ready():
                return room.closed is not None or bool(seat.inbox) or (room.guest is not None and not knows_open)
            seat.polling = True
            try:
                self.changed.wait_for(ready, LONG_POLL)
                if room.closed is not None:
                    return {'closed': True, 'reason': room.reason}
                messages, count = [], 0
                for n, data, size in seat.inbox:
                    if n > after:
                        messages.append({'n': n, 'data': data})
                        count += size
                        if len(messages) >= 24 or count >= 48 * 1024:
                            break
                return {'open': room.guest is not None, 'events': messages}
            finally:
                seat.polling = False


class Server(ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = True
    request_queue_size = MAX_THREADS

    def __init__(self, address, app):
        self.app = app
        self.rooms = Rooms()
        self.slots = threading.BoundedSemaphore(MAX_THREADS)
        super().__init__(address, Handler)

    def process_request(self, request, address):
        if not self.slots.acquire(False):
            try:
                request.sendall(b'HTTP/1.0 503 Service Unavailable\r\nContent-Length: 0\r\n\r\n')
            except OSError:
                pass
            self.shutdown_request(request)
            return
        try:
            super().process_request(request, address)
        except BaseException:
            self.slots.release()
            raise

    def process_request_thread(self, request, address):
        try:
            super().process_request_thread(request, address)
        finally:
            self.slots.release()


class Handler(BaseHTTPRequestHandler):
    server_version = 'Lunaria'
    sys_version = ''

    def setup(self):
        super().setup()
        self.connection.settimeout(15)

    def log_message(self, fmt, *args):
        pass  # Keep room tokens, message traffic and browser paths out of logs.

    def headers_for(self, status, kind, length, extra=None):
        self.send_response(status)
        self.send_header('Content-Length', str(length))
        self.send_header('Content-Type', kind)
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Referrer-Policy', 'no-referrer')
        self.send_header('X-Content-Type-Options', 'nosniff')
        if extra:
            for name, value in extra.items():
                self.send_header(name, value)
        self.end_headers()

    def reply(self, status, obj, head=False):
        raw = json.dumps(obj, separators=(',', ':'), ensure_ascii=True, allow_nan=False).encode()
        self.headers_for(status, 'application/json; charset=utf-8', len(raw))
        if not head:
            try:
                self.wfile.write(raw)
            except (ConnectionError, TimeoutError):
                pass

    def page(self, head=False):
        path = self.path.split('?', 1)[0]
        if path == '/':
            self.headers_for(302, 'text/plain', 0, {'Location': '/' + HTML + '?lan=1'})
        elif path == '/' + HTML:
            try:
                with self.server.app.open('rb') as app:
                    self.headers_for(200, 'text/html; charset=utf-8', os.fstat(app.fileno()).st_size)
                    if not head:
                        shutil.copyfileobj(app, self.wfile)
            except FileNotFoundError:
                self.reply(404, {'error': 'missing-html'}, head)
            except (ConnectionError, TimeoutError):
                pass
        else:
            self.reply(404, {'error': 'not-found'}, head)

    def do_GET(self):
        self.page()

    def do_HEAD(self):
        self.page(True)

    def do_POST(self):
        path = self.path.split('?', 1)[0]
        action = path.removeprefix('/_lunaria/')
        try:
            require(path == '/_lunaria/' + action and action in ACTIONS, 'not-found', 404)
            origin, host = self.headers.get('Origin'), self.headers.get('Host', '')
            if origin:
                require(origin == 'http://' + host or origin == 'https://' + host, 'forbidden', 403)
            require(self.headers.get('Sec-Fetch-Site') != 'cross-site', 'forbidden', 403)
            require(self.headers.get_content_type() == 'application/json', 'protocol-error', 415)
            length = self.headers.get('Content-Length', '')
            require(length.isascii() and length.isdigit() and len(length) <= 6, 'protocol-error', 411)
            length = int(length)
            require(0 < length <= MAX_REQUEST, 'message-too-large', 413)
            def invalid_constant(_):
                raise ValueError()
            payload = json.loads(self.rfile.read(length).decode('utf-8'), parse_constant=invalid_constant)
            require(type(payload) is dict)
            result = self.server.rooms.handle(action, payload, self.client_address[0])
            self.reply(200, result)
        except ApiError as error:
            self.reply(error.status, {'error': error.code})
        except (ValueError, UnicodeError, RecursionError):
            self.reply(400, {'error': 'protocol-error'})
        except (ConnectionError, TimeoutError):
            pass


def local_ips():
    addresses = set()
    try:
        addresses.update(it[4][0] for it in socket.getaddrinfo(socket.gethostname(), None, socket.AF_INET))
    except OSError:
        pass
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as route:
            route.connect(('10.255.255.255', 9))  # Route selection only; sends no datagram.
            addresses.add(route.getsockname()[0])
    except OSError:
        pass
    return sorted(ip for ip in addresses if not ip.startswith('127.') and ip != '0.0.0.0')


def main():
    parser = argparse.ArgumentParser(description='Sala Wi-Fi privata per Lunaria Arcade.')
    parser.add_argument('--bind', default='0.0.0.0', help='indirizzo IPv4 di ascolto')
    parser.add_argument('--port', type=int, default=PORT, help='porta TCP (predefinita 8765)')
    args = parser.parse_args()
    if not 0 <= args.port <= 65535:
        parser.error('La porta deve essere compresa tra 0 e 65535.')
    app = Path(__file__).resolve().with_name(HTML)
    if not app.is_file():
        parser.exit(1, f'Colloca {HTML} accanto a questo script e riavvialo.\n')
    try:
        server = Server((args.bind, args.port), app)
    except OSError as error:
        hint = ' Scegli un’altra porta con --port.' if error.errno == errno.EADDRINUSE else ''
        parser.exit(1, f'Avvio non riuscito ({error}).{hint}\n')
    port = server.server_address[1]
    print(f'Apri Lunaria sul computer a http://127.0.0.1:{port}/', flush=True)
    for ip in local_ips() if args.bind == '0.0.0.0' else [args.bind]:
        if not ip.startswith('127.'):
            print(f'Sui telefoni collegati allo stesso Wi-Fi apri http://{ip}:{port}/', flush=True)
    print('Premi Ctrl+C per chiudere la sala.', flush=True)
    try:
        with server:
            server.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == '__main__':
    main()
