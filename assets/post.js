// 글을 읽고 쓰는 곳. 글 목록, 글 창, 편집기가 같이 쓴다.
// 글은 posts 폴더의 파일이다: <이름>.txt (머리말 + 본문), img/ (글 속 이미지), index.json (글 목록).
//
// 쓰기는 주인만 할 수 있다.
//   내 컴퓨터(localhost 미리보기): 미리보기 서버가 파일을 바로 고친다.
//   실제 사이트: 브라우저에 넣어 둔 GitHub 토큰으로 저장소의 파일을 고친다. 토큰이 없으면 읽기만 된다.
(function () {
  var REPO = 'cnozv/cnozv.github.io';
  var BRANCH = 'main';
  var KEY = 'post-token';
  var meta = function (name, fallback) { var m = document.querySelector('meta[name="' + name + '"]'); return m ? m.content : fallback; };
  var BASE = meta('posts-base', 'posts/');        // 페이지에서 본 글 폴더 주소
  var REPO_PATH = meta('posts-path', 'posts/');    // 저장소(또는 내 컴퓨터의 저장소 폴더) 안에서의 글 폴더 위치
  var LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  // 비공개 글 폴더: 내 컴퓨터에만 있다. 사이트에는 올라가지 않으므로 내 컴퓨터의 미리보기에서만 읽고 쓴다
  var PBASE = meta('posts-private-base', '');
  var PPATH = meta('posts-private-path', '');

  function token() { try { return localStorage.getItem(KEY) || ''; } catch (e) { return ''; } }
  function setToken(t) { try { if (t) localStorage.setItem(KEY, t); else localStorage.removeItem(KEY); } catch (e) {} }
  function mode() { return LOCAL ? 'local' : (token() ? 'github' : 'none'); }

  function b64(bytes) { var s = ''; for (var i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(s); }
  function unb64(str) { var s = atob(str.replace(/\s/g, '')); var a = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a; }
  function gh(path, opt) {
    opt = opt || {};
    opt.headers = Object.assign({ Authorization: 'Bearer ' + token(), Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' }, opt.headers || {});
    return fetch('https://api.github.com/repos/' + REPO + '/contents/' + encodeURI(REPO_PATH + path) + (opt.method ? '' : '?ref=' + BRANCH + '&t=' + Date.now()), opt);
  }

  // 글 파일을 글자로 읽는다. 없으면 null.
  // 주인이 실제 사이트에서 볼 때는 저장소에서 바로 읽어서, 방금 저장한 내용이 사이트에 퍼지기 전에도 보인다.
  function read(path) {
    if (mode() === 'github') {
      return gh(path).then(function (r) {
        if (r.status === 404) return null;
        if (!r.ok) throw new Error('GitHub 에서 읽지 못했습니다 (' + r.status + ')');
        return r.json().then(function (j) { return new TextDecoder().decode(unb64(j.content)); });
      });
    }
    return fetch(BASE + path, { cache: 'no-store' }).then(function (r) { return r.ok ? r.text() : null; });
  }

  // 글 파일을 쓴다. data 는 글자 또는 파일(이미지).
  function write(path, data, message, priv) {
    if (priv && mode() !== 'local') return Promise.reject(new Error('비공개 글은 내 컴퓨터에서만 저장할 수 있습니다.'));
    var bytes = typeof data === 'string' ? Promise.resolve(new TextEncoder().encode(data)) : data.arrayBuffer().then(function (b) { return new Uint8Array(b); });
    if (mode() === 'local') {
      return bytes.then(function (u) {
        return fetch('/__write?path=' + encodeURIComponent((priv ? PPATH : REPO_PATH) + path), { method: 'PUT', body: u });
      }).then(function (r) { if (!r.ok) throw new Error('내 컴퓨터에 저장하지 못했습니다 (' + r.status + ')'); });
    }
    if (mode() === 'github') {
      return Promise.all([bytes, gh(path).then(function (r) { return r.ok ? r.json() : null; })]).then(function (v) {
        var body = { message: message || ('글 저장: ' + path), content: b64(v[0]), branch: BRANCH };
        if (v[1] && v[1].sha) body.sha = v[1].sha;
        return gh(path, { method: 'PUT', body: JSON.stringify(body) });
      }).then(function (r) {
        if (r.status === 401 || r.status === 403) throw new Error('토큰이 맞지 않거나 권한이 없습니다 (' + r.status + ')');
        if (!r.ok) throw new Error('GitHub 에 저장하지 못했습니다 (' + r.status + ')');
      });
    }
    return Promise.reject(new Error('저장할 수 없습니다. 토큰을 먼저 넣어 주세요.'));
  }

  function index() { return read('index.json').then(function (t) { try { return t ? JSON.parse(t) : []; } catch (e) { return []; } }); }
  // 비공개 글 (내 컴퓨터에서만)
  function hasPrivate() { return LOCAL && !!PBASE; }
  function readPrivate(path) { return hasPrivate() ? fetch(PBASE + path, { cache: 'no-store' }).then(function (r) { return r.ok ? r.text() : null; }) : Promise.resolve(null); }
  function privateIndex() { return readPrivate('index.json').then(function (t) { try { return t ? JSON.parse(t) : []; } catch (e) { return []; } }); }
  function remove(path, priv) {
    if (mode() !== 'local') return Promise.reject(new Error('내 컴퓨터에서만 할 수 있습니다.'));
    return fetch('/__write?path=' + encodeURIComponent((priv ? PPATH : REPO_PATH) + path), { method: 'DELETE' }).then(function (r) { if (!r.ok) throw new Error('지우지 못했습니다 (' + r.status + ')'); });
  }
  // 공개 폴더와 비공개 폴더 사이에서 파일을 옮긴다
  function move(path, fromPriv, toPriv) {
    if (mode() !== 'local') return Promise.reject(new Error('내 컴퓨터에서만 할 수 있습니다.'));
    return fetch('/__move?from=' + encodeURIComponent((fromPriv ? PPATH : REPO_PATH) + path) + '&to=' + encodeURIComponent((toPriv ? PPATH : REPO_PATH) + path), { method: 'POST' })
      .then(function (r) { if (!r.ok) throw new Error('옮기지 못했습니다 (' + r.status + ')'); });
  }
  // 맨 위에 고정한 글이 먼저, 그 다음은 최신순
  function sorted(list) { return list.slice().sort(function (a, b) { return (b.pin ? 1 : 0) - (a.pin ? 1 : 0) || (a.order || 1e9) - (b.order || 1e9) || (b.date || '0').localeCompare(a.date || '0'); }); }

  var Store = { base: BASE, mode: mode, canEdit: function () { return mode() !== 'none'; }, privateBase: PBASE, hasPrivate: hasPrivate, read: read, write: write, readPrivate: readPrivate, privateIndex: privateIndex, remove: remove, move: move, index: index, sorted: sorted, token: token, setToken: setToken };
  window.PostStore = Store;

  // ── 글 창: post.html?p=이름 ──
  function slugOf(href) { var m = /[?&]p=([^&#]+)/.exec(href || ''); return m ? decodeURIComponent(m[1]) : ''; }
  function fill(scope, name, text) { var el = scope.querySelector('[data-post="' + name + '"]'); if (el) el.textContent = text || ''; return el; }

  // 각주를 본문 오른쪽 빈 칸에 놓는다. 각주마다 본문에서 그 번호가 달린 줄과 같은 높이에 온다.
  // 오른쪽에 자리가 모자라면(좁은 화면) 아무것도 하지 않아서, 각주는 글 맨 아래에 그대로 있다.
  function sideNotes(text) {
    var ol = text.querySelector('ol.fn');
    var media = text.closest ? text.closest('.d-media') : null;
    if (!ol || !media) return;
    var items = Array.prototype.slice.call(ol.children);
    items.forEach(function (li, n) { li.setAttribute('data-n', n + 1); });
    function place() {
      var cs = getComputedStyle(media);
      var room = media.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - text.offsetWidth;
      if (room < 250) { ol.classList.remove('beside'); items.forEach(function (li) { li.style.top = ''; li.style.width = ''; }); return; }
      ol.classList.add('beside');
      var width = Math.min(room - 36, 300), box = text.getBoundingClientRect(), next = 0;
      items.forEach(function (li) {
        var ref = text.querySelector('[id="fnref-' + li.id.replace(/^fn-/, '') + '"]');
        var top = ref ? ref.getBoundingClientRect().top - box.top - 4 : next;
        if (top < next) top = next; // 앞 각주와 겹치면 그 아래로 민다
        li.style.width = width + 'px';
        li.style.top = top + 'px';
        next = top + li.offsetHeight + 12;
      });
    }
    place();
    // 이미지가 늦게 뜨거나 창 크기가 바뀌어 본문 높이가 달라지면 다시 맞춘다
    if (window.ResizeObserver) { var ro = new ResizeObserver(place); ro.observe(text); ro.observe(media); }
    else window.addEventListener('resize', place);
  }

  function load(scope, slug) {
    var body = scope.querySelector('[data-post="body"]');
    if (!slug || !/^[\w.\-가-힣]+$/.test(slug)) { if (body) body.textContent = '글을 찾지 못했습니다.'; return Promise.resolve(); }
    var priv = false;
    return read(slug + '.txt').then(function (text) {
      if (text !== null) return text;
      return readPrivate(slug + '.txt').then(function (t) { priv = t !== null; return t; });
    }).then(function (text) {
      if (text === null) { body.textContent = '글을 찾지 못했습니다.'; return; }
      var p = window.PostMd.parseFrontmatter(text);
      // 네모 딱지: 분류(채운 딱지)와 키워드
      var e = window.PostMd.entry(slug, text);
      var boxes = scope.querySelector('[data-post="boxes"]');
      if (boxes) {
        boxes.innerHTML = '';
        [e.category || e.kind].concat(e.tags).forEach(function (t, i) { var li = document.createElement('li'); if (i === 0) li.className = 'on'; li.textContent = t; boxes.appendChild(li); });
        if (priv) { var pv = document.createElement('li'); pv.textContent = '비공개'; boxes.appendChild(pv); }
      }
      fill(scope, 'title', p.meta.title);
      var d = fill(scope, 'date', p.meta.date);
      if (d) d.hidden = !p.meta.date;
      // 머리말의 표 항목(예: followup)을 제목 아래에 "항목 | 내용" 표로 보여 준다
      var SPEC = { followup: '후속 질문' };
      var old = scope.querySelector('[data-post="spec"]'); if (old) old.remove();
      var rows = Object.keys(SPEC).filter(function (k) { return p.meta[k]; });
      if (rows.length) {
        var tb = document.createElement('table'); tb.className = 'd-spec'; tb.setAttribute('data-post', 'spec');
        rows.forEach(function (k) {
          var tr = document.createElement('tr'), th = document.createElement('th'), td = document.createElement('td');
          th.scope = 'row'; th.textContent = SPEC[k]; td.textContent = p.meta[k];
          tr.appendChild(th); tr.appendChild(td); tb.appendChild(tr);
        });
        var after = d || scope.querySelector('[data-post="title"]');
        if (after) after.parentNode.insertBefore(tb, after.nextSibling);
      }
      body.innerHTML = window.PostMd.render(p.body, { img: function (s) { return /^https?:/.test(s) ? s : (priv ? PBASE : BASE) + s; } });
      sideNotes(body);
      if (p.meta.title) document.title = p.meta.title + ' | PARK MINJI';
      var edit = scope.querySelector('[data-post="edit"]');
      if (edit && Store.canEdit()) { edit.hidden = false; edit.querySelector('a').href = 'edit.html?p=' + encodeURIComponent(slug); }
    }).catch(function (err) { if (body) body.textContent = err.message; });
  }
  window.PostView = { load: load, slugOf: slugOf };

  // ── 글 목록: 위에서 분류를 고르거나 글에 붙은 키워드를 누르면 그 글만 남는다. 목록으로 보기 / 이미지로 보기를 고를 수 있다 ──
  var ORDER = ['에세이', '리뷰', '후기', '일기'];
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; }
  function listPage(ul) {
    var bar = document.querySelector('[data-posts-filter]');
    var views = document.querySelector('[data-posts-view]');
    var grouped = ul.hasAttribute('data-grouped');   // 분류별로 묶어서 보여 주기 (기록 페이지)
    var fixedCat = ul.dataset.cat || '';              // 한 분류만 보여 주기 (게임 플레이 리뷰의 "리뷰 글")
    var cat = '', tag = '', view = 'cards';           // 기본은 이미지 보기
    try { view = localStorage.getItem('posts-view') || 'cards'; } catch (e) {}
    if (ul.dataset.fixedView) view = ul.dataset.fixedView;
    var lists = [ul];
    function fromHash() {
      tag = '';
      if (fixedCat) { cat = fixedCat; return; }
      if (grouped) { cat = ''; return; }
      try { cat = decodeURIComponent(location.hash.slice(1)); } catch (e) { cat = ''; }
    }
    function apply() {
      lists.forEach(function (l) {
        l.className = 'plist' + (view === 'cards' ? ' cards' : '') + (grouped ? ' wide' : '') + (ul.dataset.size ? ' ' + ul.dataset.size : '');
        var shown = 0;
        Array.prototype.forEach.call(l.children, function (li) {
          li.hidden = !!((cat && li.dataset.cat !== cat) || (tag && li.dataset.tags.split('|').indexOf(tag) === -1));
          if (!li.hidden) shown += 1;
        });
        if (grouped && l.parentNode.tagName === 'SECTION') l.parentNode.hidden = !shown; // 걸러서 빈 묶음은 숨긴다
      });
      document.querySelectorAll('[data-cat-btn]').forEach(function (x) { x.setAttribute('aria-pressed', String(x.dataset.catBtn === cat)); });
      document.querySelectorAll('.plist [data-tag]').forEach(function (x) { x.setAttribute('aria-pressed', String(x.dataset.tag === tag)); });
      if (views) views.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', String(x.dataset.view === view)); });
    }
    function row(i) {
      var href = 'post.html?p=' + encodeURIComponent(i.slug);
      var li = el('li'); li.dataset.cat = i.category || ''; li.dataset.tags = (i.tags || []).join('|');
      var pic = el('a', 'th'); pic.href = href; pic.tabIndex = -1;
      if (i.thumb) { var img = el('img'); img.src = /^https?:/.test(i.thumb) ? i.thumb : (i.priv ? PBASE : BASE) + i.thumb; img.alt = ''; img.loading = 'lazy'; pic.appendChild(img); }
      var box = el('div');
      var t = el('a', 't', i.title || i.slug); t.href = href;
      box.appendChild(t);
      box.appendChild(el('p', 'm', [i.date, grouped ? '' : i.category, i.priv ? '비공개' : ''].filter(Boolean).join(', ')));
      if (i.tags && i.tags.length) {
        var tags = el('ul', 'boxes');
        i.tags.forEach(function (x) { var btn = el('button', '', x); btn.type = 'button'; btn.dataset.tag = x; var w = el('li'); w.appendChild(btn); tags.appendChild(w); });
        box.appendChild(tags);
      }
      li.appendChild(pic); li.appendChild(box);
      return li;
    }
    fromHash();
    index().then(function (list) {
      // 내 컴퓨터에서는 비공개 글도 같이 보여 준다
      return privateIndex().then(function (pv) { return list.concat(pv.map(function (i) { return Object.assign({}, i, { priv: true }); })); });
    }).then(function (list) {
      // data-exclude 에 적힌 분류는 이 목록에서 뺀다 (기록에서는 리뷰를 빼고, 리뷰는 게임 플레이 리뷰에만 둔다)
      var skip = (ul.dataset.exclude || '').split(',').filter(Boolean);
      var posts = sorted(list).filter(function (i) { return (i.kind || '글') === '글' && skip.indexOf(i.category || '') === -1; });
      var cats = [];
      posts.forEach(function (i) { if (i.category && cats.indexOf(i.category) === -1) cats.push(i.category); });
      cats.sort(function (x, y) { var m = ORDER.indexOf(x), n = ORDER.indexOf(y); return (m === -1 ? 99 : m) - (n === -1 ? 99 : n) || x.localeCompare(y); });
      if (grouped) {
        // 분류마다 작은 제목과 목록을 하나씩 만든다. 분류가 없는 글은 맨 뒤에 제목 없이 둔다
        var host = ul.parentNode;
        lists = [];
        cats.concat(posts.some(function (i) { return !i.category; }) ? [''] : []).forEach(function (c) {
          var sec = el('section', 'group wide');
          if (c) { sec.id = 'c-' + c; sec.appendChild(el('h2', '', c)); }
          var l = el('ul', 'plist');
          posts.filter(function (i) { return (i.category || '') === c; }).forEach(function (i) { l.appendChild(row(i)); });
          sec.appendChild(l); host.insertBefore(sec, ul); lists.push(l);
        });
        ul.remove();
      } else {
        if (bar) {
          bar.innerHTML = '';
          [''].concat(cats).forEach(function (c) { var x = el('button', '', c || '전체'); x.type = 'button'; x.dataset.catBtn = c; bar.appendChild(x); });
        }
        ul.innerHTML = '';
        posts.forEach(function (i) { ul.appendChild(row(i)); });
      }
      apply();
    });
    document.addEventListener('click', function (e) {
      var x = e.target.closest && e.target.closest('button[data-cat-btn], .plist button[data-tag], [data-posts-view] button[data-view]');
      if (!x) return;
      if (x.dataset.catBtn !== undefined) { cat = x.dataset.catBtn; tag = ''; history.replaceState(null, '', cat ? '#' + encodeURIComponent(cat) : location.pathname); }
      else if (x.dataset.tag !== undefined) tag = tag === x.dataset.tag ? '' : x.dataset.tag;
      else { view = x.dataset.view; try { localStorage.setItem('posts-view', view); } catch (err) {} }
      apply();
    });
    window.addEventListener('hashchange', function () { fromHash(); apply(); });
  }

  document.addEventListener('DOMContentLoaded', function () {
    // 글 창을 바로 연 경우
    var panel = document.querySelector('body.dpage [data-post="body"]');
    if (panel) load(document, slugOf(location.search));

    // 미리 만들어진 목록(스터디)의 보기 전환: 목록 / 이미지. 기본은 이미지
    Array.prototype.forEach.call(document.querySelectorAll('[data-view-list]'), function (list) {
      var key = 'view-' + list.dataset.viewList, v = 'cards';
      try { v = localStorage.getItem(key) || 'cards'; } catch (e) {}
      var btns = document.querySelectorAll('[data-view-for="' + list.dataset.viewList + '"] button');
      function show() {
        list.classList.toggle('cards', v === 'cards');
        Array.prototype.forEach.call(btns, function (b) { b.setAttribute('aria-pressed', String(b.dataset.view === v)); });
      }
      Array.prototype.forEach.call(btns, function (b) { b.addEventListener('click', function () { v = b.dataset.view; try { localStorage.setItem(key, v); } catch (e) {} show(); }); });
      show();
    });

    // 글 목록
    var ul = document.querySelector('[data-posts]');
    if (ul) {
      listPage(ul);
      var add = document.querySelector('[data-posts-new]');
      if (add && Store.canEdit()) add.hidden = false;
    }
  });
})();
