(() => {
  'use strict';

  const APP_VERSION = '1.0.0';
  const KEYS = {
    bank: 'champions_reasoning_bank_v1',
    settings: 'champions_reasoning_settings_v1',
    progress: 'champions_reasoning_progress_v1'
  };
  const DEFAULT_SETTINGS = {
    theme: 'dark', defaultMode: 'chapter', practiceCount: 20, mockCount: 35,
    practiceTimer: false, practiceMinutes: 20, mockMinutes: 25,
    shuffleQuestions: true, fontScale: 1, sound: false, autoExplain: true,
    showContext: true, stageFilter: 'All'
  };
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const LETTERS = ['A', 'B', 'C', 'D', 'E'];
  const pageContent = $('#pageContent');
  let bank;
  let settings;
  let progress;
  let currentPage = 'dashboard';
  let practiceMode = 'chapter';
  let selectedModuleId = '';
  let practiceStage = 'All';
  let chapterSearch = '';
  let reviewFilter = 'all';
  let reviewSearch = '';
  let resultExpanded = false;
  let tickTimer = null;
  let lastRender = 0;

  function safeParse(value, fallback) {
    try { return value ? JSON.parse(value) : fallback; } catch { return fallback; }
  }
  function loadBank() {
    const saved = safeParse(localStorage.getItem(KEYS.bank), null);
    if (saved && saved.version === 1 && Array.isArray(saved.questions) && saved.questions.length) return saved;
    const bundled = window.REASONING_BANK;
    if (!bundled || !Array.isArray(bundled.questions)) throw new Error('The bundled question bank could not be read. Make sure assets/question-bank.js is beside app.js.');
    try {
      localStorage.setItem(KEYS.bank, JSON.stringify(bundled));
      localStorage.setItem('champions_reasoning_bank_installed_v1', new Date().toISOString());
      toast(`Question library saved locally: ${bundled.questions.length.toLocaleString()} questions.`, 'success');
    } catch (err) {
      console.error('Could not persist bank to localStorage', err);
      toast('The question bank loaded, but this browser blocked the one-time local save. Use localhost or free browser storage, then reload.', 'error');
    }
    return bundled;
  }
  function loadSettings() {
    const saved = safeParse(localStorage.getItem(KEYS.settings), {});
    const merged = { ...DEFAULT_SETTINGS, ...(saved && typeof saved === 'object' ? saved : {}) };
    try { localStorage.setItem(KEYS.settings, JSON.stringify(merged)); } catch { /* keep usable in memory */ }
    return merged;
  }
  function blankProgress() {
    return { completed: {}, bookmarks: [], sessions: [], active: null, lastResult: null, daily: {}, schema: 1 };
  }
  function loadProgress() {
    const saved = safeParse(localStorage.getItem(KEYS.progress), null);
    const cleanSaved = saved && typeof saved === 'object' ? saved : blankProgress();
    return {
      ...blankProgress(), ...cleanSaved,
      completed: cleanSaved.completed && typeof cleanSaved.completed === 'object' ? cleanSaved.completed : {},
      bookmarks: Array.isArray(cleanSaved.bookmarks) ? cleanSaved.bookmarks : [],
      sessions: Array.isArray(cleanSaved.sessions) ? cleanSaved.sessions : [],
      daily: cleanSaved.daily && typeof cleanSaved.daily === 'object' ? cleanSaved.daily : {}
    };
  }
  function persistSettings() {
    try { localStorage.setItem(KEYS.settings, JSON.stringify(settings)); }
    catch (err) { toast('Could not save settings. Browser storage may be full.', 'error'); }
    applyTheme();
  }
  function persistProgress() {
    try { localStorage.setItem(KEYS.progress, JSON.stringify(progress)); }
    catch (err) { toast('Could not save progress. Export a backup and check browser storage.', 'error'); }
  }
  function applyTheme() {
    document.documentElement.dataset.theme = settings.theme === 'light' ? 'light' : 'dark';
    document.documentElement.style.setProperty('--font-scale', String(settings.fontScale || 1));
    const meta = $('meta[name="theme-color"]');
    if (meta) meta.content = settings.theme === 'light' ? '#f4f6fb' : '#10141f';
    const themeBtn = $('#themeToggle');
    if (themeBtn) {
      themeBtn.textContent = settings.theme === 'light' ? '☾' : '☼';
      themeBtn.title = settings.theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode';
    }
  }
  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
  }
  function fmt(n) { return Number(n || 0).toLocaleString(); }
  function pct(n, total) { return total ? Math.round(n / total * 100) : 0; }
  function dateKey(ts = Date.now()) {
    const d = new Date(ts);
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  }
  function timeLabel(seconds) {
    const s = Math.max(0, Math.floor(seconds || 0));
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), rem = s % 60;
    return h ? `${h}h ${String(m).padStart(2,'0')}m` : `${m}m ${String(rem).padStart(2,'0')}s`;
  }
  function toast(message, type = '') {
    const root = $('#toastRoot');
    if (!root) return;
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = message;
    root.appendChild(el);
    setTimeout(() => el.remove(), 3600);
  }
  function modal(title, body, actions = []) {
    const root = $('#modalRoot');
    root.innerHTML = `<div class="modal-backdrop" role="presentation"><section class="modal" role="dialog" aria-modal="true" aria-label="${esc(title)}"><h2>${esc(title)}</h2><p>${body}</p><div class="modal-actions">${actions.map((a,i)=>`<button class="btn ${a.primary?'btn-primary':''} ${a.danger?'btn-danger':''}" data-modal-action="${i}">${esc(a.label)}</button>`).join('')}</div></section></div>`;
    root.onclick = e => {
      if (e.target.classList.contains('modal-backdrop')) root.innerHTML = '';
      const b = e.target.closest('[data-modal-action]');
      if (b) { const i = Number(b.dataset.modalAction); root.innerHTML=''; if (actions[i] && actions[i].run) actions[i].run(); }
    };
  }
  function downloadFile(filename, content, type = 'application/json') {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
  }
  function shuffle(arr) {
    const out = arr.slice();
    for (let i=out.length-1;i>0;i--) { const j=Math.floor(Math.random()*(i+1)); [out[i],out[j]]=[out[j],out[i]]; }
    return out;
  }
  function moduleOf(id) { return bank.modules.find(m => m.id === id); }
  function questionOf(id) { return bank.questions.find(q => q.id === id); }
  function completedCount() { return Object.keys(progress.completed).length; }
  function accuracy() {
    const done = Object.values(progress.completed);
    return pct(done.filter(x=>x.correct).length, done.length);
  }
  function unsolvedForModule(id) {
    return bank.questions.filter(q => q.m === id && !progress.completed[q.id]);
  }
  function getSessionQuestion(session = progress.active) {
    if (!session || !session.qids || !session.qids.length) return null;
    const id = session.qids[session.index] || session.qids[0];
    return questionOf(id) || null;
  }
  function optionText(q, letter) {
    if (!q || !letter) return 'Not answered';
    const idx = LETTERS.indexOf(letter);
    return idx >= 0 ? (q.o[idx] || '—') : 'Not answered';
  }
  function moduleLabel(m) {
    if (!m) return 'Reasoning';
    const title = m.title || m.moduleTitle || m.category;
    return `${m.id} · ${title}`;
  }
  function statusForModule(m) {
    const total = bank.questions.filter(q=>q.m===m.id).length;
    const solved = bank.questions.filter(q=>q.m===m.id && progress.completed[q.id]).length;
    return {total,solved,remaining:total-solved,percent:pct(solved,total)};
  }
  function allQuestionCounts() {
    const total = bank.questions.length;
    const done = completedCount();
    const attempted = Object.values(progress.completed);
    return {total,done,remaining:Math.max(0,total-done),correct:attempted.filter(x=>x.correct).length,wrong:attempted.filter(x=>!x.correct).length,accuracy:accuracy()};
  }
  function updateNav() {
    const page = currentPage === 'run' ? (progress.active && progress.active.mode === 'mock' ? 'mocks' : 'practice') : currentPage;
    $$('.nav-item[data-page]').forEach(b=>b.classList.toggle('active', b.dataset.page === page));
    const labels = {dashboard:'Dashboard',practice:'Practice',mocks:'Mock tests',review:'Solution review',bookmarks:'Bookmarks',analytics:'Analytics',settings:'Settings & backup',run:'Active session',result:'Session results'};
    $('#pageCrumb').textContent = labels[currentPage] || 'Dashboard';
  }
  function goPage(page) {
    if (page === 'practice') { practiceMode = settings.defaultMode || 'chapter'; }
    currentPage = page;
    $('#sidebar').classList.remove('open'); $('#mobileScrim').classList.remove('open');
    render();
  }
  function render() {
    lastRender = Date.now();
    updateNav(); applyTheme();
    if (currentPage === 'dashboard') pageContent.innerHTML = renderDashboard();
    else if (currentPage === 'practice') pageContent.innerHTML = renderPracticePage();
    else if (currentPage === 'mocks') pageContent.innerHTML = renderMocksPage();
    else if (currentPage === 'run') pageContent.innerHTML = renderRunPage();
    else if (currentPage === 'result') pageContent.innerHTML = renderResultPage();
    else if (currentPage === 'review') pageContent.innerHTML = renderReviewPage();
    else if (currentPage === 'bookmarks') pageContent.innerHTML = renderBookmarksPage();
    else if (currentPage === 'analytics') pageContent.innerHTML = renderAnalyticsPage();
    else if (currentPage === 'settings') pageContent.innerHTML = renderSettingsPage();
    else pageContent.innerHTML = renderDashboard();
    document.title = `${currentPage === 'run' ? 'Practice session' : (currentPage[0].toUpperCase()+currentPage.slice(1))} · Champions Reasoning Arena`;
    if (currentPage === 'run') updateTimerText();
  }

  function renderDashboard() {
    const c = allQuestionCounts();
    const recent = progress.sessions.slice(0,4);
    const recommended = bank.modules.map(m=>({...m,stat:statusForModule(m)})).filter(m=>m.stat.remaining>0).sort((a,b)=>b.stat.remaining-a.stat.remaining).slice(0,3);
    const day = progress.daily[dateKey()] || 0;
    return `
      <section class="hero-banner">
        <div class="hero-content">
          <div class="hero-kicker"><i></i> YOUR REASONING WORKSPACE</div>
          <h1>Train the logic.<br>Improve the rank.</h1>
          <p>A personal reasoning platform built around your 66-module question bank. Practise chapter-wise, switch to mixed mocks, and keep every solved question out of future practice.</p>
          <div class="hero-actions"><button class="btn btn-primary" data-action="quick-start">▶ &nbsp;Continue practice</button><button class="btn btn-outline" data-action="go-page" data-page="mocks">Start a mock ↗</button></div>
        </div>
        <div class="hero-art" aria-hidden="true"><div class="orbit one"></div><div class="orbit two"></div><div class="orbit three"></div><div class="brain-core">✦</div><i class="orbit-dot d1"></i><i class="orbit-dot d2"></i><i class="orbit-dot d3"></i></div>
      </section>
      <section class="stats-grid">
        <div class="stat-card"><div class="stat-top"><span class="stat-label">Question library</span><span class="stat-icon">▤</span></div><div class="stat-value">${fmt(c.total)}</div><div class="stat-foot"><strong>${bank.modules.length} chapters</strong><span>· Prelims + Mains</span></div></div>
        <div class="stat-card"><div class="stat-top"><span class="stat-label">Solved permanently</span><span class="stat-icon">✓</span></div><div class="stat-value">${fmt(c.done)}</div><div class="stat-foot"><span>${fmt(c.remaining)} questions still available</span></div></div>
        <div class="stat-card"><div class="stat-top"><span class="stat-label">Accuracy</span><span class="stat-icon">◉</span></div><div class="stat-value">${c.accuracy}%</div><div class="stat-foot"><span>${fmt(c.correct)} correct · ${fmt(c.wrong)} incorrect</span></div></div>
        <div class="stat-card"><div class="stat-top"><span class="stat-label">Today’s activity</span><span class="stat-icon">⌁</span></div><div class="stat-value">${day}</div><div class="stat-foot"><span>questions answered today</span></div></div>
      </section>
      <div class="dashboard-grid">
        <section class="surface-card">
          <div class="section-head"><div><h2 class="section-title">Choose your practice mode</h2><p class="section-subtitle">Start small, build consistency, then test your timing.</p></div><span class="tag accent">NON-REPEAT SYSTEM</span></div>
          <div class="mode-grid">
            <button class="mode-card" data-action="set-mode" data-mode="chapter"><div class="mode-top"><span class="icon-tile">▦</span><span class="tag">Targeted</span></div><h3>Chapter-wise practice</h3><p>Work through one topic at a time. The app remembers every submitted answer.</p><div class="mode-foot"><span>Choose a chapter</span><span>↗</span></div></button>
            <button class="mode-card" data-action="set-mode" data-mode="mixed"><div class="mode-top"><span class="icon-tile">⤨</span><span class="tag">Exam mix</span></div><h3>Mixed practice</h3><p>Build topic-switching speed with an unsolved-only question mix.</p><div class="mode-foot"><span>Start a mixed set</span><span>↗</span></div></button>
          </div>
          <div class="divider"></div>
          <div class="section-head"><div><h2 class="section-title">Recommended chapters</h2><p class="section-subtitle">Chapters with the largest remaining pools.</p></div><button class="btn btn-sm btn-quiet" data-action="go-page" data-page="practice">All chapters ↗</button></div>
          <div class="chapter-strip">${recommended.map(m=>`<button class="mini-chapter" data-action="open-chapter" data-mid="${esc(m.id)}"><span class="icon-tile">${chapterIcon(m)}</span><span class="mini-chapter-copy"><strong>${esc(m.title)}</strong><small>${m.stat.remaining} remaining · ${m.stat.percent}% done</small></span><span class="arrow">›</span></button>`).join('')}</div>
        </section>
        <section class="surface-card">
          <div class="section-head"><div><h2 class="section-title">Recent sessions</h2><p class="section-subtitle">Your latest practice attempts.</p></div></div>
          ${recent.length ? `<div class="activity-list">${recent.map(s=>`<div class="activity-row"><span class="activity-dot">${s.mode==='mock'?'◷':'◎'}</span><div><strong>${esc(s.title || (s.mode==='mock'?'Mock test':'Practice set'))}</strong><p>${new Date(s.startedAt||Date.now()).toLocaleDateString()} · ${s.correct||0}/${s.answered||0} correct · ${Math.round(s.accuracy||0)}% accuracy</p></div></div>`).join('')}</div>` : `<div class="empty-state" style="padding:22px 10px"><div class="empty-icon">◷</div><h3>No sessions yet</h3><p>Your completed sets will appear here. Start with a short practice set.</p><button class="btn btn-sm btn-primary" data-action="quick-start">Start practice</button></div>`}
          <div class="divider"></div>
          <div class="section-head"><div><h2 class="section-title">Study rhythm</h2><p class="section-subtitle">Recent daily question volume.</p></div></div>
          ${renderMiniActivityChart()}
        </section>
      </div>
      <section class="surface-card"><div class="section-head"><div><h2 class="section-title">Question-bank coverage</h2><p class="section-subtitle">${fmt(c.done)} of ${fmt(c.total)} questions solved and locked from future practice.</p></div><span class="tag">${pct(c.done,c.total)}% complete</span></div><div class="tiny-progress" style="height:8px"><span style="width:${pct(c.done,c.total)}%"></span></div><div class="small muted" style="margin-top:9px">Unsolved questions remain eligible for future sets. Bookmarks do not count as solved.</div></section>`;
  }

  function chapterIcon(m) {
    const s=(m.title+' '+m.category).toLowerCase();
    if (s.includes('seating')) return '◉'; if (s.includes('puzzle')||s.includes('floor')) return '▦';
    if (s.includes('blood')) return '⌘'; if (s.includes('coding')) return '⌨'; if (s.includes('inequality')) return '⇄';
    if (s.includes('syllogism')) return '∴'; if (s.includes('series')) return '⋯'; if (s.includes('direction')) return '➤';
    if (s.includes('critical')||s.includes('logical')) return '✦'; if (s.includes('data sufficiency')) return '⊞'; return '◎';
  }
  function renderMiniActivityChart() {
    const ds=[]; for(let i=6;i>=0;i--){const d=new Date();d.setDate(d.getDate()-i);const key=dateKey(d.getTime());ds.push({key,val:progress.daily[key]||0,label:d.toLocaleDateString(undefined,{weekday:'short'})});}
    const max=Math.max(4,...ds.map(d=>d.val));
    return `<div class="bar-chart" style="height:105px;margin-top:7px">${ds.map(d=>`<div class="bar-column"><span class="bar-value">${d.val||''}</span><div class="bar" style="height:${Math.max(3,d.val/max*62)}px"></div><small>${d.label}</small></div>`).join('')}</div>`;
  }

  function renderPracticePage() {
    const allMods=bank.modules.map(m=>({...m,stat:statusForModule(m)}));
    const q=chapterSearch.toLowerCase();
    const filtered=allMods.filter(m=>(practiceStage==='All'||m.stage===practiceStage) && (!q||`${m.id} ${m.title} ${m.category} ${m.moduleTitle}`.toLowerCase().includes(q)));
    const sel=moduleOf(selectedModuleId) || allMods[0];
    const candidates=practiceMode==='chapter' ? unsolvedForModule(sel.id) : bank.questions.filter(x=>!progress.completed[x.id]&&(practiceStage==='All'||moduleOf(x.m)?.stage===practiceStage));
    const countDefault=Math.min(settings.practiceCount||20,candidates.length || 20);
    return `
      <div class="page-heading"><div><div class="eyebrow">TRAIN WITH INTENT</div><h1>Practice centre</h1><p>Choose a single chapter for focused drilling or switch to mixed practice for exam-style variety. Submitting an answer locks that question out of future practice sets.</p></div><div class="heading-actions"><span class="tag green">${fmt(allQuestionCounts().remaining)} unsolved available</span></div></div>
      <div class="practice-layout">
        <section class="surface-card chapter-panel">
          <div class="section-head"><div><h2 class="section-title">Select your practice mode</h2><p class="section-subtitle">Chapter-wise is focused; mixed combines topics.</p></div></div>
          <div class="mode-tabs" role="tablist"><button class="mode-tab ${practiceMode==='chapter'?'active':''}" data-action="practice-mode" data-mode="chapter">▦ &nbsp; Chapter-wise</button><button class="mode-tab ${practiceMode==='mixed'?'active':''}" data-action="practice-mode" data-mode="mixed">⤨ &nbsp; Mixed practice</button></div>
          <div class="divider"></div>
          <div class="chapter-tools"><input class="input-control" id="chapterSearch" value="${esc(chapterSearch)}" placeholder="Search 66 chapters…" aria-label="Search chapters"><select class="select-control" id="practiceStage"><option ${practiceStage==='All'?'selected':''}>All</option><option ${practiceStage==='Prelims'?'selected':''}>Prelims</option><option ${practiceStage==='Mains'?'selected':''}>Mains</option></select></div>
          ${practiceMode==='mixed'?`<div class="notice-box" style="margin-bottom:14px"><strong>Mixed mode:</strong> topics are combined across the selected exam stage. The source bank includes original additions for every chapter.</div>`:''}
          <div class="section-head"><div><h2 class="section-title">${practiceMode==='chapter'?'Chapters':'Chapter coverage'}</h2><p class="section-subtitle">${filtered.length} modules · select one to focus ${practiceMode==='chapter'?'your set':''}</p></div><span class="tag">${practiceMode==='chapter'?`${sel.id} selected`:`${practiceStage} pool`}</span></div>
          <div class="chapter-list">${filtered.map(m=>`<div class="chapter-row ${practiceMode==='chapter'&&selectedModuleId===m.id?'selected':''}"><button class="chapter-open" data-action="select-chapter" data-mid="${esc(m.id)}" title="Select chapter">${practiceMode==='chapter'&&selectedModuleId===m.id?'✓':'›'}</button><span class="chapter-index">${esc(m.id.replace('-','\n'))}</span><div class="chapter-main" role="button" tabindex="0" data-action="select-chapter" data-mid="${esc(m.id)}"><strong>${esc(m.title)}</strong><div class="chapter-meta"><span>${esc(m.stage)}</span><span>·</span><span>${esc(m.category)}</span><span class="chapter-count-badge">${m.stat.remaining} left / ${m.stat.total}</span></div></div><div class="chapter-row-progress"><div class="tiny-progress"><span style="width:${m.stat.percent}%"></span></div><small>${m.stat.percent}% complete</small></div></div>`).join('') || `<div class="empty-state"><h3>No chapters found</h3><p>Try another search term or exam stage.</p></div>`}</div>
        </section>
        <aside class="surface-card setup-panel">
          <span class="tag accent">SETUP</span><h3 style="margin-top:13px">Build your session</h3><p>${practiceMode==='chapter'?`Focused practice from <strong>${esc(sel.id)} · ${esc(sel.title)}</strong>.`:'An unsolved-only mix selected from the question bank.'}</p>
          <div class="form-field"><label>Number of questions</label><select class="select-control" id="practiceCount">${[5,10,15,20,25,35,50,75,100].map(n=>`<option value="${n}" ${Number(settings.practiceCount)===n?'selected':''}>${n} questions</option>`).join('')}</select><span class="hint">The count is capped by remaining eligible questions.</span></div>
          ${practiceMode==='mixed'?`<div class="form-field"><label>Exam stage</label><select class="select-control" id="practiceRunStage"><option ${practiceStage==='All'?'selected':''} value="All">Prelims + Mains</option><option ${practiceStage==='Prelims'?'selected':''} value="Prelims">Prelims only</option><option ${practiceStage==='Mains'?'selected':''} value="Mains">Mains only</option></select></div>`:''}
          <div class="switch-row"><div class="switch-copy"><strong>Timed practice</strong><small>Countdown timer for this set.</small></div><label class="switch"><input type="checkbox" id="practiceTimer" ${settings.practiceTimer?'checked':''}><span></span></label></div>
          <div class="form-field" id="practiceMinutesWrap" style="${settings.practiceTimer?'':'display:none'}"><label>Time limit</label><select class="select-control" id="practiceMinutes">${[10,15,20,25,30,45,60].map(n=>`<option value="${n}" ${Number(settings.practiceMinutes)===n?'selected':''}>${n} minutes</option>`).join('')}</select></div>
          <div class="switch-row"><div class="switch-copy"><strong>Shuffle questions</strong><small>Change the order for each new set.</small></div><label class="switch"><input type="checkbox" id="practiceShuffle" ${settings.shuffleQuestions?'checked':''}><span></span></label></div>
          <div class="setup-foot"><button class="btn btn-primary" data-action="start-practice">Start practice &nbsp;→</button><div class="available-note">${fmt(candidates.length)} unsolved questions available</div></div>
        </aside>
      </div>`;
  }

  function renderMocksPage() {
    const c=allQuestionCounts();
    const prelim=bank.questions.filter(q=>!progress.completed[q.id]&&moduleOf(q.m)?.stage==='Prelims').length;
    const mains=bank.questions.filter(q=>!progress.completed[q.id]&&moduleOf(q.m)?.stage==='Mains').length;
    return `<div class="page-heading"><div><div class="eyebrow">EXAM SIMULATION</div><h1>Mock test lab</h1><p>Attempt a timed set without immediate answer reveals. Your marked answers are graded at submission, and every answered question is then permanently locked from future practice.</p></div><span class="tag accent">Timer + answer palette</span></div>
      <div class="mock-hero"><div class="mock-splash"><span class="tag">EXAM MODE</span><h2>Practise under pressure.</h2><p>Move through questions, use the question palette to navigate, flag uncertain questions and submit when you are ready. Skipped questions remain available later; answered questions are marked solved after submission.</p><button class="btn btn-primary" data-action="start-mock" data-stage="All" data-count="35" data-minutes="25">Start a 35-question mixed mock ↗</button></div><div class="mock-metrics"><div class="mock-metric"><span>Available for Prelims</span><strong>${fmt(prelim)}</strong><span>unsolved questions</span></div><div class="mock-metric"><span>Available for Mains</span><strong>${fmt(mains)}</strong><span>unsolved questions</span></div><div class="mock-metric"><span>Questions solved</span><strong>${fmt(c.done)}</strong><span>across all sessions</span></div><div class="mock-metric"><span>Current accuracy</span><strong>${c.accuracy}%</strong><span>from locked answers</span></div></div></div>
      <div class="section-head"><div><h2 class="section-title">Choose a mock preset</h2><p class="section-subtitle">Preset timers are starting points and can be changed in Settings.</p></div></div>
      <div class="mock-presets">
        <article class="mock-preset"><span class="preset-icon">◷</span><span class="tag">Prelims</span><h3>Prelims sprint</h3><p>35 questions · 25 minutes · mixed reasoning topics drawn only from unsolved questions.</p><button class="btn btn-primary" data-action="start-mock" data-stage="Prelims" data-count="35" data-minutes="25">Launch sprint →</button></article>
        <article class="mock-preset"><span class="preset-icon">⌁</span><span class="tag">Mains</span><h3>Mains challenge</h3><p>50 questions · 45 minutes · higher-level puzzles, coding, syllogism and critical reasoning modules.</p><button class="btn btn-primary" data-action="start-mock" data-stage="Mains" data-count="50" data-minutes="45">Launch challenge →</button></article>
        <article class="mock-preset"><span class="preset-icon">⚙</span><span class="tag">Custom</span><h3>Build a custom mock</h3><p>Set question count, time limit, exam stage and difficulty feel from the full question pool.</p><button class="btn" data-action="custom-mock">Configure mock →</button></article>
      </div>
      ${progress.active?`<div class="surface-card" style="margin-top:18px"><div class="section-head"><div><h2 class="section-title">Active session saved</h2><p class="section-subtitle">You have an unfinished ${esc(progress.active.mode==='mock'?'mock':'practice set')} stored locally.</p></div><button class="btn btn-primary" data-action="resume-session">Resume session →</button></div></div>`:''}`;
  }

  function remainingQuestionPool(stage='All', moduleId='') {
    return bank.questions.filter(q=>!progress.completed[q.id]&&(!moduleId||q.m===moduleId)&&(stage==='All'||moduleOf(q.m)?.stage===stage));
  }
  function startSession({mode='practice',practiceType='mixed',moduleId='',stage='All',count=20,timed=false,minutes=25,shuffleQuestions=true}={}) {
    if(progress.active){
      modal('An unfinished session exists','Starting a new session will discard the current session navigation, but already locked answers stay saved. Unsubmitted answers will remain unsolved.',[
        {label:'Keep current',run:()=>{currentPage='run';render();}},
        {label:'Start new session',primary:true,run:()=>{progress.active=null;persistProgress();makeSession();}}
      ]);
      const makeSession=()=>startSession({mode,practiceType,moduleId,stage,count,timed,minutes,shuffleQuestions});
      return;
    }
    const makeSession=()=>{};
    const pool=remainingQuestionPool(mode==='practice'&&practiceType==='chapter'?'All':stage,mode==='practice'&&practiceType==='chapter'?moduleId:'');
    if(!pool.length){toast('No unsolved questions remain in this selection. Choose another chapter or review completed solutions.','error');return;}
    const picked=(shuffleQuestions?shuffle(pool):pool).slice(0,Math.min(Math.max(1,Number(count)||20),pool.length));
    const now=Date.now();
    progress.active={id:`S-${now}-${Math.random().toString(36).slice(2,7)}`,mode,practiceType,moduleId,stage,count:picked.length,qids:picked.map(q=>q.id),index:0,answers:{},checked:{},flagged:[],startedAt:now,endsAt:timed?now+Math.max(1,Number(minutes)||25)*60000:null,timed:!!timed,minutes:Math.max(1,Number(minutes)||25),title:mode==='mock'?`${stage==='All'?'Mixed':stage} mock · ${picked.length}Q`:practiceType==='chapter'?(moduleOf(moduleId)?.title||'Chapter practice'):'Mixed practice'};
    persistProgress(); currentPage='run'; $('#sidebar').classList.remove('open'); render();
    toast(`${picked.length} questions loaded. ${timed?'Timer is running.':'Untimed practice.'}`,'success');
  }

  function renderRunPage() {
    const s=progress.active;
    if(!s){currentPage='dashboard';return renderDashboard();}
    const q=getSessionQuestion(s);
    if(!q){return `<div class="empty-state"><h3>Session unavailable</h3><p>This saved session may refer to questions not found in the local bank.</p><button class="btn btn-primary" data-action="discard-session">Return to dashboard</button></div>`;}
    const m=moduleOf(q.m);
    const isMock=s.mode==='mock';
    const selected=s.answers[q.id]||'';
    const checked=s.checked[q.id]||null;
    const prevDisabled=s.index<=0;
    const nextDisabled=s.index>=s.qids.length-1;
    const solvedInActive=!!checked || !!progress.completed[q.id];
    const displayContext=settings.showContext!==false && q.g>=0 ? bank.contexts[q.g] : '';
    const timerDisplay=s.endsAt?`<div class="timer-chip" id="timerChip"><span>◷</span><span id="timerText">${formatRemaining(s.endsAt-Date.now())}</span></div>`:`<span class="tag">${isMock?'Mock mode':'Practice mode'}</span>`;
    const answeredCount=Object.keys(s.answers).length;
    const doneCount=isMock?answeredCount:Object.keys(s.checked).length;
    const percent=pct(isMock?answeredCount:Object.keys(s.checked).length,s.qids.length);
    return `<div class="quiz-topline"><button class="quiz-back" data-action="leave-session">← &nbsp; Leave session</button><div class="quiz-meta"><span class="tag ${isMock?'accent':'green'}">${isMock?'MOCK TEST':'PRACTICE'}</span>${timerDisplay}<button class="btn btn-sm btn-danger" data-action="finish-session">${isMock?'Submit mock':'Finish set'}</button></div></div>
      <div class="quiz-progress-wrap"><div class="tiny-progress"><span style="width:${pct(s.index+1,s.qids.length)}%"></span></div><small>Question ${s.index+1} of ${s.qids.length}</small><small>${isMock?`${answeredCount} answered`:`${Object.keys(s.checked).length} locked`}</small></div>
      <div class="quiz-layout"><section class="surface-card question-card"><div class="question-heading"><span class="question-number">QUESTION ${String(s.index+1).padStart(2,'0')} <span style="color:var(--subtle)">/ ${s.qids.length}</span></span><div class="question-heading-actions"><span class="tag">${esc(m?.stage||'Reasoning')}</span><button class="bookmark-btn ${progress.bookmarks.includes(q.id)?'saved':''}" data-action="toggle-bookmark" data-qid="${esc(q.id)}" title="Bookmark question">${progress.bookmarks.includes(q.id)?'★':'☆'}</button><button class="bookmark-btn ${s.flagged.includes(q.id)?'saved':''}" data-action="toggle-flag" data-qid="${esc(q.id)}" title="Flag for review">⚑</button></div></div>
        ${displayContext?`<div class="question-context"><div class="context-label">Shared directions / question set</div>${esc(displayContext)}</div>`:''}
        <p class="question-text">${esc(q.q)}</p>
        <div class="options-list">${q.o.map((opt,i)=>{const L=LETTERS[i];let cls='';if(selected===L)cls+=' selected';if(checked||isMock===false&&progress.completed[q.id]){if(L===q.a)cls+=' correct';if(selected===L&&L!==q.a)cls+=' wrong';}return `<button class="option-btn${cls}" data-action="choose-option" data-qid="${esc(q.id)}" data-letter="${L}" ${(!isMock&&solvedInActive)?'disabled':''}><span class="option-letter">${L}</span><span class="option-label">${esc(opt)}</span></button>`;}).join('')}</div>
        ${!isMock&&solvedInActive?renderFeedback(q,checked||progress.completed[q.id]):''}
        <div class="quiz-actions"><div class="quiz-actions-left"><button class="btn btn-outline" data-action="previous-question" ${prevDisabled?'disabled':''}>← Previous</button><button class="btn btn-outline" data-action="skip-question">Skip for now ↷</button></div><div class="quiz-actions-right">${isMock?`<button class="btn ${s.flagged.includes(q.id)?'btn-primary':''}" data-action="toggle-flag" data-qid="${esc(q.id)}">⚑ ${s.flagged.includes(q.id)?'Flagged':'Mark review'}</button>`:(!solvedInActive?`<button class="btn btn-primary" data-action="check-answer">Check & lock answer ✓</button>`:`<button class="btn btn-primary" data-action="next-question">${nextDisabled?'Finish set':'Next question →'}</button>`)}${isMock?`<button class="btn btn-primary" data-action="next-question">${nextDisabled?'Review & submit':'Next question →'}</button>`:''}</div></div>
      </section><aside class="surface-card question-nav-card"><div class="question-nav-head"><strong>Question palette</strong><small>${doneCount}/${s.qids.length}</small></div><div class="question-grid">${s.qids.map((id,i)=>{const completed=s.checked[id]||progress.completed[id];const ans=s.answers[id];return `<button class="${i===s.index?'active ':''}${isMock&&ans?'answered ':''}${!isMock&&completed?(completed.correct?'answered ':'done-incorrect '):''}${s.flagged.includes(id)?'flagged':''}" data-action="jump-question" data-index="${i}" title="Question ${i+1}">${i+1}</button>`;}).join('')}</div><div class="legend"><span><i></i> Not answered</span><span><i class="lg-green"></i> Answered</span><span><i class="lg-amber"></i> Flagged</span></div><div class="quiz-side-box"><strong>${esc(s.title)}</strong><p>${isMock?'Answers are graded only when you submit. Unanswered questions remain available for future practice.':'A submitted answer is permanently removed from the future practice pool. Skipped questions stay available.'}</p><button class="btn btn-sm" data-action="finish-session">${isMock?'Submit mock':'Finish set'}</button></div></aside></div>`;
  }

  function renderFeedback(q, record) {
    if(!record) return '';
    const right=record.answer===q.a;
    const chosen=record.answer||'';
    const m=moduleOf(q.m);
    let explanation=''; let title='Worked solution';
    if(q.e){explanation=q.e; title=q.k==='extra'?'Step-by-step solution':'Source explanation';}
    else if(q.sg>=0 && bank.solutionGroups[q.sg]){explanation=bank.solutionGroups[q.sg].text;title='Shared arrangement / worked solution';}
    else {
      explanation=`The imported answer key marks option ${q.a}. The extracted source text does not contain a clean, question-specific worked derivation, so one has not been invented.\n\nExam method: ${strategyNote(m)}\n\nOpen the original source PDF below for any diagram or arrangement detail that could not be preserved in the text extraction.`;
      title='Answer key + solving method';
    }
    return `<div class="answer-feedback ${right?'correct':'incorrect'}"><div class="feedback-head"><span class="symbol">${right?'✓':'!'}</span><span>${right?'Correct answer':'Not correct'} · Answer ${q.a}</span><span style="margin-left:auto" class="tag ${right?'green':'red'}">${right?'+1':'0'}</span></div><p><strong>Your answer:</strong> ${chosen?`${chosen}. ${esc(optionText(q,chosen))}`:'Not answered'}<br><strong>Correct answer:</strong> ${q.a}. ${esc(optionText(q,q.a))}</p><div class="explanation-box"><h4>${esc(title)}</h4><div class="explanation-steps">${esc(explanation)}</div>${q.k==='source'&&m?.url?`<div class="explanation-source"><a href="${esc(m.url)}" target="_blank" rel="noopener">Open original source PDF ↗</a></div>`:''}</div></div>`;
  }
  function strategyNote(m) {
    const t=((m?.title||'')+' '+(m?.category||'')).toLowerCase();
    if(t.includes('series'))return 'Write the sequence in order, calculate differences or alphabet positions, then test a consistent transformation against every term.';
    if(t.includes('inequality'))return 'Translate each sign literally and follow only relationships forced by the complete chain. Do not reverse a relationship unless the signs allow it.';
    if(t.includes('syllogism'))return 'Use only the statements given. Do not assume converses, existence, or overlap unless the statements require them.';
    if(t.includes('blood relation'))return 'Draw a compact family tree, mark gender only where stated, and trace the relationship from the reference person one generation at a time.';
    if(t.includes('seating'))return 'Fix the stated direction first, anchor a definite position, then add immediate-neighbour/opposite constraints before testing remaining cases.';
    if(t.includes('puzzle')||t.includes('floor')||t.includes('box'))return 'Translate each clue into a fixed order or position, build cases only when needed, and eliminate a case as soon as it contradicts a clue.';
    if(t.includes('coding'))return 'Compare the given word and code letter by letter, checking shifts, reversals, positions, or the stated conditional rule before applying it to the target.';
    if(t.includes('direction'))return 'Track each move on a north-east-south-west sketch. For shortest distance, combine perpendicular legs with the Pythagorean theorem.';
    if(t.includes('data sufficiency'))return 'Test each statement independently, then together if necessary. A statement is sufficient only if it determines one answer, not merely a possible answer.';
    if(t.includes('critical')||t.includes('logical'))return 'Separate the author’s conclusion from its evidence. Test whether each option strengthens, weakens, assumes, or directly follows from that link.';
    if(t.includes('word'))return 'Compare the same letter position across successive groups and check whether a fixed alphabet shift or position-wise pattern explains all of them.';
    return 'List each explicit condition, translate it into a constraint, and eliminate options that violate even one required condition. Do not add unstated assumptions.';
  }

  function formatRemaining(ms) { const total=Math.max(0,Math.ceil(ms/1000)); return `${String(Math.floor(total/60)).padStart(2,'0')}:${String(total%60).padStart(2,'0')}`; }
  function updateTimerText() {
    const s=progress.active; const timer=$('#timerText'); if(!s||!s.endsAt||!timer)return;
    const left=s.endsAt-Date.now(); timer.textContent=formatRemaining(left);
    const chip=$('#timerChip'); if(chip)chip.classList.toggle('warning',left<120000);
  }
  function questionAnswered(session,qid) { return !!(session?.answers?.[qid]); }
  function checkAnswer() {
    const s=progress.active; const q=getSessionQuestion(s); if(!s||!q)return;
    if(s.mode==='mock'){toast('In a mock test, select answers and submit the mock to see solutions.');return;}
    if(s.checked[q.id]||progress.completed[q.id]){toast('This question is already locked as solved.');return;}
    const a=s.answers[q.id]; if(!a){toast('Select an option before locking your answer.','error');return;}
    const record={answer:a,correct:a===q.a,solvedAt:Date.now(),mode:'practice',sessionId:s.id};
    s.checked[q.id]=record; progress.completed[q.id]=record;
    const dk=dateKey(); progress.daily[dk]=(progress.daily[dk]||0)+1;
    persistProgress(); playAnswerSound(record.correct); render();
  }
  function playAnswerSound(correct) {
    if(!settings.sound)return;
    try{const ctx=new (window.AudioContext||window.webkitAudioContext)();const osc=ctx.createOscillator();const gain=ctx.createGain();osc.frequency.value=correct?740:220;gain.gain.value=.035;osc.connect(gain);gain.connect(ctx.destination);osc.start();osc.stop(ctx.currentTime+.12);osc.onended=()=>ctx.close();}catch{/* no audio device */}
  }
  function goQuestion(index) {
    const s=progress.active; if(!s)return;
    s.index=Math.max(0,Math.min(s.qids.length-1,index));persistProgress();render();
  }
  function skipQuestion() {
    const s=progress.active; if(!s)return;
    if(s.index<s.qids.length-1){s.index++;persistProgress();render();}
    else finishSession('end');
  }
  function toggleFlag(qid) {
    const s=progress.active;
    if(s){const arr=s.flagged||[];s.flagged=arr.includes(qid)?arr.filter(x=>x!==qid):[...arr,qid];persistProgress();render();return;}
  }
  function toggleBookmark(qid) {
    if(progress.bookmarks.includes(qid)) progress.bookmarks=progress.bookmarks.filter(x=>x!==qid);
    else progress.bookmarks.push(qid);
    persistProgress();render();toast(progress.bookmarks.includes(qid)?'Question bookmarked.':'Bookmark removed.','success');
  }
  function finishSession(reason='manual') {
    const s=progress.active;if(!s)return;
    if(s.mode==='mock'){
      s.qids.forEach(id=>{
        const a=s.answers[id]; if(a && !progress.completed[id]){
          const q=questionOf(id); const record={answer:a,correct:a===q.a,solvedAt:Date.now(),mode:'mock',sessionId:s.id};
          progress.completed[id]=record;
          const dk=dateKey();progress.daily[dk]=(progress.daily[dk]||0)+1;
        }
      });
    }
    const records=s.qids.map(id=>{const checked=s.checked[id]||null;return {id,q:questionOf(id),answer:s.mode==='mock'?(s.answers[id]||''):(checked?.answer||''),checked,completed:progress.completed[id]||null};});
    const answered=records.filter(r=>r.answer || r.checked).length;
    const correct=records.filter(r=>(r.checked?.correct ?? (r.answer && r.q && r.answer===r.q.a))).length;
    const wrong=records.filter(r=>(r.answer||r.checked) && !(r.checked?.correct ?? (r.answer===r.q?.a))).length;
    const result={id:s.id,mode:s.mode,practiceType:s.practiceType,chapterId:s.moduleId,stage:s.stage,title:s.title,count:s.qids.length,answered,correct,wrong,accuracy:pct(correct,answered),startedAt:s.startedAt,endedAt:Date.now(),durationSeconds:Math.round((Date.now()-s.startedAt)/1000),reason,records:records.map(r=>({id:r.id,answer:r.answer||r.checked?.answer||'',correct:r.checked?.correct ?? (r.answer && r.q ? r.answer===r.q.a : null)}))};
    progress.sessions.unshift(result);progress.sessions=progress.sessions.slice(0,80);progress.lastResult=result;progress.active=null;persistProgress();currentPage='result';render();
  }

  function renderResultPage() {
    const r=progress.lastResult;
    if(!r)return `<div class="empty-state"><div class="empty-icon">◉</div><h3>No result to show</h3><p>Complete a practice set or mock to see a detailed analysis.</p><button class="btn btn-primary" data-action="go-page" data-page="practice">Start practice</button></div>`;
    const score=pct(r.correct,r.answered);
    const records=(r.records||[]).map(x=>({ ...x,q:questionOf(x.id) })).filter(x=>x.q);
    const answerSummary=records.map((x,i)=>{const q=x.q;const answered=!!x.answer;const correct=x.correct===true;return `<article class="review-item"><div class="review-item-head"><strong>Q${i+1} · ${esc(moduleOf(q.m)?.title||'Reasoning')}</strong><span class="tag ${!answered?'':correct?'green':'red'}">${!answered?'Unanswered':correct?'Correct':'Incorrect'}</span></div><p>${esc(q.q)}</p><div class="review-item-foot"><span>Your answer: ${answered?`${x.answer}. ${esc(optionText(q,x.answer))}`:'—'}</span><span>·</span><span>Correct: ${q.a}. ${esc(optionText(q,q.a))}</span></div><details><summary>View solution</summary><p>${esc(q.e || (q.sg>=0?bank.solutionGroups[q.sg]?.text:'No worked solution was separately available in the extracted source text. '+strategyNote(moduleOf(q.m))))}</p>${moduleOf(q.m)?.url?`<p><a href="${esc(moduleOf(q.m).url)}" target="_blank" rel="noopener">Open original source ↗</a></p>`:''}</details></article>`;}).join('');
    return `<div class="page-heading"><div><div class="eyebrow">SESSION COMPLETE</div><h1>Performance report</h1><p>${esc(r.title)} · ${new Date(r.startedAt).toLocaleString()} · ${timeLabel(r.durationSeconds)} elapsed</p></div><div class="heading-actions"><button class="btn" data-action="go-page" data-page="practice">New practice</button><button class="btn btn-primary" data-action="go-page" data-page="mocks">New mock →</button></div></div>
      <section class="results-hero"><div class="score-ring" style="--score:${score*3.6}deg"><div><strong>${score}%</strong><span>accuracy</span></div></div><div class="results-copy"><span class="tag ${r.mode==='mock'?'accent':'green'}">${r.mode==='mock'?'MOCK TEST':'PRACTICE SET'}</span><h2>${score>=80?'Strong work. Keep the standard.':score>=60?'Good base. Review the misses.':'Review mistakes, then retest.'}</h2><p>${r.answered} of ${r.count} questions answered. ${r.mode==='mock'?'Answers submitted in this mock are now saved as solved and will not appear in future practice.':'Questions you locked are saved as solved; skipped/unsubmitted questions remain eligible for another set.'}</p><div class="results-kpis"><div><strong>${r.correct}</strong><span>Correct</span></div><div><strong>${r.wrong}</strong><span>Incorrect</span></div><div><strong>${r.count-r.answered}</strong><span>Unanswered</span></div><div><strong>${timeLabel(r.durationSeconds)}</strong><span>Time used</span></div></div></div></section>
      <div class="section-head"><div><h2 class="section-title">Question-by-question review</h2><p class="section-subtitle">Read the explanation before starting another set.</p></div><button class="btn btn-sm" data-action="export-result">Export this result ↗</button></div>
      <div class="result-review-list">${answerSummary || '<div class="empty-state"><p>No questions in this result could be loaded.</p></div>'}</div>`;
  }

  function renderReviewPage() {
    const completed=Object.entries(progress.completed).map(([id,record])=>({id,record,q:questionOf(id)})).filter(x=>x.q).sort((a,b)=>(b.record.solvedAt||0)-(a.record.solvedAt||0));
    const filtered=completed.filter(x=>reviewFilter==='all'||(reviewFilter==='wrong'&&!x.record.correct)||(reviewFilter==='correct'&&x.record.correct)).filter(x=>!reviewSearch||`${x.q.q} ${moduleOf(x.q.m)?.title||''}`.toLowerCase().includes(reviewSearch.toLowerCase()));
    const c=allQuestionCounts();
    return `<div class="page-heading"><div><div class="eyebrow">REVISION ZONE</div><h1>Solution review</h1><p>Every submitted answer is saved here with its result. This is a revision archive, not a new practice pool; reviewing a solved item does not unlock it.</p></div><span class="tag">${fmt(completed.length)} saved attempts</span></div>
      <div class="review-list-grid"><section><div class="review-toolbar"><input class="input-control" id="reviewSearch" value="${esc(reviewSearch)}" placeholder="Search completed questions…"><select class="select-control" id="reviewFilter"><option value="all" ${reviewFilter==='all'?'selected':''}>All attempts</option><option value="wrong" ${reviewFilter==='wrong'?'selected':''}>Incorrect only</option><option value="correct" ${reviewFilter==='correct'?'selected':''}>Correct only</option></select></div>
      <div class="result-review-list">${filtered.slice(0,100).map((x,i)=>{const m=moduleOf(x.q.m);const r=x.record;const explain=x.q.e || (x.q.sg>=0?bank.solutionGroups[x.q.sg]?.text:'No clean worked solution was extracted from the source bank. '+strategyNote(m));return `<article class="review-item"><div class="review-item-head"><strong>${esc(m?.id||'')} · ${esc(m?.title||'Reasoning')} · Q${x.q.n}</strong><span class="tag ${r.correct?'green':'red'}">${r.correct?'Correct':'Incorrect'}</span></div><p>${esc(x.q.q)}</p><div class="review-item-foot"><span>Your answer: ${esc(r.answer||'—')} · ${esc(optionText(x.q,r.answer))}</span><span>·</span><span>${new Date(r.solvedAt||Date.now()).toLocaleDateString()}</span><span>·</span><button class="btn btn-sm btn-quiet" data-action="toggle-bookmark" data-qid="${esc(x.id)}">${progress.bookmarks.includes(x.id)?'★ Saved':'☆ Bookmark'}</button></div><details><summary>Show answer and explanation</summary><div class="divider"></div><p><strong>Correct answer:</strong> ${x.q.a}. ${esc(optionText(x.q,x.q.a))}</p><p>${esc(explain)}</p>${m?.url?`<p><a href="${esc(m.url)}" target="_blank" rel="noopener">Open original source PDF ↗</a></p>`:''}</details></article>`;}).join('') || `<div class="empty-state"><div class="empty-icon">▤</div><h3>${completed.length?'No results match this filter':'Your review archive is empty'}</h3><p>${completed.length?'Change the search or filter.':'Lock an answer in practice or submit a mock and the question plus solution will appear here.'}</p><button class="btn btn-primary" data-action="go-page" data-page="practice">Go to practice</button></div>`}</div>${filtered.length>100?`<p class="small muted">Showing the latest 100 matches. Export progress for a full backup.</p>`:''}</section>
      <aside class="surface-card review-sidebar-stats"><div class="review-stat"><span>Questions solved</span><strong>${fmt(c.done)}</strong></div><div class="review-stat"><span>Correct</span><strong style="color:var(--green)">${fmt(c.correct)}</strong></div><div class="review-stat"><span>Incorrect</span><strong style="color:var(--red)">${fmt(c.wrong)}</strong></div><div class="review-stat"><span>Accuracy</span><strong>${c.accuracy}%</strong></div><div class="divider"></div><p class="small muted" style="line-height:1.7;margin:0">Solved questions remain locked even when you read their solutions. Use bookmarks to create a short revision list without affecting the non-repeat rule.</p><button class="btn" data-action="export-progress">Export progress backup ↗</button></aside></div>`;
  }

  function renderBookmarksPage() {
    const items=progress.bookmarks.map(id=>({id,q:questionOf(id)})).filter(x=>x.q);
    return `<div class="page-heading"><div><div class="eyebrow">SAVED FOR REVISION</div><h1>Bookmarks</h1><p>Save questions to revisit their statements, answers and source explanations. A bookmark does not mark a question solved or change its eligibility.</p></div><span class="tag">${items.length} saved</span></div>
      ${items.length?`<div class="bookmarks-grid">${items.map(({id,q})=>{const m=moduleOf(q.m);const r=progress.completed[id];return `<article class="bookmark-card"><div class="review-item-head"><span class="tag">${esc(q.m)}</span><button class="bookmark-btn saved" data-action="toggle-bookmark" data-qid="${esc(id)}" title="Remove bookmark">★</button></div><h3>${esc(q.q)}</h3><p>${esc(m?.title||'Reasoning')} · ${r?(r.correct?'Solved correctly':'Solved incorrectly'):'Not solved yet'}</p><div class="bookmark-actions"><button class="btn btn-sm" data-action="show-question" data-qid="${esc(id)}">Open details</button>${m?.url?`<a class="btn btn-sm" href="${esc(m.url)}" target="_blank" rel="noopener">Source PDF ↗</a>`:''}</div></article>`;}).join('')}</div>`:`<div class="surface-card empty-state"><div class="empty-icon">☆</div><h3>No bookmarked questions yet</h3><p>Use the star button during a session to save questions for revision. Bookmarks are stored locally on this browser.</p><button class="btn btn-primary" data-action="go-page" data-page="practice">Find questions</button></div>`}`;
  }

  function renderAnalyticsPage() {
    const c=allQuestionCounts();
    const days=[];for(let i=13;i>=0;i--){const d=new Date();d.setDate(d.getDate()-i);const key=dateKey(d.getTime());days.push({key,val:progress.daily[key]||0,label:d.toLocaleDateString(undefined,{day:'numeric',month:'short'})});}
    const max=Math.max(5,...days.map(x=>x.val));
    const modules=bank.modules.map(m=>({...m,stat:statusForModule(m)})).filter(m=>m.stat.solved>0).sort((a,b)=>b.stat.percent-a.stat.percent).slice(0,8);
    const recent=progress.sessions.slice(0,10);
    return `<div class="page-heading"><div><div class="eyebrow">MEASURE WHAT IMPROVES</div><h1>Performance analytics</h1><p>Completion, accuracy and question volume are computed from the answers you have locked on this device.</p></div><button class="btn" data-action="export-progress">Export data ↗</button></div>
      <div class="stats-grid"><div class="stat-card"><div class="stat-top"><span class="stat-label">Completed</span><span class="stat-icon">✓</span></div><div class="stat-value">${fmt(c.done)}</div><div class="tiny-progress"><span style="width:${pct(c.done,c.total)}%"></span></div><div class="stat-foot" style="margin-top:8px">${pct(c.done,c.total)}% of the bank</div></div><div class="stat-card"><div class="stat-top"><span class="stat-label">Accuracy</span><span class="stat-icon">◉</span></div><div class="stat-value">${c.accuracy}%</div><div class="stat-foot">${c.correct} right from ${c.done} locked</div></div><div class="stat-card"><div class="stat-top"><span class="stat-label">Sessions</span><span class="stat-icon">◷</span></div><div class="stat-value">${progress.sessions.length}</div><div class="stat-foot">Practice + mock sessions</div></div><div class="stat-card"><div class="stat-top"><span class="stat-label">Bookmarks</span><span class="stat-icon">☆</span></div><div class="stat-value">${progress.bookmarks.length}</div><div class="stat-foot">Saved for revision</div></div></div>
      <div class="analytics-grid"><section class="surface-card"><div class="section-head"><div><h2 class="section-title">Daily question volume</h2><p class="section-subtitle">Last 14 days · locked answers</p></div></div><div class="bar-chart">${days.map(d=>`<div class="bar-column"><span class="bar-value">${d.val||''}</span><div class="bar" style="height:${Math.max(3,d.val/max*128)}px"></div><small>${esc(d.label)}</small></div>`).join('')}</div></section><section class="surface-card"><div class="section-head"><div><h2 class="section-title">Answer quality</h2><p class="section-subtitle">Across all submitted questions</p></div></div><div style="display:flex;align-items:center;justify-content:center;padding:12px 0"><div class="score-ring" style="--score:${c.accuracy*3.6}deg"><div><strong>${c.accuracy}%</strong><span>accuracy</span></div></div></div><div class="divider"></div><div class="review-stat"><span>Correct answers</span><strong style="color:var(--green)">${fmt(c.correct)}</strong></div><div class="review-stat" style="margin-top:10px"><span>Incorrect answers</span><strong style="color:var(--red)">${fmt(c.wrong)}</strong></div><div class="review-stat" style="margin-top:10px"><span>Not yet attempted</span><strong>${fmt(c.remaining)}</strong></div></section></div>
      <div class="analytics-grid"><section class="surface-card"><div class="section-head"><div><h2 class="section-title">Chapter completion</h2><p class="section-subtitle">Your most advanced active chapters.</p></div><button class="btn btn-sm btn-quiet" data-action="go-page" data-page="practice">Browse all</button></div><div class="topic-progress-list">${modules.length?modules.map(m=>`<div class="topic-progress-row"><div class="topic-progress-head"><strong>${esc(m.id)} · ${esc(m.title)}</strong><span>${m.stat.solved}/${m.stat.total} · ${m.stat.percent}%</span></div><div class="tiny-progress"><span style="width:${m.stat.percent}%"></span></div></div>`).join(''):'<p class="small muted">Chapter progress will appear after you solve questions.</p>'}</div></section><section class="surface-card"><div class="section-head"><div><h2 class="section-title">Recent session scores</h2><p class="section-subtitle">Latest completed sets.</p></div></div>${recent.length?`<div class="topic-progress-list">${recent.map(s=>`<div class="topic-progress-row"><div class="topic-progress-head"><strong>${esc(s.title||'Reasoning session')}</strong><span>${s.correct}/${s.answered} · ${s.accuracy}%</span></div><div class="tiny-progress"><span style="width:${s.accuracy}%"></span></div></div>`).join('')}</div>`:'<p class="small muted">Complete a session to generate score history.</p>'}</section></div>`;
  }

  function renderSettingsPage() {
    const c=allQuestionCounts();
    let used=0;try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);used+=(k?.length||0)+(localStorage.getItem(k)?.length||0);}}catch{}
    const mb=used*2/1024/1024;
    return `<div class="page-heading"><div><div class="eyebrow">PERSONALISE THE WORKSPACE</div><h1>Settings & backup</h1><p>Theme, defaults and performance data are saved in this browser. Your question bank is bundled locally and installed once; practice never requires a login or a network request.</p></div><span class="tag green">LOCAL STORAGE ON</span></div>
      <div class="settings-layout"><section class="surface-card">
        <div class="settings-section"><h3>Appearance</h3><p>Choose the interface contrast and reading size.</p><div class="setting-row"><div class="setting-copy"><strong>Dark mode</strong><small>Use the low-glare dark interface across every page.</small></div><label class="switch"><input type="checkbox" data-setting="theme" ${settings.theme==='dark'?'checked':''}><span></span></label></div><div class="setting-row"><div class="setting-copy"><strong>Reading size</strong><small>Adjust question and interface text.</small></div><select class="select-control" data-setting="fontScale"><option value="0.92" ${settings.fontScale===0.92?'selected':''}>Compact</option><option value="1" ${settings.fontScale===1?'selected':''}>Default</option><option value="1.08" ${settings.fontScale===1.08?'selected':''}>Large</option><option value="1.16" ${settings.fontScale===1.16?'selected':''}>Extra large</option></select></div><div class="setting-row"><div class="setting-copy"><strong>Show shared question directions</strong><small>Display the common series, passage or puzzle conditions above each question.</small></div><label class="switch"><input type="checkbox" data-setting="showContext" ${settings.showContext?'checked':''}><span></span></label></div></div>
        <div class="settings-section"><h3>Practice defaults</h3><p>These values pre-fill the practice builder and are saved automatically.</p><div class="setting-row"><div class="setting-copy"><strong>Default practice mode</strong><small>Choose the page opened when you go to Practice.</small></div><select class="select-control" data-setting="defaultMode"><option value="chapter" ${settings.defaultMode==='chapter'?'selected':''}>Chapter-wise</option><option value="mixed" ${settings.defaultMode==='mixed'?'selected':''}>Mixed practice</option></select></div><div class="setting-row"><div class="setting-copy"><strong>Questions per practice set</strong><small>Used as the default question count in the practice builder.</small></div><select class="select-control" data-setting="practiceCount">${[5,10,15,20,25,35,50,75,100].map(n=>`<option value="${n}" ${Number(settings.practiceCount)===n?'selected':''}>${n}</option>`).join('')}</select></div><div class="setting-row"><div class="setting-copy"><strong>Default mock size</strong><small>Used by custom mock setup.</small></div><select class="select-control" data-setting="mockCount">${[10,20,35,50,75,100].map(n=>`<option value="${n}" ${Number(settings.mockCount)===n?'selected':''}>${n} questions</option>`).join('')}</select></div><div class="setting-row"><div class="setting-copy"><strong>Default mock time</strong><small>Custom mock countdown length.</small></div><select class="select-control" data-setting="mockMinutes">${[10,15,20,25,30,45,60,90].map(n=>`<option value="${n}" ${Number(settings.mockMinutes)===n?'selected':''}>${n} minutes</option>`).join('')}</select></div><div class="setting-row"><div class="setting-copy"><strong>Shuffle new sessions</strong><small>Randomise the order when you start a new session.</small></div><label class="switch"><input type="checkbox" data-setting="shuffleQuestions" ${settings.shuffleQuestions?'checked':''}><span></span></label></div><div class="setting-row"><div class="setting-copy"><strong>Answer feedback sound</strong><small>Play a short tone after you lock a practice answer.</small></div><label class="switch"><input type="checkbox" data-setting="sound" ${settings.sound?'checked':''}><span></span></label></div></div>
        <div class="settings-section"><h3>Question library</h3><p>The bank is installed into local storage from the bundled file once. All chapter data and available source explanations stay on this device.</p><div class="review-stat"><span>Modules</span><strong>${bank.modules.length}</strong></div><div class="review-stat" style="margin-top:10px"><span>Questions in library</span><strong>${fmt(bank.questions.length)}</strong></div><div class="review-stat" style="margin-top:10px"><span>Questions solved and locked</span><strong>${fmt(c.done)}</strong></div><div class="storage-meter"><span style="width:${Math.min(100,mb/5*100)}%"></span></div><div class="small muted">Approximate local storage used: ${mb.toFixed(2)} MB (browser-reported estimate across this app’s keys).</div><div class="backup-actions" style="margin-top:14px"><button class="btn" data-action="download-bank">Download question bank JSON ↗</button><button class="btn" data-action="reinstall-bank">Reinstall bank file</button></div></div>
        <div class="settings-section"><h3>Progress backup</h3><p>Export a backup before switching devices or clearing browser data. The file includes solved IDs, answer records, bookmarks, settings and session summaries.</p><div class="backup-actions"><button class="btn btn-primary" data-action="export-progress">Export progress backup ↓</button><button class="btn" data-action="import-progress">Import backup ↑</button><button class="btn" data-action="export-csv">Export solved answers CSV</button></div><div class="notice-box" style="margin-top:15px"><strong>Non-repeat rule:</strong> a submitted answer is permanently marked solved in this local progress record. The app will not offer it in new practice or mock sessions. A backup is the only way to move the record to another browser/device.</div></div>
      </section><aside class="surface-card settings-sidebar"><div class="icon-tile" style="width:45px;height:45px;font-size:20px;margin-bottom:13px">♧</div><h3 style="font-size:14px;margin:0 0 8px">Local-first by design</h3><p class="small muted" style="line-height:1.8">There is no account, server or API dependency. The included bank is saved locally on first launch; settings and progress write to storage as you practise.</p><div class="divider"></div><div class="review-stat"><span>Storage scope</span><strong>This browser</strong></div><div class="review-stat" style="margin-top:11px"><span>Question repeats</span><strong style="color:var(--green)">Disabled</strong></div><div class="review-stat" style="margin-top:11px"><span>Offline after install</span><strong>Yes*</strong></div><p class="tiny muted" style="line-height:1.7;margin-top:15px">*For browser offline caching, run from localhost or HTTPS. Opening index.html directly also includes the full question bank, but service-worker caching may be unavailable.</p><button class="btn btn-danger" style="width:100%;margin-top:10px" data-action="clear-progress">Clear progress…</button></aside></div>`;
  }

  function handlePageAction(action, btn) {
    const s=progress.active;
    switch(action){
      case 'go-page': goPage(btn.dataset.page); break;
      case 'quick-start': practiceMode=settings.defaultMode||'chapter'; selectedModuleId=selectedModuleId||bank.modules[0].id; goPage('practice'); break;
      case 'set-mode': practiceMode=btn.dataset.mode||'chapter'; settings.defaultMode=practiceMode; persistSettings(); goPage('practice'); break;
      case 'practice-mode': practiceMode=btn.dataset.mode||'chapter'; settings.defaultMode=practiceMode; persistSettings(); render(); break;
      case 'select-chapter': selectedModuleId=btn.dataset.mid; render(); break;
      case 'open-chapter': selectedModuleId=btn.dataset.mid; practiceMode='chapter'; goPage('practice'); break;
      case 'start-practice': {
        const count=Number($('#practiceCount')?.value||settings.practiceCount);
        const timed=!!$('#practiceTimer')?.checked;
        const minutes=Number($('#practiceMinutes')?.value||settings.practiceMinutes);
        settings.practiceCount=count;settings.practiceTimer=timed;settings.practiceMinutes=minutes;settings.shuffleQuestions=!!$('#practiceShuffle')?.checked;
        const runStage=$('#practiceRunStage')?.value||practiceStage||'All';
        practiceStage=$('#practiceStage')?.value||practiceStage;settings.stageFilter=practiceStage;
        persistSettings();
        startSession({mode:'practice',practiceType:practiceMode,moduleId:practiceMode==='chapter'?selectedModuleId:'',stage:practiceMode==='mixed'?runStage:'All',count,timed,minutes,shuffleQuestions:settings.shuffleQuestions});break;
      }
      case 'start-mock': startSession({mode:'mock',practiceType:'mixed',moduleId:'',stage:btn.dataset.stage||'All',count:Number(btn.dataset.count||settings.mockCount),timed:true,minutes:Number(btn.dataset.minutes||settings.mockMinutes),shuffleQuestions:true});break;
      case 'custom-mock': openCustomMock(); break;
      case 'resume-session': currentPage='run';render();break;
      case 'leave-session': modal('Leave this session?','The session will be saved in this browser and can be resumed later. Answers already submitted in practice remain locked; unsubmitted selections are preserved.',[{label:'Stay here',run:()=>{}},{label:'Go to dashboard',primary:true,run:()=>{currentPage='dashboard';render();}}]);break;
      case 'discard-session': progress.active=null;persistProgress();goPage('dashboard');break;
      case 'choose-option': if(s){const q=getSessionQuestion(s);if(!q||q.id!==btn.dataset.qid)return;if(s.mode!=='mock'&&(s.checked[q.id]||progress.completed[q.id]))return;s.answers[q.id]=btn.dataset.letter;persistProgress();render();}break;
      case 'check-answer': checkAnswer();break;
      case 'previous-question': if(s)goQuestion(s.index-1);break;
      case 'next-question': if(s){if(s.index<s.qids.length-1)goQuestion(s.index+1);else if(s.mode==='mock')modal('Submit this mock?','You are at the last question. Submit to grade all selected answers and save them as solved. Unanswered questions will remain available.',[{label:'Continue reviewing',run:()=>{}},{label:'Submit mock',primary:true,run:()=>finishSession('manual')}]);else finishSession('end');}break;
      case 'skip-question': skipQuestion();break;
      case 'jump-question': goQuestion(Number(btn.dataset.index||0));break;
      case 'toggle-flag': if(s)toggleFlag(btn.dataset.qid || getSessionQuestion(s)?.id);break;
      case 'toggle-bookmark': toggleBookmark(btn.dataset.qid);break;
      case 'finish-session': {
        if(!s)return;
        if(s.mode==='mock')modal('Submit mock test?','Selected answers will be graded and permanently locked from future practice. Questions left blank will not be marked solved.',[{label:'Keep working',run:()=>{}},{label:'Submit & see result',primary:true,run:()=>finishSession('manual')}]);
        else modal('Finish this practice set?','Answers already checked remain locked. Any skipped or unchecked question stays eligible for future practice.',[{label:'Keep practising',run:()=>{}},{label:'Finish set',primary:true,run:()=>finishSession('manual')}]);break;
      }
      case 'show-question': openQuestionDetail(btn.dataset.qid);break;
      case 'export-progress': exportProgress();break;
      case 'export-result': exportResult();break;
      case 'export-csv': exportCSV();break;
      case 'download-bank': downloadFile('champions-reasoning-question-bank.json',JSON.stringify(bank),'application/json');toast('Question bank JSON downloaded.','success');break;
      case 'import-progress': $('#restoreFile').click();break;
      case 'reinstall-bank': modal('Reinstall question bank?','This refreshes the bundled question bank in local storage. Your solved answers, bookmarks, settings and sessions are kept.',[{label:'Cancel',run:()=>{}},{label:'Reinstall bank',primary:true,run:()=>{try{localStorage.setItem(KEYS.bank,JSON.stringify(window.REASONING_BANK));bank=window.REASONING_BANK;toast('Question bank reinstalled. Progress was preserved.','success');render();}catch(e){toast('Could not reinstall the bank: storage may be full.','error');}}}]);break;
      case 'clear-progress': modal('Clear local progress?','This is the only action that allows already-solved questions to appear in new practice again. Export a backup first if you may need the current records.',[{label:'Cancel',run:()=>{}},{label:'Clear all progress',danger:true,run:()=>{progress=blankProgress();persistProgress();toast('Local progress cleared. The question bank was preserved.','success');goPage('dashboard');}}]);break;
      case 'filter-review': reviewFilter=btn.dataset.filter;render();break;
    }
  }

  function openCustomMock() {
    const root=$('#modalRoot');
    root.innerHTML=`<div class="modal-backdrop"><section class="modal" role="dialog" aria-modal="true" aria-label="Configure custom mock"><h2>Configure a custom mock</h2><p>Choose the stage, question count and time limit. Only unsolved questions are eligible.</p><div class="form-grid"><div class="form-field"><label>Exam stage</label><select class="select-control" id="customStage"><option>All</option><option>Prelims</option><option>Mains</option></select></div><div class="form-field"><label>Questions</label><select class="select-control" id="customCount">${[10,20,35,50,75,100].map(n=>`<option value="${n}" ${Number(settings.mockCount)===n?'selected':''}>${n}</option>`).join('')}</select></div><div class="form-field"><label>Time limit (minutes)</label><select class="select-control" id="customMinutes">${[10,15,20,25,30,45,60,90].map(n=>`<option value="${n}" ${Number(settings.mockMinutes)===n?'selected':''}>${n}</option>`).join('')}</select></div></div><div class="modal-actions"><button class="btn" data-modal-action="cancel">Cancel</button><button class="btn btn-primary" data-modal-action="start">Start mock →</button></div></section></div>`;
    root.onclick=e=>{if(e.target.classList.contains('modal-backdrop')||e.target.closest('[data-modal-action="cancel"]')){root.innerHTML='';return;}if(e.target.closest('[data-modal-action="start"]')){const stage=$('#customStage',root).value,count=Number($('#customCount',root).value),minutes=Number($('#customMinutes',root).value);root.innerHTML='';settings.mockCount=count;settings.mockMinutes=minutes;persistSettings();startSession({mode:'mock',stage,count,timed:true,minutes,shuffleQuestions:true});}};
  }
  function openQuestionDetail(qid) {
    const q=questionOf(qid);if(!q)return;
    const m=moduleOf(q.m);const rec=progress.completed[qid];
    const exp=q.e || (q.sg>=0?bank.solutionGroups[q.sg]?.text:'The extracted source does not contain a clean worked solution for this item. '+strategyNote(m));
    const root=$('#modalRoot');root.innerHTML=`<div class="modal-backdrop"><section class="modal" role="dialog" aria-modal="true" aria-label="Question details"><div class="review-item-head"><span class="tag">${esc(q.m)} · Q${q.n}</span><button class="icon-btn" data-modal-close>×</button></div><h2 style="margin-top:12px">${esc(q.q)}</h2><p><strong>Correct option:</strong> ${q.a}. ${esc(optionText(q,q.a))}<br>${rec?`<strong>Your answer:</strong> ${esc(rec.answer)} · ${rec.correct?'Correct':'Incorrect'}`:'Not solved yet'}</p><div class="question-context">${q.o.map((o,i)=>`<div style="margin:4px 0"><strong>${LETTERS[i]}.</strong> ${esc(o)}</div>`).join('')}</div><h3 style="font-size:12px">Solution</h3><p style="white-space:pre-wrap">${esc(exp)}</p>${m?.url?`<a href="${esc(m.url)}" target="_blank" rel="noopener">Open source PDF ↗</a>`:''}<div class="modal-actions" style="margin-top:18px"><button class="btn" data-modal-close>Close</button><button class="btn btn-primary" data-modal-bookmark="${esc(qid)}">${progress.bookmarks.includes(qid)?'★ Bookmarked':'☆ Bookmark'}</button></div></section></div>`;
    root.onclick=e=>{if(e.target.classList.contains('modal-backdrop')||e.target.closest('[data-modal-close]')){root.innerHTML='';return;}const bm=e.target.closest('[data-modal-bookmark]');if(bm){const id=bm.dataset.modalBookmark;if(progress.bookmarks.includes(id))progress.bookmarks=progress.bookmarks.filter(x=>x!==id);else progress.bookmarks.push(id);persistProgress();root.innerHTML='';render();}};
  }

  function exportProgress() {
    const backup={app:'Champions Reasoning Arena',appVersion:APP_VERSION,exportedAt:new Date().toISOString(),settings,progress};
    downloadFile(`reasoning-progress-${dateKey()}.json`,JSON.stringify(backup,null,2));toast('Progress backup downloaded.','success');
  }
  function exportResult() {
    if(!progress.lastResult)return;
    const r=progress.lastResult;
    const expanded={...r,questions:(r.records||[]).map(x=>{const q=questionOf(x.id);return q?{id:q.id,module:moduleOf(q.m)?.title,question:q.q,options:q.o,correctAnswer:q.a,selectedAnswer:x.answer,correct:x.correct,explanation:q.e|| (q.sg>=0?bank.solutionGroups[q.sg]?.text:'')}:x;})};
    downloadFile(`reasoning-result-${dateKey()}.json`,JSON.stringify(expanded,null,2));toast('Session result downloaded.','success');
  }
  function exportCSV() {
    const rows=[['Question ID','Module','Question','Your answer','Correct answer','Correct?','Solved at']];
    for(const [id,r] of Object.entries(progress.completed)){const q=questionOf(id);if(!q)continue;const m=moduleOf(q.m);rows.push([id,`${m?.id||''} ${m?.title||''}`,q.q,r.answer,q.a,r.correct?'Yes':'No',new Date(r.solvedAt||0).toISOString()]);}
    const csv=rows.map(row=>row.map(v=>`"${String(v??'').replace(/"/g,'""')}"`).join(',')).join('\r\n');downloadFile(`reasoning-solved-questions-${dateKey()}.csv`,csv,'text/csv;charset=utf-8');toast('Solved-answer CSV downloaded.','success');
  }
  function importProgressFile(file) {
    const reader=new FileReader();reader.onload=()=>{
      const data=safeParse(reader.result,null);if(!data||data.app!=='Champions Reasoning Arena'||!data.progress||!data.settings){toast('This backup file is not recognised.','error');return;}
      modal('Restore this backup?','The backup will replace the current progress and settings on this browser. Questions that are not in the bundled bank will be ignored by the interface.',[{label:'Cancel',run:()=>{}},{label:'Restore backup',primary:true,run:()=>{progress={...blankProgress(),...data.progress};settings={...DEFAULT_SETTINGS,...data.settings};persistProgress();persistSettings();currentPage='dashboard';render();toast('Backup restored.','success');}}]);
    };reader.onerror=()=>toast('The backup file could not be read.','error');reader.readAsText(file);
  }

  function attachEvents() {
    document.addEventListener('click',e=>{
      const nav=e.target.closest('[data-page]');if(nav && nav.classList.contains('nav-item')){goPage(nav.dataset.page);return;}
      const action=e.target.closest('[data-action]');if(action){handlePageAction(action.dataset.action,action);return;}
      const globalLink=e.target.closest('[data-page]');if(globalLink && globalLink.dataset.page){goPage(globalLink.dataset.page);}
    });
    pageContent.addEventListener('input',e=>{
      if(e.target.id==='chapterSearch'){chapterSearch=e.target.value;const pos=e.target.selectionStart;const value=e.target.value;render();const n=$('#chapterSearch');if(n){n.focus();n.setSelectionRange(pos,pos);}}
      if(e.target.id==='reviewSearch'){reviewSearch=e.target.value;const pos=e.target.selectionStart;const value=e.target.value;renderReviewSearch();const n=$('#reviewSearch');if(n){n.focus();n.setSelectionRange(pos,pos);}}
    });
    pageContent.addEventListener('change',e=>{
      const el=e.target;
      if(el.id==='practiceStage'){practiceStage=el.value;settings.stageFilter=practiceStage;persistSettings();render();}
      if(el.id==='practiceRunStage'){practiceStage=el.value;}
      if(el.id==='practiceCount'){settings.practiceCount=Number(el.value);persistSettings();}
      if(el.id==='practiceTimer'){settings.practiceTimer=el.checked;persistSettings();const w=$('#practiceMinutesWrap');if(w)w.style.display=el.checked?'':'none';}
      if(el.id==='practiceMinutes'){settings.practiceMinutes=Number(el.value);persistSettings();}
      if(el.id==='practiceShuffle'){settings.shuffleQuestions=el.checked;persistSettings();}
      if(el.id==='reviewFilter'){reviewFilter=el.value;render();}
      if(el.dataset.setting){const key=el.dataset.setting;
        if(key==='theme')settings.theme=el.checked?'dark':'light';
        else if(el.type==='checkbox')settings[key]=el.checked;
        else if(['fontScale','practiceCount','mockCount','mockMinutes'].includes(key))settings[key]=Number(el.value);
        else settings[key]=el.value;
        persistSettings();render();toast('Setting saved.','success');
      }
    });
    $('#themeToggle').addEventListener('click',()=>{settings.theme=settings.theme==='dark'?'light':'dark';persistSettings();render();});
    $('#fullscreenToggle').addEventListener('click',toggleFullscreen);
    $('#openSidebar').addEventListener('click',()=>{$('#sidebar').classList.add('open');$('#mobileScrim').classList.add('open');});
    $('#closeSidebar').addEventListener('click',()=>{$('#sidebar').classList.remove('open');$('#mobileScrim').classList.remove('open');});
    $('#mobileScrim').addEventListener('click',()=>{$('#sidebar').classList.remove('open');$('#mobileScrim').classList.remove('open');});
    $('#globalSearch').addEventListener('focus',()=>{if(window.innerWidth<700){$('#globalSearch').style.width='170px';$('#globalSearch input').style.display='block';}});
    $('#globalSearch').addEventListener('keydown',e=>{if(e.key==='Enter'){chapterSearch=e.target.value;practiceMode='chapter';goPage('practice');}});
    document.addEventListener('keydown',e=>{
      if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();$('#globalSearch').focus();}
      if(e.key==='Escape'){$('#sidebar').classList.remove('open');$('#mobileScrim').classList.remove('open');}
    });
    $('#restoreFile').addEventListener('change',e=>{const file=e.target.files?.[0];if(file)importProgressFile(file);e.target.value='';});
    document.addEventListener('fullscreenchange',()=>{$('#fullscreenToggle').textContent=document.fullscreenElement?'⤢':'⛶';});
  }
  function renderReviewSearch() {
    const focus=$('#reviewSearch');if(!focus)return render();
    // Rebuild only the review list while preserving the search input value and focus.
    const pos=focus.selectionStart;render();const el=$('#reviewSearch');if(el){el.focus();el.setSelectionRange(pos,pos);}
  }
  function toggleFullscreen() {
    if(document.fullscreenElement){document.exitFullscreen?.().catch(()=>{});document.body.classList.remove('immersive');return;}
    if(document.documentElement.requestFullscreen){document.documentElement.requestFullscreen().then(()=>toast('Full-screen mode enabled.','success')).catch(()=>{document.body.classList.toggle('immersive');toast('Immersive layout toggled. Browser full-screen permission was not available.');});}
    else {document.body.classList.toggle('immersive');toast('Immersive layout toggled. Use the browser menu for true full-screen on this device.');}
  }

  function init() {
    try{bank=loadBank();}catch(e){pageContent.innerHTML=`<div class="empty-state"><h3>Question bank unavailable</h3><p>${esc(e.message)}</p></div>`;console.error(e);return;}
    settings=loadSettings();progress=loadProgress();selectedModuleId=bank.modules[0]?.id||'';practiceMode=settings.defaultMode||'chapter';practiceStage=settings.stageFilter||'All';
    attachEvents();applyTheme();
    if(progress.active){currentPage='run';if(progress.active.endsAt&&progress.active.endsAt<=Date.now()){finishSession('time-expired');}else render();}
    else render();
    if('serviceWorker' in navigator && (location.protocol==='https:'||location.hostname==='localhost'||location.hostname==='127.0.0.1')){
      navigator.serviceWorker.register('./service-worker.js').catch(err=>console.warn('Offline cache registration skipped',err));
    }
    tickTimer=setInterval(()=>{if(!progress?.active)return;const s=progress.active;if(s.endsAt&&Date.now()>=s.endsAt){finishSession('time-expired');toast('Time is up. Your session has been submitted.','error');return;}if(currentPage==='run')updateTimerText();},1000);
    window.addEventListener('beforeunload',()=>{persistProgress();persistSettings();});
  }

  // The question bank is installed synchronously from a bundled asset. There is no remote fetch.
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
