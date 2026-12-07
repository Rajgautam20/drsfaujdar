// Reads the treatment pages and writes assets/knowledge.js, which the chat answers from.
// Run "npm run knowledge" after editing any page in treatments/.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
const root = new URL('../', import.meta.url), ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', deg: '°' };
const text = h => h.replace(/<[^>]+>/g, ' ').replace(/&(#x?[\da-f]+|\w+);/gi, (m, e) => e[0] === '#' ? String.fromCodePoint(e[1] === 'x' ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENT[e] ?? m).replace(/\s+/g, ' ').trim();
const pages = readdirSync(new URL('treatments/', root)).filter(f => f.endsWith('.html')).sort().map(f => {
  const s = readFileSync(new URL('treatments/' + f, root), 'utf8');
  const start = s.indexOf('<h2>'), end = s.indexOf('<p class="hope-note"');
  if (start < 0 || end < start) throw new Error('Could not find the article in ' + f);
  const parts = [];
  for (const m of s.slice(start, end).matchAll(/<h([23])[^>]*>([\s\S]*?)<\/h\1>|<li[^>]*>([\s\S]*?)<\/li>|<p[^>]*>([\s\S]*?)<\/p>/g)) {
    if (m[2] !== undefined) parts.push({ h: text(m[2]), t: [] });
    else { const t = text(m[3] ?? m[4]); if (t) parts.at(-1).t.push((m[3] !== undefined ? '- ' : '') + t); }
  }
  return { id: f.slice(0, -5), name: text(s.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)[1]), parts: parts.filter(p => p.t.length) };
});
writeFileSync(new URL('assets/knowledge.js', root), '// Generated from treatments/*.html by src/knowledge.mjs. Do not edit.\nglobalThis.CLINIC_PAGES=' + JSON.stringify(pages) + ';\n');
console.log(pages.length + ' pages');
