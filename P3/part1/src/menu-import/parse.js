// Turns a Dine On Campus menu response into a flat list of dishes:
//   { station, name, tags: [...], nutrition: [{ name, value, unit }] or null }
//
// Same rule spike S-01 used on real data: a dish is any object with a "name"
// inside an "items" list. The object that holds that "items" list is the
// station (Dine On Campus calls it a category), and its "name" is the station name.

// FR-04 and CON-02: tags are copied exactly as Dine On Campus sends them.
// A dish with no filters gets an empty list, never undefined.
function tagsOf(item) {
  if (!Array.isArray(item.filters)) return [];
  return item.filters
    .filter((f) => f && typeof f.name === 'string' && f.name.trim() !== '')
    .map((f) => f.name.trim());
}

// FR-12: nutrition facts from Dine On Campus's "nutrients" list.
// Returns null when there are none, so the page can show the "not available" notice.
function nutritionOf(item) {
  if (!Array.isArray(item.nutrients)) return null;
  const facts = item.nutrients
    .filter((n) => n && typeof n.name === 'string' && n.name.trim() !== '' && n.value != null && String(n.value).trim() !== '')
    .map((n) => ({ name: n.name.trim(), value: String(n.value).trim(), unit: typeof n.uom === 'string' ? n.uom.trim() : '' }));
  return facts.length ? facts : null;
}

function parseMenu(data) {
  const dishes = [];
  const seen = new Set();

  function walk(node) {
    if (Array.isArray(node)) {
      node.forEach(walk);
      return;
    }
    if (!node || typeof node !== 'object') return;

    if (Array.isArray(node.items)) {
      const station = typeof node.name === 'string' && node.name.trim() ? node.name.trim() : 'Other';
      for (const item of node.items) {
        if (!item || typeof item.name !== 'string' || !item.name.trim()) continue;
        const name = item.name.trim();
        const key = `${station}|${name}`;
        if (!seen.has(key)) {
          seen.add(key);
          dishes.push({ station, name, tags: tagsOf(item), nutrition: nutritionOf(item) });
        }
      }
    }
    for (const [key, value] of Object.entries(node)) {
      if (key !== 'items') walk(value);
    }
  }

  walk(data);
  return dishes;
}

module.exports = { parseMenu };
