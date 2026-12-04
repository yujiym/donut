import { cloudflare } from '@cloudflare/vite-plugin';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';
import { siteFor } from './sites.ts';

export default defineConfig(({ mode }) => ({
  plugins: [
    tailwindcss(),
    cloudflare(),
    // Link previews need absolute URLs: `%SITE_ORIGIN%` in index.html becomes the site this mode deploys to.
    { name: 'site-origin', transformIndexHtml: (html) => html.replaceAll('%SITE_ORIGIN%', `https://${siteFor(mode).domain}`) },
  ],
  // Our components are written for Preact. wagmi and react-query import `react`: they get Preact's compat layer.
  resolve: {
    alias: [
      { find: /^react$/, replacement: 'preact/compat' },
      { find: /^react-dom$/, replacement: 'preact/compat' },
      { find: /^react-dom\/client$/, replacement: 'preact/compat/client' },
      { find: /^react\/jsx-runtime$/, replacement: 'preact/jsx-runtime' },
    ],
  },
  oxc: { jsx: { runtime: 'automatic', importSource: 'preact' } },
  // The SDK loads its wasm and burn-address worker by `new URL(..., import.meta.url)`: keep it out of the pre-bundle.
  // Its storage SDK is pre-bundled whole, so the noble v1 that @icp-sdk/vetkeys pulls in stays apart from our noble v2.
  optimizeDeps: {
    exclude: ['@zerc20/wallet-sdk'],
    include: ['@zerc20/wallet-sdk > @zerc20/storage-sdk', '@zerc20/wallet-sdk > snarkjs'],
  },
  worker: { format: 'es' },
  build: { target: 'es2023' },
}));
