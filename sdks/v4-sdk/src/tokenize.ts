import { ChainId, Currency, Token } from '@kittycorn-labs/sdk-core'
import { Pool } from './entities/pool'

export interface KittycornTokenizePair {
  underlying: Token
  tokenize: Token
}

export interface KittycornDeployment {
  chainId: ChainId
  bank: string
  /** KittycornPositionManager, the Permit2 spender for liquidity actions. Not the upstream v4 PositionManager. */
  positionManager: string
  /** KittycornLens: quoteIncrease, quoteDecrease and getUncollectedFees in underlying units. */
  lens: string
  /** KittycornMigrator: moves Uniswap V2/V3 liquidity into a Kittycorn position. */
  migrator: string
  /** KittycornRouter, the V4 action router that converts Tokenize hops. */
  router: string
  /** Universal Router that funds the action router through Permit2 or native ETH. */
  universalRouter: string
  quoter: string
  tokens: KittycornTokenizePair[]
  /** Keeper-managed strategy vaults. Nothing on chain lists them, so this is the list applications trust. */
  strategies: KittycornStrategyVault[]
}

export type KittycornStrategyPolicy = 'downtrend-hedge' | 'trend-long' | 'hold'

export interface KittycornStrategyVault {
  /** Vault share token: ERC-4626 deposits with ERC-7540 asynchronous redemption. */
  vault: Token
  /** Strategy account that holds the vault's Bank position. */
  strategy: string
  policy: KittycornStrategyPolicy
  /** Deposit asset. */
  asset: Token
  /** Exposure (market) token. */
  market: Token
}

const USDC = new Token(84532, '0xba50Cd2A20f6DA35D788639E581bca8d0B5d4D5f', 6, 'USDC')
const USDT = new Token(84532, '0x0a215D8ba66387DCA84B284D18c3B4ec3de6E54a', 6, 'USDT')
const WETH = new Token(84532, '0x4200000000000000000000000000000000000006', 18, 'WETH')

/** Current Kittycorn deployment. Legacy rebasing deployments are intentionally unsupported. */
export const KITTYCORN_BASE_SEPOLIA: KittycornDeployment = {
  chainId: ChainId.BASE_SEPOLIA,
  bank: '0x9624C5BEfd2F649805E279b152e21985590c1A47',
  positionManager: '0x0a10BaE30c75eD4F7AFf26cCE5f0e9a98859ce95',
  lens: '0xe85911F75003f455884B62D3ca4c096735b99bC5',
  migrator: '0x15d62bbFCc9ca383EdAee31960F37aDe26eD894F',
  router: '0xc2C8D42bf3dd5A61f1655767dcf8809b0f2351B0',
  universalRouter: '0x3596DDc8B76B679F876b77Fb3323EBc6917e5ddc',
  quoter: '0xe1218f27deD25B7C60C043102F8E6574a2Da24DC',
  tokens: [
    {
      underlying: USDC,
      tokenize: new Token(84532, '0x952E7D89639433d0Ba55Eb6691a40dA24E50fB80', 6, 'tUSDC'),
    },
    {
      underlying: USDT,
      tokenize: new Token(84532, '0x2aDeB1dc04A1E764A79Dac93012156B4a5932d5D', 6, 'tUSDT'),
    },
    {
      underlying: WETH,
      tokenize: new Token(84532, '0x51d038233600bF873533893fDcdce08FabCCC627', 18, 'tWETH'),
    },
  ],
  // Share tokens have the asset's decimals plus six.
  strategies: [
    {
      vault: new Token(84532, '0xA747A288a0DEebCfd074d9Fb1DfC337D06088312', 12, 'kcETHHEDGE'),
      strategy: '0x392f0b23DDd32373DC81977Dd19Cd8E82208ee0f',
      policy: 'downtrend-hedge',
      asset: USDC,
      market: WETH,
    },
    {
      vault: new Token(84532, '0x9c9cc055F0A176aa4bf4Ae74736c25e152aDf0eb', 12, 'kcETHLONG'),
      strategy: '0x7C16fcfBb2998365Fc8fCFb1DA31A415Dd6854b6',
      policy: 'trend-long',
      asset: USDC,
      market: WETH,
    },
    {
      vault: new Token(84532, '0xC1D57B09428f17234e0436806e71BC9966010EE0', 12, 'kcETHHOLD'),
      strategy: '0x7ef763F74F53C893267Db0cAb35eCE4b2E58Dc0e',
      policy: 'hold',
      asset: USDT,
      market: WETH,
    },
  ],
}

/** Adding a chain is one entry here. */
export const KITTYCORN_DEPLOYMENTS: { [chainId: number]: KittycornDeployment } = {
  [KITTYCORN_BASE_SEPOLIA.chainId]: KITTYCORN_BASE_SEPOLIA,
}

export function getKittycornDeployment(chainId: number): KittycornDeployment | undefined {
  return KITTYCORN_DEPLOYMENTS[chainId]
}

function findPair(
  chainId: number,
  token: Pick<Token, 'address'>,
  side: keyof KittycornTokenizePair
): KittycornTokenizePair | undefined {
  if (!token.address) return undefined
  const address = token.address.toLowerCase()
  return getKittycornDeployment(chainId)?.tokens.find((pair) => pair[side].address.toLowerCase() === address)
}

export function getSupportUnderlyingByTokenize(chainId: number, token: Pick<Token, 'address'>): Token | undefined {
  return findPair(chainId, token, 'tokenize')?.underlying
}

export function getSupportTokenizeByUnderlying(chainId: number, token: Pick<Token, 'address'>): Token | undefined {
  return findPair(chainId, token, 'underlying')?.tokenize
}

/** The registered strategy vault whose share token has this address, if any. */
export function getStrategyVault(chainId: number, vault: string): KittycornStrategyVault | undefined {
  if (!vault) return undefined
  const address = vault.toLowerCase()
  return getKittycornDeployment(chainId)?.strategies.find((s) => s.vault.address.toLowerCase() === address)
}

/** Conversion edges connect actual underlying/share currencies; they are not AMM liquidity. */
export function getTokenizePairs(chainId: number): [Currency, Currency, number, number, string][] {
  const tokens = getKittycornDeployment(chainId)?.tokens ?? []
  return tokens.map((t) => [t.underlying, t.tokenize, 0, 1, '0x0000000000000000000000000000000000000000'])
}

/** Recognize only registered conversion edges, never arbitrary pools containing a tToken. */
export function isTokenizeConversion(pool: Pool): boolean {
  return getTokenizePairs(pool.chainId).some(
    ([a, b, fee, spacing, hooks]) =>
      pool.fee === fee &&
      pool.tickSpacing === spacing &&
      pool.hooks.toLowerCase() === hooks &&
      ((pool.currency0.equals(a) && pool.currency1.equals(b)) || (pool.currency0.equals(b) && pool.currency1.equals(a)))
  )
}
