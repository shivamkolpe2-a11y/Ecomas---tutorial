/* ═══════════════════════════════════════════════════
   StockPulse — app.js
   Full frontend: API integration, charts, live ticker
   ═══════════════════════════════════════════════════ */

const API = 'http://localhost:8080/api';
const REFRESH_MS = 8000;

/* ─── State ─────────────────────────────── */
let state = {
  stocks: {},
  indices: {},
  watchlist: [],
  news: [],
  sectors: {},
  activeFilter: 'all',
  sortKey: 'mktcap',
  sortDir: -1,
  openSymbol: null,
  chartMode: 'line',
  chartInstance: null,
  refreshTimer: null,
  historyCache: {},
};

/* ─── Helpers ───────────────────────────── */
const $ = (sel) => document.querySelector(sel);
const fmt = (n) => new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
const fmtPct = (n) => `${n >= 0 ? '+' : ''}${fmt(n)}%`;
const fmtPrice = (n) => `$${fmt(n)}`;

function gainClass(v) { return v >= 0 ? 'gain' : 'loss'; }
function heatClass(v) {
  if (v >  2) return 'gain-strong';
  if (v >  0.5) return 'gain-mid';
  if (v >= 0) return 'gain-weak';
  if (v > -0.5) return 'loss-weak';
  if (v > -2)  return 'loss-mid';
  return 'loss-strong';
}

/* ─── Loader ────────────────────────────── */
function hideLoader() {
  setTimeout(() => $('#loader').classList.add('hidden'), 1900);
}

/* ─── Canvas Hero Background ────────────── */
function initHeroCanvas() {
  const canvas = $('#heroCanvas');
  const ctx = canvas.getContext('2d');
  let W, H, lines, raf;

  function resize() {
    W = canvas.width  = canvas.offsetWidth;
    H = canvas.height = canvas.offsetHeight;
  }
  resize();
  window.addEventListener('resize', () => { resize(); buildLines(); });

  function buildLines() {
    const N = Math.floor(W / 80);
    lines = Array.from({ length: N }, (_, i) => {
      const pts = [];
      for (let x = 0; x <= W; x += 4) {
        pts.push({ x, y: H * 0.5 + Math.sin(x * 0.004 + i * 0.7) * (60 + i * 12) });
      }
      return { pts, opacity: 0.03 + i * 0.012, offset: 0, speed: 0.2 + i * 0.08 };
    });
  }
  buildLines();

  function draw() {
    ctx.clearRect(0, 0, W, H);
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#080c10');
    grad.addColorStop(1, 'transparent');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
    lines.forEach(l => {
      l.offset += l.speed;
      ctx.beginPath();
      ctx.strokeStyle = `rgba(201,168,76,${l.opacity})`;
      ctx.lineWidth = 1;
      l.pts.forEach((p, i) => {
        const y = p.y + Math.sin(p.x * 0.01 + l.offset * 0.02) * 30;
        i === 0 ? ctx.moveTo(p.x, y) : ctx.lineTo(p.x, y);
      });
      ctx.stroke();
    });
    raf = requestAnimationFrame(draw);
  }
  draw();
}

/* ─── Sticky Nav ────────────────────────── */
function initNav() {
  window.addEventListener('scroll', () => {
    $('#navbar').classList.toggle('scrolled', window.scrollY > 40);
  });
  // Section tracking
  const sections = document.querySelectorAll('[id]');
  const navLinks = document.querySelectorAll('.nav-link');
  const observer = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (e.isIntersecting) {
        navLinks.forEach(l => l.classList.toggle('active', l.dataset.section === e.target.id));
      }
    });
  }, { threshold: 0.3 });
  sections.forEach(s => observer.observe(s));
}

/* ─── Search ────────────────────────────── */
function initSearch() {
  const inp = $('#searchInput');
  const res = $('#searchResults');
  let debounce;

  inp.addEventListener('input', () => {
    clearTimeout(debounce);
    const q = inp.value.trim();
    if (!q) { res.classList.remove('open'); return; }
    debounce = setTimeout(() => {
      fetchSearch(q).then(data => {
        if (!data.length) { res.classList.remove('open'); return; }
        res.innerHTML = data.map(d => `
          <div class="search-item" onclick="openModal('${d.symbol}')">
            <div>
              <div class="search-item-sym">${d.symbol}</div>
              <div class="search-item-name">${d.name}</div>
            </div>
            <div class="search-item-sector">${d.sector}</div>
          </div>`).join('');
        res.classList.add('open');
      });
    }, 280);
  });

  document.addEventListener('click', e => {
    if (!e.target.closest('.search-wrap')) res.classList.remove('open');
  });
}

