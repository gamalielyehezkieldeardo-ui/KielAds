export function buildAdLoaderScript(): string {
  return `(function () {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  function detectBaseUrl() {
    try {
      var cur = document.currentScript;
      if (cur && cur.src) {
        return new URL(cur.src).origin;
      }
      var scripts = document.getElementsByTagName('script');
      for (var i = scripts.length - 1; i >= 0; i--) {
        if (scripts[i].src && scripts[i].src.indexOf('ad-loader.js') !== -1) {
          return new URL(scripts[i].src).origin;
        }
      }
    } catch (_) {}
    return window.location.origin;
  }

  var BASE_URL = window.__KIELADS_BASE_URL || detectBaseUrl();
  window.__KIELADS_BASE_URL = BASE_URL;

  function isSafeHttpUrl(url) {
    return typeof url === 'string' && /^https?:\\/\\//i.test(url);
  }

  function renderBanner(root, ad) {
    var wrap = document.createElement('div');
    wrap.className = 'ka-wrap';

    var style = document.createElement('style');
    var is300 = ad.bannerSize === '300x250';
    style.textContent =
      '.ka-wrap{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;box-sizing:border-box;width:100%;max-width:' +
      (is300 ? '300px' : '728px') +
      ';margin:0 auto;position:relative;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;background:#f8fafc;}' +
      '.ka-link{display:block;text-decoration:none;color:inherit;position:relative;}' +
      '.ka-img{display:block;width:100%;height:' +
      (is300 ? '250px' : '90px') +
      ';object-fit:cover;background:#0f172a;}' +
      '.ka-fallback{display:flex;align-items:center;justify-content:space-between;padding:14px 18px;min-height:' +
      (is300 ? '250px' : '90px') +
      ';box-sizing:border-box;background:linear-gradient(135deg,#0f172a 0%,#1e3a8a 100%);color:#ffffff;}' +
      '.ka-fallback-title{font-size:15px;font-weight:600;line-height:1.3;margin:0;}' +
      '.ka-fallback-cta{flex-shrink:0;margin-left:12px;padding:6px 12px;border-radius:6px;background:#ffffff;color:#0f172a;font-size:12px;font-weight:600;}' +
      '.ka-badge{position:absolute;top:6px;right:6px;padding:2px 6px;border-radius:4px;background:rgba(15,23,42,0.75);color:#f8fafc;font-size:10px;letter-spacing:0.02em;pointer-events:none;}';

    var link = document.createElement('a');
    link.className = 'ka-link';
    link.href = ad.clickUrl;
    link.target = '_blank';
    link.rel = 'noopener noreferrer sponsored';

    function showFallback() {
      while (link.firstChild) link.removeChild(link.firstChild);
      var fb = document.createElement('div');
      fb.className = 'ka-fallback';
      var titleEl = document.createElement('div');
      titleEl.className = 'ka-fallback-title';
      titleEl.textContent = ad.title || 'Sponsor';
      var cta = document.createElement('span');
      cta.className = 'ka-fallback-cta';
      cta.textContent = 'Kunjungi';
      fb.appendChild(titleEl);
      fb.appendChild(cta);
      link.appendChild(fb);
    }

    if (isSafeHttpUrl(ad.imageUrl) || (ad.imageUrl && ad.imageUrl.indexOf('/') === 0)) {
      var img = document.createElement('img');
      img.className = 'ka-img';
      img.alt = ad.title || 'KielAds Banner';
      img.loading = 'lazy';
      img.referrerPolicy = 'no-referrer';
      img.src = ad.imageUrl.indexOf('/') === 0 ? BASE_URL + ad.imageUrl : ad.imageUrl;
      img.onerror = showFallback;
      link.appendChild(img);
    } else {
      showFallback();
    }

    var badge = document.createElement('span');
    badge.className = 'ka-badge';
    badge.textContent = 'KielAds';

    wrap.appendChild(style);
    wrap.appendChild(link);
    wrap.appendChild(badge);
    root.appendChild(wrap);
  }

  function renderNative(root, ad) {
    var wrap = document.createElement('div');
    wrap.className = 'ka-native';

    var style = document.createElement('style');
    style.textContent =
      '.ka-native{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;box-sizing:border-box;width:100%;max-width:680px;margin:0 auto;border:1px solid #e2e8f0;border-radius:12px;background:#ffffff;overflow:hidden;transition:border-color 0.15s ease;}' +
      '.ka-native:hover{border-color:#94a3b8;}' +
      '.ka-native-link{display:flex;flex-direction:row;align-items:stretch;text-decoration:none;color:#0f172a;}' +
      '.ka-thumb{width:136px;min-height:104px;flex-shrink:0;object-fit:cover;background:#e2e8f0;display:block;}' +
      '.ka-body{padding:12px 16px;display:flex;flex-direction:column;justify-content:space-between;min-width:0;flex:1;}' +
      '.ka-meta{font-size:11px;color:#64748b;margin-bottom:4px;}' +
      '.ka-title{font-size:15px;font-weight:600;line-height:1.35;color:#0f172a;margin:0 0 4px 0;}' +
      '.ka-desc{font-size:13px;line-height:1.45;color:#475569;margin:0 0 8px 0;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;}' +
      '.ka-cta{font-size:12px;font-weight:600;color:#1d4ed8;}' +
      '@media (max-width:480px){.ka-native-link{flex-direction:column;}.ka-thumb{width:100%;height:160px;}}';

    var link = document.createElement('a');
    link.className = 'ka-native-link';
    link.href = ad.clickUrl;
    link.target = '_blank';
    link.rel = 'noopener noreferrer sponsored';

    if (isSafeHttpUrl(ad.imageUrl) || (ad.imageUrl && ad.imageUrl.indexOf('/') === 0)) {
      var img = document.createElement('img');
      img.className = 'ka-thumb';
      img.alt = ad.title || 'Konten Rekomendasi';
      img.loading = 'lazy';
      img.referrerPolicy = 'no-referrer';
      img.src = ad.imageUrl.indexOf('/') === 0 ? BASE_URL + ad.imageUrl : ad.imageUrl;
      img.onerror = function () {
        img.style.display = 'none';
      };
      link.appendChild(img);
    }

    var body = document.createElement('div');
    body.className = 'ka-body';

    var top = document.createElement('div');
    var meta = document.createElement('div');
    meta.className = 'ka-meta';
    meta.textContent = 'Konten Bersponsor · KielAds';

    var title = document.createElement('h4');
    title.className = 'ka-title';
    title.textContent = ad.title || '';

    var desc = document.createElement('p');
    desc.className = 'ka-desc';
    desc.textContent = ad.description || '';

    top.appendChild(meta);
    top.appendChild(title);
    if (ad.description) top.appendChild(desc);

    var cta = document.createElement('div');
    cta.className = 'ka-cta';
    cta.textContent = 'Selengkapnya →';

    body.appendChild(top);
    body.appendChild(cta);
    link.appendChild(body);
    wrap.appendChild(style);
    wrap.appendChild(link);
    root.appendChild(wrap);
  }

  function loadZone(el) {
    if (!el || el.getAttribute('data-ka-init') === '1') return;
    el.setAttribute('data-ka-init', '1');

    var zone = el.getAttribute('data-zone') || 'banner';
    var pub = el.getAttribute('data-publisher') || '';
    var endpoint =
      BASE_URL +
      '/api/serve-ad?zone=' +
      encodeURIComponent(zone) +
      '&pub=' +
      encodeURIComponent(pub);

    fetch(endpoint, { method: 'GET', mode: 'cors', credentials: 'omit' })
      .then(function (res) {
        if (!res.ok) return null;
        return res.json();
      })
      .then(function (payload) {
        if (!payload || !payload.ad || !isSafeHttpUrl(payload.ad.clickUrl)) {
          return;
        }
        var ad = payload.ad;
        var root = el.attachShadow ? el.attachShadow({ mode: 'open' }) : el;
        if (!el.attachShadow) {
          while (root.firstChild) root.removeChild(root.firstChild);
        }
        if (zone === 'native') {
          renderNative(root, ad);
        } else {
          renderBanner(root, ad);
        }
      })
      .catch(function () {
        // Silent graceful fallback if network/ad server is unreachable
      });
  }

  function scanZones() {
    var zones = document.querySelectorAll('.kielads-zone');
    for (var i = 0; i < zones.length; i++) {
      loadZone(zones[i]);
    }
  }

  window.KielAdsRefresh = scanZones;

  if (!window.__kieladsObserverAttached && typeof MutationObserver !== 'undefined') {
    window.__kieladsObserverAttached = true;
    try {
      var obs = new MutationObserver(function () {
        scanZones();
      });
      if (document.body) {
        obs.observe(document.body, { childList: true, subtree: true });
      }
    } catch (_) {}
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', scanZones);
  } else {
    scanZones();
  }
})();
`;
}

