import { describe, test } from '@e2e-dev/web';
import { expect } from 'e2e';
import { isPhone, signedToken } from '../../e2e/wallet';

// A third-party host page is faked by a route; w.js and the iframe are the real ones.
const port = process.env.DONUT_VERIFY_PORT;
const HOST = `http://127.0.0.1:${port}/__host`;

describe('embeddable widget w.js', () => {
  test('widget-button: the button opens the payment dialog in an iframe and Esc closes it', async ({ browser, screen, app }) => {
    const token = await signedToken('creator');
    await browser.route(HOST, (r) =>
      r.fulfill({
        contentType: 'text/html',
        body: `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><h1>Host site</h1><script src="http://localhost:${port}/w.js" async></script><donut-button profile="${token}" label="Send a donut"></donut-button>`,
      }),
    );
    await browser.goto(HOST);
    await app.screenshot('widget-button on host page');
    await screen.getByRole('button', 'Send a donut').tap();
    const dialog = screen.getByRole('dialog');
    await expect(dialog).toBeVisible();
    const frame = browser.frameLocator('iframe[part="frame"]');
    await expect(frame.getByRole('button', '1 donut, 2 USDC')).toBeVisible();
    // No browser wallet in the iframe: the embed hands off to the tip page in a new tab.
    await expect(frame.getByRole('link', 'Open to tip with your wallet')).toBeVisible();
    await app.screenshot('widget-button dialog open with iframe');
    if (await isPhone(browser)) {
      const box = (await dialog.boundingBox())!;
      const height = await browser.evaluate(() => window.innerHeight);
      expect(Math.round(box.y + box.height), 'opens as a bottom sheet').toBe(height);
    }
    await browser.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await app.screenshot('widget-button closed by Esc');
  });

  test('widget-inline: <donut-widget> renders the tip form inline on the host page', async ({ browser, app }) => {
    const token = await signedToken('creator');
    await browser.route(HOST, (r) =>
      r.fulfill({
        contentType: 'text/html',
        body: `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><h1>Host site</h1><script src="http://localhost:${port}/w.js" async></script><donut-widget profile="${token}"></donut-widget>`,
      }),
    );
    await browser.goto(HOST);
    test.skip(await isPhone(browser), 'same at every size');
    await expect(browser.frameLocator('donut-widget iframe').getByRole('button', '1 donut, 2 USDC')).toBeVisible();
    await app.screenshot('widget-inline form rendered');
  });

  // Not driven yet: listed so a run reports them as todo, not as verified.
  test.todo("widget-style: button attributes and --donut-* CSS variables (attributes win); public/w.js is the source of truth");
});
