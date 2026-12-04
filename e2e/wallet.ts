import type { Browser } from '@e2e-dev/web';
import { type Hex, createPublicClient, http, keccak256, toHex } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { baseSepolia } from 'viem/chains';
import { encodePayload, makeToken, profileMessage } from '../src/shared/profile';

/** A fixed test key per role, so the zERC20 testnet registration is made once and reused. It never holds funds. */
export const testAccount = (role: string) => privateKeyToAccount(keccak256(toHex(`donut-e2e/${role}`)));

/** The page's wallet calls reach this test through a route: the page posts `{ method, params }` here. */
const BRIDGE = '**/__e2e/wallet';

/** A browser wallet for the page, announced by EIP-6963 like a real extension. It signs with `role`'s test key and
 * forwards reads to Base Sepolia; it refuses to send transactions. Call before `app.open`. `strict` gates signing on
 * `eth_requestAccounts` per page load, as Rabby does for a page it has not been connected to. */
export async function installWallet(browser: Browser, role: string, opts: { strict?: boolean } = {}) {
  const account = testAccount(role);
  const rpc = createPublicClient({ chain: baseSepolia, transport: http() });
  let chainId: number = baseSepolia.id;
  let signatures = 0;

  async function answer(method: string, params: unknown[]): Promise<unknown> {
    switch (method) {
      case 'eth_requestAccounts':
      case 'eth_accounts':
        return [account.address];
      case 'eth_chainId':
        return toHex(chainId);
      case 'wallet_switchEthereumChain':
        chainId = Number((params[0] as { chainId: Hex }).chainId);
        return null;
      case 'wallet_addEthereumChain':
      case 'wallet_requestPermissions':
        return null;
      case 'personal_sign':
        signatures++;
        return account.signMessage({ message: { raw: params[0] as Hex } });
      case 'eth_sendTransaction':
        throw Object.assign(new Error('User rejected the request.'), { code: 4001 });
      default:
        return rpc.request({ method: method as never, params: params as never });
    }
  }

  await browser.route({ method: 'POST', url: BRIDGE }, async (route) => {
    const { method, params } = JSON.parse(route.request.postData ?? '{}') as { method: string; params?: unknown[] };
    try {
      await route.fulfill({ json: { result: (await answer(method, params ?? [])) as never } });
    } catch (e) {
      const err = e as { code?: number; message?: string };
      await route.fulfill({ json: { error: { code: err.code ?? -32603, message: err.message ?? String(e) } } });
    }
  });

  // `strict`: like Rabby, it answers `eth_accounts` for a page it knows, but signs only after this page load asked
  // `eth_requestAccounts`; before that, signing and switching chains fail with 4100.
  await browser.addInitScript(({ strict }: { strict: boolean }) => {
    const listeners: Record<string, ((x: unknown) => void)[]> = {};
    let authorized = !strict;
    const gated = ['personal_sign', 'eth_sendTransaction', 'wallet_switchEthereumChain', 'eth_signTypedData_v4'];
    const provider = {
      async request({ method, params }: { method: string; params?: unknown[] }) {
        if (method === 'eth_requestAccounts') authorized = true;
        if (!authorized && gated.includes(method))
          throw Object.assign(new Error('The requested method and/or account has not been authorized by the user.'), { code: 4100 });
        const r = await fetch('/__e2e/wallet', { method: 'POST', body: JSON.stringify({ method, params }) });
        const { result, error } = await r.json();
        if (error) throw Object.assign(new Error(error.message), { code: error.code });
        if (method === 'wallet_switchEthereumChain')
          for (const l of listeners.chainChanged ?? []) l((params![0] as { chainId: string }).chainId);
        return result;
      },
      on(event: string, fn: (x: unknown) => void) {
        (listeners[event] ??= []).push(fn);
      },
      removeListener(event: string, fn: (x: unknown) => void) {
        listeners[event] = (listeners[event] ?? []).filter((f) => f !== fn);
      },
    };
    const info = {
      uuid: '00000000-0000-4000-8000-00000000e2e0',
      name: 'E2E Wallet',
      rdns: 'sh.0x7.donut.e2e',
      icon: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg"/>',
    };
    const announce = () =>
      window.dispatchEvent(new CustomEvent('eip6963:announceProvider', { detail: Object.freeze({ info, provider }) }));
    window.addEventListener('eip6963:requestProvider', announce);
    announce();
  }, { strict: !!opts.strict });
  /** `signatures()`: how many messages the page asked this wallet to sign so far. */
  return Object.assign(account, { signatures: () => signatures });
}

/** A link signed by `role`'s test key, as the dashboard would make it. */
export async function signedToken(role: string, msgKey = '', tokens = ['84532:zUSDC']): Promise<string> {
  const account = testAccount(role);
  const payload = encodePayload({
    address: account.address,
    name: 'E2E creator',
    bio: '',
    avatarUrl: '',
    tokens,
    msgKey,
  });
  return makeToken(payload, await account.signMessage({ message: profileMessage(payload) }));
}

/** Whether the target is the phone-sized one: flows that are the same at every size run on the desktop target only. */
export const isPhone = async (browser: Browser) => (await browser.evaluate(() => window.innerWidth)) < 480;
