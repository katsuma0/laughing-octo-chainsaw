/** A WebSocket that puts itself back together quickly after a phone locks or Wi-Fi blips. */
export class Link {
  constructor({ open, message, state }) {
    this.on = { open, message, state };
    this.delay = 200;
    this.last = 0;
    this.stopped = false;
    this.connect();
    this.watch = setInterval(() => this.check(7000), 1500);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.check(3500); });
    addEventListener('online', () => this.again());
    addEventListener('pageshow', () => this.check(3500));
  }

  connect() {
    clearTimeout(this.timer);
    this.timer = null;
    const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
    this.ws = ws;
    this.last = Date.now();
    ws.onopen = () => {
      if (ws !== this.ws) return;
      this.delay = 200;
      this.last = Date.now();
      this.on.state?.(true);
      this.on.open();
    };
    ws.onmessage = (e) => {
      if (ws !== this.ws) return;
      this.last = Date.now();
      const m = JSON.parse(e.data);
      if (m.t === 'p') { ws.send(`{"t":"q","n":${m.n}}`); return; }
      this.on.message(m);
    };
    ws.onclose = () => { if (ws === this.ws) this.lost(); };
  }

  lost() {
    if (this.stopped || this.timer) return;
    this.on.state?.(false);
    this.timer = setTimeout(() => this.connect(), this.delay);
    this.delay = Math.min(this.delay * 1.7, 2500);
  }

  again() {
    if (this.stopped) return;
    const old = this.ws;
    this.ws = null;
    try { old?.close(); } catch {}
    this.delay = 200;
    this.connect();
  }

  check(quiet) {
    if (this.stopped || this.timer) return;
    const s = this.ws?.readyState;
    if (s === 1 && Date.now() - this.last < quiet) return;
    if (s === 0 && Date.now() - this.last < 4000) return;
    this.on.state?.(false);
    this.again();
  }

  send(m) {
    if (this.ws?.readyState !== 1) return false;
    this.ws.send(JSON.stringify(m));
    return true;
  }

  stop() { this.stopped = true; clearInterval(this.watch); clearTimeout(this.timer); this.ws?.close(); }
}
