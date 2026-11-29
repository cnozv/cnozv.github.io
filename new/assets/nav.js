// 모바일에서 목차를 접었다 펴는 버튼. 화면을 덮지 않고 제자리에서 펼쳐진다.
// 스크립트가 꺼져 있으면 목차는 항상 펼쳐진 채로 보인다.
document.documentElement.classList.add('js');
document.addEventListener('DOMContentLoaded', function () {
  var btn = document.querySelector('.toc-btn');
  var nav = document.getElementById('toc');
  if (!btn || !nav) return;
  btn.addEventListener('click', function () {
    var open = nav.classList.toggle('open');
    btn.setAttribute('aria-expanded', String(open));
    btn.textContent = open ? '닫기' : '목차';
  });
});
