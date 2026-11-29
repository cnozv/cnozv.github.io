// 이미지 슬라이더. 일정 시간마다 다음 장으로 넘어가고, 사용자가 직접 넘기면 자동 넘김을 멈춘다.
// 화면 움직임 줄이기를 켠 사용자에게는 자동으로 넘기지 않는다.
// window.initSliders(범위)를 부르면 그 범위 안의 슬라이더에 다시 붙인다(창으로 연 상세에서 쓴다).
(function () {
  function setup(root) {
    if (root.dataset.ready) return;
    root.dataset.ready = '1';
    var track = root.querySelector('.track');
    var slides = track.children;
    var dots = root.querySelector('.dots');
    var interval = parseInt(root.dataset.interval, 10) || 3000;
    var timer = null;
    var shown = -1;

    function index() { return Math.round(track.scrollLeft / track.clientWidth); }
    function go(i, smooth) {
      var n = (i + slides.length) % slides.length;
      track.scrollTo({ left: n * track.clientWidth, behavior: smooth === false ? 'auto' : 'smooth' });
    }
    function mark() {
      var cur = index();
      if (cur === shown) return;
      shown = cur;
      Array.prototype.forEach.call(dots.children, function (d, i) {
        d.setAttribute('aria-current', String(i === cur));
      });
    }
    function stop() { if (timer) { clearInterval(timer); timer = null; } }

    dots.innerHTML = '';
    Array.prototype.forEach.call(slides, function (_, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('aria-label', (i + 1) + '번째 이미지');
      b.addEventListener('click', function () { stop(); go(i); });
      dots.appendChild(b);
    });
    root.querySelector('.prev').addEventListener('click', function () { stop(); go(index() - 1); });
    root.querySelector('.next').addEventListener('click', function () { stop(); go(index() + 1); });
    ['pointerdown', 'wheel', 'keydown', 'touchstart'].forEach(function (ev) {
      track.addEventListener(ev, stop, { passive: true });
    });
    track.addEventListener('scroll', mark, { passive: true });
    mark();

    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!reduce) {
      timer = setInterval(function () {
        if (!root.isConnected) { stop(); return; }
        var r = root.getBoundingClientRect();
        if (r.bottom < 0 || r.top > window.innerHeight || document.hidden) return;
        go(index() + 1, index() + 1 < slides.length);
      }, interval);
    }
  }
  function init(scope) {
    (scope || document).querySelectorAll('[data-slider]').forEach(setup);
  }
  window.initSliders = init;
  init(document);
})();
