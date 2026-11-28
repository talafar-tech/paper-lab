// Neuro reminders: shows the evening push and opens the study app when tapped.
const APP = 'https://claude.ai/artifact/731p11aL52eJLnzuzJgmN4';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { body: e.data ? e.data.text() : '' }; }
  const title = d.title || '🧠 נוירו רעב';
  e.waitUntil(self.registration.showNotification(title, {
    body: d.body || 'סיבוב אחד של 5 שאלות, בערך דקה.',
    icon: 'icon-192.png',
    badge: 'icon-192.png',
    tag: d.tag || 'neuro',
    data: { url: d.url || APP }
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.openWindow((e.notification.data && e.notification.data.url) || APP));
});
