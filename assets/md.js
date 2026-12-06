// 글 본문(마크다운)을 HTML로 바꾼다. 편집기의 미리보기(브라우저)와 빌드 스크립트(Node)가 같이 쓴다.
// 지원하는 것:
//   ## 소제목            → 소제목
//   ### 작은 소제목      → 본문과 같은 크기의 굵은 글씨
//   빈 줄로 나눈 문단     → 문단 (문단 안에서 줄만 바꾸면 그대로 줄이 바뀐다)
//   https://...          → 그냥 적은 주소도 링크가 된다
//   YouTube 주소         → 한 줄에 주소만 적으면 그 자리에 영상이 들어간다 (눌러서 재생)
//   **굵게**             → 굵은 글자
//   [글자](주소)          → 링크
//   ![설명](파일)         → 이미지 (혼자 한 줄에 쓴다. 설명은 이미지 아래 캡션이 된다)
//   > 인용               → 인용문
//   ---                  → 구분선 (혼자 한 줄에)
//   본문 중 [^1]          → 각주 번호, 글 어딘가의 "[^1]: 내용" → 글 맨 아래 각주
(function (root) {
  function esc(s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

  function parseFrontmatter(raw) {
    raw = raw.replace(/\r\n/g, '\n');
    // 글 파일의 머리말: 맨 위에 "이름: 내용" 줄들이 있고, 빈 줄 다음부터 본문이다. (예전 방식인 --- 로 감싼 머리말도 읽는다)
    var m = raw.match(/^---\n([\s\S]*?)\n---\n?/) || raw.match(/^((?:[a-z]+:[^\n]*\n)+)\n/);
    var meta = {};
    if (m) m[1].split('\n').forEach(function (l) { var i = l.indexOf(':'); if (i > 0) meta[l.slice(0, i).trim()] = l.slice(i + 1).trim(); });
    return { meta: meta, body: m ? raw.slice(m[0].length) : raw };
  }

  function render(body, opts) {
    opts = opts || {};
    var img = opts.img || function (src) { return src; };
    // opts.edit: 편집기용 출력. 화면용과 같은 규칙으로 나누되, 다시 글 파일로 되돌릴 수 있게 표시를 남긴다
    //   (주석은 지우지 않고 "이미지 자리" 같은 표시 칸으로, 영상은 썸네일 칸으로, 각주는 번호만, 그냥 적은 주소는 글자 그대로)
    var edit = !!opts.edit;
    var RM = '<button type="button" class="rm" contenteditable="false" tabindex="-1">삭제</button>';
    body = body.replace(/\r\n/g, '\n');
    body = edit
      ? body.replace(/<!--\s*([\s\S]*?)\s*-->/g, function (_, t) { return '\n\n\u0001' + t.replace(/\s+/g, ' ') + '\u0001\n\n'; })
      : body.replace(/<!--[\s\S]*?-->/g, '');

    // 각주 내용을 먼저 걷어 낸다
    var notes = {};
    body = body.replace(/^\[\^([^\]\s]+)\]:[ \t]*(.*)$/gm, function (_, id, text) { notes[id] = text; return ''; });
    var order = [];

    function inline(s) {
      s = esc(s);
      s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
      s = s.replace(/\[([^\]^][^\]]*)\]\((https?:[^)\s]+)\)/g, '<a href="$2">$1</a>');
      // 그냥 적힌 주소도 링크로 만든다 (뒤에 붙은 쉼표, 마침표, 닫는 괄호는 주소에서 뺀다)
      if (!edit) s = s.replace(/(^|[^"=>\w])(https?:\/\/[^\s<)]+)/g, function (_, pre, url) {
        var tail = (url.match(/[.,]+$/) || [''])[0];
        if (tail) url = url.slice(0, -tail.length);
        return pre + '<a href="' + url + '">' + url + '</a>' + tail;
      });
      s = s.replace(/\n/g, edit ? '<br>' : '<br>\n');
      s = s.replace(/\[\^([^\]\s]+)\]/g, function (_, id) {
        if (order.indexOf(id) === -1) order.push(id);
        var n = order.indexOf(id) + 1;
        if (edit) return '<sup class="fnref" data-id="' + esc(id) + '" contenteditable="false">' + n + '</sup>';
        return '<sup class="fnref" id="fnref-' + esc(id) + '"><a href="#fn-' + esc(id) + '" aria-label="각주 ' + n + '">' + n + '</a></sup>';
      });
      return s;
    }

    // YouTube 주소만 적힌 줄은 따로 떼어 영상으로 넣는다
    var YT = /^https?:\/\/(?:youtu\.be\/|(?:www\.|m\.)?youtube\.com\/(?:watch\?(?:[^\s#]*&)?v=|shorts\/|embed\/))([\w-]{11})[^\s]*$/;
    body = body.split('\n').map(function (l) { return YT.test(l.trim()) ? '\n\n' + l.trim() + '\n\n' : l; }).join('\n');

    var out = body.split(/\n{2,}/).map(function (b) { return b.trim(); }).filter(Boolean).map(function (b) {
      if (b === '---') return '<hr>';
      var yt = b.match(YT);
      if (edit) {
        if (b.charAt(0) === '\u0001') return '<div class="cm" contenteditable="false" data-text="' + esc(b.replace(/\u0001/g, '')) + '">' + esc(b.replace(/\u0001/g, '')) + RM + '</div>';
        if (yt) return '<div class="yt" contenteditable="false" data-url="' + esc(b) + '"><img src="https://img.youtube.com/vi/' + yt[1] + '/hqdefault.jpg" alt="YouTube 영상">' + RM + '</div>';
        var em = b.match(/^!\[([^\]]*)\]\(([^)\s]+)\)$/);
        if (em) return '<figure contenteditable="false" data-src="' + esc(em[2]) + '"><img src="' + esc(img(em[2])) + '" alt="">' + RM + '<figcaption contenteditable="true">' + esc(em[1]) + '</figcaption></figure>';
      }
      if (yt) {
        var t = /[?&](?:t|start)=(\d+)/.exec(b);
        return '<iframe class="video" src="https://www.youtube-nocookie.com/embed/' + yt[1] + (t ? '?start=' + t[1] : '') + '" title="YouTube 영상" loading="lazy" allow="fullscreen; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>';
      }
      if (b.indexOf('## ') === 0) return '<h2>' + inline(b.slice(3)) + '</h2>';
      // ### 로 시작하는 줄은 굵은 글씨의 작은 소제목. 같은 덩어리에 이어지는 줄이 있으면 그 아래 문단으로 둔다
      var h3 = b.match(/^#{3,6} +([^\n]*)(?:\n([\s\S]*))?$/);
      if (h3) return '<h3>' + inline(h3[1]) + '</h3>' + (h3[2] && h3[2].trim() ? '\n<p>' + inline(h3[2].trim()) + '</p>' : '');
      var im = b.match(/^!\[([^\]]*)\]\(([^)\s]+)\)$/);
      if (im) return '<figure><img src="' + esc(img(im[2])) + '" alt="' + esc(im[1]) + '" loading="lazy">' + (im[1] ? '<figcaption>' + esc(im[1]) + '</figcaption>' : '') + '</figure>';
      if (b.charAt(0) === '>') return '<blockquote><p>' + inline(b.replace(/^>[ \t]?/gm, '').replace(/\n/g, ' ')) + '</p></blockquote>';
      return '<p>' + inline(b) + '</p>';
    });

    if (edit) {
      // 본문에서 번호가 달리지 않은 각주 내용도 잃지 않게 뒤에 붙인다
      Object.keys(notes).forEach(function (id) { if (order.indexOf(id) === -1) order.push(id); });
      out.push('<ol class="fn" aria-label="각주">' + order.map(function (id) { return '<li data-id="' + esc(id) + '">' + inline(notes[id] || '') + '</li>'; }).join('') + '</ol>');
    } else if (order.length) {
      out.push('<ol class="fn" aria-label="각주">' + order.map(function (id) {
        return '<li id="fn-' + esc(id) + '">' + inline(notes[id] || '') + ' <a class="fnback" href="#fnref-' + esc(id) + '" aria-label="본문으로">↩</a></li>';
      }).join('') + '</ol>');
    }
    return out.join('\n');
  }

  // 글 목록(index.json)에 들어갈 한 줄을 글 파일에서 뽑는다. 빌드와 편집기가 같이 쓴다.
  //   category  분류 (에세이, 리뷰, 후기, 일기 ...)   tags  키워드 (쉼표로 나눠 적는다)
  //   pin       yes 라고 적으면 목록에서 날짜와 상관없이 맨 위에 온다
  //   order     숫자를 적으면 고정 글 다음에 그 숫자 순서대로 온다 (적지 않은 글은 그 뒤에 날짜순)
  //   thumb     목록에 보일 이미지: 머리말에 thumb 로 골라 둔 것, 없으면 글 속 첫 이미지, 그것도 없으면 첫 YouTube 영상의 썸네일
  function entry(slug, raw) {
    var p = parseFrontmatter(raw), m = p.meta;
    var im = /^!\[[^\]]*\]\(([^)\s]+)\)/m.exec(p.body);
    var yt = /^https?:\/\/(?:youtu\.be\/|(?:www\.|m\.)?youtube\.com\/(?:watch\?(?:[^\s#]*&)?v=|shorts\/|embed\/))([\w-]{11})/m.exec(p.body);
    return {
      slug: slug, title: m.title || slug, date: m.date || '', kind: m.kind || '글', category: m.category || '', pin: /^(yes|true|1)$/i.test(m.pin || ''), order: Number(m.order) || 0,
      tags: (m.tags || '').split(',').map(function (t) { return t.trim(); }).filter(Boolean),
      thumb: m.thumb ? m.thumb : im ? im[1] : (yt ?'https://img.youtube.com/vi/' + yt[1] + '/hqdefault.jpg' : '')
    };
  }

  var api = { render: render, parseFrontmatter: parseFrontmatter, esc: esc, entry: entry };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PostMd = api;
})(typeof self !== 'undefined' ? self : this);
