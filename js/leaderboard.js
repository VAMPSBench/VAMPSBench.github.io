const FAMILY_COLORS = {
  NVIDIA: '#76b900',
  OpenAI: '#10a37f',
  Google: '#4285F4',
  Alibaba: '#ff6a00',
  'Mistral AI': '#f54e42',
  Anthropic: '#d4a574',
  Other: '#888',
};

const MINI_TOP_N = 5;
const REGIME_KEYS = ['analytical', 'tool', 'judge'];
const REGIME_SHORT = ['R1', 'R2', 'Judge'];
const LANG_KEYS = ['en', 'fa'];

let leaderboardData = null;

const state = {
  sortKey: 'score',
  sortDir: 'desc',
  regime: 'analytical',
  language: 'en',
  search: '',
};

async function loadLeaderboardData() {
  if (leaderboardData) return leaderboardData;
  const res = await fetch('data/leaderboard.json');
  leaderboardData = await res.json();
  return leaderboardData;
}

function getLangData(model) {
  if (state.language === 'avg') return model.avg;
  return model[state.language];
}

function getScore(model) {
  const data = getLangData(model);
  if (!data) return null;
  return data[state.regime] ?? null;
}

function getSortLabel() {
  const regime = leaderboardData?.regimes.find(r => r.id === state.regime);
  const lang = leaderboardData?.languages.find(l => l.id === state.language);
  return `${regime?.label ?? state.regime} (${lang?.label ?? state.language})`;
}

function filterModels(data) {
  return data.models.filter(m => {
    if (state.search && !m.name.toLowerCase().includes(state.search.toLowerCase())) return false;
    if (getScore(m) === null) return false;
    return true;
  });
}

function sortModels(models, data) {
  const dir = state.sortDir === 'asc' ? 1 : -1;
  const metricDir = data.metrics[state.regime].direction;

  return [...models].sort((a, b) => {
    if (state.sortKey === 'name') return a.name.localeCompare(b.name) * dir;
    if (state.sortKey === 'rank') {
      const av = getScore(a);
      const bv = getScore(b);
      if (av === null && bv === null) return 0;
      if (av === null) return 1;
      if (bv === null) return -1;
      const scoreDir = metricDir === 'higher' ? -1 : 1;
      return (av - bv) * scoreDir;
    }

    const av = getScore(a);
    const bv = getScore(b);
    if (av === null && bv === null) return a.name.localeCompare(b.name);
    if (av === null) return 1;
    if (bv === null) return -1;
    const diff = av - bv;
    const scoreDir = metricDir === 'higher' ? -1 : 1;
    return diff * dir * scoreDir;
  });
}

function formatScore(val) {
  if (val === null || val === undefined) return '—';
  return `${val.toFixed(val === 100 ? 0 : 1)}%`;
}

function scoreIntensity(val, data) {
  if (val === null) return 0;
  const max = data.metrics[state.regime].max;
  return Math.min(val / max, 1);
}

function isDarkTheme() {
  return document.documentElement.getAttribute('data-theme') === 'dark';
}

function scoreColor(intensity) {
  if (isDarkTheme()) {
    const r = Math.round(28 + intensity * 50);
    const g = Math.round(36 + intensity * 60);
    const b = Math.round(48 + intensity * 40);
    return `rgb(${r}, ${g}, ${b})`;
  }
  const r = Math.round(248 - intensity * 80);
  const g = Math.round(240 - intensity * 60);
  const b = Math.round(232 - intensity * 100);
  return `rgb(${r}, ${g}, ${b})`;
}

function getLangScores(model, language = state.language) {
  if (language === 'avg') return model.avg;
  return model[language];
}

function renderRegimeBars(model, opts = {}) {
  const language = opts.language ?? state.language;
  const activeRegime = opts.activeRegime ?? state.regime;
  const data = getLangScores(model, language);
  if (!data) return '<span class="lb-no-profile">—</span>';

  const values = REGIME_KEYS.map(k => data[k] ?? null);
  if (values.every(v => v === null)) return '<span class="lb-no-profile">—</span>';

  const bars = values.map((v, i) => {
    if (v === null) {
      return `<div class="cat-bar-item"><span class="cat-bar-label">${REGIME_SHORT[i]}</span><div class="cat-bar-track"></div></div>`;
    }
    const pct = Math.min(v, 100);
    const active = REGIME_KEYS[i] === activeRegime ? ' cat-bar-active' : '';
    return `<div class="cat-bar-item${active}" title="${REGIME_SHORT[i]}: ${v.toFixed(1)}%">
      <span class="cat-bar-label">${REGIME_SHORT[i]}</span>
      <div class="cat-bar-track"><span class="cat-bar-fill" style="width:${pct}%"></span></div>
    </div>`;
  }).join('');

  const wrapClass = opts.compact ? 'cat-bars regime-bars mini-regime-bars' : 'cat-bars regime-bars';
  return `<div class="${wrapClass}">${bars}</div>`;
}

