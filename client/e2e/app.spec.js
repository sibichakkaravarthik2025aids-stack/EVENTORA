import { expect, test } from '@playwright/test';

function mockSession(page) {
  return page.route('**/api/auth/**', async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith('/csrf-token')) {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ csrfToken: 'test-csrf' }) });
      return;
    }
    if (url.pathname.endsWith('/refresh')) {
      await route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ error: { message: 'No session' } }) });
      return;
    }
    await route.fallback();
  });
}

test('lists events and applies search and category filters', async ({ page }) => {
  await mockSession(page);
  await page.route('**/api/events?*', async (route) => {
    const url = new URL(route.request().url());
    const search = url.searchParams.get('search');
    const category = url.searchParams.get('category');
    const events = search === 'music' && category === 'Music'
      ? [{ _id: 'event-1', title: 'Music Night', category: 'Music', venue: 'Hall', city: 'Chennai', startAt: '2030-01-01T18:00:00Z', ticketTiers: [{ price: 20 }] }]
      : [];
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ events }) });
  });

  await page.goto('/events');
  await page.getByPlaceholder('Search events, places or categories').fill('music');
  await page.getByRole('combobox').selectOption('Music');
  await expect(page.getByRole('heading', { name: 'Music Night' })).toBeVisible();
});

test('shows the empty event state', async ({ page }) => {
  await mockSession(page);
  await page.route('**/api/events?*', (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ events: [] }),
  }));

  await page.goto('/events');
  await expect(page.getByText('No events match your search.')).toBeVisible();
});

test('rejects invalid login submissions', async ({ page }) => {
  await mockSession(page);
  await page.goto('/login');
  await page.getByLabel('Email address').fill('invalid');
  await page.getByLabel('Password').fill('short');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/login$/);
});

test('redirects unauthorized protected pages to login', async ({ page }) => {
  await mockSession(page);
  await page.goto('/tickets');
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole('heading', { name: 'Sign in to EVENTORA' })).toBeVisible();
});
