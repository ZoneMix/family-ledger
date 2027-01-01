// A category someone just chose, kept over what the server sends until the server
// has it too. PATCH answers before the figures are rebuilt, so the next reload still
// carries the old category and would put it back on screen.

const GIVE_UP_MS = 6 * 60 * 1000;   // the server rebuilds every 5 minutes, so by then it has spoken

const held = new Map();   // entry id -> { categoryId, category, updatedAt }

// updatedAt: data.updatedAt when the choice was saved.
export const holdCategory = (id, { categoryId, category }, updatedAt) => held.set(id, { categoryId, category, updatedAt });

const isSettled = (t, h, updatedAt) => (t.categoryId || null) === (h.categoryId || null)
  || Date.parse(updatedAt) - Date.parse(h.updatedAt) > GIVE_UP_MS;

// The entries with the choices still on their way laid over them.
export function withEdits(entries, updatedAt) {
  return entries.map((t) => {
    const h = held.get(t.id);
    if (!h) return t;
    if (isSettled(t, h, updatedAt)) {
      held.delete(t.id);
      return t;
    }
    return { ...t, categoryId: h.categoryId, category: h.category };
  });
}
