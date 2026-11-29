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
