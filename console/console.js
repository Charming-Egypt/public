/* Discover Sharm — shared console framework (login, api, forms, tables, owner panels). No dependencies. */
(function () {
'use strict';
const DS = window.DS = {};
const LANGS = ['ar', 'en', 'ru', 'de', 'it', 'tr'];
const LN = { ar: 'العربية', en: 'English', ru: 'Русский', de: 'Deutsch', it: 'Italiano', tr: 'Türkçe' };
const $ = (s, r) => (r || document).querySelector(s);
const esc = DS.esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const tr = DS.tr = o => (o && typeof o === 'object') ? (o[window.DS_ALANG || 'ar'] || o.ar || o.en || Object.values(o).find(Boolean) || '') : (o == null ? '' : o);
DS.money = n => Number(n || 0).toLocaleString('en-US');
DS.dt = iso => { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleDateString('en-GB') + ' ' + d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }); };

// ---------- icons ----------
const LOGO = '/icons/logo-square.c15cc06d.webp', LOGO_WIDE = '/icons/logo-wide.a2af1a24.webp';   // the official Discover Sharm logo (same files as the main site)
const logoMark = () => `<span class="lg"><img src="${LOGO}" alt="Discover Sharm"></span>`;
const IC = { bell: 'M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0', userplus: 'M15 19v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1M9 10a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM19 8v6M22 11h-6', idcard: 'M3 6h18v12H3zM9 11.5a1.8 1.8 0 1 0 0-.01M6 16c.5-1.3 1.7-2 3-2s2.5.7 3 2M14.5 10h4M14.5 14h3', badge: 'M12 3l2.4 1.8 3 .1.9 2.9 2.4 1.8-.9 2.8.9 2.9-2.4 1.8-.9 2.9-3 .1L12 21l-2.4-1.8-3-.1-.9-2.9-2.4-1.8.9-2.8-.9-2.9 2.4-1.8.9-2.9 3-.1zM9 12l2 2 4-4', pen: 'M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16zM13.5 6.5l4 4', pin: 'M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z', globe: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z', qr: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h-3zM20 14v3M14 20h3M20 20v1', cog: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z', search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.3-4.3', refresh: 'M21 12a9 9 0 1 1-3-6.7L21 8M21 3v5h-5', chevl: 'M15 18l-6-6 6-6', chevr: 'M9 18l6-6-6-6', home: 'M3 10.5 12 3l9 7.5V21H3zM9 21v-6h6v6', cal: 'M8 2v4M16 2v4M3 9h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z', wallet: 'M3 7a2 2 0 0 1 2-2h13v4M3 7v11a2 2 0 0 0 2 2h15V9H5a2 2 0 0 1-2-2zM16 14h.01',
  users: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75', box: 'M21 8 12 3 3 8v8l9 5 9-5zM3 8l9 5 9-5M12 13v8', star: 'M12 3l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.8 6.2 20.9l1.1-6.5L2.6 9.8l6.5-.9z',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z', layers: 'M12 3 2 8l10 5 10-5zM2 13l10 5 10-5', code: 'M8 8l-5 4 5 4M16 8l5 4-5 4M14 4l-4 16', mail: 'M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM3 7l9 6 9-6',
  brief: 'M3 8h18v12H3zM8 8V5a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v3', list: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01', menu: 'M4 6h16M4 12h16M4 18h16', sun: 'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4',
  moon: 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z', out: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9', trend: 'M3 17l6-6 4 4 8-8M15 7h6v6', alert: 'M12 9v4M12 17h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z',
  coins: 'M12 8c-4 0-7-1.3-7-3s3-3 7-3 7 1.3 7 3-3 3-7 3zM5 5v14c0 1.7 3 3 7 3s7-1.3 7-3V5M5 12c0 1.7 3 3 7 3s7-1.3 7-3', pct: 'M19 5 5 19M6.5 9a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM17.5 20a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z', plus: 'M12 5v14M5 12h14', check: 'M20 6 9 17l-5-5' };
DS.ic = n => `<svg class="i" viewBox="0 0 24 24"><path d="${IC[n] || ''}"/></svg>`;
DS.stat = (n, l, o = {}) => `<div class="stat">${o.icon ? `<div class="ico ${o.tone || ''}">${DS.ic(o.icon)}</div>` : ''}<div><b>${n}</b><span>${l}</span>${o.sub ? `<small>${o.sub}</small>` : ''}</div></div>`;
// ---------- inline SVG charts (no libraries) ----------
const nice = m => { const p = Math.pow(10, Math.floor(Math.log10(m || 1))), f = m / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p; };
const short = v => v >= 1e6 ? +(v / 1e6).toFixed(1) + 'M' : v >= 1e3 ? +(v / 1e3).toFixed(1) + 'K' : Math.round(v * 10) / 10;
function frame(labels, max, W, H, L, R, T, B, x, y) {
  let g = ''; for (let k = 0; k <= 4; k++) { const yy = y(max * k / 4); g += `<line x1="${L}" x2="${W - R}" y1="${yy}" y2="${yy}" style="stroke:var(--line)"/><text x="${L - 7}" y="${yy + 4}" text-anchor="end">${short(max * k / 4)}</text>`; }
  const step = Math.ceil(labels.length / 7); labels.forEach((l, i) => { if (i % step === 0 || i === labels.length - 1) g += `<text x="${x(i)}" y="${H - 7}" text-anchor="middle">${l}</text>`; });
  return g;
}
DS.area = (labels, values, color = 'var(--gold)', id = 'a') => {
  const W = 640, H = 220, L = 46, R = 12, T = 14, B = 28, n = labels.length; if (!n) return '<div class="empty">لا توجد بيانات</div>';
  const max = nice(Math.max(1, ...values)), x = i => L + (n === 1 ? 0 : i * (W - L - R) / (n - 1)), y = v => T + (H - T - B) * (1 - v / max);
  const pts = values.map((v, i) => [x(i), y(v)]), line = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
  return `<svg class="chart" viewBox="0 0 ${W} ${H}">${frame(labels, max, W, H, L, R, T, B, x, y)}<defs><linearGradient id="g${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${color};stop-opacity:.38"/><stop offset="1" style="stop-color:${color};stop-opacity:0"/></linearGradient></defs><path d="${line} L${x(n - 1)} ${y(0)} L${x(0)} ${y(0)}Z" style="fill:url(#g${id})"/><path d="${line}" style="fill:none;stroke:${color};stroke-width:2.6;stroke-linejoin:round;stroke-linecap:round"/>${pts.map((p, i) => `<circle cx="${p[0]}" cy="${p[1]}" r="3.2" style="fill:${color}"><title>${labels[i]}: ${DS.money(values[i])}</title></circle>`).join('')}</svg>`;
};
DS.bars = (labels, values, color = 'var(--blue)') => {
  const W = 640, H = 220, L = 46, R = 12, T = 14, B = 28, n = labels.length; if (!n) return '<div class="empty">لا توجد بيانات</div>';
  const max = nice(Math.max(1, ...values)), bw = (W - L - R) / n, x = i => L + bw * i + bw / 2, y = v => T + (H - T - B) * (1 - v / max);
  return `<svg class="chart" viewBox="0 0 ${W} ${H}">${frame(labels, max, W, H, L, R, T, B, x, y)}${values.map((v, i) => `<rect x="${x(i) - Math.min(bw * .6, 26) / 2}" y="${y(v)}" width="${Math.min(bw * .6, 26)}" height="${Math.max(0, y(0) - y(v))}" rx="5" style="fill:${color}"><title>${labels[i]}: ${DS.money(v)}</title></rect>`).join('')}</svg>`;
};
DS.donut = (items) => {
  const tot = items.reduce((a, i) => a + i.v, 0), r = 54, C = 2 * Math.PI * r; let off = 0;
  const seg = tot ? items.filter(i => i.v).map(i => { const d = i.v / tot * C, s = `<circle cx="70" cy="70" r="${r}" fill="none" stroke-width="18" style="stroke:${i.c}" stroke-dasharray="${d} ${C - d}" stroke-dashoffset="${-off}" transform="rotate(-90 70 70)"><title>${i.l}: ${i.v}</title></circle>`; off += d; return s; }).join('') : `<circle cx="70" cy="70" r="${r}" fill="none" stroke-width="18" style="stroke:var(--line)"/>`;
  return `<div class="donutbox"><svg viewBox="0 0 140 140" width="150" height="150">${seg}<text x="70" y="68" text-anchor="middle" style="font-size:24px;font-weight:800;fill:var(--ink)">${tot}</text><text x="70" y="86" text-anchor="middle" style="font-size:10px;fill:var(--muted)">إجمالي</text></svg><div class="legend">${items.map(i => `<div><i style="background:${i.c}"></i>${i.l} <b style="color:var(--ink)">${i.v}</b></div>`).join('')}</div></div>`;
};
DS.hbars = (items) => { const mx = Math.max(1, ...items.map(i => i.v)); return items.map(i => `<div class="bar"><div><span>${i.l}</span><b>${i.v}</b></div><div class="tr"><i style="width:${Math.round(i.v / mx * 100)}%;background:${i.c}"></i></div></div>`).join('') || '<div class="empty">—</div>'; };
DS.daysBack = (n) => Array.from({ length: n }, (_, k) => new Date(Date.now() - (n - 1 - k) * 864e5).toISOString().slice(0, 10));
DS.hero = (title, sub, actions) => `<div class="hero"><div><h2>${title}</h2><p>${sub}</p></div><div class="row">${actions || ''}</div></div>`;
DS.STC = { pending_payment: 'var(--amber)', completed: 'var(--green)', failed: 'var(--red)', cancelled: '#8b93b8', refunded: 'var(--purple)' };

// ---------- badges ----------
const PAY = { pending_payment: ['بانتظار الدفع', 'amber'], completed: ['مدفوع', 'green'], failed: ['فشل', 'red'], cancelled: ['ملغي', 'gray'], refunded: ['مسترد', 'purple'] };
const OWN = { new: ['جديد', 'blue'], confirmed: ['مؤكد', 'green'], done: ['تم', 'green'], no_show: ['لم يحضر', 'red'] };
// A booking paid with the 50% deposit is "completed" (confirmed) but NOT fully paid: show the deposit state + what is still due, not "مدفوع".
DS.payBadge = (b) => {
  if (b && b.status === 'completed' && b.paymentPlan === 'deposit' && Number(b.remainingAmount) > 0)
    return b.balanceStatus === 'paid' ? '<span class="badge b-green">مدفوع بالكامل</span>'
      : b.pricingModel === 'v2' ? `<span class="badge b-amber">عربون مدفوع — متبقي ${DS.money(b.remainingAmount)} ${esc(b.currency || '')} في المكان</span>`
      : `<span class="badge b-amber">عربون مدفوع — متبقي ${DS.money(b.remainingAmount)} ${esc(b.currency || '')}</span>`;
  return DS.badge(PAY, b && b.status);
};
DS.PAY = PAY; DS.OWN = OWN;
DS.badge = (map, k) => { const v = map[k]; return v ? `<span class="badge b-${v[1]}">${v[0]}</span>` : `<span class="badge b-gray">${esc(k || '—')}</span>`; };
DS.opts = (map, cur) => Object.entries(map).map(([k, v]) => `<option value="${k}" ${k === cur ? 'selected' : ''}>${v[0]}</option>`).join('');

// ---------- toast / modal ----------
DS.toast = (msg, bad) => { const t = $('#toast'); t.textContent = msg; t.className = 'show' + (bad ? ' bad' : ''); clearTimeout(t._t); t._t = setTimeout(() => t.className = '', 3400); };
DS.modal = ({ title, body, actions, onOpen, wide }) => {
  const ov = document.createElement('div'); ov.className = 'ov';
  ov.innerHTML = `<div class="md ${wide ? 'wide' : ''}"><div class="mh"><span>${esc(title)}</span><button class="x" type="button">×</button></div><div class="mb"></div><div class="mf"></div></div>`;
  const mb = $('.mb', ov), mf = $('.mf', ov);
  if (typeof body === 'string') mb.innerHTML = body; else mb.appendChild(body);
  const close = () => ov.remove();
  $('.x', ov).onclick = close; ov.onmousedown = e => { if (e.target === ov) ov.dataset.d = '1'; }; ov.onclick = e => { if (e.target === ov && ov.dataset.d) close(); };
  (actions || []).concat([{ t: 'إغلاق', cls: 'ghost', fn: null }]).forEach(a => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'btn ' + (a.cls || ''); b.textContent = a.t;
    b.onclick = async () => { if (!a.fn) return close(); b.disabled = true; try { const r = await a.fn(mb, close); if (r !== false) close(); } catch (e) { DS.toast(e.message, true); } finally { b.disabled = false; } };
    mf.appendChild(b);
  });
  document.body.appendChild(ov); if (onOpen) onOpen(mb);
  return { close, el: mb };
};

