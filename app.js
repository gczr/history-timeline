// ===== 全局状态 =====
let currentPeriod = 'all';
let searchQuery = '';
let isDarkMode = false;

// ===== DOM 引用 =====
const timelineBody = document.getElementById('timelineBody');
const searchInput = document.getElementById('searchInput');
const searchBtn = document.getElementById('searchBtn');
const periodFilter = document.getElementById('periodFilter');
const resetBtn = document.getElementById('resetBtn');
const toggleModeBtn = document.getElementById('toggleModeBtn');
const modalOverlay = document.getElementById('modalOverlay');
const modalContent = document.getElementById('modalContent');
const modalClose = document.getElementById('modalClose');
const backToTopBtn = document.getElementById('backToTop');

// ===== 工具函数 =====
function parseYear(yearStr) {
  if (yearStr === '至今') return 9999;
  const cleaned = yearStr.replace(/约|大约/g, '').trim();
  if (cleaned.startsWith('前')) return -parseInt(cleaned.substring(1));
  return parseInt(cleaned);
}

function sortByYear(events) {
  return events.slice().sort((a, b) => parseYear(a.year) - parseYear(b.year));
}

function truncate(text, maxLen) {
  if (text.length <= maxLen) return text;
  return text.substring(0, maxLen) + '…';
}

// ===== 过滤 =====
function filterEvents(events, period, query) {
  let filtered = events.slice();
  if (period !== 'all') filtered = filtered.filter(e => e.period === period);
  if (query) {
    const q = query.toLowerCase();
    filtered = filtered.filter(e =>
      e.title.toLowerCase().includes(q) ||
      e.desc.toLowerCase().includes(q) ||
      (e.dynasty && e.dynasty.toLowerCase().includes(q)) ||
      e.year.includes(q)
    );
  }
  return sortByYear(filtered);
}

// ===== 时间桶构建 =====
function buildTimeBuckets(chinaEvents, worldEvents) {
  const map = new Map();

  function add(events, side) {
    events.forEach(e => {
      const key = e.year;
      if (!map.has(key)) {
        map.set(key, { yearLabel: key, sortYear: parseYear(e.year), china: [], world: [] });
      }
      map.get(key)[side].push(e);
    });
  }

  add(chinaEvents, 'china');
  add(worldEvents, 'world');

  return Array.from(map.values()).sort((a, b) => a.sortYear - b.sortYear);
}

// ===== 渲染 =====
function renderTimeline() {
  const chinaFiltered = filterEvents(chinaHistory, currentPeriod, searchQuery);
  const worldFiltered = filterEvents(worldHistory, currentPeriod, searchQuery);
  const buckets = buildTimeBuckets(chinaFiltered, worldFiltered);

  timelineBody.innerHTML = '';

  if (buckets.length === 0) {
    timelineBody.innerHTML = `
      <div class="year-row">
        <div class="year-marker"><span class="year-badge">没有找到匹配的历史事件</span></div>
      </div>`;
    return;
  }

  let prevChinaDynasty = null;
  let prevWorldEra = null;

  // 世界历史时期粗略标签
  function worldEraLabel(yearLabel) {
    const y = parseYear(yearLabel);
    if (y === 9999) return '当代';
    if (y < -2000) return '早期文明';
    if (y < -750) return '古典文明';
    if (y < 200) return '希腊罗马时代';
    if (y < 500) return '古典晚期';
    if (y < 1000) return '中世纪早期';
    if (y < 1300) return '中世纪盛期';
    if (y < 1450) return '中世纪晚期';
    if (y < 1600) return '文艺复兴 / 大航海';
    if (y < 1700) return '科学革命时代';
    if (y < 1800) return '启蒙时代';
    if (y < 1900) return '工业革命时代';
    if (y < 1950) return '帝国主义 / 战争';
    return '当代';
  }

  buckets.forEach(bucket => {
    const yl = bucket.yearLabel;

    // --- 朝代行 ---
    const chinaDyn = bucket.china.length > 0 ? bucket.china[0].dynasty : null;
    const worldEra = worldEraLabel(yl);
    const showChinaDyn = chinaDyn && chinaDyn !== prevChinaDynasty;
    const showWorldEra = worldEra !== prevWorldEra;

    if (showChinaDyn) prevChinaDynasty = chinaDyn;
    if (showWorldEra) prevWorldEra = worldEra;

    if (showChinaDyn || showWorldEra) {
      const dynRow = document.createElement('div');
      dynRow.className = 'dynasty-row';
      dynRow.innerHTML = `
        <div class="dynasty-bar china">${showChinaDyn ? `<span class="label">${chinaDyn}</span>` : ''}</div>
        <div></div>
        <div class="dynasty-bar world">${showWorldEra ? `<span class="label">${worldEra}</span>` : ''}</div>`;
      timelineBody.appendChild(dynRow);
    }

    // --- 年份行 ---
    const yrRow = document.createElement('div');
    yrRow.className = 'year-row';
    yrRow.innerHTML = `
      <div class="year-marker"><span class="year-badge">${yl}</span></div>
      <div></div>
      <div style="visibility:hidden"><span class="year-badge">${yl}</span></div>`;
    timelineBody.appendChild(yrRow);

    // --- 事件行 ---
    const maxRows = Math.max(bucket.china.length, bucket.world.length);
    for (let i = 0; i < maxRows; i++) {
      const ce = bucket.china[i] || null;
      const we = bucket.world[i] || null;

      const evRow = document.createElement('div');
      evRow.className = 'event-row';

      if (ce) {
        const card = createCard(ce, 'china');
        evRow.appendChild(card);
      } else {
        const empty = document.createElement('div');
        empty.className = 'event-card empty';
        evRow.appendChild(empty);
      }

      if (we) {
        const card = createCard(we, 'world');
        evRow.appendChild(card);
      } else {
        const empty = document.createElement('div');
        empty.className = 'event-card empty';
        evRow.appendChild(empty);
      }

      timelineBody.appendChild(evRow);
    }
  });

  // 搜索高亮
  if (searchQuery) {
    setTimeout(() => {
      document.querySelectorAll('.event-card:not(.empty)').forEach(card => {
        const title = (card.getAttribute('data-title') || '').toLowerCase();
        const year = (card.getAttribute('data-year') || '').toLowerCase();
        const q = searchQuery.toLowerCase();
        if (title.includes(q) || year.includes(q)) {
          card.classList.add('highlight');
        }
      });
    }, 80);
  }
}