/* ─── Ticker ────────────────────────────── */
function buildTicker(stocks) {
  const syms = Object.values(stocks).slice(0, 12);
  const html = syms.map(s => `
    <div class="ticker-item">
      <span class="ticker-sym">${s.symbol}</span>
      <span>${fmtPrice(s.price)}</span>
      <span class="ticker-chg ${gainClass(s.change_pct)}">${fmtPct(s.change_pct)}</span>
    </div>`).join('');
  // duplicate for seamless loop
  $('#tickerTrack').innerHTML = html + html;
}

/* ─── Indices ───────────────────────────── */
function renderIndices(indices) {
  const grid = $('#indicesGrid');
  grid.innerHTML = Object.entries(indices).map(([name, d]) => `
    <div class="index-card fade-in visible">
      <div class="index-name">${name}</div>
      <div class="index-value count-anim">${new Intl.NumberFormat('en-US').format(d.value)}</div>
      <div class="index-change ${gainClass(d.change)}">
        ${d.change >= 0 ? '▲' : '▼'} ${fmtPct(d.change)}
      </div>
    </div>`).join('');
}

/* ─── Dashboard Strip ───────────────────── */
function renderStrip(stocks) {
  const arr = Object.values(stocks);
  const sorted = [...arr].sort((a, b) => b.change_pct - a.change_pct);
  const gainer = sorted[0];
  const loser  = sorted[sorted.length - 1];
  const active = arr.reduce((a, b) => parseFloat(a.volume) > parseFloat(b.volume) ? a : b);

  const sector = {};
  arr.forEach(s => {
    sector[s.sector] = (sector[s.sector] || 0) + s.change_pct;
  });
  const bestSector = Object.entries(sector).sort((a,b) => b[1]-a[1])[0];

  $('#topGainer .strip-sym').textContent = gainer.symbol;
  $('#topGainer .strip-val').textContent = fmtPct(gainer.change_pct);
  $('#topLoser  .strip-sym').textContent = loser.symbol;
  $('#topLoser  .strip-val').textContent = fmtPct(loser.change_pct);
  $('#mostActive .strip-sym').textContent = active.symbol;
  $('#mostActive .strip-val').textContent = active.volume;
  $('#sectorLead .strip-sym').textContent = bestSector[0];
  $('#sectorLead .strip-val').textContent = fmtPct(bestSector[1] / (arr.filter(s => s.sector === bestSector[0]).length));
}

/* ─── Market Status ─────────────────────── */
function renderMarketStatus(status) {
  const dot = $('.status-dot');
  const txt = $('.status-text');
  if (status === 'OPEN') {
    dot.classList.remove('closed'); txt.textContent = 'MARKET OPEN';
  } else {
    dot.classList.add('closed'); txt.textContent = 'MARKET CLOSED';
  }
}

/* ─── Stock Table ───────────────────────── */
function renderTable(stocks, filter) {
  let rows = Object.values(stocks);
  if (filter && filter !== 'all') rows = rows.filter(s => s.sector === filter);

  const { sortKey, sortDir } = state;
  rows.sort((a, b) => {
    const av = a[sortKey]; const bv = b[sortKey];
    if (typeof av === 'string') return av.localeCompare(bv) * sortDir;
    return (av - bv) * sortDir;
  });

  const tbody = $('#stockTableBody');
  tbody.innerHTML = rows.map(s => {
    const spark = generateSparkPath(s.change_pct);
    return `
    <tr class="stock-row" data-sym="${s.symbol}">
      <td><span class="td-sym">${s.symbol}</span></td>
      <td><span class="td-name">${s.name}</span></td>
      <td><span class="td-price">${fmtPrice(s.price)}</span></td>
      <td><span class="td-change ${gainClass(s.change_pct)}">${fmtPct(s.change_pct)}</span></td>
      <td><span class="td-mono">${s.mktcap}</span></td>
      <td><span class="td-mono">${s.pe}</span></td>
      <td><span class="td-mono">${s.div > 0 ? s.div + '%' : '—'}</span></td>
      <td><span class="td-mono">${s.volume}</span></td>
      <td>${spark}</td>
      <td><button class="btn-view" onclick="openModal('${s.symbol}')">View →</button></td>
    </tr>`;
  }).join('');
}

