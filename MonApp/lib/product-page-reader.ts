/**
 * Lecture d'une fiche produit ouverte dans l'app (WebView de l'admin).
 *
 * Script exécuté DANS la page du vendeur (AliExpress, SHEIN, Amazon, Temu…) :
 * il relève ce qui est affiché — nom, prix, prix barré, photos, couleurs,
 * tailles, description — et l'envoie à l'app, qui le transmet au serveur.
 * Il ne clique sur rien et ne contourne rien : si le site demande une
 * vérification ou une connexion, c'est l'admin qui la fait dans la page.
 */
export const READ_PRODUCT_JS = String.raw`(function () {
  try {
    var MONEY = /(?:[€$£₪]|CHF|EUR|USD|ILS)\s?\d[\d\s.,]*|\d[\d\s.,]*\s?(?:[€$£₪]|CHF|EUR|USD|ILS)/;
    var clip = function (s, n) { return String(s || '').replace(/[ \t\u00a0\u202f]+/g, ' ').trim().slice(0, n); };
    var all = function (sel, root) { try { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); } catch (e) { return []; } };
    var one = function (sel) { return all(sel)[0] || null; };
    var text = function (el) { return el ? (el.innerText || el.textContent || '') : ''; };
    var host = location.hostname;
    var amazon = /(^|\.)amazon\./.test(host);

    var metas = {};
    all('meta[property],meta[name],meta[itemprop]').forEach(function (m) {
      var k = (m.getAttribute('property') || m.getAttribute('name') || m.getAttribute('itemprop') || '').toLowerCase();
      if (/^(og:|product:|twitter:|description$)/.test(k) && m.content && !metas[k]) metas[k] = m.content.slice(0, 3000);
    });

    var size = 0;
    var jsonld = all('script[type*="ld+json"]').map(function (s) { return s.textContent || ''; }).filter(function (t) {
      if (!/Product/.test(t) || size + t.length > 700000) return false;
      size += t.length; return true;
    });

    // ── Prix affiché ──
    var visible = function (el) { var r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
    var struck = function (el) {
      for (var e = el, i = 0; e && i < 4; e = e.parentElement, i++) {
        if (/^(DEL|S|STRIKE)$/.test(e.tagName) || /line-through/.test(getComputedStyle(e).textDecorationLine || getComputedStyle(e).textDecoration || '')) return true;
      }
      return false;
    };
    var price = '', oldPrice = '';
    if (amazon) {
      // Zones officielles du prix : ailleurs, ce sont d'autres articles.
      var zone = '#corePriceDisplay_mobile_feature_div,#corePriceDisplay_desktop_feature_div,#corePrice_feature_div,#corePrice_mobile_feature_div,#apex_desktop,#apex_mobile_feature_div,[id^="corePrice"],[id^="apex"],#mobile_buybox,#buybox';
      zone.split(',').forEach(function (z) {
        var root = one(z); if (!root) return;
        var p = all('.priceToPay .a-offscreen,.apexPriceToPay .a-offscreen,.priceToPay,.a-price:not(.a-text-price) .a-offscreen,.a-price:not(.a-text-price)', root).map(function (e) { return e.textContent; }).filter(function (t) { return MONEY.test(t); })[0];
        if (p && !price) price = clip(p.match(MONEY)[0], 40);
        var o = all('.basisPrice .a-offscreen,.a-text-price[data-a-strike="true"] .a-offscreen', root).map(function (e) { return e.textContent; }).filter(function (t) { return MONEY.test(t); })[0];
        if (o && !oldPrice) oldPrice = clip(o.match(MONEY)[0], 40);
      });
    } else {
      var best = 0, bestOld = null, limit = Math.max(window.innerHeight * 2.2, 1600);
      var nodes = all('body *');
      for (var i = 0; i < nodes.length && i < 9000; i++) {
        var el = nodes[i];
        if (el.children.length > 6 || /^(SCRIPT|STYLE|NOSCRIPT|OPTION)$/.test(el.tagName)) continue;
        var t = clip(el.textContent, 60);
        if (!t || t.length > 34 || !/\d/.test(t)) continue;
        var m = t.match(MONEY); if (!m || m[0].length < t.length * 0.6) continue;
        // Un prix dans un lien ou une carte appartient à un autre article.
        if (el.closest('a[href]') || !visible(el)) continue;
        var top = el.getBoundingClientRect().top + window.scrollY; if (top > limit) continue;
        if (struck(el)) { if (!bestOld) bestOld = m[0]; continue; }
        // Le plus gros prix écrit en haut de la page est celui de l'article.
        var big = 0;
        [el].concat(all('*', el)).forEach(function (x) { if (/\d/.test(x.textContent)) big = Math.max(big, parseFloat(getComputedStyle(x).fontSize) || 0); });
        var score = big * 10 - top / 100;
        if (score > best) { best = score; price = clip(m[0], 40); }
      }
      if (bestOld) oldPrice = clip(bestOld, 40);
    }

    // ── Photos ──
    var images = [];
    var add = function (u) { if (u && /^(https?:)?\/\//.test(u) && images.indexOf(u) < 0 && images.length < 30) images.push(u); };
    if (amazon) {
      all('script').forEach(function (s) {
        var c = s.textContent || ''; if (c.indexOf('colorImages') < 0 && c.indexOf('hiRes') < 0) return;
        var re = /"hiRes":"(https:[^"]+)"/.test(c) ? /"hiRes":"(https:[^"]+)"/g : /"large":"(https:[^"]+)"/g, x; while ((x = re.exec(c))) add(x[1].replace(/\\u002F/g, '/').replace(/\\\//g, '/'));
      });
      all('#landingImage,#main-image,[data-old-hires]').forEach(function (im) { add(im.getAttribute('data-old-hires') || im.src); });
      all('#image-block img,#imageBlock img,#altImages img').forEach(function (im) { if (im.naturalWidth >= 300) add(im.currentSrc || im.src); });
    } else {
      all('img').forEach(function (im) {
        var r = im.getBoundingClientRect(), y = r.top + window.scrollY;
        var w = im.naturalWidth, h = im.naturalHeight;
        if (y > window.innerHeight * 1.3 || w < 280 || h < 280 || w / h > 2 || h / w > 2.4) return;
        if (r.width && r.width < window.innerWidth * 0.3) return;
        var link = im.closest('a[href]');
        if (link && link.href.split('#')[0] !== location.href.split('#')[0] && /item|product|goods|-p-|-g-|\/dp\//.test(link.href)) return;
        add(im.currentSrc || im.src);
      });
    }

    // ── Couleurs, tailles et autres choix ──
    var options = [];
    var label = function (el) {
      var img = el.querySelector && el.querySelector('img[alt],img[title]');
      return clip(el.getAttribute('aria-label') || el.getAttribute('title') || text(el) || el.value || (img && (img.alt || img.title)) || '', 60).split('\n')[0];
    };
    var push = function (name, values) {
      name = clip(name, 60).split(/[:：\n]/)[0].trim();
      var seen = {}; values = values.map(function (v) { return clip(v, 60); }).filter(function (v) { if (!v || seen[v]) return false; seen[v] = 1; return true; });
      if (!name || !values.length || values.length > 60 || options.length >= 8) return;
      if (/quantit|qty|livraison|shipping|pays|country|langue|language|devise|currency|trier|sort/i.test(name)) return;
      if (options.some(function (o) { return o.name === name; })) return;
      options.push({ name: name, values: values });
    };
    if (amazon) {
      ['color_name', 'size_name', 'style_name', 'pattern_name'].forEach(function (k) {
        var fr = { color_name: 'Couleur', size_name: 'Taille', style_name: 'Style', pattern_name: 'Motif' }[k];
        var box = all('#variation_' + k + ',#inline-twister-row-' + k + ',#inline-twister-expander-content-' + k);
        var vals = [];
        box.forEach(function (b) { all('li img[alt],li .swatch-title-text-display,option', b).forEach(function (e) { vals.push(e.alt || clip(text(e) || e.textContent, 60)); });
          // Version mobile : « La couleur est / Bordeaux / Le prix actuel est… »
          all('li', b).forEach(function (e) { var x = (e.textContent || '').match(/(?:couleur|taille|style|motif|colou?r|size|pattern)(?: est| is)\s*:?\s*\n?\s*([^\n]{1,60}?)\s*(?:\n|Le prix|Current|The current|$)/i); if (x) vals.push(x[1]); }); });
        var cur = one('#variation_' + k + ' .selection,#inline-twister-expanded-dimension-text-' + k);
        if (cur) vals.unshift(text(cur));
        push(fr, vals);
      });
    } else {
      all('select').forEach(function (s) {
        var lab = s.id && one('label[for="' + s.id.replace(/"/g, '') + '"]');
        push(text(lab) || s.getAttribute('aria-label') || s.name, all('option', s).filter(function (o) { return o.value; }).map(function (o) { return o.textContent; }));
      });
      all('[role="radiogroup"],fieldset').forEach(function (g) {
        var head = g.querySelector('legend') || document.getElementById(g.getAttribute('aria-labelledby') || '-');
        push(g.getAttribute('aria-label') || text(head), all('[role="radio"],input[type="radio"]', g).map(label));
      });
      // AliExpress / SHEIN / Temu : un titre « Couleur : … » suivi de vignettes.
      all('[class*="sku" i],[class*="size" i],[class*="color" i],[class*="spec" i]').forEach(function (g) {
        if (g.children.length < 2 || g.children.length > 12 || options.length >= 8) return;
        var first = clip(text(g).split('\n')[0], 60);
        if (!/^(couleur|color|colour|taille|size|longueur|length|style|mod[eè]le|quantit[eé] par|pointure|dimension|צבע|מידה)/i.test(first)) return;
        var items = all('[class*="item" i],[class*="radio" i],[class*="option" i],li,button', g).filter(function (e) { return e.children.length < 5 && label(e) && label(e) !== first; });
        push(first, items.map(label));
      });
    }

    // ── Description ──
    var description = '';
    var DESC = amazon
      ? ['#feature-bullets li', '#productFactsDesktopExpander li', '#productFactsMobileExpander li', '#productDescription', '#productDescription_feature_div p']
      : ['[itemprop="description"]', '.product-intro__description-table-item', '[class*="description-table" i] > *', '[class*="product-description" i]', '[class*="productDescription" i]', '#product-description', '#nav-specification li', '[class*="specification--prop" i]', '[class*="description" i]', '[class*="detail-attr" i]'];
    for (var d = 0; d < DESC.length && description.length < 40; d++) {
      var parts = all(DESC[d]).map(function (e) { var v = clip(text(e) || e.textContent, 1500); return v.replace(/\s*\n+\s*/g, v.length < 120 ? ' : ' : '\n'); }).filter(function (x, n, a) { return x.length > 2 && a.indexOf(x) === n; });
      var joined = parts.slice(0, 40).join('\n').slice(0, 5500);
      if (joined.length > description.length) description = joined;
    }

    var h1 = '';
    if (amazon) h1 = text(one('#productTitle,#title')); else all('h1').forEach(function (h) { var v = clip(text(h), 400); if (!h1 && v.length > 5) h1 = v; });
    if (!h1) { var tt = one('[class*="product-title" i],[class*="productTitle" i],[class*="goods-name" i],[class*="title--wrap" i],[class*="titleText" i]'); h1 = clip(text(tt), 400); }
    // AliExpress mobile n'a pas de <h1> : le nom est dans le titre de la page.
    if (!h1 && !amazon) {
      var named = [metas['og:title'], metas['twitter:title'], document.title].map(function (x) { return clip(x, 400); })
        .filter(function (x) { return x.length > 12 && !/^(aliexpress|shein|temu)\b/i.test(x); })[0];
      if (named) h1 = named;
    }

    // Amazon : la page change souvent de présentation ; le nom reste dans son titre.
    if (!h1 && amazon && /\/(dp|gp\/product|gp\/aw\/d)\//.test(location.pathname)) {
      var at = clip(document.title, 400).replace(/^Amazon\.[a-z.]+\s*:\s*/i, '').replace(/\s*:\s*Amazon\.[a-z.]+.*$/i, '');
      if (at.length > 12 && !/^amazon/i.test(at)) h1 = at;
    }

    // Le site demande une vérification ou une connexion : à l'admin de la faire.
    var top = clip(document.body ? document.body.innerText : '', 1500);
    var challenge = /captcha|challenge|\/login|signin|punish/i.test(location.href)
      || /(êtes humain|suis humain|are human|not a robot|pas un robot|faites glisser|slide to verify|verify you|saisissez les caract|enter the characters)/i.test(top)
      || !!one('iframe[src*="captcha" i],iframe[src*="punish" i],iframe[src*="challenge" i]');

    // Amazon demande parfois un simple appui sur « Continuer les achats ».
    if (amazon && !h1 && /(continuer (les|vos) achats|continue shopping)/i.test(top)) challenge = true;

    var hasPrice = !!price || !!metas['product:price:amount'] || !!metas['og:price:amount'] || /"(low)?price"\s*:/i.test(jsonld.join(''));
    var payload = {
      type: 'product-page',
      challenge: challenge,
      missing: [!clip(h1, 400) && !jsonld.length ? 'le nom' : '', hasPrice ? '' : 'le prix', images.length || jsonld.length ? '' : 'la photo'].filter(Boolean),
      ready: !!(clip(h1, 400) || jsonld.length) && hasPrice && (images.length > 0 || jsonld.length > 0),
      page: {
        url: location.href, title: document.title, h1: clip(h1, 400), metas: metas, jsonld: jsonld,
        dom: { price: price, oldPrice: oldPrice, description: description, images: images, options: options }
      }
    };
    window.ReactNativeWebView.postMessage(JSON.stringify(payload));
  } catch (e) {
    window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'product-page', ready: false, error: String(e && e.message || e) }));
  }
})(); true;`;
