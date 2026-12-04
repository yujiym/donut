import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from 'preact';
import { WagmiProvider } from 'wagmi';
import { wagmiConfig } from './lib/eth';
import './styles.css';
import { Dashboard } from './pages/Dashboard';
import { Embed } from './pages/Embed';
import { Landing } from './pages/Landing';
import { TipPage } from './pages/TipPage';

// Every page that shows a creator reads them from the URL's fragment (`#<token>`), which the server never sees.
function route() {
  const path = location.pathname.replace(/\/+$/, '') || '/';
  if (path === '/p') return <TipPage />;
  if (path === '/embed') return <Embed />;
  if (path === '/widget') {
    // The builder moved to the top page, which opens a link from its fragment the same way.
    location.replace(`/${location.hash}`);
    return null;
  }
  if (path === '/dashboard') {
    document.title = 'Dashboard — donut';
    return <Dashboard />;
  }
  return <Landing />;
}

const queryClient = new QueryClient();

render(
  <WagmiProvider config={wagmiConfig}>
    <QueryClientProvider client={queryClient}>{route()}</QueryClientProvider>
  </WagmiProvider>,
  document.getElementById('root')!,
);
