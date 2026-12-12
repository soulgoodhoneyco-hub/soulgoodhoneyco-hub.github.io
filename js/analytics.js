/* Google Analytics 4 (G-QQ8J8RPJ0N). Tracks visits and click intent only.
   WhatsApp / pay-link clicks are INTENT events, not confirmed sales. */
(function () {
  var ID = 'G-QQ8J8RPJ0N';
  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  window.gtag = gtag;
  gtag('js', new Date());
  gtag('config', ID);
  var s = document.createElement('script');
  s.async = true;
  s.src = 'https://www.googletagmanager.com/gtag/js?id=' + ID;
  document.head.appendChild(s);

  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a) return;
    var h = a.href || '';
    var type = null;
    if (/^https:\/\/wa\.me\//.test(h)) type = 'whatsapp_click';
    else if (/^https:\/\/rzp\.io\//.test(h)) type = 'payment_link_click';
    if (type) gtag('event', type, { link_url: h.split('?')[0], page_path: location.pathname });
  }, true);
})();
