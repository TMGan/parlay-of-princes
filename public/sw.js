// Shows notifications sent by lib/services/push.ts and opens the right page when tapped.
self.addEventListener('push', (event) => {
  const { title, body, url } = event.data.json();
  event.waitUntil(
    self.registration.showNotification(title, { body, icon: '/icons/icon-192.png', data: { url } })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL(event.notification.data.url, self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: 'window' }).then(async (tabs) => {
      const tab = tabs[0];
      if (!tab) return self.clients.openWindow(url);
      await tab.focus();
      return tab.navigate(url).catch(() => self.clients.openWindow(url));
    })
  );
});
