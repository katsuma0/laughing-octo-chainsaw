import os from 'node:os';
import dgram from 'node:dgram';

// Virtual adapters that phones on the Wi-Fi can't reach.
const VIRTUAL = /docker|veth|^br-|vbox|virtualbox|vmnet|vmware|utun|^tun|^tap|wsl|vethernet|hyper-v|tailscale|^zt|zerotier|llw|awdl|bridge/i;

/** The address the OS would use to reach the internet. Sends no packets. */
function defaultRouteAddress() {
  return new Promise((resolve) => {
    const s = dgram.createSocket('udp4');
    const done = (v) => { try { s.close(); } catch {} resolve(v); };
    s.once('error', () => done(null));
    try {
      s.connect(53, '8.8.8.8', () => {
        try { done(s.address().address); } catch { done(null); }
      });
    } catch { done(null); }
    setTimeout(() => done(null), 400).unref();
  });
}

/** LAN addresses phones can use, most likely one first. */
export async function lanAddresses() {
  const route = await defaultRouteAddress();
  const found = [];
  for (const [name, list] of Object.entries(os.networkInterfaces())) {
    for (const a of list || []) {
      if (a.internal || (a.family !== 'IPv4' && a.family !== 4)) continue;
      if (a.address.startsWith('169.254.')) continue;
      let rank = 0;
      if (a.address.startsWith('192.168.')) rank += 4;
      else if (a.address.startsWith('10.')) rank += 3;
      else if (/^172\.(1[6-9]|2\d|3[01])\./.test(a.address)) rank += 2;
      if (a.address === route) rank += 5;
      if (VIRTUAL.test(name)) rank -= 10;
      found.push({ address: a.address, name, rank });
    }
  }
  found.sort((a, b) => b.rank - a.rank);
  return [...new Set(found.map((f) => f.address))];
}
