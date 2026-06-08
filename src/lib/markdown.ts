/* Lightweight markdown -> HTML renderer */
function esc(s: string) {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;');
}

const SAFE_URL_RE = /^(https?:\/\/|\/(?!\/))/i;

function safeHref(raw: string): string {
  // raw has NOT been through esc() yet — it's the literal URL from markdown
  const trimmed = raw.trim();
  if (!SAFE_URL_RE.test(trimmed)) return '#';
  // Escape for use inside a double-quoted HTML attribute
  return trimmed.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/'/g, '&#x27;');
}

function inline(s: string) {
  s = esc(s);
  s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');
  // Link: capture raw URL before escaping via a separate regex pass on original
  return s;
}

// We need the raw URL before esc() runs, so parse links on the unescaped string
// and rebuild with a safe href. We do this as a final pass after inline escaping.
function inlineWithLinks(raw: string): string {
  // Split on link patterns BEFORE escaping to capture the real URL
  const parts: string[] = [];
  let last = 0;
  const linkRe = /\[([^\]]+)\]\(([^)]*)\)/g;
  let m: RegExpExecArray | null;
  while ((m = linkRe.exec(raw)) !== null) {
    parts.push(inline(raw.slice(last, m.index)));
    const label = esc(m[1]);
    const href = safeHref(m[2]);
    parts.push(`<a href="${href}" target="_blank" rel="noopener noreferrer">${label}</a>`);
    last = m.index + m[0].length;
  }
  parts.push(inline(raw.slice(last)));
  return parts.join('');
}

export function renderMarkdown(md: string): string {
  if (!md) return '';
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  const out: string[] = [];
  let i = 0;
  let para: string[] = [];
  const flushPara = () => {
    if (para.length) { out.push('<p>' + inlineWithLinks(para.join(' ')) + '</p>'); para = []; }
  };
  while (i < lines.length) {
    const line = lines[i];
    if (/^```/.test(line)) {
      flushPara();
      const buf: string[] = [];
      i++;
      while (i < lines.length && !/^```/.test(lines[i])) { buf.push(esc(lines[i])); i++; }
      i++;
      out.push('<pre><code>' + buf.join('\n') + '</code></pre>');
      continue;
    }
    if (/^---+\s*$/.test(line)) { flushPara(); out.push('<hr/>'); i++; continue; }
    const h = line.match(/^(#{1,4})\s+(.*)$/);
    if (h) {
      flushPara();
      const lv = h[1].length;
      out.push('<h' + lv + '>' + inlineWithLinks(h[2]) + '</h' + lv + '>');
      i++;
      continue;
    }
    if (/^>\s?/.test(line)) {
      flushPara();
      const buf: string[] = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) { buf.push(lines[i].replace(/^>\s?/, '')); i++; }
      out.push('<blockquote>' + inlineWithLinks(buf.join(' ')) + '</blockquote>');
      continue;
    }
    if (/^\s*-\s+\[[ xX]\]\s+/.test(line)) {
      flushPara();
      out.push('<ul class="md-tasks">');
      while (i < lines.length && /^\s*-\s+\[[ xX]\]\s+/.test(lines[i])) {
        const mm = lines[i].match(/^\s*-\s+\[([ xX])\]\s+(.*)$/)!;
        const checked = mm[1].toLowerCase() === 'x';
        out.push('<li class="' + (checked ? 'done' : '') + '"><span class="md-check">' + (checked ? '✓' : '') + '</span>' + inlineWithLinks(mm[2]) + '</li>');
        i++;
      }
      out.push('</ul>');
      continue;
    }
    if (/^\s*[-*]\s+/.test(line)) {
      flushPara();
      out.push('<ul>');
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
        out.push('<li>' + inlineWithLinks(lines[i].replace(/^\s*[-*]\s+/, '')) + '</li>');
        i++;
      }
      out.push('</ul>');
      continue;
    }
    if (/^\s*\d+\.\s+/.test(line)) {
      flushPara();
      out.push('<ol>');
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        out.push('<li>' + inlineWithLinks(lines[i].replace(/^\s*\d+\.\s+/, '')) + '</li>');
        i++;
      }
      out.push('</ol>');
      continue;
    }
    if (/^\s*$/.test(line)) { flushPara(); i++; continue; }
    para.push(line);
    i++;
  }
  flushPara();
  return out.join('\n');
}
