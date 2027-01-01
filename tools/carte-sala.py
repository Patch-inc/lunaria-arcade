#!/usr/bin/env python3
"""Serve the bundled Lunaria HTML and temporary, private seat views on a LAN."""
import argparse
from collections import OrderedDict
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import ipaddress
import json
from pathlib import Path
import re
import secrets
import socket
from threading import BoundedSemaphore, Lock
import time

MAX_PACKET = 196608
ID = re.compile(r'[a-zA-Z0-9_-]{16,96}\Z')


class Fault(Exception):
    def __init__(self, status, code):
        self.status, self.code = status, code


def require(ok, status=400, code='bad-request'):
    if not ok:
        raise Fault(status, code)


class Relay:
    def __init__(self, origin, clock=time.monotonic):
        self.origin, self.clock, self.rooms, self.lock = origin, clock, {}, Lock()

    def request(self, data):
        require(isinstance(data, dict))
        with self.lock:
            now = self.clock()
            for rid, room in list(self.rooms.items()):
                if data.get('op') == 'create' and now - room['seen'] >= 1200:
                    del self.rooms[rid]
            op = data.get('op')
            if op == 'create':
                game = data.get('game')
                require(game in ('blackjack', 'poker', 'pool', 'backgammon', 'briscola', 'scopa', 'scopone', 'tressette', 'sette', 'battleship', 'chess', 'burraco', 'giri', 'ramino', 'scala40', 'machiavelli', 'italianpoker', 'mahjong', 'canasta', 'four', 'tris', 'megatris', 'cah', 'uno', 'lounge'))
                require(len(self.rooms) < 24, 503, 'too-many-rooms')
                room = secrets.token_urlsafe(18)
                token = secrets.token_urlsafe(24)
                self.rooms[room] = dict(game=game, players=data.get('players',2), key=token, created=now, seen=now, locked=False,
                                        seats={}, nextid=0, seq=0, events=[])
                return dict(room=room, hostToken=token, invite=f'{self.origin}/#{game}/join/{room}')
            roomid = data.get('room')
            require(isinstance(roomid, str), 404, 'room-closed')
            r = self.rooms.get(roomid)
            require(r is not None, 404, 'room-closed')
            seats = r['seats']
            if not r['locked']:
                for pid, s in list(seats.items()):
                    if s['left'] or now - s['seen'] >= 120:
                        del seats[pid]
            if op == 'join':
                req, name = data.get('requestId'), data.get('name')
                require(isinstance(req, str) and ID.fullmatch(req) and isinstance(name, str)
                        and 0 < len(name.strip()) <= 40)
                for pid, s in seats.items():
                    if not s['left'] and s['join'] == req:
                        s['seen'] = now
                        return dict(id=pid, token=s['key'])
                require(not r['locked'], 409, 'already-started')
                guests = {'blackjack':7, 'poker':7, 'cah':7, 'uno':7, 'lounge':7, 'italianpoker':5, 'mahjong':3, 'ramino':3, 'scala40':3, 'machiavelli':3}
                if r['game']=='scopone' or (r['game'] in ('burraco', 'canasta', 'briscola', 'scopa', 'tressette', 'sette') and r['players']==4):
                    guests[r['game']] = 3
                require(len(seats) < guests.get(r['game'],1), 409, 'room-full')
                r['nextid'] += 1
                pid = 'p' + str(r['nextid'])
                key = secrets.token_urlsafe(24)
                seats[pid] = dict(name=name.strip(), join=req, key=key, seen=now, left=False,
                                  view=None, history=OrderedDict())
                return dict(id=pid, token=key)
            if op in ('poll', 'publish', 'close'):
                require(data.get('hostToken') == r['key'], 403, 'wrong-seat')
                r['seen'] = now
                if op == 'close':
                    del self.rooms[roomid]
                    return dict(ok=True)
                if op == 'poll':
                    ack = data.get('ack', 0)
                    require(type(ack) is int and 0 <= ack <= r['seq'])
                    r['events'] = [e for e in r['events'] if e['seq'] > ack]
                    return dict(locked=r['locked'], events=list(r['events']),
                                guests=[dict(id=pid, name=s['name'], left=s['left'],
                                             online=not s['left'] and now-s['seen'] < 35)
                                        for pid, s in seats.items()])
                views = data.get('views')
                require(isinstance(views, dict) and type(data.get('locked')) is bool and len(views) <= 8)
                require(all(isinstance(v, dict) or v is None for v in views.values()))
                r['locked'] = data['locked']
                for pid, s in list(seats.items()):
                    if not r['locked'] and s['left']:
                        del seats[pid]
                    elif pid in views:
                        s['view'] = views[pid]
                return dict(ok=True)
            pid = data.get('id')
            s = seats.get(pid) if isinstance(pid, str) else None
            require(s and not s['left'] and data.get('token') == s['key'], 403, 'wrong-seat')
            s['seen'] = now
            if op == 'leave':
                s['left'] = True
                s['view'] = None
                return dict(ok=True)
            if op == 'sync':
                return dict(view=s['view'])
            require(op == 'move')
            req, command = data.get('requestId'), data.get('command')
            require(isinstance(req, str) and ID.fullmatch(req) and isinstance(command, dict))
            require(len(json.dumps(command)) <= 2048, 413, 'command-large')
            history = s['history']
            if req in history:
                return dict(ok=True, seq=history[req])
            require(len(r['events']) < 112 and sum(e['id'] == pid for e in r['events']) < 16,
                    429, 'queue-full')
            r['seq'] += 1
            seq = r['seq']
            r['events'].append(dict(seq=seq, id=pid, command=command))
            history[req] = seq
            if len(history) > 128:
                history.popitem(last=False)
            return dict(ok=True, seq=seq)


