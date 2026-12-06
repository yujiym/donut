import { describe, test } from '@e2e-dev/web';
import { expect } from 'e2e';
import { installWallet, isPhone } from '../../e2e/wallet';

// Connecting signs once (seedFromSignature) and syncs from the zERC20 testnet.
describe('dashboard', () => {
  test('dashboard-open: connecting the creator wallet opens the empty account: Received and Messages, no Withdraw', async ({ app, browser, screen }) => {
    await installWallet(browser, 'creator');
    await app.open('/dashboard');
    test.skip(await isPhone(browser), 'same at every size');
    await app.screenshot('dashboard-open before connect');
    await screen.getByRole('button', 'Connect wallet').tap();
    await expect(screen.getByRole('heading', 'Received')).toBeVisible({ timeout: 90_000 });
    await expect(screen.getByText('Nothing yet. Tips show here', { exact: false })).toBeVisible();
    await expect(screen.getByRole('heading', 'Messages')).toBeVisible();
    await expect(screen.getByText('No messages yet.')).toBeVisible();
    // Withdraw opens from a balance row, and rows need a spendable balance; the test keys never hold one.
    await expect(screen.getByRole('button', 'Withdraw')).toBeHidden();
    await app.screenshot('dashboard-open connected');
  });

  test('dashboard-account: the account menu shows the zERC20 ID and signs out [same at every size]', async ({ app, browser, screen }) => {
    const account = await installWallet(browser, 'creator');
    await app.open('/dashboard');
    test.skip(await isPhone(browser), 'same at every size');
    await screen.getByRole('button', 'Connect wallet').tap();
    await expect(screen.getByRole('heading', 'Received')).toBeVisible({ timeout: 90_000 });
    await screen.getByRole('button', `Account ${account.address}`).tap();
    await expect(screen.getByText('zERC20 ID zerc20id', { exact: false })).toBeVisible();
    await app.screenshot('dashboard-account menu');
    await screen.getByRole('button', 'Sign out').tap();
    await expect(screen.getByRole('heading', 'Open your dashboard')).toBeVisible();
    await app.screenshot('dashboard-account signed out');
  });

  test('dashboard-remember: a reload reopens the account without a signature, until Sign out [same at every size]', async ({ app, browser, screen }) => {
    const account = await installWallet(browser, 'creator');
    await app.open('/dashboard');
    test.skip(await isPhone(browser), 'same at every size');
    await screen.getByRole('button', 'Connect wallet').tap();
    await expect(screen.getByRole('heading', 'Received')).toBeVisible({ timeout: 90_000 });
    const signed = account.signatures();
    expect(signed).toBeGreaterThan(0);
    await app.screenshot('dashboard-remember connected');

    await browser.reload();
    // Until it knows the account reopens, a spinner shows instead of the connect screen.
    await expect(screen.getByRole('status', 'Loading')).toBeVisible();
    await expect(screen.getByRole('heading', 'Open your dashboard')).toBeHidden();
    await app.screenshot('dashboard-remember reloading');
    await expect(screen.getByRole('heading', 'Received')).toBeVisible({ timeout: 90_000 });
    await expect(screen.getByRole('heading', 'Open your dashboard')).toBeHidden();
    expect(account.signatures()).toBe(signed);
    await app.screenshot('dashboard-remember reloaded');

    await screen.getByRole('button', `Account ${account.address}`).tap();
    await screen.getByRole('button', 'Sign out').tap();
    await expect(screen.getByRole('heading', 'Open your dashboard')).toBeVisible();
    await browser.reload();
    await expect(screen.getByRole('button', 'Connect wallet')).toBeVisible({ timeout: 30_000 });
    await expect(screen.getByRole('heading', 'Received')).toBeHidden();
    await app.screenshot('dashboard-remember signed out and reloaded');
  });

  test('dashboard-footer: How it works leads to that section of the top page', async ({ app, browser, screen }) => {
    await app.open('/dashboard');
    await app.screenshot('dashboard-footer before');
    await screen.getByRole('link', 'How it works').tap();
    await expect(screen.getByRole('heading', 'How it works')).toBeInViewport();
    await expect(screen.getByText('not a valid donut link', { exact: false })).toBeHidden();
    await app.screenshot('dashboard-footer how it works');
  });

  // Not driven yet: listed so a run reports them as todo, not as verified.
  test.todo("dashboard-passkey: unreachable here, needs a WebAuthn authenticator with PRF");
  test.todo("dashboard-phrase: unreachable without a phrase from dashboard-passkey");
  test.todo("dashboard-received: unreachable here, needs a real tip from a funded tipper and 10 to 20 min of screening: report as unverified");
  test.todo("dashboard-withdraw: unreachable here for the same reason; Withdraw shows only on a row with a spendable balance");
});
