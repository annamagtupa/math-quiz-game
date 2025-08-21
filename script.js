(() => {
    "use strict";
  
    // ======= Elements
    const opsInputs = [...document.querySelectorAll(".op")];
    const difficultyEl = document.getElementById("difficulty");
    const modeEl = document.getElementById("mode");
    const timerPerQEl = document.getElementById("timerPerQ");
    const startBtn = document.getElementById("startBtn");
  
    const quizSection = document.getElementById("quiz");
    const resultsSection = document.getElementById("results");
  
    const exprEl = document.getElementById("expr");
    const answerForm = document.getElementById("answerForm");
    const answerEl = document.getElementById("answer");
    const feedbackEl = document.getElementById("feedback");
    const skipBtn = document.getElementById("skipBtn");
  
    const qIndexEl = document.getElementById("qIndex");
    const qTotalEl = document.getElementById("qTotal");
    const scoreEl = document.getElementById("score");
    const bestScoreEl = document.getElementById("bestScore");
    const timerTextEl = document.getElementById("timerText");
    const timerFillEl = document.getElementById("timerFill");
    const progressFillEl = document.getElementById("progressFill");
  
    const finalScoreEl = document.getElementById("finalScore");
    const correctCountEl = document.getElementById("correctCount");
    const wrongCountEl = document.getElementById("wrongCount");
    const historyEl = document.getElementById("history");
    const playAgainBtn = document.getElementById("playAgainBtn");
    const shareBtn = document.getElementById("shareBtn");
    const clearBestBtn = document.getElementById("clearBestBtn");
  
    // ======= State
    const STATE = {
      qTotal: 10,
      qIndex: 0,
      score: 0,
      correct: 0,
      wrong: 0,
      current: null, // {a,b,op,ans}
      history: [],
      mode: "classic",
      perQTimerSec: 0,
      quizTimer: null,
      perQTimer: null,
      quizTimeLeft: 60, // for timed mode
      startedAt: null
    };
  
    // ======= Utils
    const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
    const randInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
  
    function rangeForDifficulty(level) {
      switch (level) {
        case "easy": return [0, 10];
        case "medium": return [0, 50];
        case "hard": return [0, 99];
        case "insane": return [0, 999];
        default: return [0, 50];
      }
    }
  
    function pickOperation() {
      const selected = opsInputs.filter(i => i.checked).map(i => i.value);
      if (selected.length === 0) return "+"; // fallback
      return selected[randInt(0, selected.length - 1)];
    }
  
    function generateQuestion() {
      const [min, max] = rangeForDifficulty(difficultyEl.value);
      const op = pickOperation();
  
      let a = randInt(min, max);
      let b = randInt(min, max);
  
      if (op === "/") {
        // Ensure clean integer division and avoid divide-by-zero.
        b = randInt(1, max || 10);
        const quotient = randInt(min, max > 0 ? Math.min(max, 12) : 10);
        a = b * quotient;
      } else if (op === "-") {
        // Prefer non-negative results for lower levels
        if (difficultyEl.value !== "insane") {
          if (a < b) [a, b] = [b, a];
        }
      }
  
      const ans = compute(a, b, op);
      return { a, b, op, ans };
    }
  
    function compute(a, b, op) {
      switch (op) {
        case "+": return a + b;
        case "-": return a - b;
        case "*": return a * b;
        case "/": return a / b;
        default:  return a + b;
      }
    }
  
    function renderQuestion(q) {
      exprEl.textContent = `${q.a} ${q.op} ${q.b} = ?`;
      answerEl.value = "";
      answerEl.focus();
      feedbackEl.textContent = "";
      feedbackEl.className = "feedback";
    }
  
    function updateProgress() {
      if (STATE.mode === "classic") {
        const pct = ((STATE.qIndex) / STATE.qTotal) * 100;
        progressFillEl.style.width = `${pct}%`;
        qIndexEl.textContent = String(STATE.qIndex);
        qTotalEl.textContent = String(STATE.qTotal);
      } else {
        // Timed: show questions solved as progress (arbitrary pacing)
        const pct = clamp((STATE.correct + STATE.wrong) * 5, 0, 100);
        progressFillEl.style.width = `${pct}%`;
        qIndexEl.textContent = String(STATE.correct + STATE.wrong);
        qTotalEl.textContent = "∞";
      }
      scoreEl.textContent = String(STATE.score);
    }
  
    function readControls() {
      STATE.mode = modeEl.value;
      STATE.qTotal = (STATE.mode === "classic") ? 10 : Infinity;
      STATE.perQTimerSec = timerPerQEl.value === "off" ? 0 : Number(timerPerQEl.value);
    }
  
    // ======= Timers
    function startQuizTimer() {
      clearInterval(STATE.quizTimer);
      if (STATE.mode !== "timed") {
        timerTextEl.textContent = "—";
        timerFillEl.style.width = "0%";
        return;
      }
      STATE.quizTimeLeft = 60;
      timerTextEl.textContent = "60s";
      timerFillEl.style.width = "100%";
      const total = STATE.quizTimeLeft;
  
      STATE.quizTimer = setInterval(() => {
        STATE.quizTimeLeft -= 1;
        timerTextEl.textContent = `${STATE.quizTimeLeft}s`;
        const pct = clamp((STATE.quizTimeLeft / total) * 100, 0, 100);
        timerFillEl.style.width = `${pct}%`;
  
        if (STATE.quizTimeLeft <= 0) {
          finishQuiz();
        }
      }, 1000);
    }
  
    function startPerQuestionTimer() {
      clearInterval(STATE.perQTimer);
      if (!STATE.perQTimerSec) {
        return (timerTextEl.textContent = (STATE.mode === "timed" ? `${STATE.quizTimeLeft}s` : "—"));
      }
  
      let left = STATE.perQTimerSec;
      timerTextEl.textContent = `${left}s`;
      timerFillEl.style.width = "100%";
      const total = left;
  
      STATE.perQTimer = setInterval(() => {
        left -= 1;
        // If quiz is timed, show combined info subtly by using smaller number
        const label = (STATE.mode === "timed") ? `${STATE.quizTimeLeft}s | ${left}s` : `${left}s`;
        timerTextEl.textContent = label;
        const pct = clamp((left / total) * 100, 0, 100);
        timerFillEl.style.width = `${pct}%`;
  
        if (left <= 0) {
          clearInterval(STATE.perQTimer);
          // Count as wrong & move on
          markAnswer(null, false, "⏰ Time's up!");
          nextStep();
        }
      }, 1000);
    }
  
    function stopAllTimers() {
      clearInterval(STATE.quizTimer);
      clearInterval(STATE.perQTimer);
    }
  
    // ======= Flow
    function startQuiz() {
      // At least one operation
      if (!opsInputs.some(i => i.checked)) {
        alert("Please select at least one operation.");
        return;
      }
  
      readControls();
      const best = Number(localStorage.getItem("math_quiz_best") || 0);
      bestScoreEl.textContent = String(best);
  
      // Reset state
      STATE.qIndex = 0;
      STATE.score = 0;
      STATE.correct = 0;
      STATE.wrong = 0;
      STATE.history = [];
      STATE.startedAt = Date.now();
  
      // UI
      resultsSection.classList.add("hidden");
      quizSection.classList.remove("hidden");
      updateProgress();
  
      // Timers
      startQuizTimer();
  
      // First question
      STATE.current = generateQuestion();
      renderQuestion(STATE.current);
      startPerQuestionTimer();
    }
  
    function submitCurrent() {
      const raw = answerEl.value.trim();
      if (raw === "") return;
      const userAns = Number(raw);
      const isCorrect = Number.isFinite(userAns) && (userAns === STATE.current.ans);
  
      markAnswer(userAns, isCorrect);
      nextStep();
    }
  
    function skipCurrent() {
      markAnswer(null, false, "Skipped");
      nextStep();
    }
  
    function markAnswer(userAns, isCorrect, note) {
      stopPerQuestionTimerOnly();
  
      if (isCorrect) {
        STATE.score += 10;
        STATE.correct += 1;
        feedbackEl.textContent = "✔ Correct!";
        feedbackEl.className = "feedback ok";
      } else {
        STATE.score = Math.max(0, STATE.score - 2);
        STATE.wrong += 1;
        const msg = note ?? `✘ ${STATE.current.a} ${STATE.current.op} ${STATE.current.b} = ${STATE.current.ans}`;
        feedbackEl.textContent = msg;
        feedbackEl.className = "feedback no";
      }
  
      // history
      STATE.history.push({
        expr: `${STATE.current.a} ${STATE.current.op} ${STATE.current.b}`,
        correct: STATE.current.ans,
        your: userAns,
        ok: !!isCorrect
      });
    }
  
    function stopPerQuestionTimerOnly() {
      clearInterval(STATE.perQTimer);
    }
  
    function nextStep() {
      if (STATE.mode === "classic") {
        STATE.qIndex += 1;
        updateProgress();
        if (STATE.qIndex > STATE.qTotal) {
          finishQuiz();
          return;
        }
      } else {
        // Timed mode ends via overall timer.
        updateProgress();
      }
  
      STATE.current = generateQuestion();
      renderQuestion(STATE.current);
      startPerQuestionTimer();
    }
  
    function finishQuiz() {
      stopAllTimers();
      quizSection.classList.add("hidden");
      resultsSection.classList.remove("hidden");
  
      finalScoreEl.textContent = String(STATE.score);
      correctCountEl.textContent = String(STATE.correct);
      wrongCountEl.textContent = String(STATE.wrong);
  
      // Save best
      const best = Number(localStorage.getItem("math_quiz_best") || 0);
      if (STATE.score > best) {
        localStorage.setItem("math_quiz_best", String(STATE.score));
        bestScoreEl.textContent = String(STATE.score);
      }
  
      // Render history
      historyEl.innerHTML = "";
      for (const item of STATE.history.slice(-24)) {
        const div = document.createElement("div");
        div.className = `item ${item.ok ? "ok" : "no"}`;
        const yourText = (item.your === null || Number.isNaN(item.your)) ? "—" : item.your;
        div.textContent = `${item.ok ? "✔" : "✘"}  ${item.expr} = ${item.correct}  •  You: ${yourText}`;
        historyEl.appendChild(div);
      }
    }
  
    function playAgain() {
      // Keep previous settings; just restart
      startQuiz();
    }
  
    function shareScore() {
      const seconds = Math.round((Date.now() - STATE.startedAt) / 1000);
      const text = `I scored ${STATE.score} in Math Quiz (${STATE.correct}✔ / ${STATE.wrong}✘ in ${seconds}s)! Try to beat me!`;
      const shareData = { text, title: "Math Quiz" };
      if (navigator.share) {
        navigator.share(shareData).catch(() => {});
      } else {
        navigator.clipboard.writeText(text).then(() => {
          alert("Score copied to clipboard — share it anywhere!");
        }).catch(() => alert(text));
      }
    }
  
    function resetBest() {
      localStorage.removeItem("math_quiz_best");
      bestScoreEl.textContent = "0";
    }
  
    // ======= Events
    startBtn.addEventListener("click", startQuiz);
  
    answerForm.addEventListener("submit", (e) => {
      e.preventDefault();
      submitCurrent();
    });
  
    skipBtn.addEventListener("click", skipCurrent);
  
    // Keyboard: Enter submit, Space skip
    window.addEventListener("keydown", (e) => {
      if (quizSection.classList.contains("hidden")) return;
      if (e.code === "Enter") {
        e.preventDefault();
        submitCurrent();
      } else if (e.code === "Space") {
        e.preventDefault();
        skipCurrent();
      }
    });
  
    playAgainBtn.addEventListener("click", playAgain);
    shareBtn.addEventListener("click", shareScore);
    clearBestBtn.addEventListener("click", resetBest);
  
    // On load, show stored best
    bestScoreEl.textContent = String(Number(localStorage.getItem("math_quiz_best") || 0));
  })();
  