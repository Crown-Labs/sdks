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
 * Base itself: these addresses hold no code there. The same deployer account gives the same addresses after the
 * fork is reset.
 */
export const KITTYCORN_BASE: KittycornDeployment = {
  chainId: ChainId.BASE,
  bank: '0xd74e9C7d8299A54173DB52E9E5d976050196a625',
  positionManager: '0xEd7BE201640f0A06dEfE6f13E6da1905137CC9e1',
  lens: '0x9fFfc7710Fd0Df623A4007904516Db6B323710a7',
  migrator: '0x0A1BF5c1F4e9DC5e4523D0994FCd68b7516695Ac',
  router: '0x08f9ad9544D013673253E1e06c2032a8F399D4DE',
  universalRouter: '0x37dd3447F3b708a7C86B625438f6a7e4bf748094',
  quoter: '0x59287241A99B9020eDc83788011384Cf524697c3',
  tokens: [
    {
      underlying: BASE_USDC,
      tokenize: new Token(8453, '0x5Fb49E37681c626E99F4F9c29Ec199B39304b2d1', 6, 'tUSDC'),
    },
    {
      underlying: BASE_WETH,
      tokenize: new Token(8453, '0xbD8083B8B69a88c5758d66f0bF120b3D204B70F6', 18, 'tWETH'),
    },
    {
      underlying: BASE_CBBTC,
      tokenize: new Token(8453, '0x85d7BA35f2C1B7BE182294193C65152BD366964F', 8, 'tcbBTC'),
    },
  ],
  // A mock token without an oracle. Its pool against tcbBTC carries the price-recording hook.
  poolTokens: [new Token(8453, '0x4435C104A4859613548920A6e7c11D4a736b0112', 18, 'RAINBOW')],
  strategies: [
    baseVault(
      '0x315b8eD35A92D9d6Ca010060D9c5E817Af5Cfef7',
      'kcBTCLONG',
      '0x3F57c2010Fc3201B155b7e3384b7F2182e6168e6',
      'trend-long',
      BASE_CBBTC
    ),
    baseVault(
      '0xfd453431Ef76C034566882C2Ee84EbAA66DB9Fa0',
      'kcETHLONG',
      '0xf135E181f102a1A06fbd7f4D9C14897C9bC17a30',
      'trend-long',
      BASE_WETH
    ),
    baseVault(
      '0x9E1aa09bE81C144608410260eA06EA72799B2af3',
      'kcBTCHOLD',
      '0x78271d9f2699A2C181539c33f914E49C5F292bA4',
      'hold',
      BASE_CBBTC
    ),
    baseVault(
      '0x83dDfc052B08799c21621E5a4e4189B3a5453852',
      'kcETHHOLD',
      '0xDE25451d51f07d3B806d87601dc3e8fc6f52FDB1',
      'hold',
      BASE_WETH
    ),
    baseVault(
      '0xbb893b5d05Bb26Dd34e27E59F3d6C1ffC5A8D133',
      'kcBTCHEDGE',
      '0x14D4b0c74BAaB232376Cc1389e01D8c0661663f8',
      'downtrend-hedge',
      BASE_CBBTC
    ),
    baseVault(
      '0x33d9C9bB0Ae2813565dAE977B67aCdCdB89401E5',
      'kcETHHEDGE',
      '0xE026Ce4E19aC83ef2aBaA67f6E5F2901a9d180bB',
      'downtrend-hedge',
      BASE_WETH
    ),
    baseVault(
      '0x8a227466891fEeC628d6A9168806377464683656',
      'kcRAINBOWBTCHEDGE',
      '0x901D57892Ff0AD0643138686afdA1920f611Abd1',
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
