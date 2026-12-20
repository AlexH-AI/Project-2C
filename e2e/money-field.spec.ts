import { expect, test, type Locator } from './fixtures';
import { gotoDemo, openProfile } from './support';

// Mockup ngon-ngu-tien-te.html #money, #eur (ADR-0018 §5 and its appendix of 13/12/2026): a money
// field ends with the currency, offers the ways of writing right under the sentence of a refusal,
// and in EUR says how the app reads the two marks under every money field.

/** The words at the end of `field`, inside its box: the currency, no part of what is typed. */
async function expectEndsWith(field: Locator, unit: Locator) {
  await expect(field).toHaveAccessibleDescription(new RegExp(`^${await unit.textContent()}( |$)`));
  const box = (await field.boundingBox())!;
  const end = (await unit.boundingBox())!;
  expect(end.x).toBeGreaterThan(box.x + box.width / 2);
  expect(end.x + end.width).toBeLessThan(box.x + box.width);
  expect(end.y).toBeGreaterThanOrEqual(box.y);
  expect(end.y + end.height).toBeLessThanOrEqual(box.y + box.height);
}

// Owner 13/12/2026 ("Gợi ý bỏ .00 (khuyên)", "Nhận thêm "dong" (khuyên)"), golden X36, I42.
test('an FYP in VND ends with VNĐ, offers 1,500,000 for 1,500,000.00 and reads "dong"', async ({
  page,
}) => {
  await openProfile(page);
  const card = page.getByRole('region', { name: 'Hợp đồng', exact: true });
  await card.getByRole('button', { name: '+ Hợp đồng' }).first().click();
  const dialog = page.getByRole('dialog', { name: 'Hợp đồng mới · đã nộp' });
  const fyp = dialog.getByRole('textbox', { name: /^FYP nộp/ });
  await expectEndsWith(fyp, dialog.getByText('VNĐ', { exact: true }));
  await expect(fyp).not.toHaveValue(/VNĐ/);

  await fyp.fill('1,500,000.00');
  await expect(fyp).toHaveAccessibleDescription('VNĐ Số tiền VNĐ không có số lẻ.');
  const offered = dialog.getByRole('group', { name: 'Có phải là:' });
  await expect(offered.getByRole('button')).toHaveText(['1,500,000 = 1,500,000 VNĐ']);
  await expect(fyp).toHaveValue('1,500,000.00');
  await dialog.getByRole('button', { name: 'Điền 1,500,000 = 1,500,000 VNĐ' }).click();
  await expect(fyp).toHaveValue('1,500,000');
  await expect(fyp).toHaveAccessibleDescription('VNĐ 1,500,000 VNĐ (1.5 tr)');
  await expect(offered).toHaveCount(0);

  await fyp.fill('500 trieu dong');
  await expect(fyp).toHaveAccessibleDescription('VNĐ 500,000,000 VNĐ (500 tr)');
  await expect(dialog).not.toContainText('separates thousands');
});

/** The example in an empty money field of money with cents (mockup #money). */
const CENTS_EXAMPLE = 'e.g. 1,250.50 · 250K';

/** What a money field in EUR says first: its currency, then how the app reads the two marks. */
const EUR_GUIDE = /^EUR "," separates thousands, "\." is the decimal point: 1,500\.00/;

/** What stands before the thousands offered beside 1.500 read as €1.50. */
const MEANT = 'If you meant €1,500.00:';

/** A money field in EUR emptied: the line of the marks stands first still, and no amount is read. */
async function expectEmptyGuided(field: Locator) {
  await field.fill('');
  await expect(field).toHaveValue('');
  await expect(field).toHaveAccessibleDescription(EUR_GUIDE);
  await expect(field).not.toHaveAccessibleDescription(/€/);
}

/** `1.500` typed in a money field in EUR: the line still, €1.50 read, the thousands offered. */
async function expectThousandsOffered(dialog: Locator, field: Locator) {
  await field.fill('1.500');
  await expect(field).toHaveAccessibleDescription(new RegExp(`${EUR_GUIDE.source} €1\\.50( |$)`));
  const meant = dialog.getByRole('group', { name: MEANT });
  await expect(meant.getByRole('button')).toHaveText(['1,500 = €1,500.00']);
  await expect(field).toHaveValue('1.500');
}