export function buildPopunderScript(): string {
  return `(function () {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (window.__kieladsPopunderAttached) return;
  window.__kieladsPopunderAttached = true;

  var scriptSrc = '';
  try {
    if (document.currentScript && document.currentScript.src) {
      scriptSrc = document.currentScript.src;
    } else {
      var scripts = document.getElementsByTagName('script');
      for (var i = scripts.length - 1; i >= 0; i--) {
        if (scripts[i].src && scripts[i].src.indexOf('popunder.js') !== -1) {
          scriptSrc = scripts[i].src;
          break;
        }
      }
    }
  } catch (_) {}

  var baseUrl = window.location.origin;
  var pubId = '';
  try {
    if (scriptSrc) {
      var parsed = new URL(scriptSrc);
      baseUrl = parsed.origin;
      pubId = parsed.searchParams.get('pub') || '';
    }
  } catch (_) {}

  var CAP_MS = 60 * 60 * 1000; // 1 hour per visitor
  var STORAGE_KEY = 'kielads_pop_' + (pubId || 'default');

  function getLastShown() {
    try {
      var val = window.localStorage.getItem(STORAGE_KEY);
      if (val) return parseInt(val, 10) || 0;
    } catch (_) {}
    try {
      var match = document.cookie.match(new RegExp('(?:^|; )' + STORAGE_KEY.replace(/[^a-zA-Z0-9_-]/g, '') + '=([^;]*)'));
      if (match) return parseInt(decodeURIComponent(match[1]), 10) || 0;
    } catch (_) {}
    return 0;
  }

  function setLastShown(ts) {
    try {
      window.localStorage.setItem(STORAGE_KEY, String(ts));
    } catch (_) {}
    try {
      var expires = new Date(ts + CAP_MS).toUTCString();
      document.cookie = STORAGE_KEY.replace(/[^a-zA-Z0-9_-]/g, '') + '=' + ts + '; expires=' + expires + '; path=/; SameSite=Lax';
    } catch (_) {}
  }

  var now = Date.now();
  if (now - getLastShown() < CAP_MS) {
    return;
  }

  var prefetchedClickUrl = null;
  var endpoint =
    baseUrl +
    '/api/serve-ad?zone=popunder&pub=' +
    encodeURIComponent(pubId) +
    '&mode=prefetch';

  fetch(endpoint, { method: 'GET', mode: 'cors', credentials: 'omit' })
    .then(function (res) {
      if (!res.ok) return null;
      return res.json();
    })
    .then(function (payload) {
      if (payload && payload.ad && typeof payload.ad.clickUrl === 'string' && /^https?:\\/\\//i.test(payload.ad.clickUrl)) {
        prefetchedClickUrl = payload.ad.clickUrl + '&type=popunder';
      }
    })
    .catch(function () {});

  function handleFirstClick() {
    if (!prefetchedClickUrl) return;
    if (Date.now() - getLastShown() < CAP_MS) return;
    setLastShown(Date.now());
    try {
      var win = window.open(prefetchedClickUrl, '_blank', 'noopener,noreferrer');
      if (win) {
        try { win.blur(); } catch (_) {}
        try { window.focus(); } catch (_) {}
      }
    } catch (_) {}
  }

  document.addEventListener('click', handleFirstClick, { capture: true, once: true });
})();
`;
}
