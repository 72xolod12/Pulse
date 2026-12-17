(function(){
'use strict';
const $ = id => document.getElementById(id);
const LS = {
  get(k){ try { return localStorage.getItem(k); } catch(e){ return null; } },
  set(k, v){ try { localStorage.setItem(k, v); return localStorage.getItem(k) === v; } catch(e){ return false; } }
};
const KEY = 'rentgen:state:v1', BKEY = 'rentgen:base:v1';
const MONEY = ['v','c','f','n'], RANGES = ['m','u','r','l','d','p'], ASSUME = ['ub','rb','lb','db','k','freq','g'];
const OUT = {m:v => v + '%', u:v => v + '%', r:v => v + '%', l:v => v + '%', d:v => v + '%', p:v => v + ' мес.'};
const CIRC = 2 * Math.PI * 44;
const reduced = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
let S, R, SCRIPTS = {};

/* ---------- состояние ---------- */
function loadState(){
  const raw = LS.get(KEY);
  if (raw){
    try {
      const o = JSON.parse(raw), n = nicheById(o.niche), d = stateFor(n);
      const s = Object.assign(d, o);
      s.niche = n.id;
      s.A = Object.assign(d.A, o.A || {});
      s.done = (o.done && typeof o.done === 'object') ? o.done : {};
      ['v','c','m','f','n','u','r','l','d','p','closure'].forEach(k => { s[k] = isFinite(+s[k]) ? +s[k] : d[k]; });
      ASSUME.forEach(k => { s.A[k] = isFinite(+s.A[k]) ? +s.A[k] : d.A[k]; });
      s.biz = String(s.biz || '').slice(0, 40);
      return s;
    } catch(e){}
  }
  return stateFor(NICHES[0]);
}
const saveState = () => LS.set(KEY, JSON.stringify(S));
function touch(){
  if (S.touched) return;
  S.touched = true;
  $('pill-ex').hidden = true; $('ex-hint').hidden = true;
}

/* ---------- поля ---------- */
function formatMoneyInput(el){
  const pos = el.selectionStart == null ? el.value.length : el.selectionStart;
  const before = el.value.slice(0, pos).replace(/\D/g, '').length;
  const raw = el.value.replace(/\D/g, '').slice(0, 11);
  const f = raw ? Number(raw).toLocaleString('ru-RU') : '';
  el.value = f;
  let cnt = 0, i = 0;
  for (; i < f.length && cnt < before; i++) if (/\d/.test(f[i])) cnt++;
  try { el.setSelectionRange(i, i); } catch(e){}
}
function syncControls(){
  const N = nicheById(S.niche);
  $('in-biz').value = S.biz;
  MONEY.forEach(k => { $('in-' + k).value = fmtInt(S[k]); });
  RANGES.forEach(k => { $('in-' + k).value = S[k]; $('out-' + k).textContent = OUT[k](S[k]); });
  $('in-cl').value = S.closure; $('out-cl').textContent = S.closure + '%';
  ASSUME.forEach(k => { $('a-' + k).value = String(S.A[k]).replace('.', ','); });
  $('sh-amt').checked = !!S.showAmt;
  $('l-lab').textContent = N.lostQ;
  $('h-l').textContent = N.lostH;
  $('h-u').textContent = 'Доля покупок, где клиенту предложили что-то к основному. Например, ' + N.upsell + '.';
  $('pill-ex').hidden = S.touched; $('ex-hint').hidden = S.touched;
  document.querySelectorAll('.chip').forEach(b => b.setAttribute('aria-checked', String(b.dataset.id === S.niche)));
}
function buildChips(){
  const box = $('chips');
  NICHES.forEach(n => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'chip'; b.dataset.id = n.id;
    b.setAttribute('role', 'radio'); b.textContent = n.name;
    b.addEventListener('click', () => {
      const biz = S.biz, amt = S.showAmt;
      S = stateFor(n, biz); S.showAmt = amt;
      syncControls(); render();
    });
    box.appendChild(b);
  });
}
function bindInputs(){
  MONEY.forEach(k => {
    const el = $('in-' + k);
    el.addEventListener('input', () => { formatMoneyInput(el); S[k] = parseInt(el.value.replace(/\D/g, ''), 10) || 0; touch(); render(); });
  });
  RANGES.forEach(k => {
    const el = $('in-' + k);
    el.addEventListener('input', () => { S[k] = +el.value; $('out-' + k).textContent = OUT[k](S[k]); touch(); render(); });
  });
  ASSUME.forEach(k => {
    const el = $('a-' + k);
    el.addEventListener('input', () => {
      const v = parseFloat(el.value.replace(',', '.'));
      if (!isFinite(v) || v < 0) return;
      S.A[k] = v; touch(); render();
    });
  });
  $('in-biz').addEventListener('input', e => { S.biz = e.target.value.slice(0, 40); render(); });
  $('in-cl').addEventListener('input', e => { S.closure = +e.target.value; $('out-cl').textContent = S.closure + '%'; render(); });
  $('sh-amt').addEventListener('change', e => { S.showAmt = e.target.checked; renderShare(); saveState(); });
}

/* ---------- показание ---------- */
let cur = 0, raf = 0;
function setBig(to){
  const el = $('rd-big'), from = cur;
  cancelAnimationFrame(raf);
  if (reduced() || Math.abs(to - from) < 1){ cur = to; el.textContent = fmtMoney(to); return; }
  const t0 = performance.now(), dur = 420;
  const step = t => {
    const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
    cur = from + (to - from) * e;
    el.textContent = fmtMoney(cur);
    if (k < 1) raf = requestAnimationFrame(step); else { cur = to; el.textContent = fmtMoney(to); }
  };
  raf = requestAnimationFrame(step);
}
function ringSvg(score){
  return `<svg viewBox="0 0 100 100" aria-hidden="true"><circle class="tr" cx="50" cy="50" r="44"/><circle class="fg" cx="50" cy="50" r="44" stroke-dasharray="${(score / 100 * CIRC).toFixed(1)} ${CIRC.toFixed(1)}"/></svg>`;
}
function renderReadout(){
  const v = verdict(R.score), gain = R.total * S.closure / 100;
  setBig(R.total);
  $('rd-sub').innerHTML = R.profit > 0
    ? `Это <b>${fmtMoney(R.annual)} в год</b> и ${R.pctProfit}% от вашей прибыли сейчас (${fmtMoney(R.profit)} в месяц).`
    : `Прибыль сейчас ${fmtMoney(R.profit)} в месяц. Утечки за год: <b>${fmtMoney(R.annual)}</b>.`;
  $('ring').className = 'ring ' + v.cls;
  $('ring-fg').setAttribute('stroke-dasharray', `${(R.score / 100 * CIRC).toFixed(1)} ${CIRC.toFixed(1)}`);
  $('ring-n').textContent = R.score;
  const pv = $('pill-v'); pv.className = 'pill ' + v.cls; pv.textContent = v.t;
  $('rd-gain').innerHTML = R.total > 0
    ? `Вы забираете ${R.score}% возможной прибыли. Если закрыть ${S.closure}% утечек за квартал: <b>+${fmtMoney(gain)}</b> в месяц, прибыль станет ${fmtMoney(R.profit + gain)}.`
    : `Утечек выше ориентиров нет. Проверьте допущения слева или поменяйте цифры.`;
  $('dock-v').textContent = fmtMoney(R.total);
}

/* ---------- водопад ---------- */
function renderFall(){
  const rows = [{n:'Прибыль сейчас', from:0, to:R.profit, t:'now', v:fmtMoney(R.profit)}];
  let cum = R.profit;
  R.sorted.forEach(x => {
    if (x.amount <= 0) return;
    rows.push({n:'+ ' + x.name, from:cum, to:cum + x.amount, t:'step', v:'+' + fmtMoney(x.amount)});
    cum += x.amount;
  });
  rows.push({n:'Потенциал', from:0, to:cum, t:'pot', v:fmtMoney(cum)});
  const lo = Math.min(0, R.profit), hi = Math.max(cum, 1), span = (hi - lo) || 1;
  const sc = x => (x - lo) / span * 100;
  const mark = sc(R.profit + R.total * S.closure / 100);
  $('fall').innerHTML = rows.map(r => {
    const a = sc(Math.min(r.from, r.to)), w = Math.max(0.8, Math.abs(sc(r.to) - sc(r.from)));
    return `<div class="fr ${r.t}"><span class="n">${esc(r.n)}</span><div class="trk"><i class="b ${r.t}" style="left:${a.toFixed(2)}%;width:${w.toFixed(2)}%"></i>${r.t !== 'now' ? `<i class="mk" style="left:${mark.toFixed(2)}%"></i>` : ''}</div><span class="v">${r.v}</span></div>`;
  }).join('') + `<div class="legend"><span><i style="background:var(--film)"></i>есть сейчас</span><span><i style="background:var(--leak)"></i>утекает</span><span><i style="border-left:2px dashed var(--ok)"></i>реально за квартал: ${S.closure}%</span></div>`;
}

/* ---------- утечки ---------- */
function renderLeaks(){
  const max = Math.max(...R.sorted.map(x => x.amount), 1);
  let first = true;
  $('leaks').innerHTML = R.sorted.map(x => {
    const on = x.amount > 0;
    const tag = !on ? '<span class="pill ok">В норме</span>' : (first ? '<span class="pill bad">Главная</span>' : '');
    if (on) first = false;
    const pos = v => Math.max(0, Math.min(100, v / x.max * 100)).toFixed(1);
    return `<div class="lk ${on ? '' : 'zero'}">
      <div class="lk-h"><h3>${esc(x.name)} ${tag}</h3><span class="amt">${on ? fmtMoney(x.amount) : '0 ₸'}<small>в мес.</small></span></div>
      <div class="shbar"><i style="width:${(x.amount / max * 100).toFixed(1)}%"></i></div>
      <p class="diag">${esc(x.diag)}</p>
      <div class="scale" aria-hidden="true">
        <div class="m bn" style="left:${pos(x.bench)}%"><span>ориентир ${String(x.bench).replace('.', ',')}${x.unit}</span></div>
        <div class="m you" style="left:${pos(x.you)}%"><span>вы ${x.you}${x.unit}</span></div>
      </div>
      <details class="how"><summary>Как посчитано</summary><p>${esc(x.how)}</p></details>
    </div>`;
  }).join('');
}

/* ---------- план ---------- */
function renderPlan(){
  const top = R.sorted.filter(x => x.amount > 0).slice(0, 3);
  SCRIPTS = {};
  if (!top.length){
    $('plan').innerHTML = '<div class="empty">Показатели на уровне ориентиров, плана по утечкам нет. Поменяйте цифры слева или ориентиры в допущениях.</div>';
    updateProgress(); return;
  }
  const starts = [1, 5, 9];
  let html = '';
  top.forEach((x, i) => {
    const P = planFor(x.id, S, R), st = starts[i];
    html += `<div class="stp"><div class="stp-h"><h3>Шаг ${i + 1}. ${esc(x.name)}</h3><span class="gn">+${fmtMoney(x.amount * S.closure / 100)} в мес.</span></div>`;
    html += `<div class="lab">Старт на ${st}-й день. Потенциал ${fmtMoney(x.amount)} в месяц</div><ul class="tasks">`;
    P.tasks.forEach((t, j) => {
      const key = x.id + j;
      html += `<li><label class="task"><input type="checkbox" data-k="${key}" ${S.done[key] ? 'checked' : ''}><div><span class="d">День ${st + t.d}</span><span class="t">${esc(t.t)}</span></div></label></li>`;
    });
    html += '</ul>';
    P.scripts.forEach((sc, si) => {
      const id = x.id + ':' + si; SCRIPTS[id] = sc.text;
      html += `<div class="script"><div class="sh"><span class="lab">${esc(sc.title)}</span><button class="btn" type="button" data-copy="${id}">Копировать</button></div><pre>${esc(sc.text)}</pre></div>`;
    });
    html += '</div>';
  });
  html += `<div class="stp"><ul class="tasks"><li><label class="task"><input type="checkbox" data-k="final" ${S.done.final ? 'checked' : ''}><div><span class="d">День 14</span><span class="t">Введите новые цифры, сравните с первым замером и выберите следующую утечку.</span></div></label></li></ul></div>`;
  $('plan').innerHTML = html;
  updateProgress();
}
function updateProgress(){
  const boxes = document.querySelectorAll('#plan input[type=checkbox]');
  const done = [...boxes].filter(b => b.checked).length;
  $('prog-t').textContent = boxes.length ? `Сделано ${done} из ${boxes.length}` : '';
  $('prog-b').style.width = boxes.length ? (done / boxes.length * 100) + '%' : '0%';
}
function renderBase(){
  let b = null;
  try { b = JSON.parse(LS.get(BKEY)); } catch(e){}
  if (b && typeof b.total === 'number'){
    const diff = R.total - b.total;
    const ds = new Date(b.ts).toLocaleDateString('ru-RU', {day:'numeric', month:'long'});
    $('base-t').innerHTML = `Замер от ${ds}: утечка была <b>${fmtMoney(b.total)}</b>, сейчас <b>${fmtMoney(R.total)}</b> (${diff <= 0 ? '−' : '+'}${fmtMoney(Math.abs(diff))}). Балл ${b.score} → ${R.score}.`;
    $('base-b').textContent = 'Обновить замер';
  } else {
    $('base-t').textContent = 'Зафиксируйте замер сейчас. Через 14 дней введите новые цифры, и Рентген покажет, сколько вы вернули.';
    $('base-b').textContent = 'Зафиксировать замер';
  }
}

/* ---------- карточка для пересылки ---------- */
function baseLink(){
  try { const u = location.href.split('#')[0]; return /^https?:/.test(u) ? u : ''; } catch(e){ return ''; }
}
function shareText(){
  const N = R.N, top = R.sorted.filter(x => x.amount > 0).slice(0, 3);
  const link = baseLink();
  let t = `Прогнал свой бизнес (${N.name.toLowerCase()}) через «Рентген прибыли»: забираю ${R.score}% возможной прибыли.`;
  if (top.length) t += ` Больше всего утекает: ${top.map(x => x.name.toLowerCase()).join(', ')}.`;
  if (S.showAmt && R.total > 0) t += ` Утечка около ${fmtMoney(R.total)} в месяц.`;
  t += link ? ` Проверь свой за 2 минуты: ${link}#${encodeShare(R, S)}` : ' Проверь свой за 2 минуты.';
  return t;
}
function renderShare(){
  const v = verdict(R.score), top = R.sorted.filter(x => x.amount > 0).slice(0, 3);
  const date = new Date().toLocaleDateString('ru-RU', {day:'numeric', month:'long', year:'numeric'});
  $('film').innerHTML = `
    <div class="film-h"><span class="lab">Рентген прибыли · ${esc(R.N.name)}</span><span class="lab">${date}</span></div>
    <div class="film-b">
      <div class="ring ${v.cls}">${ringSvg(R.score)}<div><b>${R.score}</b><small>ИЗ 100</small></div></div>
      <ul>${top.length ? top.map(x => {
        const share = R.total > 0 ? Math.round(x.amount / R.total * 100) : 0;
        return `<li><div><span>${esc(x.name)}</span><span>${share}%${S.showAmt ? ' · ' + fmtMoney(x.amount) : ''}</span></div><div class="shbar"><i style="width:${share}%"></i></div></li>`;
      }).join('') : '<li><div><span>Утечек выше ориентиров нет</span></div></li>'}</ul>
    </div>
    <p class="rd-sub">${v.t}. ${S.showAmt && R.total > 0 ? 'Утекает около ' + fmtMoney(R.total) + ' в месяц.' : 'Суммы скрыты, показаны доли утечки.'}</p>`;
  $('sh-msg').textContent = shareText();
}

/* ---------- общее ---------- */
function render(){
  R = calc(S);
  renderReadout(); renderFall(); renderLeaks(); renderPlan(); renderBase(); renderShare();
  saveState();
}
let toastT = 0;
function toast(t){
  const el = $('toast'); el.textContent = t; el.classList.add('on');
  clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('on'), 2200);
}
async function copyText(text){
  try { await navigator.clipboard.writeText(text); return true; } catch(e){}
  try {
    const ta = document.createElement('textarea');
    ta.value = text; ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;left:-9999px;top:0';
    document.body.appendChild(ta); ta.select();
    const ok = document.execCommand('copy'); ta.remove(); return ok;
  } catch(e){ return false; }
}
async function doCopy(text, btn){
  const ok = await copyText(text);
  if (ok){
    const old = btn.textContent; btn.textContent = 'Скопировано';
    setTimeout(() => { btn.textContent = old; }, 1600);
    toast('Скопировано. Вставьте в WhatsApp.');
  } else toast('Не удалось скопировать. Нажмите на текст, он выделится целиком.');
}
function goTo(el){ el.scrollIntoView({behavior: reduced() ? 'auto' : 'smooth', block:'start'}); }

