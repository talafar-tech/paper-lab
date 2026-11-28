// Relay and sender for Neuro reminders. No dependencies (Node 20+).
// 1. Copies new encrypted subscriptions from the ntfy mailbox into neuro-push/inbox/.
// 2. Sends every prepared push in neuro-push/outbox/ once, and records the result next to it.
// Pushes are prepared (VAPID-signed and encrypted) elsewhere, so this runner holds no secret.
import fs from 'node:fs';
import path from 'node:path';

const TOPIC = 'neuro-relay-b837f0f3631519a5bd';
const ROOT = 'neuro-push';
const INBOX = path.join(ROOT, 'inbox');
const OUTBOX = path.join(ROOT, 'outbox');
fs.mkdirSync(INBOX, { recursive: true });
fs.mkdirSync(OUTBOX, { recursive: true });

async function relay() {
  const r = await fetch(`https://ntfy.sh/${TOPIC}/json?poll=1&since=12h`);
  if (!r.ok) { console.log('relay status', r.status); return; }
  const lines = (await r.text()).split('\n').filter(Boolean);
  let n = 0;
  for (const line of lines) {
    let m; try { m = JSON.parse(line); } catch { continue; }
    if (m.event !== 'message' || !m.message) continue;
    const f = path.join(INBOX, `${m.time}-${m.id}.json`);
    if (fs.existsSync(f)) continue;
    try { const o = JSON.parse(m.message); if (o.v !== 1 || !o.ct) continue; } catch { continue; }
    fs.writeFileSync(f, m.message + '\n');
    n++;
  }
  console.log('relay: new', n);
}

async function send() {
  for (const name of fs.readdirSync(OUTBOX).sort()) {
    if (!name.endsWith('.req.json')) continue;
    const res = path.join(OUTBOX, name.replace('.req.json', '.result.json'));
    if (fs.existsSync(res)) continue;
    const q = JSON.parse(fs.readFileSync(path.join(OUTBOX, name), 'utf8'));
    let out;
    try {
      const headers = Object.fromEntries(Object.entries(q.headers).filter(([k]) => k.toLowerCase() !== 'content-length'));
      const r = await fetch(q.endpoint, { method: 'POST', headers, body: Buffer.from(q.body, 'base64') });
      out = { status: r.status, text: (await r.text()).slice(0, 300), at: new Date().toISOString() };
    } catch (e) {
      out = { status: 0, text: String(e).slice(0, 300), at: new Date().toISOString() };
    }
    fs.writeFileSync(res, JSON.stringify(out) + '\n');
    console.log('sent', name, out.status);
  }
}

await relay().catch(e => console.log('relay error', e.message));
await send();
