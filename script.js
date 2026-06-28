// =============================================================
// CONSTANTS
// =============================================================
const BEATS = {
  entertainment: { label: 'Entertainment', emoji: '🎬', color: '#ec4899' },
  auto:          { label: 'Auto',          emoji: '🚗', color: '#f97316' },
  tech:          { label: 'Tech',          emoji: '💻', color: '#3b82f6' },
  enterprise:    { label: 'Enterprise',    emoji: '🏢', color: '#6366f1' },
  startups:      { label: 'Startups',      emoji: '🚀', color: '#a855f7' },
  fashion:       { label: 'Fashion',       emoji: '👗', color: '#d946ef' },
  healthcare:    { label: 'Healthcare',    emoji: '🏥', color: '#14b8a6' },
  finance:       { label: 'Finance',       emoji: '📊', color: '#10b981' },
  sports:        { label: 'Sports',        emoji: '🏆', color: '#ef4444' },
  other:         { label: 'Other',         emoji: '📌', color: '#94a3b8' },
};

const MONTHS = [
  'January','February','March','April','May','June',
  'July','August','September','October','November','December'
];

const IMPORTANCE_ORDER = { high: 0, medium: 1, low: 2 };

// =============================================================
// STATE
// =============================================================
const state = {
  year:         new Date().getFullYear(),
  month:        new Date().getMonth(),
  beat:         'all',
  selectedDate: null,
  viewingMonth: false,
};

// =============================================================
// STORAGE HELPERS
// =============================================================
function loadEvents()   { try { return JSON.parse(localStorage.getItem('prCal_events')   || '[]'); } catch { return []; } }
function saveEvents(ev) { localStorage.setItem('prCal_events', JSON.stringify(ev)); }

function loadSettings()     { try { return JSON.parse(localStorage.getItem('prCal_settings')  || '{}'); } catch { return {}; } }
function saveSettingsData(s){ localStorage.setItem('prCal_settings', JSON.stringify(s)); }

function loadFetchLog()     { try { return JSON.parse(localStorage.getItem('prCal_fetchLog') || '{}'); } catch { return {}; } }
function saveFetchLog(l)    { localStorage.setItem('prCal_fetchLog', JSON.stringify(l)); }

// =============================================================
// CALENDAR RENDER
// =============================================================
function renderCalendar() {
  const { year, month, beat, selectedDate } = state;
  const events  = loadEvents();
  const today   = new Date();
  const todayY  = today.getFullYear();
  const todayM  = today.getMonth();
  const todayD  = today.getDate();

  document.getElementById('calHeading').textContent = `${MONTHS[month]} ${year}`;

  // Fetch status
  const log      = loadFetchLog();
  const fetchKey = `${beat}_${year}-${pad(month + 1)}`;
  const lastFetch = log[fetchKey];
  document.getElementById('fetchStatus').textContent = lastFetch
    ? `Last fetched: ${new Date(lastFetch).toLocaleDateString('en-IN')} ${new Date(lastFetch).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}`
    : 'Not yet fetched for this beat / month';

  // Build grid HTML
  const firstDOW    = new Date(year, month, 1).getDay(); // 0=Sun
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const DAY_LABELS  = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  let html = DAY_LABELS.map(d => `<div class="day-header">${d}</div>`).join('');

  for (let i = 0; i < firstDOW; i++) html += '<div class="day-cell empty"></div>';

  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr  = `${year}-${pad(month + 1)}-${pad(d)}`;
    const isToday  = year === todayY && month === todayM && d === todayD;
    const isSel    = dateStr === selectedDate;
    const isPast   = new Date(year, month, d) < new Date(todayY, todayM, todayD);

    const dayEvents = events.filter(e => e.date === dateStr);

    // Collect one dot per beat (max 5)
    const beatsOnDay = [...new Set(dayEvents.map(e => e.beat))].slice(0, 5);
    const dotsHtml   = beatsOnDay.map(b => {
      const dimmed = beat !== 'all' && b !== beat ? ' dimmed' : '';
      return `<span class="dot dot-${b}${dimmed}"></span>`;
    }).join('');

    const cls = [
      'day-cell',
      isToday ? 'today'    : '',
      isSel   ? 'selected' : '',
      isPast  ? 'past-day' : '',
    ].filter(Boolean).join(' ');

    html += `
      <div class="${cls}" onclick="onDateClick('${dateStr}')">
        <div class="day-num">${d}</div>
        <div class="event-dots">${dotsHtml}</div>
      </div>`;
  }

  document.getElementById('calGrid').innerHTML = html;
  renderLegend(events);
}

