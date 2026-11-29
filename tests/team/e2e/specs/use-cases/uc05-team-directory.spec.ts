import { test, expect } from '../../support/fixtures';

// UC-05 Admin views the team directory. Flow ids match docs/team/use_cases/UC-05.md.
// Slots 40-49 are reserved for this file.

test.describe('UC-05 Admin views team directory', () => {
  // M1 — main: admin sees all employees in the table
  test(
    'UC-05-M1 main: admin sees all employees listed in the team table',
    { tag: ['@FR-10'] },
    async ({ page, signIn, api }) => {
      await signIn('admin');

      // read ground truth before opening the page
      const reply = await api.call('admin', 'GET', '/api/team');
      expect(reply.status).toBe(200);
      const employees: any[] = reply.body.employees ?? reply.body;
      expect(employees.length).toBeGreaterThan(0);

      await page.goto('/team');

      // postcondition: each employee name appears on the page
      for (const emp of employees) {
        const name = emp.name ?? `${emp.first_name} ${emp.last_name}`;
        await expect(page.getByText(name, { exact: false })).toBeVisible();
      }
    },
  );

  // A1 — alternative: name search filter narrows the list
  test(
    'UC-05-A1 alternative: name search filter shows only matching employees',
    { tag: ['@FR-10'] },
    async ({ page, signIn, api }) => {
      await signIn('admin');

      const reply = await api.call('admin', 'GET', '/api/team');
      const employees: any[] = reply.body.employees ?? reply.body;
      if (employees.length < 2) return; // skip if only one employee

      const target = employees[0];
      const targetName: string = target.name ?? `${target.first_name} ${target.last_name}`;
      const otherName: string = employees[1].name ?? `${employees[1].first_name} ${employees[1].last_name}`;

      await page.goto('/team');

      const searchBox = page.getByRole('searchbox').or(page.getByPlaceholder(/search/i));
      await searchBox.fill(targetName.split(' ')[0]);

      // postcondition: targeted employee visible, other employee hidden
      await expect(page.getByText(targetName, { exact: false })).toBeVisible();
      await expect(page.getByText(otherName, { exact: false })).toBeHidden();
    },
  );

  // A2 — alternative: department filter narrows the list
  test(
    'UC-05-A2 alternative: department filter shows only that department\'s employees',
    { tag: ['@FR-10'] },
    async ({ page, signIn, api }) => {
      await signIn('admin');

      const reply = await api.call('admin', 'GET', '/api/team');
      const employees: any[] = reply.body.employees ?? reply.body;
      const depts: string[] = [...new Set(employees.map((e: any) => e.department).filter(Boolean))];
      if (depts.length < 2) return; // skip if employees span only one department

      const targetDept = depts[0];
      const inDept = employees.filter((e: any) => e.department === targetDept);
      const outDept = employees.filter((e: any) => e.department !== targetDept);

      await page.goto('/team');

      const deptFilter = page.getByLabel(/department/i).or(page.getByRole('combobox', { name: /department/i }));
      await deptFilter.selectOption(targetDept);

      // postcondition: employees in targeted department visible, others hidden
      for (const emp of inDept) {
        const name = emp.name ?? `${emp.first_name} ${emp.last_name}`;
        await expect(page.getByText(name, { exact: false })).toBeVisible();
      }
      for (const emp of outDept.slice(0, 1)) {
        const name = emp.name ?? `${emp.first_name} ${emp.last_name}`;
        await expect(page.getByText(name, { exact: false })).toBeHidden();
      }
    },
  );

  // E1 — exception: employee (non-admin) is redirected away from /team
  test(
    'UC-05-E1 exception: employee navigating to /team is redirected to dashboard',
    { tag: ['@FR-12'] },
    async ({ page, signIn }) => {
      await signIn('employee');
      await page.goto('/team');

      // postcondition: URL no longer /team (redirected to dashboard or login)
      await expect(page).not.toHaveURL(/\/team/);
    },
  );

  // E2 — exception: employee calling the team API gets 403
  test(
    'UC-05-E2 exception: employee calling GET /api/team receives 403',
    { tag: ['@FR-12'] },
    async ({ api }) => {
      const reply = await api.call('employee', 'GET', '/api/team');
      // postcondition: 403, no employee data returned
      expect(reply.status).toBe(403);
    },
  );
});
