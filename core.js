/* 简化版核心：题库、组卷、判分、错题本、最近试卷 */
(function () {
  'use strict';

  const DATA = window.APP_DATA;
  const CATEGORIES = DATA.categories;
  const CATEGORY_MAP = {};
  CATEGORIES.forEach(function (category) {
    CATEGORY_MAP[category.id] = category;
  });

  const WRONG_KEY = 'STUDY_WEB_WRONG_V1';
  const HISTORY_KEY = 'STUDY_WEB_HISTORY_V1';
  const LAST_KEY = 'STUDY_WEB_LAST_RESULT_V1';

  function readJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (err) {
      return fallback;
    }
  }

  function writeJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (err) {
      console.error('localStorage write failed', key, err);
      return false;
    }
  }

  function getCategory(id) {
    return CATEGORY_MAP[id] || null;
  }

  function getDefaultCategory() {
    return CATEGORIES[0] || null;
  }

  function shuffle(list) {
    const arr = list.slice();
    for (let i = arr.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  function isAnswered(question, answer) {
    if (question.type === 'multiple') {
      return Array.isArray(answer) && answer.length > 0;
    }
    if (question.type === 'fill') {
      return typeof answer === 'string' && answer.trim() !== '';
    }
    return typeof answer === 'number';
  }

  function normalizeFill(value) {
    return String(value == null ? '' : value)
      .trim()
      .toLowerCase()
      .replace(/\s+/g, '');
  }

  function isCorrect(question, answer) {
    if (question.type === 'multiple') {
      if (!Array.isArray(answer)) {
        return false;
      }
      const expected = (question.answer || []).slice().sort(function (a, b) { return a - b; });
      const actual = answer.slice().sort(function (a, b) { return a - b; });
      return expected.length === actual.length && expected.every(function (value, index) {
        return value === actual[index];
      });
    }
    if (question.type === 'fill') {
      const actual = normalizeFill(answer);
      const accepted = [question.answer].concat(question.acceptable || []).map(normalizeFill);
      return actual !== '' && accepted.indexOf(actual) !== -1;
    }
    return answer === question.answer;
  }

  function formatAnswer(question, answer) {
    const options = Array.isArray(question.options) ? question.options : [];
    if (question.type === 'multiple') {
      if (!Array.isArray(answer) || answer.length === 0) {
        return '未作答';
      }
      return answer.slice().sort(function (a, b) { return a - b; }).map(function (index) {
        return options[index] || ('选项' + (index + 1));
      }).join('、');
    }
    if (question.type === 'fill') {
      return String(answer || '').trim() || '未作答';
    }
    if (typeof answer === 'number') {
      return options[answer] || ('选项' + (answer + 1));
    }
    return '未作答';
  }

  function buildPaper(category, count, singleMin, singleMax) {
    const bank = category.questions || [];
    const target = Math.max(0, Math.min(count || category.questionCount, bank.length));
    if (category.typeQuotas) {
      const picked = [];
      Object.keys(category.typeQuotas).forEach(function (type) {
        const quota = Math.min(category.typeQuotas[type], target - picked.length);
        const pool = shuffle(bank.filter(function (q) { return q.type === type; }));
        picked.push.apply(picked, pool.slice(0, Math.max(0, quota)));
      });
      const used = {};
      picked.forEach(function (q) { used[q.id] = true; });
      if (picked.length < target) {
        const remaining = shuffle(bank.filter(function (q) { return !used[q.id]; }));
        picked.push.apply(picked, remaining.slice(0, target - picked.length));
      }
      return shuffle(picked.slice(0, target)).map(function (q) {
        return Object.assign({}, q, {
          categoryId: category.id,
          categoryName: category.name
        });
      });
    }
    const singles = shuffle(bank.filter(function (q) { return q.type === 'single'; }));
    const judges = shuffle(bank.filter(function (q) { return q.type === 'judge'; }));
    const low = Math.min(singleMin, singleMax);
    const high = Math.max(singleMin, singleMax);
    let singleCount = Math.floor(Math.random() * (high - low + 1)) + low;
    singleCount = Math.max(0, Math.min(singleCount, singles.length, target));
    const judgeCount = Math.min(target - singleCount, judges.length);
    const pickedSingles = singles.slice(0, singleCount);
    const pickedJudges = judges.slice(0, judgeCount);
    const remaining = target - pickedSingles.length - pickedJudges.length;
    if (remaining > 0) {
      const rest = shuffle(singles.slice(singleCount).concat(judges.slice(judgeCount)))
        .slice(0, remaining);
      rest.forEach(function (q) {
        if (q.type === 'single') {
          pickedSingles.push(q);
        } else {
          pickedJudges.push(q);
        }
      });
    }
    return shuffle(pickedSingles.concat(pickedJudges)).map(function (q) {
      return Object.assign({}, q, {
        categoryId: category.id,
        categoryName: category.name
      });
    });
  }

  function buildWrongPractice(list) {
    return shuffle(list).map(function (q) {
      return Object.assign({}, q, {
        categoryId: q.categoryId || 'electrician',
        categoryName: q.categoryName || '考试'
      });
    });
  }

  function grade(questions, answers, passScore) {
    let correctCount = 0;
    let unansweredCount = 0;
    const wrongQuestions = [];
    const details = [];
    questions.forEach(function (q, index) {
      const userAnswer = answers[index] === undefined ? null : answers[index];
      const correct = isCorrect(q, userAnswer);
      const answered = isAnswered(q, userAnswer);
      if (!answered) {
        unansweredCount += 1;
      }
      if (correct) {
        correctCount += 1;
      } else {
        wrongQuestions.push(Object.assign({}, q, { userAnswer: userAnswer }));
      }
      details.push(Object.assign({}, q, {
        userAnswer: userAnswer,
        isCorrect: correct
      }));
    });
    const total = questions.length;
    const score = total > 0 ? Math.round((correctCount / total) * 100) : 0;
    const passLine = typeof passScore === 'number' ? passScore : 60;
    return {
      total: total,
      score: score,
      correctCount: correctCount,
      wrongCount: wrongQuestions.length,
      unansweredCount: unansweredCount,
      answeredCount: total - unansweredCount,
      passed: score >= passLine,
      passScore: passLine,
      level: score >= 90 ? '优秀' : score >= 75 ? '良好' : score >= passLine ? '及格' : '不及格',
      wrongQuestions: wrongQuestions,
      paper: details
    };
  }

  function formatTime(seconds) {
    const safe = Math.max(0, Math.floor(seconds));
    const h = Math.floor(safe / 3600);
    const m = Math.floor((safe % 3600) / 60);
    const s = safe % 60;
    if (h > 0) {
      return h + ':' + String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
    }
    return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
  }

  function formatDuration(seconds) {
    const safe = Math.max(0, Math.floor(seconds));
    const m = Math.floor(safe / 60);
    const s = safe % 60;
    return m > 0 ? m + ' 分 ' + (s > 0 ? s + ' 秒' : '') : s + ' 秒';
  }

  function wrongKey(q) {
    return (q.categoryId || 'electrician') + '::' + q.id;
  }

  function decorateWrong(item) {
    const options = Array.isArray(item.options) ? item.options : [];
    return Object.assign({}, item, {
      key: item.key || wrongKey(item),
      correctText: formatAnswer(item, item.answer),
      userAnswerText: formatAnswer(item, item.userAnswer),
      categoryName: item.categoryName || (getCategory(item.categoryId) || {}).name || '考试'
    });
  }

  function getWrongbook(categoryId) {
    let list = readJSON(WRONG_KEY, []);
    if (!Array.isArray(list)) {
      list = [];
    }
    list = list.map(decorateWrong);
    if (categoryId && categoryId !== 'all') {
      list = list.filter(function (item) {
        return (item.categoryId || 'electrician') === categoryId;
      });
    }
    return list.sort(function (a, b) {
      return (b.updatedAt || 0) - (a.updatedAt || 0);
    });
  }

  function addWrongQuestions(wrongQuestions) {
    if (!wrongQuestions || wrongQuestions.length === 0) {
      return;
    }
    const list = readJSON(WRONG_KEY, []);
    const map = {};
    (Array.isArray(list) ? list : []).forEach(function (item) {
      map[item.key || wrongKey(item)] = item;
    });
    const now = Date.now();
    wrongQuestions.forEach(function (q) {
      const key = wrongKey(q);
      const existing = map[key];
      map[key] = {
        key: key,
        id: q.id,
        categoryId: q.categoryId || 'electrician',
        categoryName: q.categoryName || (getCategory(q.categoryId) || {}).name || '考试',
        type: q.type,
        typeName: q.typeName || (q.type === 'judge' ? '判断题' : '单选题'),
        question: q.question,
        options: (q.options || []).slice(),
        answer: q.answer,
        acceptable: (q.acceptable || []).slice(),
        explanation: q.explanation || '暂无解析。',
        userAnswer: q.userAnswer === undefined ? null : q.userAnswer,
        wrongCount: existing ? (existing.wrongCount || 1) + 1 : 1,
        updatedAt: now
      };
    });
    writeJSON(WRONG_KEY, Object.keys(map).map(function (key) { return map[key]; }));
  }

  function removeWrong(key) {
    const list = readJSON(WRONG_KEY, []).filter(function (item) {
      return (item.key || wrongKey(item)) !== key;
    });
    writeJSON(WRONG_KEY, list);
  }

  function clearWrong(categoryId) {
    if (!categoryId || categoryId === 'all') {
      writeJSON(WRONG_KEY, []);
      return;
    }
    const list = readJSON(WRONG_KEY, []).filter(function (item) {
      return (item.categoryId || 'electrician') !== categoryId;
    });
    writeJSON(WRONG_KEY, list);
  }

  function getHistory() {
    const list = readJSON(HISTORY_KEY, []);
    return Array.isArray(list) ? list : [];
  }

  function saveHistory(record) {
    const list = getHistory();
    list.unshift(record);
    writeJSON(HISTORY_KEY, list.slice(0, 20));
  }

  function getLastResult() {
    return readJSON(LAST_KEY, null);
  }

  function saveLastResult(result) {
    writeJSON(LAST_KEY, result);
  }

  window.STUDY_CORE = {
    DATA: DATA,
    CATEGORIES: CATEGORIES,
    getCategory: getCategory,
    getDefaultCategory: getDefaultCategory,
    buildPaper: buildPaper,
    buildWrongPractice: buildWrongPractice,
    grade: grade,
    isAnswered: isAnswered,
    isCorrect: isCorrect,
    formatAnswer: formatAnswer,
    formatTime: formatTime,
    formatDuration: formatDuration,
    getWrongbook: getWrongbook,
    addWrongQuestions: addWrongQuestions,
    removeWrong: removeWrong,
    clearWrong: clearWrong,
    getHistory: getHistory,
    saveHistory: saveHistory,
    getLastResult: getLastResult,
    saveLastResult: saveLastResult
  };
})();
