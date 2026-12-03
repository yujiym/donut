import { test } from '@e2e-dev/web';
import { expect } from 'e2e';
import { isPhone, signedToken } from './wallet';

const HOST = 'http://127.0.0.1:5173/__host';

test('the button opens the payment dialog in an iframe and Esc closes it', async ({ browser, screen }) => {
  const token = await signedToken('creator');
  await browser.route(HOST, (r) =>
    r.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><meta name="viewport" content="width=device-width"><script src="http://localhost:5173/w.js" async></script><donut-button profile="${token}" label="Send a donut"></donut-button>`,
    }),
  );
  await browser.goto(HOST);
  await screen.getByRole('button', 'Send a donut').tap();
  const dialog = screen.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(browser.frameLocator('iframe[part="frame"]').getByRole('button', '1 USDC')).toBeVisible();
  if (await isPhone(browser)) {
    const box = (await dialog.boundingBox())!;
    const height = await browser.evaluate(() => window.innerHeight);
    expect(Math.round(box.y + box.height), 'opens as a bottom sheet').toBe(height);
  }
  await browser.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});
