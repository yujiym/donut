import { describe, test } from '@e2e-dev/web';
import { expect } from 'e2e';
import { installWallet, isPhone, signedToken } from '../../e2e/wallet';
import { b64urlDecode, b64urlEncode } from '../../src/shared/profile';

// Proof: a screenshot after every user-visible state, under <evidence>/.
describe('tip page /p#<token>', () => {
  test('tip-verify: a link not signed by the account it pays is refused', async ({ app, browser, screen }) => {
    // A token is base64url(payload bytes + 64-byte signature): splice someone else's signature onto the creator's payload.
    const mine = b64urlDecode(await signedToken('creator'));
    const theirs = b64urlDecode(await signedToken('someone-else'));
    await app.open(`/p#${b64urlEncode(new Uint8Array([...mine.subarray(0, -64), ...theirs.subarray(-64)]))}`);
    test.skip(await isPhone(browser), 'same at every size');
    await expect(screen.getByText('This link was not signed by the account it pays', { exact: false })).toBeVisible();
    await app.screenshot('tip-verify forged link refused');
  });

  test('tip-no-wallet: without a browser wallet the tip button goes through WalletConnect', async ({ app, browser, screen }) => {
    await app.open(`/p#${await signedToken('creator')}`);
    test.skip(await isPhone(browser), 'same at every size');
    await expect(screen.getByRole('heading', 'E2E creator')).toBeVisible();
    await expect(screen.getByRole('heading', 'Buy E2E creator a donut')).toBeVisible();
    await expect(screen.getByRole('button', 'Tip 2 USDC')).toBeEnabled();
    await expect(screen.getByRole('button', 'WalletConnect')).toBeHidden();
    await app.screenshot('tip-no-wallet creator shown, WalletConnect tip button');
  });

  test('tip-send: an announced wallet tips 5 donuts (10 USDC) up to the balance check', async ({ app, browser, screen }) => {
    const tipper = await installWallet(browser, 'tipper');
    await app.open(`/p#${await signedToken('creator')}`);
    test.skip(await isPhone(browser), 'same at every size');
    await expect(screen.getByRole('button', 'Tip 2 USDC')).toBeEnabled(); // default: 1 donut
    await expect(screen.getByRole('button', 'WalletConnect')).toBeVisible();
    await screen.getByRole('button', '5 donuts, 10 USDC').tap();
    const tip = screen.getByRole('button', 'Tip 10 USDC');
    await expect(tip).toBeEnabled();
    await app.screenshot(`tip-send before tap, wallet ${tipper.address.slice(0, 8)}`);
    await tip.tap();
    await expect(screen.getByText(/Your wallet holds 0 USDC: not enough for this tip/)).toBeVisible();
    await app.screenshot('tip-send balance check refused');
  });

  test('tip-coin-change: picking another coin clears the last balance error', async ({ app, browser, screen }) => {
    await installWallet(browser, 'tipper');
    await app.open(`/p#${await signedToken('creator', '', ['11155111:zUSDC', '84532:zUSDC'])}`);
    test.skip(await isPhone(browser), 'same at every size');
    await expect(screen.getByRole('button', 'Tip 2 USDC')).toBeEnabled();
    await screen.getByRole('button', 'Tip 2 USDC').tap();
    const refused = screen.getByText(/Your wallet holds 0 USDC: not enough for this tip/);
    await expect(refused).toBeVisible();
    await app.screenshot('tip-coin-change Sepolia refused');
    await browser.evaluate(() => {
      const select = document.querySelector('select')!;
      select.value = '84532:zUSDC';
      select.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await expect(refused).toBeHidden();
    await app.screenshot('tip-coin-change Base Sepolia picked, error gone');
  });

  // Not driven yet: listed so a run reports them as todo, not as verified.
  test.todo("tip-amount: a non-donut amount in 'Amount in USDC' shows the unusual-amount warning");
  test.todo("tip-message: signedToken('creator', <msgKey>) shows 'Message (optional)'; no form has a name field");
  test.todo("tip-paid: unreachable here, the test keys hold 0 USDC and the test wallet refuses eth_sendTransaction: report the thank-you card as unverified");
});