function renderLanguageBars(model) {
  const values = LANG_KEYS.map(k => model[k]?.[state.regime] ?? null);
  if (values.every(v => v === null)) return '<span class="lb-no-profile">—</span>';

  const labels = ['English', 'Persian'];
  const bars = values.map((v, i) => {
    if (v === null) {
      return `<div class="cat-bar-item"><span class="cat-bar-label">${labels[i]}</span><div class="cat-bar-track"></div></div>`;
    }
    const pct = Math.min(v, 100);
    const active = LANG_KEYS[i] === state.language ? ' cat-bar-active' : '';
    return `<div class="cat-bar-item${active}" title="${labels[i]}: ${v.toFixed(1)}%">
      <span class="cat-bar-label">${labels[i]}</span>
      <div class="cat-bar-track"><span class="cat-bar-fill" style="width:${pct}%"></span></div>
    </div>`;
  }).join('');

  return `<div class="cat-bars lang-bars">${bars}</div>`;
}

function renderProfile(model) {
  if (state.language === 'avg') return renderLanguageBars(model);
  return renderRegimeBars(model);
}

function updateProfileHint(root) {
  const hint = root.querySelector('.leaderboard-hint');
  if (!hint) return;
  if (state.language === 'avg') {
    hint.textContent = 'Profile: English vs Persian for selected regime';
  } else {
    hint.textContent = 'Profile: R1 · R2 · Judge for selected language';
  }
}

function renderMiniLeaderboard(data) {
  const list = document.getElementById('mini-lb-list');
  if (!list) return;

  const saved = { ...state };
  const miniRegime = 'tool';
  const miniLanguage = 'en';
  state.regime = miniRegime;
  state.language = miniLanguage;

  const regimeLabel = data.regimes.find(r => r.id === miniRegime)?.label ?? 'R2 Tool-enabled';
  const langLabel = data.languages.find(l => l.id === miniLanguage)?.label ?? 'English';
  const subtitle = document.getElementById('mini-lb-subtitle');
  if (subtitle) subtitle.textContent = `${regimeLabel} · ${langLabel}`;

  const top = [...data.models]
    .filter(m => getScore(m) !== null)
    .sort((a, b) => getScore(b) - getScore(a))
    .slice(0, MINI_TOP_N);

  list.innerHTML = top.map((model, i) => {
    const score = getScore(model);
    const rank = i + 1;
    const rankClass = rank === 1 ? 'mini-rank-1' : rank === 2 ? 'mini-rank-2' : rank === 3 ? 'mini-rank-3' : '';
    const familyColor = FAMILY_COLORS[model.family] || '#888';
    const regimeBars = renderRegimeBars(model, {
      language: miniLanguage,
      activeRegime: miniRegime,
      compact: true,
    });

    return `<li class="mini-lb-item ${rankClass}">
      <span class="mini-lb-rank">${rank}</span>
      <div class="mini-lb-info">
        <div class="mini-lb-row">
          <span class="mini-lb-name"><span class="model-dot" style="background:${familyColor}"></span>${model.name}</span>
          <span class="mini-lb-score">${score.toFixed(1)}%</span>
        </div>
        <div class="mini-lb-regimes">${regimeBars}</div>
      </div>
    </li>`;
  }).join('');

  Object.assign(state, saved);
}

async function initMiniLeaderboard() {
  try {
    const data = await loadLeaderboardData();
    renderMiniLeaderboard(data);
  } catch (err) {
    const list = document.getElementById('mini-lb-list');
    if (list) list.innerHTML = '<li class="mini-lb-error">Unable to load rankings</li>';
    console.error(err);
  }
}

