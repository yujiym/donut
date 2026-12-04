import { test } from '@e2e-dev/web';
import { expect } from 'e2e';
import { hexToBytes, keccak256, stringToHex } from 'viem';
import { recoveryPhrase } from '../src/client/lib/passkey';
import { installWallet, isPhone } from './wallet';

test('a creator makes their button on the top page, signs, and gets the code and link', async ({ app, browser, screen }) => {
  const account = await installWallet(browser, 'creator');
  await app.open('/');
  test.skip(await isPhone(browser), 'same at every size');
  await screen.getByRole('button', 'Next').tap(); // to Customize page
  await screen.getByLabel('Name').fill('E2E creator');
  await screen.getByRole('button', 'Next').tap(); // to Customize button
  await screen.getByRole('button', 'Next').tap(); // to Finalize
  await screen.getByRole('button', 'Sign with your wallet').tap();
  await expect(screen.getByRole('heading', 'Your link and code')).toBeVisible({ timeout: 90_000 });
  await expect(screen.getByText('<donut-button profile=', { exact: false })).toBeVisible();

  // The address bar holds the link: reopening it shows the same page at its code, with nothing left to sign.
  const token = await browser.evaluate(() => location.hash.slice(1));
  await app.open(`/#${token}`);
  await expect(screen.getByRole('heading', 'Your link and code')).toBeVisible();
  await expect(screen.getByRole('button', 'Sign with your wallet')).toBeHidden();
  await screen.getByRole('button', 'Edit Customize page').tap();
  await expect(screen.getByLabel('Name')).toHaveValue('E2E creator');

  await app.open(`/p#${token}`);
  await expect(screen.getByText('E2E creator')).toBeVisible();
  await expect(screen.getByText(`signed by ${account.address.slice(0, 6)}`, { exact: false })).toBeVisible();
});

test('the dashboard opens the creator account', async ({ app, browser, screen }) => {
  await installWallet(browser, 'creator');
  await app.open('/dashboard');
  test.skip(await isPhone(browser), 'same at every size');
  await screen.getByRole('button', 'Connect wallet').tap();
  await expect(screen.getByRole('heading', 'Received')).toBeVisible({ timeout: 90_000 });
});

test('a creator can choose a passkey instead of a browser wallet', async ({ app, screen }) => {
  await app.open('/');
  await screen.getByRole('button', 'Next').tap();
  await screen.getByRole('button', 'Next').tap();
  await screen.getByRole('button', 'Next').tap();
  await screen.getByRole('button', 'Passkey').tap();
  await expect(screen.getByRole('button', 'Sign with passkey')).toBeVisible();
  await expect(screen.getByRole('button', 'Sign with your wallet')).toBeHidden();
  await app.open('/dashboard');
  await screen.getByRole('button', 'Passkey').tap();
  await expect(screen.getByRole('button', 'Open with passkey')).toBeVisible();
});

test('a recovery phrase opens a passkey account without the passkey', async ({ app, browser, screen }) => {
  // A fixed phrase for this test only, so every run opens (and registers) one testnet account, not a new one.
  const phrase = recoveryPhrase(hexToBytes(keccak256(stringToHex('donut-e2e-recovery-phrase'))));
  await app.open('/dashboard');
  test.skip(await isPhone(browser), 'same at every size');
  await screen.getByRole('button', 'Passkey').tap();
  await screen.getByRole('button', 'Use recovery phrase').tap();
  await screen.getByLabel('Recovery phrase').fill(phrase);
  await screen.getByRole('button', 'Open with recovery phrase').tap();
  await expect(screen.getByRole('heading', 'Received')).toBeVisible({ timeout: 90_000 });
  // It already has its words: the backup is for passkey sessions only.
  await expect(screen.getByRole('heading', 'Recovery phrase')).toBeHidden();
});

// @e2e-dev/web 0.17.2's Browser fixture exposes no CDP session API.
// The real PRF ceremony needs WebAuthn.enable/addVirtualAuthenticator(hasPrf: true),
// so it is not simulated by replacing navigator.credentials in a browser test.
