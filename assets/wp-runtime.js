/* 静态站 × WordPress 前台运行时：列表页与详情页都只做展示 */
(function () {
  var C = window.WP_CFG; if (!C) return;
  var API = (C.api || '').replace(/\/$/, '');
  function dec(s) {
    var t = document.createElement('textarea'); t.innerHTML = String(s == null ? '' : s);
    return t.value; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function fill(tpl, map) { return String(tpl || '')
    .replace(/\s(srcset|sizes|data-srcset|data-src|data-original|data-lazy-src)="[^"]*"/gi, '')
    .replace(/__([A-Z]+)__/g, function (m, k) { return map[k] != null ? map[k] : ''; }); }
  function abs(u) { return u && u.indexOf('/') === 0 ? C.origin + u : u; }

  function fetchJSON(url) {
    return fetch(url, { credentials: 'omit' }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
  }

  function loadCatalog() {
    var grid = document.getElementById('wp-catalog'); if (!grid) return;
    grid.innerHTML = '<div style="padding:40px 0;opacity:.6">Loading products…</div>';
    var all = [], page = 1;
    (function next() {
      var qs = '/products?brand=' + encodeURIComponent(C.brand) + '&per_page=100&page=' + page
        + (C.category ? '&category=' + encodeURIComponent(C.category) : '');
      fetchJSON(API + qs)
        .then(function (j) {
          all = all.concat(j.items || []);
          if (page < (j.pages || 1)) { page++; next(); return; }
          grid.innerHTML = all.map(function (p) {
            return fill(C.cardTpl, {
              HREF: fill(C.urlTpl, { SLUG: p.slug }),
              IMG: abs(p.cover || ''),
              TITLE: esc(dec(p.title))
            });
          }).join('');
          document.querySelectorAll('.pagination, ul.pagination, .page-numbers').forEach(function (e) { e.remove(); });
          if (C.onReady) C.onReady(grid);
        })
        .catch(function (e) {
          grid.innerHTML = '<div style="padding:40px 0;opacity:.6">Products are temporarily unavailable.</div>';
          console.error(e);
        });
    })();
  }

  function specTable(specs) {
    if (!specs || !specs.length) return '';
    var rows = specs.filter(function (r) { return r && r.label; }).map(function (r) {
      return '<tr><th style="text-align:left;font-weight:600;padding:10px 14px;border-bottom:1px solid #e8e8e8;width:38%;vertical-align:top">' +
        esc(r.label) + '</th><td style="padding:10px 14px;border-bottom:1px solid #e8e8e8">' + esc(r.value) + '</td></tr>';
    }).join('');
    return '<h3 style="margin:32px 0 12px;font-size:20px">Specifications</h3>' +
      '<table style="width:100%;border-collapse:collapse;font-size:15px">' + rows + '</table>';
  }

  function setMeta(img, p) {
    function m(attr, name, val) {
      var n = document.querySelector('meta[' + attr + '="' + name + '"]');
      if (!n) { n = document.createElement('meta'); n.setAttribute(attr, name); document.head.appendChild(n); }
      n.setAttribute('content', val);
    }
    m('property', 'og:title', dec(p.title));
    m('property', 'og:url', location.origin + location.pathname + location.search);
    if (img) m('property', 'og:image', img);
    var d = document.querySelector('meta[name="description"]');
    if (d && p.excerpt) d.setAttribute('content', p.excerpt);
  }

  /* 服务端 rewrite 不改变浏览器地址栏，详情 slug 需从路径解析 */
  function slugFromPath() {
    var p = location.pathname.replace(/\/+$/, '');
    var m = p.match(/\/(?:products|product)\/([^\/]+)$/);
    if (m) return decodeURIComponent(m[1]);
    var f = p.match(/\/([^\/]+)\.html$/);
    if (f && f[1] !== 'product') return decodeURIComponent(f[1]);
    return '';
  }

  function loadProduct() {
    var titleEl = document.querySelector('[data-wp-title]');
    /* 列表页既没有 slug 参数也没有详情路径时不执行详情渲染 */
    if (!/[?&]slug=/.test(location.search) && !slugFromPath() && document.getElementById('wp-catalog')) return;
    if (!titleEl) {
      titleEl = document.createElement('h1'); titleEl.setAttribute('data-wp-title', '');
      var anchor = document.querySelector('[data-wp-desc]');
      if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(titleEl, anchor);
      else document.body.insertBefore(titleEl, document.body.firstChild);
    }
    var q = new URLSearchParams(location.search);
    var slug = q.get('slug') || slugFromPath() || C.defaultSlug;
    if (!slug) { titleEl.textContent = 'Product not found'; return; }
    fetchJSON(API + '/products/' + encodeURIComponent(slug)).then(function (p) {
      titleEl.textContent = dec(p.title);
      document.title = dec(p.title) + (C.titleSuffix ? ' - ' + C.titleSuffix : '');
      var img = p.cover || (p.gallery && p.gallery[0]) || '';
      setMeta(abs(img), p);

      var sp = document.querySelector("[data-wp-specs]");
      if (sp) {
        var rows = [];
        if (p.moq) rows.push(["MOQ", p.moq]);
        if (p.lead_time) rows.push(["Lead time", p.lead_time]);
        if (p.model) rows.push(["Model", p.model]);
        if (p.certs && (p.certs.length || p.certs)) rows.push(["Certifications", [].concat(p.certs).join(" · ")]);
        if (rows.length) {
          sp.innerHTML = rows.map(function (r) {
            return '<div class="cp-spec-item"><span class="cp-spec-label">' + esc(dec(r[0])) +
              '</span><span class="cp-spec-value">' + esc(dec(r[1])) + '</span></div>';
          }).join("");
        } else { sp.style.display = "none"; }
      }
      var badge = document.querySelector("[data-wp-model]");
      if (badge) { if (p.model) { badge.textContent = dec(p.model); badge.style.display = ""; } else { badge.style.display = "none"; } }
      var g = document.querySelector('[data-wp-gallery]');
      /* 模板没有图库容器时自动创建一个，保证每个详情页都有主图/组图 */
      if (!g) {
        g = document.createElement('div');
        g.setAttribute('data-wp-gallery', '');
        g.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px;margin:0 0 26px';
        (titleEl.parentNode || document.body).insertBefore(g, titleEl);
        var autoImgs = (p.gallery && p.gallery.length ? p.gallery : [img]).filter(Boolean);
        for (var k = 0; k < autoImgs.length; k++) {
          var am = document.createElement('img');
          am.setAttribute('src', abs(autoImgs[k]));
          am.setAttribute('alt', dec(p.title));
          am.setAttribute('loading', 'lazy');
          am.style.cssText = 'width:100%;height:auto;border:1px solid #eee;border-radius:8px;background:#fafafa';
          g.appendChild(am);
        }
      }
      if (g) {
        var imgs = (p.gallery && p.gallery.length ? p.gallery : [img]).filter(Boolean);
        if (!g.querySelector("img") && imgs.length) {
          var lim = Math.min(imgs.length, 8);
          for (var q0 = 0; q0 < lim; q0++) {
            var e0 = document.createElement("img");
            e0.setAttribute("src", abs(imgs[q0]));
            e0.setAttribute("alt", dec(p.title));
            e0.setAttribute("loading", q0 ? "lazy" : "eager");
            g.appendChild(e0);
          }
        }
        var nodes = g.querySelectorAll('img');
        if (imgs.length && nodes.length) {
          for (var i = 0; i < nodes.length; i++) {
            nodes[i].setAttribute('src', abs(imgs[i % imgs.length]));
            nodes[i].setAttribute('alt', dec(p.title));
            nodes[i].removeAttribute('data-src');
            nodes[i].removeAttribute('data-srcset');
            nodes[i].removeAttribute('srcset');
          }
          /* 图比页面上多时，克隆最后一个节点补齐，避免只显示一张 */
          var last = nodes[nodes.length - 1];
          for (var j = nodes.length; j < imgs.length; j++) {
            var clone = last.cloneNode(true);
            clone.setAttribute('src', abs(imgs[j]));
            clone.removeAttribute('data-src'); clone.removeAttribute('srcset'); clone.removeAttribute('data-srcset');
            last.parentNode.appendChild(clone);
          }
        }
      }
      var d = document.querySelector('[data-wp-desc]');
      if (d) {
        var body = p.content || '';
        if (!body && p.excerpt) body = '<p>' + esc(p.excerpt) + '</p>';
        d.innerHTML = body + (document.querySelector('[data-wp-specs]') ? '' : specTable(p.specs));
        if (!body && !(p.specs && p.specs.length)) d.style.display = 'none';
      }
      var c = document.querySelector('[data-wp-crumb]');
      if (c) c.textContent = dec(p.title);
      var crumbCat = document.querySelector('[data-wp-cat]');
      if (crumbCat && p.categories && p.categories[0]) crumbCat.textContent = p.categories[0].name;
      document.dispatchEvent(new CustomEvent('wp-product-loaded', { detail: p }));
    }).catch(function (e) {
      titleEl.textContent = 'Product not found';
      console.error(e);
    });
  }

  if (document.readyState !== 'loading') { loadCatalog(); loadProduct(); }
  else document.addEventListener('DOMContentLoaded', function () { loadCatalog(); loadProduct(); });
})();
