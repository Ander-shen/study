(function () {
  'use strict';

  const C = window.STUDY_CORE;
  const CATEGORIES = C.CATEGORIES;
  const KEYPOINTS = C.DATA.keypoints || {};
  const app = document.getElementById('app');

  const state = {
    exam: null,
    examTimer: null,
    showSheet: false,
    paperFilter: 'all',
    qType: 'all',
    qKeyword: '',
    qLimit: 20,
    qExpanded: {},
    jpLevel: 'all',
    jpKeyword: '',
    fiLevel: 'all',
    fiKeyword: ''
  };

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // 题目里的全角空格显示为明显的填空下划线
  function formatBlank(text) {
    return esc(text).replace(/　/g, '<span class="fill-blank" aria-label="空格"></span>');
  }

  function toast(message) {
    const root = document.getElementById('toast-root');
    root.innerHTML = '<div class="toast">' + esc(message) + '</div>';
    clearTimeout(toast._timer);
    toast._timer = setTimeout(function () { root.innerHTML = ''; }, 1800);
  }

  function dialog(title, message, options) {
    const opts = options || {};
    const confirmText = opts.confirmText || '确定';
    const cancelText = opts.cancelText === null ? '' : (opts.cancelText || '取消');
    return new Promise(function (resolve) {
      const root = document.getElementById('modal-root');
      root.innerHTML = '<div class="modal-mask"><div class="modal-card">' +
        '<div class="modal-title">' + esc(title) + '</div>' +
        '<div class="modal-text">' + esc(message).replace(/\n/g, '<br>') + '</div>' +
        '<div class="modal-actions">' +
          (cancelText ? '<button class="btn btn-ghost" data-modal-cancel>' + esc(cancelText) + '</button>' : '') +
          '<button class="btn btn-primary" data-modal-confirm>' + esc(confirmText) + '</button>' +
        '</div></div></div>';
      function close(value) {
        root.innerHTML = '';
        resolve(value);
      }
      const cancel = root.querySelector('[data-modal-cancel]');
      if (cancel) {
        cancel.onclick = function () { close(false); };
      }
      root.querySelector('[data-modal-confirm]').onclick = function () { close(true); };
    });
  }

  function navigate(path, params) {
    const query = new URLSearchParams();
    Object.keys(params || {}).forEach(function (key) {
      if (params[key] !== undefined && params[key] !== null && params[key] !== '') {
        query.set(key, params[key]);
      }
    });
    location.hash = '#/' + path + (query.toString() ? '?' + query.toString() : '');
  }

  function parseRoute() {
    const raw = (location.hash || '#/projects').slice(2);
    const parts = raw.split('?');
    const path = parts[0] || 'projects';
    const params = {};
    new URLSearchParams(parts[1] || '').forEach(function (value, key) { params[key] = value; });
    return { path: path, params: params };
  }

  function topbar(title, back) {
    return '<header class="topbar">' +
      (back ? '<button class="back-btn" data-action="back" aria-label="返回">‹</button>' : '<span class="back-placeholder"></span>') +
      '<div class="topbar-title">' + esc(title) + '</div><span class="back-placeholder"></span></header>';
  }

  function page(content, options) {
    const opts = options || {};
    return '<div class="shell">' + (opts.back ? topbar(opts.title || '', true) : '') +
      '<main class="view">' + content + '</main></div>';
  }

  function emptyState(icon, title, desc, button) {
    return '<div class="empty-state"><div class="empty-icon">' + esc(icon) + '</div>' +
      '<div class="empty-title">' + esc(title) + '</div><div class="empty-desc">' + esc(desc) + '</div>' +
      (button || '') + '</div>';
  }

  function guideHtml(categoryId) {
    const guide = window.STUDY_GUIDES && window.STUDY_GUIDES[categoryId];
    if (!guide) {
      return '';
    }
    return '<section class="study-guide-card">' +
      '<div class="study-guide-title">学习指南</div>' +
      '<div class="study-guide-row"><span>重点</span><p>' + esc(guide.focus) + '</p></div>' +
      '<div class="study-guide-row"><span>常用吗</span><p>' + esc(guide.common) + '</p></div>' +
      '<div class="study-guide-row"><span>易错点</span><p>' + esc(guide.mistake) + '</p></div>' +
      '<div class="study-guide-row"><span>教学方式</span><div class="study-guide-methods">' +
        (guide.methods || []).map(function (method) { return '<span>' + esc(method) + '</span>'; }).join('') +
      '</div></div></section>';
  }

  function formatDate(timestamp) {
    const d = new Date(timestamp);
    const p = function (n) { return String(n).padStart(2, '0'); };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }

  function categoryFromParams(params) {
    return C.getCategory(params.category || '') || C.getDefaultCategory();
  }

  function categoryHistory(categoryId) {
    return C.getHistory().filter(function (item) { return item.categoryId === categoryId; });
  }

  // ---------- 选择学习类型 ----------

  function renderLanding() {
    const cards = CATEGORIES.map(function (category) {
      const wrong = C.getWrongbook(category.id).length;
      return '<button class="project-card theme-' + esc(category.theme) + '" data-action="enter-category" data-id="' + esc(category.id) + '">' +
        '<div class="project-top">' +
          '<div class="project-icon">' + esc(category.icon) + '</div>' +
          '<div class="project-main">' +
            '<div class="project-title-row"><span class="project-title">' + esc(category.name) + '</span>' +
              (category.isSample ? '<span class="sample-tag">示例题库</span>' : '') +
            '</div>' +
            '<div class="project-sub">' + esc(category.subtitle) + '</div>' +
            '<div class="project-desc">' + esc(category.description) + '</div>' +
          '</div><span class="project-arrow">›</span>' +
        '</div>' +
        '<div class="project-meta">' +
          '<span><strong>' + category.bankCount + '</strong> 题库</span>' +
          '<span><strong>' + category.questionCount + '</strong> ' + ((category.id === 'japanese' || category.id === 'finnish') ? '题/级' : '题/卷') + '</span>' +
          '<span><strong>' + category.durationMinutes + '</strong> 分钟</span>' +
          '<span><strong>' + wrong + '</strong> 错题</span>' +
        '</div>' +
      '</button>';
    }).join('');

    app.innerHTML = '<div class="shell"><main class="view landing-view">' +
      '<div class="landing-layout">' +
        '<section class="landing-hero">' +
          '<div class="landing-kicker">ONLINE EXAM</div>' +
          '<div class="landing-logo">考</div>' +
          '<h1>选择你想学习的方向</h1>' +
          '<p>电工、社工、消防三类题库。选一个类型，开始刷题和复习。</p>' +
          '<div class="auth-tags"><span>随机组卷</span><span>完整试卷</span><span>错题复习</span><span>易错点</span></div>' +
        '</section>' +
        '<div class="landing-content">' +
          '<div class="section-title"><h2>学习类型</h2><span>点击进入</span></div>' +
          '<div class="project-list">' + cards + '</div>' +
          '<div class="landing-note">免费网页版 · 无需登录 · 数据保存在本机浏览器</div>' +
        '</div>' +
      '</div>' +
    '</main></div>';
    document.title = '选择学习类型 · 考证刷题';
  }

  // ---------- 类型首页 ----------

  function renderHome(params) {
    const category = categoryFromParams(params);
    const wrong = C.getWrongbook(category.id);
    const history = categoryHistory(category.id);
    const last = history[0];
    const points = KEYPOINTS[category.id] || [];
    const isJapanese = category.id === 'japanese';
    const isFinnish = category.id === 'finnish';
    const totalCorrect = history.reduce(function (sum, item) { return sum + (item.correctCount || 0); }, 0);
    const totalQuestions = history.reduce(function (sum, item) { return sum + (item.total || 0); }, 0);
    const accuracy = totalQuestions > 0 ? Math.round(totalCorrect / totalQuestions * 100) : null;

    const hero = '<section class="home-hero theme-' + esc(category.theme || 'blue') + '">' +
        '<div class="home-top"><div class="brand-mark">考</div><span class="type-pill">' + esc(category.shortName) + '</span></div>' +
        '<h1 class="home-title">' + esc(category.name) + '</h1>' +
        '<p class="home-sub">' + esc(category.subtitle) + ' · 选一个入口开始复习</p>' +
        '<div class="home-stats"><div><strong>' + category.bankCount + '</strong><span>题库</span></div>' +
          '<div><strong>' + category.questionCount + '</strong><span>' + ((isJapanese || isFinnish) ? '题/级' : '题/卷') + '</span></div>' +
          '<div><strong>' + wrong.length + '</strong><span>错题</span></div></div>' +
        '<div class="home-accuracy"><span>正确率</span><strong>' + (accuracy === null ? '—' : accuracy + '%') + '</strong>' +
          '<small>' + (history.length ? '累计答对 ' + totalCorrect + ' / ' + totalQuestions + ' 题' : '完成考试后显示') + '</small></div>' +
      '</section>';

    const actions = isJapanese
      ? '<button class="action-card action-primary" data-action="go" data-href="#/japanese">' +
          '<span class="action-icon">日</span><strong>日语学习</strong><small>语法 / 时态 / 敬语 / 动漫 / 追星</small></button>' +
        '<button class="action-card" data-action="go" data-href="#/japanese">' +
          '<span class="action-icon point">级</span><strong>N5→N1 考试</strong><small>5 个等级 · 逐级加难</small></button>' +
        '<button class="action-card" data-action="go" data-href="#/wrongbook?category=japanese">' +
          '<span class="action-icon wrong">错</span><strong>错题复习</strong><small>' + wrong.length + ' 道待复习</small></button>' +
        '<button class="action-card" data-action="go" data-href="#/questions?category=japanese">' +
          '<span class="action-icon bank">题</span><strong>试题库</strong><small>' + category.bankCount + ' 道 N5→N1 题目</small></button>'
      : isFinnish
      ? '<button class="action-card action-primary" data-action="go" data-href="#/finnish">' +
          '<span class="action-icon">芬</span><strong>芬兰语学习</strong><small>中文讲解 · 发音 / 格 / 动词 / 日常</small></button>' +
        '<button class="action-card" data-action="go" data-href="#/finnish">' +
          '<span class="action-icon point">级</span><strong>A1→B1 考试</strong><small>3 个等级 · 逐级加难</small></button>' +
        '<button class="action-card" data-action="go" data-href="#/wrongbook?category=finnish">' +
          '<span class="action-icon wrong">错</span><strong>错题复习</strong><small>' + wrong.length + ' 道待复习</small></button>' +
        '<button class="action-card" data-action="go" data-href="#/questions?category=finnish">' +
          '<span class="action-icon bank">题</span><strong>试题库</strong><small>' + category.bankCount + ' 道 A1→B1 题目</small></button>'
      : '<button class="action-card action-primary" data-action="start-exam" data-category="' + esc(category.id) + '">' +
          '<span class="action-icon">考</span><strong>开始考试</strong><small>' + category.questionCount + ' 题随机卷</small></button>' +
        '<button class="action-card" data-action="go" data-href="#/wrongbook?category=' + encodeURIComponent(category.id) + '">' +
          '<span class="action-icon wrong">错</span><strong>错题复习</strong><small>' + wrong.length + ' 道待复习</small></button>' +
        '<button class="action-card" data-action="go" data-href="#/keypoints?category=' + encodeURIComponent(category.id) + '">' +
          '<span class="action-icon point">点</span><strong>易错点</strong><small>' + points.length + ' 条高频考点</small></button>' +
        '<button class="action-card" data-action="go" data-href="#/questions?category=' + encodeURIComponent(category.id) + '">' +
          '<span class="action-icon bank">题</span><strong>试题库</strong><small>' + category.bankCount + ' 道题目</small></button>';

    const panel = '<div class="home-panel">' +
      '<div class="action-grid">' + actions + '</div>' +
      guideHtml(category.id) +
      (last ? '<button class="card last-card" data-action="go" data-href="#/result">' +
        '<div class="card-head"><div><span class="tag">最近成绩</span><small>' + esc(last.date) + '</small></div><span class="card-link">查看 ›</span></div>' +
        '<div class="last-body"><strong class="last-score">' + last.score + '<small>分</small></strong>' +
          '<div><span class="' + (last.passed ? 'pass-text' : 'fail-text') + '">' + (last.passed ? '已及格' : '未及格') + '</span><small>答对 ' + last.correctCount + ' / ' + last.total + ' 题</small></div></div>' +
      '</button>' : '') +
      '<div class="home-help">考试交卷后可查看完整试卷和错题知识点。' +
        '<button class="link-btn" data-action="go" data-href="#/projects">切换学习类型</button></div>' +
      '<div class="footer-note">题库内容仅供练习，正式考试以官方题库为准</div>' +
    '</div>';

    const content = '<div class="home-layout">' + hero + panel + '</div>';

    app.innerHTML = page(content, { title: category.name, back: true });
    document.title = category.name + ' · 考证刷题';
  }

  // ---------- 试题库 ----------

  function renderQuestions(params) {
    const category = categoryFromParams(params);
    const visible = category.questions.slice(0, state.qLimit);
    const list = visible.map(function (q) {
      const key = category.id + '::' + q.id;
      const expanded = !!state.qExpanded[key];
      const options = (q.options || []).map(function (text, index) {
        const correct = q.type === 'multiple'
          ? Array.isArray(q.answer) && q.answer.indexOf(index) !== -1
          : index === q.answer;
        return '<div class="paper-option ' + (correct ? 'correct' : '') + '">' +
          '<span class="paper-letter">' + String.fromCharCode(65 + index) + '</span>' +
          '<span class="paper-option-text">' + esc(text) + '</span>' +
          (correct ? '<span class="option-tag">正确答案</span>' : '') + '</div>';
      }).join('');
      return '<article class="card question-card">' +
        '<div class="question-head"><span class="type-badge ' + (q.type === 'judge' ? 'judge' : '') + '">' + esc(q.typeName) + '</span>' +
          '<span class="q-cat">' + esc(category.shortName) + '</span></div>' +
        '<h2 class="question-stem">' + formatBlank(q.question) + '</h2>' +
        '<button class="expand-btn" data-action="toggle-question" data-key="' + esc(key) + '">' +
          (expanded ? '收起答案' : '查看选项与答案') + '<span class="' + (expanded ? 'chevron up' : 'chevron') + '">⌄</span></button>' +
        (expanded ? (q.type === 'fill'
            ? '<div class="paper-options"><div class="fill-answer-text">正确答案：' + esc(C.formatAnswer(q, q.answer)) + '</div></div>'
            : '<div class="paper-options">' + options + '</div>') +
          '<div class="knowledge-card"><strong>知识点 / 解析</strong><p>' + esc(q.explanation) + '</p></div>' : '') +
      '</article>';
    }).join('');

    const content = '<section class="q-hero"><div class="q-kicker">QUESTION BANK</div><h1>' + esc(category.shortName) + '试题库</h1>' +
        '<p>共 ' + category.questions.length + ' 道题</p></section>' +
      '<div class="q-list">' + (list || emptyState('⌕', '暂无试题', '这个类型还没有题目。')) + '</div>' +
      (category.questions.length > state.qLimit ? '<button class="load-more" data-action="q-more">加载更多试题</button>' :
        (category.questions.length > 0 ? '<div class="list-end">已经到底了</div>' : ''));

    app.innerHTML = page(content, { title: category.shortName + '试题库', back: true });
    document.title = category.shortName + '试题库 · 考证刷题';
  }

  // ---------- 日语学习 ----------

  function renderJapanese() {
    const J = window.JAPANESE_DATA || { levels: [], sections: [] };
    const level = state.jpLevel || 'all';
    const keyword = state.jpKeyword.trim().toLowerCase();
    const levels = (J.levels || []).filter(function (item) {
      if (!keyword) return true;
      return [item.name, item.subtitle, item.description, (item.topics || []).join(' ')].join(' ').toLowerCase().indexOf(keyword) !== -1;
    });
    const sections = (J.sections || []).map(function (section) {
      return Object.assign({}, section, {
        items: (section.items || []).filter(function (item) {
          if (level !== 'all' && item.level !== 'ALL' && item.level !== level) {
            return false;
          }
          if (keyword) {
            return [item.title, item.body, (item.examples || []).join(' ')].join(' ').toLowerCase().indexOf(keyword) !== -1;
          }
          return true;
        })
      });
    }).filter(function (section) { return section.items.length > 0; });

    const levelCards = levels.map(function (item) {
      return '<button class="jp-level-card jp-theme-' + esc(item.id) + '" data-action="start-exam" data-category="japanese" data-level="' + esc(item.id) + '">' +
        '<div class="jp-level-top"><span class="jp-level-code">' + esc(item.label) + '</span><span class="jp-level-arrow">开始 ›</span></div>' +
        '<strong>' + esc(item.name) + '</strong><small>' + esc(item.subtitle) + '</small>' +
        '<span class="jp-level-meta">' + item.questionCount + ' 题 · ' + item.durationMinutes + ' 分钟</span>' +
      '</button>';
    }).join('');

    const lessons = sections.map(function (section) {
      const cards = section.items.map(function (item) {
        return '<article class="jp-lesson">' +
          '<div class="jp-lesson-head"><span class="jp-level-tag">' + esc(item.level === 'ALL' ? '通用' : item.level) + '</span>' +
            '<h3>' + esc(item.title) + '</h3></div>' +
          '<p>' + esc(item.body) + '</p>' +
          '<div class="jp-examples">' + (item.examples || []).map(function (example) {
            return '<div class="jp-example">' + esc(example) + '</div>';
          }).join('') + '</div>' +
        '</article>';
      }).join('');
      const tenseTable = section.id === 'tense' && Array.isArray(J.tenseTable)
        ? '<div class="jp-tense-table"><div class="jp-tense-row jp-tense-head"><span>形式</span><span>用法</span><span>例句</span></div>' +
          J.tenseTable.map(function (row) {
            return '<div class="jp-tense-row"><strong>' + esc(row.form) + '</strong><span>' + esc(row.usage) + '</span>' +
              '<em>' + esc(row.example) + '<small>' + esc(row.meaning) + '</small></em></div>';
          }).join('') + '</div>'
        : '';
      return '<section class="jp-section"><div class="jp-section-head"><span class="jp-section-icon">' + esc(section.icon) + '</span>' +
        '<div><h2>' + esc(section.title) + '</h2><small>' + esc(section.intro) + '</small></div></div>' +
        tenseTable +
        '<div class="jp-lessons">' + cards + '</div></section>';
    }).join('');

    const content = '<section class="jp-hero">' +
        '<div class="hero-kicker">JAPANESE LEARNING</div><h1>日语学习</h1>' +
        '<p>语法、时态、敬语、动漫常用词、追星常用词，按 N5→N1 逐级加难。</p>' +
        '<div class="jp-hero-stats"><div><strong>N5→N1</strong><span>5 个等级</span></div>' +
          '<div><strong>' + (J.totalQuestions || 0) + '</strong><span>分级题目</span></div><div><strong>6</strong><span>学习板块</span></div></div>' +
      '</section>' +
      guideHtml('japanese') +
      '<form class="jp-search" data-form="jp-search"><input name="keyword" value="' + esc(state.jpKeyword) + '" placeholder="搜索语法、例句、动漫词、追星词">' +
        '<button type="submit">搜索</button></form>' +
      '<div class="jp-level-tabs"><span>学习难度</span>' +
        '<button class="type-chip ' + (level === 'all' ? 'active' : '') + '" data-action="jp-level" data-level="all">全部</button>' +
        levels.map(function (item) {
          return '<button class="type-chip ' + (level === item.id ? 'active' : '') + '" data-action="jp-level" data-level="' + esc(item.id) + '">' + esc(item.id) + '</button>';
        }).join('') +
      '</div>' +
      '<div class="section-title"><h2>N5 → N1 分级考试</h2><span>点击开始</span></div>' +
      '<div class="jp-level-grid">' + levelCards + '</div>' +
      '<div class="jp-tip"><strong>学习顺序建议</strong><span>N5 入门 → N4 动词变形 → N3 被动使役 → N2 书面语 → N1 惯用语。每级先做 20 题，再回到下方语法卡片复习。</span></div>' +
      (lessons || '<div class="empty-state"><div class="empty-title">没有找到相关内容</div><div class="empty-desc">换个关键词，或切换到其他等级试试。</div></div>') +
      '<div class="jp-sources"><strong>参考与延伸</strong>' + (J.sources || []).map(function (source) {
        return '<a href="' + esc(source.url) + '" target="_blank" rel="noopener">' + esc(source.label) + '</a>';
      }).join('') + '</div>' +
      '<div class="footer-note">日语内容按 JLPT N5→N1 学习顺序整理，例句为学习用原创示例。</div>';

    app.innerHTML = page(content, { title: '日语学习', back: true });
    document.title = '日语学习 · N5→N1';
  }

  // ---------- 芬兰语学习 ----------

  function renderFinnish() {
    const F = window.FINNISH_DATA || { levels: [], sections: [] };
    const level = state.fiLevel || 'all';
    const keyword = state.fiKeyword.trim().toLowerCase();
    const levels = (F.levels || []).filter(function (item) {
      if (!keyword) return true;
      return [item.name, item.subtitle, item.description, (item.topics || []).join(' ')].join(' ').toLowerCase().indexOf(keyword) !== -1;
    });
    const sections = (F.sections || []).map(function (section) {
      return Object.assign({}, section, {
        items: (section.items || []).filter(function (item) {
          if (level !== 'all' && item.level !== 'ALL' && item.level !== level) return false;
          if (keyword) {
            return [item.title, item.body, (item.examples || []).join(' ')].join(' ').toLowerCase().indexOf(keyword) !== -1;
          }
          return true;
        })
      });
    }).filter(function (section) { return section.items.length > 0; });

    const levelCards = levels.map(function (item) {
      return '<button class="jp-level-card fi-theme-' + esc(item.id) + '" data-action="start-exam" data-category="finnish" data-level="' + esc(item.id) + '">' +
        '<div class="jp-level-top"><span class="jp-level-code">' + esc(item.label) + '</span><span class="jp-level-arrow">开始 ›</span></div>' +
        '<strong>' + esc(item.name) + '</strong><small>' + esc(item.subtitle) + '</small>' +
        '<span class="jp-level-meta">' + item.questionCount + ' 题 · ' + item.durationMinutes + ' 分钟</span>' +
      '</button>';
    }).join('');

    const lessons = sections.map(function (section) {
      const cards = section.items.map(function (item) {
        return '<article class="jp-lesson"><div class="jp-lesson-head"><span class="jp-level-tag">' + esc(item.level === 'ALL' ? '通用' : item.level) + '</span>' +
          '<h3>' + esc(item.title) + '</h3></div><p>' + esc(item.body) + '</p>' +
          '<div class="jp-examples">' + (item.examples || []).map(function (example) {
            return '<div class="jp-example">' + esc(example) + '</div>';
          }).join('') + '</div></article>';
      }).join('');
      let table = '';
      if (section.id === 'cases' && Array.isArray(F.caseTable)) {
        table = '<div class="fi-table"><div class="fi-row fi-head"><span>格</span><span>词尾</span><span>例</span><span>含义</span></div>' +
          F.caseTable.map(function (row) {
            return '<div class="fi-row"><strong>' + esc(row.case) + '</strong><span>' + esc(row.ending) + '</span><em>' + esc(row.example) + '</em><span>' + esc(row.meaning) + '</span></div>';
          }).join('') + '</div>';
      }
      if (section.id === 'verbs' && Array.isArray(F.verbTable)) {
        table = '<div class="fi-table"><div class="fi-row fi-head"><span>类型</span><span>原形</span><span>现在形</span><span>说明</span></div>' +
          F.verbTable.map(function (row) {
            return '<div class="fi-row"><strong>' + esc(row.type) + '</strong><span>' + esc(row.infinitive) + '</span><em>' + esc(row.present) + '</em><span>' + esc(row.note) + '</span></div>';
          }).join('') + '</div>';
      }
      return '<section class="jp-section"><div class="jp-section-head"><span class="jp-section-icon">' + esc(section.icon) + '</span>' +
        '<div><h2>' + esc(section.title) + '</h2><small>' + esc(section.intro) + '</small></div></div>' + table +
        '<div class="jp-lessons">' + cards + '</div></section>';
    }).join('');

    const content = '<section class="fi-hero"><div class="hero-kicker">FINNISH LEARNING</div><h1>芬兰语</h1>' +
        '<p>用中文学习芬兰语：发音、元音和谐、格、动词类型和日常会话，A1→B1 分级。</p>' +
        '<div class="jp-hero-stats"><div><strong>A1→B1</strong><span>3 个等级</span></div>' +
          '<div><strong>' + (F.totalQuestions || 0) + '</strong><span>分级题目</span></div><div><strong>6</strong><span>学习板块</span></div></div>' +
      '</section>' +
      guideHtml('finnish') +
      '<form class="jp-search fi-search" data-form="fi-search"><input name="keyword" value="' + esc(state.fiKeyword) + '" placeholder="搜索芬兰语语法、格、动词、日常表达">' +
        '<button type="submit">搜索</button></form>' +
      '<div class="jp-level-tabs"><span>学习难度</span>' +
        '<button class="type-chip ' + (level === 'all' ? 'active' : '') + '" data-action="fi-level" data-level="all">全部</button>' +
        (F.levels || []).map(function (item) {
          return '<button class="type-chip ' + (level === item.id ? 'active' : '') + '" data-action="fi-level" data-level="' + esc(item.id) + '">' + esc(item.id) + '</button>';
        }).join('') +
      '</div>' +
      '<div class="section-title"><h2>A1 → B1 分级考试</h2><span>点击开始</span></div>' +
      '<div class="jp-level-grid fi-level-grid">' + levelCards + '</div>' +
      '<div class="jp-tip"><strong>学习顺序建议</strong><span>A1 先学发音、问候和 olla；A2 学部分格、方位格和过去时；B1 学完成时、条件式、辅音交替和语序。</span></div>' +
      (lessons || '<div class="empty-state"><div class="empty-title">没有找到相关内容</div><div class="empty-desc">换个关键词，或切换到其他等级试试。</div></div>') +
      '<div class="jp-sources"><strong>参考与延伸</strong>' + (F.sources || []).map(function (source) {
        return '<a href="' + esc(source.url) + '" target="_blank" rel="noopener">' + esc(source.label) + '</a>';
      }).join('') + '</div>' +
      '<div class="footer-note">芬兰语内容为中文讲解的学习整理，例句为学习用示例。</div>';

    app.innerHTML = page(content, { title: '芬兰语 · 中文讲解', back: true });
    document.title = '芬兰语 · 中文讲解';
  }

  // ---------- 错题本 ----------

  function renderWrongbook(params) {
    const category = categoryFromParams(params);
    const list = C.getWrongbook(category.id);
    const cards = list.map(function (item) {
      const expanded = !!state.qExpanded['wrong-' + item.key];
      return '<article class="card wrong-card">' +
        '<div class="wrong-head"><div><span class="type-badge ' + (item.type === 'judge' ? 'judge' : '') + '">' + esc(item.typeName) + '</span>' +
          '<span class="wrong-cat">' + esc(item.categoryName) + '</span></div>' +
          '<div class="wrong-head-right"><span class="wrong-times">错 ' + item.wrongCount + ' 次</span>' +
          '<button class="text-btn danger" data-action="remove-wrong" data-key="' + esc(item.key) + '">移除</button></div></div>' +
        '<h2 class="wrong-stem">' + formatBlank(item.question) + '</h2>' +
        '<div class="wrong-tags"><span class="tag tag-wrong">你的答案：' + esc(item.userAnswerText) + '</span>' +
          '<span class="tag tag-right">正确答案：' + esc(item.correctText) + '</span></div>' +
        '<button class="expand-btn" data-action="toggle-wrong" data-key="' + esc(item.key) + '">' +
          (expanded ? '收起解析' : '查看解析') + '<span class="' + (expanded ? 'chevron up' : 'chevron') + '">⌄</span></button>' +
        (expanded ? '<div class="knowledge-card"><strong>知识点 / 解析</strong><p>' + esc(item.explanation) + '</p></div>' : '') +
      '</article>';
    }).join('');

    const content = '<section class="wrong-hero"><div class="hero-kicker">错题本</div><h1>' + esc(category.shortName) + '错题复习</h1>' +
        '<p>答错自动收录，建议先看解析再做一套题。</p>' +
        '<div class="wrong-hero-row"><span>当前 ' + list.length + ' 道</span>' +
          '<button class="btn btn-warm btn-small" data-action="wrong-practice" data-category="' + esc(category.id) + '">' + (list.length ? '开始错题重练' : '暂无错题') + '</button></div></section>' +
      (cards ? '<div class="wrong-list">' + cards + '</div>' +
        '<button class="text-btn danger clear-link" data-action="clear-wrong" data-category="' + esc(category.id) + '">清空本类错题</button>' :
        emptyState('✓', '还没有错题', '完成考试后，答错的题会自动收录。',
          '<button class="btn btn-primary" data-action="start-exam" data-category="' + esc(category.id) + '">去做一套题</button>'));

    app.innerHTML = page(content, { title: category.shortName + '错题复习', back: true });
    document.title = category.shortName + '错题复习 · 考证刷题';
  }

  // ---------- 易错点 ----------

  function renderKeypoints(params) {
    const category = categoryFromParams(params);
    const points = KEYPOINTS[category.id] || [];
    const content = '<section class="key-hero theme-' + esc(category.theme) + '">' +
        '<div class="hero-top"><span class="hero-kicker">易错点速记</span><span class="chapter-count">' + points.length + ' 条</span></div>' +
        '<span class="key-hero-icon">' + esc(category.icon) + '</span><h1>' + esc(category.name) + '</h1><p>考前看一遍，避开常见陷阱</p></section>' +
      guideHtml(category.id) +
      '<div class="point-list">' + points.map(function (point, index) {
        return '<article class="card point-card"><span class="point-no">' + (index + 1) + '</span><div>' +
          '<h2>' + esc(point.title) + '</h2><p>' + esc(point.content) + '</p></div></article>';
      }).join('') + '</div>' +
      '<div class="btn-row"><button class="btn btn-ghost" data-action="go" data-href="#/wrongbook?category=' + encodeURIComponent(category.id) + '">错题复习</button>' +
        '<button class="btn btn-primary" data-action="start-exam" data-category="' + esc(category.id) + '">做一套题</button></div>';

    app.innerHTML = page(content, { title: category.shortName + '易错点', back: true });
    document.title = category.shortName + '易错点 · 考证刷题';
  }

  // ---------- 考试 ----------

  function ensureExam(params) {
    if (state.exam) {
      return true;
    }
    const level = params.level || '';
    const mode = params.mode === 'wrong' ? 'wrong' : (level ? 'level' : 'exam');
    let category = categoryFromParams(params);
    if ((category.id === 'japanese' || category.id === 'finnish') && level) {
      const subset = category.questions.filter(function (q) { return q.level === level; });
      const languageData = category.id === 'japanese' ? window.JAPANESE_DATA : window.FINNISH_DATA;
      const levelInfo = (languageData && languageData.levels || []).filter(function (item) { return item.id === level; })[0];
      if (subset.length > 0) {
        category = Object.assign({}, category, {
          questions: subset,
          bankCount: subset.length,
          questionCount: subset.length,
          singleMin: subset.length,
          singleMax: subset.length,
          durationMinutes: levelInfo ? levelInfo.durationMinutes : category.durationMinutes
        });
      }
    }
    let paper;
    if (mode === 'wrong') {
      const wrong = C.getWrongbook(category.id);
      if (wrong.length === 0) {
        toast('当前类型还没有错题');
        navigate('wrongbook', { category: category.id });
        return false;
      }
      paper = C.buildWrongPractice(wrong).slice(0, 100);
    } else {
      paper = C.buildPaper(category, category.questionCount, category.singleMin, category.singleMax);
    }
    if (paper.length === 0) {
      toast('题库中没有可用题目');
      navigate('home', { category: category.id });
      return false;
    }
    const timed = mode !== 'wrong' && category.durationMinutes > 0;
    state.exam = {
      category: category,
      categoryId: category.id,
      categoryName: category.name,
      level: level,
      mode: mode,
      questions: paper,
      answers: paper.map(function (q) {
        if (q.type === 'multiple') return [];
        if (q.type === 'fill') return '';
        return null;
      }),
      current: 0,
      timed: timed,
      startedAt: Date.now(),
      endTime: timed ? Date.now() + category.durationMinutes * 60 * 1000 : 0,
      submitted: false
    };
    state.showSheet = false;
    startExamTimer();
    return true;
  }

  function startExamTimer() {
    clearInterval(state.examTimer);
    state.examTimer = setInterval(function () {
      if (!state.exam || state.exam.submitted || !state.exam.timed) {
        return;
      }
      const remaining = Math.max(0, Math.ceil((state.exam.endTime - Date.now()) / 1000));
      const el = document.getElementById('exam-timer');
      if (el) {
        el.textContent = C.formatTime(remaining);
        el.classList.toggle('low', remaining <= 300);
      }
      if (remaining <= 0) {
        submitExam(true);
      }
    }, 1000);
  }

  function renderExam() {
    if (!state.exam) {
      navigate('projects');
      return;
    }
    const exam = state.exam;
    const q = exam.questions[exam.current];
    const answer = exam.answers[exam.current];
    const answered = exam.answers.filter(function (v, index) { return C.isAnswered(exam.questions[index], v); }).length;
    const progress = Math.round(answered / exam.questions.length * 100);
    const remaining = exam.timed ? Math.max(0, Math.ceil((exam.endTime - Date.now()) / 1000)) : 0;
    const letters = ['A', 'B', 'C', 'D', 'E', 'F'];
    const isMultiple = q.type === 'multiple';
    const isFill = q.type === 'fill';
    const isSelected = function (index) {
      if (isMultiple) {
        return Array.isArray(answer) && answer.indexOf(index) !== -1;
      }
      return answer === index;
    };
    const options = (q.options || []).map(function (text, index) {
      const selected = isSelected(index);
      return '<button class="option ' + (selected ? 'selected' : '') + '" data-action="select-option" data-index="' + index + '">' +
        '<span class="option-letter">' + letters[index] + '</span><span class="option-text">' + esc(text) + '</span>' +
        (selected ? '<span class="option-check">✓</span>' : '') + '</button>';
    }).join('');
    const answerArea = isFill
      ? '<div class="fill-answer-wrap"><input class="fill-input" data-answer-fill value="' + esc(answer) + '" placeholder="请输入答案" autocomplete="off"></div>'
      : '<div class="options">' + options + '</div>';

    const sheet = state.showSheet
      ? '<div class="sheet-mask" data-action="sheet-close"></div><section class="answer-sheet">' +
        '<div class="sheet-handle"></div><div class="sheet-head"><div><strong>答题卡</strong><small>已答 ' + answered + ' / ' + exam.questions.length + ' 题</small></div>' +
          '<button class="icon-btn" data-action="sheet-close">✕</button></div>' +
        '<div class="sheet-legend"><span><i class="dot answered"></i>已答</span><span><i class="dot current"></i>当前</span><span><i class="dot blank"></i>未答</span></div>' +
        '<div class="sheet-grid">' + exam.questions.map(function (item, index) {
          return '<button class="sheet-item ' + (C.isAnswered(exam.questions[index], exam.answers[index]) ? 'answered' : '') + ' ' + (index === exam.current ? 'active' : '') + '" data-action="sheet-jump" data-index="' + index + '">' + (index + 1) + '</button>';
        }).join('') + '</div>' +
        '<button class="btn btn-primary btn-block" data-action="exam-submit">' + (exam.mode === 'wrong' ? '提交练习' : '交卷') + '</button></section>'
      : '';

    const header = '<header class="exam-header"><button class="back-btn" data-action="exam-back">‹</button>' +
      '<div class="exam-timer-wrap">' + (exam.timed ? '<span class="exam-timer-label">剩余</span><strong id="exam-timer" class="exam-timer ' + (remaining <= 300 ? 'low' : '') + '">' + C.formatTime(remaining) + '</strong>' : '<span class="practice-pill">错题练习</span>') + '</div>' +
      '<div class="exam-answered">已答 <strong>' + answered + '</strong>/' + exam.questions.length + '</div>' +
      '<div class="exam-progress"><span style="width:' + progress + '%"></span></div></header>';

    const content = header + '<main class="exam-main"><section class="question-card">' +
      '<div class="question-head"><span class="type-badge ' + (q.type === 'judge' ? 'judge' : '') + '">' + esc(q.typeName) + '</span>' +
        '<span class="question-no">第 <strong>' + (exam.current + 1) + '</strong> / ' + exam.questions.length + ' 题</span></div>' +
      '<h1 class="question-stem">' + formatBlank(q.question) + '</h1>' +
      '<p class="question-tip">' + (isMultiple ? '多选题 · 选出所有正确选项' : isFill ? '填空题 · 请输入答案' : (q.type === 'case' ? '案例分析题 · 每题只有一个正确答案' : '单选题 · 每题只有一个正确答案')) + '</p>' +
      answerArea + '</section><p class="exam-hint">选择或填写答案后可点击“下一题”，已答题目可随时返回修改</p></main>' +
      '<footer class="exam-footer"><button class="btn btn-ghost exam-nav" data-action="exam-prev" ' + (exam.current === 0 ? 'disabled' : '') + '>上一题</button>' +
        '<button class="btn btn-neutral exam-card-btn" data-action="sheet-open">▦ 答题卡</button>' +
        (exam.current < exam.questions.length - 1 ? '<button class="btn btn-primary exam-next" data-action="exam-next">下一题</button>' :
          '<button class="btn btn-warm exam-next" data-action="exam-submit">' + (exam.mode === 'wrong' ? '提交练习' : '交卷') + '</button>') + '</footer>' + sheet;

    app.innerHTML = '<div class="shell exam-shell">' + content + '</div>';
    document.title = exam.mode === 'wrong' ? '错题练习' : (exam.level ? exam.level + ' ' + exam.categoryName : exam.categoryName);
  }

  async function submitExam(auto) {
    const exam = state.exam;
    if (!exam || exam.submitted) {
      return;
    }
    if (!auto) {
      const unanswered = exam.answers.filter(function (v, index) { return !C.isAnswered(exam.questions[index], v); }).length;
      const ok = await dialog(exam.mode === 'wrong' ? '提交练习' : '确认交卷',
        unanswered > 0 ? '还有 ' + unanswered + ' 题未作答，确定提交吗？' : '已完成全部题目，确定提交并查看结果吗？',
        { confirmText: '提交' });
      if (!ok) {
        return;
      }
    }
    exam.submitted = true;
    clearInterval(state.examTimer);
    state.examTimer = null;
    const result = C.grade(exam.questions, exam.answers, exam.category.passScore || 60);
    result.mode = exam.mode;
    result.level = exam.level || '';
    result.modeText = exam.mode === 'wrong' ? '错题练习' : (exam.level ? exam.level + ' 模拟考试' : '模拟考试');
    result.categoryId = exam.categoryId;
    result.categoryName = exam.categoryName;
    result.categoryTheme = exam.category.theme || 'blue';
    result.durationText = C.formatDuration(Math.max(1, Math.round((Date.now() - exam.startedAt) / 1000)));
    result.date = formatDate(Date.now());
    result.paperCounts = {
      single: exam.questions.filter(function (q) { return q.type === 'single'; }).length,
      multiple: exam.questions.filter(function (q) { return q.type === 'multiple'; }).length,
      fill: exam.questions.filter(function (q) { return q.type === 'fill'; }).length,
      case: exam.questions.filter(function (q) { return q.type === 'case'; }).length,
      judge: exam.questions.filter(function (q) { return q.type === 'judge'; }).length
    };
    C.saveLastResult(result);
    C.saveHistory({
      id: String(Date.now()),
      date: result.date,
      score: result.score,
      total: result.total,
      correctCount: result.correctCount,
      passed: result.passed,
      mode: result.mode,
      level: result.level,
      categoryId: result.categoryId,
      categoryName: result.categoryName
    });
    if (result.wrongQuestions.length > 0) {
      C.addWrongQuestions(result.wrongQuestions);
    }
    state.exam = null;
    state.showSheet = false;
    if (auto) {
      toast('时间到，已自动交卷');
    }
    navigate('result');
  }

  // ---------- 成绩 / 试卷 ----------

  function renderResult() {
    const result = C.getLastResult();
    if (!result) {
      app.innerHTML = page(emptyState('!', '暂无成绩', '完成一次考试后，这里会显示成绩和完整试卷。',
        '<button class="btn btn-primary" data-action="go" data-href="#/projects">选择学习类型</button>'), { title: '考试结果', back: true });
      return;
    }
    const preview = (result.wrongQuestions || []).slice(0, 3);
    const counts = result.paperCounts || { single: 0, judge: 0 };
    const metaParts = [];
    if (counts.single) metaParts.push('单选 ' + counts.single + ' 题');
    if (counts.multiple) metaParts.push('多选 ' + counts.multiple + ' 题');
    if (counts.fill) metaParts.push('填空 ' + counts.fill + ' 题');
    if (counts.case) metaParts.push('案例 ' + counts.case + ' 题');
    if (counts.judge) metaParts.push('判断 ' + counts.judge + ' 题');
    if (metaParts.length === 0) metaParts.push('共 ' + result.total + ' 题');
    const previewHtml = preview.map(function (q, index) {
      const options = q.options || [];
      return '<div class="preview-row"><span class="preview-no">' + (index + 1) + '</span><div class="preview-main">' +
        '<div class="preview-q">' + formatBlank(q.question) + '</div><div class="preview-tags">' +
          '<span class="tag tag-wrong">你答：' + esc(C.formatAnswer(q, q.userAnswer)) + '</span>' +
          '<span class="tag tag-right">正确：' + esc(C.formatAnswer(q, q.answer)) + '</span></div></div></div>';
    }).join('');

    const content = '<section class="result-hero ' + (result.mode === 'wrong' ? 'practice' : result.passed ? 'pass' : 'fail') + '">' +
        '<div class="result-kicker">' + esc(result.categoryName) + ' · ' + esc(result.modeText || '') + '</div>' +
        '<h1>' + (result.mode === 'wrong' ? '练习完成' : result.passed ? '恭喜通过' : '再接再厉') + '</h1>' +
        '<p>本次答对 ' + result.correctCount + ' 题，答错 ' + result.wrongCount + ' 题</p>' +
        '<div class="score-ring"><strong>' + result.score + '</strong><span>分</span></div>' +
        '<div class="level-pill">' + esc(result.mode === 'wrong' ? '巩固练习' : result.level) + '</div></section>' +
      '<section class="card result-stats"><div><strong class="green">' + result.correctCount + '</strong><span>答对</span></div>' +
        '<div><strong class="red">' + result.wrongCount + '</strong><span>答错</span></div>' +
        '<div><strong>' + result.unansweredCount + '</strong><span>未答</span></div>' +
        '<div><strong class="small">' + esc(result.durationText) + '</strong><span>用时</span></div></section>' +
      '<div class="paper-meta"><span>' + metaParts.join(' · ') + '</span><span>及格线 ' + (result.passScore || 60) + ' 分</span></div>' +
      (result.wrongCount > 0 ? '<div class="notice-line"><i></i>本次答错的 ' + result.wrongCount + ' 道题已收录到错题本</div>' : '') +
      (preview.length > 0 ? '<div class="section-title"><h2>本次错题</h2><span>共 ' + result.wrongCount + ' 道</span></div>' +
        '<section class="card preview-card">' + previewHtml + (result.wrongCount > 3 ?
          '<button class="preview-more" data-action="go" data-href="#/paper?filter=wrong">查看全部 ' + result.wrongCount + ' 道错题 ›</button>' : '') + '</section>' :
        '<section class="card all-correct"><div class="correct-mark">✓</div><strong>全部答对</strong><p>这份试卷没有错题，继续保持。</p></section>') +
      '<div class="result-actions"><button class="btn btn-primary btn-block" data-action="go" data-href="#/paper">查看完整试卷（' + result.total + ' 题）</button>' +
        '<div class="btn-row"><button class="btn btn-ghost" data-action="go" data-href="#/paper?filter=wrong" ' + (result.wrongCount === 0 ? 'disabled' : '') + '>错题解析</button>' +
          '<button class="btn btn-ghost" data-action="retry-exam">' + (result.mode === 'wrong' ? '再练一次' : '再考一次') + '</button></div>' +
        '<div class="btn-row"><button class="btn btn-ghost" data-action="go" data-href="#/wrongbook?category=' + encodeURIComponent(result.categoryId || '') + '">错题本</button>' +
          '<button class="btn btn-ghost" data-action="go" data-href="#/home?category=' + encodeURIComponent(result.categoryId || '') + '">返回学习首页</button></div></div>';

    app.innerHTML = page(content, { title: '考试结果', back: true });
    document.title = '考试结果 · 考证刷题';
  }

  function renderPaper(params) {
    const result = C.getLastResult();
    if (!result) {
      app.innerHTML = page(emptyState('!', '暂无试卷', '先完成一次考试。',
        '<button class="btn btn-primary" data-action="go" data-href="#/projects">选择学习类型</button>'), { title: '本次试卷', back: true });
      return;
    }
    const source = Array.isArray(result.paper) && result.paper.length > 0 ? result.paper : (result.wrongQuestions || []);
    const filter = params.filter === 'wrong' ? 'wrong' : 'all';
    let wrongCount = 0;
    let correctCount = 0;
    const paper = source.map(function (q, index) {
      const correctSet = q.type === 'multiple' ? (q.answer || []) : [q.answer];
      const userSet = q.type === 'multiple' ? (q.userAnswer || []) : (typeof q.userAnswer === 'number' ? [q.userAnswer] : []);
      const options = (q.options || []).map(function (text, i) {
        let cls = '';
        if (correctSet.indexOf(i) !== -1) {
          cls = 'correct';
        } else if (userSet.indexOf(i) !== -1) {
          cls = 'wrong';
        }
        return { text: text, letter: String.fromCharCode(65 + i), cls: cls };
      });
      const isCorrect = C.isCorrect(q, q.userAnswer);
      if (isCorrect) {
        correctCount += 1;
      } else {
        wrongCount += 1;
      }
      return Object.assign({}, q, {
        no: index + 1,
        viewKey: (q.categoryId || '') + '::' + q.id + '::' + index,
        options: options,
        isCorrect: isCorrect,
        status: isCorrect ? '正确' : C.isAnswered(q, q.userAnswer) ? '错误' : '未答',
        correctText: C.formatAnswer(q, q.answer),
        userAnswerText: C.formatAnswer(q, q.userAnswer)
      });
    });
    const list = filter === 'wrong' ? paper.filter(function (q) { return !q.isCorrect; }) : paper;
    const accuracy = paper.length ? Math.round(correctCount / paper.length * 100) : 0;
    const cards = list.map(function (q) {
      return '<article class="card paper-card"><div class="paper-head"><div><span class="type-badge ' + (q.type === 'judge' ? 'judge' : '') + '">' + esc(q.typeName) + '</span>' +
        '<span class="paper-cat">' + esc(q.categoryName) + '</span></div><span class="paper-status ' + (q.isCorrect ? 'correct' : 'wrong') + '">' + q.status + '</span></div>' +
        '<h2 class="paper-stem">' + formatBlank(q.question) + '</h2>' + (q.options.length ? '<div class="paper-options">' + q.options.map(function (opt) {
          return '<div class="paper-option ' + opt.cls + '"><span class="paper-letter">' + opt.letter + '</span>' +
            '<span class="paper-option-text">' + esc(opt.text) + '</span>' +
            (opt.cls === 'correct' ? '<span class="option-tag">正确答案</span>' : opt.cls === 'wrong' ? '<span class="option-tag wrong">你的选择</span>' : '') + '</div>';
        }).join('') + '</div>' : '') +
        '<div class="paper-answer-row"><span class="answer-pill ' + (q.isCorrect ? 'right' : 'wrong') + '">你的答案：' + esc(q.userAnswerText) + '</span>' +
          '<span class="answer-pill right">正确答案：' + esc(q.correctText) + '</span></div>' +
        '<div class="knowledge-card"><strong>知识点 / 解析</strong><p>' + esc(q.explanation || '暂无解析。') + '</p></div></article>';
    }).join('');

    const content = '<section class="paper-hero"><div class="paper-kicker">' + esc(result.categoryName) + '</div><h1>本次试卷</h1>' +
        '<div class="paper-stats"><div><strong>' + result.score + '</strong><span>得分</span></div>' +
          '<div><strong>' + accuracy + '<small>%</small></strong><span>正确率</span></div>' +
          '<div><strong>' + wrongCount + '</strong><span>错题</span></div></div></section>' +
      '<div class="paper-tabs"><button class="paper-tab ' + (filter === 'all' ? 'active' : '') + '" data-action="paper-filter" data-filter="all">全部试题（' + paper.length + '）</button>' +
        '<button class="paper-tab ' + (filter === 'wrong' ? 'active' : '') + '" data-action="paper-filter" data-filter="wrong">只看错题（' + wrongCount + '）</button></div>' +
      '<div class="paper-list">' + (cards || emptyState('✓', '本次全部答对', '没有错题，切换“全部试题”查看完整试卷。')) + '</div>' +
      '<div class="btn-row paper-actions"><button class="btn btn-ghost" data-action="go" data-href="#/wrongbook?category=' + encodeURIComponent(result.categoryId || '') + '">错题本</button>' +
        '<button class="btn btn-primary" data-action="go" data-href="#/result">返回成绩</button></div>';

    app.innerHTML = page(content, { title: '本次试卷', back: true });
    document.title = '本次试卷 · 考证刷题';
  }

  // ---------- 路由 ----------

  function clearExamIfLeaving(path) {
    if (state.exam && path !== 'exam') {
      clearInterval(state.examTimer);
      state.examTimer = null;
      state.exam = null;
      state.showSheet = false;
    }
  }

  function render() {
    const route = parseRoute();
    const path = route.path;
    clearExamIfLeaving(path);
    switch (path) {
      case 'projects':
        renderLanding();
        break;
      case 'home':
        renderHome(route.params);
        break;
      case 'questions':
        renderQuestions(route.params);
        break;
      case 'japanese':
        renderJapanese();
        break;
      case 'finnish':
        renderFinnish();
        break;
      case 'wrongbook':
        renderWrongbook(route.params);
        break;
      case 'keypoints':
        renderKeypoints(route.params);
        break;
      case 'exam':
        if (ensureExam(route.params)) {
          renderExam();
        }
        break;
      case 'result':
        renderResult();
        break;
      case 'paper':
        renderPaper(route.params);
        break;
      default:
        location.hash = '#/projects';
    }
    window.scrollTo(0, 0);
  }

  // ---------- 事件 ----------

  document.addEventListener('click', async function (event) {
    const el = event.target.closest('[data-action]');
    if (!el) {
      return;
    }
    const action = el.dataset.action;
    if (action === 'back') {
      if (state.exam) {
        const ok = await dialog('离开考试', '考试尚未交卷，确定离开吗？', { confirmText: '离开' });
        if (!ok) {
          return;
        }
        clearInterval(state.examTimer);
        state.examTimer = null;
        state.exam = null;
      }
      if (history.length > 1) {
        history.back();
      } else {
        navigate('projects');
      }
      return;
    }
    if (action === 'go') {
      location.hash = el.dataset.href;
      return;
    }
    if (action === 'enter-category') {
      navigate('home', { category: el.dataset.id });
      return;
    }
    if (action === 'start-exam') {
      state.exam = null;
      navigate('exam', { category: el.dataset.category, level: el.dataset.level || '' });
      return;
    }
    if (action === 'jp-level') {
      state.jpLevel = el.dataset.level || 'all';
      renderJapanese();
      return;
    }
    if (action === 'fi-level') {
      state.fiLevel = el.dataset.level || 'all';
      renderFinnish();
      return;
    }
    if (action === 'select-option') {
      if (state.exam) {
        const index = Number(el.dataset.index);
        const q = state.exam.questions[state.exam.current];
        if (q.type === 'multiple') {
          const current = Array.isArray(state.exam.answers[state.exam.current]) ? state.exam.answers[state.exam.current].slice() : [];
          const position = current.indexOf(index);
          if (position === -1) current.push(index);
          else current.splice(position, 1);
          state.exam.answers[state.exam.current] = current;
        } else {
          state.exam.answers[state.exam.current] = index;
        }
        renderExam();
      }
      return;
    }
    if (action === 'exam-prev') {
      if (state.exam && state.exam.current > 0) {
        state.exam.current -= 1;
        renderExam();
      }
      return;
    }
    if (action === 'exam-next') {
      if (state.exam && state.exam.current < state.exam.questions.length - 1) {
        state.exam.current += 1;
        renderExam();
      }
      return;
    }
    if (action === 'sheet-open') {
      state.showSheet = true;
      renderExam();
      return;
    }
    if (action === 'sheet-close') {
      state.showSheet = false;
      renderExam();
      return;
    }
    if (action === 'sheet-jump') {
      state.exam.current = Number(el.dataset.index);
      state.showSheet = false;
      renderExam();
      return;
    }
    if (action === 'exam-submit') {
      state.showSheet = false;
      submitExam(false);
      return;
    }
    if (action === 'exam-back') {
      const ok = await dialog('离开考试', '考试尚未交卷，确定离开吗？', { confirmText: '离开' });
      if (ok) {
        clearInterval(state.examTimer);
        state.examTimer = null;
        state.exam = null;
        history.back();
      }
      return;
    }
    if (action === 'retry-exam') {
      const result = C.getLastResult();
      if (!result) {
        navigate('projects');
        return;
      }
      state.exam = null;
      navigate('exam', {
        category: result.categoryId,
        level: result.level || '',
        mode: result.mode === 'wrong' ? 'wrong' : ''
      });
      return;
    }
    if (action === 'paper-filter') {
      navigate('paper', { filter: el.dataset.filter });
      return;
    }
    if (action === 'toggle-wrong') {
      const key = 'wrong-' + el.dataset.key;
      state.qExpanded[key] = !state.qExpanded[key];
      renderWrongbook({ category: el.dataset.category || categoryFromParams(parseRoute().params).id });
      return;
    }
    if (action === 'remove-wrong') {
      C.removeWrong(el.dataset.key);
      renderWrongbook({ category: categoryFromParams(parseRoute().params).id });
      toast('已移除');
      return;
    }
    if (action === 'clear-wrong') {
      const ok = await dialog('清空错题', '确定清空本类错题吗？', { confirmText: '清空' });
      if (ok) {
        C.clearWrong(el.dataset.category);
        renderWrongbook({ category: el.dataset.category });
        toast('已清空');
      }
      return;
    }
    if (action === 'wrong-practice') {
      state.exam = null;
      navigate('exam', { category: el.dataset.category, mode: 'wrong' });
      return;
    }
    if (action === 'q-type') {
      state.qType = el.dataset.type;
      state.qLimit = 20;
      renderQuestions(parseRoute().params);
      return;
    }
    if (action === 'toggle-question') {
      const key = el.dataset.key;
      state.qExpanded[key] = !state.qExpanded[key];
      renderQuestions(parseRoute().params);
      return;
    }
    if (action === 'q-more') {
      state.qLimit += 20;
      renderQuestions(parseRoute().params);
      return;
    }
  });

  document.addEventListener('submit', function (event) {
    const form = event.target.closest('[data-form]');
    if (!form) {
      return;
    }
    event.preventDefault();
    if (form.dataset.form === 'jp-search') {
      const data = new FormData(form);
      state.jpKeyword = String(data.get('keyword') || '');
      renderJapanese();
    }
    if (form.dataset.form === 'fi-search') {
      const data = new FormData(form);
      state.fiKeyword = String(data.get('keyword') || '');
      renderFinnish();
    }
  });

  document.addEventListener('input', function (event) {
    const input = event.target.closest('[data-answer-fill]');
    if (!input || !state.exam) {
      return;
    }
    state.exam.answers[state.exam.current] = input.value;
    const count = state.exam.answers.filter(function (value, index) {
      return C.isAnswered(state.exam.questions[index], value);
    }).length;
    const counter = document.querySelector('.exam-answered strong');
    if (counter) {
      counter.textContent = String(count);
    }
  });

  window.addEventListener('hashchange', render);
  window.addEventListener('beforeunload', function (event) {
    if (state.exam && !state.exam.submitted) {
      event.preventDefault();
      event.returnValue = '';
    }
  });

  if (!location.hash) {
    location.hash = '#/projects';
  } else {
    render();
  }
})();
