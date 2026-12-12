const USE_MOCK = true; // Set to false once Part 2's backend routes are live

const MOCK_DISHES = {
  1: {
    id: 1,
    name: 'Cheeseburger',
    station: 'Grill',
    hall: 'Dining Hall West',
    tags: [],
    nutrition: [
      { name: 'Calories', value: '550', unit: 'kcal' },
      { name: 'Protein', value: '30', unit: 'g' },
    ],
    avgStars: 4.5,
    ratingCount: 2,
  },
  2: {
    id: 2,
    name: 'Veggie Burger',
    station: 'Grill',
    hall: 'Dining Hall West',
    tags: ['Vegan'],
    nutrition: null,
    avgStars: null,
    ratingCount: 0,
  },
  3: {
    id: 3,
    name: 'Chicken Tikka',
    station: 'Global',
    hall: 'Dining Hall West',
    tags: [],
    nutrition: [
      { name: 'Calories', value: '480', unit: 'kcal' },
      { name: 'Protein', value: '34', unit: 'g' },
    ],
    avgStars: 4.8,
    ratingCount: 5,
  },
};

const dishInfoEl = document.getElementById('dish-info');

function showError(message) {
  dishInfoEl.replaceChildren();
  const p = document.createElement('p');
  p.className = 'message-box';
  p.textContent = message;
  dishInfoEl.appendChild(p);
}

function renderDish(dish) {
  dishInfoEl.replaceChildren();
  document.title = `${dish.name} — CometEats`;

  const header = document.createElement('div');
  header.className = 'dish-header';

  const h1 = document.createElement('h1');
  h1.textContent = dish.name;
  header.appendChild(h1);

  const sub = document.createElement('p');
  sub.className = 'dish-subtitle';
  sub.textContent = `${dish.station} · ${dish.hall}`;
  header.appendChild(sub);

  if (Array.isArray(dish.tags) && dish.tags.length > 0) {
    const tagList = document.createElement('div');
    tagList.className = 'tag-list';
    tagList.style.marginBottom = '0.5rem';
    for (const tag of dish.tags) {
      const pill = document.createElement('span');
      pill.className = 'tag-pill';
      pill.textContent = tag;
      tagList.appendChild(pill);
    }
    header.appendChild(tagList);
  }

  const rating = document.createElement('div');
  rating.className = 'dish-meta';
  rating.id = 'dish-rating-summary';
  if (dish.avgStars !== null && dish.avgStars !== undefined && dish.ratingCount > 0) {
    const star = document.createElement('span');
    star.className = 'star-icon';
    star.setAttribute('aria-hidden', 'true');
    star.textContent = '★';
    rating.appendChild(star);

    const text = document.createElement('span');
    text.textContent = `${dish.avgStars} (${dish.ratingCount} ${dish.ratingCount === 1 ? 'rating' : 'ratings'})`;
    rating.appendChild(text);
  } else {
    rating.textContent = 'No ratings yet';
  }
  header.appendChild(rating);
  dishInfoEl.appendChild(header);

  const card = document.createElement('div');
  card.className = 'nutrition-card';

  const h2 = document.createElement('h2');
  h2.textContent = 'Nutrition Facts';
  card.appendChild(h2);

  if (!Array.isArray(dish.nutrition) || dish.nutrition.length === 0) {
    const empty = document.createElement('p');
    empty.textContent = 'Nutrition facts are not available for this dish.';
    card.appendChild(empty);
  } else {
    const table = document.createElement('table');
    table.className = 'nutrition-table';

    const tbody = document.createElement('tbody');
    for (const item of dish.nutrition) {
      const tr = document.createElement('tr');

      const th = document.createElement('th');
      th.scope = 'row';
      th.textContent = item.name;

      const td = document.createElement('td');
      td.textContent = `${item.value} ${item.unit || ''}`.trim();

      tr.appendChild(th);
      tr.appendChild(td);
      tbody.appendChild(tr);
    }
    table.appendChild(tbody);
    card.appendChild(table);
  }

  dishInfoEl.appendChild(card);
}

async function init() {
  const id = new URLSearchParams(window.location.search).get('id');
  if (!id || !/^\d+$/.test(id)) {
    showError('Dish not found.');
    return;
  }

  if (USE_MOCK) {
    const dish = MOCK_DISHES[Number(id)];
    if (!dish) {
      showError('Dish not found.');
      return;
    }
    renderDish(dish);
    return;
  }

  try {
    const res = await fetch(`/api/dishes/${encodeURIComponent(id)}`);
    if (res.status === 404) {
      showError('Dish not found.');
      return;
    }
    if (!res.ok) throw new Error('Dish fetch failed');

    const dish = await res.json();
    renderDish(dish);
  } catch {
    showError("Can't reach CometEats right now. Try again.");
  }
}

init();