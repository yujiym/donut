import chainArbitrum from '../icons/chain-arbitrum.svg';
import chainBase from '../icons/chain-base.svg';
import chainBnb from '../icons/chain-bnb.svg';
import chainEthereum from '../icons/chain-ethereum.svg';
import chainPolygon from '../icons/chain-polygon.svg';
import tokenBnb from '../icons/token-bnb.svg';
import tokenEth from '../icons/token-eth.svg';
import tokenJpyc from '../icons/token-jpyc.svg';
import tokenPol from '../icons/token-pol.svg';
import tokenUsdc from '../icons/token-usdc.svg';

/** Icons by the asset a tipper pays in (`payingSymbol`). */
export const TOKEN_ICONS: Record<string, string> = { ETH: tokenEth, USDC: tokenUsdc, BNB: tokenBnb, POL: tokenPol, JPYC: tokenJpyc };

/** Icons by chain id: a testnet takes its mainnet's. */
export const CHAIN_ICONS: Record<string, string> = {
  '1': chainEthereum,
  '11155111': chainEthereum,
  '8453': chainBase,
  '84532': chainBase,
  '42161': chainArbitrum,
  '421614': chainArbitrum,
  '56': chainBnb,
  '97': chainBnb,
  '137': chainPolygon,
  '80002': chainPolygon,
};
