import { test, expect } from '../../support/fixtures';
import type { LeaveApi } from '../../support/api';
import { workWindow } from '../../support/dates';

// UC-06 Admin reviews the company dashboard. Slot 45 is reserved for this file.
// A2 needs a free weekday in the current year for Rohan, looked up at run time.

const THIS_YEAR = new Date().getFullYear();

function localIso(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

async function freeWeekdayThisYear(api: LeaveApi): Promise<string | null> {
  const taken = (await api.requestsInYear('other', THIS_YEAR)).filter((r) =>
    ['pending', 'approved'].includes(r.status),
  );
  const day = new Date();
  day.setDate(day.getDate() + 2); // leaves room to cancel the request again in cleanup
  while (day.getFullYear() === THIS_YEAR) {
    const iso = localIso(day);
    const weekend = day.getDay() === 0 || day.getDay() === 6;
    if (!weekend && !taken.some((r) => r.start_date <= iso && iso <= r.end_date)) return iso;
    day.setDate(day.getDate() + 1);
  }
  return null;
}

function stat(page: any, label: string) {
  return page
    .getByRole('region', { name: 'Company leave summary' })
    .locator('article.stat-card')
    .filter({ hasText: label })
    .locator('strong');
}

async function adminStats(api: LeaveApi) {
  const reply = await api.call('admin', 'GET', '/api/dashboard');
  expect(reply.status).toBe(200);
  return reply.body.stats;
}

test.describe('UC-06 Admin reviews the company dashboard', () => {
  test('UC-06-M1 main: the summary matches the stored figures', { tag: ['@FR-10'] }, async ({ page, api, signIn }) => {
    await signIn('admin');
    const stats = await adminStats(api);
    const team = await api.call('admin', 'GET', '/api/team');

    await page.goto('/');
    await expect(stat(page, 'People')).toHaveText(String(stats.headcount));
    await expect(stat(page, 'Pending')).toHaveText(String(stats.pending_requests));
    await expect(stat(page, 'Away today')).toHaveText(String(stats.on_leave_today));
    await expect(stat(page, 'Approved days')).toHaveText(String(stats.approved_days));
    await expect(page.getByLabel(`${stats.pending_requests} pending requests`)).toBeVisible();
    expect(stats.headcount).toBe(team.body.count);
  });

  test('UC-06-A1 alternative: a new request raises the pending count', { tag: ['@FR-01', '@FR-10'] }, async ({ page, api, signIn }) => {
    await signIn('admin');
    const before = (await adminStats(api)).pending_requests;
    const w = workWindow(45, 1);
    await api.create('other', { type: 'CASUAL', start: w.start, end: w.end, reason: 'UC-06 A1 new pending request' });

    await page.goto('/');
    await expect(stat(page, 'Pending')).toHaveText(String(before + 1));
    await expect(page.getByLabel(`${before + 1} pending requests`)).toBeVisible();
    const queue = await api.call('admin', 'GET', '/api/leave-requests?status=pending&per_page=50');
    expect(queue.body.total ?? queue.body.items.length).toBe(before + 1);
  });

  test('UC-06-A2 alternative: an approval this year adds to approved days', { tag: ['@FR-07', '@FR-10'] }, async ({ page, api, signIn }) => {
    const day = await freeWeekdayThisYear(api);
    test.skip(day === null, 'no free weekday left in the current year');

    await signIn('admin');
    const before = (await adminStats(api)).approved_days;
    const req = await api.create('other', { type: 'SICK', start: day!, end: day!, reason: 'UC-06 A2 one sick day' });
    expect((await api.review(req.id, 'approve')).status).toBe(200);

    await page.goto('/');
    await expect(stat(page, 'Approved days')).toHaveText(String(before + 1));
    const recent = page.locator('section.panel, aside.panel').filter({ has: page.getByRole('heading', { name: 'Recent decisions' }) });
    await expect(recent.getByText('Rohan Iyer').first()).toBeVisible();
    expect((await adminStats(api)).approved_days).toBe(before + 1);
  });

  test('UC-06-A3 alternative: Open queue goes to the approval queue', { tag: ['@FR-10'] }, async ({ page, signIn }) => {
    await signIn('admin');
    await page.goto('/');
    await page.getByRole('link', { name: 'Open queue' }).click();
    await expect(page).toHaveURL(/\/approvals/);
  });

  test('UC-06-E1 exception: the dashboard fails to load, then Try again', { tag: ['@FR-10'] }, async ({ page, signIn }) => {
    await signIn('admin');
    await page.route('**/api/dashboard', (route) =>
      route.fulfill({ status: 500, json: { message: 'The summary is unavailable right now.' } }),
    );

    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'We hit a snag' })).toBeVisible();
    await expect(page.getByText('The summary is unavailable right now.')).toBeVisible();

    await page.unroute('**/api/dashboard');
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(page.getByRole('region', { name: 'Company leave summary' })).toBeVisible();
  });

  test('UC-06-E2 exception: nothing pending shows the empty state', { tag: ['@FR-10'] }, async ({ page, signIn }) => {
    await signIn('admin');
    // answer with the real figures, minus the pending requests
    await page.route('**/api/dashboard', async (route) => {
      const response = await route.fetch();
      const body = await response.json();
      body.stats.pending_requests = 0;
      body.pending_requests = [];
      await route.fulfill({ response, json: body });
    });

    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'All caught up' })).toBeVisible();
    await expect(page.getByText('There are no pending leave requests right now.')).toBeVisible();
    await expect(page.getByText(/The approval queue is clear/)).toBeVisible();
  });

  test('UC-06-E3 exception: an employee gets the employee dashboard', { tag: ['@FR-10', '@FR-12'] }, async ({ page, api, signIn }) => {
    await signIn('employee');
    await page.goto('/');
    await expect(page.getByRole('region', { name: 'Leave balances' })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Company leave summary' })).toHaveCount(0);

    const reply = await api.call('employee', 'GET', '/api/dashboard');
    expect(reply.body.role).toBe('employee');
    expect(reply.body.stats.headcount).toBeUndefined();
  });
});
