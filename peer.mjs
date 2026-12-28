// Manual, non-trickle WebRTC signaling for the two-player local table.
// The invitation always has a portable codec. The reply may use native deflate
// when the host explicitly advertised a decoder. No ICE or signaling server.
const LABEL = 'lunaria-pool', PROTOCOL = 'lunaria-pool-v1';
const MAX_SDP = 48 * 1024, MAX_CODE = 70 * 1024, MAX_MESSAGE = 16 * 1024;
const MAX_BACKLOG = 128 * 1024;
const GATHER_MS = 18000, HOST_CONNECT_MS = 45000, GUEST_COPY_MS = 10 * 60000;
const HANDSHAKE_MS = 18000, DISCONNECT_GRACE_MS = 14000;
const encoder = new TextEncoder();
const words = [
  'UDP/DTLS/SCTP webrtc-datachannel', 'a=group:BUNDLE ', 'a=msid-semantic:',
  'a=ice-options:', 'a=ice-ufrag:', 'a=ice-pwd:', 'a=fingerprint:',
  'a=max-message-size:', 'a=sctp-port:', 'a=setup:', 'a=candidate:',
  'a=end-of-candidates', 'a=mid:', 'm=application ', 'c=IN IP4 ', 'IN IP4 ',
  'network-cost ', 'network-id ', 'generation ', ' typ host', 'tcptype ',
  'sha-256 ', '.local', '127.0.0.1', '0.0.0.0', ' udp ', ' UDP ', ' TCP ',
  ' tcp ', 'trickle', 'actpass', '\r\n'
];

function failure(code) {
  const error = new Error(code);
  error.code = code;
  return error;
}
function to64(bytes) {
  let raw = '';
  for (let i = 0; i < bytes.length; i += 8192) {
    raw += String.fromCharCode(...bytes.subarray(i, i + 8192));
  }
  return btoa(raw).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}
