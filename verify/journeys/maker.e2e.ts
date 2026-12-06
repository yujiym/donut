import { describe, test } from '@e2e-dev/web';
import { expect } from 'e2e';
import { installWallet, isPhone, signedToken } from '../../e2e/wallet';

// Signing talks to the zERC20 testnet (registration, storage): allow 90 s.
describe('maker on /', () => {
  test('maker-steps: messages sit with Coins, and Customize page previews the tip page header as it is typed', async ({ app, screen }) => {
    await app.open('/');
    await expect(screen.getByRole('heading', 'Make your tip page and button')).toBeVisible();
    await expect(screen.getByRole('heading', 'Coins')).toBeVisible();
    await expect(screen.getByLabel('Take messages with tips (encrypted to you, on chain)')).toBeChecked();
    await expect(screen.getByLabel('Name')).toBeHidden();
    // Next waits for the token list from testnet: the capture shows the picker, not "Loading…".
    await expect(screen.getByRole('button', 'Next')).toBeEnabled({ timeout: 30_000 });
    await app.screenshot('maker-steps accepts');
    await screen.getByRole('button', 'Next').tap();
    await expect(screen.getByText('Who tippers see on your tip page', { exact: false })).toBeVisible();
    await screen.getByLabel('Name').fill('Verify creator');
    await screen.getByLabel('Bio').fill('Thanks for the donut');
    await expect(screen.getByLabel('Your tip page header').getByText('Verify creator')).toBeVisible();
    await expect(screen.getByLabel('Your tip page header').getByText('Thanks for the donut')).toBeVisible();
    await app.screenshot('maker-steps your page');
    await screen.getByRole('button', 'Next').tap();
    await expect(screen.getByText('How the button or inline form looks on your site', { exact: false })).toBeVisible();
    await expect(screen.getByRole('button', 'Edit Customize page')).toBeVisible();
    await app.screenshot('maker-steps your button');
  });

  test('maker-reauthorize: after a reload, signing again asks the wallet to allow this page instead of failing with 4100', async ({ app, browser, screen }) => {
    // Strict, as Rabby: a reconnect reads eth_accounts, but signing needs eth_requestAccounts on this page load.
    const account = await installWallet(browser, 'creator', { strict: true });
    await app.open('/');
    test.skip(await isPhone(browser), 'same at every size');
    for (let i = 0; i < 3; i++) await screen.getByRole('button', 'Next').tap();
    await screen.getByRole('button', 'Sign with your wallet').tap();
    await expect(screen.getByRole('heading', 'Your link and code')).toBeVisible({ timeout: 90_000 });

    await browser.reload(); // wagmi reconnects from storage: connected, but this page load has not asked
    await screen.getByRole('button', 'Edit Customize page').tap();
    await screen.getByLabel('Name').fill('Reauthorized creator');
    await screen.getByRole('button', 'Next').tap();
    await screen.getByRole('button', 'Next').tap();
    const before = account.signatures();
    await screen.getByRole('button', 'Sign with your wallet').tap();
    await expect(screen.getByRole('heading', 'Your link and code')).toBeVisible({ timeout: 90_000 });
    await expect(screen.getByText('not been authorized', { exact: false })).toBeHidden();
    expect(account.signatures()).toBeGreaterThan(before);
    await app.screenshot('maker-reauthorize signed again after reload');
  });

  test('maker-create: a creator names their button, signs, and gets the code, the link, and an editable page', async ({ app, browser, screen }) => {
    const account = await installWallet(browser, 'creator');
    await app.open('/');
    test.skip(await isPhone(browser), 'same at every size');
    await screen.getByRole('button', 'Next').tap(); // to Customize page
    await screen.getByLabel('Name').fill('Verify creator');
    await screen.getByRole('button', 'Next').tap(); // to Customize button
    await screen.getByRole('button', 'Next').tap(); // to Finalize
    await app.screenshot('maker-create before signing');
    await screen.getByRole('button', 'Sign with your wallet').tap();
    await expect(screen.getByRole('heading', 'Your link and code')).toBeVisible({ timeout: 90_000 });
    await expect(screen.getByText('<donut-button profile=', { exact: false })).toBeVisible();
    await app.screenshot('maker-create signed, code shown');

    // Side effect: the signed token is in the address bar, not on a server. Reopen it as a fresh visit.
    const token = await browser.evaluate(() => location.hash.slice(1));
    expect(token, 'token is one base64url string (payload and signature packed as binary)').toMatch(/^[\w-]{86,}$/);
    await app.open(`/#${token}`);
    await expect(screen.getByRole('heading', 'Your link and code')).toBeVisible();
    await expect(screen.getByRole('button', 'Sign with your wallet')).toBeHidden();
    await screen.getByRole('button', 'Edit Customize page').tap();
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
    await expect(screen.getByRole('heading', 'Your link and code')).toBeVisible();
    expect(await browser.evaluate(() => location.pathname + location.hash)).toBe(`/#${token}`);
    await app.screenshot('maker-legacy-url redirected to the maker');
  });

  // Not driven yet: listed so a run reports them as todo, not as verified.
  test.todo("maker-resign: changing a field after signing shows 'Sign again to put your changes in the link.'");
  test.todo("maker-no-wallet: with no wallet announced, step 4 defaults to the Passkey card; 'No browser wallet found' shows only after choosing Browser wallet");
  test.todo("maker-passkey: unreachable here, needs a WebAuthn authenticator with PRF");
});
