import { test, expect } from '../../support/fixtures';
import type { LeaveApi } from '../../support/api';
import { workWindow } from '../../support/dates';

// UC-04 View leave balances (employee). Slot 43 is reserved for this file.
// The balance cards always show the current year, so A2 needs a free weekday
// in the current year; it is looked up at run time instead of being fixed.

const THIS_YEAR = new Date().getFullYear();

function localIso(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** First weekday from the day after tomorrow to 31 December that has no pending or approved request. */
async function freeWeekdayThisYear(api: LeaveApi): Promise<string | null> {
  const taken = (await api.requestsInYear('employee', THIS_YEAR)).filter((r) =>
    ['pending', 'approved'].includes(r.status),
  );
  const day = new Date();
  day.setDate(day.getDate() + 2); // the day after tomorrow, so the request can still be cancelled in cleanup
  while (day.getFullYear() === THIS_YEAR) {
    const iso = localIso(day);
    const weekend = day.getDay() === 0 || day.getDay() === 6;
    const busy = taken.some((r) => r.start_date <= iso && iso <= r.end_date);
    if (!weekend && !busy) return iso;
    day.setDate(day.getDate() + 1);
  }
  return null;
}

async function balancesThisYear(api: LeaveApi) {
  const reply = await api.call('employee', 'GET', `/api/leave-balances?year=${THIS_YEAR}`);
  expect(reply.status).toBe(200);
  return reply.body.balances as any[];
}

function balanceCard(page: any, label: string) {
  return page
    .getByRole('region', { name: 'Leave balances' })
    .locator('article.balance-card')
    .filter({ hasText: `${label} leave` });
}

test.describe('UC-04 View leave balances', () => {
  test('UC-04-M1 main: dashboard cards match the stored balances', { tag: ['@FR-06'] }, async ({ page, api, signIn }) => {
    await signIn('employee');
    const balances = await balancesThisYear(api);

    await page.goto('/');
    for (const b of balances) {
      const label = b.leave_type.name.replace(/\s*Leave$/i, '');
      const card = balanceCard(page, label);
      await expect(card.locator('.balance-card__value strong')).toHaveText(String(b.remaining_days));
      await expect(card).toContainText(`${b.used_days} used`);
      await expect(card).toContainText(`${b.allocated_days} allocated`);
      expect(b.remaining_days).toBe(b.allocated_days - b.used_days);
    }
    const total = balances.reduce((sum, b) => sum + b.remaining_days, 0);
    await expect(page.getByLabel(`${total} leave days remaining`)).toBeVisible();
  });

  test('UC-04-A1 alternative: the My leave strip shows the same balances', { tag: ['@FR-06'] }, async ({ page, api, signIn }) => {
    await signIn('employee');
    const balances = await balancesThisYear(api);

    await page.goto('/leave');
    const strip = page.getByRole('region', { name: 'Leave balance summary' });
    for (const b of balances) {
      const label = b.leave_type.name.replace(/\s*Leave$/i, '');
      const item = strip.locator('article.mini-balance').filter({ hasText: label });
      await expect(item.locator('strong')).toHaveText(`${b.remaining_days} / ${b.allocated_days} days left`);
    }
  });

  test('UC-04-A2 alternative: an approval this year lowers the balance shown', { tag: ['@FR-06', '@FR-07', '@BR1'] }, async ({ page, api, signIn }) => {
    const day = await freeWeekdayThisYear(api);
    test.skip(day === null, 'no free weekday left in the current year');

    await signIn('employee');
    const before = (await balancesThisYear(api)).find((b) => b.leave_type.code === 'SICK');
    const totalBefore = (await balancesThisYear(api)).reduce((sum, b) => sum + b.remaining_days, 0);

    const req = await api.create('employee', { type: 'SICK', start: day!, end: day!, reason: 'UC-04 A2 one sick day' });
    expect((await api.review(req.id, 'approve')).status).toBe(200);

    await page.goto('/');
    const card = balanceCard(page, 'Sick');
    await expect(card.locator('.balance-card__value strong')).toHaveText(String(before.remaining_days - 1));
    await expect(card).toContainText(`${before.used_days + 1} used`);
    await expect(page.getByLabel(`${totalBefore - 1} leave days remaining`)).toBeVisible();
    expect(await api.usedDays('employee', 'SICK', THIS_YEAR)).toBe(before.used_days + 1);
  });

  test('UC-04-A3 alternative: an approval next year leaves this year unchanged', { tag: ['@FR-06', '@FR-07'] }, async ({ page, api, signIn }) => {
    await signIn('employee');
    const w = workWindow(43, 2);
    const thisYearBefore = await api.usedDays('employee', 'EARNED', THIS_YEAR);
    const nextYearBefore = await api.usedDays('employee', 'EARNED', w.year);

    const req = await api.create('employee', { type: 'EARNED', start: w.start, end: w.end, reason: 'UC-04 A3 next year earned' });
    expect((await api.review(req.id, 'approve')).status).toBe(200);

    await page.goto('/');
    await expect(balanceCard(page, 'Earned')).toContainText(`${thisYearBefore} used`);
    expect(await api.usedDays('employee', 'EARNED', THIS_YEAR)).toBe(thisYearBefore);
    expect(await api.usedDays('employee', 'EARNED', w.year)).toBe(nextYearBefore + 2);
  });

  test('UC-04-E1 exception: a token the server no longer accepts', { tag: ['@FR-12'] }, async ({ page }) => {
    // set the bad token once only, otherwise it would be put back on the /login page load
    await page.addInitScript(() => {
      if (!sessionStorage.getItem('uc04-e1')) {
        sessionStorage.setItem('uc04-e1', '1');
        localStorage.setItem('leavedesk.token', 'expired.or.invalid.token');
      }
    });

    await page.goto('/');
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole('region', { name: 'Leave balances' })).toHaveCount(0);
    await expect.poll(() => page.evaluate(() => localStorage.getItem('leavedesk.token'))).toBeNull();
  });

  test('UC-04-E2 exception: the dashboard fails to load, then Try again', { tag: ['@FR-06'] }, async ({ page, signIn }) => {
    await signIn('employee');
    await page.route('**/api/dashboard', (route) =>
      route.fulfill({ status: 500, json: { message: 'Balances are unavailable right now.' } }),
    );

    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'We hit a snag' })).toBeVisible();
    await expect(page.getByText('Balances are unavailable right now.')).toBeVisible();
    await expect(page.getByRole('region', { name: 'Leave balances' })).toHaveCount(0);

    await page.unroute('**/api/dashboard');
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(page.getByRole('region', { name: 'Leave balances' })).toBeVisible();
  });

  test("UC-04-E3 exception: another employee's balance is refused", { tag: ['@FR-12'] }, async ({ api }) => {
    const other = await api.call('other', 'GET', '/api/auth/me');
    expect(other.status).toBe(200);

    const reply = await api.call('employee', 'GET', `/api/leave-balances?user_id=${other.body.user.id}`);
    expect(reply.status).toBe(403);
    expect(reply.body.message).toBe('You can only view your own leave balances.');
    expect(JSON.stringify(reply.body)).not.toContain(other.body.user.email);
  });
});
