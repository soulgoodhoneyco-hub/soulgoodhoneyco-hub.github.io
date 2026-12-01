/* Soul Good Honey — where did this visitor come from?
 * Works out a short source name (instagram, google, ...) and adds "Ref: <source>" to the end of every pre-written
 * WhatsApp order message, so the owner can see which link brought each order. No cookies; the source is remembered
 * only for this visit (sessionStorage). Priority: ?src=<name> in the link > the site they came from > "website".
 * Tagged links to use: see briefs/tagged-links.md (for example https://thesoulgoodlife.in/?src=instagram).
 */
(function () {
  'use strict';
  var ref = '';
  try { ref = sessionStorage.getItem('sg_ref') || ''; } catch (e) {}
  if (!ref) {
    var q = '';
    try { q = (new URLSearchParams(location.search).get('src') || '').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 24); } catch (e) {}
    if (q) {
      ref = q;
    } else {
      var h = '';
      try { h = document.referrer ? new URL(document.referrer).hostname.toLowerCase() : ''; } catch (e) {}
      if (!h || h === location.hostname) ref = 'website';
      else if (/(^|\.)google\./.test(h)) ref = 'google';
      else if (/(^|\.)instagram\.com$/.test(h)) ref = 'instagram';
      else if (/(^|\.)(facebook|fb)\.com$|^fb\.me$/.test(h)) ref = 'facebook';
      else if (/(^|\.)youtube\.com$|^youtu\.be$/.test(h)) ref = 'youtube';
      else if (/(^|\.)whatsapp\.com$|^wa\.me$/.test(h)) ref = 'whatsapp';
      else ref = 'referral';
    }
    try { sessionStorage.setItem('sg_ref', ref); } catch (e) {}
  }
  window.SG_REF = ref;

  // the fixed order links in the page (the Trio button); the honey cards build theirs in showcase.js
  var WA = 'https://wa.me/919143269152?text=';
  document.querySelectorAll('a[href^="' + WA + '"]').forEach(function (a) {
    var h = a.getAttribute('href');
    if (h.indexOf('Ref%3A') < 0) a.setAttribute('href', h + '%0ARef%3A%20' + encodeURIComponent(ref));
  });
})();
