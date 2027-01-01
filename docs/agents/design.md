# Design Reference (Agent)

The Family Ledger is calm enough to open every day. A screen holds 1 figure and 1 short list, and everything else is 1 tap further. A laptop shows that next screen beside the list.

It leaves out serif type, spaced capitals, ornaments, textures, gradients, shadows, illustrations and emoji. There is no red against green, no footnote, no card inside a card, and never more than 1 large figure on a phone screen.

## A screen

1. **The lead** names the figure, shows it, and has 1 line under it. A screen without a main figure has a title instead.
2. **Panels** hold what belongs together, under a short name. Space parts 2 panels and a hairline parts 2 rows.
3. **Rows** have an icon in the color of their group, a name, 1 line under it and a figure. A thin bar shows how much is used. The whole row is the button.

On a phone a row opens its own screen with Back over it. From 1000 px wide it opens beside the list and stays lit there. Drawings are for the laptop only, since a phone has no room for one.

## What Home asks for

`public/screens/home/decisions.js` decides, in the order of what waiting costs.

| Order | To do | Put off for |
|---|---|---|
| 1 | More budgeted than there is | until it changes |
| 2 | Banks not updating | the day |
| 3 | A charge that may be paid twice | until it changes |
| 4 | Entries without a category | the day |
| 5 | A category below 0 | until it changes |

A new problem of the same kind comes back at once, whatever was put off. A category that spent more than this month's budget, but was covered by money from earlier months, is "Covered" and nothing to do.

## Words

- Labels are 2 to 4 plain words in sentence case, with 1 name for a thing.
- Lists show whole units of the currency. Entries, and what a row opens, show the cents.
- An empty list says what it means. A failed save says so where it was tapped, keeps the choice and can be tried again.

## Color

Color says what the money is. A name or an icon always stands beside it, and it is the same on every screen. All colors are tokens in `public/css/tokens.css`.

| Token | Use |
|---|---|
| `--g-*` | 1 for each budget group |
| `--blue`, `--blue-mid` | what can be tapped and focus, a filled area |
| `--lit` | the row that is open beside the list |
| `--orange` | over, not updating or not saved, always with a word or a sign |
| `--ink`, `--ink-2`, `--ink-3` | figures and names, supporting text, the line under a name |
| `--line`, `--rule` | between 2 rows, the base line of a drawing |
| `--page`, `--surface`, `--sunken` | behind everything, a panel, a control on it |

Text meets WCAG AA in both themes. `test/contrast.test.js` checks that, and that colors which touch stay apart for color-blind eyes, so a new color goes into that test.

## Groups

No group name is built in. `public/js/groups.js` looks for a common English word in the name, such as "Groceries" or "Car", and takes the color and icon that go with it. Every other group gets a color that is still free, in Actual's order, and an envelope as its icon. A group therefore keeps its look as long as the groups before it stay. To teach it a word, add the word to `WORDS`.

## Motion

- On a phone a row's screen slides in from the right and Back slides it out. On a laptop only what stands beside the list moves.
- The figure at the top changes in place. Each digit that differs rolls over to the new one (`public/js/roll.js`).
- Bars fill once, when their screen arrives. All of it animates only `transform` and `opacity`, and none of it runs when the system asks for less motion.

## Code

- `public/js/parts.js` builds every lead, panel, row, bar and button. A screen hands it words and figures and never writes HTML of its own.
- A place never imports another place. What 2 of them need goes to `public/js/`.
- Only `public/js/format.js` writes money. It takes the currency and the locale from the server, so no other file may assume a sign or a side for it.
- Everything a person could read over a shoulder goes through `mask()` or `maskName()`.
- `scripts/dev/source-rules.js` holds the rules a machine can check, and `npm test` runs them.