function from64(text) {
  if (text.length % 4 === 1) throw failure('invalid-code');
  let raw;
  try { raw = atob(text.replace(/-/g, '+').replace(/_/g, '/')); }
  catch { throw failure('invalid-code'); }
  const bytes = Uint8Array.from(raw, c => c.charCodeAt(0));
  if (to64(bytes) !== text) throw failure('invalid-code');
  return bytes;
}
function checksum(bytes) {
  let hash = 2166136261;
  for (const b of bytes) hash = Math.imul(hash ^ b, 16777619);
  return (hash >>> 0).toString(16).padStart(8, '0');
}
function portable(sdp, raw) {
  if (/[^\t\r\n -~]/.test(sdp)) return { codec: 'u', bytes: raw };
  let packed = sdp;
  for (let i = 0; i < words.length; i++) packed = packed.split(words[i]).join(String.fromCharCode(128 + i));
  if (packed.length >= raw.length) return { codec: 'u', bytes: raw };
  return { codec: 'p', bytes: Uint8Array.from(packed, c => c.charCodeAt(0)) };
}
function expand(bytes) {
  if (bytes.length > MAX_SDP) throw failure('invalid-code');
  const parts = [];
  let size = 0;
  for (const byte of bytes) {
    const part = byte < 128 ? String.fromCharCode(byte) : words[byte - 128];
    if (part === undefined || (size += part.length) > MAX_SDP) throw failure('invalid-code');
    parts.push(part);
  }
  return encoder.encode(parts.join(''));
}
async function transform(bytes, Constructor) {
  const stream = new Blob([bytes]).stream().pipeThrough(new Constructor('deflate'));
  const reader = stream.getReader(), chunks = [];
  let size = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_SDP) {
        await reader.cancel();
        throw failure('invalid-code');
      }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const result = new Uint8Array(size);
  let at = 0;
  for (const chunk of chunks) { result.set(chunk, at); at += chunk.byteLength; }
  return result;
}
function checkSDP(sdp, local = false) {
  if (typeof sdp !== 'string' || sdp.length > MAX_SDP || sdp.includes('\0') ||
    !/^v=0\r?$/m.test(sdp) || (sdp.match(/^m=/gm) || []).length !== 1 ||
    !/^m=application \d+ (?:UDP\/DTLS\/SCTP|DTLS\/SCTP) /im.test(sdp) ||
    !/^a=fingerprint:\S+ /im.test(sdp) || !/^a=ice-ufrag:\S+/im.test(sdp) ||
    !/^a=ice-pwd:\S+/im.test(sdp)) throw failure('invalid-code');
  if (!/^a=candidate:\S+ /im.test(sdp)) throw failure(local ? 'no-candidates' : 'invalid-code');
}
async function pack(role, session, sdp, otherCanInflate) {
  checkSDP(sdp, true);
  const raw = encoder.encode(sdp);
  if (raw.length > MAX_SDP) throw failure('invalid-code');
  let result = portable(sdp, raw);
  if (otherCanInflate && typeof globalThis.CompressionStream === 'function') {
    try {
      const deflated = await transform(raw, globalThis.CompressionStream);
      if (deflated.length < result.bytes.length) result = { codec: 'd', bytes: deflated };
    } catch { /* Portable codes still work if the browser lacks deflate. */ }
  }
  const capability = typeof globalThis.DecompressionStream === 'function' ? 'd' : 'n';
  return ['LUNA1', role, session, capability, result.codec, checksum(raw), to64(result.bytes)].join('.');
}
async function unpack(code, expectedRole, expectedSession) {
  if (typeof code !== 'string' || code.length > MAX_CODE) throw failure('invalid-code');
  const clean = code.replace(/\s+/g, '');
  const parts = /^LUNA1\.([OA])\.([A-Za-z0-9_-]{22})\.([dn])\.([pdu])\.([0-9a-f]{8})\.([A-Za-z0-9_-]+)$/.exec(clean);
  if (!parts) throw failure('invalid-code');
  const [, role, session, capability, codec, digest, body] = parts;
  if (role !== expectedRole) throw failure('wrong-role');
  if (expectedSession && session !== expectedSession) throw failure('wrong-session');
  if (from64(session).length !== 16) throw failure('invalid-code');
  let raw = from64(body);
  if (raw.length > MAX_SDP) throw failure('invalid-code');
  if (codec === 'p') raw = expand(raw);
  if (codec === 'd') {
    if (typeof globalThis.DecompressionStream !== 'function') throw failure('unsupported-code');
    try { raw = await transform(raw, globalThis.DecompressionStream); }
    catch { throw failure('invalid-code'); }
  }
  if (checksum(raw) !== digest) throw failure('invalid-code');
  let sdp;
  try { sdp = new TextDecoder('utf-8', { fatal: true }).decode(raw); }
  catch { throw failure('invalid-code'); }
  checkSDP(sdp);
  return { sdp, session, canInflate: capability === 'd' };
}
function newSession() {
  if (!globalThis.crypto?.getRandomValues) throw failure('unavailable');
  return to64(globalThis.crypto.getRandomValues(new Uint8Array(16)));
}
function safeData(root) {
  if (!root || typeof root !== 'object' || Array.isArray(root)) return false;
  let count = 0;
  function valid(value, depth) {
    if (++count > 2500 || depth > 14) return false;
    if (value === null || typeof value === 'boolean' || typeof value === 'string') return true;
    if (typeof value === 'number') return Number.isFinite(value);
    if (!value || typeof value !== 'object') return false;
    if (Array.isArray(value)) return value.length <= 1200 && value.every(v => valid(v, depth + 1));
    const proto = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== null) return false;
    for (const key of Object.keys(value)) {
      if (key === '__proto__' || key === 'prototype' || key === 'constructor' || !valid(value[key], depth + 1)) return false;
    }
    return true;
  }
  return valid(root, 0);
}
function bounded(text) {
  return typeof text === 'string' && text.length <= MAX_MESSAGE && encoder.encode(text).length <= MAX_MESSAGE;
}