class Server(ThreadingHTTPServer):
    daemon_threads = True
    def __init__(self, bind, html, lan):
        self.html = html
        self.workers = BoundedSemaphore(32)
        super().__init__(bind, Handler)
        port = self.server_port
        self.allowed = {f'{lan}:{port}', f'localhost:{port}', f'127.0.0.1:{port}'}
        self.relay = Relay(f'http://{lan}:{port}')

    def process_request(self, request, address):
        if self.workers.acquire(blocking=False):
            try:
                return super().process_request(request, address)
            except Exception:
                self.workers.release()
                raise
        self.shutdown_request(request)

    def process_request_thread(self, request, address):
        try:
            super().process_request_thread(request, address)
        finally:
            self.workers.release()


class Handler(BaseHTTPRequestHandler):
    def setup(self):
        super().setup()
        self.connection.settimeout(6)

    def log_message(self, *args):
        pass

    def reply(self, status, body, mime):
        self.send_response(status)
        self.send_header('Content-Type', mime)
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Referrer-Policy', 'no-referrer')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.end_headers()
        self.wfile.write(body)

    def respond(self, status, data):
        self.reply(status, json.dumps(data, ensure_ascii=False, separators=(',', ':')).encode(), 'application/json')

    def trusted(self):
        host = self.headers.get('Host','')
        return host in self.server.allowed and self.headers.get('Origin', 'http://' + host) == 'http://' + host

    def do_GET(self):
        if not self.trusted():
            return self.respond(403, dict(error='wrong-origin'))
        if self.path in ('/', '/Lunaria-Arcade.html'):
            return self.reply(200, self.server.html, 'text/html; charset=utf-8')
        if self.path == '/cards-api':
            return self.respond(200, dict(service='lunaria-cards', version=1))
        self.respond(404, dict(error='not-found'))

    def do_POST(self):
        try:
            require(self.path == '/cards-api', 404, 'not-found')
            require(self.trusted(), 403, 'wrong-origin')
            require(self.headers.get_content_type() == 'application/json', 415, 'json-required')
            length = int(self.headers.get('Content-Length', '0'))
            require(0 < length <= MAX_PACKET and not self.headers.get('Transfer-Encoding'), 413, 'size')
            data = json.loads(self.rfile.read(length), parse_constant=lambda _: (_ for _ in ()).throw(ValueError()))
            result = self.server.relay.request(data)
            self.respond(200, result)
        except Fault as e:
            self.respond(e.status, dict(error=e.code))
        except (ValueError, TypeError, RecursionError, UnicodeError):
            self.respond(400, dict(error='bad-request'))


def address():
    with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
        try:
            s.connect(('192.0.2.1', 9))
            return s.getsockname()[0]
        except OSError:
            return '127.0.0.1'


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description='Lunaria, tavoli di carte sulla rete Wi-Fi')
    parser.add_argument('--ip', default=address(), help='IPv4 locale da usare per gli inviti')
    parser.add_argument('--port', type=int, default=8766)
    parser.add_argument('--html', type=Path, default=Path(__file__).resolve().with_name('Lunaria-Arcade.html'))
    opts = parser.parse_args()
    ip = ipaddress.IPv4Address(opts.ip)
    if ip.is_global or ip.is_unspecified or ip.is_multicast:
        parser.error('Serve un indirizzo della rete locale.')
    server = Server((str(ip), opts.port), opts.html.read_bytes(), str(ip))
    print(f'Apri {server.relay.origin} sul telefono o computer che ospita. Gli amici devono usare la stessa rete Wi-Fi.', flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