// ---------- tables ----------
DS.table = (cols, rows, o = {}) => !rows.length ? `<div class="empty">${o.empty || 'لا توجد بيانات'}</div>` :
  `<div class="tw"><table><thead><tr>${cols.map(c => `<th>${c.h}</th>`).join('')}</tr></thead><tbody>${rows.map((r, i) =>
    `<tr ${o.click ? `class="click" data-i="${i}"` : ''}>${cols.map(c => `<td data-label="${esc(String(c.h).replace(/<[^>]*>/g, ''))}">${c.f(r, i)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
DS.thumb = u => u ? `<img class="thumb" src="${esc(u)}" loading="lazy" onerror="this.style.visibility='hidden'">` : '<span class="thumb" style="display:inline-block"></span>';

// CSV export (UTF-8 BOM so Excel shows Arabic; leading = + - @ neutralised against formula injection)
DS.csv = (name, head, rows) => {
  const q = v => { let x = v == null ? '' : v; if (typeof x === 'string' && window.DS_T) x = window.DS_T(x);   // follow the interface language (headers + status words)
    if (typeof x === 'string' && /^[=+\-@\t\r]/.test(x)) x = "'" + x; return '"' + String(x).replace(/"/g, '""') + '"'; };
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\ufeff' + [head, ...rows].map(r => r.map(q).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
  a.download = name; document.body.appendChild(a); a.click(); a.remove();
};
DS.METHOD = { instapay: 'إنستا باي', bank: 'تحويل بنكي' };
DS.acctText = a => !a ? '—' : a.method === 'instapay' ? `${a.instapay.handle} · ${a.instapay.name || ''} ${a.instapay.phone || ''}` : `${a.bank.bankName} · ${a.bank.accountName} · ${a.bank.accountNumber || ''} ${a.bank.iban || ''}`;

// ---------- form engine (schema-driven) ----------
// field: { k, l, t: text|num|url|select|textarea|urls|dates|i18n|i18nlist|list, opts, long, sub, h }
let dl = 0, ll = 0, vv = 0; const LISTS = {}, IMGV = {};
function fld(f, v) {
  const t = f.t || 'text', hint = f.h ? `<small>${esc(f.h)}</small>` : '';
  let inner = '', lid = '', vid = '';
  if (t === 'i18n' || t === 'i18nlist') {
    const area = f.long || t === 'i18nlist';
    const one = lg => { let x = v && v[lg]; if (t === 'i18nlist') x = Array.isArray(x) ? x.join('\n') : ''; 
      return `<div class="lg"><b>${LN[lg]}</b>${area ? `<textarea data-lg="${lg}" rows="3">${esc(x || '')}</textarea>` : `<input data-lg="${lg}" value="${esc(x || '')}">`}</div>`; };
    inner = LANGS.slice(0, 2).map(one).join('') + `<details><summary>لغات أخرى (ru / de / it / tr)</summary>${LANGS.slice(2).map(one).join('')}</details>`;
    if (t === 'i18nlist') hint || (inner += '<small>كل سطر = عنصر</small>');
  } else if (t === 'list') {
    lid = 'L' + (++ll); LISTS[lid] = f;
    inner = `<div class="items">${(Array.isArray(v) ? v : []).map(it => li(f, it)).join('')}</div><button type="button" class="btn ghost sm" data-add>+ ${esc(f.add || 'إضافة')}</button>`;
  } else if (t === 'img' || t === 'imgs') {
    vid = 'V' + (++vv); IMGV[vid] = t === 'img' ? (v ? [v] : []) : (Array.isArray(v) ? v.slice() : []);
    inner = `<div class="imgw"><div class="thumbs"></div><div class="row"><button type="button" class="btn ghost sm" data-up>${DS.ic('plus')} رفع ${t === 'imgs' ? 'صور' : 'صورة'} من الجهاز</button><input type="file" accept="image/*" hidden ${t === 'imgs' ? 'multiple' : ''}><input class="ur" dir="ltr" placeholder="أو الصق رابط صورة" style="flex:1;min-width:150px"><button type="button" class="btn ghost sm" data-ad>إضافة الرابط</button></div></div>`;
  } else if (t === 'bool') {
    inner = `<label class="sw"><input type="checkbox" ${v ? 'checked' : ''}><span>${esc(f.h || 'مفعّل')}</span></label>`;
  } else if (t === 'obj') {
    inner = `<div class="grid2">${f.sub.map(x => fld(x, v && v[x.k])).join('')}</div>`;
  } else if (t === 'select') {
    inner = `<select>${f.opts.map(o => { const [ov, ol] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(ov)}" ${ov === v ? 'selected' : ''}>${esc(ol)}</option>`; }).join('')}</select>`;
  } else if (t === 'textarea' || t === 'urls' || t === 'dates') {
    const x = Array.isArray(v) ? v.join('\n') : (v || '');
    inner = `<textarea rows="${t === 'textarea' ? 3 : 4}" placeholder="${t === 'urls' ? 'رابط في كل سطر' : t === 'dates' ? 'تاريخ في كل سطر: 2026-10-25' : ''}">${esc(x)}</textarea>`;
  } else {
    const id = f.opts ? 'dl' + (++dl) : '';
    inner = `<input type="${t === 'num' ? 'number' : t === 'url' ? 'url' : t === 'pass' ? 'password' : t === 'date' ? 'date' : t === 'dt' ? 'datetime-local' : 'text'}" ${t === 'num' ? 'min="0" step="any"' : ''} value="${esc(v == null ? '' : v)}" ${id ? `list="${id}"` : ''}>` + (id ? `<datalist id="${id}">${f.opts.map(o => `<option value="${esc(o)}">`).join('')}</datalist>` : '');
  }
  return `<div class="fld" data-k="${f.k}" data-t="${t}" ${lid ? `data-lid="${lid}"` : ''} ${vid ? `data-vid="${vid}"` : ''}><label>${esc(f.l || f.k)}</label>${inner}${hint}</div>`;
}
const li = (f, it) => `<div class="li"><button type="button" class="rm" data-rm>×</button><div class="grid2">${f.sub.map(s => fld(s, it && it[s.k])).join('')}</div></div>`;
// client-side compression (max 1600px, ~450KB JPEG) then upload: the worker commits the file into the GitHub repo and returns its direct URL
const IMG_MAX_CHARS = 600000;
async function compressImage(file) {
  if (!/^image\//.test(file.type)) throw new Error('هذا الملف ليس صورة');
  const url = URL.createObjectURL(file), img = new Image();
  try { img.src = url; await img.decode(); } catch { URL.revokeObjectURL(url); throw new Error('تعذّرت قراءة الصورة'); }
  let max = 1600, q = 0.82, out = '';
  for (let i = 0; i < 8; i++) {
    const k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
    out = c.toDataURL('image/jpeg', q); if (out.length <= IMG_MAX_CHARS) break;
    if (q > 0.55) q -= 0.1; else { max = Math.round(max * 0.8); q = 0.75; }
  }
  URL.revokeObjectURL(url);
  if (out.length > IMG_MAX_CHARS * 1.3) throw new Error('الصورة كبيرة جدًا حتى بعد الضغط');
  return out;
}
DS.LANGS = LANGS; DS.LN = LN; DS.compressImage = compressImage;   // shared with editor.js
// Auto-translation (translate-worker.js). texts: string[] in `source` -> string[] in `target`, same order.
DS.translate = async (source, target, texts, mode) => {
  let base = ((window.DS_SUPABASE && window.DS_SUPABASE.translateBase) || '').trim().replace(/\/+$/, '');
  if (base && !/^https?:\/\//i.test(base)) base = 'https://' + base;
  if (!base) throw new Error('الترجمة التلقائية غير مفعّلة (translateBase غير مضبوط)');
  const token = window.DS_ACCESS_TOKEN ? await window.DS_ACCESS_TOKEN() : TOKEN;
  const out = [];
  for (let i = 0; i < texts.length;) {
    let e = i, chars = 0; while (e < texts.length && e - i < 40 && (e === i || chars + String(texts[e]).length <= 20000)) chars += String(texts[e++]).length;   // worker limit: 60 texts / 24000 chars per call
    const body = JSON.stringify({ source, target, texts: texts.slice(i, e), ...(mode ? { mode } : {}) }); let r;
    for (let tryN = 0; ; tryN++) {   // one retry on a network hiccup / 5xx (the AI model occasionally times out)
      try { r = await fetch(base + '/translate', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body }); }
      catch { if (tryN < 2) { await new Promise(x => setTimeout(x, 800)); continue; } throw new Error('تعذّر الوصول لخدمة الترجمة (CORS أو الشبكة) — راجع DS_TRANSLATE_BASE و ALLOWED_ORIGINS'); }
      if (r.status >= 500 && tryN < 2) { await new Promise(x => setTimeout(x, 800)); continue; }
      break;
    }
    i = e;
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error((j.error || 'فشلت الترجمة (' + r.status + ')') + (j.reason ? ' [' + j.reason + ']' : ''));
    const bad = (j.failed || []).length;
    if (bad) throw new Error(`تعذّرت ترجمة ${bad} نص إلى ${target} بجودة مقبولة — تم إلغاء الحفظ. حاول مجدداً أو بسّط الصياغة الإنجليزية`);   // never store source-language text in a target-language field
    out.push(...j.translations);
  }
  return out;
};
DS.safeSrc = u => /^(https?:\/\/|\/|data:image\/)/i.test(u || '') ? u : '';
const drawThumbs = w => { $('.thumbs', w).innerHTML = w._v.map((u, i) => `<div class="th"><img src="${esc(DS.safeSrc(u))}" alt=""><button type="button" data-rmimg="${i}" title="حذف">×</button>${w.dataset.t === 'imgs' && i ? `<button type="button" class="st" data-first="${i}" title="اجعلها الرئيسية">★</button>` : ''}</div>`).join('') || '<span class="muted">لا توجد صور</span>'; };
const initImgs = root => root.querySelectorAll('.fld[data-vid]').forEach(w => { if (!w._v) { w._v = IMGV[w.dataset.vid] || []; drawThumbs(w); } });
DS.form = (schema, values) => {
  const root = document.createElement('div'); root.className = 'form';
  root.innerHTML = schema.map(f => fld(f, values && values[f.k])).join(''); initImgs(root);
  root.onclick = e => {
    if (e.target.closest('[data-rm]')) { e.target.closest('.li').remove(); return; }
    const add = e.target.closest('[data-add]');
    if (add) { const w = add.closest('.fld'), f = LISTS[w.dataset.lid]; $('.items', w).insertAdjacentHTML('beforeend', li(f, {})); initImgs(root); return; }
    const w = e.target.closest('.fld[data-vid]'); if (!w) return;
    if (e.target.closest('[data-up]')) $('input[type=file]', w).click();
    const rm = e.target.closest('[data-rmimg]'); if (rm) { w._v.splice(+rm.dataset.rmimg, 1); drawThumbs(w); }
    const fs = e.target.closest('[data-first]'); if (fs) { w._v.unshift(w._v.splice(+fs.dataset.first, 1)[0]); drawThumbs(w); }
    if (e.target.closest('[data-ad]')) { const i = $('.ur', w), u = i.value.trim(); if (!/^https?:\/\//i.test(u)) return DS.toast('الصق رابط صورة صحيح (يبدأ بـ https://)', true); w._v = w.dataset.t === 'img' ? [u] : w._v.concat(u); i.value = ''; drawThumbs(w); }
  };
  root.onchange = async e => {
    if (e.target.type !== 'file') return; const w = e.target.closest('.fld[data-vid]'), files = [...e.target.files].slice(0, 12); e.target.value = ''; if (!w) return;
    w.style.opacity = '.6'; w.style.pointerEvents = 'none';
    let n = 0;
    for (const f of files) {
      try {
        DS.toast(`جاري رفع الصورة ${++n} من ${files.length}…`);
        const { url } = await DS.api('/upload', { method: 'POST', body: { image: await compressImage(f) } }); // sequential: one commit at a time
        w._v = w.dataset.t === 'img' ? [url] : w._v.concat(url); drawThumbs(w);
      } catch (er) { DS.toast(er.message, true); }
    }
    w.style.opacity = ''; w.style.pointerEvents = ''; if (n) DS.toast('تم رفع الصور وحفظها على GitHub');
  };
  return root;
};
const lines = s => s.split(/[\n,]+/).map(x => x.trim()).filter(Boolean);
DS.collect = (root, schema) => {
  const out = {};
  for (const f of schema) {
    const w = root.querySelector(':scope > .fld[data-k="' + f.k + '"]');
    if (!w) continue;
    const t = f.t || 'text';
    if (t === 'i18n' || t === 'i18nlist') { const o = {}; w.querySelectorAll('[data-lg]').forEach(i => { if (t === 'i18n') { const x = i.value.trim(); if (x) o[i.dataset.lg] = x; } else { const arr = i.value.split('\n').map(z => z.trim()).filter(Boolean); if (arr.length) o[i.dataset.lg] = arr; } }); out[f.k] = o; }
    else if (t === 'img') out[f.k] = (w._v || [])[0] || '';
    else if (t === 'imgs') out[f.k] = (w._v || []).slice();
    else if (t === 'bool') out[f.k] = $('input', w).checked;
    else if (t === 'obj') out[f.k] = DS.collect(w.querySelector('.grid2'), f.sub);
    else if (t === 'list') out[f.k] = [...w.querySelectorAll(':scope > .items > .li')].map(l => DS.collect(l.querySelector('.grid2'), f.sub));
    else if (t === 'urls' || t === 'dates') out[f.k] = lines($('textarea', w).value);
    else if (t === 'textarea') out[f.k] = $('textarea', w).value.trim();
    else { const v = $('input,select', w).value.trim(); if (t === 'num') { if (v !== '') out[f.k] = Number(v); } else out[f.k] = v; }
  }
  return out;
};

// ---------- app shell ----------
let CFG, TOKEN = '', VIEWS = [], ME = null;
const sk = () => 'ds_sess_' + CFG.key;
function tokenExp(t) { try { return JSON.parse(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).exp * 1000; } catch { return 0; } }
DS.api = async (path, o = {}) => {
  if (window.DSX) {                                   // Supabase mode (see supabase-console.js)
    try { return await DSX.api(CFG, path, o); }
    catch (e) { if (e.status === 401) logout('انتهت الجلسة. يرجى تسجيل الدخول مجدداً'); throw e; }
  }
  const res = await fetch(CFG.api + path, { method: o.method || 'GET', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + TOKEN }, body: o.body ? JSON.stringify(o.body) : undefined }).catch(() => { throw new Error('لا يوجد اتصال بالخادم'); });
  const d = await res.json().catch(() => ({}));
  if (res.status === 401) { logout('انتهت الجلسة. يرجى تسجيل الدخول مجدداً'); throw new Error(d.error || 'الجلسة انتهت'); }
  if (!res.ok) throw new Error(d.error || 'فشل الطلب (' + res.status + ')');
  return d;
};
// owner dashboards have no sign-in of their own: whenever there is no valid session for this dashboard, go back to the one sign-in page (at most once every 8 s, so a persistent error can never loop)
function hubBack() {
  try { const n = Date.now(), l = +sessionStorage.getItem('ds_hub_back') || 0; if (n - l < 8000) return false; sessionStorage.setItem('ds_hub_back', String(n)); } catch {}
  location.replace('/'); return true;
}
function logout(msg) {
  if (CFG && CFG.hub && msg && hubBack()) return;
  if (CFG && CFG.hub && !msg) { (async () => { if (window.DSX) await DSX.logout(); try { sessionStorage.removeItem('ds_hub_back'); } catch {} location.replace('/'); })(); return; }
  if (window.DSX) DSX.logout();
  try { localStorage.removeItem(sk()); } catch {} TOKEN = ''; ME = null;
  $('#app').classList.add('hide'); $('#login').classList.remove('hide');
  const e = $('#lerr'); e.textContent = msg || ''; e.classList.toggle('hide', !msg);
}
async function enter() {
  try { ME = await DS.api('/me'); } catch (e) { if (CFG.hub && hubBack()) return; if (TOKEN) logout(e.message); return; }
  $('#login').classList.add('hide'); $('#app').classList.remove('hide');
  const nm = ME.name || ME.email || '؟', first = String(nm).trim().split(/\s+/)[0];
  document.querySelectorAll('.who').forEach(e => e.textContent = nm); document.querySelectorAll('.av').forEach(e => e.textContent = nm.trim()[0].toUpperCase()); document.querySelectorAll('.rl').forEach(e => e.textContent = CFG.roleLabel || '');
  const em = $('#pem'); if (em) em.textContent = ME.email || '';
  const rest = String(nm).trim().split(/\s+/).slice(1).join(' ');
  $('#greet').innerHTML = `<span class="ghi">${new Date().getHours() < 12 ? 'صباح الخير،' : 'مساء الخير،'}</span> <span class="gname"><span class="gfirst">${esc(first)}</span>${rest ? `<span class="grest"> ${esc(rest)}</span>` : ''} 👋</span>`;
  try { const x = (await DS.api('/langs')).languages || []; x.forEach(l => { if (!DS.LANGS.includes(l.code)) DS.LANGS.push(l.code); DS.LN[l.code] = l.nativeName; }); } catch { /* built-in languages only */ }
  VIEWS = ME.applicant ? [DS.applicantView()] : (typeof CFG.views === 'function' ? CFG.views(ME) : CFG.views);
  if (!ME.applicant && !['admin', 'staff', 'seller'].includes(CFG.key) && !VIEWS.some(v => v.notif)) VIEWS = [...VIEWS, { label: 'الإشعارات', icon: 'bell', notif: true, render: DS.notificationsView }];
  $('#nav').innerHTML = VIEWS.map((v, i) => `<button data-i="${i}" data-tip="${esc(v.label)}" aria-label="${esc(v.label)}">${DS.ic(v.icon || 'home')}<span>${v.label}</span></button>`).join('');
  buildTabbar(nm);
  DS.badgesStart();
  if (CFG.noSide || ME.applicant) { $('#app').classList.add('noright'); const rp = $('#rightp'); if (rp) rp.remove(); } else DS.side();
  show(0);
}
// rail tooltips are one fixed element (a per-button tooltip would be clipped by the scrolling rail)
(() => { let tip; const T = () => tip || (tip = Object.assign(document.body.appendChild(document.createElement('div')), { id: 'tip' }));
  document.addEventListener('mouseover', e => { const b = e.target.closest('#nav button'); const t = T(); if (!b) { t.classList.remove('on'); return; } t.textContent = b.dataset.tip; const r = b.getBoundingClientRect(), rtl = getComputedStyle(document.body).direction === 'rtl'; t.style.top = (r.top + r.height / 2 - t.offsetHeight / 2) + 'px'; t.style.left = (rtl ? r.left - 12 - t.offsetWidth : r.right + 12) + 'px'; t.classList.add('on'); });
  document.addEventListener('mouseleave', () => tip && tip.classList.remove('on')); document.addEventListener('scroll', () => tip && tip.classList.remove('on'), true); })();
// ---- phones: curved bottom bar (first four sections) + the floating logo button that opens the all-sections sheet (profile, every section, language, install, sign out) ----
function buildTabbar(nm) {
  const tb = $('#tabbar'), sh = $('#sheet'); if (!tb || !sh) return;
  const ini = String(nm || '؟').trim()[0].toUpperCase(), role = CFG.roleLabel || '';
  $('#hav').textContent = ini; $('#hav').onclick = () => document.body.classList.add('sheet-open');
  tb.innerHTML = VIEWS.slice(0, 4).map((v, i) => `<button class="tb" data-i="${i}" aria-label="${esc(v.label)}" title="${esc(v.label)}">${DS.ic(v.icon || 'home')}<span>${esc(v.label)}</span></button>`).join('')
    + `<button id="fab" type="button" aria-label="كل الأقسام"><img src="${LOGO}" alt="" onerror="this.replaceWith(document.createTextNode('DS'))"></button>`;
  tb.onclick = e => { const b = e.target.closest('.tb'); if (b) show(+b.dataset.i); else if (e.target.closest('#fab')) document.body.classList.toggle('sheet-open'); };
  const canInstall = () => window.DS_PWA && DS_PWA.canInstall && DS_PWA.canInstall(), ios = window.DS_PWA && DS_PWA.isIOS && DS_PWA.isIOS() && !(window.DS_PWA.standalone && DS_PWA.standalone());
  sh.innerHTML = `<div class="grab"></div><div class="me"><span class="hav">${esc(ini)}</span><div><b>${esc(nm)}</b><small>${esc(role)}${ME && ME.email ? ' · ' + esc(ME.email) : ''}</small></div></div>
    <div class="sg">${VIEWS.map((v, i) => `<button data-i="${i}"><span class="ci">${DS.ic(v.icon || 'home')}</span>${esc(v.label)}</button>`).join('')}</div>
    <div class="sa"><button data-a="lang">${DS.ic('globe') || ''}<span>اللغة</span></button><button data-a="refresh">${DS.ic('refresh')}<span>تحديث</span></button>
      <button data-a="install" class="${canInstall() ? '' : 'hide'}">${DS.ic('plus')}<span>تثبيت التطبيق</span></button><button data-a="out" class="out">${DS.ic('out')}<span>تسجيل الخروج</span></button></div>
    ${ios ? '<div class="hint">لتثبيت التطبيق على iPhone: اضغط «مشاركة» ثم «إضافة إلى الشاشة الرئيسية».</div>' : ''}`;
  sh.onclick = e => {
    const g = e.target.closest('.sg button'); if (g) return show(+g.dataset.i);
    const a = e.target.closest('[data-a]'); if (!a) return;
    if (a.dataset.a === 'out') return logout();
    if (a.dataset.a === 'refresh') { document.body.classList.remove('sheet-open'); DS.reload(); DS.side(); return; }
    if (a.dataset.a === 'lang') { document.body.classList.remove('sheet-open'); const lb = document.querySelector('header.top .dsl-btn-m'); if (lb) lb.click(); return; }
    if (a.dataset.a === 'install' && window.DS_PWA) DS_PWA.install().then(ok => { if (ok) a.classList.add('hide'); });
  };
  $('#sheetbg').onclick = () => document.body.classList.remove('sheet-open');
  document.addEventListener('keydown', e => { if (e.key === 'Escape') document.body.classList.remove('sheet-open'); });
  window.addEventListener('ds-pwa', () => { const i = sh.querySelector('[data-a=install]'); if (i) i.classList.toggle('hide', !canInstall()); });
}
async function show(i) {
  $('#app').classList.remove('app-ed'); window.onbeforeunload = null;
  [...$('#nav').children].forEach((b, j) => b.classList.toggle('on', i === j));
  document.querySelectorAll('#tabbar .tb, #sheet .sg button').forEach(b => b.classList.toggle('on', +b.dataset.i === i)); document.body.classList.remove('sheet-open');
  $('#ptitle').textContent = VIEWS[i].label; document.body.classList.remove('nav-open'); window.scrollTo(0, 0);
  const gs = $('#gs'); if (gs) gs.value = '';
  const m = $('#main'); m.onclick = null; m.innerHTML = '<div class="stats"><div class="skel"></div><div class="skel"></div><div class="skel"></div><div class="skel"></div></div><div class="skel" style="height:260px"></div>';
  try { await VIEWS[i].render(m); } catch (e) { m.innerHTML = `<div class="err">${esc(e.message)}</div>`; }
}
// ---- notifications (owners): real rows from public.notifications (new paid booking, cancellation …) + live badges ----
const NT_AR = { 'New booking': 'حجز جديد', 'Booking cancelled': 'تم إلغاء حجز', 'Booking cancelled by customer': 'العميل ألغى حجزاً', 'Booking confirmed': 'تم تأكيد الحجز', 'Partner account approved': 'تمت الموافقة على حسابك كشريك' };
const AR = () => window.DS_ALANG === 'ar';
const ntTitle = n => AR() ? (NT_AR[n.title] || n.title) : n.title;
const ntMsg = n => { const m = String(n.msg || ''); if (!AR()) return esc(m);   // English UI: the stored English text as it is
  let x = m.match(/^New booking (\S+) on one of your listings\.?$/); if (x) return `<span>وصلك حجز جديد رقم</span> <bdi class="ntid">${esc(x[1])}</bdi> <span>على أحد عناصرك</span>`;
  x = m.match(/^(?:Your b|B)ooking (\S+) was cancelled\.?$/); if (x) return `<span>تم إلغاء الحجز رقم</span> <bdi class="ntid">${esc(x[1])}</bdi>`;
  return esc(m); };
const ntIcon = n => /xmark|cancel/.test(n.icon) ? 'alert' : /check/.test(n.icon) ? 'check' : /calendar/.test(n.icon) ? 'cal' : /handshake|user/.test(n.icon) ? 'users' : 'bell';
const ntAgo = t => { const d = (Date.now() - new Date(t).getTime()) / 1000, a = AR(), f = (n, ar, en) => a ? 'منذ ' + n + ' ' + ar : n + ' ' + en + ' ago'; if (d < 60) return a ? 'الآن' : 'Just now'; if (d < 3600) return f(Math.floor(d / 60), 'دقيقة', 'min'); if (d < 86400) return f(Math.floor(d / 3600), 'ساعة', 'h'); return DS.dt ? DS.dt(t) : new Date(t).toLocaleDateString(); };
DS.notificationsView = async (m) => {
  const draw = async () => {
    const r = await DS.api('/notifications'), L = r.notifications || [];
    DS.badges.notif = L.filter(x => !x.read).length; DS.paintBadges();
    const day = t => { const d = new Date(t), n = new Date(); const k = x => x.toDateString(); const y = new Date(n - 864e5); return k(d) === k(n) ? 'اليوم' : k(d) === k(y) ? 'أمس' : 'أقدم'; };
    const groups = {}; L.forEach(x => (groups[day(x.createdAt)] = groups[day(x.createdAt)] || []).push(x));
    m.innerHTML = `<h2 class="pt">الإشعارات <span class="row">${L.some(x => !x.read) ? '<button class="btn ghost sm" id="ntall">تعليم الكل كمقروء</button>' : ''}</span></h2>` +
      (L.length ? ['اليوم', 'أمس', 'أقدم'].filter(g => groups[g]).map(g => `<div class="ntg"><h3>${g}</h3>${groups[g].map(x => `<article class="nt ${x.read ? '' : 'un'}" data-id="${esc(x.id)}">
        <span class="nti">${DS.ic(ntIcon(x))}</span>
        <div class="ntb"><b>${esc(ntTitle(x))}</b><p>${ntMsg(x)}</p><small>${esc(ntAgo(x.createdAt))}</small></div>
        <div class="nta">${/booking|حجز/i.test(x.title) ? '<button class="btn sm" data-bk="1">عرض الحجوزات</button>' : ''}<button class="ib sm" data-del="${esc(x.id)}" aria-label="حذف" title="حذف">×</button></div></article>`).join('')}</div>`).join('')
        : `<div class="ntempty"><span>${DS.ic('bell')}</span><b>لا توجد إشعارات</b><p>هتوصلك هنا إشعارات الحجوزات الجديدة والإلغاءات فور حدوثها.</p></div>`);
    const all = $('#ntall'); if (all) all.onclick = async () => { await DS.api('/notifications/read', { method: 'POST', body: {} }); draw(); };
    m.onclick = async e => {
      const d = e.target.closest('[data-del]'); if (d) { await DS.api('/notifications/' + encodeURIComponent(d.dataset.del), { method: 'DELETE' }); return draw(); }
      const c = e.target.closest('.nt'); if (!c) return;
      if (c.classList.contains('un')) { await DS.api('/notifications/read', { method: 'POST', body: { ids: [c.dataset.id] } }); c.classList.remove('un'); DS.badges.notif = Math.max(0, DS.badges.notif - 1); DS.paintBadges(); }
      if (e.target.closest('[data-bk]') || (matchMedia('(max-width:560px)').matches && /booking|حجز/i.test(c.querySelector('b').textContent) && !e.target.closest('[data-del]'))) DS.go('الحجوزات');
    };
  };
  await draw();
};
DS.badges = { notif: 0, book: 0 };
DS.viewsList = () => VIEWS;   // read-only access for tests
DS.paintBadges = () => {
  const set = (el, n) => { if (!el) return; let b = el.querySelector(':scope > .nb'); if (!n) { if (b) b.remove(); return; } if (!b) { b = document.createElement('em'); b.className = 'nb'; el.appendChild(b); } b.textContent = n > 99 ? '99+' : String(n); };
  const cnt = v => v.notif ? DS.badges.notif : v.icon === 'cal' ? DS.badges.book : 0;
  VIEWS.forEach((v, i) => { const n = cnt(v); document.querySelectorAll(`#nav [data-i="${i}"], #tabbar .tb[data-i="${i}"], #sheet .sg [data-i="${i}"]`).forEach(el => set(el, n)); });
  const bell = $('#bell'); if (bell) { bell.classList.toggle('hide', !VIEWS.some(v => v.notif)); set(bell, DS.badges.notif); }
  const base = (CFG && CFG.title) || document.title.replace(/^\(\d+\)\s*/, ''); document.title = (DS.badges.notif ? `(${DS.badges.notif}) ` : '') + base;
};
let POLL = null;
DS.badgesStart = () => {
  const hasN = VIEWS.some(v => v.notif), hasB = VIEWS.some(v => v.icon === 'cal'); if (POLL || (!hasN && !hasB) || (ME && ME.applicant)) return;
  const bell = $('#bell'); if (bell) bell.onclick = () => DS.go('الإشعارات');
  let seen = null, lastUnread = -1;
  const tick = async () => {
    if (!TOKEN || document.hidden) return;
    try {
      if (hasN) {
        const L = ((await DS.api('/notifications')).notifications || []), un = L.filter(x => !x.read);
        DS.badges.notif = un.length;
        if (seen) un.filter(x => !seen.has(x.id)).slice(0, 3).forEach(x => DS.toast('🔔 ' + ntTitle(x) + ' — ' + String(x.msg || '').replace(/^New booking (\S+) on one of your listings\.?$/, AR() ? 'حجز جديد رقم $1' : 'New booking $1')));
        seen = new Set(L.map(x => x.id));
        if (un.length !== lastUnread) { lastUnread = un.length; if (hasB) await bk(); }
      } else if (hasB) await bk();
      DS.paintBadges();
    } catch { /* the badges just keep their last value */ }
  };
  const bk = async () => { const b = ((await DS.api('/bookings')).bookings || []); DS.badges.book = b.filter(x => x.status === 'completed' && (!x.ownerStatus || x.ownerStatus === 'new')).length; };
  tick(); POLL = setInterval(tick, 40000); document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
};
// ---- right panel: profile, month calendar (days with bookings are dotted), next bookings ----
DS.side = async () => {
  const box = $('#rightp'); if (!box) return;
  let list = []; try { list = (await DS.api('/bookings')).bookings || []; } catch (e) { /* the panel just stays empty */ }
  const DEAD = ['cancelled', 'canceled', 'failed', 'refunded', 'rejected', 'expired'];
  const when = b => String(b.checkin || b.date || '').slice(0, 10);
  const live = list.filter(b => when(b) && !DEAD.includes(String(b.status || '').toLowerCase()));
  const byDay = new Set(live.map(when)), today = new Date(), iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'), t0 = iso(today);
  let y = today.getFullYear(), mo = today.getMonth();
  const MN = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'], DN = (window.DS_ALANG === 'ar' ? ['س', 'ح', 'ن', 'ث', 'ر', 'خ', 'ج'] : ['S', 'S', 'M', 'T', 'W', 'T', 'F']);   // week starts Saturday
  const upcoming = live.filter(b => when(b) >= t0).sort((a, b) => when(a).localeCompare(when(b))).slice(0, 4);
  const bk = VIEWS.findIndex(v => v.icon === 'cal');
  const cal = () => {
    const first = new Date(y, mo, 1), lead = (first.getDay() + 1) % 7, days = new Date(y, mo + 1, 0).getDate(); let c = '';
    for (let k = 0; k < lead; k++) c += '<span class="o"></span>';
    for (let d = 1; d <= days; d++) { const k = y + '-' + String(mo + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0'); c += `<span class="${k === t0 ? 't ' : ''}${byDay.has(k) ? 'b' : ''}">${d}</span>`; }
    return `<div class="ch"><button data-m="1" aria-label="الشهر التالي">${DS.ic('chevr')}</button><b>${MN[mo]} ${y}</b><button data-m="-1" aria-label="الشهر السابق">${DS.ic('chevl')}</button></div><div class="cg">${DN.map(x => `<i>${x}</i>`).join('')}${c}</div>`;
  };
  box.innerHTML = `<div class="pc"><span class="av">${esc((ME.name || ME.email || '؟').trim()[0].toUpperCase())}</span><div><b>${esc(ME.name || ME.email || '')}</b><small>${esc(CFG.roleLabel || '')}${ME.email ? ' · ' + esc(ME.email) : ''}</small></div></div>
    <div class="pmini"><div><b>${live.length}</b><span>حجوزات نشطة</span></div><div><b>${upcoming.length ? upcoming.length : 0}</b><span>قادمة</span></div><div><b>${list.length}</b><span>الإجمالي</span></div></div>
    <div class="cal" id="cal">${cal()}</div>
    <div class="upt"><span>أقرب الحجوزات</span>${bk >= 0 ? '<a data-all="1">عرض الكل</a>' : ''}</div>
    <div class="upl">${upcoming.length ? upcoming.map(b => `<div class="upr" data-all="1"><span class="ic2">${DS.ic('cal')}</span><div><b>${esc(bItem(b))}</b><small>${esc(b.name || b.email || '')}</small></div><em>${esc(when(b).slice(5).replace('-', '/'))}</em></div>`).join('') : '<div class="upe">لا توجد حجوزات قادمة</div>'}</div>`;
  box.onclick = e => {
    const m = e.target.closest('[data-m]'); if (m) { mo += +m.dataset.m; if (mo > 11) { mo = 0; y++; } if (mo < 0) { mo = 11; y--; } $('#cal').innerHTML = cal(); return; }
    if (e.target.closest('[data-all]') && bk >= 0) show(bk);
  };
};
DS.reload = () => { const i = [...$('#nav').children].findIndex(b => b.classList.contains('on')); show(Math.max(0, i)); };
DS.go = label => { const i = VIEWS.findIndex(v => v.label === label); if (i >= 0) show(i); };
// desktop = the dark glass console; phones & tablets = the "app" look (console/console-app.css): same look as the public app
// desktop = dark (default) or light, remembered in localStorage; phones & tablets = the "app" look (console/console-app.css)
const THEME_KEY = 'ds_console_theme';
const savedTheme = () => { try { return localStorage.getItem(THEME_KEY) === 'light' ? 'light' : 'dark'; } catch { return 'dark'; } };
(() => { const mq = window.matchMedia('(max-width:1023px)'), set = () => { document.documentElement.dataset.theme = mq.matches ? 'app' : savedTheme(); };
  set(); (mq.addEventListener ? mq.addEventListener('change', set) : mq.addListener(set)); })();
DS.toggleTheme = () => {
  const d = document.documentElement; if (d.dataset.theme === 'app') return;
  const t = d.dataset.theme === 'light' ? 'dark' : 'light'; d.dataset.theme = t;
  try { localStorage.setItem(THEME_KEY, t); } catch {}
  const b = document.getElementById('themeBtn'); if (b) { b.innerHTML = DS.ic(t === 'light' ? 'moon' : 'sun'); b.title = t === 'light' ? 'الوضع الداكن' : 'الوضع الفاتح'; }
};
// ---- the partner application, inside the owner console (a normal account that signed up here sees only this page until the admin approves it) ----
const AP_CSS = `.apform{display:flex;flex-direction:column;gap:14px}.apsec{background:var(--card);border:1px solid var(--glass-b);border-radius:var(--r);padding:18px;box-shadow:var(--sh)}.apsec h3{display:flex;align-items:center;gap:10px;font-size:16px;font-weight:800;margin:0 0 14px}.apsec h3 i{width:28px;height:28px;border-radius:50%;background:linear-gradient(135deg,var(--accent2),var(--accent));color:#fff;display:grid;place-items:center;font:800 14px/1 inherit;font-style:normal}.apform em{color:var(--accent);font-style:normal}.aprow{display:grid;grid-template-columns:1fr 1fr;gap:12px}@media(max-width:560px){.aprow{grid-template-columns:1fr;gap:0}}.aptiles{display:flex;flex-direction:column;gap:10px}.aptile{position:relative;display:flex;align-items:center;gap:12px;padding:12px 14px;border:1.5px dashed var(--line);border-radius:16px;background:var(--in);cursor:pointer;transition:.15s}.aptile input{position:absolute;inset:0;opacity:0;cursor:pointer;width:100%;height:100%;padding:0}.aptile i{font-style:normal;font-size:24px;flex:none}.aptile span{flex:1;min-width:0}.aptile b{display:block;font-size:14px}.aptile small{display:block;margin-top:2px;color:var(--muted);font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.aptile u{text-decoration:none;font-weight:700;font-size:12.5px;color:var(--accent);background:var(--accent-soft);padding:6px 14px;border-radius:999px;flex:none}.aptile.ok{border-style:solid;border-color:#22c55e;background:rgba(34,197,94,.08)}.aptile.ok u{background:#22c55e;color:#fff}.aptile.ok u::after{content:' ✓'}.apdl{display:flex;align-items:center;justify-content:center;gap:8px;padding:13px;margin-bottom:12px;border-radius:16px;background:var(--accent-soft);color:var(--accent);font-weight:800;text-decoration:none}.apsubmit{width:100%;padding:15px;font-size:16px}`;   // inlined so the form is styled even if a cached stylesheet is served
DS.applicantView = () => ({ label: 'طلب الانضمام', icon: 'check', render: async m => {
  if (!document.getElementById('apstyle')) { const st = document.createElement('style'); st.id = 'apstyle'; st.textContent = AP_CSS; document.head.appendChild(st); }
  const kind = ME.kind, sel = kind === 'seller', free = kind === 'restaurant', TYPE = { hotel: 'فندق', excursion: 'رحلات', transfer: 'ترانسفير', restaurant: 'مطعم / كافيه', nightlife: 'حياة ليلية', photographer: 'مصور', package: 'باكدجات', seller: 'سيلر' }[kind] || '';
  const SLOTS = sel ? [['idFront', 'بطاقة الرقم القومي أو صفحة جواز السفر', 1]] : free ? [] : [['commercialRegistration', 'السجل التجاري', 1], ['taxCard', 'البطاقة الضريبية', 1], ['ownerId', 'بطاقة المالك / المدير', 1], ['license', 'الترخيص', 1]];
  const site = (window.DS_SITES && DS_SITES.app) || 'https://app.discover-sharm.com', contract = site + (sel ? '/contracts/affiliate-ar.pdf' : '/contracts/partner-ar.pdf');
  let app = null; try { app = (await DS.api('/application')).application; } catch (e) { m.innerHTML = `<div class="card"><p class="err">${esc(e.message)}</p></div>`; return; }
  const card = (cls, title, text, extra) => `<div class="card"><span class="ct">${title}</span><p style="line-height:1.9">${text}</p>${extra || ''}</div>`;
  m.innerHTML = DS.hero('طلب الانضمام — ' + TYPE, sel ? 'أكمل بياناتك وارفع المستندات المطلوبة لمراجعة الطلب.' : free ? 'التسجيل مجاني تمامًا، دون رسوم أو عمولة أو مستندات.' : 'أكمل بيانات النشاط وارفع المستندات المطلوبة لمراجعتها.', '');
  if (app && app.status === 'approved') { m.innerHTML += card('ok', 'تم قبول طلبك 🎉', (sel ? 'تم تفعيل حساب السيلر. افتح لوحتك للمتابعة.' : 'تم تفعيل حساب الشريك. افتح لوحتك للمتابعة.'), '<button class="btn" id="apreload">فتح لوحتي</button>'); m.querySelector('#apreload').onclick = () => location.reload(); return; }
  if (app && (app.status === 'pending' || app.status === 'contacted' || app.status === 'new')) { m.innerHTML += card('wait', 'طلبك قيد المراجعة', app.businessName ? 'تم استلام طلب <b>' + esc(app.businessName) + '</b> ويجري فريق الشراكات مراجعته. بعد القبول يمكنك فتح لوحتك من الحساب نفسه.' : 'تم استلام طلبك ويجري فريق الشراكات مراجعته. بعد القبول يمكنك فتح لوحتك من الحساب نفسه.'); return; }
  if (app && app.status === 'rejected') m.innerHTML += card('no', 'لم يتم قبول طلبك السابق', esc(app.note || '') + ' يمكنك التقديم مجددًا بعد تعديل البيانات.');
  const store = {}, dl = f => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(f); });
  const shrink = (f) => new Promise((ok, no) => { const u = URL.createObjectURL(f), im = new Image(); im.onload = () => { const k = Math.min(1, 1400 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); ok(c.toDataURL('image/jpeg', 0.72)); }; im.onerror = () => { URL.revokeObjectURL(u); no(new Error('الصورة غير صالحة')); }; im.src = u; });
  const tile = (k, label, req, ico) => `<label class="aptile" data-t="${k}"><input type="file" data-doc="${k}" accept="image/*,application/pdf"><i>${ico}</i><span><b>${label}${req ? ' <em>*</em>' : ''}</b><small data-st="${k}">اضغط لرفع صورة أو ملف PDF</small></span><u>رفع</u></label>`;
  const IC = { idFront: '🪪', commercialRegistration: '🏢', taxCard: '🧾', ownerId: '🪪', license: '📜', signedContract: '✍️' };
  m.innerHTML += sel ? `<form class="apform" id="apf">
    <section class="apsec"><h3><i>1</i>بيانات السيلر</h3>
      <div class="aprow"><div class="fld"><label>الاسم الكامل <em>*</em></label><input id="apc" required maxlength="120" value="${esc((ME && ME.name) || '')}"></div>
      <div class="fld"><label>رقم الواتساب <em>*</em></label><input id="apphone" type="tel" required maxlength="30" dir="ltr" placeholder="01xxxxxxxxx" value="${esc((ME.meta || {}).phone || '')}"></div></div>
      <div class="aprow"><div class="fld"><label>المدينة</label><input id="apcity" maxlength="80" value="${esc((ME.meta || {}).city || '')}"></div><div class="fld"><label>رابط حسابك على وسائل التواصل</label><input id="aplink" maxlength="300" dir="ltr" placeholder="https://" value="${esc((ME.meta || {}).link || '')}"></div></div>
      <div class="fld"><label>نبذة عنك وعن قنوات التسويق</label><textarea id="apm" rows="3" maxlength="2000">${esc([(ME.meta || {}).about, ((ME.meta || {}).channels || []).join('، ')].filter(Boolean).join('\n'))}</textarea></div></section>
    <section class="apsec"><h3><i>2</i>المستندات</h3><div class="aptiles">${tile('idFront', 'بطاقة الرقم القومي أو صفحة جواز السفر', 1, IC.idFront)}</div></section>
    <section class="apsec"><h3><i>3</i>اتفاقية السيلر</h3><a class="apdl" href="${contract}" target="_blank" rel="noopener">⬇ تحميل الاتفاقية PDF — طباعتها وتوقيعها</a><div class="aptiles">${tile('signedContract', 'صورة الاتفاقية الموقّعة', 1, IC.signedContract)}</div>
      <label class="permrow" style="margin-top:12px"><input type="checkbox" id="apterms"><span><b>أوافق على شروط برنامج السيلر</b></span></label></section>
    <div id="aperr" class="err hide"></div><button class="btn apsubmit" id="apsub">إرسال الطلب</button></form>` : `<form class="apform" id="apf">
    <section class="apsec"><h3><i>1</i>بيانات ${free ? 'المطعم / الكافيه' : 'النشاط'}</h3>
      <div class="fld"><label>اسم ${free ? 'المطعم / الكافيه' : 'النشاط'} <em>*</em></label><input id="apb" required maxlength="200"></div>
      <div class="aprow"><div class="fld"><label>اسم المسؤول <em>*</em></label><input id="apc" required maxlength="120" value="${esc((ME && ME.name) || '')}"></div>
      <div class="fld"><label>رقم الواتساب <em>*</em></label><input id="apphone" type="tel" required maxlength="30" dir="ltr" placeholder="01xxxxxxxxx"></div></div>
      <div class="fld"><label>نبذة عن نشاطك</label><textarea id="apm" rows="3" maxlength="2000"></textarea></div></section>
    ${free ? '' : `<section class="apsec"><h3><i>2</i>المستندات</h3><div class="aptiles">${SLOTS.map(s => tile(s[0], s[1], s[2], IC[s[0]])).join('')}</div></section>
    <section class="apsec"><h3><i>3</i>عقد الشراكة</h3><a class="apdl" href="${contract}" target="_blank" rel="noopener">⬇ تحميل العقد PDF — اطبعه ووقّعه</a><div class="aptiles">${tile('signedContract', 'صورة العقد الموقّع', 1, IC.signedContract)}</div></section>`}
    <div id="aperr" class="err hide"></div><button class="btn apsubmit" id="apsub">${free ? 'اشترك مجانًا' : 'إرسال الطلب'}</button></form>`;
  m.querySelectorAll('input[data-doc]').forEach(inp => inp.onchange = async () => {
    const k = inp.dataset.doc, f = inp.files[0], st = m.querySelector(`[data-st="${k}"]`); delete store[k]; st.textContent = 'اضغط لرفع صورة أو ملف PDF'; inp.closest('.aptile').classList.remove('ok');
    if (!f) return;
    try {
      if (f.type === 'application/pdf') { if (f.size > 1200000) throw new Error('الملف أكبر من 1.2 ميجا'); store[k] = { name: `${k}_${f.name}`, data: await dl(f) }; }
      else store[k] = { name: `${k}_${f.name.replace(/\.[^.]+$/, '')}.jpg`, data: await shrink(f) };
      st.textContent = '✓ ' + f.name; inp.closest('.aptile').classList.add('ok');
    } catch (e) { inp.value = ''; st.textContent = e.message; }
  });
  m.querySelector('#apf').onsubmit = async e => {
    e.preventDefault(); const er = m.querySelector('#aperr'), b = m.querySelector('#apsub'); er.classList.add('hide');
    if (sel && (!store.idFront || !store.signedContract)) { er.textContent = 'يرجى رفع صورة الهوية والاتفاقية الموقّعة'; er.classList.remove('hide'); return; }
    if (sel && !m.querySelector('#apterms').checked) { er.textContent = 'يرجى الموافقة على شروط البرنامج'; er.classList.remove('hide'); return; }
    if (!sel && !free && ['commercialRegistration', 'taxCard', 'ownerId', 'license', 'signedContract'].some(k => !store[k])) { er.textContent = 'ارفع كل المستندات: السجل التجاري، البطاقة الضريبية، بطاقة المالك، الترخيص، والعقد الموقّع'; er.classList.remove('hide'); return; }
    b.disabled = true;
    try {
      if (sel) await DS.api('/application', { method: 'POST', body: { fullName: m.querySelector('#apc').value, phone: m.querySelector('#apphone').value, city: m.querySelector('#apcity').value, link: m.querySelector('#aplink').value, message: m.querySelector('#apm').value, terms: true, documents: Object.values(store) } });
      else await DS.api('/application', { method: 'POST', body: { businessName: m.querySelector('#apb').value, contactName: m.querySelector('#apc').value, phone: m.querySelector('#apphone').value, message: m.querySelector('#apm').value, documents: free ? [] : Object.values(store) } });
      DS.toast && DS.toast('تم إرسال طلبك'); DS.reload ? DS.reload() : location.reload();
    } catch (er2) { er.textContent = er2.message; er.classList.remove('hide'); b.disabled = false; }
  };
} });
// ---- owner: ask for the BOOKING system (documents → super admin). The account / listings are free; only booking needs approval. ----
DS.activationView = () => ({ label: 'تفعيل الحجز', icon: 'check', render: async m => {
  if (!document.getElementById('apstyle')) { const st = document.createElement('style'); st.id = 'apstyle'; st.textContent = AP_CSS; document.head.appendChild(st); }
  let a; try { a = (await DS.api('/activation')).activation; } catch (e) { m.innerHTML = `<div class="card"><p class="err">${esc(e.message)}</p></div>`; return; }
  const kinds = (a && a.kinds) || [], k0 = kinds[0] || (ME && ME.kind) || '';
  const LIC = { hotel: 'ترخيص المنشأة الفندقية', excursion: 'ترخيص الشركة السياحية', package: 'ترخيص الشركة السياحية', transfer: 'ترخيص النقل السياحي', restaurant: 'ترخيص المنشأة والتراخيص الصحية', nightlife: 'ترخيص المنشأة الترفيهية' };
  const LAB = { commercialRegistration: ['السجل التجاري', '🏢'], taxCard: ['البطاقة الضريبية', '🧾'], ownerId: ['بطاقة الرقم القومي للمالك', '🪪'], license: [LIC[k0] || 'الترخيص', '📜'], vehicleLicense: ['رخص السيارات', '🚐'], signedContract: ['عقد تفعيل الحجز الموقّع', '✍️'] };
  const card = (cls, title, text) => `<div class="card ${cls}"><span class="ct">${title}</span><p style="line-height:1.9">${text}</p></div>`;
  m.innerHTML = DS.hero('تفعيل نظام الحجز', 'موقع Discover Sharm دليل سياحي. حسابك وعناصرك المنشورة مجانية؛ أما الحجز المباشر فيُفعّل بعد مراجعة مستنداتك.');
  if (!a) { m.innerHTML += card('', 'غير متاح', 'هذا الحساب غير مسجّل كشريك.'); return; }
  if (a.enabled) { m.innerHTML += card('ok', 'نظام الحجز مفعّل ✅', 'يستطيع الزوار حجز عناصرك المنشورة مباشرة من الموقع. ستصلك إشعارات بالحجوزات الجديدة.'); return; }
  if (a.status === 'pending') { m.innerHTML += card('wait', 'طلبك قيد المراجعة', 'استلمنا مستندات <b>' + esc(a.businessName || '') + '</b> وتجري مراجعتها. سيتم تفعيل الحجز بمجرد الموافقة، وسيصلك إشعار.'); return; }
  if (a.status === 'rejected') m.innerHTML += card('no', 'لم تتم الموافقة على طلبك السابق', esc(a.note || 'راجع المستندات وأعد إرسالها.') + ' يمكنك إرسال طلب جديد.');
  if (a.status === 'revoked') m.innerHTML += card('no', 'تم إيقاف نظام الحجز', esc(a.note || 'تواصل مع الإدارة لمعرفة السبب.') + ' يمكنك إرسال طلب جديد بالمستندات.');
  const req = a.required || [], store = {}, site = (window.DS_SITES && DS_SITES.app) || 'https://app.discover-sharm.com';
  const dl = f => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(f); });
  const shrink = (f) => new Promise((ok, no) => { const u = URL.createObjectURL(f), im = new Image(); im.onload = () => { const k = Math.min(1, 1400 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); ok(c.toDataURL('image/jpeg', 0.72)); }; im.onerror = () => { URL.revokeObjectURL(u); no(new Error('الصورة غير صالحة')); }; im.src = u; });
  const tile = k => { const [label, ico] = LAB[k] || [k, '📄']; return `<label class="aptile" data-t="${k}"><input type="file" data-doc="${k}" accept="image/*,application/pdf"><i>${ico}</i><span><b>${label} <em>*</em></b><small data-st="${k}">اضغط لرفع صورة أو ملف PDF</small></span></label>`; };
  m.innerHTML += `<form class="apform" id="apf">
    <section class="apsec"><h3><i>1</i>بيانات النشاط</h3>
      <div class="fld"><label>اسم النشاط <em>*</em></label><input id="apb" required maxlength="200" value="${esc(a.businessName || '')}"></div>
      <div class="aprow"><div class="fld"><label>اسم المسؤول <em>*</em></label><input id="apc" required maxlength="120" value="${esc((ME && ME.name) || '')}"></div>
      <div class="fld"><label>رقم الواتساب <em>*</em></label><input id="apphone" type="tel" required maxlength="30" dir="ltr" placeholder="01xxxxxxxxx"></div></div>
      <div class="fld"><label>ملاحظات للإدارة</label><textarea id="apm" rows="3" maxlength="2000"></textarea></div></section>
    <section class="apsec"><h3><i>2</i>المستندات المطلوبة لقسمك</h3><div class="aptiles">${req.filter(k => k !== 'signedContract').map(tile).join('')}</div></section>
    <section class="apsec"><h3><i>3</i>عقد تفعيل الحجز</h3><a class="apdl" href="${site}/contracts/partner-ar.pdf" target="_blank" rel="noopener">⬇ تحميل العقد PDF — اطبعه ووقّعه</a><div class="aptiles">${tile('signedContract')}</div></section>
    <div id="aperr" class="err hide"></div><button class="btn apsubmit" id="apsub">إرسال المستندات للمراجعة</button></form>`;
  m.querySelectorAll('input[data-doc]').forEach(inp => inp.onchange = async () => {
    const k = inp.dataset.doc, f = inp.files[0], st = m.querySelector(`[data-st="${k}"]`); delete store[k]; st.textContent = 'اضغط لرفع صورة أو ملف PDF'; inp.closest('.aptile').classList.remove('ok');
    if (!f) return;
    try {
      if (f.type === 'application/pdf') { if (f.size > 1200000) throw new Error('الملف أكبر من 1.2 ميجا'); store[k] = { name: `${k}_${f.name}`, data: await dl(f) }; }
      else store[k] = { name: `${k}_${f.name.replace(/\.[^.]+$/, '')}.jpg`, data: await shrink(f) };
      st.textContent = '✓ ' + f.name; inp.closest('.aptile').classList.add('ok');
    } catch (e) { inp.value = ''; st.textContent = e.message; }
  });
  m.querySelector('#apf').onsubmit = async e => {
    e.preventDefault(); const er = m.querySelector('#aperr'), b = m.querySelector('#apsub'); er.classList.add('hide');
    if (req.some(k => !store[k])) { er.textContent = 'ارفع كل المستندات المطلوبة قبل الإرسال'; er.classList.remove('hide'); return; }
    b.disabled = true;
    try {
      await DS.api('/activation', { method: 'POST', body: { businessName: m.querySelector('#apb').value, contactName: m.querySelector('#apc').value, phone: m.querySelector('#apphone').value, message: m.querySelector('#apm').value, documents: Object.values(store) } });
      DS.toast && DS.toast('تم إرسال المستندات'); DS.reload ? DS.reload() : location.reload();
    } catch (er2) { er.textContent = er2.message; er.classList.remove('hide'); b.disabled = false; }
  };
} });

DS.start = (cfg) => {
  CFG = cfg; document.title = cfg.title;
  document.body.innerHTML = `
  <div id="login"><div class="lbrand"><div><div class="brand">${logoMark()}<b>Discover<span>Sharm</span></b><img class="lgimg" src="${LOGO_WIDE}" alt="Discover Sharm"></div><h1 style="margin-top:38px">${esc(cfg.title)}</h1><p>لوحة تحكم متكاملة لإدارة الحجوزات والأرباح والمحتوى — بشكل آمن وسريع من أي جهاز.</p></div>
    <div class="lpts"><div>${DS.ic('shield')} صلاحيات محمية من السيرفر</div><div>${DS.ic('wallet')} محاسبة وأرباح شفافة</div><div>${DS.ic('trend')} تقارير وإحصائيات لحظية</div></div></div>
    <div class="lform"><form class="lcard" id="lf"><h2>تسجيل الدخول</h2><p>ادخل بحسابك للمتابعة</p><div id="lerr" class="err hide"></div><div id="swz" class="hide"></div><div id="lfl">
    <div class="fld"><label>البريد الإلكتروني</label><input id="em" type="email" autocomplete="username" required></div>
    <div class="fld"><label>كلمة المرور</label><input id="pw" type="password" autocomplete="current-password" required></div>
    <button class="btn" style="width:100%;padding:13px" id="lb">دخول</button></div>
    <p id="lsw" class="hide" style="margin:14px 0 0;text-align:center;font-size:13px;color:var(--muted)"><span id="lswt">ليس لديك حساب؟</span> <a href="#" id="lsa" style="color:var(--accent,#e8590c);font-weight:700">إنشاء حساب شريك</a></p>
    <div id="lok" class="hide" style="background:#e8f7ee;color:#157347;padding:11px 14px;border-radius:14px;font-size:13px;margin-top:14px;font-weight:600"></div>
    <p id="lfg" style="margin:14px 0 0;text-align:center"><a href="#" id="lforgot" style="color:var(--accent,#e8590c);font-weight:700;font-size:13px">نسيت كلمة المرور؟</a></p>
    <div id="lgoogle" class="hide" style="margin-top:16px"><div style="text-align:center;color:var(--muted);font-size:12px;margin-bottom:10px">—</div><div id="gbtn" style="display:flex;justify-content:center"></div></div></form></div></div>
  <div id="app" class="hide"><aside class="side"><div class="brand">${logoMark()}</div><nav id="nav" aria-label="القائمة"></nav>
    <div class="sfoot"><button id="themeBtn" class="themebtn" type="button" title="${savedTheme() === 'light' ? 'الوضع الداكن' : 'الوضع الفاتح'}">${DS.ic(savedTheme() === 'light' ? 'moon' : 'sun')}</button><button id="out" title="خروج">${DS.ic('out')}</button></div></aside>
    <div class="content"><header class="top"><button class="hav" id="hav" type="button" aria-label="القائمة"></button><div class="greet"><h1 id="greet"></h1><p id="ptitle"></p></div>
      <label class="sbox">${DS.ic('search')}<input id="gs" type="search" placeholder="ابحث في الصفحة..." autocomplete="off"></label>
      <button class="ib hide" id="bell" type="button" title="الإشعارات" aria-label="الإشعارات">${DS.ic('bell')}</button><button class="ib" id="rf" title="تحديث">${DS.ic('refresh')}</button><button class="ib mob" id="out2" title="خروج">${DS.ic('out')}</button></header><main id="main"></main></div>
    <aside class="rightp" id="rightp"></aside></div><div id="scrim"></div><div id="toast"></div><nav id="tabbar" aria-label="القائمة"></nav><div id="sheetbg"></div><div id="sheet" role="dialog" aria-label="كل الأقسام"></div>`;
  $('#themeBtn').onclick = DS.toggleTheme;
  $('#rf').onclick = () => { DS.reload(); DS.side(); };
  $('#gs').oninput = e => {   // live filter of whatever the current page lists (table rows, content cards, review cards)
    const q = e.target.value.trim().toLowerCase();
    document.querySelectorAll('#main tbody tr, #main .igrid .ic, #main .rvgrid .rv-card, #main .upl .upr').forEach(el => { el.style.display = !q || el.textContent.toLowerCase().includes(q) ? '' : 'none'; });
  };
  let SIGNUP = false;   // owner consoles only: the login card doubles as "create a partner account"
  const canSignup = CFG.key === 'seller';   // creating a partner account lives on the owner site's single sign-in page (owner.discover-sharm.com/), never inside a console
  const WZ = { step: 1, v: { channels: [], exp: '' } }, CH = ['فيسبوك', 'إنستغرام', 'تيك توك', 'واتساب', 'تيليجرام', 'يوتيوب', 'أخرى'], EXP = ['مبتدئ', 'متوسط', 'محترف'];
  const wzDraw = () => {
    const w = $('#swz'), v = WZ.v, n = WZ.step, T = ['البيانات الشخصية', 'القنوات والنشاط', 'نبذة عنك', 'بيانات الدخول'][n - 1];
    const chips = (arr, sel, k) => `<div class="chips">${arr.map(x => `<span class="chip ${(Array.isArray(sel) ? sel.includes(x) : sel === x) ? 'on' : ''}" data-${k}="${x}">${x}</span>`).join('')}</div>`;
    const body = n === 1 ? `<div class="fld"><label>الاسم الكامل</label><input id="w_name" autocomplete="name" maxlength="120" value="${esc(v.name || '')}"></div><div class="fld"><label>رقم الواتساب</label><input id="w_phone" type="tel" dir="ltr" autocomplete="tel" maxlength="30" placeholder="01xxxxxxxxx" value="${esc(v.phone || '')}"></div>`
      : n === 2 ? `<div class="fld"><label>المدينة</label><input id="w_city" maxlength="80" value="${esc(v.city || '')}"></div><div class="fld"><label>قنوات التسويق</label>${chips(CH, v.channels, 'ch')}</div><div class="fld"><label>رابط حسابك الرئيسي</label><input id="w_link" dir="ltr" maxlength="300" placeholder="https://" value="${esc(v.link || '')}"></div>`
      : n === 3 ? `<div class="fld"><label>مستوى الخبرة في التسويق</label>${chips(EXP, v.exp, 'ex')}</div><div class="fld"><label>نبذة عنك وعن طريقة عملك</label><textarea id="w_about" rows="4" maxlength="1000">${esc(v.about || '')}</textarea></div>`
      : `<div class="fld"><label>البريد الإلكتروني</label><input id="w_em" type="email" dir="ltr" autocomplete="username" value="${esc(v.email || '')}"></div><div class="fld"><label>كلمة المرور</label><input id="w_pw" type="password" autocomplete="new-password" placeholder="8 أحرف على الأقل"></div>`;
    w.innerHTML = `<div class="wzb">${[1, 2, 3, 4].map(i => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</div><div class="wzs">الخطوة ${n} من 4</div><h3 class="wzt">${T}</h3>${body}
      <div class="wza">${n > 1 ? '<button type="button" class="btn ghost" id="w_bk">السابق</button>' : ''}<button type="button" class="btn" id="w_nx">${n === 4 ? 'إنشاء الحساب' : 'التالي'}</button></div>`;
    w.onclick = e => { const c = e.target.closest('[data-ch]'), x = e.target.closest('[data-ex]'); if (c) { wzKeep(); const k = c.dataset.ch, i = v.channels.indexOf(k); i < 0 ? v.channels.push(k) : v.channels.splice(i, 1); wzDraw(); } if (x) { wzKeep(); v.exp = x.dataset.ex; wzDraw(); } };
    $('#w_bk') && ($('#w_bk').onclick = () => { wzKeep(); WZ.step--; wzDraw(); }); $('#w_nx').onclick = wzNext;
    w.querySelectorAll('input').forEach(i => i.onkeydown = ev => { if (ev.key === 'Enter') { ev.preventDefault(); wzNext(); } });
  };
  const wzKeep = () => { const g = id => { const e = $('#' + id); return e ? e.value.trim() : undefined; }, v = WZ.v; ['name', 'phone', 'city', 'link', 'about'].forEach(k => { const x = g('w_' + k); if (x !== undefined) v[k] = x; }); const em = g('w_em'); if (em !== undefined) v.email = em; };
  const wzNext = async () => {
    wzKeep(); const v = WZ.v, n = WZ.step, er = m => { $('#lerr').textContent = m; $('#lerr').classList.remove('hide'); }; $('#lerr').classList.add('hide');
    if (n === 1) { if ((v.name || '').length < 3) return er('يرجى إدخال الاسم الكامل'); if (!/^[+0-9\s-]{8,20}$/.test(v.phone || '')) return er('يرجى إدخال رقم واتساب صحيح'); }
    if (n === 2) { if (!v.city) return er('يرجى إدخال المدينة'); if (!v.channels.length) return er('يرجى اختيار قناة تسويق واحدة على الأقل'); }
    if (n === 3) { if (!v.exp) return er('يرجى اختيار مستوى الخبرة'); }
    if (n < 4) { WZ.step++; wzDraw(); return; }
    const pw = $('#w_pw').value; if (!v.email) return er('يرجى إدخال البريد الإلكتروني'); if (pw.length < 8) return er('كلمة المرور يجب ألا تقل عن 8 أحرف');
    const b = $('#w_nx'); b.disabled = true;
    try {
      const r = await DSX.signUp(v.name, v.email, pw, null, 'seller', { phone: v.phone, city: v.city, channels: v.channels, link: v.link || '', exp: v.exp, about: v.about || '' });
      if (r.confirm) { setMode(false); $('#em').value = v.email; $('#lok').textContent = 'تم إرسال رابط التأكيد إلى بريدك الإلكتروني. أكّد حسابك ثم سجّل الدخول لاستكمال المستندات.'; $('#lok').classList.remove('hide'); return; }
      TOKEN = 'sb'; await enter();
    } catch (ex) { er(ex.message); b.disabled = false; }
  };
  const setMode = (on) => {
    SIGNUP = on; $('#lfl').classList.toggle('hide', on); $('#lfg').classList.toggle('hide', on); $('#swz').classList.toggle('hide', !on);
    $('#lf').querySelector('h2').textContent = on ? 'إنشاء حساب سيلر' : 'تسجيل الدخول'; $('#lf').querySelector('p').textContent = on ? 'أكمل الخطوات التالية لإنشاء حسابك وتقديم طلب الانضمام' : 'أدخل بيانات حسابك للمتابعة';
    $('#lswt').textContent = on ? 'لديك حساب؟' : 'ليس لديك حساب؟'; $('#lsa').textContent = on ? 'تسجيل الدخول' : 'إنشاء حساب سيلر';
    $('#lerr').classList.add('hide'); $('#lok').classList.add('hide'); if (on) { WZ.step = 1; wzDraw(); }
  };
  if (canSignup) { $('#lsw').classList.remove('hide'); $('#lsa').onclick = (e) => { e.preventDefault(); setMode(!SIGNUP); }; }
  $('#lf').onsubmit = async e => {
    e.preventDefault(); if (SIGNUP) return wzNext(); const b = $('#lb'); b.disabled = true; $('#lerr').classList.add('hide');
    try {
      if (SIGNUP) {
        const nm = $('#nm').value.trim(); if (nm.length < 2) throw new Error('يرجى إدخال الاسم الكامل');
        if ($('#pw').value.length < 8) throw new Error('كلمة المرور يجب ألا تقل عن 8 أحرف');
        const r = await DSX.signUp(nm, $('#em').value.trim(), $('#pw').value, null, 'seller');
        if (r.confirm) { setMode(false); $('#pw').value = ''; $('#lok').textContent = 'تم إرسال رابط التأكيد إلى بريدك الإلكتروني. أكّد حسابك ثم سجّل الدخول لاستكمال طلب الانضمام.'; $('#lok').classList.remove('hide'); b.disabled = false; return; }
        TOKEN = 'sb'; $('#pw').value = ''; await enter(); b.disabled = false; return;
      }
      if (window.DSX) { await DSX.login($('#em').value.trim(), $('#pw').value); TOKEN = 'sb'; $('#pw').value = ''; await enter(); b.disabled = false; return; }
      const r = await fetch('/api/auth/signin', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: $('#em').value.trim(), password: $('#pw').value }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.idToken) throw new Error(r.status === 429 ? 'محاولات كثيرة. يرجى الانتظار قليلاً' : 'الإيميل أو الباسورد غلط');
      TOKEN = d.idToken; localStorage.setItem(sk(), JSON.stringify({ t: TOKEN })); $('#pw').value = ''; await enter();
    } catch (er) { $('#lerr').textContent = er.message; $('#lerr').classList.remove('hide'); }
    b.disabled = false;
  };
  const lerr = (m) => { $('#lok').classList.add('hide'); $('#lerr').textContent = m; $('#lerr').classList.remove('hide'); };
  if (window.DSX && DSX.forgot) {
    $('#lforgot').onclick = async (e) => {
      e.preventDefault(); const em = $('#em').value.trim();
      if (!em) return lerr('أدخل بريدك الإلكتروني أولاً ثم اضغط «نسيت كلمة المرور»');
      try { await DSX.forgot(em); $('#lerr').classList.add('hide'); $('#lok').textContent = 'إذا كان البريد مسجلاً لدينا، فسيصلك رابط لتعيين كلمة مرور جديدة.'; $('#lok').classList.remove('hide'); }
      catch (er) { lerr(er.message); }
    };
    if (DSX.googleClientId) {   // "Continue with Google" — same Google Identity Services flow as the public site
      const sc = document.createElement('script'); sc.src = 'https://accounts.google.com/gsi/client'; sc.async = true;
      sc.onload = () => {
        if (!window.google || !google.accounts) return;
        google.accounts.id.initialize({ client_id: DSX.googleClientId, callback: async (r) => {
          try { await DSX.loginGoogle(r.credential); TOKEN = 'sb'; await enter(); } catch (er) { lerr(er.message); }
        } });
        google.accounts.id.renderButton($('#gbtn'), { theme: 'outline', size: 'large', width: 300, text: 'continue_with' });
        $('#lgoogle').classList.remove('hide');
      };
      document.head.appendChild(sc);
    }
  } else $('#lforgot').parentNode.classList.add('hide');
  const askNewPassword = () => {   // shown after the user opens the reset link from the e-mail
    $('#lf').innerHTML = '<h2>كلمة مرور جديدة</h2><p>أدخل كلمة المرور الجديدة لحسابك</p><div id="lerr" class="err hide"></div>'
      + '<div class="fld"><label>كلمة المرور الجديدة</label><input id="np1" type="password" autocomplete="new-password" minlength="8" required></div>'
      + '<div class="fld"><label>تأكيد كلمة المرور</label><input id="np2" type="password" autocomplete="new-password" minlength="8" required></div>'
      + '<button class="btn" style="width:100%;padding:13px" id="nb">حفظ والدخول</button>';
    $('#lf').onsubmit = async (e) => {
      e.preventDefault(); const b = $('#nb'); b.disabled = true;
      try {
        if ($('#np1').value.length < 8) throw new Error('كلمة المرور يجب ألا تقل عن 8 أحرف');
        if ($('#np1').value !== $('#np2').value) throw new Error('كلمتا المرور غير متطابقتين');
        await DSX.setPassword($('#np1').value); TOKEN = 'sb'; await enter();
      } catch (er) { $('#lerr').textContent = er.message; $('#lerr').classList.remove('hide'); }
      b.disabled = false;
    };
  };
  $('#out').onclick = () => logout(); $('#out2').onclick = () => logout();
  $('#nav').onclick = e => { const b = e.target.closest('button'); if (b) show(+b.dataset.i); };
  if (window.DSX) {
    (DSX.recovery ? DSX.recovery() : Promise.resolve(false)).then((rec) => { if (rec) { askNewPassword(); return; } return DSX.session().then(ok => { if (ok) { TOKEN = 'sb'; enter(); } else if (CFG.hub) location.replace('/'); }); })
      .catch((er) => lerr(er.message));
    return;
  }
  try { const s = JSON.parse(localStorage.getItem(sk()) || 'null'); if (s && tokenExp(s.t) > Date.now() + 60000) { TOKEN = s.t; enter(); } } catch {}
};

// ---------- bookings view (owner + admin) ----------
const FL = { id: 'رقم الحجز', name: 'الاسم', email: 'الإيميل', phone: 'التليفون', requests: 'طلبات خاصة', checkin: 'الوصول', checkout: 'المغادرة', nights: 'الليالي', rooms: 'عدد الغرف', roomType: 'نوع الغرفة', adults: 'بالغين', children: 'أطفال', childAges: 'أعمار الأطفال', infants: 'رُضّع', guests: 'الضيوف', date: 'التاريخ', time: 'الوقت', participants: 'عدد الأفراد', passengers: 'عدد الركاب', direction: 'الاتجاه', flightNo: 'رقم الرحلة', address: 'العنوان', payment: 'طريقة الدفع', total: 'الإجمالي', currency: 'العملة', createdAt: 'وقت الحجز', paidAt: 'وقت الدفع', cancelReason: 'سبب الإلغاء' };
const bItem = b => tr(b.hotelName || b.title || b.vehicleType) || '—';
const bWhen = b => b.checkin ? `${b.checkin} ← ${b.checkout || ''}` : `${b.date || ''} ${b.time || ''}`;
const bQty = b => b.type === 'hotel' ? `${b.adults || 0} + ${b.children || 0}` : (b.participants || b.passengers || '');
const TYPE_L = { hotel: 'فندق', excursion: 'رحلة', package: 'باكدج', nightlife: 'حفلة', photographer: 'جلسة تصوير', transfer: 'ترانسفير' };
const DONE_L = { hotel: 'النزيل وصل وسكن ✔', excursion: 'الرحلة تمت ✔', package: 'الباكدج تم ✔', nightlife: 'الحفلة تمت ✔', photographer: 'الجلسة تمت ✔', transfer: 'التوصيل تم ✔' };
const ownOpts = b => Object.entries(OWN).map(([k, v]) => `<option value="${k}" ${k === (b.ownerStatus || 'new') ? 'selected' : ''}>${k === 'done' ? DONE_L[b.type] : v[0]}</option>`).join('');
DS.bookingsView = (o = {}) => async (m) => {
  const admin = !!o.admin, pre = admin ? '/bookings' : '/bookings';
  let f = { s: '', q: '', t: '', own: '' }, list = [];
  const load = async () => { const qs = admin ? '?' + ['status=' + f.s, 'type=' + f.t, 'owner=' + f.own].join('&') : ''; list = (await DS.api(pre + qs)).bookings; };
  const view = () => {
    const q = f.q.toLowerCase();
    const rows = list.filter(b => (admin || !f.s || b.status === f.s) && (!q || JSON.stringify([b.id, b.name, b.phone, b.email, bItem(b)]).toLowerCase().includes(q)));
    const chips = ['', ...Object.keys(PAY)].map(k => `<span class="chip ${f.s === k ? 'on' : ''}" data-s="${k}">${k ? PAY[k][0] : 'الكل'}</span>`).join('');
    const own = admin ? `<select id="fo" style="max-width:200px"><option value="">كل الأونرز</option>${o.roles.filter(r => r.role !== 'super_admin' && r.isOwner !== false).map(r => `<option value="${r.uid}" ${f.own === r.uid ? 'selected' : ''}>${esc(r.name || r.email)}</option>`).join('')}</select><select id="ft" style="max-width:130px"><option value="">كل الأنواع</option>${Object.entries(TYPE_L).map(([k, v]) => `<option value="${k}" ${f.t === k ? 'selected' : ''}>${v}</option>`).join('')}</select>` : '';
    const cols = [{ h: 'الحجز', f: b => `<b>${esc(b.id)}</b><div class="muted">${DS.dt(b.createdAt)}</div>` }, ...(admin ? [{ h: 'النوع', f: b => TYPE_L[b.type] || b.type }] : []),
      { h: 'العميل', f: b => `${esc(b.name || '')}<div class="muted">${esc(b.phone || '')}</div>` }, { h: 'الحجز على', f: b => `${esc(bItem(b))}<div class="muted">${esc(bWhen(b))}</div>` }, { h: 'العدد', f: bQty },
      { h: 'الإجمالي', f: b => DS.money(b.total) + ' ' + esc(b.currency || '') }, { h: 'الدفع', f: b => DS.payBadge(b) + (b.needsRefund && b.status !== 'refunded' ? ' <span class="badge b-red">استرداد مطلوب</span>' : '') }, { h: 'التنفيذ', f: b => DS.badge(OWN, b.ownerStatus || 'new') }, { h: admin ? 'العمولة' : 'حصتك', f: b => admin ? (b.commission != null && !(b.earning && b.earning.void) ? DS.money(b.commission) : '<span class="muted">—</span>') : (b.ownerShare ? DS.money(b.ownerShare.total) : !b.earning || b.earning.void ? '<span class="muted">—</span>' : DS.money(b.earning.net)) }];
    m.innerHTML = `<h2 class="pt">الحجوزات <span class="muted">${rows.length}</span></h2><div class="chips">${chips}</div><div class="row" style="margin-bottom:12px"><input id="fq" placeholder="ابحث بالاسم / التليفون / رقم الحجز" value="${esc(f.q)}" style="max-width:320px">${own}</div>` + DS.table(cols, rows, { click: true, empty: 'لا توجد حجوزات' });
    m.onclick = async e => {
      const c = e.target.closest('.chip'); if (c) { f.s = c.dataset.s; if (admin) await load(); view(); return; }
      const r = e.target.closest('tr[data-i]'); if (r) detail(rows[+r.dataset.i]);
    };
    $('#fq').oninput = e => { f.q = e.target.value; const p = e.target.selectionStart; view(); const i = $('#fq'); i.focus(); i.setSelectionRange(p, p); };
    if (admin) { $('#fo').onchange = async e => { f.own = e.target.value; await load(); view(); }; $('#ft').onchange = async e => { f.t = e.target.value; await load(); view(); }; }
  };
  const detail = (b) => {
    const row = (l, v, cls = '') => `<div class="bkr ${cls}"><b>${l}</b><span>${v}</span></div>`;
    const LONG = ['requests', 'address', 'cancelReason', 'childAges'], LTR = ['phone', 'email', 'flightNo'], SKIP = ['id', 'total', 'currency'];
    const kv = Object.keys(FL).filter(k => !SKIP.includes(k) && b[k] !== undefined && b[k] !== '' && !(Array.isArray(b[k]) && !b[k].length)).map(k => {
      const v = esc(Array.isArray(b[k]) ? b[k].join(', ') : k === 'createdAt' || k === 'paidAt' ? DS.dt(b[k]) : k === 'roomType' ? tr(b[k]) : b[k]);
      return row(FL[k], LTR.includes(k) ? `<bdi dir="ltr">${v}</bdi>` : v, LONG.includes(k) ? 'long' : '');
    }).join('');
    const body = document.createElement('div');
    const vch = admin && b.voucher ? row('الفاوتشر', b.voucher.status === 'sent' ? 'تم الإرسال إلى ' + esc(b.voucher.to) : 'فشل الإرسال: ' + esc(b.voucher.error || ''), 'long') : '';
    const isDep = b.paymentPlan === 'deposit' && Number(b.remainingAmount) > 0;
    const cur = esc(b.currency || ''), v2 = b.pricingModel === 'v2';
    const dep = isDep ? (v2 ? row('العربون المدفوع أونلاين', DS.money(b.amountDueNow) + ' ' + cur) + row('المتبقي (يُدفع في مكان الخدمة)', DS.money(b.remainingAmount) + ' ' + cur)
      : row('العربون المدفوع', DS.money(b.depositAmount) + ' ' + cur) + row('المتبقي (يُدفع لاحقاً)', DS.money(b.remainingAmount) + ' ' + cur)) : '';
    const share = b.ownerShare ? row('حصتك الإجمالية', DS.money(b.ownerShare.total) + ' ' + cur) + (b.ownerShare.onSite > 0 ? row('تحصّلها من العميل في المكان', DS.money(b.ownerShare.onSite) + ' ' + cur) : '') + row('تحوّلها المنصة لك', DS.money(b.ownerShare.fromPlatform) + ' ' + cur) : '';
    const adm = admin && b.commission != null ? row('عمولة المنصة (' + b.commissionRate + '%)', DS.money(b.commission) + ' ' + cur) + (b.gatewayFee ? row('رسوم البوابة (على العميل)', DS.money(b.gatewayFee) + ' ' + cur) : '') + (b.sellerName ? row('السيلر: ' + esc(b.sellerName), DS.money(b.sellerAmount) + ' ' + cur) + row('صافي المنصة بعد السيلر', DS.money(b.platformNet) + ' ' + cur) : '') : '';
    const head = `<div class="bkh"><div class="bkt">${esc(bItem(b))}</div><div class="bkb">${DS.payBadge(b)}${b.ownerStatus ? ' ' + DS.badge(OWN, b.ownerStatus) : ''}</div>
      <div class="bktot"><small>الإجمالي</small><b>${DS.money(b.total)} <i>${esc(b.currency || '')}</i></b></div></div>`;
    body.innerHTML = `${head}<div class="bkrows">${kv}${dep}${vch}</div>${share || adm ? `<div class="bkrows bkmine">${share}${adm}</div>` : ''}
      ${admin ? `<div class="fld"><label>حالة الدفع</label><select id="bs">${DS.opts(PAY, b.status)}</select></div><div class="fld"><label>ملاحظة الإدارة</label><textarea id="ba">${esc(b.adminNote || '')}</textarea></div>` : ''}
      ${!admin && v2 && b.status === 'completed' && isDep
        ? `<div class="err" style="background:var(--abg,#fff4e0);color:var(--amber,#9a5b00)">دفع العميل العربون أونلاين عبر المنصة. <b>المتبقي (${DS.money(b.remainingAmount)} ${cur}) تحصّله أنت من العميل في مكان الخدمة.</b></div>` : ''}
      ${!admin && !v2 && b.status === 'completed' && b.paymentPlan === 'deposit' && Number(b.remainingAmount) > 0 && b.balanceStatus !== 'paid'
        ? `<div class="err" style="background:#fff4e0;color:#9a5b00">دفع العميل العربون فقط. المتبقي (${DS.money(b.remainingAmount)} ${esc(b.currency || '')}) يسدّده أونلاين عبر المنصة قبل الخدمة — <b>لا تحصّله نقداً</b>، وسيُتاح تسجيل التنفيذ بعد السداد.</div>` : ''}
      <div class="fld"><label>حالة التنفيذ</label><select id="bo" ${b.earning && !admin ? 'disabled' : ''}>${ownOpts(b)}</select>
        <small>${b.earning ? (b.earning.void ? 'تم إلغاء الأرباح (استرداد/تعديل).' : (admin ? `الأرباح اتسجّلت: صافي ${DS.money(b.earning.net)} جنيه بعد عمولة ${b.earning.rate}% (${DS.money(b.earning.commission)})` : `اتسجّل: المنصة هتحوّل لك ${DS.money(b.earning.net)} جنيه`) + ' — مينفعش تتغيّر.') : 'اختيار "' + DONE_L[b.type] + '" بيسجّل مستحقاتك عند المنصة ومينفعش يتراجع. بيتفتح بعد ميعاد الخدمة وبعد الدفع.'}</small></div>
      <div class="fld"><label>ملاحظة (تظهر لك${admin ? ' وللأونر' : ' بس'})</label><textarea id="bn">${esc(b.ownerNote || '')}</textarea></div>`;
    const actions = [{ t: 'حفظ', fn: async () => {
      const body2 = { ownerNote: $('#bn', body).value }; if (!$('#bo', body).disabled) body2.ownerStatus = $('#bo', body).value;
      if (admin) { body2.status = $('#bs', body).value; body2.adminNote = $('#ba', body).value; }
      await DS.api(pre + '/' + encodeURIComponent(b.id), { method: 'PUT', body: body2 }); DS.toast('تم الحفظ'); await load(); view();
    } }];
    if (!admin && !['cancelled', 'refunded', 'failed'].includes(b.status)) actions.push({ t: 'إلغاء الحجز', cls: 'red', fn: async () => {
      const why = prompt('سبب الإلغاء (سيصل إلى الإدارة):'); if (why === null) return false;
      await DS.api(pre + '/' + encodeURIComponent(b.id) + '/cancel', { method: 'POST', body: { reason: why } }); DS.toast('تم الإلغاء'); await load(); view();
    } });
    if (admin && ['pending_payment', 'failed', 'cancelled'].includes(b.status)) actions.push({ t: 'مسح', cls: 'red', fn: async () => {
      if (!confirm('مسح الحجز نهائيًا؟')) return false; await DS.api(pre + '/' + encodeURIComponent(b.id), { method: 'DELETE' }); await load(); view();
    } });
    DS.modal({ title: 'حجز ' + b.id, body, actions });
  };
  await load(); view();
};



// ---------- reviews (same look as the public site: avatar, Verified badge, stars, photos, rating bars) + replies ----------
DS.lightbox = (imgs, i = 0) => { const b = document.createElement('div'); b.innerHTML = imgs.map(u => `<img src="${esc(DS.safeSrc(u))}" style="width:100%;border-radius:12px;margin-bottom:10px">`).join(''); DS.modal({ title: `الصور (${imgs.length})`, body: b, wide: true, onOpen: mb => { const t = mb.children[i]; if (t) t.scrollIntoView(); } }); };
DS.reviewsView = (o = {}) => async (m) => {
  let list = (await DS.api('/reviews')).reviews, f = { item: '', star: 0, open: false };
  const stars = n => `<span class="stars">${'★'.repeat(Math.round(n))}<i>${'★'.repeat(5 - Math.round(n))}</i></span>`;
  const rp = r => o.admin ? `/reviews/${encodeURIComponent(r.type)}/${encodeURIComponent(r.itemId)}/${encodeURIComponent(r.id)}` : `/reviews/${encodeURIComponent(r.itemId)}/${encodeURIComponent(r.id)}`;
  const items = [...new Map(list.map(r => [r.type + '/' + r.itemId, r.itemName || r.itemId])).entries()];
  const draw = () => {
    const rows = list.filter(r => (!f.item || r.type + '/' + r.itemId === f.item) && (!f.star || Math.round(r.rating) === f.star) && (!f.open || !r.reply));
    const base = list.filter(r => !f.item || r.type + '/' + r.itemId === f.item), avg = base.length ? base.reduce((a, r) => a + Number(r.rating || 0), 0) / base.length : 0;
    const cnt = [5, 4, 3, 2, 1].map(s => base.filter(r => Math.round(r.rating) === s).length), mx = Math.max(1, ...cnt);
    m.innerHTML = `<h2 class="pt">التقييمات والتعليقات <span class="muted">${rows.length}</span></h2>
      <div class="card rv-sum"><div class="rv-avg"><b>${avg ? avg.toFixed(1) : '–'}</b>${stars(avg)}<span class="muted">${base.length} تقييم موثّق</span></div><div class="rv-bars">${[5, 4, 3, 2, 1].map((s, i) => `<div class="rating-bar-row"><span>${s} ★</span><div class="tr"><i style="width:${cnt[i] / mx * 100}%"></i></div><span>${cnt[i]}</span></div>`).join('')}</div></div>
      <div class="row" style="margin-bottom:12px"><select id="ri" style="max-width:260px"><option value="">كل العناصر</option>${items.map(([k, n]) => `<option value="${esc(k)}" ${f.item === k ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>
        <div class="chips" style="margin:0">${[0, 5, 4, 3, 2, 1].map(s => `<span class="chip ${f.star === s ? 'on' : ''}" data-st="${s}">${s ? s + ' ★' : 'الكل'}</span>`).join('')}<span class="chip ${f.open ? 'on' : ''}" data-open="1">بدون رد</span></div></div>` +
      (rows.length ? `<div class="rvgrid">${rows.map((r, i) => { const ph = r.images && r.images.length ? r.images : (r.image ? [r.image] : []), ini = (r.name || 'G').trim().charAt(0).toUpperCase();
        return `<div class="rv-card"><div class="rv-head"><div class="rv-av">${r.photoURL && DS.safeSrc(r.photoURL) ? `<img src="${esc(DS.safeSrc(r.photoURL))}" alt="">` : esc(ini)}</div><div class="fl"><b><bdi>${esc(r.name || 'Guest')}</bdi></b><div class="muted">${r.isDefault ? '<span class="badge b-amber">افتراضي</span>' : r.guide ? `<span class="badge b-blue">دليل</span> ${r.status === 'pending' ? '<span class="badge b-amber">بانتظار الموافقة</span>' : r.status === 'hidden' ? '<span class="badge b-red">مخفي</span>' : ''}` : (r.status && r.status !== 'published' ? '<span class="badge b-red">مخفي</span>' : '<span class="badge b-green">✔ Verified</span>')} · ${r.createdAt ? new Date(r.createdAt).toLocaleDateString('en-GB') : ''}</div></div><span class="badge b-gray">${esc(r.itemName || '')}</span></div>
          <div class="rv-stars">${stars(r.rating)}</div><p class="rv-c">${esc(r.comment || '')}</p>
          ${ph.length ? `<div class="rv-ph n${Math.min(ph.length, 3)}">${ph.slice(0, 3).map((u, k) => `<div data-ph="${i}:${k}"><img src="${esc(DS.safeSrc(u))}" alt="">${k === 2 && ph.length > 3 ? `<span>+${ph.length - 3}</span>` : ''}</div>`).join('')}</div>` : ''}
          ${r.reply && r.reply.text ? `<div class="rv-reply"><div class="rv-rh">${DS.ic('mail')} رد ${esc(r.reply.byName || '')} <span class="muted">· ${DS.dt(r.reply.at)}</span></div><p>${esc(r.reply.text)}</p></div>` : ''}
          <div class="row" style="margin-top:12px">${r.isDefault ? '' : r.guide ? `${r.status === 'published' ? '' : `<button class="btn sm" data-gs="${i}:published">موافقة ونشر</button>`}${r.status === 'hidden' ? '' : `<button class="btn ghost sm" data-gs="${i}:hidden">إخفاء</button>`}` : `<button class="btn sm" data-re="${i}">${r.reply ? 'تعديل الرد' : 'رد على التعليق'}</button>`}${r.reply ? `<button class="btn ghost sm" data-rd="${i}">حذف الرد</button>` : ''}${o.admin ? `<button class="btn ghost sm" data-dr="${i}">حذف التعليق</button>` : ''}</div></div>`; }).join('')}</div>` : '<div class="empty">لا توجد تعليقات</div>');
    $('#ri', m).onchange = e => { f.item = e.target.value; draw(); };
    m.onclick = async e => {
      const st = e.target.closest('[data-st]'); if (st) { f.star = +st.dataset.st; return draw(); }
      if (e.target.closest('[data-open]')) { f.open = !f.open; return draw(); }
      const ph = e.target.closest('[data-ph]'); if (ph) { const [i, k] = ph.dataset.ph.split(':'), r = rows[+i]; return DS.lightbox(r.images && r.images.length ? r.images : [r.image], +k); }
      const gs = e.target.closest('[data-gs]');
      if (gs) { const [gi, gst] = gs.dataset.gs.split(':'), r = rows[+gi]; try { await DS.api(rp(r) + '/status', { method: 'PUT', body: { status: gst } }); r.status = gst; draw(); } catch (er) { DS.toast(er.message, true); } return; }
      const re = e.target.closest('[data-re]'), rd = e.target.closest('[data-rd]'), dr = e.target.closest('[data-dr]');
      try {
        if (re) { const r = rows[+re.dataset.re], b = document.createElement('div'); b.innerHTML = `<div class="rv-card" style="margin-bottom:12px"><b>${esc(r.name)}</b> ${stars(r.rating)}<p class="rv-c">${esc(r.comment || '')}</p></div><div class="fld"><label>ردك (يظهر تحت التعليق في الموقع)</label><textarea id="rt" maxlength="1000" rows="4">${esc(r.reply ? r.reply.text : '')}</textarea></div>`;
          DS.modal({ title: 'الرد على التعليق', body: b, actions: [{ t: 'نشر الرد', fn: async () => { const rep = (await DS.api(rp(r) + '/reply', { method: 'PUT', body: { text: $('#rt', b).value } })).reply; r.reply = rep; DS.toast('اتنشر'); draw(); } }] }); }
        if (rd && confirm('حذف الرد؟')) { const r = rows[+rd.dataset.rd]; await DS.api(rp(r) + '/reply', { method: 'DELETE' }); delete r.reply; draw(); }
        if (dr && confirm('حذف التعليق نهائيًا؟')) { const r = rows[+dr.dataset.dr]; await DS.api(rp(r), { method: 'DELETE' }); list = list.filter(x => x !== r); draw(); }
      } catch (er) { DS.toast(er.message, true); }
    };
  };
  draw();
};
// ---------- owner finance view ----------
const FIN_DONE = { hotel: 'وصول النزيل', excursion: 'تنفيذ الرحلة', package: 'تنفيذ الباكدج', transfer: 'تنفيذ التوصيل', nightlife: 'حضور الحفلة', photographer: 'تنفيذ جلسة التصوير', restaurant: 'زيارة المطعم' };
const FIN_PLACE = { hotel: 'في الفندق', excursion: 'يوم الرحلة', package: 'يوم الباكدج', transfer: 'عند التوصيل', nightlife: 'عند دخول المكان', photographer: 'يوم الجلسة', restaurant: 'في المطعم' };
DS.financeView = (kind) => async (m) => {
  const d = await DS.api('/finance'), S = d.summary, open = d.payouts.find(p => p.status === 'requested'), sel = !!d.seller;
  const PS = { requested: ['قيد المراجعة', 'amber'], paid: ['اتحوّل', 'green'], rejected: ['مرفوض', 'red'], cancelled: ['ملغي', 'gray'] };
  const a = d.account || {}, ip = a.instapay || {}, bk = a.bank || {};
  const byMonth = {}; d.earnings.forEach(e => { const k = String(e.serviceDate || e.at).slice(0, 7); const x = byMonth[k] = byMonth[k] || { n: 0, s: 0, o: 0, net: 0 }; x.n++; x.s += e.share; x.o += e.onSite; x.net += e.net; });
  m.innerHTML = `<h2 class="pt">المحاسبة</h2><div class="stats">${DS.stat(DS.money(S.available), 'متاح للصرف (جنيه)')}${DS.stat(DS.money(S.earned), sel ? 'إجمالي عمولاتك (مسجّلة)' : 'إجمالي ما تحوّله المنصة لك (مسجّل)')}${DS.stat(DS.money(S.paid), 'اتحوّل لك')}${DS.stat(DS.money(S.pending), 'طلب صرف قيد المراجعة')}</div>
    <div class="card fnotes"><b>ملاحظات المحاسبة</b><ul>${sel
      ? `<li>عمولتك <b>${d.rate}%</b> من سعر كل حجز (قبل الضرائب) يتم عبر رابطك أو حسابك.</li><li>تُسجَّل بعد تأكيد مقدّم الخدمة للتنفيذ، وتُلغى عند إلغاء الحجز أو استرداده.</li><li>أقل مبلغ للصرف: <b>${DS.money(d.minPayout)}</b> جنيه.</li>`
      : `<li>تظهر الأرباح بعد تسجيل الحجز كـ «تم» (${FIN_DONE[kind] || 'تنفيذ الخدمة'}) بعد موعد الخدمة.</li><li>حجز بعربون: يدفع العميل باقي المبلغ <b>لك مباشرة ${FIN_PLACE[kind] || 'في مكان الخدمة'}</b>، وتحوّل المنصة لك الفرق حتى اكتمال حصتك.</li><li>حجز مدفوع بالكامل: تحوّل المنصة حصتك كاملة بعد تسجيل التنفيذ.</li><li>أقل مبلغ للصرف: <b>${DS.money(d.minPayout)}</b> جنيه.</li>`}</ul></div>
    <div class="card"><b>حساب استلام الأرباح</b><div class="muted" style="margin:6px 0 12px">${d.account ? 'الحالي: ' + DS.METHOD[a.method] + ' — ' + esc(DS.acctText(a)) : 'لم تتم إضافة حساب بعد'}</div>
      ${d.accountLockMs ? `<div class="err" style="background:var(--abg);color:var(--amber)">اتغيّر الحساب حديثًا — طلب الصرف يتفتح بعد ${Math.ceil(d.accountLockMs / 3600000)} ساعة (حماية لحسابك).</div>` : ''}
      <div class="fld"><label>طريقة الاستلام</label><select id="pm"><option value="instapay" ${a.method !== 'bank' ? 'selected' : ''}>إنستا باي</option><option value="bank" ${a.method === 'bank' ? 'selected' : ''}>تحويل بنكي</option></select></div>
      <div id="pi" class="grid2"><div class="fld"><label>عنوان إنستا باي (handle) أو رقم المحفظة</label><input id="i1" dir="ltr" value="${esc(ip.handle || '')}"></div><div class="fld"><label>الاسم</label><input id="i2" value="${esc(ip.name || '')}"></div><div class="fld"><label>رقم الموبايل</label><input id="i3" dir="ltr" value="${esc(ip.phone || '')}"></div></div>
      <div id="pb" class="grid2 hide"><div class="fld"><label>اسم البنك</label><input id="b1" value="${esc(bk.bankName || '')}"></div><div class="fld"><label>اسم صاحب الحساب</label><input id="b2" value="${esc(bk.accountName || '')}"></div><div class="fld"><label>رقم الحساب</label><input id="b3" dir="ltr" value="${esc(bk.accountNumber || '')}"></div><div class="fld"><label>IBAN</label><input id="b4" dir="ltr" value="${esc(bk.iban || '')}"></div><div class="fld"><label>الفرع</label><input id="b5" value="${esc(bk.branch || '')}"></div></div>
      <button class="btn" id="sa">حفظ حساب الاستلام</button></div>
    <div class="card"><b>طلب صرف</b>${open ? `<div class="row" style="margin-top:10px">${DS.money(open.amount)} جنيه — ${DS.badge(PS, 'requested')} <button class="btn ghost sm" id="cx">إلغاء الطلب</button></div>` :
      `<div class="row" style="margin-top:10px"><input id="am" type="number" min="0" placeholder="المبلغ" style="max-width:180px"><button class="btn" id="rq" ${S.available >= d.minPayout ? '' : 'disabled'}>اطلب الصرف</button><span class="muted">المتاح ${DS.money(S.available)}</span></div>`}</div>
    <h2 class="pt" style="margin-top:18px">${sel ? 'العمولات المسجّلة' : 'الأرباح المسجّلة'} <button class="btn ghost sm" id="ce">تصدير CSV</button></h2>` +
    DS.table(sel ? [{ h: 'الحجز', f: e => esc(e.id) }, { h: 'العنصر', f: e => `${esc(e.item)}<div class="muted">${esc(e.customer)}</div>` }, { h: 'تاريخ الخدمة', f: e => esc(e.serviceDate) }, { h: 'قيمة الحجز', f: e => DS.money(e.gross) }, { h: 'عمولتك', f: e => `<b>${DS.money(e.net)}</b> <span class="muted">(${e.rate}%)</span>` }] : [{ h: 'الحجز', f: e => esc(e.id) }, { h: 'العنصر', f: e => `${esc(e.item)}<div class="muted">${esc(e.customer)}</div>` }, { h: 'تاريخ الخدمة', f: e => esc(e.serviceDate) }, { h: 'حصتك الإجمالية', f: e => DS.money(e.share) }, { h: 'تحصّلها في المكان', f: e => e.onSite ? DS.money(e.onSite) : '<span class="muted">—</span>' }, { h: 'تحوّلها المنصة لك', f: e => `<b>${DS.money(e.net)}</b>` }], d.earnings, { empty: 'لا توجد أرباح بعد. ستظهر بعد تسجيل تنفيذ الخدمات' }) +
    `<h2 class="pt" style="margin-top:18px">ملخص شهري</h2>` + DS.table(sel ? [{ h: 'الشهر', f: r => r[0] }, { h: 'حجوزات', f: r => r[1].n }, { h: 'عمولتك', f: r => DS.money(r[1].net) }] : [{ h: 'الشهر', f: r => r[0] }, { h: 'خدمات', f: r => r[1].n }, { h: 'حصتك الإجمالية', f: r => DS.money(r[1].s) }, { h: 'تحصّلها في المكان', f: r => DS.money(r[1].o) }, { h: 'تحوّلها المنصة', f: r => DS.money(r[1].net) }], Object.entries(byMonth).sort().reverse(), { empty: '—' }) +
    `<h2 class="pt" style="margin-top:18px">عمليات الصرف</h2>` + DS.table([{ h: 'الرقم', f: p => esc(p.id) }, { h: 'المبلغ', f: p => DS.money(p.amount) }, { h: 'الطريقة', f: p => DS.METHOD[p.method] || '' }, { h: 'التاريخ', f: p => DS.dt(p.paidAt || p.requestedAt) }, { h: 'الحالة', f: p => DS.badge(PS, p.status) }, { h: 'مرجع / ملاحظة', f: p => esc(p.reference || p.note || '') }], d.payouts, { empty: 'لا توجد عمليات صرف' }) +
    (d.adjustments.length ? `<h2 class="pt" style="margin-top:18px">تسويات من الإدارة</h2>` + DS.table([{ h: 'التاريخ', f: x => DS.dt(x.createdAt) }, { h: 'المبلغ', f: x => (x.amount > 0 ? '+' : '') + DS.money(x.amount) }, { h: 'السبب', f: x => esc(x.reason) }], d.adjustments) : '');
  const sync = () => { const b = $('#pm').value === 'bank'; $('#pi').classList.toggle('hide', b); $('#pb').classList.toggle('hide', !b); }; sync(); $('#pm').onchange = sync;
  const act = (id, fn) => { const el = $(id); if (el) el.onclick = async () => { try { await fn(); } catch (e) { DS.toast(e.message, true); } }; };
  act('#sa', async () => { const bank = $('#pm').value === 'bank'; await DS.api('/payout-account', { method: 'PUT', body: bank ? { method: 'bank', bank: { bankName: $('#b1').value, accountName: $('#b2').value, accountNumber: $('#b3').value, iban: $('#b4').value, branch: $('#b5').value } } : { method: 'instapay', instapay: { handle: $('#i1').value, name: $('#i2').value, phone: $('#i3').value } } }); DS.toast('تم الحفظ'); DS.reload(); });
  act('#rq', async () => { if (!confirm('تأكيد طلب الصرف على الحساب المسجّل؟')) return; await DS.api('/payouts', { method: 'POST', body: { amount: Number($('#am').value) } }); DS.toast('تم الإرسال إلى الإدارة'); DS.reload(); });
  act('#cx', async () => { await DS.api('/payouts/' + encodeURIComponent(open.id), { method: 'DELETE' }); DS.reload(); });
  act('#ce', async () => sel ? DS.csv('commissions.csv', ['الحجز', 'العنصر', 'العميل', 'تاريخ الخدمة', 'قيمة الحجز', 'عمولتك'], d.earnings.map(e => [e.id, e.item, e.customer, e.serviceDate, e.gross, e.net])) : DS.csv('earnings.csv', ['الحجز', 'العنصر', 'العميل', 'تاريخ الخدمة', 'حصتك الإجمالية', 'تحصّلها في المكان', 'تحوّلها المنصة'], d.earnings.map(e => [e.id, e.item, e.customer, e.serviceDate, e.share, e.onSite, e.net])));
};
// ---------- owner panel factory (trips / hotels / transfers) ----------
DS.itemCards = (list, o) => !list.length ? `<div class="card muted">${o.empty}</div>` : `<div class="icards">${list.map(i => `<article class="icard">
  <div class="icimg">${DS.thumb(i.image || (i.images || [])[0])}${o.badge ? `<span class="icbadge">${o.badge(i)}</span>` : ''}</div>
  <div class="icbody"><h3>${o.title(i)}</h3>${o.sub ? `<p class="icsub">${o.sub(i)}</p>` : ''}
    <div class="icmeta">${o.price ? `<span><i>السعر</i><b>${o.price(i)}</b></span>` : ''}<span><i>التقييم</i><b>${i.rating ? '★ ' + Number(i.rating).toFixed(1) : '—'}</b></span></div></div>
  <div class="icact"><button class="btn" data-e="${esc(i.id)}">تعديل</button><button class="btn ghost" data-d="${esc(i.id)}">حذف</button></div></article>`).join('')}</div>`;
DS.ownerPanel = (c) => {
  const items = async () => (await DS.api('/items')).items;
  DS.start({ key: c.key, hub: true, title: c.title, roleLabel: c.roleLabel, api: c.api, views: (me) => [
    { label: 'الرئيسية', icon: 'home', render: async m => {
      const [it, bk, fn] = await Promise.all([items(), DS.api('/bookings'), DS.api('/finance')]); const b = bk.bookings, S = fn.summary;
      const days = DS.daysBack(14), cnt = Object.fromEntries(days.map(d => [d, 0])); b.forEach(x => { const d = String(x.createdAt).slice(0, 10); if (d in cnt) cnt[d]++; });
      const mon = {}; fn.earnings.forEach(e => { const k = String(e.serviceDate || e.at).slice(0, 7); mon[k] = (mon[k] || 0) + e.share; }); const mk = Object.keys(mon).sort().slice(-6);
      const st = {}; b.forEach(x => st[x.status] = (st[x.status] || 0) + 1);
      const wait = b.filter(x => !x.earning && x.status === 'completed').length;
      m.innerHTML = DS.hero('أهلاً ' + esc(me.name || ''), new Date().toLocaleDateString(window.DS_ALANG === 'ar' ? 'ar-EG' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }), `<button class="btn" data-go="${c.itemsLabel}">${DS.ic('plus')} ${c.addLabel}</button><button class="btn ghost" data-go="المحاسبة">${DS.ic('wallet')} المحاسبة</button>`) +
        `<div class="stats">${DS.stat(it.length + (me.maxItems ? ' / ' + me.maxItems : ''), c.itemsLabel, { icon: 'box', tone: 'gold' })}${DS.stat(b.length, 'كل الحجوزات', { icon: 'cal' })}${DS.stat(wait, 'مدفوعة وبانتظار تسجيل التنفيذ', { icon: 'alert', tone: wait ? 'red' : 'green' })}${DS.stat(DS.money(S.available), 'أرباح متاحة للصرف (جنيه)', { icon: 'wallet', tone: 'green' })}${DS.stat(DS.money(S.earned), 'إجمالي أرباحك المسجّلة', { icon: 'trend', tone: 'purple' })}</div>
        <div class="grest"><div class="card"><span class="ct">الحجوزات — آخر 14 يوم</span>${DS.area(days.map(d => d.slice(5).replace('-', '/')), days.map(d => cnt[d]), 'var(--blue)', 'o1')}</div>
          <div class="card"><span class="ct">حالة الحجوزات</span>${DS.donut(Object.entries(st).map(([k, v]) => ({ l: DS.PAY[k] ? DS.PAY[k][0] : k, v, c: DS.STC[k] || '#999' })))}</div></div>
        <div class="grest"><div class="card"><span class="ct">حصتك بالشهر (جنيه)</span>${mk.length ? DS.bars(mk, mk.map(k => Math.round(mon[k])), 'var(--green)') : '<div class="empty">تظهر الأرباح بعد تسجيل تنفيذ الخدمات</div>'}</div>
          <div class="card"><span class="ct">تنبيهات</span>${wait ? `<p>لديك <b>${wait}</b> حجز مدفوع بانتظار تسجيل التنفيذ. سجّله بعد موعد الخدمة لتظهر أرباحك.</p><button class="btn sm" style="margin-top:10px" data-go="الحجوزات">فتح الحجوزات</button>` : '<p class="muted">لا توجد عناصر معلّقة.</p>'}</div></div>
        <h2 class="pt">آخر الحجوزات</h2>` + DS.table([{ h: 'الحجز', f: x => `<b>${esc(x.id)}</b><div class="muted">${DS.dt(x.createdAt)}</div>` }, { h: 'العميل', f: x => esc(x.name || '') }, { h: 'على', f: x => esc(bItem(x)) }, { h: 'الإجمالي', f: x => DS.money(x.total) }, { h: 'الدفع', f: x => DS.payBadge(x) }], b.slice(0, 6), { empty: 'لا توجد حجوزات بعد' });
      m.onclick = e => { const g = e.target.closest('[data-go]'); if (g) DS.go(g.dataset.go); };
    } },
    { label: c.itemsLabel, icon: 'box', render: async m => {
      const list = await items(), full = me.maxItems && list.length >= me.maxItems;
      m.innerHTML = `<h2 class="pt">${c.itemsLabel} <span class="row"><span class="muted">${me.maxItems ? `الحد الأقصى ${me.maxItems}` : ''}</span><button class="btn" id="add" ${full ? 'disabled' : ''}>+ ${c.addLabel}</button></span></h2>` +
        DS.itemCards(list, { title: i => esc(tr(c.title_of(i))), sub: i => i.status && i.status !== 'published' ? `<span class="badge b-amber">${({ draft: 'مسودة', pending_review: 'بانتظار مراجعة الإدارة' })[i.status] || esc(i.status)}</span>` : '', price: c.type === 'nightlife' || c.type === 'photographer' ? null : (i => DS.money(i.price) + ' EGP'), empty: `لم تتم إضافة ${c.itemsLabel} بعد` }) + (full ? `<div class="card muted limitnote">بلغت الحد الأقصى (${me.maxItems}). لإضافة مكان آخر تواصل مع الإدارة لزيادة العدد المسموح لحسابك.</div>` : '');
      const TYPE = c.type || { trips: 'excursion', packages: 'package', hotels: 'hotel', transfers: 'transfer' }[c.key];
      const edit = (it) => {   // full-page editor (editor.js) — replaces the old pop-up form
        DS.itemEditor(m, { type: TYPE, item: it || {}, onBack: () => DS.reload(),
          save: async body => { await DS.api(it ? '/items/' + encodeURIComponent(it.id) : '/items', { method: it ? 'PUT' : 'POST', body }); if (!it) me.itemCount++; } });
      };
      $('#add').onclick = () => edit(null);
      m.onclick = async e => {
        const ed = e.target.closest('[data-e]'), de = e.target.closest('[data-d]');
        if (ed) edit(list.find(i => i.id === ed.dataset.e));
        if (de && confirm('تأكيد الحذف؟ الحجوزات القديمة هتفضل محفوظة.')) { await DS.api('/items/' + encodeURIComponent(de.dataset.d), { method: 'DELETE' }); DS.toast('تم الحذف'); DS.reload(); }
      };
    } },
    { label: 'الحجوزات', icon: 'cal', render: DS.bookingsView({}) },
    { label: 'المحاسبة', icon: 'wallet', render: DS.financeView(c.key) },
    ...(me.hasReviews ? [{ label: 'التقييمات', icon: 'star', render: DS.reviewsView({}) }] : []),
    DS.activationView(),
  ] });
};
// ===================== Seller dashboard =====================
// A seller earns a slice of the platform's commission on every booking that comes from his referral link (?ref=CODE) or is made from his own account.
DS.sellerPanel = () => {
  const SS = { done: ['مسجّلة', 'green'], wait: ['بانتظار تنفيذ الخدمة', 'amber'], pend: ['بانتظار دفع العميل', 'gray'], void: ['ملغية', 'red'] };
  const state = x => x.void || x.status === 'cancelled' || x.status === 'refunded' ? 'void' : x.earnedAt ? 'done' : x.status === 'completed' ? 'wait' : 'pend';
  const linkOf = (base, code) => (base || '').replace(/\/$/, '') + '/?ref=' + code;
  const copy = async (t) => { try { await navigator.clipboard.writeText(t); DS.toast('تم النسخ'); } catch { prompt('انسخ الرابط:', t); } };
  DS.start({ key: 'seller', title: 'لوحة السيلر', roleLabel: 'سيلر', api: '/api/owner/seller', views: (me) => [
    { label: 'الرئيسية', icon: 'home', render: async m => {
      const [bk, fn] = await Promise.all([DS.api('/bookings'), DS.api('/finance')]); const b = bk.bookings, S = fn.summary;
      const days = DS.daysBack(14), cnt = Object.fromEntries(days.map(d => [d, 0])); b.forEach(x => { const d = String(x.createdAt).slice(0, 10); if (d in cnt) cnt[d]++; });
      const mon = {}; fn.earnings.forEach(e => { const k = String(e.serviceDate || e.at).slice(0, 7); mon[k] = (mon[k] || 0) + e.net; }); const mk = Object.keys(mon).sort().slice(-6);
      const wait = b.filter(x => state(x) === 'wait'), waitAmt = wait.reduce((a, x) => a + Number(x.amount), 0);
      m.innerHTML = DS.hero('أهلاً ' + esc(me.name || ''), `عمولتك ${me.rate}% على كل حجز يتم عبر رابطك أو حسابك`, `<button class="btn" data-go="لينكي">${DS.ic('plus')} رابطي ورمزي</button><button class="btn ghost" data-go="المحاسبة">${DS.ic('wallet')} المحاسبة</button>`) +
        `<div class="stats">${DS.stat(DS.money(S.available), 'عمولات متاحة للصرف (جنيه)', { icon: 'wallet', tone: 'green' })}${DS.stat(DS.money(waitAmt), 'قيد الانتظار (جنيه)', { icon: 'alert', tone: waitAmt ? 'gold' : 'green', sub: wait.length + ' حجز بانتظار تنفيذ الخدمة' })}${DS.stat(b.length, 'كل الحجوزات', { icon: 'cal' })}${DS.stat(DS.money(S.paid), 'اتحوّل لك', { icon: 'check' })}</div>
        <div class="grest"><div class="card"><span class="ct">حجوزاتك — آخر 14 يوم</span>${DS.area(days.map(d => d.slice(5).replace('-', '/')), days.map(d => cnt[d]), 'var(--blue)', 'o1')}</div>
          <div class="card"><span class="ct">عمولتك بالشهر (جنيه)</span>${mk.length ? DS.bars(mk, mk.map(k => Math.round(mon[k])), 'var(--green)') : '<div class="empty">تظهر العمولة بعد تنفيذ الخدمة</div>'}</div></div>
        <h2 class="pt">آخر الحجوزات</h2>` + DS.table([{ h: 'الحجز', f: x => `<b>${esc(x.id)}</b><div class="muted">${DS.dt(x.createdAt)}</div>` }, { h: 'على', f: x => esc(x.item || x.type) }, { h: 'عمولتك', f: x => DS.money(x.amount) }, { h: 'الحالة', f: x => DS.badge(SS, state(x)) }], b.slice(0, 6), { empty: 'لا توجد حجوزات بعد. شارك رابطك لبدء الحجوزات' });
      m.onclick = e => { const g = e.target.closest('[data-go]'); if (g) DS.go(g.dataset.go); };
    } },
    ...(DS.sellerDesk ? [DS.sellerDesk(me)] : []),
    { label: 'لينكي', icon: 'qr', render: async m => {
      const www = (me.sites || {}).www || location.origin, app = (me.sites || {}).app || www, code = me.code || '';
      m.innerHTML = `<h2 class="pt">رابطي ورمزي</h2>
        <div class="card"><span class="ct">رمز الإحالة الخاص بك</span><div class="row" style="margin-top:10px"><b style="font-size:26px;letter-spacing:3px" dir="ltr">${esc(code)}</b><button class="btn ghost sm" data-c="${esc(code)}">نسخ الكود</button></div>
          <p class="muted" style="margin-top:8px">أي عميل يدخل من لينكك ويحجز خلال 30 يوم، الحجز بيتسجّل باسمك تلقائيًا وليك <b>${me.rate}%</b> من سعر الحجز (قبل الضرائب). لا يتغير السعر على العميل.</p></div>
        <div class="grid2"><div class="card"><span class="ct">لينك الموقع (كمبيوتر)</span><div class="fld"><input readonly dir="ltr" value="${esc(linkOf(www, code))}"></div><button class="btn sm" data-c="${esc(linkOf(www, code))}">نسخ</button></div>
          <div class="card"><span class="ct">لينك التطبيق (موبايل)</span><div class="fld"><input readonly dir="ltr" value="${esc(linkOf(app, code))}"></div><button class="btn sm" data-c="${esc(linkOf(app, code))}">نسخ</button></div></div>
        <div class="card"><span class="ct">لينك لصفحة معيّنة (رحلة / فندق ...)</span><p class="muted">الصق أي رابط من الموقع وهنضيف كودك عليه.</p>
          <div class="row" style="margin-top:8px"><input id="pg" dir="ltr" placeholder="https://www.discover-sharm.com/..." style="flex:1"><button class="btn" id="mk">أنشئ الرابط</button></div><div id="mo" class="muted" style="margin-top:8px;word-break:break-all"></div></div>
        <div class="card"><span class="ct">QR Code للينكك</span><div id="qr" style="max-width:220px;margin-top:10px"></div></div>
        <div class="card"><span class="ct">حجز لعميل من حسابك</span><ul class="fnotes-l"><li>افتح <a href="${esc(www)}" target="_blank" rel="noopener">الموقع</a> وسجّل دخول بنفس إيميل وباسورد لوحة السيلر.</li><li>أنشئ الحجز وأدخل بيانات العميل (الاسم والبريد الإلكتروني والموبايل) وسيصله الفاوتشر على بريده.</li><li>الحجز بيتسجّل ليك تلقائيًا. الحجز على إيميلك الشخصي مفيهوش عمولة.</li></ul></div>`;
      try { $('#qr').innerHTML = DS.qrSvg(linkOf(www, code), { ecc: 'M', border: 2 }); } catch {}
      $('#mk').onclick = () => { try { const u = new URL($('#pg').value.trim()); u.searchParams.set('ref', code); $('#mo').innerHTML = `<b dir="ltr">${esc(u.toString())}</b> <button class="btn ghost sm" data-c="${esc(u.toString())}">نسخ</button>`; } catch { DS.toast('الرابط غير صحيح', true); } };
      m.onclick = e => { const c = e.target.closest('[data-c]'); if (c) copy(c.dataset.c); };
    } },
    { label: 'الحجوزات', icon: 'cal', render: async m => {
      const b = (await DS.api('/bookings')).bookings;
      m.innerHTML = `<h2 class="pt">حجوزاتي <button class="btn ghost sm" id="c1">CSV</button></h2>` + DS.table([
        { h: 'الحجز', f: x => `<b>${esc(x.id)}</b><div class="muted">${DS.dt(x.createdAt)}</div>` }, { h: 'العميل', f: x => esc(x.customer || '') },
        { h: 'على', f: x => esc(x.item || x.type) }, { h: 'تاريخ الخدمة', f: x => esc(x.serviceDate || '') }, { h: 'قيمة الحجز', f: x => DS.money(x.subtotal) },
        { h: 'عمولتك', f: x => `<b>${DS.money(x.amount)}</b> <span class="muted">(${x.rate}%)</span>` }, { h: 'المصدر', f: x => x.viaOwnAccount ? 'حسابي' : 'لينك' },
        { h: 'الحالة', f: x => DS.badge(SS, state(x)) },
        { h: '', f: (x, i) => x.viaOwnAccount && x.status === 'completed' ? `<button class="btn ghost sm" data-sv="${i}">الفاوتشر</button>` : '' }], b, { empty: 'لا توجد حجوزات بعد' });
      m.onclick = e => { const v = e.target.closest('[data-sv]'); if (v && DS.sellerVoucher) DS.sellerVoucher(me, b[+v.dataset.sv]); };
      $('#c1').onclick = () => DS.csv('seller-bookings.csv', ['الحجز', 'العميل', 'العنصر', 'تاريخ الخدمة', 'قيمة الحجز', 'عمولتك', 'الحالة'], b.map(x => [x.id, x.customer, x.item, x.serviceDate, x.subtotal, x.amount, SS[state(x)][0]]));
    } },
    { label: 'المحاسبة', icon: 'wallet', render: DS.financeView() },
  ] });
};

})();