function renderLegend(events) {
  const { year, month } = state;
  const monthStr = `${year}-${pad(month + 1)}`;
  const beatsInMonth = [...new Set(
    events.filter(e => e.date && e.date.startsWith(monthStr)).map(e => e.beat)
  )];

  const el = document.getElementById('beatLegend');
  if (!beatsInMonth.length) {
    el.innerHTML = '<span style="font-size:0.73rem;color:#94a3b8">No events this month yet — click Fetch Events</span>';
    return;
  }

  el.innerHTML = beatsInMonth.map(b => {
    const m = BEATS[b] || BEATS.other;
    return `<div class="legend-item">
      <span class="legend-dot" style="background:${m.color}"></span>
      <span>${m.emoji} ${m.label}</span>
    </div>`;
  }).join('');
}

// =============================================================
// DATE / MONTH CLICK
// =============================================================
function onDateClick(dateStr) {
  state.selectedDate = dateStr;
  state.viewingMonth = false;
  renderCalendar();

  const events = loadEvents().filter(e => e.date === dateStr);
  const sorted = sortEvents(events);

  const d = new Date(dateStr + 'T00:00:00');
  const title = d.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  renderEventsPanel(sorted, title, `${events.length} event${events.length !== 1 ? 's' : ''}`);
}

function onMonthClick() {
  state.viewingMonth = true;
  state.selectedDate = null;
  renderCalendar();

  const { year, month, beat } = state;
  const monthStr = `${year}-${pad(month + 1)}`;
  const events   = loadEvents().filter(e => e.date && e.date.startsWith(monthStr));
  const sorted   = sortEvents(events);

  renderEventsPanel(sorted, `${MONTHS[month]} ${year}`, `${events.length} event${events.length !== 1 ? 's' : ''} this month`, true);
}

function sortEvents(events) {
  const { beat } = state;
  return [...events].sort((a, b) => {
    // 1. Selected beat first
    if (beat !== 'all') {
      if (a.beat === beat && b.beat !== beat) return -1;
      if (b.beat === beat && a.beat !== beat) return  1;
    }
    // 2. By date
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    // 3. By importance
    return (IMPORTANCE_ORDER[a.importance] ?? 1) - (IMPORTANCE_ORDER[b.importance] ?? 1);
  });
}

