// Runs on trade.gaijin.net pages: hands the market token this page holds (it is renewed here by the
// browser's own Gaijin login) to the helper, which sends it only to wtwiki.pw. Nothing else is read.
(() => {
  if (window !== window.top) return;
  let sent = '';
  const read = () => {
    try {
      const pair = JSON.parse(localStorage.getItem('MarketApp,auth,tokenPair') || 'null');
      const token = typeof pair?.token === 'string' ? pair.token : '';
      if (!/^[\w-]+\.[\w-]+\.[\w-]+$/.test(token) || token === sent) return;
      sent = token;
      void chrome.runtime.sendMessage({ action: 'market-token', token }).catch(() => {});
    } catch {
      /* Not logged in yet, or the page changed its storage. */
    }
  };
  read();
  // The page logs in and renews after it loads: look again for a while, then now and then.
  let checks = 0;
  const timer = setInterval(() => {
    read();
    if (++checks >= 24) {
      clearInterval(timer);
      // Sent again each minute: the helper compares it and only sends what is new.
      setInterval(() => {
        sent = '';
        read();
      }, 60000);
    }
  }, 5000);
})();