export class LocalPeer {
  constructor({ onOpen = () => {}, onData = () => {}, onClose = () => {} } = {}) {
    this.onOpen = onOpen; this.onData = onData; this.onClose = onClose;
    this.role = null; this.session = null; this.state = 'idle';
    this._pc = null; this._channel = null; this._off = [];
    this._epoch = 0; this._timer = null; this._disconnect = null; this._abortGather = null;
  }
  _listen(target, type, fn) {
    target.addEventListener(type, fn);
    this._off.push(() => target.removeEventListener(type, fn));
  }
  _current(pc) {
    if (this._pc !== pc) throw failure('closed');
  }
  _arm(ms, reason) {
    clearTimeout(this._timer);
    const pc = this._pc;
    this._timer = setTimeout(() => { if (this._pc === pc) this._end(reason); }, ms);
  }
  _end(reason) {
    const active = this._pc !== null;
    const pc = this._pc, channel = this._channel;
    this._pc = null; this._channel = null;
    this.state = 'closed'; this.role = null; this.session = null;
    clearTimeout(this._timer); clearTimeout(this._disconnect);
    this._timer = this._disconnect = null;
    this._abortGather?.();
    for (const remove of this._off.splice(0)) remove();
    try { channel?.close(); } catch {}
    try { pc?.close(); } catch {}
    if (active && reason) this.onClose(reason);
  }
  close() {
    ++this._epoch;
    this._end();
  }
  _start(role, session) {
    this._end();
    const RTC = globalThis.RTCPeerConnection;
    if (typeof RTC !== 'function') throw failure('unavailable');
    let pc;
    try { pc = new RTC({ iceServers: [] }); }
    catch { throw failure('unavailable'); }
    this._pc = pc; this.role = role; this.session = session; this.state = 'gathering';
    this._sent = 0; this._received = 0; this._hello = false; this._remoteHello = false;
    const changed = () => this._network(pc);
    this._listen(pc, 'connectionstatechange', changed);
    this._listen(pc, 'iceconnectionstatechange', changed);
    this._listen(pc, 'datachannel', event => {
      if (this._pc !== pc) return;
      if (role !== 'guest' || this._channel) { event.channel.close(); return; }
      this._attach(event.channel);
    });
    return pc;
  }
  _network(pc) {
    if (this._pc !== pc) return;
    const states = [pc.connectionState, pc.iceConnectionState];
    if (states.includes('closed')) { this._end('disconnected'); return; }
    if (states.includes('failed')) {
      // A guest may already be checking the offer while the host is copying
      // the answer. Its copy window owns the timeout until transport connects.
      if (this._hello || this.state === 'open' ||
        (this.role === 'host' && this.state === 'connecting')) this._end('disconnected');
      return;
    }
    if (states.includes('disconnected')) {
      if (this.state === 'open' && this._disconnect === null) {
        this._disconnect = setTimeout(() => {
          this._disconnect = null;
          if (this._pc === pc && [pc.connectionState, pc.iceConnectionState].includes('disconnected')) this._end('disconnected');
        }, DISCONNECT_GRACE_MS);
      }
      return;
    }
    if (states.includes('connected') || states.includes('completed')) {
      clearTimeout(this._disconnect); this._disconnect = null;
    }
  }
  _attach(channel) {
    if (channel.label !== LABEL || channel.protocol !== PROTOCOL || !channel.ordered ||
      channel.maxPacketLifeTime != null || channel.maxRetransmits != null) {
      channel.close(); this._end('protocol-error'); return;
    }
    this._channel = channel;
    const hello = () => {
      if (this._channel !== channel || this._hello || channel.readyState !== 'open') return;
      this._hello = true;
      this._arm(HANDSHAKE_MS, 'connection-timeout');
      try { channel.send(JSON.stringify({ v: 1, s: this.session, k: 'hello', r: this.role })); }
      catch { this._end('channel-error'); }
    };
    this._listen(channel, 'open', hello);
    this._listen(channel, 'close', () => { if (this._channel === channel) this._end('disconnected'); });
    this._listen(channel, 'error', () => { if (this._channel === channel) this._end('channel-error'); });
    this._listen(channel, 'message', ({ data }) => {
      if (this._channel !== channel) return;
      let p;
      try { if (bounded(data)) p = JSON.parse(data); } catch {}
      if (!p || p.v !== 1 || p.s !== this.session) { this._end('protocol-error'); return; }
      if (p.k === 'hello' && !this._remoteHello && p.r === (this.role === 'host' ? 'guest' : 'host')) {
        hello();
        if (this._channel !== channel) return;
        this._remoteHello = true; this.state = 'open';
        clearTimeout(this._timer); this._timer = null;
        this.onOpen();
        return;
      }
      if (this.state !== 'open' || p.k !== 'data' || p.i !== this._received + 1 || !safeData(p.d)) {
        this._end('protocol-error'); return;
      }
      this._received = p.i;
      this.onData(p.d);
    });
    hello();
  }
  async _local(pc) {
    this._current(pc);
    if (pc.iceGatheringState !== 'complete') {
      await new Promise((resolve, reject) => {
        const done = error => {
          clearTimeout(timer);
          pc.removeEventListener('icegatheringstatechange', state);
          pc.removeEventListener('icecandidate', candidate);
          if (this._abortGather === abort) this._abortGather = null;
          if (error) reject(error); else resolve();
        };
        const state = () => { if (pc.iceGatheringState === 'complete') done(); };
        const candidate = e => { if (e.candidate === null) done(); };
        const abort = () => done(failure('closed'));
        const timer = setTimeout(() => done(failure('gather-timeout')), GATHER_MS);
        this._abortGather = abort;
        pc.addEventListener('icegatheringstatechange', state);
        pc.addEventListener('icecandidate', candidate);
        state();
      });
    }
    this._current(pc);
    return pc.localDescription?.sdp || '';
  }
  async offer() {
    ++this._epoch;
    const session = newSession(), pc = this._start('host', session);
    try {
      this._attach(pc.createDataChannel(LABEL, { ordered: true, protocol: PROTOCOL }));
      this._current(pc);
      await pc.setLocalDescription(await pc.createOffer());
      const code = await pack('O', session, await this._local(pc), false);
      this._current(pc); this.state = 'waiting';
      return code;
    } catch (error) {
      if (this._pc !== pc) throw failure('closed');
      this._end();
      throw typeof error.code === 'string' ? error : failure('channel-error');
    }
  }
  async answer(invite) {
    const epoch = ++this._epoch;
    const info = await unpack(invite, 'O');
    if (this._epoch !== epoch) throw failure('closed');
    const pc = this._start('guest', info.session);
    try {
      await pc.setRemoteDescription({ type: 'offer', sdp: info.sdp });
      this._current(pc);
      await pc.setLocalDescription(await pc.createAnswer());
      const code = await pack('A', info.session, await this._local(pc), info.canInflate);
      this._current(pc);
      if (this.state !== 'open') {
        this.state = 'connecting';
        if (!this._hello) this._arm(GUEST_COPY_MS, 'connection-timeout');
      }
      return code;
    } catch (error) {
      if (this._pc !== pc) throw failure('closed');
      this._end();
      throw typeof error.code === 'string' ? error : failure('invalid-code');
    }
  }
  async accept(answer) {
    const pc = this._pc;
    if (!pc || this.role !== 'host' || this.state !== 'waiting') throw failure('wrong-role');
    const info = await unpack(answer, 'A', this.session);
    this._current(pc);
    if (this.state !== 'waiting') throw failure('wrong-role');
    this.state = 'connecting';
    try {
      await pc.setRemoteDescription({ type: 'answer', sdp: info.sdp });
      this._current(pc);
    } catch (error) {
      if (this._pc !== pc) throw failure('closed');
      this.state = 'waiting';
      throw failure('invalid-code');
    }
    if (this.state !== 'open' && !this._hello) this._arm(HOST_CONNECT_MS, 'connection-timeout');
    this._network(pc);
  }
  send(object) {
    const channel = this._channel;
    if (this.state !== 'open' || !channel || channel.readyState !== 'open' || channel.bufferedAmount > MAX_BACKLOG) return false;
    try {
      if (!safeData(object)) return false;
      const i = this._sent + 1;
      const text = JSON.stringify({ v: 1, s: this.session, k: 'data', i, d: object });
      if (!bounded(text)) return false;
      channel.send(text); this._sent = i; return true;
    } catch { return false; }
  }
}
