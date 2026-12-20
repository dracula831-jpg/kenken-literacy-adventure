(function () {
  "use strict";

  const STORAGE_KEY = "kenken_literacy_adventure_v1";
  const QUESTIONS = Array.isArray(window.KENKEN_QUESTIONS) ? window.KENKEN_QUESTIONS : [];

  const SUBJECTS = [
    { id: "all", name: "全科綜合", icon: "🌟" },
    { id: "chinese", name: "國語文", icon: "📝" },
    { id: "math", name: "數學幾何", icon: "📐" },
    { id: "science", name: "自然探究", icon: "🔬" },
    { id: "social", name: "社會生活", icon: "🏘️" },
    { id: "english", name: "艾法英語×科普", icon: "🌍" },
  ];

  const SUBJECT_MAP = Object.fromEntries(SUBJECTS.map((s) => [s.id, s]));

  const defaultState = () => ({
    xp: 0,
    masteredIds: [],
    starredIds: [],
    bestStreak: 0,
    currentStreak: 0,
    hintsOn: true,
    soundOn: true,
    selectedSubject: "all",
  });

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      return Object.assign(defaultState(), JSON.parse(raw));
    } catch {
      return defaultState();
    }
  }

  let state = loadState();

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore quota error
    }
  }

  // Audio synthesizer (Web Audio API)
  let audioCtx = null;
  function playTone(freq, duration, type = "sine", vol = 0.12) {
    if (!state.soundOn) return;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === "suspended") audioCtx.resume();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(vol, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + duration);
    } catch {
      // audio not supported
    }
  }

  function sfxClue() {
    playTone(880, 0.11, "triangle", 0.13);
    setTimeout(() => playTone(1174, 0.14, "triangle", 0.12), 70);
  }
  function sfxCorrect() {
    playTone(523, 0.11, "sine", 0.14);
    setTimeout(() => playTone(659, 0.11, "sine", 0.14), 90);
    setTimeout(() => playTone(784, 0.18, "sine", 0.15), 180);
  }
  function sfxWrong() {
    playTone(260, 0.16, "sawtooth", 0.08);
    setTimeout(() => playTone(210, 0.22, "sawtooth", 0.08), 130);
  }

  // Speech synthesis
  function stopSpeaking() {
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }

  function stripMarkup(htmlStr) {
    return String(htmlStr || "")
      .replace(/<table[\s\S]*?<\/table>/gi, "（請觀察表格數據）")
      .replace(/<[^>]+>/g, " ")
      .replace(/\[\[([^\]]+)\]\]/g, "$1")
      .replace(/\*\*([^*]+)\*\*/g, "$1")
      .replace(/\s+/g, " ")
      .trim();
  }

  function speakQuestion(q) {
    if (!("speechSynthesis" in window)) return;
    stopSpeaking();
    const parts = [];
    if (q.passage) parts.push(stripMarkup(q.passage));
    parts.push(stripMarkup(q.question));
    const u = new SpeechSynthesisUtterance(parts.join("。 "));
    u.lang = q.lang || "zh-TW";
    u.rate = u.lang.startsWith("en") ? 0.92 : 1.0;
    window.speechSynthesis.speak(u);
  }

  // Rank helper
  function getRank(xp) {
    if (xp >= 1500) return { lv: 6, title: "傳奇全科神探" };
    if (xp >= 1000) return { lv: 5, title: "首席素養偵探長" };
    if (xp >= 600) return { lv: 4, title: "金星破案神探" };
    if (xp >= 300) return { lv: 3, title: "進階線索獵人" };
    if (xp >= 100) return { lv: 2, title: "陽光書房偵探" };
    return { lv: 1, title: "見習小神探" };
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function formatOptionText(txt) {
    return String(txt).replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  }

  // Session state
  let session = {
    mode: "micro",
    modeLabel: "10 題微任務",
    queue: [],
    index: 0,
    correctCount: 0,
    clueBonusTotal: 0,
    xpEarned: 0,
    answered: false,
    foundCluesInQ: new Set(),
    totalCluesInQ: 0,
  };

  // Views
  const views = {
    lobby: document.getElementById("view-lobby"),
    quiz: document.getElementById("view-quiz"),
    result: document.getElementById("view-result"),
    atlas: document.getElementById("view-atlas"),
  };

  function showView(name) {
    stopSpeaking();
    Object.entries(views).forEach(([k, el]) => {
      el.classList.toggle("hidden", k !== name);
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function syncTopbar() {
    const rank = getRank(state.xp);
    document.getElementById("rank-display").textContent = `Lv.${rank.lv} ${rank.title}・${state.xp} XP`;

    const hintBtn = document.getElementById("btn-hint-toggle");
    hintBtn.textContent = state.hintsOn ? "🌱 提示底線：開" : "🔍 提示底線：關";
    hintBtn.classList.toggle("active", state.hintsOn);
    document.body.classList.toggle("hints-on", state.hintsOn);

    const soundBtn = document.getElementById("btn-sound-toggle");
    soundBtn.textContent = state.soundOn ? "🔊 音效：開" : "🔇 音效：關";
    soundBtn.classList.toggle("active", state.soundOn);
  }

  function renderLobby() {
    syncTopbar();
    document.getElementById("stat-mastered").textContent = state.masteredIds.length;
    document.getElementById("stat-starred").textContent = state.starredIds.length;
    document.getElementById("stat-streak").textContent = state.bestStreak;

    const revTotal = QUESTIONS.filter((q) => q.isReverse).length;
    document.getElementById("reverse-count-label").textContent = `挑戰 ${revTotal} 題反向陷阱 →`;
    document.getElementById("starred-count-label").textContent = `目前 ${state.starredIds.length} 題待複習 →`;

    const grid = document.getElementById("subject-grid");
    grid.innerHTML = "";
    SUBJECTS.forEach((subj) => {
      const pool = subj.id === "all" ? QUESTIONS : QUESTIONS.filter((q) => q.subject === subj.id);
      const done = pool.filter((q) => state.masteredIds.includes(q.id)).length;
      const pct = pool.length ? Math.round((done / pool.length) * 100) : 0;

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "subj-card" + (state.selectedSubject === subj.id ? " selected" : "");
      btn.innerHTML = `
        <div class="subj-top">
          <span class="subj-name">${subj.icon} ${subj.name}</span>
          <span class="subj-count">${done}/${pool.length}</span>
        </div>
        <div class="mini-bar"><div class="mini-fill" style="width:${pct}%"></div></div>
      `;
      btn.addEventListener("click", () => {
        state.selectedSubject = subj.id;
        saveState();
        renderLobby();
      });
      grid.appendChild(btn);
    });

    showView("lobby");
  }

  function startMode(mode) {
    let pool = [];
    let label = "10 題微任務";

    if (mode === "micro") {
      pool = state.selectedSubject === "all"
        ? QUESTIONS
        : QUESTIONS.filter((q) => q.subject === state.selectedSubject);
      const subjName = SUBJECT_MAP[state.selectedSubject]?.name || "全科綜合";
      label = `🎯 ${subjName}・微任務`;
      // Prioritize unmastered questions first
      const unmastered = shuffle(pool.filter((q) => !state.masteredIds.includes(q.id)));
      const mastered = shuffle(pool.filter((q) => state.masteredIds.includes(q.id)));
      pool = unmastered.concat(mastered).slice(0, 10);
    } else if (mode === "reverse") {
      pool = shuffle(QUESTIONS.filter((q) => q.isReverse)).slice(0, 10);
      label = "⚠️ 反向陷阱特訓營";
    } else if (mode === "starred") {
      pool = shuffle(QUESTIONS.filter((q) => state.starredIds.includes(q.id)));
      label = "⭐ 易錯星號特訓";
      if (!pool.length) {
        alert("目前沒有星號收藏題目喔！答錯的題目會自動加入，你也可以在答題或圖鑑中手動點選 ☆ 收藏。");
        return;
      }
    }

    session = {
      mode,
      modeLabel: label,
      queue: pool,
      index: 0,
      correctCount: 0,
      clueBonusTotal: 0,
      xpEarned: 0,
      answered: false,
      foundCluesInQ: new Set(),
      totalCluesInQ: 0,
    };

    showView("quiz");
    renderCurrentQuestion();
  }

  function bindKeywordTokens(containerEl) {
    const tokens = containerEl.querySelectorAll(".kw-token");
    tokens.forEach((tok) => {
      tok.addEventListener("click", () => {
        const keyId = tok.dataset.kwId;
        if (session.foundCluesInQ.has(keyId)) return;
        session.foundCluesInQ.add(keyId);
        tok.classList.add("found");
        session.clueBonusTotal += 5;
        session.xpEarned += 5;
        state.xp += 5;
        saveState();
        syncTopbar();
        sfxClue();
        updateDetectiveStatus();
      });
    });
  }

  function injectKeywordMarkup(rawText, counterRef) {
    return String(rawText || "").replace(/\[\[([^\]]+)\]\]/g, (_, word) => {
      const id = `kw-${counterRef.count++}`;
      return `<span class="kw-token" data-kw-id="${id}" role="button" tabindex="0">${word}</span>`;
    });
  }

  function updateDetectiveStatus() {
    const statusEl = document.getElementById("detective-status");
    const found = session.foundCluesInQ.size;
    const total = session.totalCluesInQ;
    if (total === 0) {
      statusEl.textContent = "本題無隱藏關鍵詞，請細心讀題！";
    } else if (found >= total) {
      statusEl.textContent = `🎉 全部線索已鎖定 (${found}/${total})！`;
    } else {
      statusEl.textContent = `已找到 ${found} / ${total} 個線索（點詞 +5 分）`;
    }
    document.getElementById("quiz-score-live").textContent = `本局經驗：+${session.xpEarned} XP`;
  }

  function renderCurrentQuestion() {
    stopSpeaking();
    const q = session.queue[session.index];
    if (!q) {
      renderResult();
      return;
    }

    session.answered = false;
    session.foundCluesInQ = new Set();

    const total = session.queue.length;
    document.getElementById("quiz-mode-badge").textContent = session.modeLabel;
    document.getElementById("quiz-counter").textContent = `第 ${session.index + 1} / ${total} 題`;
    document.getElementById("quiz-progress-fill").style.width = `${Math.round((session.index / total) * 100)}%`;

    const subj = SUBJECT_MAP[q.subject] || { icon: "📘", name: q.subject };
    document.getElementById("q-subject-tag").textContent = `${subj.icon} ${subj.name}・${q.id}`;
    document.getElementById("q-unit-tag").textContent = q.unit;
    document.getElementById("q-reverse-tag").classList.toggle("hidden", !q.isReverse);

    updateStarBtn(q.id);

    const diagramEl = document.getElementById("q-diagram");
    if (q.diagram) {
      diagramEl.innerHTML = q.diagram;
      diagramEl.classList.remove("hidden");
    } else {
      diagramEl.innerHTML = "";
      diagramEl.classList.add("hidden");
    }

    const kwCounter = { count: 0 };
    const passageEl = document.getElementById("q-passage");
    if (q.passage) {
      passageEl.innerHTML = injectKeywordMarkup(q.passage, kwCounter);
      passageEl.classList.remove("hidden");
      bindKeywordTokens(passageEl);
    } else {
      passageEl.innerHTML = "";
      passageEl.classList.add("hidden");
    }

    const stemEl = document.getElementById("q-stem");
    stemEl.innerHTML = injectKeywordMarkup(q.question, kwCounter);
    bindKeywordTokens(stemEl);

    session.totalCluesInQ = kwCounter.count;
    updateDetectiveStatus();

    const optList = document.getElementById("options-list");
    optList.innerHTML = "";
    q.options.forEach((optText, idx) => {
      const row = document.createElement("div");
      row.className = "option-row";

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "option-btn";
      btn.innerHTML = formatOptionText(optText);
      btn.addEventListener("click", () => handleAnswer(idx));

      const elim = document.createElement("button");
      elim.type = "button";
      elim.className = "elim-btn";
      elim.textContent = "✕ 排除";
      elim.title = "用刪去法劃掉這個選項";
      elim.addEventListener("click", () => {
        if (session.answered) return;
        const isOn = btn.classList.toggle("eliminated");
        elim.classList.toggle("active", isOn);
        elim.textContent = isOn ? "↩ 還原" : "✕ 排除";
      });

      row.appendChild(btn);
      row.appendChild(elim);
      optList.appendChild(row);
    });

    document.getElementById("feedback-box").classList.add("hidden");
  }

  function updateStarBtn(qid) {
    const isStarred = state.starredIds.includes(qid);
    const btn = document.getElementById("btn-star-current");
    btn.textContent = isStarred ? "⭐ 已收藏" : "☆ 收藏";
    btn.classList.toggle("starred", isStarred);
  }

  function handleAnswer(chosenIdx) {
    if (session.answered) return;
    session.answered = true;

    const q = session.queue[session.index];
    const isRight = chosenIdx === q.answer;
    const rows = document.querySelectorAll("#options-list .option-row");

    rows.forEach((row, idx) => {
      const btn = row.querySelector(".option-btn");
      const elim = row.querySelector(".elim-btn");
      btn.disabled = true;
      elim.disabled = true;
      if (idx === q.answer) btn.classList.add("correct");
      if (idx === chosenIdx && !isRight) btn.classList.add("wrong");
    });

    // Reveal unfound keywords automatically after answering
    document.querySelectorAll("#question-card .kw-token").forEach((el) => el.classList.add("found"));

    if (isRight) {
      session.correctCount += 1;
      session.xpEarned += 20;
      state.xp += 20;
      state.currentStreak += 1;
      if (state.currentStreak > state.bestStreak) state.bestStreak = state.currentStreak;
      if (!state.masteredIds.includes(q.id)) state.masteredIds.push(q.id);
      sfxCorrect();
    } else {
      state.currentStreak = 0;
      if (!state.starredIds.includes(q.id)) state.starredIds.push(q.id);
      sfxWrong();
    }

    saveState();
    syncTopbar();
    updateStarBtn(q.id);
    document.getElementById("quiz-score-live").textContent = `本局經驗：+${session.xpEarned} XP`;

    const fb = document.getElementById("feedback-box");
    fb.className = "feedback-box " + (isRight ? "is-correct" : "is-wrong");
    document.getElementById("feedback-title").textContent = isRight
      ? "✅ 太神啦！破案成功（+20 XP）"
      : "❌ 差一點點！已自動加入「⭐ 易錯星號」方便複習";
    document.getElementById("feedback-exp").textContent = `【神探解析】${q.explanation}`;
    document.getElementById("feedback-tip").textContent = `💡 破案小撇步：${q.parentTip}`;
    document.getElementById("btn-next-q").textContent =
      session.index + 1 >= session.queue.length ? "查看任務結算 🏆" : "下一題 →";
    fb.classList.remove("hidden");
  }

  function renderResult() {
    const total = session.queue.length;
    const acc = total ? Math.round((session.correctCount / total) * 100) : 0;

    document.getElementById("result-emoji").textContent = acc >= 90 ? "🏆" : acc >= 70 ? "🎉" : "💪";
    document.getElementById("result-title").textContent =
      acc === 100 ? "完美全對！KenKen 真是超級神探！" : acc >= 80 ? "表現超棒！素養實力大躍進！" : "完成特訓！錯題都已經收進星號本囉！";
    document.getElementById("result-subtitle").textContent = `${session.modeLabel}・正確率 ${acc}%`;
    document.getElementById("res-correct").textContent = `${session.correctCount} / ${total}`;
    document.getElementById("res-clue-bonus").textContent = `+${session.clueBonusTotal}`;
    document.getElementById("res-total-xp").textContent = `+${session.xpEarned} XP`;

    showView("result");
  }

  // Atlas
  function renderAtlas() {
    const keyword = document.getElementById("atlas-search").value.trim().toLowerCase();
    const subj = document.getElementById("atlas-subject").value;
    const ftype = document.getElementById("atlas-filter-type").value;

    const filtered = QUESTIONS.filter((q) => {
      if (subj !== "all" && q.subject !== subj) return false;
      if (ftype === "reverse" && !q.isReverse) return false;
      if (ftype === "starred" && !state.starredIds.includes(q.id)) return false;
      if (ftype === "unmastered" && state.masteredIds.includes(q.id)) return false;
      if (keyword) {
        const blob = `${q.id} ${q.unit} ${q.passage} ${q.question} ${q.options.join(" ")} ${q.explanation}`.toLowerCase();
        if (!blob.includes(keyword)) return false;
      }
      return true;
    });

    document.getElementById("atlas-count").textContent = `符合條件：共 ${filtered.length} 題（總題庫 ${QUESTIONS.length} 題）`;
    const list = document.getElementById("atlas-list");
    list.innerHTML = "";

    filtered.forEach((q) => {
      const s = SUBJECT_MAP[q.subject] || { icon: "📘", name: q.subject };
      const isMastered = state.masteredIds.includes(q.id);
      const isStarred = state.starredIds.includes(q.id);

      const card = document.createElement("div");
      card.className = "atlas-item";
      card.innerHTML = `
        <div class="atlas-item-head">
          <div class="q-tags">
            <span class="tag tag-subject">${s.icon} ${q.id}</span>
            <span class="tag tag-unit">${q.unit}</span>
            ${q.isReverse ? '<span class="tag tag-reverse">⚠️ 反向題</span>' : ""}
            ${isMastered ? '<span class="tag" style="background:#dcfce7;color:#166534;">✅ 已破解</span>' : ""}
          </div>
          <button type="button" class="tool-btn ${isStarred ? "starred" : ""}" data-star-id="${q.id}">
            ${isStarred ? "⭐ 已收藏" : "☆ 收藏"}
          </button>
        </div>
        ${q.diagram ? `<div class="q-diagram">${q.diagram}</div>` : ""}
        ${q.passage ? `<div class="q-passage">${q.passage.replace(/\[\[([^\]]+)\]\]/g, "<strong>$1</strong>")}</div>` : ""}
        <div class="atlas-q">${q.question.replace(/\[\[([^\]]+)\]\]/g, "<strong>$1</strong>")}</div>
        <div class="atlas-ans">
          <div><strong>正確答案：</strong>${formatOptionText(q.options[q.answer])}</div>
          <div style="margin-top:4px;"><strong>解析：</strong>${q.explanation}</div>
          <div style="margin-top:4px;color:#92400e;"><strong>💡 提示：</strong>${q.parentTip}</div>
        </div>
      `;
      card.querySelector("[data-star-id]").addEventListener("click", () => {
        toggleStar(q.id);
        renderAtlas();
      });
      list.appendChild(card);
    });
  }

  function toggleStar(qid) {
    const idx = state.starredIds.indexOf(qid);
    if (idx >= 0) state.starredIds.splice(idx, 1);
    else state.starredIds.push(qid);
    saveState();
  }

  // Event listeners
  document.getElementById("btn-home").addEventListener("click", renderLobby);
  document.getElementById("btn-back-lobby").addEventListener("click", renderLobby);
  document.getElementById("btn-result-home").addEventListener("click", renderLobby);
  document.getElementById("btn-atlas-back").addEventListener("click", renderLobby);

  document.getElementById("btn-hint-toggle").addEventListener("click", () => {
    state.hintsOn = !state.hintsOn;
    saveState();
    syncTopbar();
  });

  document.getElementById("btn-sound-toggle").addEventListener("click", () => {
    state.soundOn = !state.soundOn;
    saveState();
    syncTopbar();
  });

  document.getElementById("btn-mode-micro").addEventListener("click", () => startMode("micro"));
  document.getElementById("btn-mode-reverse").addEventListener("click", () => startMode("reverse"));
  document.getElementById("btn-mode-starred").addEventListener("click", () => startMode("starred"));
  document.getElementById("btn-mode-atlas").addEventListener("click", () => {
    showView("atlas");
    renderAtlas();
  });

  document.getElementById("btn-next-q").addEventListener("click", () => {
    session.index += 1;
    renderCurrentQuestion();
  });

  document.getElementById("btn-retry-mode").addEventListener("click", () => startMode(session.mode));

  document.getElementById("btn-speak").addEventListener("click", () => {
    const q = session.queue[session.index];
    if (q) speakQuestion(q);
  });

  document.getElementById("btn-star-current").addEventListener("click", () => {
    const q = session.queue[session.index];
    if (!q) return;
    toggleStar(q.id);
    updateStarBtn(q.id);
  });

  document.getElementById("atlas-search").addEventListener("input", renderAtlas);
  document.getElementById("atlas-subject").addEventListener("change", renderAtlas);
  document.getElementById("atlas-filter-type").addEventListener("change", renderAtlas);

  document.getElementById("btn-reset-progress").addEventListener("click", () => {
    if (!confirm("確定要清除所有 XP、已破解紀錄與星號收藏嗎？")) return;
    state = defaultState();
    saveState();
    renderLobby();
  });

  // Boot
  renderLobby();
})();
// KenKen Literacy Adventure v3.0 (Full Reading Passages + 40 SVG Diagrams)
