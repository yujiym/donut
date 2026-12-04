import { test } from '@e2e-dev/web';
import { expect } from 'e2e';
import { b64urlDecode, b64urlEncode } from '../src/shared/profile';
import { installWallet, isPhone, signedToken } from './wallet';

test('a link not signed by the account it pays is refused', async ({ app, browser, screen }) => {
  // The creator's payload with someone else's signature: the last 64 bytes.
  const mine = b64urlDecode(await signedToken('creator'));
  const theirs = b64urlDecode(await signedToken('someone-else'));
  await app.open(`/p#${b64urlEncode(new Uint8Array([...mine.subarray(0, -64), ...theirs.subarray(-64)]))}`);
  test.skip(await isPhone(browser), 'same at every size');
  await expect(screen.getByText('This link was not signed by the account it pays', { exact: false })).toBeVisible();
});

test('without a browser wallet, the tip button goes through WalletConnect', async ({ app, screen }) => {
  await app.open(`/p#${await signedToken('creator')}`);
  await expect(screen.getByRole('heading', 'E2E creator')).toBeVisible();
  await expect(screen.getByRole('button', 'Tip 2 USDC')).toBeEnabled();
  await expect(screen.getByRole('button', 'use WalletConnect')).toBeHidden();
});

test('an announced wallet tips through wagmi up to the balance check', async ({ app, browser, screen }) => {
  await installWallet(browser, 'tipper');
  await app.open(`/p#${await signedToken('creator')}`);
  test.skip(await isPhone(browser), 'same at every size');
  await expect(screen.getByRole('button', 'use WalletConnect')).toBeVisible();
  await screen.getByRole('button', '5 donuts, 10 USDC').tap();
  const tip = screen.getByRole('button', 'Tip 10 USDC');
  await expect(tip).toBeEnabled();
  await tip.tap();
  await expect(screen.getByText(/Your wallet holds 0 USDC: not enough for this tip/)).toBeVisible();
});