function bindActions(){
  $('plan').addEventListener('click', e => {
    const b = e.target.closest('[data-copy]');
    if (b) doCopy(SCRIPTS[b.dataset.copy] || '', b);
  });
  $('plan').addEventListener('change', e => {
    const k = e.target.dataset && e.target.dataset.k;
    if (!k) return;
    if (e.target.checked) S.done[k] = true; else delete S.done[k];
    saveState(); updateProgress();
  });
  $('sh-copy').addEventListener('click', e => doCopy(shareText(), e.currentTarget));
  $('base-b').addEventListener('click', () => {
    const ok = LS.set(BKEY, JSON.stringify({ts:Date.now(), total:R.total, score:R.score, profit:R.profit}));
    renderBase();
    toast(ok ? 'Замер сохранён в этом браузере' : 'Браузер не дал сохранить замер. Сделайте скриншот.');
  });
  $('dock-go').addEventListener('click', () => {
    const down = $('readout').getBoundingClientRect().top > window.innerHeight * 0.5;
    goTo(down ? $('readout') : document.querySelector('.inputs'));
  });
  let tick = 0;
  addEventListener('scroll', () => {
    if (tick) return;
    tick = requestAnimationFrame(() => {
      tick = 0;
      const down = $('readout').getBoundingClientRect().top > window.innerHeight * 0.5;
      $('dock-go').textContent = down ? 'К результату' : 'Править цифры';
    });
  }, {passive:true});
  $('sh-x').addEventListener('click', () => { $('shared').hidden = true; });
  $('sh-go').addEventListener('click', () => {
    const D = decodeShare(location.hash);
    if (D && !S.touched){ const biz = S.biz; S = stateFor(D.niche, biz); syncControls(); render(); }
    $('shared').hidden = true;
    goTo(document.querySelector('.inputs'));
    setTimeout(() => { try { $('in-v').focus({preventScroll:true}); } catch(e){} }, 400);
  });
}
function checkHash(){
  let D = null;
  try { D = decodeShare(location.hash); } catch(e){}
  if (!D){ $('shared').hidden = true; return; }
  const names = D.codes.map(c => LEAK[c].name.toLowerCase()).join(', ');
  $('sh-text').textContent = `Бизнес «${D.niche.name.toLowerCase()}»: балл ${D.score} из 100. Больше всего утекает: ${names}.` + (D.amt ? ` Утечка около ${fmtMoney(D.amt)} в месяц.` : '');
  $('shared').hidden = false;
}

S = loadState();
buildChips(); bindInputs(); bindActions();
syncControls(); render(); checkHash();
addEventListener('hashchange', checkHash);
})();