function generateSparkPath(changePct) {
  // Generate a plausible sparkline path from 7 data points
  const pts = [0];
  for (let i = 1; i <= 6; i++) {
    const noise = (Math.random() - 0.5) * 0.8;
    pts.push(pts[i-1] + noise + changePct * 0.12);
  }
  const min = Math.min(...pts), max = Math.max(...pts);
  const range = max - min || 1;
  const W = 80, H = 32, pad = 4;
  const points = pts.map((v, i) => {
    const x = pad + (i / 6) * (W - pad * 2);
    const y = H - pad - ((v - min) / range) * (H - pad * 2);
    return `${x},${y}`;
  }).join(' ');
  const color = changePct >= 0 ? '#22c77c' : '#f04f5a';
  return `<svg class="sparkline" viewBox="0 0 80 32">
    <polyline points="${points}" fill="none" stroke="${color}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`;
}

/* ─── Sort & Filter ─────────────────────── */
function initTableSort() {
  document.querySelectorAll('.stock-table th[data-sort]').forEach(th => {
    th.addEventListener('click', () => {
      const key = th.dataset.sort;
      if (state.sortKey === key) state.sortDir *= -1;
      else { state.sortKey = key; state.sortDir = -1; }
      renderTable(state.stocks, state.activeFilter);
    });
  });
}

function initFilters() {
  $('#filterRow').addEventListener('click', e => {
    const btn = e.target.closest('.filter-btn');
    if (!btn) return;
    document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    state.activeFilter = btn.dataset.filter;
    renderTable(state.stocks, state.activeFilter);
  });
}

/* ─── Heatmap ───────────────────────────── */
function renderHeatmap(sectors) {
  $('#heatmapGrid').innerHTML = Object.entries(sectors).map(([name, pct]) => `
    <div class="heatmap-tile ${heatClass(pct)} fade-in visible">
      <div class="heatmap-name">${name}</div>
      <div class="heatmap-pct">${fmtPct(pct)}</div>
      <div class="heatmap-label">avg change</div>
    </div>`).join('');
}

/* ─── Watchlist ─────────────────────────── */
function renderWatchlist(list) {
  const map = state.stocks;
  $('#watchlistGrid').innerHTML = list.map(w => {
    const live = map[w.symbol] || w;
    const spark = generateSparkPath(w.change_pct);
    const fullSpark = `<svg class="wl-sparkline" viewBox="0 0 160 44">${
      (() => {
        const pts = [0];
        for (let i = 1; i <= 9; i++) {
          pts.push(pts[i-1] + (Math.random()-0.5)*0.8 + w.change_pct*0.12);
        }
        const min = Math.min(...pts), max = Math.max(...pts);
        const range = max - min || 1;
        const W = 160, H = 44, pad = 4;
        const points = pts.map((v, i) => {
          const x = pad + (i/9)*(W-pad*2);
          const y = H - pad - ((v-min)/range)*(H-pad*2);
          return `${x},${y}`;
        }).join(' ');
        const c = w.change_pct >= 0 ? '#22c77c' : '#f04f5a';
        const y2 = H - pad;
        const x0 = pad, xN = W - pad;
        return `<defs><linearGradient id="g${w.symbol}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${c}" stop-opacity="0.3"/><stop offset="100%" stop-color="${c}" stop-opacity="0"/></linearGradient></defs>
          <polygon points="${x0},${y2} ${points} ${xN},${y2}" fill="url(#g${w.symbol})"/>
          <polyline points="${points}" fill="none" stroke="${c}" stroke-width="1.5" stroke-linecap="round"/>`;
      })()
    }</svg>`;
    return `
    <div class="watchlist-card" onclick="openModal('${w.symbol}')">
      <div class="wl-sym">${w.symbol}</div>
      <div class="wl-name">${w.name}</div>
      <div class="wl-price">${fmtPrice(live.price || w.price)}</div>
      <div class="wl-change ${gainClass(w.change_pct)}">${fmtPct(w.change_pct)}</div>
      ${fullSpark}
    </div>`;
  }).join('');
}

