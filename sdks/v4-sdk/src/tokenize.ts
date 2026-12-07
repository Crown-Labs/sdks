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
}

/** Current Kittycorn deployment. Legacy rebasing deployments are intentionally unsupported. */
export const KITTYCORN_BASE_SEPOLIA: KittycornDeployment = {
  chainId: ChainId.BASE_SEPOLIA,
  bank: '0x8Cf7f40D360a0dba7895365d3a63e16C20991c76',
  positionManager: '0x8D704704c749C2E3C42a0ffAE7c8Cb07fD8D3887',
  lens: '0x989bA19363abF69F4AabB1e7dBd7DC389743C965',
  migrator: '0x1397FF278D7f21F836018Fb5853579911E08B2b5',
  router: '0x7e1Db7803379744b3c452630daDAD3D513A54f96',
  universalRouter: '0xeD64CADdf2A3Db80e519F61590511bF22e2fBCb0',
  quoter: '0x6432A625FD92cdEDD1021e2354a59d0d89A5c86C',
  tokens: [
    {
      underlying: new Token(84532, '0xba50Cd2A20f6DA35D788639E581bca8d0B5d4D5f', 6, 'USDC'),
      tokenize: new Token(84532, '0x752b93A7E89aB4B20bfC99B0d914546849A1D67c', 6, 'tUSDC'),
    },
    {
      underlying: new Token(84532, '0x0a215D8ba66387DCA84B284D18c3B4ec3de6E54a', 6, 'USDT'),
      tokenize: new Token(84532, '0x097900840f7884055c0A3C33dA0eAf0a03d706a2', 6, 'tUSDT'),
    },
    {
      underlying: new Token(84532, '0x4200000000000000000000000000000000000006', 18, 'WETH'),
      tokenize: new Token(84532, '0xBe211B055b1B6bde8cf12b1f6bBaC940ECe8aFD6', 18, 'tWETH'),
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
