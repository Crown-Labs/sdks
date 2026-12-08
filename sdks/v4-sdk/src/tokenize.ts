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
  bank: '0x9624C5BEfd2F649805E279b152e21985590c1A47',
  positionManager: '0x0a10BaE30c75eD4F7AFf26cCE5f0e9a98859ce95',
  lens: '0xe85911F75003f455884B62D3ca4c096735b99bC5',
  migrator: '0x15d62bbFCc9ca383EdAee31960F37aDe26eD894F',
  router: '0xc2C8D42bf3dd5A61f1655767dcf8809b0f2351B0',
  universalRouter: '0x3596DDc8B76B679F876b77Fb3323EBc6917e5ddc',
  quoter: '0xe1218f27deD25B7C60C043102F8E6574a2Da24DC',
  tokens: [
    {
      underlying: new Token(84532, '0xba50Cd2A20f6DA35D788639E581bca8d0B5d4D5f', 6, 'USDC'),
      tokenize: new Token(84532, '0x952E7D89639433d0Ba55Eb6691a40dA24E50fB80', 6, 'tUSDC'),
    },
    {
      underlying: new Token(84532, '0x0a215D8ba66387DCA84B284D18c3B4ec3de6E54a', 6, 'USDT'),
      tokenize: new Token(84532, '0x2aDeB1dc04A1E764A79Dac93012156B4a5932d5D', 6, 'tUSDT'),
    },
    {
      underlying: new Token(84532, '0x4200000000000000000000000000000000000006', 18, 'WETH'),
      tokenize: new Token(84532, '0x51d038233600bF873533893fDcdce08FabCCC627', 18, 'tWETH'),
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
