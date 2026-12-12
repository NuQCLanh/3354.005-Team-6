const USE_MOCK = false; // Set to true to use mock data instead of fetching from the API

const MOCK_HALLS = [
  { id: 1, name: 'Dining Hall West' },
  { id: 2, name: 'Dining Hall North' },
];

const MOCK_MENU = {
  hall: 1,
  date: '2026-12-11',
  meal: 'lunch',
  lastImported: '2026-12-11T10:00:00-06:00',
  stations: [
    {
      name: 'Global',
      dishes: [
        { id: 3, name: 'Chicken Tikka', tags: [], avgStars: 4.8, ratingCount: 5 },
      ],
    },
    {
      name: 'Grill',
      dishes: [
        { id: 1, name: 'Cheeseburger', tags: [], avgStars: 4.5, ratingCount: 2 },
        { id: 2, name: 'Veggie Burger', tags: ['Vegan'], avgStars: null, ratingCount: 0 },
      ],
    },
  ],
};

const hallSelect = document.getElementById('hall-select');
const dateInput = document.getElementById('date-input');
const mealSelect = document.getElementById('meal-select');
const searchInput = document.getElementById('search-input');
const tagSelect = document.getElementById('tag-select');
const lastUpdatedEl = document.getElementById('last-updated');
const menuContentEl = document.getElementById('menu-content');

let searchTimer = null;

function todayLocalISO() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Chicago',
  }).format(new Date());
}

