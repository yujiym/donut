import { test } from '@e2e-dev/web';
import { expect } from 'e2e';
import { installWallet, isPhone } from './wallet';

test('a creator connects, unlocks their zERC20 account, and signs a link', async ({ app, browser, screen }) => {
  const account = await installWallet(browser, 'creator');
  await app.open('/dashboard');
  test.skip(await isPhone(browser), 'same at every size');
  await screen.getByRole('button', 'Connect wallet').tap();
  await expect(screen.getByRole('heading', 'Dashboard')).toBeVisible({ timeout: 90_000 });

  await screen.getByLabel('Name').fill('E2E creator');
  await screen.getByRole('button', 'Sign and make my link').tap();
  await expect(screen.getByText('Link ready below.')).toBeVisible();
  const link = screen.getByText(/\/p#[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/).first();
  const href = (await link.textContent())!.match(/\/p#\S+/)![0];

  await app.open(href);
  await expect(screen.getByText('E2E creator')).toBeVisible();
  await expect(screen.getByText(`signed by ${account.address.slice(0, 6)}`, { exact: false })).toBeVisible();
});