// =============================================================
// EVENTS PANEL RENDER
// =============================================================
function renderEventsPanel(events, title, subtitle, groupByDate = false) {
  document.getElementById('paneTitle').textContent    = title;
  document.getElementById('paneSubtitle').textContent = subtitle;

  const list = document.getElementById('eventsList');

  if (!events.length) {
    list.innerHTML = `
      <div class="empty-state">
        <div class="empty-emoji">📭</div>
        <p>No events found.<br/>Fetch AI events or add one manually.</p>
      </div>`;
    return;
  }

  if (groupByDate) {
    // Group by date and render with separators
    const byDate = {};
    events.forEach(e => { (byDate[e.date] = byDate[e.date] || []).push(e); });

    list.innerHTML = Object.keys(byDate).sort().map(date => {
      const label = new Date(date + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
      const cards = byDate[date].map(ev => eventCardHTML(ev)).join('');
      return `<div class="date-separator">📅 ${label}</div>${cards}`;
    }).join('');
  } else {
    list.innerHTML = events.map(ev => eventCardHTML(ev)).join('');
  }
}

function eventCardHTML(ev) {
  const meta   = BEATS[ev.beat] || BEATS.other;
  const isDimmed = state.beat !== 'all' && ev.beat !== state.beat;
  const impClass = { high: 'badge-high', medium: 'badge-medium', low: 'badge-low' }[ev.importance] || 'badge-medium';
  const impLabel = ev.importance ? (ev.importance.charAt(0).toUpperCase() + ev.importance.slice(1)) : 'Medium';

  const dateLbl = ev.date ? (() => {
    const d = new Date(ev.date + 'T00:00:00');
    return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  })() : '';

  return `
    <div class="event-card beat-${ev.beat}${isDimmed ? ' dimmed-card' : ''}">
      <div class="event-top">
        <div class="event-title">${esc(ev.title)}</div>
        <div class="badges">
          <span class="badge ${impClass}">${impLabel}</span>
          <button class="del-btn" onclick="deleteEvent('${ev.id}')" title="Delete">&#10005;</button>
        </div>
      </div>
      <div class="event-meta">
        <span class="meta-item">${meta.emoji} ${esc(meta.label)}</span>
        ${dateLbl     ? `<span class="meta-item">📅 ${dateLbl}</span>`      : ''}
        ${ev.location ? `<span class="meta-item">📍 ${esc(ev.location)}</span>` : ''}
        ${ev.organizer? `<span class="meta-item">🏷️ ${esc(ev.organizer)}</span>` : ''}
      </div>
      ${ev.description ? `<div class="event-desc">${esc(ev.description)}</div>` : ''}
      ${ev.why_attend  ? `<div class="event-why"><div class="event-why-label">Why attend</div>${esc(ev.why_attend)}</div>` : ''}
    </div>`;
}

function deleteEvent(id) {
  saveEvents(loadEvents().filter(e => e.id !== id));
  renderCalendar();
  if (state.viewingMonth)        onMonthClick();
  else if (state.selectedDate)   onDateClick(state.selectedDate);
  showToast('Event removed');
}

// =============================================================
// GEMINI API — FETCH EVENTS WITH GOOGLE SEARCH
// =============================================================
async function fetchEventsAI() {
  const s = loadSettings();
  if (!s.apiKey) {
    openSettings();
    showToast('⚙️ Enter your Gemini API key in Settings first');
    return;
  }

  const { year, month, beat } = state;
  const beatLabel = beat === 'all' ? 'general media and press' : BEATS[beat].label;
  const monthName = MONTHS[month];
  const region    = s.region || 'India';
  const model     = s.model  || 'gemini-2.0-flash';
  const mm        = pad(month + 1);

  const btn = document.getElementById('fetchBtn');
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner"></span> Searching...';

  const prompt = `You are an event intelligence assistant for PR professionals in ${region}.

Search the internet and find REAL events happening in ${monthName} ${year} that are specifically relevant to journalists and reporters covering the ${beatLabel} beat.

Look for:
- Press conferences and media briefings
- Product launches and announcements by major companies
- Industry conferences, summits, trade shows
- Award ceremonies and film/media festivals
- Expos, exhibitions, and industry days
- Events hosted by media houses, industry bodies, or associations
- Events where press / media passes are typically given

Return ONLY a valid JSON array — no explanation, no markdown, just the raw JSON:
[
  {
    "title": "Full name of the event",
    "date": "${year}-${mm}-DD",
    "location": "Venue, City, Country",
    "organizer": "Name of organizing body or company",
    "description": "2-3 sentences about what this event is",
    "importance": "high",
    "why_attend": "Why a ${beatLabel} journalist must cover or attend this event"
  }
]

Rules:
- Only events in ${monthName} ${year}
- Date must be in YYYY-MM-DD format; if unknown use ${year}-${mm}-01
- importance must be exactly "high", "medium", or "low"
- Prioritize ${region} events; include major global ones too
- Return 10-20 events minimum if available
- Output must be valid JSON parseable with JSON.parse()`;

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${s.apiKey}`,
      {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents:       [{ role: 'user', parts: [{ text: prompt }] }],
          tools:          [{ google_search: {} }],
          generationConfig: { temperature: 0.1, maxOutputTokens: 8192 }
        })
      }
    );

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error?.message || `HTTP ${res.status}`);
    }

    const data = await res.json();
    const text = data.candidates?.[0]?.content?.parts?.find(p => p.text)?.text || '';
    if (!text) throw new Error('Empty response from Gemini');

    const jsonStr = extractJSON(text);
    if (!jsonStr) throw new Error('Could not parse event list from response');

    const fetched = JSON.parse(jsonStr);
    if (!Array.isArray(fetched)) throw new Error('Response is not a JSON array');

    // Assign IDs and beat
    const newEvents = fetched.map(ev => ({
      id:          `ai_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title:       ev.title       || 'Untitled Event',
      date:        ev.date        || `${year}-${mm}-01`,
      beat:        beat === 'all' ? (ev.beat || 'other') : beat,
      location:    ev.location    || '',
      organizer:   ev.organizer   || '',
      description: ev.description || '',
      importance:  ['high','medium','low'].includes(ev.importance) ? ev.importance : 'medium',
      why_attend:  ev.why_attend  || '',
      source:      'ai',
      fetchedAt:   Date.now(),
    }));

    // Replace old AI events for this beat+month (avoid duplicates)
    const monthStr = `${year}-${mm}`;
    const kept = loadEvents().filter(e => {
      if (e.source !== 'ai')               return true;
      if (!e.date.startsWith(monthStr))    return true;
      if (beat !== 'all' && e.beat !== beat) return true;
      return false;
    });

    saveEvents([...kept, ...newEvents]);

    // Log the fetch time
    const log = loadFetchLog();
    log[`${beat}_${year}-${mm}`] = Date.now();
    saveFetchLog(log);

    renderCalendar();
    if (state.viewingMonth)     onMonthClick();
    else if (state.selectedDate) onDateClick(state.selectedDate);

    showToast(`✅ Found ${newEvents.length} events for ${beatLabel}`);

  } catch (err) {
    console.error('Gemini fetch error:', err);
    showToast(`❌ ${err.message}`);
  } finally {
    btn.disabled = false;
    btn.innerHTML = '🔄 Fetch Events';
  }
}

