/**
 * The class names the screens and the sidebar share (DR6-67), declared once so that a card, a boxed
 * line or a link looks the same wherever it is. Only `packages/ui` tokens, as everywhere
 * (`pnpm lint:tokens`).
 */

/** The focus ring of what is not a `Button`: a link, a chip, a day of the calendar. */
export const FOCUS = 'focus-visible:outline-2 focus-visible:outline-accent';

/**
 * The skin of every card (mockup components.html 04; `card` of theme.css): no border, the material
 * of a card with its lit top edge and its shadow, the corner of a card. What uses it adds its room.
 */
export const CARD_SKIN = 'card rounded-card';

/** The room inside a card: 18 px above and below, 20 px at the sides (components.html 04). */
export const ROOMY = 'px-5 py-4.5';

/**
 * A dense card of a screen, 16 px of room: the calendar, the list of the day, a block of the
 * customer profile.
 */
export const CARD = `${CARD_SKIN} p-4`;

/** A section of Cài đặt. */
export const SETTINGS_SECTION = `${CARD_SKIN} ${ROOMY}`;

/** A block of Tổng quan and Báo cáo: its heading over its figures, chart or table. */
export const PANEL = `${CARD_SKIN} flex flex-col gap-3 ${ROOMY}`;

/** What `lightCard` reads of a pointer event: where the pointer is, and what it is over. */
interface PointerOver {
  readonly clientX: number;
  readonly clientY: number;
  readonly target: unknown;
}

/**
 * The light of a card follows the pointer (ui2.css `.card::after`): tells the card under the
 * pointer where the pointer is over it, as shares of its box (`--mx`, `--my` of theme.css). The
 * `onPointerMove` of what holds the cards.
 */
export function lightCard({ clientX, clientY, target }: PointerOver) {
  const card = (target as Partial<Element>).closest?.<HTMLElement>('.card');
  if (!card) return;
  const box = card.getBoundingClientRect();
  card.style.setProperty('--mx', `${((clientX - box.left) / box.width) * 100}%`);
  card.style.setProperty('--my', `${((clientY - box.top) / box.height) * 100}%`);
}

/** The heading of a card or a section: "Dữ kiện KYC", "Thùng rác"; on Tổng quan, `BLOCK_TITLE`. */
export const HEADING = 'm-0 text-sm font-medium text-heading';

/**
 * The head of a block of Tổng quan as the mockup draws a card's (tong-quan.html, ui2.css
 * `.card-head`): its title in the colour of text, bold, then what it is of, small and grey.
 */
export const BLOCK_HEAD = 'flex flex-wrap items-baseline gap-x-2.5';
export const BLOCK_TITLE = 'm-0 text-md font-semibold text-fg';
export const BLOCK_NOTE = 'text-sm text-fg-3 tabular-nums';

/**
 * The number a block of Tổng quan leads with, and the words under it that say what it counts: the
 * same on Lịch hẹn and Khách hàng theo nhóm, so that their bars stand in line (T-699).
 */
export const BLOCK_VALUE = 'm-0 text-2xl leading-tight font-semibold tabular-nums';
export const BLOCK_FOOT = 'm-0 -mt-2.5 text-sm text-fg-3';

/**
 * What every pill of the app is: its words on one line, on a fill of their own colour mixed into
 * --bg-0 (`label-fill` of theme.css), which reads 4.5:1 on a card, a chosen row and the brightest
 * glass of macOS where a tint let through, or the colour bare, does not: the small red figures and
 * changes of Tổng quan, Forecast and Sổ số stand in one (DS-4). Where a pill is used adds its
 * colour.
 */
const FILL = 'label-fill';
const PILL = `${FILL} whitespace-nowrap`;

/**
 * A label of words (mockup components.html 07 `.st`): a gate state, "Đã có key", "Chưa ghi kết
 * quả", "n HĐ". `StageBadge` and `PolicyBadge` of `packages/ui`, which cannot import the app,
 * write their own.
 */
export const BADGE = `${PILL} inline-flex h-5 items-center rounded-chip px-2 text-xs font-bold`;

/** Where a period stands, beside the heading of a lead number: MTD, kỳ đã qua (mockup `.chip`). */
export const FLAG = `${PILL} rounded-chip px-2 text-xs font-normal`;

/**
 * A change against the period before (mockup `.delta`): of the lead number, the six tiles of Tổng
 * quan and the four numbers of Bản tin.
 */
export const CHANGE_PILL = `${PILL} inline-flex h-5.5 items-center rounded-full px-2 text-xs font-semibold win:rounded-chip`;

/**
 * A figure below 0 in a cell of a table, red (Owner 04/12/2026, "A: viên nền đặc"; the mockups
 * write it bare): the pill reaches into the room of the cell, so its digits stay in line with
 * those of the other rows.
 */
export const BELOW_ZERO = `${PILL} -mr-1.5 rounded-chip px-1.5 py-0.5`;

/*
 * Small red words (--danger) on a card or on the glass of the sidebar stand in a fill of their own
 * colour, as the figures of DS-4 do: bare, they read 4.44:1 on a card and 4.01 on the sidebar over
 * the brightest glass of macOS, in the fill 5.77 (Owner 19/12/2026, G3 of T-626). Where they are
 * used adds --danger.
 */

/** A short one, a state or a failure in a few words: a pill. */
export const RED_PILL = `${PILL} w-fit rounded-chip px-1.5 py-0.5`;

/** A sentence that may wrap: a block of the fill as wide as its words. */
export const RED_BLOCK = `${FILL} w-fit rounded-field px-2 py-1`;

/** A mark in a box of its own width (the "!" of a KYC conflict): the box filled. */
export const RED_MARK = `${FILL} self-start rounded-chip`;

/**
 * Under the pointer, a button of words in a row of a card (the KPI of a team in Forecast): the
 * fill of its words' colour, not the mockup's --fill-2, under which they read 4.25:1 and "Đặt KPI"
 * 3.96 over the brightest glass of macOS (Owner 19/12/2026, G3 of T-626).
 */
export const LIT_FILL = 'hover:label-fill'; // whole: Tailwind finds a class only as it is written

/**
 * A boxed line (mockup `.alert`); where it is used adds its border colour and anything else. A
 * word longer than its line, a name with no space, breaks inside it (DR6-183).
 */
export const ALERT = 'm-0 rounded-field border px-3 py-2 wrap-anywhere';

/**
 * A name in a cell of a table (Khách hàng, Lịch hẹn, the history of AI analyses): under a cap it
 * keeps its line and its column its width; a longer one breaks at the cap, even with no space, so
 * the table stays in the window (DR6-170). Sổ số of Báo cáo has its own (`LedgerView.tsx`).
 */
export const CELL_NAME = 'block max-w-60 wrap-anywhere';

/** An action written as a link in running text or a table ("Hẹn tiếp", "Xem tất cả"). */
export const LINK = `cursor-pointer rounded-control-sm text-accent hover:underline ${FOCUS}`;
