/* Google Analytics 4 (G-QQ8J8RPJ0N). Tracks visits and click intent only.
   WhatsApp / pay-link clicks are INTENT events, not confirmed sales. */
(function () {
  var ID = 'G-QQ8J8RPJ0N';
  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  window.gtag = gtag;
  gtag('js', new Date());
  // A tagged link such as /game/?src=reddit counts as that source. Links between our own pages are
  // left alone, so one visit is not split into two sources.
  var config = {};
  try {
    var q = new URLSearchParams(location.search);
    var src = (q.get('src') || '').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 24);
    var from = document.referrer ? new URL(document.referrer).hostname : '';
    if (src && from !== location.hostname && !q.has('utm_source')) {
      config = { campaign_source: src, campaign_medium: 'tagged_link', campaign_name: 'tagged_link' };
    }
  } catch (e) {}
  gtag('config', ID, config);
  var s = document.createElement('script');
  s.async = true;
  s.src = 'https://www.googletagmanager.com/gtag/js?id=' + ID;
  document.head.appendChild(s);

  document.addEventListener('click', function (e) {
    // game: someone pressed Play (a page view alone does not mean they played)
    if (e.target.closest && e.target.closest('#play')) gtag('event', 'game_play');
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a) return;
    var h = a.href || '';
    // game: leaving for the website. Carry the source along, because the link opens a new tab.
    if (/^\/game\//.test(location.pathname) && a.origin === location.origin && a.pathname === '/') {
      if (window.SG_REF && window.SG_REF !== 'website') a.search = '?src=' + window.SG_REF;
      gtag('event', 'game_to_website');
      return;
    }
    var type = null;
    if (/^https:\/\/wa\.me\//.test(h)) type = 'whatsapp_click';
    else if (/^https:\/\/rzp\.io\//.test(h)) type = 'payment_link_click';
    if (type) gtag('event', type, { link_url: h.split('?')[0], page_path: location.pathname });
  }, true);
})();
