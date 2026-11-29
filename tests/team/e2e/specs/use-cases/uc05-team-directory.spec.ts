import { test, expect } from '../../support/fixtures';
import { workWindow } from '../../support/dates';

// UC-05 Browse the team directory (admin). Slot 42 is reserved for this file.

function card(page: any, name: string) {
  return page.locator('article.team-card').filter({ has: page.getByRole('heading', { name, exact: true }) });
}

function summaryValue(page: any, label: string) {
  return page
    .getByRole('region', { name: 'Team summary' })
    .locator('.team-summary__item')
    .filter({ hasText: label })
    .locator('strong');
}

async function pendingCount(api: any): Promise<number> {
  const reply = await api.call('other', 'GET', '/api/leave-requests?status=pending&per_page=50');
  expect(reply.status).toBe(200);
  return reply.body.items.length;
}

test.describe('UC-05 Browse the team directory', () => {
  test.beforeEach(async ({ signIn }) => {
    await signIn('admin');
  });

  test('UC-05-M1 main: every active employee with their stored balances', { tag: ['@FR-06'] }, async ({ page, api }) => {
    const team = await api.call('admin', 'GET', '/api/team');
    expect(team.status).toBe(200);

    await page.goto('/team');
    await expect(page.getByRole('heading', { name: 'Team directory' })).toBeVisible();
    await expect(summaryValue(page, 'People')).toHaveText(String(team.body.count));
    await expect(page.locator('article.team-card')).toHaveCount(team.body.count);

    // the balances on a card must be the ones the balance endpoint returns for that person
    const rohan = team.body.items.find((e: any) => e.name === 'Rohan Iyer');
    const stored = await api.call('admin', 'GET', `/api/leave-balances?user_id=${rohan.id}`);
    for (const b of stored.body.balances) {
      const label = b.leave_type.name.replace(/\s*Leave$/i, '');
      const cell = card(page, 'Rohan Iyer').locator('.team-balance').filter({ hasText: label });
      await expect(cell.locator('strong')).toHaveText(`${b.remaining_days}/${b.allocated_days}`);
    }
  });

  test('UC-05-A1 alternative: search by name', { tag: ['@FR-06'] }, async ({ page }) => {
    await page.goto('/team');
    await page.getByRole('searchbox', { name: 'Search the team' }).fill('rohan');
    await expect(page.locator('article.team-card')).toHaveCount(1);
    await expect(card(page, 'Rohan Iyer')).toBeVisible();
  });

  test('UC-05-A2 alternative: filter by department, then all departments', { tag: ['@FR-06'] }, async ({ page, api }) => {
    const team = await api.call('admin', 'GET', '/api/team');
    const engineering = team.body.items.filter((e: any) => e.department === 'Engineering');

    await page.goto('/team');
    await page.getByRole('tab', { name: 'Engineering' }).click();
    await expect(page.locator('article.team-card')).toHaveCount(engineering.length);
    for (const e of engineering) await expect(card(page, e.name)).toBeVisible();

    await page.getByRole('tab', { name: 'All departments' }).click();
    await expect(page.locator('article.team-card')).toHaveCount(team.body.count);
  });

  test('UC-05-A3 alternative: a new request raises the pending count', { tag: ['@FR-01', '@FR-06'] }, async ({ page, api }) => {
    const w = workWindow(42, 1);
    const before = await pendingCount(api);
    const summaryBefore = (await api.call('admin', 'GET', '/api/team')).body.items.reduce(
      (sum: number, e: any) => sum + e.pending_requests,
      0,
    );
    await api.create('other', { type: 'CASUAL', start: w.start, end: w.end, reason: 'UC-05 A3 new pending request' });

    await page.goto('/team');
    const pending = card(page, 'Rohan Iyer').locator('.team-card__foot > div').filter({ hasText: 'Pending' }).locator('strong');
    await expect(pending).toHaveText(String(before + 1));
    await expect(summaryValue(page, 'Pending requests')).toHaveText(String(summaryBefore + 1));
    expect(await pendingCount(api)).toBe(before + 1);
  });

  test('UC-05-E1 exception: no one matches, then Clear filters', { tag: ['@FR-06'] }, async ({ page, api }) => {
    const team = await api.call('admin', 'GET', '/api/team');

    await page.goto('/team');
    await page.getByRole('searchbox', { name: 'Search the team' }).fill('nobody-by-this-name');
    await expect(page.getByRole('heading', { name: 'No one matches that' })).toBeVisible();
    await expect(page.locator('article.team-card')).toHaveCount(0);

    await page.getByRole('button', { name: 'Clear filters' }).click();
    await expect(page.locator('article.team-card')).toHaveCount(team.body.count);
    await expect(page.getByRole('searchbox', { name: 'Search the team' })).toHaveValue('');
  });

  test('UC-05-E2 exception: the directory fails to load, then Try again', { tag: ['@FR-06'] }, async ({ page }) => {
    await page.route('**/api/team', (route) =>
      route.fulfill({ status: 500, json: { message: 'The directory is unavailable right now.' } }),
    );

    await page.goto('/team');
    await expect(page.getByRole('heading', { name: 'We hit a snag' })).toBeVisible();
    await expect(page.getByText('The directory is unavailable right now.')).toBeVisible();

    await page.unroute('**/api/team');
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(page.getByRole('heading', { name: 'Team directory' })).toBeVisible();
  });

  // WK-13 (docs/team/defects.md): the "Unassigned" tab compares its label with the
  // employee's empty department, so the employee it was made for never appears.
  test('UC-05-E3 known defect: an employee without a department under "Unassigned"', { tag: ['@FR-06'] }, async ({ page, api }) => {
    test.fail(process.env.WK13_FIXED !== '1', 'WK-13: the Unassigned tab shows nobody');
    const name = `Uc Five ${Date.now()}`;
    const reply = await api.raw('POST', '/api/auth/register', undefined, {
      name,
      email: `uc05.${Date.now()}@example.test`,
      password: 'testpass123',
    });
    expect(reply.status).toBe(201);
    expect(reply.body.user.department).toBeNull();

    await page.goto('/team');
    await expect(card(page, name)).toBeVisible();
    await page.getByRole('tab', { name: 'Unassigned' }).click();
    await expect(card(page, name)).toBeVisible();
  });
});
