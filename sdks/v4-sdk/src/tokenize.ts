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
  /**
   * Pool currencies that have no Tokenize vault, such as a token without an oracle. They trade as themselves: no
   * conversion at either end of a route.
   */
  poolTokens?: Token[]
  /** Keeper-managed strategy vaults. Nothing on chain lists them, so this is the list applications trust. */
  strategies: KittycornStrategyVault[]
}

export type KittycornStrategyPolicy = 'downtrend-hedge' | 'trend-long' | 'hold' | 'single-collateral-hedge'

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
  bank: '0x1c9aB81d9794af36Bb6Da634ff8524f4EA7445F6',
  positionManager: '0xF1b7355Ac76c6f4f478289dFC90679f5eAAa95A7',
  lens: '0xc3534c5d833538347E627CA3807D9cfC3215571A',
  migrator: '0x1981f258E42EA7AF40E02B90Ee8de867844B93C6',
  router: '0xdb9214c562C2a17DaAA2C067EE2eecEDa3BDa02c',
  universalRouter: '0x992bf38E75F53373CA0b8a5e4A1C2d4A884dFB62',
  quoter: '0xa51eBa96E1bb1d9B0c1A05782b971d1333b949c4',
  tokens: [
    {
      underlying: USDC,
      tokenize: new Token(84532, '0xd72a273b6ad33bE593AFC8ABfC8A5835f038E24f', 6, 'tUSDC'),
    },
    {
      underlying: USDT,
      tokenize: new Token(84532, '0x034ACDD0e87B7773bD17bDF8Fc8ac1f413698012', 6, 'tUSDT'),
    },
    {
      underlying: WETH,
      tokenize: new Token(84532, '0x17540aEAc2EE06C9BD7206C3c6595Ad0E4F999a3', 18, 'tWETH'),
    },
  ],
  // Share tokens have the asset's decimals plus six.
  strategies: [
    {
      vault: new Token(84532, '0x8AB86769e0bcbCf591481d5fe812fb7EAb83f81E', 12, 'kcETHHEDGE'),
      strategy: '0xE2c469bf709C57C8Ea12d2C8cc94bD254a262e3E',
      policy: 'downtrend-hedge',
      asset: USDC,
      market: WETH,
    },
    {
      vault: new Token(84532, '0x6B60Dff54Cb8850AB39F4B3ad9D04B761741F1eA', 12, 'kcETHLONG'),
      strategy: '0xE8d9266EC17819F3002b9545f69A47345Ee6fE13',
      policy: 'trend-long',
      asset: USDC,
      market: WETH,
    },
    {
      vault: new Token(84532, '0x8Ca569475bc59d027D467Bc0cbE5bA654cFC1e01', 12, 'kcETHHOLD'),
      strategy: '0x3b5aa9B73C6895B6B006b6D2c3E0Fd598687f181',
      policy: 'hold',
      asset: USDT,
      market: WETH,
    },
  ],
}

const BASE_USDC = new Token(8453, '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913', 6, 'USDC')
const BASE_WETH = new Token(8453, '0x4200000000000000000000000000000000000006', 18, 'WETH')
const BASE_CBBTC = new Token(8453, '0xcbB7C0000aB88B473b1f5aFd9ef808440eed33Bf', 8, 'cbBTC')
const baseVault = (
  address: string,
  symbol: string,
  strategy: string,
  policy: KittycornStrategyPolicy,
  market: Token
): KittycornStrategyVault => ({
  vault: new Token(8453, address, 12, symbol),
  strategy,
  policy,
  asset: BASE_USDC,
  market,
})

/**
 * The deployment on the team's fork of Base (anvil-fork), which answers as chain id 8453. Nothing is deployed on
 * Base itself: these addresses hold no code there. Refresh this registry from the confirmed manifest after a fork reset.
 */
