/**
 * Product search, filters and sort order, shared by the products page and the
 * Excel export so the file always matches the table it was exported from.
 */

export const SORT_OPTIONS = [
  { value: 'newest', label: 'Avval yangilari' },
  { value: 'oldest', label: 'Avval eskilari' },
  { value: 'price-low', label: 'Avval arzonlari' },
  { value: 'price-high', label: 'Avval qimmatlari' },
  { value: 'name-az', label: 'Nomi: A–Z' },
  { value: 'name-za', label: 'Nomi: Z–A' },
];

// `_id` breaks ties, otherwise rows with equal values can repeat across pages.
const SORTS = {
  newest: { createdAt: -1, _id: -1 },
  oldest: { createdAt: 1, _id: 1 },
  'price-low': { price: 1, _id: 1 },
  'price-high': { price: -1, _id: 1 },
  'name-az': { title: 1, _id: 1 },
  'name-za': { title: -1, _id: 1 },
};

// Case-insensitive ordering for names.
const NAME_COLLATION = { locale: 'en', strength: 2 };

export function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Applies a sort order to a Mongoose query. */
export function sortProducts(query, sortBy) {
  query.sort(Object.hasOwn(SORTS, sortBy) ? SORTS[sortBy] : SORTS.newest);
  // Only for names: a collation stops MongoDB using the category index.
  return sortBy.startsWith('name-') ? query.collation(NAME_COLLATION) : query;
}

export function productFilter({ search = '', category = '', stock = '', lowStockThreshold = 10 } = {}) {
  const filter = {};
  const text = search.trim().slice(0, 100);
  if (text) {
    // Escaped: typed text is matched literally, never run as a pattern.
    const pattern = { $regex: escapeRegex(text), $options: 'i' };
    filter.$or = [{ title: pattern }, { sku: pattern }];
  }
  if (category) filter.category = category;
  if (stock === 'out') filter.stock = { $lte: 0 };
  if (stock === 'low') filter.stock = { $lt: lowStockThreshold };
  return filter;
}