/* ─── News ──────────────────────────────── */
function renderNews(news) {
  $('#newsGrid').innerHTML = news.map(n => `
    <div class="news-card">
      <div class="news-meta">
        <span class="news-tag ${n.sentiment}">${n.tag}</span>
        <span class="news-source">${n.source}</span>
        <span class="news-time">${n.time}</span>
      </div>
      <div class="news-title">${n.title}</div>
      <div class="news-read">Read more →</div>
    </div>`).join('');
}

/* ─── Modal ─────────────────────────────── */
window.openModal = async function(symbol) {
  state.openSymbol = symbol;
  const overlay = $('#stockModal');
  overlay.classList.add('open');
  document.body.style.overflow = 'hidden';
  $('#searchResults').classList.remove('open');

  // Show loading state
  $('#modalSym').textContent = symbol;
  $('#modalName').textContent = 'Loading…';
  $('#modalPrice').textContent = '…';
  $('#modalChange').textContent = '';
  $('#modalStats').innerHTML = '';

  try {
    const data = await fetchStock(symbol);
    if (!data || data.error) return;

    $('#modalSector').textContent = data.sector;
    $('#modalSym').textContent = data.symbol;
    $('#modalName').textContent = data.name;
    $('#modalPrice').textContent = fmtPrice(data.price);
    $('#modalPrice').style.color = data.change_pct >= 0 ? 'var(--gain)' : 'var(--loss)';
    $('#modalChange').textContent = `${fmtPct(data.change_pct)}  (${data.change >= 0 ? '+' : ''}${fmt(data.change)})`;
    $('#modalChange').className = `modal-change ${gainClass(data.change_pct)}`;

    // Stats
    const stats = [
      { label: '52W High',    value: fmtPrice(data['52w_high']) },
      { label: '52W Low',     value: fmtPrice(data['52w_low']) },
      { label: 'P/E Ratio',   value: data.pe },
      { label: 'Market Cap',  value: data.mktcap },
      { label: 'Div Yield',   value: data.div_yield > 0 ? data.div_yield + '%' : '—' },
      { label: 'EPS',         value: '$' + data.eps },
      { label: 'Beta',        value: data.beta },
      { label: 'Avg Volume',  value: data.avg_volume },
    ];
    $('#modalStats').innerHTML = stats.map(s => `
      <div class="stat-card">
        <div class="stat-label">${s.label}</div>
        <div class="stat-value">${s.value}</div>
      </div>`).join('');

    state.historyCache[symbol] = data;
    renderModalChart(data, state.chartMode);
  } catch (e) {
    console.warn('Modal error:', e);
  }
};

