import { test, expect } from '../../support/fixtures';

// UC-07 Register an employee account. No date slots are used in this file.
// Every run registers new users with a unique email, so reset the database
// before a recorded run (tests/team/scripts/reset_db.py).

const TOKEN_KEY = 'leavedesk.token';

function field(page: any, label: string) {
  return page.locator('label').filter({ hasText: label }).locator('input');
}

function uniqueEmail(tag: string) {
  return `uc07.${tag}.${Date.now()}@example.test`;
}

async function fillForm(page: any, v: { name?: string; email?: string; password?: string; department?: string; job?: string }) {
  if (v.name !== undefined) await field(page, 'Full name').fill(v.name);
  if (v.email !== undefined) await field(page, 'Work email').fill(v.email);
  if (v.password !== undefined) await field(page, 'Password').fill(v.password);
  if (v.department !== undefined) await field(page, 'Department').fill(v.department);
  if (v.job !== undefined) await field(page, 'Job title').fill(v.job);
}

/** Reads the token the app stored and checks the account behind it through the API. */
async function storedAccount(page: any, api: any) {
  const token = await page.evaluate((key: string) => localStorage.getItem(key), TOKEN_KEY);
  expect(token).toBeTruthy();
  const me = await api.raw('GET', '/api/auth/me', token);
  expect(me.status).toBe(200);
  const balances = await api.raw('GET', `/api/leave-balances?year=${new Date().getFullYear()}`, token);
  expect(balances.status).toBe(200);
  return { user: me.body.user, balances: balances.body.balances };
}

function expectFreshBalances(balances: any[]) {
  const byCode = Object.fromEntries(balances.map((b) => [b.leave_type.code, b]));
  expect(byCode.CASUAL.allocated_days).toBe(12);
  expect(byCode.SICK.allocated_days).toBe(10);
  expect(byCode.EARNED.allocated_days).toBe(15);
  for (const b of balances) expect(b.used_days).toBe(0);
}

test.describe('UC-07 Register an employee account', () => {
  test('UC-07-M1 main: register with every field', { tag: ['@FR-12', '@FR-06', '@BR1'] }, async ({ page, api }) => {
    const email = uniqueEmail('m1');
    await page.goto('/register');
    await fillForm(page, { name: 'Zara Qureshi', email, password: 'testpass123', department: 'Finance', job: 'Analyst' });
    await page.getByRole('button', { name: 'Create account' }).click();

    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Zara.');
    const account = await storedAccount(page, api);
    expect(account.user).toMatchObject({ email, role: 'employee', department: 'Finance', job_title: 'Analyst' });
    expectFreshBalances(account.balances);
  });

  test('UC-07-A1 alternative: optional fields left empty', { tag: ['@FR-12', '@FR-06'] }, async ({ page, api }) => {
    const email = uniqueEmail('a1');
    await page.goto('/register');
    await fillForm(page, { name: 'Omar Siddiqui', email, password: 'testpass123' });
    await page.getByRole('button', { name: 'Create account' }).click();

    await expect(page.getByRole('heading', { level: 1 })).toContainText('Omar.');
    const account = await storedAccount(page, api);
    expect(account.user.department).toBeNull();
    expect(account.user.job_title).toBeNull();
    expectFreshBalances(account.balances);
  });

  test('UC-07-A2 alternative: start from the sign-in page', { tag: ['@FR-12'] }, async ({ page, api }) => {
    const email = uniqueEmail('a2');
    await page.goto('/login');
    await page.getByRole('link', { name: 'Create an account' }).click();
    await expect(page).toHaveURL(/\/register$/);

    await fillForm(page, { name: 'Hina Raza', email, password: 'testpass123' });
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Hina.');
    expect((await storedAccount(page, api)).user.email).toBe(email);
  });

  test('UC-07-E1 exception: client-side field errors', { tag: ['@FR-12'] }, async ({ page, api }) => {
    const email = 'not-an-email';
    await page.goto('/register');
    await fillForm(page, { name: '   ', email, password: 'short' });
    await page.getByRole('button', { name: 'Create account' }).click();

    await expect(page.getByText('Tell us your full name.')).toBeVisible();
    await expect(page.getByText('Enter a valid work email.')).toBeVisible();
    await expect(page.getByText('Use at least 8 characters.', { exact: true })).toBeVisible();
    await expect(page).toHaveURL(/\/register$/);
    const login = await api.raw('POST', '/api/auth/login', undefined, { email, password: 'short' });
    expect(login.status).not.toBe(200);
  });

  test('UC-07-E2 exception: the email is already registered', { tag: ['@FR-12'] }, async ({ page, api }) => {
    await page.goto('/register');
    await fillForm(page, { name: 'Someone Else', email: 'demo@leavedesk.in', password: 'another-pass-1' });
    await page.getByRole('button', { name: 'Create account' }).click();

    await expect(page.getByText('An account with this email already exists.')).toBeVisible();
    await expect(page).toHaveURL(/\/register$/);
    // the existing account is untouched: its own password still works, the new one does not
    expect((await api.raw('POST', '/api/auth/login', undefined, { email: 'demo@leavedesk.in', password: 'demo1234' })).status).toBe(200);
    expect((await api.raw('POST', '/api/auth/login', undefined, { email: 'demo@leavedesk.in', password: 'another-pass-1' })).status).toBe(401);
  });

  test('UC-07-E3 exception: the same email in capitals', { tag: ['@FR-12'] }, async ({ page, api }) => {
    await page.goto('/register');
    await fillForm(page, { name: 'Someone Else', email: 'DEMO@LEAVEDESK.IN', password: 'another-pass-2' });
    await page.getByRole('button', { name: 'Create account' }).click();

    await expect(page.getByText('An account with this email already exists.')).toBeVisible();
    expect((await api.raw('POST', '/api/auth/login', undefined, { email: 'demo@leavedesk.in', password: 'another-pass-2' })).status).toBe(401);
  });
});
