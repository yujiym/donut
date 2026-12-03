import { test } from '@e2e-dev/web';
import { expect } from 'e2e';
import { installWallet, isPhone, signedToken } from './wallet';

test('a link not signed by the account it pays is refused', async ({ app, browser, screen }) => {
  const [payload] = (await signedToken('creator')).split('.');
  const otherSignature = (await signedToken('someone-else')).split('.')[1];
  await app.open(`/p#${payload}.${otherSignature}`);
  test.skip(await isPhone(browser), 'same at every size');
  await expect(screen.getByText('This link was not signed by the account it pays', { exact: false })).toBeVisible();
});

test('without a browser wallet, the page says how to tip', async ({ app, browser, screen }) => {
  await app.open(`/p#${await signedToken('creator')}`);
  test.skip(await isPhone(browser), 'same at every size');
  await expect(screen.getByText('E2E creator')).toBeVisible();
  await expect(screen.getByText('Open this page in a browser with a wallet', { exact: false })).toBeVisible();
});

test('an announced wallet tips through wagmi up to the balance check', async ({ app, browser, screen }) => {
  await installWallet(browser, 'tipper');
  await app.open(`/p#${await signedToken('creator')}`);
  test.skip(await isPhone(browser), 'same at every size');
  const tip = screen.getByRole('button', 'Tip 1 USDC');
  await expect(tip).toBeEnabled();
  await tip.tap();
  await expect(screen.getByText(/Your wallet holds 0 USDC: not enough for this tip/)).toBeVisible();
});