function renderModalChart(data, mode) {
  if (state.chartInstance) { state.chartInstance.destroy(); state.chartInstance = null; }
  const canvas = $('#modalChart');
  const ctx = canvas.getContext('2d');
  const isDark = true;

  if (mode === 'line') {
    const { dates, prices } = data.history;
    const color = data.change_pct >= 0 ? '#22c77c' : '#f04f5a';
    const grad = ctx.createLinearGradient(0, 0, 0, 240);
    grad.addColorStop(0, color + '33');
    grad.addColorStop(1, color + '00');

    state.chartInstance = new Chart(canvas, {
      type: 'line',
      data: {
        labels: dates,
        datasets: [{
          data: prices,
          borderColor: color, borderWidth: 1.5,
          backgroundColor: grad,
          fill: true, tension: 0.3,
          pointRadius: 0, pointHoverRadius: 4,
        }]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#1a2332', borderColor: 'rgba(255,255,255,0.1)',
            borderWidth: 1, titleColor: '#8a9ab0', bodyColor: '#e8edf2',
            callbacks: { label: c => ' $' + fmt(c.raw) }
          }
        },
        scales: {
          x: { display: true, grid: { color: 'rgba(255,255,255,0.04)' }, ticks: { color: '#4a5a6e', font: { family: 'DM Mono', size: 10 }, maxTicksLimit: 8 } },
          y: { display: true, grid: { color: 'rgba(255,255,255,0.04)' }, ticks: { color: '#4a5a6e', font: { family: 'DM Mono', size: 10 }, callback: v => '$' + v.toFixed(0) } }
        }
      }
    });
  } else {
    // Candlestick using custom bar approximation
    const candles = data.ohlc;
    const opens   = candles.map(c => c.o);
    const closes  = candles.map(c => c.c);
    const highs    = candles.map(c => c.h);
    const lows     = candles.map(c => c.l);
    const colors   = candles.map(c => c.c >= c.o ? '#22c77c' : '#f04f5a');
    state.chartInstance = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: candles.map(c => c.date),
        datasets: [
          {
            label: 'Close',
            data: candles.map(c => [c.l, c.h]),
            backgroundColor: colors.map(c => c + '40'),
            borderColor: colors, borderWidth: 1, borderRadius: 0,
          },
          {
            label: 'OHLC',
            data: candles.map(c => [Math.min(c.o,c.c), Math.max(c.o,c.c)]),
            backgroundColor: colors,
            borderColor: colors, borderWidth: 1, borderRadius: 2,
          }
        ]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { display: false },
          tooltip: { backgroundColor: '#1a2332', bodyColor: '#e8edf2', titleColor: '#8a9ab0',
            callbacks: { label: (c) => {
              const cd = candles[c.dataIndex];
              return ` O:${cd.o}  H:${cd.h}  L:${cd.l}  C:${cd.c}`;
            }}
          }
        },
        scales: {
          x: { grid: { color: 'rgba(255,255,255,0.04)' }, ticks: { color: '#4a5a6e', font: { family: 'DM Mono', size: 10 }, maxTicksLimit: 8 } },
          y: { grid: { color: 'rgba(255,255,255,0.04)' }, ticks: { color: '#4a5a6e', font: { family: 'DM Mono', size: 10 }, callback: v => '$' + v.toFixed(0) } }
        }
      }
    });
  }
}

function initModal() {
  $('#modalClose').addEventListener('click', closeModal);
  $('#stockModal').addEventListener('click', e => { if (e.target === $('#stockModal')) closeModal(); });
  document.querySelectorAll('.mtab').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.mtab').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      state.chartMode = btn.dataset.chart;
      if (state.historyCache[state.openSymbol]) {
        renderModalChart(state.historyCache[state.openSymbol], state.chartMode);
      }
    });
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });
}

function closeModal() {
  $('#stockModal').classList.remove('open');
  document.body.style.overflow = '';
  if (state.chartInstance) { state.chartInstance.destroy(); state.chartInstance = null; }
}

/* ─── Scroll Animations ─────────────────── */
function initScrollAnimations() {
  const obs = new IntersectionObserver(entries => {
    entries.forEach((e, i) => {
      if (e.isIntersecting) {
        setTimeout(() => e.target.classList.add('visible'), i * 80);
      }
    });
  }, { threshold: 0.1 });
  document.querySelectorAll('.strip-card, .news-card, .heatmap-tile, .watchlist-card').forEach(el => {
    el.classList.add('fade-in');
    obs.observe(el);
  });
}

/* ─── API Calls ─────────────────────────── */
async function fetchMarket() {
  try {
    const r = await fetch(`${API}/market`);
    return await r.json();
  } catch {
    return useMockMarket();
  }
}

async function fetchStock(sym) {
  try {
    const r = await fetch(`${API}/stock/${sym}`);
    return await r.json();
  } catch {
    return useMockStock(sym);
  }
}

async function fetchWatchlist() {
  try {
    const r = await fetch(`${API}/watchlist`);
    return await r.json();
  } catch {
    return useMockWatchlist();
  }
}

async function fetchNews() {
  try {
    const r = await fetch(`${API}/news`);
    return await r.json();
  } catch {
    return useMockNews();
  }
}

async function fetchSearch(q) {
  try {
    const r = await fetch(`${API}/search?q=${encodeURIComponent(q)}`);
    return await r.json();
  } catch {
    return useMockSearch(q);
  }
}

async function fetchSectors() {
  try {
    const r = await fetch(`${API}/sectors`);
    return await r.json();
  } catch {
    return useMockSectors();
  }
}

