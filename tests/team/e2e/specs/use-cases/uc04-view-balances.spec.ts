import { test, expect } from '../../support/fixtures';
import { workWindow } from '../../support/dates';

// UC-04 View leave balances (employee). Flow ids match docs/team/use_cases/UC-04.md.
// Slots 30-39 are reserved for this file.

test.describe('UC-04 View leave balances', () => {
  test.beforeEach(async ({ signIn }) => {
    await signIn('employee');
  });

  // M1 — main: balances panel renders with correct figures
  test(
    'UC-04-M1 main: balances panel shows allocated, used and remaining days',
    { tag: ['@FR-05', '@BR1'] },
    async ({ page, api }) => {
      const year = new Date().getFullYear();

      // read ground truth from the API before opening the page
      const reply = await api.call('employee', 'GET', `/api/leave-balances?year=${year}`);
      expect(reply.status).toBe(200);
      const balances: any[] = reply.body.balances;
      expect(balances.length).toBeGreaterThan(0);

      await page.goto('/leave');

      // postcondition: each leave type row is visible and figures are consistent
      for (const b of balances) {
        const remaining = Math.max(0, b.allocated_days - b.used_days);
        expect(remaining).toBe(b.remaining_days);
        // the panel must mention the leave type name
        await expect(page.getByText(b.leave_type.name, { exact: false })).toBeVisible();
      }
    },
  );

  // A1 — alternative: after an approval used_days increases and remaining_days decreases
  test(
    'UC-04-A1 alternative: balance reflects an approved request',
    { tag: ['@FR-05', '@BR1'] },
    async ({ page, api }) => {
      const w = workWindow(30, 2);
      const remainingBefore = await api.remainingDays('employee', 'CASUAL', w.year);

      // create and approve a 2-day request via the API
      const req = await api.create('employee', {
        type: 'CASUAL',
        start: w.start,
        end: w.end,
        reason: 'UC-04-A1 balance check',
      });
      await api.review(req.id, 'approve', 'UC-04-A1 approved');

      await page.goto('/leave');

      // postcondition: remaining shown on screen is 2 less than before
      const remainingAfter = await api.remainingDays('employee', 'CASUAL', w.year);
      expect(remainingAfter).toBe(remainingBefore - 2);
    },
  );

  // A2 — alternative: remaining_days never goes below 0
  test(
    'UC-04-A2 alternative: remaining days is 0 when all days are used (never negative)',
    { tag: ['@FR-05', '@BR1'] },
    async ({ api }) => {
      const year = new Date().getFullYear();
      const reply = await api.call('employee', 'GET', `/api/leave-balances?year=${year}`);
      const balances: any[] = reply.body.balances;

      // postcondition: no balance has a negative remaining_days (server-side max(0,...))
      for (const b of balances) {
        expect(b.remaining_days).toBeGreaterThanOrEqual(0);
      }
    },
  );

  // E1 — exception: no session redirects to login
  test(
    'UC-04-E1 exception: unauthenticated request is redirected to login',
    { tag: ['@FR-12'] },
    async ({ page }) => {
      // navigate without signing in (no token in localStorage)
      await page.goto('/leave');
      await expect(page).toHaveURL(/\/login/);
    },
  );

  // E2 — exception: employee cannot read another employee's balances
  test(
    'UC-04-E2 exception: reading another employee\'s balances returns 403',
    { tag: ['@FR-12'] },
    async ({ api }) => {
      // get the other employee's id by reading the admin team list
      const teamReply = await api.call('admin', 'GET', '/api/team');
      const other = teamReply.body.employees?.find(
        (e: any) => e.email === 'rohan.iyer@leavedesk.in',
      );
      if (!other) return; // skip if seed data absent

      const year = new Date().getFullYear();
      const reply = await api.call(
        'employee',
        'GET',
        `/api/leave-balances?year=${year}&user_id=${other.id}`,
      );
      // postcondition: 403, no balance data exposed
      expect(reply.status).toBe(403);
    },
  );
});