function extractJSON(text) {
  // Strip markdown fences
  const clean = text.replace(/```json\s*/gi, '').replace(/```/g, '');
  const start = clean.indexOf('[');
  const end   = clean.lastIndexOf(']');
  if (start === -1 || end <= start) return null;
  return clean.slice(start, end + 1);
}

// =============================================================
// SETTINGS
// =============================================================
function openSettings() {
  const s = loadSettings();
  document.getElementById('apiKeyInput').value = s.apiKey  || '';
  document.getElementById('modelInput').value  = s.model   || 'gemini-2.0-flash';
  document.getElementById('regionInput').value = s.region  || 'India';
  document.getElementById('settingsModal').classList.add('open');
}

function closeSettings() {
  document.getElementById('settingsModal').classList.remove('open');
}

function saveSettings() {
  saveSettingsData({
    apiKey: document.getElementById('apiKeyInput').value.trim(),
    model:  document.getElementById('modelInput').value,
    region: document.getElementById('regionInput').value,
  });
  closeSettings();
  showToast('✅ Settings saved');
}

// =============================================================
// ADD EVENT MANUALLY
// =============================================================
function openAddEvent() {
  if (state.selectedDate) document.getElementById('aDate').value = state.selectedDate;
  if (state.beat !== 'all') document.getElementById('aBeat').value = state.beat;
  document.getElementById('addModal').classList.add('open');
}

