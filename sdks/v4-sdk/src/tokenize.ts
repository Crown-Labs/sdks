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
  bank: '0x5112831358bB8232244ADf02fe6b0Be5595832d1',
  positionManager: '0xe688A127b39799467C053D09FB96a556d0a64A6A',
  lens: '0x1091b2Efef0354A7D6c5e4fa306CAaf905cB5278',
  migrator: '0x27D77b9e68056C33d4C15A6D62AcFC8188f9784f',
  router: '0xF1676B01efA4A856c61706Aea84f61Cd09FE0017',
  universalRouter: '0x69355FaE9f3B90e2159BB81e381B8608b570c9dA',
  quoter: '0x3d4e9ca09ea5341a1E2E7f5e47233ee11F3E871d',
  tokens: [
    {
      underlying: USDC,
      tokenize: new Token(84532, '0xb8cF1B68127b62F7e130B2aeD8CDeC3bfCAb879F', 6, 'tUSDC'),
    },
    {
      underlying: USDT,
      tokenize: new Token(84532, '0x4a5d78a5870cBf7e95cF8D45f0D5503f86e1ECA4', 6, 'tUSDT'),
    },
    {
      underlying: WETH,
      tokenize: new Token(84532, '0x526905BA19cB9189D7cE163136C943851bAde877', 18, 'tWETH'),
    },
  ],
  // Share tokens have the asset's decimals plus six.
  strategies: [
    {
      vault: new Token(84532, '0xBe27107F5C49e83AA3441305098DBB8b67Fbb8EF', 12, 'kcETHHEDGE'),
      strategy: '0xBE685FD7Bd1e2802586B9f9Ba967aD9EcA2f758D',
      policy: 'downtrend-hedge',
      asset: USDC,
      market: WETH,
    },
    {
      vault: new Token(84532, '0xC1Ce0D0a9da0Ce7d30194E342DC8df3EB14aD3a1', 12, 'kcETHLONG'),
      strategy: '0x8d4F105Ee0F07B14C0aefc58310C299B69eD93C8',
      policy: 'trend-long',
      asset: USDC,
      market: WETH,
    },
    {
      vault: new Token(84532, '0x4D55CF2c5C2757104b7277f619824d6d3cc360Ce', 12, 'kcETHHOLD'),
      strategy: '0x83D1c151Cb457f9bb99C7c985a39D269640f7606',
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
