import { describe, test } from '@e2e-dev/web';
import { expect } from 'e2e';
import { installWallet, isPhone, signedToken } from '../../../../e2e/wallet';

// Feature map: features/maker.md. Signing talks to the zERC20 testnet (registration, storage): allow 90 s.
describe('maker on /', () => {
  test('maker-create: a creator names their button, signs, and gets the code, the link, and an editable page', async ({ app, browser, screen }) => {
    const account = await installWallet(browser, 'creator');
    await app.open('/');
    test.skip(await isPhone(browser), 'same at every size');
    await screen.getByText('More: name', { exact: false }).tap();
    await screen.getByLabel('Name').fill('Verify creator');
    await screen.getByRole('button', 'Next').tap(); // to Look
    await screen.getByRole('button', 'Next').tap(); // to Sign
    await app.screenshot('maker-create before signing');
    await screen.getByRole('button', 'Sign with your wallet').tap();
    await expect(screen.getByRole('heading', 'Your button')).toBeVisible({ timeout: 90_000 });
    await expect(screen.getByText('<donut-button profile=', { exact: false })).toBeVisible();
    await app.screenshot('maker-create signed, code shown');

    // Side effect: the signed token is in the address bar, not on a server. Reopen it as a fresh visit.
    const token = await browser.evaluate(() => location.hash.slice(1));
    expect(token, 'token is one base64url string (payload and signature packed as binary)').toMatch(/^[\w-]{86,}$/);
    await app.open(`/#${token}`);
    await expect(screen.getByRole('heading', 'Your button')).toBeVisible();
    await expect(screen.getByRole('button', 'Sign with your wallet')).toBeHidden();
    await screen.getByRole('button', 'Edit Accepts').tap();
    await expect(screen.getByLabel('Name')).toHaveValue('Verify creator');
    await app.screenshot('maker-reopen prefilled from link');

    await app.open(`/p#${token}`);
    await expect(screen.getByText('Verify creator')).toBeVisible();
    await expect(screen.getByText(`Signed by ${account.address.slice(0, 6)}`, { exact: false })).toBeVisible();
    await app.screenshot('maker-link tip page of the new link');
  });

  test('maker-legacy-url: the old builder URL /widget#<token> redirects to /#<token>', async ({ app, browser, screen }) => {
    const token = await signedToken('creator');
    await app.open(`/widget#${token}`);
    test.skip(await isPhone(browser), 'same at every size');
    await expect(screen.getByRole('heading', 'Your button')).toBeVisible();
    expect(await browser.evaluate(() => location.pathname + location.hash)).toBe(`/#${token}`);
    await app.screenshot('maker-legacy-url redirected to the maker');
  });
});