// Mockup #eur, Owner 12/11 ("A · Luôn hiện dưới ô"): typed in or not, and €1.50 for 1.500 (I40)
// with the thousands offered beside it, as a button like every way of writing.
test('every money field in EUR says how the app reads the marks, and offers 1,500 for 1.500', async ({
  page,
}) => {
  await gotoDemo(page, 'EUR', '#/customers');
  await page.getByRole('main').getByRole('link').first().click();
  const main = page.getByRole('main');

  // The case size of a new appointment.
  await main.getByRole('button', { name: '+ Appointment' }).click();
  let dialog = page.getByRole('dialog');
  const size = dialog.getByPlaceholder(CENTS_EXAMPLE);
  // It opens with the customer's last number: emptied first, then typed in.
  await expect(size).toHaveAccessibleDescription(EUR_GUIDE);
  await expectEmptyGuided(size);
  await expectEndsWith(size, dialog.getByText('EUR', { exact: true }));
  await expectThousandsOffered(dialog, size);
  const meant = dialog.getByRole('group', { name: MEANT });
  await dialog.getByRole('button', { name: 'Fill in 1,500 = €1,500.00' }).click();
  await expect(size).toHaveValue('1,500');
  await expect(size).toHaveAccessibleDescription(
    new RegExp(`${EUR_GUIDE.source} €1,500\\.00 \\(€1\\.5K\\)`),
  );
  await expect(meant).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);

  // The FYP of a policy submitted, then issued.
  await main.getByRole('button', { name: '+ Policy' }).click();
  dialog = page.getByRole('dialog');
  const submitted = dialog.getByPlaceholder(CENTS_EXAMPLE);
  await expectEmptyGuided(submitted);
  await expectThousandsOffered(dialog, submitted);
  await dialog.getByRole('textbox', { name: /^Submission date/ }).fill('10/9');
  await submitted.fill('1,500');
  await expect(submitted).toHaveAccessibleDescription(EUR_GUIDE);
  await dialog.getByRole('button', { name: 'Save policy' }).click();
  await expect(dialog).toHaveCount(0);
  await main.getByRole('button', { name: /^Issue the policy submitted 10\/09\/2026/ }).click();
  dialog = page.getByRole('dialog');
  const issued = dialog.getByPlaceholder(CENTS_EXAMPLE);
  await expect(issued).toHaveValue('1,500.00');
  await expect(issued).toHaveAccessibleDescription(EUR_GUIDE);
  await expectEmptyGuided(issued);
  await expectThousandsOffered(dialog, issued);
  await page.keyboard.press('Escape');

  // The KPI tháng of a team.
  await gotoDemo(page, 'EUR', '#/team');
  await main.getByRole('button', { name: 'Edit team' }).first().click();
  dialog = page.getByRole('dialog');
  const kpi = dialog.getByPlaceholder(CENTS_EXAMPLE);
  // It opens with the KPI of the month: emptied first, then typed in.
  await expect(kpi).toHaveValue(/^[\d,]+\.\d{2}$/);
  await expect(kpi).toHaveAccessibleDescription(EUR_GUIDE);
  await expectEmptyGuided(kpi);
  await expectThousandsOffered(dialog, kpi);
});

// Only EUR has the line: the users of the other currencies with cents write 1,500.00 already.
test('a money field in USD ends with USD and says nothing of the marks', async ({ page }) => {
  await gotoDemo(page, 'USD', '#/team');
  await page.getByRole('main').getByRole('button', { name: 'Edit team' }).first().click();
  const dialog = page.getByRole('dialog');
  const kpi = dialog.getByPlaceholder(CENTS_EXAMPLE);
  await expectEndsWith(kpi, dialog.getByText('USD', { exact: true }));
  await kpi.fill('1.500');
  await expect(kpi).toHaveAccessibleDescription(/^USD \$1\.50 /);
  await expect(dialog).not.toContainText('separates thousands');
  await expect(dialog.getByRole('group', { name: /^If you meant/ })).toHaveCount(0);
});

// The narrowest money field, "Lịch thiếu case size" of Forecast (forecast.html #table): each
// example of an empty field (ngon-ngu-tien-te.html #money) still fits between its edge and the
// currency at its end, in the font of the system: SF Pro on macOS writes it wider than Segoe UI.
for (const [currency, language, example] of [
  ['VND', 'vi', 'vd. 500 tr · 1.5 tỷ'],
  ['VND', 'en', 'e.g. 500 Mil · 1.5 Bil'],
  ['EUR', 'en', CENTS_EXAMPLE],
] as const) {
  test(`the example fits the narrow money field of the Forecast list in ${currency}, ${language}`, async ({
    page,
  }) => {
    if (language === 'en') {
      await page.addInitScript(() => localStorage.setItem('p2c.language', 'en'));
    }
    await gotoDemo(page, currency, '#/forecast');
    await page
      .getByRole('button', { name: /thiếu case size|missing case size/ })
      .first()
      .click();
    const field = page.getByPlaceholder(example).first();
    await expect(field).toBeVisible();
    const { inner, text } = await field.evaluate((input: HTMLInputElement) => {
      const style = getComputedStyle(input);
      const edges = ['borderLeftWidth', 'paddingLeft', 'paddingRight', 'borderRightWidth'] as const;
      // The example written in the field's own font, its digits tabular as the field writes them.
      const copy = document.createElement('span');
      const fonts = [
        'fontFamily',
        'fontSize',
        'fontWeight',
        'fontStyle',
        'fontStretch',
        'fontVariantNumeric',
        'fontFeatureSettings',
        'letterSpacing',
      ] as const;
      for (const font of fonts) copy.style[font] = style[font];
      copy.style.position = 'absolute';
      copy.style.whiteSpace = 'pre';
      copy.textContent = input.placeholder;
      document.body.append(copy);
      const written = copy.getBoundingClientRect().width;
      copy.remove();
      return {
        inner: edges.reduce(
          (width, edge) => width - parseFloat(style[edge]),
          input.getBoundingClientRect().width,
        ),
        text: written,
      };
    });
    expect(
      inner - text,
      `"${example}" is ${text}px wide, the field has ${inner}px`,
    ).toBeGreaterThanOrEqual(0);
  });
}

// Review of PR 1887: in the narrowest money field, a way of writing an amount at the cap keeps
// inside the field, the amount it reads going under what it fills in once the line is too short.
test('a way of writing an amount at the cap stays inside the narrow money field of the Forecast list', async ({
  page,
}) => {
  await gotoDemo(page, 'EUR', '#/forecast');
  await page
    .getByRole('button', { name: /missing case size/ })
    .first()
    .click();
  const field = page.getByPlaceholder(CENTS_EXAMPLE).first();
  await field.fill('100.000.000.000,00');
  const offer = page.getByRole('button', {
    name: 'Fill in 100,000,000,000.00 = €100,000,000,000.00',
  });
  await expect(offer).toBeVisible();
  const box = (await field.boundingBox())!;
  const chip = (await offer.boundingBox())!;
  expect(chip.x).toBeGreaterThanOrEqual(box.x - 0.5);
  expect(chip.x + chip.width, 'the right edge of the way of writing').toBeLessThanOrEqual(
    box.x + box.width + 0.5,
  );
});