/* ─── Mock Fallback Data ────────────────── */
const MOCK_STOCKS = {
  AAPL:  { symbol:'AAPL', name:'Apple Inc.', sector:'Technology', price:189.30, change_pct:1.24, change:2.32, mktcap:'2.94T', pe:30.2, div:0.52, volume:'52M' },
  MSFT:  { symbol:'MSFT', name:'Microsoft Corp.', sector:'Technology', price:415.50, change_pct:0.87, change:3.58, mktcap:'3.08T', pe:36.1, div:0.75, volume:'28M' },
  GOOGL: { symbol:'GOOGL', name:'Alphabet Inc.', sector:'Technology', price:175.10, change_pct:2.10, change:3.61, mktcap:'2.18T', pe:24.8, div:0, volume:'22M' },
  AMZN:  { symbol:'AMZN', name:'Amazon.com Inc.', sector:'Consumer', price:195.80, change_pct:-0.55, change:-1.08, mktcap:'2.04T', pe:44.3, div:0, volume:'45M' },
  NVDA:  { symbol:'NVDA', name:'NVIDIA Corp.', sector:'Technology', price:875.40, change_pct:3.45, change:29.17, mktcap:'2.16T', pe:65.7, div:0.04, volume:'68M' },
  TSLA:  { symbol:'TSLA', name:'Tesla Inc.', sector:'Automotive', price:248.50, change_pct:-1.83, change:-4.63, mktcap:'0.79T', pe:62.1, div:0, volume:'91M' },
  META:  { symbol:'META', name:'Meta Platforms', sector:'Technology', price:527.00, change_pct:1.55, change:8.02, mktcap:'1.35T', pe:27.4, div:0.50, volume:'19M' },
  JPM:   { symbol:'JPM', name:'JPMorgan Chase', sector:'Finance', price:201.75, change_pct:0.43, change:0.86, mktcap:'0.58T', pe:11.9, div:2.40, volume:'14M' },
  V:     { symbol:'V', name:'Visa Inc.', sector:'Finance', price:278.90, change_pct:0.22, change:0.61, mktcap:'0.57T', pe:29.5, div:0.90, volume:'8M' },
  JNJ:   { symbol:'JNJ', name:'Johnson & Johnson', sector:'Healthcare', price:152.30, change_pct:-0.33, change:-0.50, mktcap:'0.37T', pe:14.1, div:4.76, volume:'9M' },
  XOM:   { symbol:'XOM', name:'ExxonMobil Corp.', sector:'Energy', price:112.60, change_pct:-0.78, change:-0.89, mktcap:'0.45T', pe:13.7, div:3.60, volume:'18M' },
  WMT:   { symbol:'WMT', name:'Walmart Inc.', sector:'Consumer', price:66.80, change_pct:0.60, change:0.40, mktcap:'0.54T', pe:30.8, div:0.83, volume:'11M' },
  PG:    { symbol:'PG', name:'Procter & Gamble', sector:'Consumer', price:165.40, change_pct:0.18, change:0.30, mktcap:'0.39T', pe:25.4, div:3.60, volume:'7M' },
  MA:    { symbol:'MA', name:'Mastercard Inc.', sector:'Finance', price:468.30, change_pct:0.71, change:3.30, mktcap:'0.43T', pe:36.2, div:0.66, volume:'6M' },
};

function useMockMarket() {
  const indices = {
    'S&P 500':    { value:5248.94, change:0.57 },
    'NASDAQ':     { value:16742.39, change:1.14 },
    'DOW JONES':  { value:39127.14, change:-0.11 },
    'RUSSELL 2000':{ value:2067.88, change:0.43 },
  };
  return { stocks: MOCK_STOCKS, indices, timestamp: new Date().toISOString(), market_status: 'OPEN' };
}

function useMockStock(sym) {
  const s = MOCK_STOCKS[sym] || MOCK_STOCKS['AAPL'];
  const prices = [], dates = [];
  let p = s.price * 0.88;
  for (let i = 60; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    if (d.getDay() > 0 && d.getDay() < 6) {
      p *= (1 + (Math.random()-0.48) * 0.015);
      prices.push(+p.toFixed(2));
      dates.push(d.toISOString().slice(0,10));
    }
  }
  prices[prices.length-1] = s.price;
  const ohlc = prices.slice(-30).map((c, i) => ({
    date: dates[dates.length-30+i] || dates[i],
    o: +(c*(1+(Math.random()-.5)*.01)).toFixed(2),
    h: +(c*1.012).toFixed(2), l: +(c*.988).toFixed(2), c,
    v: Math.floor(Math.random()*60e6+10e6)
  }));
  return {
    ...s, history: {dates, prices}, ohlc,
    '52w_high': +(s.price*1.22).toFixed(2),
    '52w_low':  +(s.price*0.75).toFixed(2),
    avg_volume:'42M', beta:+(Math.random()*1.2+0.6).toFixed(2),
    eps: +(s.price/s.pe).toFixed(2), div_yield:s.div, mktcap:s.mktcap
  };
}

