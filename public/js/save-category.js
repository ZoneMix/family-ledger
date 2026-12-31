// Gives an entry a category: PATCH api/transactions/:id, then new figures. The choice
// is held (js/edits.js) until the server's own figures carry it. Throws when refused.
import { send } from './api.js';
import { forgetActivity } from './category-activity.js';
import { holdCategory } from './edits.js';
import { getData, load } from './live.js';
import { forgetMonths } from './month-picker.js';

// option: { id, name }, or null for no category.
export async function saveCategory(id, option) {
  const chosen = { categoryId: option?.id || null, category: option?.name || null };
  await send('PATCH', `api/transactions/${id}`, { category: chosen.categoryId });
  forgetActivity();
  forgetMonths();
  holdCategory(id, chosen, getData().updatedAt);
  load();
}
