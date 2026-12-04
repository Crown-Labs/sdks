import { Actions, V4Planner } from './v4Planner'
import { Pool } from '../entities'
import { BigintIsh, Currency } from '@kittycorn-labs/sdk-core'
import { toAddress } from '../utils/currencyMap'
import { EMPTY_BYTES } from '../internalConstants'

// A wrapper around V4Planner to help handle PositionManager actions
export class V4PositionPlanner extends V4Planner {
  // MINT_POSITION
  addMint(
    pool: Pool,
    tickLower: number,
    tickUpper: number,
    liquidity: BigintIsh,
    amount0Max: BigintIsh,
    amount1Max: BigintIsh,
    owner: string,
    hookData: string = EMPTY_BYTES
  ): void {
    this.addAction(
      Actions.MINT_POSITION,
      mintInputs(pool, tickLower, tickUpper, liquidity, amount0Max, amount1Max, owner, hookData)
    )
  }

  // MINT_POSITION_UL: amount0Max and amount1Max are underlying amounts for a Tokenize currency
  addMintUnderlying(
    pool: Pool,
    tickLower: number,
    tickUpper: number,
    liquidity: BigintIsh,
    amount0Max: BigintIsh,
    amount1Max: BigintIsh,
    owner: string,
    hookData: string = EMPTY_BYTES
  ): void {
    this.addAction(
      Actions.MINT_POSITION_UL,
      mintInputs(pool, tickLower, tickUpper, liquidity, amount0Max, amount1Max, owner, hookData)
    )
  }

  // INCREASE_LIQUIDITY
  addIncrease(
    tokenId: BigintIsh,
    liquidity: BigintIsh,
    amount0Max: BigintIsh,
    amount1Max: BigintIsh,
    hookData: string = EMPTY_BYTES
  ): void {
    this.addAction(Actions.INCREASE_LIQUIDITY, modifyInputs(tokenId, liquidity, amount0Max, amount1Max, hookData))
  }

  // INCREASE_LIQUIDITY_UL: amount0Max and amount1Max are underlying amounts for a Tokenize currency
  addIncreaseUnderlying(
    tokenId: BigintIsh,
    liquidity: BigintIsh,
    amount0Max: BigintIsh,
    amount1Max: BigintIsh,
    hookData: string = EMPTY_BYTES
  ): void {
    this.addAction(Actions.INCREASE_LIQUIDITY_UL, modifyInputs(tokenId, liquidity, amount0Max, amount1Max, hookData))
  }

  // DECREASE_LIQUIDITY
  addDecrease(
    tokenId: BigintIsh,
    liquidity: BigintIsh,
    amount0Min: BigintIsh,
    amount1Min: BigintIsh,
    hookData: string = EMPTY_BYTES
  ): void {
    this.addAction(Actions.DECREASE_LIQUIDITY, modifyInputs(tokenId, liquidity, amount0Min, amount1Min, hookData))
  }

  // DECREASE_LIQUIDITY_UL: amount0Min and amount1Min are underlying amounts for a Tokenize currency
  addDecreaseUnderlying(
    tokenId: BigintIsh,
    liquidity: BigintIsh,
    amount0Min: BigintIsh,
    amount1Min: BigintIsh,
    hookData: string = EMPTY_BYTES
  ): void {
    this.addAction(Actions.DECREASE_LIQUIDITY_UL, modifyInputs(tokenId, liquidity, amount0Min, amount1Min, hookData))
  }

  // BURN_POSITION
  addBurn(tokenId: BigintIsh, amount0Min: BigintIsh, amount1Min: BigintIsh, hookData: string = EMPTY_BYTES): void {
    this.addAction(Actions.BURN_POSITION, burnInputs(tokenId, amount0Min, amount1Min, hookData))
  }

  // BURN_POSITION_UL: amount0Min and amount1Min are underlying amounts for a Tokenize currency
  addBurnUnderlying(
    tokenId: BigintIsh,
    amount0Min: BigintIsh,
    amount1Min: BigintIsh,
    hookData: string = EMPTY_BYTES
  ): void {
    this.addAction(Actions.BURN_POSITION_UL, burnInputs(tokenId, amount0Min, amount1Min, hookData))
  }

  // SETTLE_PAIR
  addSettlePair(currency0: Currency, currency1: Currency): void {
    const inputs = [toAddress(currency0), toAddress(currency1)]
    this.addAction(Actions.SETTLE_PAIR, inputs)
  }

  // CLOSE_CURRENCY
  addCloseCurrency(currency: Currency): void {
    const inputs = [toAddress(currency)]
    this.addAction(Actions.CLOSE_CURRENCY, inputs)
  }

  // TAKE_PAIR
  addTakePair(currency0: Currency, currency1: Currency, recipient: string): void {
    const inputs = [toAddress(currency0), toAddress(currency1), recipient]
    this.addAction(Actions.TAKE_PAIR, inputs)
  }

  // SWEEP
  addSweep(currency: Currency, to: string): void {
    const inputs = [toAddress(currency), to]
    this.addAction(Actions.SWEEP, inputs)
  }
}

function mintInputs(
  pool: Pool,
  tickLower: number,
  tickUpper: number,
  liquidity: BigintIsh,
  amount0Max: BigintIsh,
  amount1Max: BigintIsh,
  owner: string,
  hookData: string
): unknown[] {
  return [
    Pool.getPoolKey(pool.currency0, pool.currency1, pool.fee, pool.tickSpacing, pool.hooks),
    tickLower,
    tickUpper,
    liquidity.toString(),
    amount0Max.toString(),
    amount1Max.toString(),
    owner,
    hookData,
  ]
}

function modifyInputs(
  tokenId: BigintIsh,
  liquidity: BigintIsh,
  amount0: BigintIsh,
  amount1: BigintIsh,
  hookData: string
): unknown[] {
  return [tokenId.toString(), liquidity.toString(), amount0.toString(), amount1.toString(), hookData]
}

function burnInputs(tokenId: BigintIsh, amount0Min: BigintIsh, amount1Min: BigintIsh, hookData: string): unknown[] {
  return [tokenId.toString(), amount0Min.toString(), amount1Min.toString(), hookData]
}