function useMockWatchlist() {
  return ['AAPL','NVDA','MSFT','TSLA','META'].map(s => MOCK_STOCKS[s]).filter(Boolean);
}

function useMockNews() {
  return [
    { id:1, title:'Fed Holds Rates Steady as Inflation Data Cools', time:'2h ago', source:'Reuters', tag:'Economy', sentiment:'neutral' },
    { id:2, title:'NVDA Smashes Earnings Expectations, Raises Guidance Again', time:'4h ago', source:'Bloomberg', tag:'Earnings', sentiment:'bullish' },
    { id:3, title:'Apple Unveils Next-Gen AI Chip in M4 Line', time:'5h ago', source:'CNBC', tag:'Tech', sentiment:'bullish' },
    { id:4, title:'Oil Slides on Global Demand Concerns', time:'6h ago', source:'WSJ', tag:'Commodities', sentiment:'bearish' },
    { id:5, title:'Meta\'s AI Investments Drive Revenue Beyond Analyst Forecasts', time:'8h ago', source:'FT', tag:'Earnings', sentiment:'bullish' },
    { id:6, title:'Treasury Yields Rise Amid Strong Jobs Report', time:'10h ago', source:'MarketWatch', tag:'Bonds', sentiment:'neutral' },
  ];
}

function useMockSearch(q) {
  q = q.toUpperCase();
  return Object.values(MOCK_STOCKS).filter(s => s.symbol.includes(q) || s.name.toUpperCase().includes(q)).slice(0,8);
}

function useMockSectors() {
  const sec = {};
  Object.values(MOCK_STOCKS).forEach(s => {
    sec[s.sector] = sec[s.sector] || [];
    sec[s.sector].push(s.change_pct);
  });
  return Object.fromEntries(Object.entries(sec).map(([k,v]) => [k, +(v.reduce((a,b)=>a+b,0)/v.length).toFixed(2)]));
}

/* ─── Live Refresh ──────────────────────── */
function startLiveRefresh() {
  state.refreshTimer = setInterval(async () => {
    try {
      const data = await fetchMarket();
      if (data.stocks) {
        state.stocks = data.stocks;
        buildTicker(data.stocks);
        renderStrip(data.stocks);
        renderTable(data.stocks, state.activeFilter);
      }
      if (data.indices) renderIndices(data.indices);
    } catch (e) {}
  }, REFRESH_MS);
}

/* ─── Init ──────────────────────────────── */
async function init() {
  hideLoader();
  initHeroCanvas();
  initNav();
  initSearch();
  initTableSort();
  initFilters();
  initModal();

  // Load Chart.js dynamically
  await loadScript('https://cdn.jsdelivr.net/npm/chart.js@4.4.2/dist/chart.umd.min.js');

  // Fetch all data in parallel
  const [market, watchlist, news, sectors] = await Promise.all([
    fetchMarket(), fetchWatchlist(), fetchNews(), fetchSectors()
  ]);

  state.stocks   = market.stocks  || {};
  state.indices  = market.indices || {};
  state.watchlist= watchlist || [];
  state.news     = news || [];
  state.sectors  = sectors || {};

  buildTicker(state.stocks);
  renderIndices(state.indices);
  renderStrip(state.stocks);
  renderMarketStatus(market.market_status);
  renderTable(state.stocks, 'all');
  renderHeatmap(state.sectors);
  renderWatchlist(state.watchlist);
  renderNews(state.news);

  setTimeout(initScrollAnimations, 200);
  startLiveRefresh();
}

function loadScript(src) {
  return new Promise((res, rej) => {
    if (document.querySelector(`script[src="${src}"]`)) { res(); return; }
    const s = document.createElement('script');
    s.src = src; s.onload = res; s.onerror = rej;
    document.head.appendChild(s);
  });
}

document.addEventListener('DOMContentLoaded', init);