// 작업 상세를 지금 보고 있는 화면 위에 창으로 연다.
// 상세 페이지(w-이름.html)로 가는 링크를 누르면 페이지를 옮기지 않고, 그 페이지의 내용만 가져와 어두운 막 위에 띄운다.
// 주소는 상세 페이지 주소로 바뀌므로 링크를 복사하거나 뒤로 가기를 눌러도 자연스럽게 동작한다.
// 스크립트가 꺼져 있거나 가져오기에 실패하면 평소처럼 그 페이지로 이동한다.
(function () {
  var DETAIL = /(^|\/)(w-[a-z0-9-]+\.html|post\.html\?p=[^&#]+)(#.*)?$/; // w-이름.html 작업, post.html?p=이름 글
  var layer = null;
  var loading = 0;   // 가져오는 중인 창 번호. 0이면 가져오는 중이 아님
  var lastFocus = null;
  var baseTitle = document.title;

  // 열린 창을 모두 닫는다. 창이 겹쳐 남는 일이 없게 화면에 있는 창은 전부 지운다
  function close(fromPop) {
    loading = 0;
    var any = document.querySelectorAll('.d-layer');
    if (!layer && !any.length) return;
    for (var i = 0; i < any.length; i++) any[i].remove();
    layer = null;
    document.documentElement.style.overflow = '';
    document.title = baseTitle;
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
    if (fromPop) return;
    // 창을 열 때 쌓은 기록이 지금 자리에 있을 때만 뒤로 간다. 아니면 주소만 원래대로 돌린다
    if (history.state && history.state.overlay) history.back();
    else if (openedFrom) history.replaceState(null, '', openedFrom);
  }

  var openedFrom = null;

  function open(href) {
    var ticket = ++loading;
    fetch(href).then(function (r) {
      if (!r.ok) throw new Error('load failed');
      return r.text();
    }).then(function (html) {
      // 그사이 닫혔거나 다른 창을 열기 시작했으면 이 결과는 버린다
      if (ticket !== loading || layer) return;
      loading = 0;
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
      openedFrom = location.pathname + location.search + location.hash;
      document.body.appendChild(layer);
      document.documentElement.style.overflow = 'hidden';
      history.pushState({ overlay: true }, '', href);
      document.title = doc.title;
      if (window.initSliders) window.initSliders(layer);
      // 글 창이면 글 파일을 읽어 채운다
      if (window.PostView && /post\.html\?/.test(href)) window.PostView.load(box, window.PostView.slugOf(href));
      x.focus();
    }).catch(function () { if (ticket === loading) location.href = href; });
  }

  document.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest('a[href]');
    if (!a) return;
    var href = a.getAttribute('href');
    if (!DETAIL.test(href)) return;
    if (layer) return;                                   // 창 안의 다른 상세 링크는 평소처럼 이동
    e.preventDefault();
    if (loading) return;                                 // 가져오는 중에 또 누르면(더블 클릭 등) 무시
    lastFocus = a;
    open(a.href);
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && (layer || loading)) close(false); });
  // 뒤로 가기: 열린 창은 닫고, 가져오는 중이던 창은 열지 않는다
  window.addEventListener('popstate', function () { if (layer || loading || document.querySelector('.d-layer')) close(true); });
  // 다른 페이지에 갔다가 뒤로 와서 화면이 그대로 복원됐을 때, 주소가 상세가 아니면 남은 창을 지운다
  window.addEventListener('pageshow', function (e) {
    if (e.persisted && !(history.state && history.state.overlay) && document.querySelector('.d-layer')) close(true);
  });
})();