function renderControls(root, data) {
  const controls = root.querySelector('.leaderboard-controls');
  if (!controls) return;

  const regimeSelect = controls.querySelector('#lb-regime');
  const langSelect = controls.querySelector('#lb-language');

  data.regimes.forEach(r => {
    const opt = document.createElement('option');
    opt.value = r.id;
    opt.textContent = r.label;
    if (r.id === 'analytical') opt.selected = true;
    regimeSelect.appendChild(opt);
  });

  data.languages.forEach(l => {
    const opt = document.createElement('option');
    opt.value = l.id;
    opt.textContent = l.label;
    if (l.id === 'en') opt.selected = true;
    langSelect.appendChild(opt);
  });
}

function renderTable(root, data) {
  const tbody = root.querySelector('#lb-tbody');
  const scoreHeader = root.querySelector('#lb-score-header');
  const countEl = root.querySelector('#lb-count');
  if (!tbody) return;

  const models = sortModels(filterModels(data), data);
  const ranked = models.filter(m => getScore(m) !== null);

  scoreHeader.textContent = getSortLabel();
  scoreHeader.dataset.sort = 'score';
  countEl.textContent = `${models.length} model${models.length !== 1 ? 's' : ''}`;
  updateProfileHint(root);

  tbody.innerHTML = models.map(model => {
    const score = getScore(model);
    const rank = score !== null ? ranked.indexOf(model) + 1 : '—';
    const intensity = scoreIntensity(score, data);
    const bg = score !== null ? scoreColor(intensity) : 'transparent';
    const rankClass = rank === 1 ? 'rank-gold' : rank === 2 ? 'rank-silver' : rank === 3 ? 'rank-bronze' : '';
    const familyColor = FAMILY_COLORS[model.family] || '#888';

    return `<tr>
      <td class="lb-rank ${rankClass}">${rank}</td>
      <td class="lb-model">
        <span class="lb-model-name">
          <span class="model-dot" style="background:${familyColor}" title="${model.family}"></span>
          ${model.name}
        </span>
      </td>
      <td class="lb-profile">${renderProfile(model)}</td>
      <td class="lb-score" style="background: ${bg}">
        <div class="score-cell">
          <span class="score-value">${formatScore(score)}</span>
          <span class="score-meter"><span class="score-meter-fill" style="width: ${intensity * 100}%"></span></span>
        </div>
      </td>
    </tr>`;
  }).join('');

  updateSortIndicators(root);
}

function updateSortIndicators(root) {
  root.querySelectorAll('[data-sort]').forEach(th => {
    th.classList.remove('sort-asc', 'sort-desc', 'sort-active');
    if (th.dataset.sort === state.sortKey) {
      th.classList.add('sort-active', state.sortDir === 'asc' ? 'sort-asc' : 'sort-desc');
    }
  });
}

function bindEvents(root, data) {
  const controls = root.querySelector('.leaderboard-controls');

  controls.querySelector('#lb-regime').addEventListener('change', e => {
    state.regime = e.target.value;
    state.sortKey = 'score';
    state.sortDir = 'desc';
    renderTable(root, data);
  });

  controls.querySelector('#lb-language').addEventListener('change', e => {
    state.language = e.target.value;
    renderTable(root, data);
  });

  let searchTimer;
  controls.querySelector('#lb-search').addEventListener('input', e => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      state.search = e.target.value.trim();
      renderTable(root, data);
    }, 150);
  });

  root.querySelector('.leaderboard-table-wrap').addEventListener('click', e => {
    const th = e.target.closest('[data-sort]');
    if (!th) return;
    const key = th.dataset.sort;
    if (state.sortKey === key) {
      state.sortDir = state.sortDir === 'desc' ? 'asc' : 'desc';
    } else {
      state.sortKey = key;
      state.sortDir = key === 'name' ? 'asc' : 'desc';
    }
    renderTable(root, data);
  });
}

async function initFullLeaderboard() {
  const root = document.getElementById('leaderboard-full');
  if (!root) return;

  try {
    const data = await loadLeaderboardData();
    leaderboardRoot = root;
    leaderboardDataCache = data;
    renderControls(root, data);
    renderTable(root, data);
    bindEvents(root, data);
  } catch (err) {
    root.innerHTML = '<p class="leaderboard-error">Failed to load leaderboard data.</p>';
    console.error(err);
  }
}

let leaderboardRoot = null;
let leaderboardDataCache = null;

document.addEventListener('DOMContentLoaded', () => {
  initMiniLeaderboard();
  initFullLeaderboard();
});

document.addEventListener('themechange', () => {
  if (leaderboardRoot && leaderboardDataCache) {
    renderTable(leaderboardRoot, leaderboardDataCache);
  }
});