function closeAddEvent() {
  document.getElementById('addModal').classList.remove('open');
}

function saveManualEvent() {
  const title = document.getElementById('aTitle').value.trim();
  const date  = document.getElementById('aDate').value;
  if (!title || !date) { showToast('⚠️ Title and date are required'); return; }

  const ev = {
    id:          `manual_${Date.now()}`,
    title,
    date,
    beat:        document.getElementById('aBeat').value,
    location:    document.getElementById('aLoc').value.trim(),
    organizer:   document.getElementById('aOrg').value.trim(),
    description: document.getElementById('aDesc').value.trim(),
    importance:  document.getElementById('aImp').value,
    why_attend:  '',
    source:      'manual',
    fetchedAt:   Date.now(),
  };

  saveEvents([...loadEvents(), ev]);
  closeAddEvent();
  renderCalendar();
  onDateClick(date);
  showToast('✅ Event added');
  ['aTitle','aLoc','aOrg','aDesc'].forEach(id => { document.getElementById(id).value = ''; });
}

// =============================================================
// TOAST
// =============================================================
let toastTimer;
function showToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 3200);
}

// =============================================================
// UTILS
// =============================================================
function pad(n)    { return String(n).padStart(2, '0'); }
function esc(str)  {
  return String(str || '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// =============================================================
// EVENT LISTENERS
// =============================================================
// Month navigation
document.getElementById('prevBtn').addEventListener('click', () => {
  state.month--;
  if (state.month < 0) { state.month = 11; state.year--; }
  state.selectedDate = null; state.viewingMonth = false;
  renderCalendar(); clearPanel();
});

document.getElementById('nextBtn').addEventListener('click', () => {
  state.month++;
  if (state.month > 11) { state.month = 0; state.year++; }
  state.selectedDate = null; state.viewingMonth = false;
  renderCalendar(); clearPanel();
});

// Month title click → show all month events
document.getElementById('calHeading').addEventListener('click', onMonthClick);

// Beat select
document.getElementById('beatSelect').addEventListener('change', function () {
  state.beat = this.value;
  renderCalendar();
  if (state.viewingMonth)      onMonthClick();
  else if (state.selectedDate) onDateClick(state.selectedDate);
});

// Fetch button
document.getElementById('fetchBtn').addEventListener('click', fetchEventsAI);

// Settings
document.getElementById('settingsBtn').addEventListener('click', openSettings);
document.getElementById('saveSettingsBtn').addEventListener('click', saveSettings);
document.getElementById('cancelSettingsBtn').addEventListener('click', closeSettings);
document.getElementById('settingsModal').addEventListener('click', e => {
  if (e.target === document.getElementById('settingsModal')) closeSettings();
});

// Toggle API key visibility
document.getElementById('toggleKeyBtn').addEventListener('click', () => {
  const inp = document.getElementById('apiKeyInput');
  inp.type = inp.type === 'password' ? 'text' : 'password';
});

// Add event
document.getElementById('addEvtBtn').addEventListener('click', openAddEvent);
document.getElementById('saveEvtBtn').addEventListener('click', saveManualEvent);
document.getElementById('cancelAddBtn').addEventListener('click', closeAddEvent);
document.getElementById('addModal').addEventListener('click', e => {
  if (e.target === document.getElementById('addModal')) closeAddEvent();
});

function clearPanel() {
  document.getElementById('paneTitle').textContent    = '📍 Click a date or month';
  document.getElementById('paneSubtitle').textContent = 'Select any date to see events';
  document.getElementById('eventsList').innerHTML = `
    <div class="empty-state">
      <div class="empty-emoji">📅</div>
      <p>Click on a date to see events for that day.<br/>Click the month name to see all events this month.</p>
    </div>`;
}

// =============================================================
// INIT
// =============================================================
renderCalendar();
clearPanel();
