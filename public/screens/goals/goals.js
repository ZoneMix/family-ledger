// Goals: how much of each is saved. They come from goals.json, in whole currency units.
import { percent, wholeUnits, ymShort } from '../../js/format.js';
import { lead, meter, note, panel, row } from '../../js/parts.js';
import { mask } from '../../js/privacy.js';
import { address } from '../../js/router.js';
import { known, shareOf, summary } from './goals-model.js';

const ofTarget = (g) => `${wholeUnits(g.funded)} of ${wholeUnits(g.target)}`;
const useOf = (g) => ({ share: shareOf(g) });
// Rounded down, so nothing says 100% before it is met.
const doneOf = (g) => (shareOf(g) >= 1 ? 'Met' : percent(Math.floor(100 * shareOf(g)) / 100));

export function list(data) {
  const goals = known(data.goals);
  if (!goals.length) return [lead({ title: 'No goals yet' })];
  const { met, toGo } = summary(goals);
  return [
    lead({ name: 'Left to save', figure: wholeUnits(toGo), under: mask(`${met} of ${goals.length} met`) }),
    panel('', goals.map(g => row({ name: mask(g.name), sub: ofTarget(g), end: doneOf(g), use: useOf(g), to: address('goals', 'goal', g.id) }))),
  ];
}

function goal(data, id) {
  const g = known(data.goals).find(x => x.id === id);
  if (!g) return [lead({ title: 'Goal not found' })];
  const toGo = Math.max(0, g.target - g.funded);
  return [
    lead({ name: mask(g.name), figure: wholeUnits(g.funded), under: `of ${wholeUnits(g.target)}`, children: meter(useOf(g)) }),
    panel('', row({ name: toGo ? 'Left to save' : 'Goal met', end: toGo ? wholeUnits(toGo) : percent(1) }), g.targetDate && row({ name: 'Wanted by', end: ymShort(g.targetDate) })),
    g.note && note(mask(g.note)),
  ];
}

export const rows = { goal };
export function first(data) {
  const [top] = known(data.goals);
  return top ? ['goal', top.id] : null;
}
