// Two ordered seats on the optional same-origin LAN relay. Resolve against the
// document: the downloadable app imports this module from a blob URL.
const MAX_MESSAGE = 16384, MAX_QUEUE = 128 * 1024, MAX_BATCH = 120;
const RETRY_WINDOW = 40000;
const encoder = new TextEncoder();
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

function failure(code) {
  const e = new Error(code);
  e.code = code;
  return e;
}
function requestId() {
  if (!globalThis.crypto?.getRandomValues) throw failure('server-unavailable');
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
}
function safeRecord(root) {
  if (!root || typeof root !== 'object' || Array.isArray(root)) return false;
  let count = 0;
  function valid(value, depth) {
    if (++count > 2500 || depth > 14) return false;
    if (value === null || typeof value === 'string' || typeof value === 'boolean') return true;
    if (typeof value === 'number') return Number.isFinite(value);
    if (!value || typeof value !== 'object') return false;
    if (Array.isArray(value)) return value.length <= 1200 && value.every(v => valid(v, depth + 1));
    const proto = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== null) return false;
    return Object.keys(value).every(key => key !== '__proto__' && key !== 'constructor' &&
      key !== 'prototype' && valid(value[key], depth + 1));
  }
  return valid(root, 0);
}
function temporary(code) {
  return code === 'server-unavailable' || code === 'poll-pending' || code === 'backpressure';
}
function publicReason(code) {
  if (code === 'room-unavailable') return 'disconnected';
  if (code === 'disconnected' || code === 'connection-timeout') return code;
  return 'protocol-error';
}

