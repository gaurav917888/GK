/* ==========================================================================
   CHAMPION'S REASONING MOCK PLATFORM 2026 - CORE ENGINE & LOCALSTORAGE SYNC
   ========================================================================== */

(function () {
  "use strict";

  const STORAGE_KEYS = {
    SETTINGS: "champions_mock_settings_v1",
    SOLVED_IDS: "champions_solved_ids_v1",
    BOOKMARK_IDS: "champions_bookmarks_v1",
    HISTORY: "champions_test_history_v1",
    QUESTION_BANK: "champions_question_bank_v1",
    BANK_SYNC_META: "champions_bank_sync_meta_v1"
  };

  const DEFAULT_SETTINGS = {
    theme: "dark",
    fontScale: 1,
    defaultMode: "chapter",       // 'chapter' or 'mixed'
    unsolvedOnly: true,           // Never repeat solved questions once solved!
    autoNextOnSave: true,
    practiceInstantSolution: false,
    defaultTimerEnabled: true
  };

  let state = {
    settings: { ...DEFAULT_SETTINGS },
    solvedIds: new Set(),
    bookmarkIds: new Set(),
    testHistory: [],
    bankSynced: false,
    storageEngine: "localStorage",
    activeTab: "chapter",
    filters: {
      stage: "ALL",
      category: "ALL",
      search: "",
      onlyUnsolved: true
    },
    mixedPreset: "prelims35",
    mixedConfig: {
      stage: "Prelims",
      count: 35,
      durationMins: 20,
      onlyUnsolved: true,
      includeCustom: true
    },
    // Active Exam Session State
    session: null
  };

  // Safe LocalStorage Helpers
  function safeGetLS(key, fallback) {
    try {
      const raw = window.localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function safeSetLS(key, val) {
    try {
      window.localStorage.setItem(key, JSON.stringify(val));
      return true;
    } catch (e) {
      return false;
    }
  }

  // One-Time Question & Solution Bank LocalStorage Initialization
  function initLocalStorageAndQuestionBank() {
    // 1. Load or initialize default settings in localStorage
    const savedSettings = safeGetLS(STORAGE_KEYS.SETTINGS, null);
    if (savedSettings) {
      state.settings = { ...DEFAULT_SETTINGS, ...savedSettings };
    } else {
      safeSetLS(STORAGE_KEYS.SETTINGS, state.settings);
    }

    // Apply theme and font scale immediately
    document.documentElement.setAttribute("data-theme", state.settings.theme);
    document.documentElement.style.setProperty("--font-scale", state.settings.fontScale);
    state.filters.onlyUnsolved = state.settings.unsolvedOnly;
    state.mixedConfig.onlyUnsolved = state.settings.unsolvedOnly;
    state.activeTab = state.settings.defaultMode || "chapter";

    // 2. Load non-repeating solved question IDs & bookmarks
    const solvedArr = safeGetLS(STORAGE_KEYS.SOLVED_IDS, []);
    state.solvedIds = new Set(Array.isArray(solvedArr) ? solvedArr : []);

    const bookmarkArr = safeGetLS(STORAGE_KEYS.BOOKMARK_IDS, []);
    state.bookmarkIds = new Set(Array.isArray(bookmarkArr) ? bookmarkArr : []);

    state.testHistory = safeGetLS(STORAGE_KEYS.HISTORY, []);

    // 3. One-time download/cache of the entire Question + Solution Bank into localStorage
    const syncMeta = safeGetLS(STORAGE_KEYS.BANK_SYNC_META, null);
    const embeddedData = window.CHAMPIONS_DATA;

    if (!syncMeta || syncMeta.totalQuestions !== embeddedData.totalQuestions) {
      // Save compact question bank with solutions in localStorage in one single time
      const storedOk = safeSetLS(STORAGE_KEYS.QUESTION_BANK, embeddedData.questions);
      const metaObj = {
        syncedAt: new Date().toISOString(),
        totalModules: embeddedData.totalModules,
        totalQuestions: embeddedData.totalQuestions,
        customQuestionsCount: embeddedData.customQuestionsCount,
        mode: storedOk ? "localStorage (Full Offline Bank)" : "localStorage + Embedded Memory Cache"
      };
      safeSetLS(STORAGE_KEYS.BANK_SYNC_META, metaObj);
      state.bankSynced = true;
      state.storageEngine = metaObj.mode;
    } else {
      // Load from localStorage if present
      const cachedQuestions = safeGetLS(STORAGE_KEYS.QUESTION_BANK, null);
      if (cachedQuestions && Array.isArray(cachedQuestions) && cachedQuestions.length === embeddedData.totalQuestions) {
        window.CHAMPIONS_DATA.questions = cachedQuestions;
      }
      state.bankSynced = true;
      state.storageEngine = syncMeta.mode || "localStorage (Full Offline Bank)";
    }
  }

  function saveSettings() {
    safeSetLS(STORAGE_KEYS.SETTINGS, state.settings);
    document.documentElement.setAttribute("data-theme", state.settings.theme);
    document.documentElement.style.setProperty("--font-scale", state.settings.fontScale);
    updateTopBarUI();
  }

  function markQuestionsAsSolved(qIds) {
    let newlyAdded = 0;
    qIds.forEach(id => {
      if (!state.solvedIds.has(id)) {
        state.solvedIds.add(id);
        newlyAdded++;
      }
    });
    safeSetLS(STORAGE_KEYS.SOLVED_IDS, Array.from(state.solvedIds));
    return newlyAdded;
  }

  function toggleBookmark(qId) {
    if (state.bookmarkIds.has(qId)) {
      state.bookmarkIds.delete(qId);
      showToast("Removed from Bookmarks");
    } else {
      state.bookmarkIds.add(qId);
      showToast("Saved to Bookmarks");
    }
    safeSetLS(STORAGE_KEYS.BOOKMARK_IDS, Array.from(state.bookmarkIds));
    if (state.session) {
      renderExamQuestion();
    }
    updateKPIs();
  }

  function showToast(msg) {
    const el = document.getElementById("toast-notification");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(window._toastTimer);
    window._toastTimer = setTimeout(() => {
      el.classList.remove("show");
    }, 2400);
  }

  // Fullscreen API
  function toggleFullScreen() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().then(() => {
        document.body.classList.add("fullscreen-exam");
        updateFullScreenBtn();
      }).catch(() => {
        document.body.classList.toggle("fullscreen-exam");
        updateFullScreenBtn();
      });
    } else {
      document.exitFullscreen().then(() => {
        document.body.classList.remove("fullscreen-exam");
        updateFullScreenBtn();
      }).catch(() => {});
    }
  }

  function updateFullScreenBtn() {
    const btn = document.getElementById("btn-fullscreen");
    if (!btn) return;
    const isFS = !!document.fullscreenElement || document.body.classList.contains("fullscreen-exam");
    btn.innerHTML = isFS
      ? `<span>⤫</span> <span>Exit Full Screen</span>`
      : `<span>⛶</span> <span>Full Screen</span>`;
    btn.classList.toggle("active", isFS);
  }

  document.addEventListener("fullscreenchange", updateFullScreenBtn);

  function updateTopBarUI() {
    const themeBtn = document.getElementById("btn-theme-toggle");
    if (themeBtn) {
      const isDark = state.settings.theme === "dark";
      themeBtn.innerHTML = isDark
        ? `<span>☀️</span> <span>Light Mode</span>`
        : `<span>🌙</span> <span>Dark Mode</span>`;
    }
    const syncText = document.getElementById("storage-status-text");
    if (syncText) {
      syncText.textContent = `Offline Ready (${ window.CHAMPIONS_DATA.totalQuestions } Qs + Solutions Cached)`;
    }
  }

  function updateKPIs() {
    const totalQ = window.CHAMPIONS_DATA.totalQuestions;
    const solvedCount = state.solvedIds.size;
    const remainingCount = Math.max(0, totalQ - solvedCount);
    const customCount = window.CHAMPIONS_DATA.customQuestionsCount;

    const elTotal = document.getElementById("kpi-total-q");
    const elSolved = document.getElementById("kpi-solved-q");
    const elRem = document.getElementById("kpi-remaining-q");
    const elBk = document.getElementById("kpi-bookmarks");
    const elCustom = document.getElementById("kpi-custom-q");

    if (elTotal) elTotal.textContent = totalQ.toLocaleString();
    if (elSolved) elSolved.textContent = `${solvedCount.toLocaleString()} (${Math.round((solvedCount / totalQ) * 100)}%)`;
    if (elRem) elRem.textContent = remainingCount.toLocaleString();
    if (elBk) elBk.textContent = state.bookmarkIds.size.toLocaleString();
    if (elCustom) elCustom.textContent = `+${customCount} Bonus Qs`;
  }

  // Populate Category Filter Dropdown
  function populateCategories() {
    const cats = new Set();
    window.CHAMPIONS_DATA.modules.forEach(m => cats.add(m.category));
    const sel = document.getElementById("filter-category");
    if (!sel) return;
    sel.innerHTML = `<option value="ALL">All Topic Categories (${cats.size})</option>`;
    Array.from(cats).sort().forEach(c => {
      const opt = document.createElement("option");
      opt.value = c;
      opt.textContent = c;
      sel.appendChild(opt);
    });

    // Also populate Mixed Builder Topic Checkboxes
    const grid = document.getElementById("mixed-topics-grid");
    if (grid) {
      grid.innerHTML = "";
      Array.from(cats).sort().forEach(c => {
        const countInCat = window.CHAMPIONS_DATA.questions.filter(q => q.category === c).length;
        const lbl = document.createElement("label");
        lbl.className = "toggle-chip";
        lbl.innerHTML = `
          <input type="checkbox" class="mixed-topic-cb" value="${c}" checked />
          <span>${c} <small style="color:var(--text-muted)">(${countInCat})</small></span>
        `;
        grid.appendChild(lbl);
      });
    }
  }

  // Render Chapter-Wise Modules Grid
  function renderModulesGrid() {
    const container = document.getElementById("modules-grid-container");
    if (!container) return;

    const { stage, category, search, onlyUnsolved } = state.filters;
    const qByMod = {};
    window.CHAMPIONS_DATA.questions.forEach(q => {
      if (!qByMod[q.moduleId]) qByMod[q.moduleId] = [];
      qByMod[q.moduleId].push(q);
    });

    const filteredModules = window.CHAMPIONS_DATA.modules.filter(m => {
      if (stage !== "ALL" && m.stage.toLowerCase() !== stage.toLowerCase()) return false;
      if (category !== "ALL" && m.category !== category) return false;
      if (search) {
        const s = search.toLowerCase();
        const match = m.id.toLowerCase().includes(s) ||
                      m.title.toLowerCase().includes(s) ||
                      m.category.toLowerCase().includes(s);
        if (!match) return false;
      }
      const modQs = qByMod[m.id] || [];
      const unsolvedCount = modQs.filter(q => !state.solvedIds.has(q.id)).length;
      if (onlyUnsolved && unsolvedCount === 0) return false;
      return true;
    });

    const countEl = document.getElementById("modules-showing-count");
    if (countEl) {
      countEl.textContent = `Showing ${filteredModules.length} of ${window.CHAMPIONS_DATA.totalModules} Modules`;
    }

    if (filteredModules.length === 0) {
      container.innerHTML = `
        <div class="panel-card" style="grid-column: 1 / -1; text-align:center; padding:40px;">
          <h3>No matching modules found</h3>
          <p class="sub" style="margin-top:8px;">All questions in this filter may have been solved! Uncheck "Hide Fully Solved" or reset your solved history in Settings.</p>
        </div>
      `;
      return;
    }

    container.innerHTML = filteredModules.map(m => {
      const modQs = qByMod[m.id] || [];
      const totalModQ = modQs.length;
      const solvedModQ = modQs.filter(q => state.solvedIds.has(q.id)).length;
      const unsolvedModQ = totalModQ - solvedModQ;
      const customModQ = modQs.filter(q => q.isCustom).length;
      const pct = totalModQ > 0 ? Math.round((solvedModQ / totalModQ) * 100) : 0;
      const isPrelims = m.stage.toLowerCase() === "prelims";

      return `
        <div class="module-card">
          <div>
            <div class="module-card-header">
              <div class="module-badge-group">
                <span class="badge ${isPrelims ? 'badge-prelims' : 'badge-mains'}">${m.id} • ${m.stage}</span>
                <span class="badge badge-cat">${m.category}</span>
                ${customModQ > 0 ? `<span class="badge badge-custom">+${customModQ} Bonus</span>` : ``}
              </div>
              <a href="${m.pdfUrl}" target="_blank" rel="noopener noreferrer" title="Source PDF" style="font-size:12px; color:var(--accent-primary); text-decoration:none; font-weight:600;">PDF ↗</a>
            </div>
            <div class="module-title">${m.title}</div>
            <div class="module-meta">
              <span><strong>${unsolvedModQ}</strong> Unsolved / ${totalModQ} Total</span>
              <span><strong>${pct}%</strong> Solved</span>
            </div>
            <div class="progress-track">
              <div class="progress-fill" style="width:${pct}%"></div>
            </div>
          </div>
          <div class="module-card-footer">
            <button class="btn btn-primary btn-sm" onclick="window.ChampionsApp.startModuleMock('${m.id}', false)">
              ▶ Practice Unsolved (${unsolvedModQ > 0 ? unsolvedModQ : totalModQ})
            </button>
            <button class="btn btn-secondary btn-sm" onclick="window.ChampionsApp.startModuleMock('${m.id}', true)">
              ↻ Practice All (${totalModQ})
            </button>
          </div>
        </div>
      `;
    }).join("");
  }

  // Switch Dashboard Tabs
  function switchTab(tabName) {
    state.activeTab = tabName;
    document.querySelectorAll(".mode-tab").forEach(btn => {
      btn.classList.toggle("active", btn.dataset.tab === tabName);
    });

    document.getElementById("tab-content-chapter").style.display = tabName === "chapter" ? "block" : "none";
    document.getElementById("tab-content-mixed").style.display = tabName === "mixed" ? "block" : "none";
    document.getElementById("tab-content-bookmarks").style.display = tabName === "bookmarks" ? "block" : "none";
    document.getElementById("tab-content-analytics").style.display = tabName === "analytics" ? "block" : "none";

    if (tabName === "chapter") renderModulesGrid();
    if (tabName === "bookmarks") renderBookmarksTab();
    if (tabName === "analytics") renderAnalyticsTab();
  }

  // Start Chapter-Wise Module Mock
  function startModuleMock(moduleId, includeSolved) {
    const mod = window.CHAMPIONS_DATA.modules.find(m => m.id === moduleId);
    if (!mod) return;

    let pool = window.CHAMPIONS_DATA.questions.filter(q => q.moduleId === moduleId);
    if (!includeSolved && state.filters.onlyUnsolved) {
      const unsolvedPool = pool.filter(q => !state.solvedIds.has(q.id));
      if (unsolvedPool.length > 0) {
        pool = unsolvedPool;
      } else {
        showToast("All questions in this module were solved! Loading full module for review.");
      }
    }

    const mins = mod.stage.toLowerCase() === "prelims"
      ? Math.max(10, Math.round(pool.length * 0.6))
      : Math.max(15, Math.round(pool.length * 1.0));

    launchExamSession({
      title: `${mod.id}: ${mod.title}`,
      stage: mod.stage,
      mode: "Chapter-Wise Practice",
      questions: pool,
      durationSeconds: mins * 60
    });
  }

  // Select Preset in Mixed Mode
  function selectMixedPreset(presetKey) {
    state.mixedPreset = presetKey;
    document.querySelectorAll(".preset-card").forEach(el => {
      el.classList.toggle("selected", el.dataset.preset === presetKey);
    });

    const stageSel = document.getElementById("mixed-stage-select");
    const countInp = document.getElementById("mixed-count-input");
    const timeInp = document.getElementById("mixed-time-input");

    if (presetKey === "prelims35") {
      stageSel.value = "Prelims";
      countInp.value = 35;
      timeInp.value = 20;
    } else if (presetKey === "mains45") {
      stageSel.value = "Mains";
      countInp.value = 45;
      timeInp.value = 45;
    } else if (presetKey === "speed20") {
      stageSel.value = "ALL";
      countInp.value = 20;
      timeInp.value = 12;
    } else if (presetKey === "customBonus") {
      stageSel.value = "ALL";
      countInp.value = 42;
      timeInp.value = 30;
    }
  }

  // Start Mixed Mock Session
  function startMixedMock() {
    const stageVal = document.getElementById("mixed-stage-select").value;
    const countVal = parseInt(document.getElementById("mixed-count-input").value, 10) || 35;
    const timeVal = parseInt(document.getElementById("mixed-time-input").value, 10) || 20;
    const onlyUnsolved = document.getElementById("mixed-unsolved-only").checked;

    const checkedTopics = Array.from(document.querySelectorAll(".mixed-topic-cb:checked")).map(cb => cb.value);

    let pool = window.CHAMPIONS_DATA.questions.filter(q => {
      if (state.mixedPreset === "customBonus" && !q.isCustom) return false;
      if (stageVal !== "ALL" && q.stage.toLowerCase() !== stageVal.toLowerCase()) return false;
      if (checkedTopics.length > 0 && !checkedTopics.includes(q.category)) return false;
      if (onlyUnsolved && state.solvedIds.has(q.id)) return false;
      return true;
    });

    if (pool.length === 0) {
      showToast("No unsolved questions match your filter! Try selecting more topics or unchecking 'Unsolved Only'.");
      return;
    }

    // Group puzzle sets together so shared-direction questions stay contiguous!
    const groupedByDir = {};
    pool.forEach(q => {
      const key = q.directions ? `${q.moduleId}_${q.directions.slice(0, 80)}` : `single_${q.id}`;
      if (!groupedByDir[key]) groupedByDir[key] = [];
      groupedByDir[key].push(q);
    });

    const groupKeys = Object.keys(groupedByDir);
    // Shuffle groups
    for (let i = groupKeys.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [groupKeys[i], groupKeys[j]] = [groupKeys[j], groupKeys[i]];
    }

    const selectedQuestions = [];
    for (const k of groupKeys) {
      for (const q of groupedByDir[k]) {
        if (selectedQuestions.length < countVal) {
          selectedQuestions.push(q);
        }
      }
      if (selectedQuestions.length >= countVal) break;
    }

    launchExamSession({
      title: `Mixed Practice Mock (${stageVal === 'ALL' ? 'Prelims + Mains' : stageVal} - ${selectedQuestions.length} Qs)`,
      stage: stageVal,
      mode: "Mixed Mock Practice",
      questions: selectedQuestions,
      durationSeconds: timeVal * 60
    });
  }

  // Launch Guidely-Style Exam Engine
  function launchExamSession(config) {
    const questions = config.questions;
    if (!questions || questions.length === 0) return;

    state.session = {
      title: config.title,
      stage: config.stage,
      mode: config.mode,
      questions: questions,
      currentIndex: 0,
      durationSeconds: config.durationSeconds,
      remainingSeconds: config.durationSeconds,
      elapsedSeconds: 0,
      isSubmitted: false,
      instantSolutionVisible: {},
      responses: {},     // qId -> selected option key ('a'..'e')
      statuses: {},      // qId -> 'not-visited' | 'not-answered' | 'answered' | 'marked' | 'answered-marked'
      timeSpent: {}      // qId -> seconds spent on this question
    };

    questions.forEach((q, idx) => {
      state.session.statuses[q.id] = idx === 0 ? "not-answered" : "not-visited";
      state.session.timeSpent[q.id] = 0;
    });

    document.getElementById("dashboard-view").style.display = "none";
    document.getElementById("results-view").style.display = "none";
    document.getElementById("exam-view").style.display = "flex";

    document.getElementById("exam-header-title").textContent = state.session.title;
    document.getElementById("exam-header-mode").textContent = state.session.mode;

    startExamTimer();
    renderExamQuestion();
    renderQuestionPalette();
  }

  function startExamTimer() {
    clearInterval(window._examInterval);
    updateTimerDisplay();

    window._examInterval = setInterval(() => {
      if (!state.session || state.session.isSubmitted) return;

      state.session.elapsedSeconds++;
      const currQ = state.session.questions[state.session.currentIndex];
      if (currQ) {
        state.session.timeSpent[currQ.id] = (state.session.timeSpent[currQ.id] || 0) + 1;
      }

      if (state.settings.defaultTimerEnabled && state.session.remainingSeconds > 0) {
        state.session.remainingSeconds--;
        if (state.session.remainingSeconds <= 0) {
          clearInterval(window._examInterval);
          showToast("Time's up! Submitting your mock test automatically.");
          finalizeExamSubmission();
          return;
        }
      }
      updateTimerDisplay();
    }, 1000);
  }

  function formatMMSS(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  function updateTimerDisplay() {
    if (!state.session) return;
    const totalEl = document.getElementById("exam-total-timer");
    const qTimerEl = document.getElementById("exam-q-timer");
    const speedBadgeEl = document.getElementById("exam-speed-badge");

    if (totalEl) {
      totalEl.textContent = state.settings.defaultTimerEnabled
        ? formatMMSS(state.session.remainingSeconds)
        : formatMMSS(state.session.elapsedSeconds);
      totalEl.parentElement.classList.toggle(
        "warning",
        state.settings.defaultTimerEnabled && state.session.remainingSeconds < 120
      );
    }

    const currQ = state.session.questions[state.session.currentIndex];
    if (currQ && qTimerEl) {
      const qSec = state.session.timeSpent[currQ.id] || 0;
      qTimerEl.textContent = formatMMSS(qSec);

      if (speedBadgeEl) {
        if (qSec <= 35) {
          speedBadgeEl.className = "speed-target-pill speed-superfast";
          speedBadgeEl.textContent = "⚡ Super Fast";
        } else if (qSec <= 65) {
          speedBadgeEl.className = "speed-target-pill speed-ontime";
          speedBadgeEl.textContent = "✓ On Time";
        } else {
          speedBadgeEl.className = "speed-target-pill speed-speedup";
          speedBadgeEl.textContent = "⏳ Speed Up";
        }
      }
    }
  }

  // Render Current Question in Split Pane
  function renderExamQuestion() {
    if (!state.session) return;
    const idx = state.session.currentIndex;
    const q = state.session.questions[idx];
    if (!q) return;

    // Update top question info bar
    document.getElementById("q-number-display").textContent = `Question ${idx + 1} of ${state.session.questions.length}`;
    document.getElementById("q-meta-pill").textContent = `${q.moduleId} • ${q.category}${q.isCustom ? ' • ★ Bonus Question' : ''}`;

    const bkBtn = document.getElementById("btn-bookmark-q");
    if (bkBtn) {
      const isBk = state.bookmarkIds.has(q.id);
      bkBtn.innerHTML = isBk ? `★ Bookmarked` : `☆ Bookmark`;
      bkBtn.classList.toggle("active", isBk);
    }

    // Split pane handling
    const splitContainer = document.getElementById("question-split-container");
    const dirPane = document.getElementById("directions-pane");
    const dirBody = document.getElementById("directions-body");

    if (q.directions && q.directions.trim().length > 0) {
      splitContainer.classList.remove("single-pane");
      dirPane.style.display = "block";
      dirBody.textContent = q.directions;
    } else {
      splitContainer.classList.add("single-pane");
      dirPane.style.display = "none";
    }

    // Question stem
    document.getElementById("question-stem-text").textContent = q.question;

    // Options list
    const selectedOpt = state.session.responses[q.id] || null;
    const showSol = state.session.isSubmitted || state.session.instantSolutionVisible[q.id] || state.settings.practiceInstantSolution;

    const optsContainer = document.getElementById("options-list-container");
    const optKeys = ["a", "b", "c", "d", "e"].filter(k => q.options && q.options[k]);

    optsContainer.innerHTML = optKeys.map(k => {
      let cls = "option-item";
      if (selectedOpt === k) cls += " selected";
      if (showSol) {
        if (k === q.answer) cls += " correct-ans";
        else if (selectedOpt === k && k !== q.answer) cls += " wrong-ans";
      }
      return `
        <div class="${cls}" onclick="window.ChampionsApp.selectOption('${k}')">
          <div class="opt-key-circle">${k}</div>
          <div class="opt-text">${escapeHtml(q.options[k])}</div>
        </div>
      `;
    }).join("");

    // Solution Box
    const solBox = document.getElementById("instant-solution-box");
    const solContent = document.getElementById("instant-solution-content");
    const solAnsBadge = document.getElementById("instant-solution-ans");

    if (showSol) {
      solBox.style.display = "block";
      solAnsBadge.textContent = `Correct Answer: Option (${(q.answer || 'a').toUpperCase()})`;
      solContent.textContent = q.solution || `Correct Answer: (${q.answer.toUpperCase()})`;
    } else {
      solBox.style.display = "none";
    }

    updateTimerDisplay();
    renderQuestionPalette();
  }

  function escapeHtml(str) {
    if (!str) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  function selectOption(optKey) {
    if (!state.session || state.session.isSubmitted) return;
    const q = state.session.questions[state.session.currentIndex];
    if (!q) return;

    if (state.session.responses[q.id] === optKey) {
      // Deselect on second click
      delete state.session.responses[q.id];
      state.session.statuses[q.id] = "not-answered";
    } else {
      state.session.responses[q.id] = optKey;
      const curStatus = state.session.statuses[q.id];
      state.session.statuses[q.id] = (curStatus === "marked" || curStatus === "answered-marked")
        ? "answered-marked"
        : "answered";
    }
    renderExamQuestion();
  }

  function clearResponse() {
    if (!state.session || state.session.isSubmitted) return;
    const q = state.session.questions[state.session.currentIndex];
    delete state.session.responses[q.id];
    state.session.statuses[q.id] = "not-answered";
    renderExamQuestion();
  }

  function saveAndNext() {
    if (!state.session) return;
    const q = state.session.questions[state.session.currentIndex];
    if (!state.session.isSubmitted) {
      if (state.session.responses[q.id]) {
        state.session.statuses[q.id] = "answered";
        // Immediately mark as solved in localStorage if answered!
        markQuestionsAsSolved([q.id]);
      } else {
        state.session.statuses[q.id] = "not-answered";
      }
    }
    goToQuestion(state.session.currentIndex + 1);
  }

  function markForReviewAndNext() {
    if (!state.session) return;
    const q = state.session.questions[state.session.currentIndex];
    if (!state.session.isSubmitted) {
      if (state.session.responses[q.id]) {
        state.session.statuses[q.id] = "answered-marked";
        markQuestionsAsSolved([q.id]);
      } else {
        state.session.statuses[q.id] = "marked";
      }
    }
    goToQuestion(state.session.currentIndex + 1);
  }

  function toggleInstantSolution() {
    if (!state.session) return;
    const q = state.session.questions[state.session.currentIndex];
    state.session.instantSolutionVisible[q.id] = !state.session.instantSolutionVisible[q.id];
    renderExamQuestion();
  }

  function goToQuestion(newIdx) {
    if (!state.session) return;
    if (newIdx < 0 || newIdx >= state.session.questions.length) {
      renderQuestionPalette();
      return;
    }
    state.session.currentIndex = newIdx;
    const nextQ = state.session.questions[newIdx];
    if (state.session.statuses[nextQ.id] === "not-visited") {
      state.session.statuses[nextQ.id] = "not-answered";
    }
    renderExamQuestion();
  }

  function renderQuestionPalette() {
    if (!state.session) return;
    const grid = document.getElementById("palette-buttons-grid");
    if (!grid) return;

    let counts = {
      answered: 0,
      notAnswered: 0,
      notVisited: 0,
      marked: 0,
      answeredMarked: 0
    };

    grid.innerHTML = state.session.questions.map((q, idx) => {
      const st = state.session.statuses[q.id] || "not-visited";
      if (st === "answered") counts.answered++;
      else if (st === "not-answered") counts.notAnswered++;
      else if (st === "marked") counts.marked++;
      else if (st === "answered-marked") counts.answeredMarked++;
      else counts.notVisited++;

      const isCurr = idx === state.session.currentIndex;
      return `
        <button class="palette-btn status-${st} ${isCurr ? 'current-q' : ''}" onclick="window.ChampionsApp.goToQuestion(${idx})">
          ${idx + 1}
        </button>
      `;
    }).join("");

    document.getElementById("legend-answered").textContent = counts.answered;
    document.getElementById("legend-not-answered").textContent = counts.notAnswered;
    document.getElementById("legend-not-visited").textContent = counts.notVisited;
    document.getElementById("legend-marked").textContent = counts.marked;
    document.getElementById("legend-answered-marked").textContent = counts.answeredMarked;
  }

  // Submit Mock Exam & Show Detailed Solutions + Analytics
  function openSubmitModal() {
    if (!state.session) return;
    if (state.session.isSubmitted) {
      showResultsScreen();
      return;
    }
    const modal = document.getElementById("submit-confirm-modal");
    const summaryEl = document.getElementById("submit-modal-summary");
    const total = state.session.questions.length;
    const attempted = Object.keys(state.session.responses).length;
    const unattempted = total - attempted;

    summaryEl.innerHTML = `
      <div style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:10px; margin:16px 0; text-align:center;">
        <div style="background:var(--bg-primary); padding:12px; border-radius:8px; border:1px solid var(--border-color);">
          <div style="font-size:20px; font-weight:800;">${total}</div>
          <div style="font-size:11.5px; color:var(--text-muted);">Total Qs</div>
        </div>
        <div style="background:var(--success-soft); padding:12px; border-radius:8px; color:var(--success);">
          <div style="font-size:20px; font-weight:800;">${attempted}</div>
          <div style="font-size:11.5px;">Attempted</div>
        </div>
        <div style="background:var(--danger-soft); padding:12px; border-radius:8px; color:var(--danger);">
          <div style="font-size:20px; font-weight:800;">${unattempted}</div>
          <div style="font-size:11.5px;">Unattempted</div>
        </div>
      </div>
      <p style="font-size:13px; color:var(--text-secondary);">
        All solved questions in this session will be permanently marked as <strong>Solved</strong> in your browser's LocalStorage so they never repeat in future sessions.
      </p>
    `;
    modal.classList.add("open");
  }

  function closeSubmitModal() {
    document.getElementById("submit-confirm-modal").classList.remove("open");
  }

  function finalizeExamSubmission() {
    closeSubmitModal();
    if (!state.session) return;
    clearInterval(window._examInterval);
    state.session.isSubmitted = true;

    let correct = 0;
    let wrong = 0;
    let unattempted = 0;
    const solvedInSession = [];

    state.session.questions.forEach(q => {
      const userAns = state.session.responses[q.id];
      if (!userAns) {
        unattempted++;
      } else {
        solvedInSession.push(q.id);
        if (userAns === q.answer) {
          correct++;
        } else {
          wrong++;
        }
      }
    });

    // Save solved IDs to localStorage so they never repeat!
    const newlyMarked = markQuestionsAsSolved(solvedInSession);

    const netScore = +(correct * 1 - wrong * 0.25).toFixed(2);
    const accuracy = (correct + wrong) > 0 ? Math.round((correct / (correct + wrong)) * 100) : 0;

    const record = {
      id: "test_" + Date.now(),
      title: state.session.title,
      date: new Date().toLocaleString(),
      total: state.session.questions.length,
      correct,
      wrong,
      unattempted,
      netScore,
      accuracy,
      timeTakenSec: state.session.elapsedSeconds
    };

    state.testHistory.unshift(record);
    safeSetLS(STORAGE_KEYS.HISTORY, state.testHistory.slice(0, 50));
    state.session.resultSummary = { ...record, newlyMarked };

    updateKPIs();
    showResultsScreen();
  }

  function showResultsScreen() {
    document.getElementById("exam-view").style.display = "none";
    document.getElementById("dashboard-view").style.display = "none";
    const resView = document.getElementById("results-view");
    resView.style.display = "block";

    const sum = state.session.resultSummary;
    document.getElementById("res-title-heading").textContent = sum.title;
    document.getElementById("res-subtitle-meta").textContent =
      `Completed on ${sum.date} • ${sum.newlyMarked} new questions marked as Solved in LocalStorage (will not repeat)`;

    document.getElementById("res-score-val").textContent = `${sum.netScore} / ${sum.total}`;
    document.getElementById("res-correct-val").textContent = sum.correct;
    document.getElementById("res-wrong-val").textContent = sum.wrong;
    document.getElementById("res-unattempted-val").textContent = sum.unattempted;
    document.getElementById("res-accuracy-val").textContent = `${sum.accuracy}%`;
    document.getElementById("res-time-val").textContent = formatMMSS(sum.timeTakenSec);

    renderSolutionsReviewList("ALL");
  }

  function renderSolutionsReviewList(filterType) {
    if (!state.session) return;
    const container = document.getElementById("solutions-review-list");
    if (!container) return;

    const filtered = state.session.questions.filter(q => {
      const uAns = state.session.responses[q.id];
      if (filterType === "CORRECT") return uAns && uAns === q.answer;
      if (filterType === "WRONG") return uAns && uAns !== q.answer;
      if (filterType === "UNATTEMPTED") return !uAns;
      return true;
    });

    container.innerHTML = filtered.map((q, idx) => {
      const uAns = state.session.responses[q.id];
      const isCorrect = uAns === q.answer;
      const statusBadge = !uAns
        ? `<span class="badge badge-cat">Unattempted</span>`
        : isCorrect
          ? `<span class="badge" style="background:var(--success-soft); color:var(--success);">✓ Correct (+1.0)</span>`
          : `<span class="badge" style="background:var(--danger-soft); color:var(--danger);">✗ Wrong (-0.25)</span>`;

      const optKeys = ["a", "b", "c", "d", "e"].filter(k => q.options && q.options[k]);
      const optionsHtml = optKeys.map(k => {
        let style = "padding:8px 12px; border-radius:6px; border:1px solid var(--border-color); margin-top:6px; font-size:13.5px;";
        if (k === q.answer) {
          style = "padding:8px 12px; border-radius:6px; border:1.5px solid var(--success); background:var(--success-soft); margin-top:6px; font-size:13.5px; font-weight:700;";
        } else if (uAns === k && k !== q.answer) {
          style = "padding:8px 12px; border-radius:6px; border:1.5px solid var(--danger); background:var(--danger-soft); margin-top:6px; font-size:13.5px;";
        }
        return `<div style="${style}"><strong>(${k.toUpperCase()})</strong> ${escapeHtml(q.options[k])}</div>`;
      }).join("");

      return `
        <div class="panel-card" style="margin-bottom:16px;">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
            <div>
              <span class="badge badge-prelims">${q.moduleId} • Q${q.qNum}</span>
              <span class="badge badge-cat">${q.category}</span>
              ${statusBadge}
            </div>
            <div style="font-size:12px; color:var(--text-muted);">
              Time Spent: <strong>${formatMMSS(state.session.timeSpent[q.id] || 0)}</strong>
              • <button class="btn btn-secondary btn-sm" onclick="window.ChampionsApp.markSingleUnsolved('${q.id}')">Allow Repeat</button>
            </div>
          </div>
          ${q.directions ? `<div class="directions-body" style="margin-bottom:12px; max-height:220px; overflow-y:auto;">${escapeHtml(q.directions)}</div>` : ``}
          <div class="question-stem" style="margin-bottom:10px;">${escapeHtml(q.question)}</div>
          <div>${optionsHtml}</div>
          <div class="solution-box" style="margin-top:14px;">
            <div class="solution-box-header">
              <h4>Detailed Step-by-Step Solution & Final Arrangement</h4>
              <span class="badge" style="background:var(--success-soft); color:var(--success);">Correct Option: (${(q.answer || 'a').toUpperCase()})</span>
            </div>
            <div class="solution-content">${escapeHtml(q.solution)}</div>
          </div>
        </div>
      `;
    }).join("");
  }

  function markSingleUnsolved(qId) {
    state.solvedIds.delete(qId);
    safeSetLS(STORAGE_KEYS.SOLVED_IDS, Array.from(state.solvedIds));
    updateKPIs();
    showToast("Question unmarked — it can appear again in future practice!");
  }

  function returnToDashboard() {
    clearInterval(window._examInterval);
    document.getElementById("exam-view").style.display = "none";
    document.getElementById("results-view").style.display = "none";
    document.getElementById("dashboard-view").style.display = "block";
    updateKPIs();
    renderModulesGrid();
  }

  // Bookmarks Tab
  function renderBookmarksTab() {
    const container = document.getElementById("bookmarks-list-container");
    if (!container) return;
    const bookmarkedQs = window.CHAMPIONS_DATA.questions.filter(q => state.bookmarkIds.has(q.id));

    if (bookmarkedQs.length === 0) {
      container.innerHTML = `
        <div class="panel-card" style="text-align:center; padding:40px;">
          <h3>No Bookmarked Questions Yet</h3>
          <p class="sub" style="margin-top:6px;">Click the ☆ Bookmark button during any mock or practice session to save important puzzles and tricky questions here.</p>
        </div>
      `;
      return;
    }

    container.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:16px;">
        <h3>Saved Bookmarks (${bookmarkedQs.length})</h3>
        <button class="btn btn-primary btn-sm" onclick="window.ChampionsApp.practiceBookmarkedQuestions()">
          ▶ Practice All Bookmarked Questions
        </button>
      </div>
    ` + bookmarkedQs.map(q => `
      <div class="panel-card" style="margin-bottom:14px;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
          <div>
            <span class="badge badge-prelims">${q.moduleId} • Q${q.qNum}</span>
            <span class="badge badge-cat">${q.category}</span>
          </div>
          <button class="btn btn-secondary btn-sm" onclick="window.ChampionsApp.toggleBookmark('${q.id}'); window.ChampionsApp.renderBookmarksTab();">
            Remove Bookmark
          </button>
        </div>
        ${q.directions ? `<div class="directions-body" style="margin-bottom:10px; max-height:180px; overflow-y:auto;">${escapeHtml(q.directions)}</div>` : ``}
        <div class="question-stem" style="margin-bottom:10px;">${escapeHtml(q.question)}</div>
        <div class="solution-box">
          <div class="solution-box-header">
            <h4>Answer: (${(q.answer || 'a').toUpperCase()})</h4>
          </div>
          <div class="solution-content">${escapeHtml(q.solution)}</div>
        </div>
      </div>
    `).join("");
  }

  function practiceBookmarkedQuestions() {
    const bookmarkedQs = window.CHAMPIONS_DATA.questions.filter(q => state.bookmarkIds.has(q.id));
    if (bookmarkedQs.length === 0) return;
    launchExamSession({
      title: `Bookmarked Questions Practice (${bookmarkedQs.length} Qs)`,
      stage: "ALL",
      mode: "Bookmarked Revision",
      questions: bookmarkedQs,
      durationSeconds: bookmarkedQs.length * 45
    });
  }

  // Analytics & History Tab
  function renderAnalyticsTab() {
    const container = document.getElementById("analytics-list-container");
    if (!container) return;

    const historyHtml = state.testHistory.length === 0
      ? `<p class="sub">No completed mock tests yet. Take a Chapter-Wise or Mixed mock to track your speed and accuracy!</p>`
      : `<div style="overflow-x:auto;">
          <table style="width:100%; border-collapse:collapse; font-size:13.5px;">
            <thead>
              <tr style="border-bottom:2px solid var(--border-color); text-align:left;">
                <th style="padding:10px;">Mock Title</th>
                <th style="padding:10px;">Date</th>
                <th style="padding:10px;">Net Score</th>
                <th style="padding:10px;">Correct / Wrong</th>
                <th style="padding:10px;">Accuracy</th>
                <th style="padding:10px;">Time Taken</th>
              </tr>
            </thead>
            <tbody>
              ${state.testHistory.map(h => `
                <tr style="border-bottom:1px solid var(--border-color);">
                  <td style="padding:10px; font-weight:600;">${escapeHtml(h.title)}</td>
                  <td style="padding:10px; color:var(--text-muted);">${h.date}</td>
                  <td style="padding:10px; font-weight:700; color:var(--accent-primary);">${h.netScore} / ${h.total}</td>
                  <td style="padding:10px;"><span style="color:var(--success)">${h.correct}✓</span> / <span style="color:var(--danger)">${h.wrong}✗</span></td>
                  <td style="padding:10px; font-weight:700;">${h.accuracy}%</td>
                  <td style="padding:10px;">${formatMMSS(h.timeTakenSec)}</td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>`;

    container.innerHTML = `
      <div class="panel-card" style="margin-bottom:20px;">
        <h2>LocalStorage Persistence & Offline Question Bank Status</h2>
        <p class="sub">All default settings, solved question IDs (non-repeating), bookmarks, and the 2,601-question master bank with solutions are cached locally.</p>
        <div style="display:flex; flex-wrap:wrap; gap:10px; margin-top:12px;">
          <button class="btn btn-primary btn-sm" onclick="window.ChampionsApp.exportProgressJSON()">⬇ Export Solved Progress & Settings (JSON)</button>
          <button class="btn btn-danger btn-sm" onclick="window.ChampionsApp.resetSolvedQuestions()">↻ Reset Solved Questions History (${state.solvedIds.size} Solved)</button>
        </div>
      </div>
      <div class="panel-card">
        <h2>Recent Mock Attempts (${state.testHistory.length})</h2>
        <p class="sub">Track your IBPS/SBI PO Prelims & Mains speed and accuracy progression.</p>
        ${historyHtml}
      </div>
    `;
  }

  function exportProgressJSON() {
    const payload = {
      exportedAt: new Date().toISOString(),
      settings: state.settings,
      solvedIds: Array.from(state.solvedIds),
      bookmarkIds: Array.from(state.bookmarkIds),
      testHistory: state.testHistory
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "champions_reasoning_progress_backup.json";
    a.click();
    URL.revokeObjectURL(url);
    showToast("Exported progress backup JSON!");
  }

  function resetSolvedQuestions() {
    state.solvedIds.clear();
    safeSetLS(STORAGE_KEYS.SOLVED_IDS, []);
    updateKPIs();
    renderModulesGrid();
    renderAnalyticsTab();
    showToast("Solved history reset! All 2,601 questions are now available as fresh.");
  }

  // Scratchpad Canvas Logic
  function initScratchpad() {
    const canvas = document.getElementById("scratchpad-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    let drawing = false;

    function resizeCanvas() {
      const rect = canvas.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        canvas.width = rect.width;
        canvas.height = rect.height;
      }
    }

    window.addEventListener("resize", resizeCanvas);

    canvas.addEventListener("mousedown", e => {
      resizeCanvas();
      drawing = true;
      ctx.beginPath();
      const rect = canvas.getBoundingClientRect();
      ctx.moveTo(e.clientX - rect.left, e.clientY - rect.top);
    });

    canvas.addEventListener("mousemove", e => {
      if (!drawing) return;
      const rect = canvas.getBoundingClientRect();
      ctx.lineWidth = 2;
      ctx.lineCap = "round";
      ctx.strokeStyle = "#1e293b";
      ctx.lineTo(e.clientX - rect.left, e.clientY - rect.top);
      ctx.stroke();
    });

    window.addEventListener("mouseup", () => {
      drawing = false;
    });
  }

  function toggleScratchpad() {
    const el = document.getElementById("scratchpad-overlay");
    if (!el) return;
    el.classList.toggle("open");
    if (el.classList.contains("open")) {
      const canvas = document.getElementById("scratchpad-canvas");
      if (canvas && canvas.width === 300) {
        const rect = canvas.getBoundingClientRect();
        canvas.width = rect.width || 430;
        canvas.height = rect.height || 310;
      }
    }
  }

  function clearScratchpad() {
    const canvas = document.getElementById("scratchpad-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }

  // Settings Modal
  function openSettingsModal() {
    document.getElementById("settings-modal").classList.add("open");
    document.getElementById("set-default-mode").value = state.settings.defaultMode;
    document.getElementById("set-font-scale").value = String(state.settings.fontScale);
    document.getElementById("set-unsolved-only").checked = state.settings.unsolvedOnly;
    document.getElementById("set-instant-sol").checked = state.settings.practiceInstantSolution;
    document.getElementById("set-timer-enabled").checked = state.settings.defaultTimerEnabled;
  }

  function closeSettingsModal() {
    document.getElementById("settings-modal").classList.remove("open");
  }

  function applySettingsModal() {
    state.settings.defaultMode = document.getElementById("set-default-mode").value;
    state.settings.fontScale = parseFloat(document.getElementById("set-font-scale").value) || 1;
    state.settings.unsolvedOnly = document.getElementById("set-unsolved-only").checked;
    state.settings.practiceInstantSolution = document.getElementById("set-instant-sol").checked;
    state.settings.defaultTimerEnabled = document.getElementById("set-timer-enabled").checked;

    state.filters.onlyUnsolved = state.settings.unsolvedOnly;
    const chk = document.getElementById("filter-unsolved-toggle");
    if (chk) chk.checked = state.settings.unsolvedOnly;

    saveSettings();
    renderModulesGrid();
    if (state.session) renderExamQuestion();
    closeSettingsModal();
    showToast("Default settings saved to LocalStorage!");
  }

  // DOM Ready Initialization
  document.addEventListener("DOMContentLoaded", () => {
    initLocalStorageAndQuestionBank();
    populateCategories();
    updateTopBarUI();
    updateKPIs();
    switchTab(state.activeTab);
    initScratchpad();

    // Event Listeners
    document.getElementById("btn-theme-toggle").addEventListener("click", () => {
      state.settings.theme = state.settings.theme === "dark" ? "light" : "dark";
      saveSettings();
      showToast(`${state.settings.theme === "dark" ? "Dark" : "Light"} Mode saved to LocalStorage`);
    });

    document.getElementById("btn-fullscreen").addEventListener("click", toggleFullScreen);
    document.getElementById("btn-open-settings").addEventListener("click", openSettingsModal);

    document.getElementById("filter-stage").addEventListener("change", e => {
      state.filters.stage = e.target.value;
      renderModulesGrid();
    });

    document.getElementById("filter-category").addEventListener("change", e => {
      state.filters.category = e.target.value;
      renderModulesGrid();
    });

    document.getElementById("filter-search").addEventListener("input", e => {
      state.filters.search = e.target.value;
      renderModulesGrid();
    });

    document.getElementById("filter-unsolved-toggle").addEventListener("change", e => {
      state.filters.onlyUnsolved = e.target.checked;
      state.settings.unsolvedOnly = e.target.checked;
      saveSettings();
      renderModulesGrid();
    });
  });

  // Expose Public API
  window.ChampionsApp = {
    switchTab,
    startModuleMock,
    selectMixedPreset,
    startMixedMock,
    selectOption,
    clearResponse,
    saveAndNext,
    markForReviewAndNext,
    toggleInstantSolution,
    goToQuestion,
    prevQuestion: () => { if (state.session) goToQuestion(state.session.currentIndex - 1); },
    openSubmitModal,
    closeSubmitModal,
    finalizeExamSubmission,
    renderSolutionsReviewList,
    markSingleUnsolved,
    returnToDashboard,
    toggleBookmark: (id) => {
      const targetId = id || (state.session && state.session.questions[state.session.currentIndex]?.id);
      if (targetId) toggleBookmark(targetId);
    },
    renderBookmarksTab,
    practiceBookmarkedQuestions,
    exportProgressJSON,
    resetSolvedQuestions,
    toggleScratchpad,
    clearScratchpad,
    openSettingsModal,
    closeSettingsModal,
    applySettingsModal,
    toggleMobilePalette: () => {
      const el = document.getElementById("exam-right-palette");
      if (el) el.classList.toggle("open");
    }
  };
})();
