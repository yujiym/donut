import { describe, test } from '@e2e-dev/web';
import { expect } from 'e2e';
import { installWallet, isPhone, signedToken } from '../../../../e2e/wallet';

// Feature map: features/tip-page.md. Proof: a screenshot after every user-visible state, under <evidence>/.
describe('tip page /p#<token>', () => {
  test('tip-verify: a link not signed by the account it pays is refused', async ({ app, browser, screen }) => {
    const [payload] = (await signedToken('creator')).split('.');
    const otherSignature = (await signedToken('someone-else')).split('.')[1];
    await app.open(`/p#${payload}.${otherSignature}`);
    test.skip(await isPhone(browser), 'same at every size');
    await expect(screen.getByText('This link was not signed by the account it pays', { exact: false })).toBeVisible();
    await app.screenshot('tip-verify forged link refused');
  });

  test('tip-no-wallet: without a browser wallet the page shows the creator and says how to tip', async ({ app, browser, screen }) => {
    await app.open(`/p#${await signedToken('creator')}`);
    test.skip(await isPhone(browser), 'same at every size');
    await expect(screen.getByText('E2E creator')).toBeVisible();
    await expect(screen.getByText('Open this page in a browser with a wallet', { exact: false })).toBeVisible();
    await app.screenshot('tip-no-wallet creator shown, wallet hint');
  });

  test('tip-send: an announced wallet tips 1 USDC up to the balance check', async ({ app, browser, screen }) => {
    const tipper = await installWallet(browser, 'tipper');
    await app.open(`/p#${await signedToken('creator')}`);
    test.skip(await isPhone(browser), 'same at every size');
    const tip = screen.getByRole('button', 'Tip 1 USDC');
    await expect(tip).toBeEnabled();
    await app.screenshot(`tip-send before tap, wallet ${tipper.address.slice(0, 8)}`);
    await tip.tap();
    await expect(screen.getByText(/Your wallet holds 0 USDC: not enough for this tip/)).toBeVisible();
    await app.screenshot('tip-send balance check refused');
  });
});