function formatTimestamp(isoString) {
  if (!isoString) return 'Unknown';
  const dt = new Date(isoString);
  if (Number.isNaN(dt.getTime())) return isoString;
  return dt.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function showMessage(text) {
  menuContentEl.replaceChildren();
  const box = document.createElement('p');
  box.className = 'message-box';
  box.textContent = text;
  menuContentEl.appendChild(box);
}

function buildDishCard(dish) {
  const link = document.createElement('a');
  link.className = 'dish-card';
  link.href = `dish.html?id=${encodeURIComponent(dish.id)}`;

  const top = document.createElement('div');
  const title = document.createElement('h3');
  title.className = 'dish-title';
  title.textContent = dish.name;
  top.appendChild(title);

  if (Array.isArray(dish.tags) && dish.tags.length > 0) {
    const tagWrap = document.createElement('div');
    tagWrap.className = 'tag-list';
    tagWrap.style.marginTop = '0.4rem';
    for (const tag of dish.tags) {
      const pill = document.createElement('span');
      pill.className = 'tag-pill';
      pill.textContent = tag;
      tagWrap.appendChild(pill);
    }
    top.appendChild(tagWrap);
  }

  const meta = document.createElement('div');
  meta.className = 'dish-meta';
  if (dish.avgStars !== null && dish.avgStars !== undefined && dish.ratingCount > 0) {
    const star = document.createElement('span');
    star.className = 'star-icon';
    star.setAttribute('aria-hidden', 'true');
    star.textContent = '★';
    meta.appendChild(star);

    const ratingText = document.createElement('span');
    ratingText.textContent = `${dish.avgStars} (${dish.ratingCount} ${dish.ratingCount === 1 ? 'rating' : 'ratings'})`;
    meta.appendChild(ratingText);
  } else if (dish.station && dish.ratingCount === undefined) {
    meta.textContent = `Station: ${dish.station}`;
  } else {
    meta.textContent = 'No ratings yet';
  }

  link.appendChild(top);
  link.appendChild(meta);
  return link;
}

function renderStations(stations) {
  menuContentEl.replaceChildren();
  if (!stations || stations.length === 0) {
    showMessage('No dishes match your selection.');
    return;
  }

  for (const station of stations) {
    const section = document.createElement('section');
    section.className = 'station-section';

    const h2 = document.createElement('h2');
    h2.className = 'station-heading';
    h2.textContent = station.name;
    section.appendChild(h2);

    const grid = document.createElement('div');
    grid.className = 'dish-grid';
    for (const dish of station.dishes) {
      grid.appendChild(buildDishCard(dish));
    }

    section.appendChild(grid);
    menuContentEl.appendChild(section);
  }
}

function updateTagOptions(stations, selectedTag) {
  const tags = new Set();
  for (const station of stations || []) {
    for (const dish of station.dishes || []) {
      for (const t of dish.tags || []) tags.add(t);
    }
  }
  if (selectedTag) tags.add(selectedTag);

  tagSelect.replaceChildren();
  const allOpt = document.createElement('option');
  allOpt.value = '';
  allOpt.textContent = 'All';
  tagSelect.appendChild(allOpt);

  for (const tag of Array.from(tags).sort()) {
    const opt = document.createElement('option');
    opt.value = tag;
    opt.textContent = tag;
    if (tag === selectedTag) opt.selected = true;
    tagSelect.appendChild(opt);
  }
}

async function loadHalls() {
  const halls = USE_MOCK
    ? MOCK_HALLS
    : await (async () => {
        const res = await fetch('/api/halls');
        if (!res.ok) throw new Error('Failed to load halls');
        return res.json();
      })();

  hallSelect.replaceChildren();
  for (const h of halls) {
    const opt = document.createElement('option');
    opt.value = h.id;
    opt.textContent = h.name;
    hallSelect.appendChild(opt);
  }
}

async function loadPeriods() {
  const hall = hallSelect.value;
  const date = dateInput.value;
  if (!hall || !date) return;

  const periods = USE_MOCK
    ? ['breakfast', 'lunch', 'dinner']
    : await (async () => {
        const res = await fetch(`/api/menu/periods?hall=${encodeURIComponent(hall)}&date=${encodeURIComponent(date)}`);
        return res.ok ? res.json() : [];
      })();

  const previous = mealSelect.value;
  mealSelect.replaceChildren();

  const list = periods.length > 0 ? periods : ['breakfast', 'lunch', 'dinner'];
  for (const p of list) {
    const opt = document.createElement('option');
    opt.value = p;
    opt.textContent = p.charAt(0).toUpperCase() + p.slice(1);
    if (p === previous || (!previous && p === 'lunch')) opt.selected = true;
    mealSelect.appendChild(opt);
  }
}

async function loadMenu() {
  const hall = hallSelect.value;
  const date = dateInput.value;
  const meal = mealSelect.value;
  const tag = tagSelect.value;

  if (!hall || !date || !meal) return;

  if (USE_MOCK) {
    if (Number(hall) !== 1 || date !== '2026-12-11' || meal !== 'lunch') {
      lastUpdatedEl.textContent = 'Last updated: —';
      updateTagOptions([], '');
      showMessage('No menu has been imported for this date and meal.');
      return;
    }

    const filteredStations = MOCK_MENU.stations
      .map((s) => ({
        name: s.name,
        dishes: tag ? s.dishes.filter((d) => d.tags.includes(tag)) : s.dishes,
      }))
      .filter((s) => s.dishes.length > 0);

    lastUpdatedEl.textContent = `Last updated: ${formatTimestamp(MOCK_MENU.lastImported)}`;
    if (!tag) updateTagOptions(MOCK_MENU.stations, '');
    renderStations(filteredStations);
    return;
  }

  const params = new URLSearchParams({ hall, date, meal });
  if (tag) params.set('tag', tag);

  try {
    const res = await fetch(`/api/menu?${params.toString()}`);
    if (res.status === 404) {
      lastUpdatedEl.textContent = 'Last updated: —';
      updateTagOptions([], '');
      showMessage('No menu has been imported for this date and meal.');
      return;
    }
    if (!res.ok) throw new Error('Menu error');

    const menu = await res.json();
    lastUpdatedEl.textContent = `Last updated: ${formatTimestamp(menu.lastImported)}`;
    if (!tag) updateTagOptions(menu.stations, '');
    renderStations(menu.stations);
  } catch {
    lastUpdatedEl.textContent = 'Status: Offline';
    showMessage("Can't reach CometEats right now. Try again.");
  }
}

async function runSearch(query) {
  const q = query.trim();
  if (!q) {
    await loadMenu();
    return;
  }

  if (USE_MOCK) {
    const results = MOCK_MENU.stations.flatMap((s) =>
      s.dishes
        .filter((d) => d.name.toLowerCase().includes(q.toLowerCase()))
        .map((d) => ({ id: d.id, name: d.name, station: s.name, tags: d.tags }))
    );

    lastUpdatedEl.textContent = `Search results for "${q}" (${results.length})`;
    if (results.length === 0) {
      showMessage(`No dishes found matching "${q}".`);
      return;
    }

    menuContentEl.replaceChildren();
    const section = document.createElement('section');
    section.className = 'station-section';
    const grid = document.createElement('div');
    grid.className = 'dish-grid';
    for (const dish of results) {
      grid.appendChild(buildDishCard(dish));
    }
    section.appendChild(grid);
    menuContentEl.appendChild(section);
    return;
  }

  try {
    const res = await fetch(`/api/dishes/search?q=${encodeURIComponent(q)}`);
    if (!res.ok) {
      showMessage('Please enter a valid search term.');
      return;
    }
    const results = await res.json();
    lastUpdatedEl.textContent = `Search results for "${q}" (${results.length})`;

    menuContentEl.replaceChildren();
    if (results.length === 0) {
      showMessage(`No dishes found matching "${q}".`);
      return;
    }

    const section = document.createElement('section');
    section.className = 'station-section';
    const grid = document.createElement('div');
    grid.className = 'dish-grid';
    for (const dish of results) {
      grid.appendChild(buildDishCard(dish));
    }
    section.appendChild(grid);
    menuContentEl.appendChild(section);
  } catch {
    showMessage("Can't reach CometEats right now. Try again.");
  }
}

async function init() {
  dateInput.value = USE_MOCK ? '2026-12-11' : todayLocalISO();

  try {
    await loadHalls();
    await loadPeriods();
    await loadMenu();
  } catch {
    lastUpdatedEl.textContent = 'Status: Offline';
    showMessage("Can't reach CometEats right now. Try again.");
  }

  hallSelect.addEventListener('change', async () => {
    searchInput.value = '';
    tagSelect.value = '';
    await loadPeriods();
    await loadMenu();
  });

  dateInput.addEventListener('change', async () => {
    searchInput.value = '';
    tagSelect.value = '';
    await loadPeriods();
    await loadMenu();
  });

  mealSelect.addEventListener('change', async () => {
    searchInput.value = '';
    tagSelect.value = '';
    await loadMenu();
  });

  tagSelect.addEventListener('change', async () => {
    searchInput.value = '';
    await loadMenu();
  });

  searchInput.addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => runSearch(searchInput.value), 250);
  });
}

init();