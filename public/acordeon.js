(function () {
  var CHEV = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';

  // Texto con **negritas** -> nodos seguros (sin innerHTML).
  function inline(el, txt) {
    txt.split('**').forEach(function (part, i) {
      if (!part) return;
      if (i % 2) { var b = document.createElement('strong'); b.textContent = part; el.appendChild(b); }
      else el.appendChild(document.createTextNode(part));
    });
    return el;
  }
  function tag(name, cls, txt) {
    var e = document.createElement(name);
    if (cls) e.className = cls;
    if (txt != null) inline(e, txt);
    return e;
  }

  // Convierte el texto del archivo en una estructura de apartados.
  function parse(text) {
    var pre = [], items = [], item = null, sub = null, ul = null, par = null;
    function target() { return sub ? sub.nodes : (item ? item.nodes : pre); }
    function flush() { par = null; }
    text.split('\n').forEach(function (raw) {
      var l = raw.replace(/\s+$/, '');
      var m;
      if (!l.trim()) { flush(); ul = null; return; }
      if ((m = l.match(/^#\s+(.*)$/)) && l.charAt(1) === ' ' && l.charAt(2) !== '#') {
        var f = m[1].split('|');
        item = { id: f[0], label: f.length > 2 ? f[1] : '', title: f[f.length - 1], nodes: [] };
        items.push(item); sub = null; ul = null; flush(); return;
      }
      if ((m = l.match(/^##\s+(.*)$/)) && l.charAt(2) === ' ') {
        if (!item) return;
        sub = { title: m[1], nodes: [] };
        (item.subs = item.subs || []).push(sub); item.nodes.push({ sub: sub }); ul = null; flush(); return;
      }
      if ((m = l.match(/^###\s+(.*)$/))) { target().push({ h: m[1] }); ul = null; flush(); return; }
      if ((m = l.match(/^-\s+(.*)$/))) {
        if (!ul) { ul = { ul: [] }; target().push(ul); }
        ul.ul.push(m[1]); return;
      }
      if ((m = l.match(/^>\s?(.*)$/))) { target().push({ note: m[1] }); flush(); return; }
      if (par) par.p += ' ' + l.trim();
      else { par = { p: l.trim() }; target().push(par); }
    });
    return { pre: pre, items: items };
  }

  function fill(box, nodes, level) {
    var inSub = false;
    nodes.forEach(function (n) {
      if (n.sub) {
        if (!inSub) { box._wrap = tag('div', 'ac ac-sub'); box.appendChild(box._wrap); inSub = true; }
        box._wrap.appendChild(panel(null, '', n.sub.title, n.sub.nodes, 2));
        return;
      }
      if (n.h) box.appendChild(tag('h4', 'ac-h4', n.h));
      else if (n.p) box.appendChild(tag('p', '', n.p));
      else if (n.note) box.appendChild(tag('p', 'ac-note', n.note));
      else if (n.ul) { var u = tag('ul'); n.ul.forEach(function (t) { u.appendChild(tag('li', '', t)); }); box.appendChild(u); }
    });
  }

  function panel(id, label, title, nodes, level) {
    var it = tag('div', 'ac-item'); if (id) it.id = id;
    var h = document.createElement('button');
    h.type = 'button'; h.className = 'ac-btn'; h.setAttribute('aria-expanded', 'false');
    var t = tag('span', 'ac-t');
    if (label) t.appendChild(tag('span', 'ac-lbl', label));
    t.appendChild(tag('span', 'ac-ttl', title));
    h.appendChild(t);
    var c = document.createElement('span'); c.className = 'ac-chev'; c.innerHTML = CHEV; h.appendChild(c);
    var p = tag('div', 'ac-p'), inn = tag('div', 'ac-in'), body = tag('div', 'ac-body');
    fill(body, nodes, level); inn.appendChild(body); p.appendChild(inn);
    it.appendChild(h); it.appendChild(p);
    h.addEventListener('click', function () { toggle(it); });
    return it;
  }
  function toggle(it, force) {
    var open = force == null ? !it.classList.contains('open') : force;
    it.classList.toggle('open', open);
    it.firstChild.setAttribute('aria-expanded', open ? 'true' : 'false');
  }

  // Dibuja el acordeón dentro de "root". Devuelve los apartados creados.
  function render(root, text, opts) {
    opts = opts || {};
    var d = parse(text);
    root.textContent = '';
    if (d.pre.length && opts.pre) {
      d.pre.forEach(function (n) { if (n.p) opts.pre.appendChild(tag('p', '', n.p)); });
    }
    var wrap = tag('div', 'ac');
    d.items.forEach(function (it) { wrap.appendChild(panel(it.id, it.label, it.title, it.nodes, 1)); });
    root.appendChild(wrap);

    if (opts.toolbar) {
      var tb = tag('div', 'ac-tools');
      [['Expandir todo', true], ['Contraer todo', false]].forEach(function (x) {
        var b = document.createElement('button'); b.type = 'button'; b.className = 'ac-tool'; b.textContent = x[0];
        b.addEventListener('click', function () { wrap.querySelectorAll(':scope > .ac-item').forEach(function (i) { toggle(i, x[1]); }); });
        tb.appendChild(b);
      });
      root.insertBefore(tb, wrap);
    }
    function irAlHash() {
      var id = decodeURIComponent((location.hash || '').slice(1));
      if (!id) return;
      var e = document.getElementById(id);
      if (e && e.classList.contains('ac-item')) { toggle(e, true); setTimeout(function () { e.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 60); }
    }
    irAlHash();
    window.addEventListener('hashchange', irAlHash);
    return wrap;
  }
  window.YoliaAcc = { render: render };
})();