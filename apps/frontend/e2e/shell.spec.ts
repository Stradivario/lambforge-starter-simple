import { expect, test } from '@playwright/test';

import {
  GUEST,
  installGraphQLMock,
  makeMockState,
  trackErrors,
} from './support/graphql-mock';

/** Phones get the sidebar as a drawer behind the menu button. */
const openNav = async (page: import('@playwright/test').Page) => {
  // the signed-in shell first (the account button), then the drawer's button
  await expect(page.getByTestId('viewer')).toBeVisible();
  const button = page.getByTestId('menu-button');
  if (await button.isVisible()) await button.click();
};

test('a guest gets the sign-in card, in Bulgarian or English', async ({
  page,
}) => {
  const errors = trackErrors(page);
  const state = makeMockState({ me: GUEST });
  await installGraphQLMock(page, state);
  await page.goto('/');

  await expect(page.getByTestId('sign-in')).toBeVisible();
  await expect(page.getByTestId('nav')).toHaveCount(0);
  await page.getByTestId('lang-en').click();
  await page.getByTestId('sign-in-submit').click();
  await expect(page.getByTestId('sign-in-error')).toHaveText(
    'Enter your email and password.',
  );
  // the same refusal follows the language
  await page.getByTestId('lang-bg').click();
  await expect(page.getByTestId('sign-in-error')).toHaveText(
    'Въведете имейл и парола.',
  );
  // a guest opens no subscription
  expect(state.subscriptions).toEqual([]);
  expect(errors).toEqual([]);
});

test('the sidebar lists the pages; an address of no page is not found', async ({
  page,
}) => {
  await installGraphQLMock(page, makeMockState());
  await page.goto('/');
  await openNav(page);
  await expect(page.getByTestId('nav').getByRole('link')).toHaveCount(1);
  await expect(page.getByTestId('nav-todos')).toBeVisible();
  await page.goto('/admin');
  await expect(page.getByTestId('not-found')).toBeVisible();
});

test('the language is remembered, and the API is asked in it', async ({
  page,
}) => {
  const state = makeMockState();
  await installGraphQLMock(page, state);
  await page.goto('/');
  await page.getByTestId('lang-bg').click();
  await openNav(page);
  await expect(page.getByTestId('nav-todos')).toHaveText(/Задачи/);

  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'bg');
  // ...and the API is asked in that language
  await expect.poll(() => state.langs.at(-1)).toBe('bg');
});

test('the welcome page is public and says what the app does', async ({
  page,
}) => {
  const errors = trackErrors(page);
  await installGraphQLMock(page, makeMockState({ me: GUEST }));
  await page.goto('/welcome');
  await page.getByTestId('lang-en').click();
  const welcome = page.getByTestId('welcome');
  await expect(welcome).toContainText('add a todo');
  await expect(page.getByTestId('sign-in')).toHaveCount(0);
  // the page reads the language when it opens
  await page.getByTestId('lang-bg').click();
  await page.reload();
  await expect(welcome).toContainText('добавете задача');
  expect(errors).toEqual([]);
});

test('the theme is chosen in the user menu and survives a reload', async ({
  page,
}) => {
  await installGraphQLMock(page);
  await page.goto('/');
  await page.getByTestId('viewer').click();
  await page.getByTestId('theme-forge').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'forge');
  const background = () =>
    page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(await background()).toBe('rgb(18, 16, 31)');

  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'forge');
});

test('an open menu never moves the layout', async ({ page }, info) => {
  test.skip(
    info.project.name === 'phone',
    'on a phone the sidebar is a drawer',
  );
  await installGraphQLMock(page);
  await page.goto('/');
  const nav = page.getByTestId('nav');
  await expect(nav).toBeVisible();
  const before = await nav.boundingBox();
  for (const menu of ['viewer']) {
    await page.getByTestId(menu).click();
    expect(await nav.boundingBox()).toEqual(before);
    await page.getByTestId('backdrop').click({ position: { x: 5, y: 5 } });
    await expect(page.getByTestId('backdrop')).toHaveCount(0);
  }
});

test('an unknown address shows the not-found page', async ({ page }) => {
  await installGraphQLMock(page);
  await page.goto('/no-such-page');
  await expect(page.getByTestId('not-found')).toBeVisible();
});
