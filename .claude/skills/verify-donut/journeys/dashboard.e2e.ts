import { describe, test } from '@e2e-dev/web';
import { expect } from 'e2e';
import { installWallet, isPhone } from '../../../../e2e/wallet';

// Feature map: features/dashboard.md. Connecting signs once (seedFromSignature) and syncs from the zERC20 testnet.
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
    // Withdraw renders only with a spendable balance; the test keys never hold one (features/dashboard.md, Gotchas).
    await expect(screen.getByRole('heading', 'Withdraw')).toBeHidden();
    await app.screenshot('dashboard-open connected');
  });
});