function createCard(event, side) {
  const card = document.createElement('div');
  card.className = `event-card ${side}-card`;
  card.innerHTML = `
    <div class="card-year">${event.year}</div>
    <div class="card-title">${event.title}</div>
    <div class="card-desc">${truncate(event.desc, 80)}</div>`;
  card.setAttribute('data-year', event.year);
  card.setAttribute('data-title', event.title);
  card.addEventListener('click', () => showDetail(event, side));
  return card;
}

// ===== 弹窗 =====
function showDetail(event, side) {
  const sideLabel = side === 'china' ? '🇨🇳 中国历史' : '🌍 世界历史';
  const otherSide = side === 'china' ? worldHistory : chinaHistory;
  const otherLabel = side === 'china' ? '世界历史' : '中国历史';
  const ey = parseYear(event.year);

  const related = otherSide
    .filter(e => Math.abs(parseYear(e.year) - ey) <= 15)
    .slice(0, 3);

  let relatedHTML = '';
  if (related.length > 0) {
    relatedHTML = `
      <div class="modal-related">
        <strong>同时期的${otherLabel}：</strong>
        <ul style="margin-top:5px;padding-left:18px;">
          ${related.map(e => `<li>(${e.year}) ${e.title}</li>`).join('')}
        </ul>
      </div>`;
  }

  modalContent.innerHTML = `
    <h3>${event.title}</h3>
    <div class="modal-year">${sideLabel} · ${event.year}</div>
    <div class="modal-body">${event.desc}</div>
    ${relatedHTML}`;

  modalOverlay.classList.add('active');
}

function closeModal() {
  modalOverlay.classList.remove('active');
}

modalClose.addEventListener('click', closeModal);
modalOverlay.addEventListener('click', e => {
  if (e.target === modalOverlay) closeModal();
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') closeModal();
});

// ===== 搜索 =====
function doSearch() {
  searchQuery = searchInput.value.trim();
  renderTimeline();
}

searchBtn.addEventListener('click', doSearch);
searchInput.addEventListener('keydown', e => {
  if (e.key === 'Enter') doSearch();
});

// ===== 时期筛选 =====
periodFilter.addEventListener('change', () => {
  currentPeriod = periodFilter.value;
  renderTimeline();
});

// ===== 重置 =====
resetBtn.addEventListener('click', () => {
  searchInput.value = '';
  searchQuery = '';
  currentPeriod = 'all';
  periodFilter.value = 'all';
  renderTimeline();
  window.scrollTo({ top: 0, behavior: 'smooth' });
});

// ===== 夜间模式 =====
toggleModeBtn.addEventListener('click', () => {
  isDarkMode = !isDarkMode;
  document.body.classList.toggle('dark', isDarkMode);
  toggleModeBtn.textContent = isDarkMode ? '切换日间模式' : '切换夜间模式';
  try { localStorage.setItem('history-timeline-dark', isDarkMode ? '1' : '0'); } catch (_) {}
});

// 恢复夜间模式
try {
  if (localStorage.getItem('history-timeline-dark') === '1') {
    isDarkMode = true;
    document.body.classList.add('dark');
    toggleModeBtn.textContent = '切换日间模式';
  }
} catch (_) {}

// ===== 回到顶部 =====
window.addEventListener('scroll', () => {
  backToTopBtn.classList.toggle('visible', window.scrollY > 400);
});

backToTopBtn.addEventListener('click', () => {
  window.scrollTo({ top: 0, behavior: 'smooth' });
});

// ===== 快捷键 =====
document.addEventListener('keydown', e => {
  if (e.key === 'f' && e.ctrlKey) {
    e.preventDefault();
    searchInput.focus();
  }
});

// ===== 启动 =====
document.addEventListener('DOMContentLoaded', renderTimeline);
