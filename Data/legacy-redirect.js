// Sites can serve static HTML before the Worker. Redirect before mounting the app.
(() => {
  if (location.hostname !== 'wt.goceu.chatgpt.site') return;
  const destination = new URL('https://wtwikiapp.com');
  destination.pathname = location.pathname;
  destination.search = location.search;
  destination.hash = location.hash;
  location.replace(destination.href);
})();