export class LanPeer {
  constructor({ onOpen = () => {}, onData = () => {}, onClose = () => {} } = {}) {
    this.onOpen = onOpen; this.onData = onData; this.onClose = onClose;
    this.role = null; this.session = null; this.state = 'idle';
    this._run = 0; this._active = new Set(); this._base = null;
    this._token = null; this._startTimer = null; this._pageHide = null;
    this._outbox = []; this._size = 0; this._sending = false;
  }
  _assert(run) {
    if (run !== this._run) throw failure('closed');
  }
  async _request(action, payload, run, timeout = 8500) {
    this._assert(run);
    const controller = new AbortController();
    this._active.add(controller);
    const timer = setTimeout(() => controller.abort(), timeout);
    let response, body;
    try {
      response = await fetch(new URL(action, this._base), {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        credentials: 'omit', mode: 'same-origin', cache: 'no-store',
        body: JSON.stringify(payload), signal: controller.signal
      });
      body = await response.json();
    } catch {
      this._assert(run);
      throw failure('server-unavailable');
    } finally {
      clearTimeout(timer); this._active.delete(controller);
    }
    this._assert(run);
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw failure('protocol-error');
    if (!response.ok) throw failure(typeof body.error === 'string' ? body.error : 'server-unavailable');
    if (body.closed) throw failure(body.reason === 'connection-timeout' ? body.reason : 'disconnected');
    return body;
  }
  _leave() {
    if (!this._token || !this._base) return;
    const url = new URL('leave', this._base);
    const body = JSON.stringify({ code: this.session, token: this._token });
    try {
      if (globalThis.navigator?.sendBeacon?.(url.href, new Blob([body], { type: 'application/json' }))) return;
    } catch {}
    try {
      fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body,
        keepalive: true, mode: 'same-origin', credentials: 'omit' }).catch(() => {});
    } catch {}
  }
  _end(reason) {
    const active = Boolean(this._token);
    ++this._run;
    clearTimeout(this._startTimer); this._startTimer = null;
    if (this._pageHide) globalThis.removeEventListener?.('pagehide', this._pageHide);
    this._pageHide = null;
    this._leave();
    for (const controller of this._active) controller.abort();
    this._active.clear();
    this.role = this.session = this._token = null; this.state = 'closed';
    this._outbox = []; this._size = 0; this._sending = false;
    if (reason && active) this.onClose(reason);
  }
  close() { this._end(); }

  async _start(role, code) {
    this._end();
    const run = this._run;
    const page = globalThis.location?.href || globalThis.document?.baseURI;
    try {
      this._base = new URL('./_lunaria/', page);
      if (!/^https?:$/.test(this._base.protocol)) throw new Error();
    } catch { throw failure('server-unavailable'); }
    this.state = 'connecting';
    const endpoint = role === 'host' ? 'create' : 'join';
    let result;
    try {
      const payload = { request: requestId() };
      if (code) payload.code = code;
      for (let attempt = 0; attempt < 3; attempt++) {
        try { result = await this._request(endpoint, payload, run); break; }
        catch (e) {
          this._assert(run);
          if (!temporary(e.code) || attempt === 2) throw e;
          await sleep(240 * (attempt + 1));
        }
      }
      this._assert(run);
      if (!result || result.role !== role || !/^[0-9]{6}$/.test(result.code) ||
        (code && code !== result.code) || !/^[A-Za-z0-9_-]{22,64}$/.test(result.token)) throw failure('protocol-error');
      this.role = role; this.session = result.code; this._token = result.token;
      this.state = role === 'host' ? 'waiting' : 'connecting';
      this._last = 0; this._next = 0;
      this._pageHide = event => { if (!event.persisted) this.close(); };
      globalThis.addEventListener?.('pagehide', this._pageHide);
      // Let offer()/answer() resolve before raising callbacks. The first poll
      // can contain both the join notification and a start already queued.
      this._startTimer = setTimeout(() => this._poll(run), 0);
      return result.code;
    } catch (e) {
      this._assert(run);
      this._end();
      throw e.code === 'room-limit' || e.code === 'rate-limited' ? failure('server-unavailable') : e;
    }
  }
  offer() { return this._start('host'); }
  async answer(code) {
    if (typeof code !== 'string' || !/^[0-9]{6}$/.test(code.trim())) throw failure('invalid-code');
    await this._start('guest', code.trim());
  }
  _auth() { return { code: this.session, token: this._token }; }
  async _poll(run) {
    let failedAt = 0, backoff = 220;
    while (run === this._run) {
      let body;
      try {
        body = await this._request('poll', {
          ...this._auth(), after: this._last, opened: this.state === 'open'
        }, run, 18000);
      } catch (e) {
        if (run !== this._run) return;
        if (!temporary(e.code)) { this._end(publicReason(e.code)); return; }
        if (!failedAt) failedAt = Date.now();
        if (Date.now() - failedAt >= RETRY_WINDOW) { this._end('connection-timeout'); return; }
        await sleep(backoff); backoff = Math.min(2000, backoff * 2);
        continue;
      }
      failedAt = 0; backoff = 220;
      if (typeof body.open !== 'boolean' || !Array.isArray(body.events) || body.events.length > 24 ||
        (!body.open && (this.state === 'open' || body.events.length))) { this._end('protocol-error'); return; }
      if (body.open && this.state !== 'open') {
        this.state = 'open';
        this.onOpen();
        if (run !== this._run) return;
      }
      for (const event of body.events) {
        if (!event || !Number.isSafeInteger(event.n) || event.n !== this._last + 1 || !safeRecord(event.data)) {
          this._end('protocol-error'); return;
        }
        this._last = event.n;
        this.onData(event.data);
        if (run !== this._run) return;
      }
    }
  }
  send(object) {
    if (this.state !== 'open' || this._outbox.length >= MAX_BATCH) return false;
    let copy, size;
    try {
      if (!safeRecord(object)) return false;
      const text = JSON.stringify(object);
      if (text.length > MAX_MESSAGE) return false;
      size = encoder.encode(text).length;
      if (size > MAX_MESSAGE || this._size + size > MAX_QUEUE) return false;
      copy = JSON.parse(text);
    } catch { return false; }
    this._outbox.push({ n: ++this._next, data: copy, size });
    this._size += size;
    if (!this._sending) this._flush(this._run);
    return true;
  }
  async _flush(run) {
    this._sending = true;
    let failedAt = 0, backoff = 200;
    try {
      while (this._outbox.length && run === this._run) {
        const head = this._outbox[0];
        let ack;
        try {
          ack = await this._request('send', { ...this._auth(), n: head.n, data: head.data }, run);
        } catch (e) {
          if (run !== this._run) return;
          if (!temporary(e.code)) { this._end(publicReason(e.code)); return; }
          if (!failedAt) failedAt = Date.now();
          if (Date.now() - failedAt >= RETRY_WINDOW) { this._end('connection-timeout'); return; }
          await sleep(backoff); backoff = Math.min(1800, backoff * 2);
          continue;
        }
        if (ack.ack !== head.n) { this._end('protocol-error'); return; }
        this._outbox.shift(); this._size -= head.size;
        failedAt = 0; backoff = 200;
      }
    } finally {
      if (run === this._run) this._sending = false;
    }
  }
}
