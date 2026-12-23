const S = window.STATUS;
const $ = id => document.getElementById(id);
const num = n => n.toLocaleString('en-US');
const esc = s => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const date = (d, o = { day: 'numeric', month: 'short', year: 'numeric' }) =>
  new Date(d).toLocaleDateString('en-US', { timeZone: 'UTC', ...o });
const total = c => c.economy + c.static + c.raw + c.missing;
const waitingOf = c => c.raw + c.missing;
const pct = (n, t) => (Math.floor(n / t * 1000) / 10).toFixed(1) + '%';
const NAMES = { economy: 'Economy CDN', static: 'Static CDN', raw: 'Raw GitHub' };

const cats = Object.entries(S.categories);
const all = { economy: 0, static: 0, raw: 0, missing: 0 };
for (const [, c] of cats) for (const k in all) all[k] += c[k];
const describe = c => Object.keys(NAMES).map(k => `${NAMES[k]}: ${num(c[k])} (${pct(c[k], total(c))})`).join('\n');
const segments = (c, label) => Object.keys(NAMES).filter(k => c[k])
  .map(k => `<i class="${k}" style="flex:${c[k]} 0 0" title="${NAMES[k]}: ${num(c[k])} (${pct(c[k], total(c))})">${label ? num(c[k]) : ''}</i>`).join('');

$('updated').textContent = `Last game update ${date(S.manifestDate)}`;
$('manifest').textContent = `Manifest ${S.manifestId}`;
$('pct').textContent = pct(total(all) - waitingOf(all), total(all));
$('lede').textContent = `of the ${num(total(all))} images have a Steam URL. The other ${num(waitingOf(all))} don't have one yet.`;
$('total').innerHTML = segments(all, true);
$('total').setAttribute('aria-label', describe(all));

function fitLabels() {
  for (const el of $('total').children) {
    el.textContent = el.dataset.label ??= el.textContent;
    el.classList.remove('bare');
    const text = document.createRange();
    text.selectNodeContents(el);
    if (text.getBoundingClientRect().width > el.clientWidth - 16) { el.textContent = ''; el.classList.add('bare'); }
  }
}

$('categories').innerHTML = `<thead><tr><th>Category<th class="w">Source<th class="num">Images<th class="num">Waiting</tr></thead><tbody>` +
  cats.sort((a, b) => waitingOf(b[1]) - waitingOf(a[1]) || total(b[1]) - total(a[1])).map(([name, c]) =>
    `<tr><td><code>${esc(name)}</code><td class="w"><div class="bar thin" role="img" aria-label="${describe(c)}">${segments(c)}</div>
     <td class="num">${num(total(c))}<td class="num ${waitingOf(c) ? '' : 'zero'}">${num(waitingOf(c))}</tr>`).join('') + '</tbody>';

const PAGE = 60;
const tile = ([name, file]) => file
  ? `<a href="${esc(S.rawBase + file)}" target="_blank" rel="noopener"><img loading="lazy" alt="" src="${esc(S.rawBase + file)}">${esc(name)}</a>`
  : `<div><span class="none">No image</span>${esc(name)}</div>`;
for (const [group, items] of Object.entries(S.waiting).sort((a, b) => b[1].length - a[1].length)) {
  const el = document.createElement('details');
  el.innerHTML = `<summary><span>${esc(group)}</span><span class="num">${num(items.length)}</span></summary>`;
  el.addEventListener('toggle', () => {
    if (el.children.length > 1) return;
    el.insertAdjacentHTML('beforeend', `<div class="tiles">${items.slice(0, PAGE).map(tile).join('')}</div>`);
    if (items.length <= PAGE) return;
    const more = document.createElement('button');
    more.className = 'more';
    more.textContent = `Show all ${num(items.length)}`;
    more.onclick = () => { el.querySelector('.tiles').insertAdjacentHTML('beforeend', items.slice(PAGE).map(tile).join('')); more.remove(); };
    el.append(more);
  });
  $('waiting').append(el);
}

new ResizeObserver(fitLabels).observe($('total'));
