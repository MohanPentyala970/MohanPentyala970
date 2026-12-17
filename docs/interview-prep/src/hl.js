// Tiny syntax highlighter for the printed books (runs in Chromium before page.pdf). No dependencies.
(function () {
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const KW = new Set(('import export from as const let var function return async await new class extends implements interface type ' +
    'enum public private protected readonly static abstract if else for while of in try catch finally throw typeof keyof ' +
    'true false null undefined this super void default switch case break continue yield get set using namespace ' +
    'pipeline agent stages stage steps post always environment parameters sh run uses with on jobs FROM WORKDIR COPY RUN CMD').split(' '));
  const TOKEN = /(\/\*[\s\S]*?\*\/|(?<![:\w"'])\/\/[^\n]*|(?:^|(?<=\s))#(?![{\w-]*['"])[^\n]*|`(?:\\.|[^`\\])*`|'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|\b\d[\d_]*(?:\.\d+)?\b|[A-Za-z_$][\w$]*)/gm;

  function highlight(text) {
    let out = '', last = 0, m;
    TOKEN.lastIndex = 0;
    while ((m = TOKEN.exec(text))) {
      const t = m[0];
      out += esc(text.slice(last, m.index));
      last = m.index + t.length;
      let cls = null;
      if (t.startsWith('/*') || t.startsWith('//') || t.startsWith('#')) cls = 'cm';
      else if (/^[`'"]/.test(t)) cls = 'st';
      else if (/^\d/.test(t)) cls = 'nu';
      else if (KW.has(t)) cls = 'kw';
      else if (/^\s*\(/.test(text.slice(last, last + 2))) cls = 'fn';
      else if (/^[A-Z][a-zA-Z0-9]+$/.test(t)) cls = 'ty';
      else if (text[m.index - 1] === '.') cls = 'pr';
      out += cls ? `<span class="${cls}">${esc(t)}</span>` : esc(t);
    }
    return out + esc(text.slice(last));
  }

  function tree(text) {
    return text.split('\n').map((line) => {
      const i = line.search(/\s(#|\/\/)\s/);
      const body = i >= 0 ? line.slice(0, i) : line;
      const cm = i >= 0 ? line.slice(i) : '';
      const b = esc(body).replace(/^([│├└─\s]+)/, '<span class="ln">$1</span>')
        .replace(/([\w.@-]+\/)/g, '<span class="dir">$1</span>');
      return b + (cm ? `<span class="cm">${esc(cm)}</span>` : '');
    }).join('\n');
  }

  for (const pre of document.querySelectorAll('pre')) {
    const text = pre.textContent;
    if (/[├└]──/.test(text)) { pre.classList.add('tree'); pre.innerHTML = tree(text); }
    else pre.innerHTML = highlight(text);
  }
})();
