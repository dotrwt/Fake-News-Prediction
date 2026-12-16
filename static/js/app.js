(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const ARC = 282.74;
  const MIN_WORDS = 20;
  const HISTORY_KEY = 'tl-history';

  const SAMPLES = {
    formal: {
      title: 'Parliament committee approves revised budget for road and rail projects',
      text: 'A parliamentary committee on Tuesday approved a revised budget that increases spending on road and rail infrastructure over the next three years, officials said. The finance minister told reporters that the plan would be funded through existing tax revenue and a modest increase in public borrowing. Opposition members asked for more detail on the timeline, and the committee agreed to publish a quarterly progress report. The proposal now goes to the full chamber for a vote next month, according to a statement released by the committee.'
    },
    sensational: {
      title: 'SHOCKING: Secret documents EXPOSED, what they do not want you to know!!!',
      text: 'You will not believe what was just leaked! A hidden source has revealed an unbelievable secret that the mainstream media is desperately trying to cover up. Insiders claim a massive conspiracy has been going on for years and everyone has been lied to. Share this before it gets deleted! The truth is finally coming out and the elites are terrified. Wake up people, this is the biggest scandal in history and they are hoping you never find out about it!!!'
    }
  };

  const els = {
    title: $('#title'), text: $('#text'), counter: $('#counter'), meter: $('#meterFill'),
    analyze: $('#analyzeBtn'), clear: $('#clearBtn'), panel: $('#resultPanel'),
    gFill: $('#gFill'), gNeedle: $('#gNeedle'), confNum: $('#confNum'),
    badge: $('#verdictBadge'), pill: $('#confPill'), vtext: $('#verdictText'),
    sigReal: $('#sigReal'), sigFake: $('#sigFake'), style: $('#styleGrid'), hl: $('#hlBody'),
    copy: $('#copyBtn'), histPanel: $('#historyPanel'), histList: $('#historyList'),
    clearHist: $('#clearHistory'), toasts: $('#toasts')
  };
  let last = null;

  /* ---------- helpers ---------- */
  const words = s => (s.match(/[A-Za-z0-9']+/g) || []).length;
  const esc = s => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const wait = ms => new Promise(r => setTimeout(r, ms));

  function toast(msg, type = 'error') {
    const t = document.createElement('div');
    t.className = 'toast ' + type;
    t.textContent = msg;
    els.toasts.appendChild(t);
    setTimeout(() => { t.style.opacity = 0; t.style.transition = 'opacity .3s'; setTimeout(() => t.remove(), 300); }, 3800);
  }

  function countUp(el, to, { decimals = 0, suffix = '', dur = 1100 } = {}) {
    const start = performance.now();
    const step = now => {
      const p = Math.min(1, (now - start) / dur);
      const e = 1 - Math.pow(1 - p, 3);
      el.textContent = (to * e).toFixed(decimals) + suffix;
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  const store = {
    get() { try { return JSON.parse(localStorage.getItem(HISTORY_KEY)) || []; } catch (e) { return []; } },
    set(v) { try { localStorage.setItem(HISTORY_KEY, JSON.stringify(v)); } catch (e) { /* storage unavailable */ } }
  };

  /* ---------- theme ---------- */
  $('#themeToggle').addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem('tl-theme', next); } catch (e) { /* ignore */ }
  });

  /* ---------- input ---------- */
  function updateCounter() {
    const n = words(els.text.value);
    els.counter.textContent = `${n} word${n === 1 ? '' : 's'}${n < MIN_WORDS ? ` · need ${MIN_WORDS - n} more` : ''}`;
    els.counter.classList.toggle('ok', n >= MIN_WORDS);
    els.meter.style.width = Math.min(100, (n / 150) * 100) + '%';
  }
  els.text.addEventListener('input', updateCounter);
  els.text.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') analyze(); });
  els.title.addEventListener('keydown', e => { if (e.key === 'Enter') analyze(); });
  els.clear.addEventListener('click', () => {
    els.title.value = ''; els.text.value = ''; updateCounter(); setState('empty'); els.text.focus();
  });
  $$('[data-sample]').forEach(b => b.addEventListener('click', () => {
    const s = SAMPLES[b.dataset.sample];
    els.title.value = s.title; els.text.value = s.text; updateCounter();
    analyze();
  }));

  function setState(s) { els.panel.dataset.state = s; if (s !== 'result') els.panel.classList.remove('is-real', 'is-fake'); }

  /* ---------- analyze ---------- */
  async function analyze() {
    if (els.analyze.disabled) return;
    const title = els.title.value.trim();
    const text = els.text.value.trim();
    if (words(text) < MIN_WORDS) {
      els.text.classList.remove('shake'); void els.text.offsetWidth; els.text.classList.add('shake');
      toast(`Please paste at least ${MIN_WORDS} words for a reliable result.`);
      els.text.focus();
      return;
    }
    els.analyze.disabled = true;
    $('.btn-label', els.analyze).textContent = 'Analyzing…';
    setState('loading');
    try {
      const [res] = await Promise.all([
        fetch('/api/predict', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title, text }) }),
        wait(700)
      ]);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Something went wrong.');
      render(data, title, text);
      addHistory(data, title, text);
      if (window.innerWidth < 960) els.panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (err) {
      setState('empty');
      toast(err.message || 'Could not reach the server.');
    } finally {
      els.analyze.disabled = false;
      $('.btn-label', els.analyze).textContent = 'Analyze';
    }
  }
  els.analyze.addEventListener('click', analyze);

  /* ---------- render ---------- */
  function sigList(ul, items) {
    ul.innerHTML = items.length
      ? items.map((s, i) => `<li class="sig" style="--w:${Math.max(12, s.weight)}%"><span style="animation-delay:${i * 60}ms">${esc(s.word)}</span><span>${Math.round(s.weight)}</span></li>`).join('')
      : '<li class="sig"><span class="none">No strong signals</span></li>';
  }

  function highlight(text, d) {
    const map = new Map();
    d.signals_real.forEach(s => !s.word.includes(' ') && map.set(s.word, 'm-real'));
    d.signals_fake.forEach(s => !s.word.includes(' ') && map.set(s.word, 'm-fake'));
    return text.slice(0, 6000).split(/([A-Za-z]+)/).map((p, i) => {
      if (i % 2 === 0) return esc(p);
      const c = map.get(p.toLowerCase());
      return c ? `<mark class="${c}">${esc(p)}</mark>` : esc(p);
    }).join('') + (text.length > 6000 ? '…' : '');
  }

  function render(d, title, text) {
    last = d;
    const isReal = d.verdict === 'real';
    els.panel.classList.remove('is-real', 'is-fake');
    els.panel.classList.add(isReal ? 'is-real' : 'is-fake');
    setState('result');

    els.badge.textContent = isReal ? '✓ Looks real' : '⚠ Looks fake';
    const level = d.confidence >= 90 ? 'High' : d.confidence >= 70 ? 'Moderate' : 'Low';
    els.pill.textContent = `${level} confidence`;
    els.vtext.textContent = isReal
      ? 'The vocabulary and structure resemble verified news reporting from the training data.'
      : 'The wording patterns resemble articles that were flagged as misleading in the training data.';

    // gauge animation
    els.gFill.style.transition = 'none'; els.gFill.style.strokeDashoffset = ARC;
    els.gNeedle.style.transition = 'none'; els.gNeedle.style.transform = 'rotate(-90deg)';
    void els.gFill.getBoundingClientRect();
    els.gFill.style.transition = ''; els.gNeedle.style.transition = '';
    requestAnimationFrame(() => {
      els.gFill.style.strokeDashoffset = ARC * (1 - d.p_real);
      els.gNeedle.style.transform = `rotate(${(d.p_real - 0.5) * 180}deg)`;
    });
    countUp(els.confNum, d.confidence, { decimals: 1 });

    sigList(els.sigReal, d.signals_real);
    sigList(els.sigFake, d.signals_fake);

    const st = d.stats;
    const cells = [
      [st.words, 'Words', false],
      [st.sentences, 'Sentences', false],
      [st.exclamations, 'Exclamation marks', st.exclamations >= 3],
      [st.caps_words, 'ALL-CAPS words', st.caps_words >= 3]
    ];
    els.style.innerHTML = cells.map(([v, l, hot]) => `<div class="cell${hot ? ' hot' : ''}"><strong>${v}</strong><span>${l}</span></div>`).join('');
    els.hl.innerHTML = highlight((title ? title + '\n\n' : '') + text, d);
  }

  /* ---------- copy ---------- */
  els.copy.addEventListener('click', async () => {
    if (!last) return;
    const msg = `TruthLens verdict: ${last.verdict.toUpperCase()} (${last.confidence}% confidence, model: ${last.model}).\nReal-leaning words: ${last.signals_real.map(s => s.word).join(', ') || '-'}\nFake-leaning words: ${last.signals_fake.map(s => s.word).join(', ') || '-'}`;
    try { await navigator.clipboard.writeText(msg); toast('Summary copied to clipboard.', 'ok'); }
    catch (e) { toast('Could not copy automatically.'); }
  });

  /* ---------- history ---------- */
  function addHistory(d, title, text) {
    const item = { v: d.verdict, c: d.confidence, title, text, label: title || text.slice(0, 70) + '…' };
    const list = [item, ...store.get().filter(h => h.text !== text)].slice(0, 8);
    store.set(list);
    renderHistory();
  }
  function renderHistory() {
    const list = store.get();
    els.histPanel.hidden = !list.length;
    els.histList.innerHTML = list.map((h, i) =>
      `<li><button class="h-item" data-i="${i}" type="button"><span class="h-dot ${h.v}"></span><span class="h-title">${esc(h.label)}</span><span class="h-meta">${h.v.toUpperCase()} · ${h.c}%</span></button></li>`).join('');
  }
  els.histList.addEventListener('click', e => {
    const b = e.target.closest('.h-item'); if (!b) return;
    const h = store.get()[+b.dataset.i]; if (!h) return;
    els.title.value = h.title; els.text.value = h.text; updateCounter();
    document.getElementById('analyze').scrollIntoView({ behavior: 'smooth' });
    analyze();
  });
  els.clearHist.addEventListener('click', () => { store.set([]); renderHistory(); });

  /* ---------- insights ---------- */
  async function loadMetrics() {
    let m;
    try { m = await (await fetch('/api/metrics')).json(); } catch (e) { return; }
    if (!m.ready) {
      $('#insightsEmpty').hidden = false; $('#insightGrid').hidden = true;
      $('#statAcc').textContent = 'N/A'; return;
    }
    const models = m.models;
    const best = models[0];
    countUp($('#statAcc'), best.Accuracy * 100, { decimals: 1, suffix: '%' });
    if (m.meta.articles) countUp($('#statArticles'), m.meta.articles, { dur: 1300 });
    $('#statModels').textContent = models.length;

    $('#bars').innerHTML = models.map(r => `
      <div class="bar-group"><h4>${esc(r.Model)}</h4>
        <div class="bar-row"><span>Accuracy</span><div class="track"><i data-w="${r.Accuracy * 100}"></i></div><b>${(r.Accuracy * 100).toFixed(2)}%</b></div>
        <div class="bar-row"><span>F1 score</span><div class="track f1"><i data-w="${r.F1 * 100}"></i></div><b>${(r.F1 * 100).toFixed(2)}%</b></div>
      </div>`).join('');

    $('#metricTable tbody').innerHTML = models.map((r, i) =>
      `<tr class="${i === 0 ? 'best' : ''}"><td>${esc(r.Model)}</td><td>${r.Accuracy.toFixed(4)}</td><td>${r.Precision.toFixed(4)}</td><td>${r.Recall.toFixed(4)}</td><td>${r.F1.toFixed(4)}</td></tr>`).join('');

    const meta = m.meta;
    if (meta.articles) {
      $('#metaList').innerHTML = [
        ['Total articles', meta.articles.toLocaleString()], ['Training set', meta.train.toLocaleString()],
        ['Test set', meta.test.toLocaleString()], ['TF-IDF features', meta.features.toLocaleString()]
      ].map(([k, v]) => `<li>${k}<b>${v}</b></li>`).join('');
    }
    if (m.confusion) { $('#cmImg').src = '/outputs/confusion_matrices.png'; $('#cmPanel').hidden = false; }

    const grow = () => $$('.track i').forEach(i => i.style.width = i.dataset.w + '%');
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { grow(); io.disconnect(); } }, { threshold: .3 });
    io.observe($('#bars'));
  }

  /* ---------- reveal on scroll ---------- */
  const rio = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('in'); rio.unobserve(e.target); }
  }), { threshold: .12 });
  $$('.reveal').forEach(el => rio.observe(el));

  /* ---------- init ---------- */
  $('#year').textContent = new Date().getFullYear();
  updateCounter();
  renderHistory();
  loadMetrics();
})();
