// 작업 상세를 지금 보고 있는 화면 위에 창으로 연다.
// 상세 페이지(w-이름.html)로 가는 링크를 누르면 페이지를 옮기지 않고, 그 페이지의 내용만 가져와 어두운 막 위에 띄운다.
// 주소는 상세 페이지 주소로 바뀌므로 링크를 복사하거나 뒤로 가기를 눌러도 자연스럽게 동작한다.
// 스크립트가 꺼져 있거나 가져오기에 실패하면 평소처럼 그 페이지로 이동한다.
(function () {
  var DETAIL = /(^|\/)(w-[a-z0-9-]+\.html|post\.html\?p=[^&#]+)(#.*)?$/; // w-이름.html 작업, post.html?p=이름 글
  var layer = null;
  var lastFocus = null;
  var baseTitle = document.title;

  function close(fromPop) {
    if (!layer) return;
    layer.remove();
    layer = null;
    document.documentElement.style.overflow = '';
    document.title = baseTitle;
    if (lastFocus && lastFocus.focus) lastFocus.focus();
    if (!fromPop) history.back();
  }

  function open(href) {
    fetch(href).then(function (r) {
      if (!r.ok) throw new Error('load failed');
      return r.text();
    }).then(function (html) {
      var doc = new DOMParser().parseFromString(html, 'text/html');
      var panel = doc.querySelector('.d-panel');
      if (!panel) throw new Error('no panel');

      layer = document.createElement('div');
      layer.className = 'dpage d-layer';
      layer.setAttribute('role', 'dialog');
      layer.setAttribute('aria-modal', 'true');
      layer.setAttribute('aria-label', doc.title);

      var x = document.createElement('button');
      x.type = 'button';
      x.className = 'd-close';
      x.innerHTML = '<span class="vh">닫기</span>';
      x.addEventListener('click', function () { close(false); });

      var box = document.createElement('div');
      box.className = 'd-panel';
      box.innerHTML = panel.innerHTML;

      layer.appendChild(x);
      layer.appendChild(box);
      // 판 바깥의 어두운 곳을 누르면 닫는다
      layer.addEventListener('click', function (e) { if (e.target === layer) close(false); });
      // 창 안의 "작업 전체"는, 뒤에 깔린 화면이 작업 전체일 때는 그냥 창을 닫는다
      box.addEventListener('click', function (e) {
        var a = e.target.closest('a[href]');
        if (a && /(^|\/)works\.html$/.test(a.getAttribute('href')) && /(^|\/)works\.html$/.test(layer.dataset.from)) {
          e.preventDefault();
          close(false);
        }
      });

      layer.dataset.from = location.pathname;
      document.body.appendChild(layer);
      document.documentElement.style.overflow = 'hidden';
      history.pushState({ overlay: true }, '', href);
      document.title = doc.title;
      if (window.initSliders) window.initSliders(layer);
      // 글 창이면 글 파일을 읽어 채운다
      if (window.PostView && /post\.html\?/.test(href)) window.PostView.load(box, window.PostView.slugOf(href));
      x.focus();
    }).catch(function () { location.href = href; });
  }

  document.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest('a[href]');
    if (!a || layer) return;
    var href = a.getAttribute('href');
    if (!DETAIL.test(href)) return;
    e.preventDefault();
    lastFocus = a;
    open(a.href);
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && layer) close(false); });
  window.addEventListener('popstate', function () { if (layer) close(true); });
})();