export const KITTYCORN_BASE: KittycornDeployment = {
  chainId: ChainId.BASE,
  bank: '0x9fFfc7710Fd0Df623A4007904516Db6B323710a7',
  positionManager: '0x0A1BF5c1F4e9DC5e4523D0994FCd68b7516695Ac',
  lens: '0xFf133b0AEc06cd2f23dEca9C6DEe95334850dcd4',
  migrator: '0x54270025deF2F08333cFBb8a68D9A94b6Ac20f20',
  router: '0x5Fb49E37681c626E99F4F9c29Ec199B39304b2d1',
  universalRouter: '0x12C3911FF5ccFbe57efdc3A318D246543073F5B4',
  quoter: '0xc97AE730dF38B18BE7e4ecd6F411068d0ae34Ae6',
  tokens: [
    {
      underlying: BASE_USDC,
      tokenize: new Token(8453, '0x193fe43E06fE093005471FEe6146Aacfa61c73D8', 6, 'tUSDC'),
    },
    {
      underlying: BASE_WETH,
      tokenize: new Token(8453, '0x8FEbDb726a828Df8Fd82D882F6D2Cf9529Bcc206', 18, 'tWETH'),
    },
    {
      underlying: BASE_CBBTC,
      tokenize: new Token(8453, '0x3B69d23DC9E9CdC73B693d1dB70a6B605D9b5926', 8, 'tcbBTC'),
    },
  ],
  // A mock token without an oracle. Its pool against tcbBTC carries the price-recording hook.
  poolTokens: [new Token(8453, '0xB92002762caed928483E6c7394530Aca41DCd4f5', 18, 'RAINBOW')],
  strategies: [
    baseVault(
      '0xb4c36b56feeAC8fdBD2c2D954a683d0566B2Fb1b',
      'kcBTCLONG',
      '0xA2D9Fe928b90aA3F2F1a709d5c6e043Ad8087752',
      'trend-long',
      BASE_CBBTC
    ),
    baseVault(
      '0x5b1F303f518Eb1D0fA781f5fF4887AC3F904fBeD',
      'kcETHLONG',
      '0xDba36D91EF5Be71422ce448CDaC9B90E5258c930',
      'trend-long',
      BASE_WETH
    ),
    baseVault(
      '0x8a227466891fEeC628d6A9168806377464683656',
      'kcBTCHOLD',
      '0x901D57892Ff0AD0643138686afdA1920f611Abd1',
      'hold',
      BASE_CBBTC
    ),
    baseVault(
      '0xaA8d42eC8C2fA36C8f5dD5B2BCcD8AbaF387d465',
      'kcETHHOLD',
      '0xa5815d0ef40E97f68F3b91b3B5203fb684Ad60f9',
      'hold',
      BASE_WETH
    ),
    baseVault(
      '0x24Cb2Bf0760fa2A9dBaeEe952Ff5c039b92Dec4b',
      'kcBTCHEDGE',
      '0x2f21b459E3A0320cA241ebdF7481b9D240Bd5B8d',
      'downtrend-hedge',
      BASE_CBBTC
    ),
    baseVault(
      '0x1aDC4F342242D75053f4F89152963B06305dAad2',
      'kcETHHEDGE',
      '0x870afd35C2Cb93AE123EeA001Ec8B8455fb3Df9F',
      'downtrend-hedge',
      BASE_WETH
    ),
    baseVault(
      '0x7e1Db7803379744b3c452630daDAD3D513A54f96',
      'kcRAINBOWBTCHEDGE',
      '0x29db60a238D7D47B2500664B34e194f60Cb78578',
      'single-collateral-hedge',
      BASE_CBBTC
    ),
  ],
}

/** Adding a chain is one entry here. */
export const KITTYCORN_DEPLOYMENTS: { [chainId: number]: KittycornDeployment } = {
  [KITTYCORN_BASE_SEPOLIA.chainId]: KITTYCORN_BASE_SEPOLIA,
  [KITTYCORN_BASE.chainId]: KITTYCORN_BASE,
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
