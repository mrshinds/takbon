/** 라이브러리 없이 JPEG 그림을 담은 PDF를 만든다.
 *  pages: [{ jpeg:Uint8Array, iw, ih, pw, ph, x, y, w, h, links?: [{ x0, y0, x1, y1, uri }] }]
 *  (pt 단위, 원점은 왼쪽 아래). links는 누르면 그 주소로 가는 링크 자리 */
export function buildPdf(pages) {
  const enc = new TextEncoder(), chunks = [], offsets = [];
  let off = 0;
  const push = d => { const u = typeof d === 'string' ? enc.encode(d) : d; chunks.push(u); off += u.length; };
  const obj = (n, body) => { offsets[n] = off; push(`${n} 0 obj\n`); body(); push('\nendobj\n'); };
  const f = v => (Math.round(v * 100) / 100).toString();
  const str = s => '(' + encodeURI(decodeSafe(s)).replace(/[\\()]/g, m => '\\' + m) + ')';

  const base = 3 + pages.length * 3;                 // 링크 객체는 쪽 객체들 뒤에 번호를 붙인다
  let next = base;
  const annIds = pages.map(p => (p.links || []).map(() => next++));
  push('%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n');
  obj(1, () => push('<< /Type /Catalog /Pages 2 0 R >>'));
  obj(2, () => push(`<< /Type /Pages /Kids [${pages.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}] /Count ${pages.length} >>`));
  pages.forEach((p, i) => {
    const a = 3 + i * 3, ann = annIds[i].length ? ` /Annots [${annIds[i].map(n => `${n} 0 R`).join(' ')}]` : '';
    obj(a, () => push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${f(p.pw)} ${f(p.ph)}] /Resources << /XObject << /Im0 ${a + 2} 0 R >> >> /Contents ${a + 1} 0 R${ann} >>`));
    const cs = `q ${f(p.w)} 0 0 ${f(p.h)} ${f(p.x)} ${f(p.y)} cm /Im0 Do Q`;
    obj(a + 1, () => push(`<< /Length ${cs.length} >>\nstream\n${cs}\nendstream`));
    obj(a + 2, () => {
      push(`<< /Type /XObject /Subtype /Image /Width ${p.iw} /Height ${p.ih} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpeg.length} >>\nstream\n`);
      push(p.jpeg); push('\nendstream');
    });
  });
  pages.forEach((p, i) => (p.links || []).forEach((l, j) => obj(annIds[i][j], () =>
    push(`<< /Type /Annot /Subtype /Link /Rect [${f(l.x0)} ${f(l.y0)} ${f(l.x1)} ${f(l.y1)}] /Border [0 0 0] /A << /S /URI /URI ${str(l.uri)} >> >>`))));
  const count = next, xref = off;
  let x = `xref\n0 ${count}\n0000000000 65535 f \n`;
  for (let n = 1; n < count; n++) x += String(offsets[n]).padStart(10, '0') + ' 00000 n \n';
  push(x + `trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(chunks, { type: 'application/pdf' });
}
function decodeSafe(s) { try { return decodeURI(s); } catch { return s; } }
