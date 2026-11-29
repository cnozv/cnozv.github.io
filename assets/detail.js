// 상세 창에서 왼쪽 글 칸 위에서 휠을 굴려도 오른쪽 칸이 스크롤되게 한다.
// 왼쪽 칸 자체가 길어서 스크롤되는 경우에는 그대로 둔다.
document.addEventListener('wheel', function (e) {
  if (!e.target.closest) return;
  var info = e.target.closest('.d-info');
  if (!info || info.scrollHeight > info.clientHeight + 1) return;
  var media = info.parentNode.querySelector('.d-media');
  if (!media || media.scrollHeight <= media.clientHeight) return;
  media.scrollTop += e.deltaMode === 1 ? e.deltaY * 32 : e.deltaY;
}, { passive: true });

// 각주 번호를 누르면 주소를 바꾸지 않고, 창 안에서 각주가 적힌 자리로 부드럽게 스크롤한다.
// 각주 끝의 화살표를 누르면 본문의 번호 자리로 돌아간다.
document.addEventListener('click', function (e) {
  var a = e.target.closest && e.target.closest('.fnref a, a.fnback');
  if (!a) return;
  var id = (a.getAttribute('href') || '').replace(/^#/, '');
  if (!id) return;
  e.preventDefault();
  var scope = a.closest('.text') || document;
  var target = scope.querySelector('[id="' + id.replace(/"/g, '') + '"]');
  if (!target) return;
  var calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  target.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'center' });
});

// 목록의 한 줄(그림이나 제목이 아닌 빈 곳)을 눌러도 그 글이나 작업이 열리게 한다
document.addEventListener('click', function (e) {
  if (e.defaultPrevented || e.button !== 0 || !e.target.closest) return;
  if (e.target.closest('a, button')) return;
  var li = e.target.closest('.plist > li, .tiles > li, .items > li');
  if (!li) return;
  var a = li.querySelector('a.t');
  if (a) a.click();
});
