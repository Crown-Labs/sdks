import { Ether, Percent, Token } from '@kittycorn-labs/sdk-core'
import {
  EMPTY_HOOK,
  FeeAmount,
  PositionFunctions,
  SQRT_PRICE_1_1,
  UNDERLYING_LIMITS_MIGRATE,
} from './internalConstants'
import { Pool } from './entities/pool'
import { Position } from './entities/position'
import { V4PositionManager } from './PositionManager'
import { Multicall } from './multicall'
import { BigNumber } from '@ethersproject/bignumber'
import { Actions, V4BaseActionsParser, V4Planner, V4RouterAction } from './utils'

const tUSDC = new Token(84532, '0x952E7D89639433d0Ba55Eb6691a40dA24E50fB80', 6, 'tUSDC')
const tWETH = new Token(84532, '0x51d038233600bF873533893fDcdce08FabCCC627', 18, 'tWETH')
const ether = Ether.onChain(84532)

const pool = new Pool(tUSDC, tWETH, FeeAmount.LOW, 10, EMPTY_HOOK, SQRT_PRICE_1_1.toString(), 0, 0, [])
const nativePool = new Pool(ether, tUSDC, FeeAmount.LOW, 10, EMPTY_HOOK, SQRT_PRICE_1_1.toString(), 0, 0, [])

const position = new Position({ pool, tickLower: -600, tickUpper: 600, liquidity: 5_000_000 })
const nativePosition = new Position({ pool: nativePool, tickLower: -600, tickUpper: 600, liquidity: 5_000_000 })

const recipient = '0x000000000000000000000000000000000000000c'
const slippageTolerance = new Percent(1, 100)
const deadline = 123
const tokenId = 7
const limits = { amount0: '1234567', amount1: '7654321' }

function modifyLiquiditiesActions(calldata: string): readonly V4RouterAction[] {
  const calls = calldata.startsWith(Multicall.INTERFACE.getSighash('multicall'))
    ? (Multicall.decodeMulticall(calldata) as string[])
    : [calldata]
  const modify = calls.find((c) =>
    c.startsWith(V4PositionManager.INTERFACE.getSighash(PositionFunctions.MODIFY_LIQUIDITIES))
  )!
  const [unlockData] = V4PositionManager.INTERFACE.decodeFunctionData(PositionFunctions.MODIFY_LIQUIDITIES, modify)
  return V4BaseActionsParser.parseCalldata(unlockData).actions
}

function param(action: V4RouterAction, name: string): string {
  return action.params.find((p) => p.name === name)!.value.toString()
}

describe('PositionManager with underlying limits', () => {
  it('mints with MINT_POSITION_UL and the given maximums', () => {
    const { calldata, value } = V4PositionManager.addCallParameters(position, {
      recipient,
      slippageTolerance,
      deadline,
      underlyingAmountsMax: limits,
    })
    const [mint, settle] = modifyLiquiditiesActions(calldata)
    expect(mint.actionType).toEqual(Actions.MINT_POSITION_UL)
    expect(param(mint, 'amount0Max')).toEqual(limits.amount0)
    expect(param(mint, 'amount1Max')).toEqual(limits.amount1)
    expect(param(mint, 'liquidity')).toEqual('5000000')
    expect(settle.actionType).toEqual(Actions.SETTLE_PAIR)
    expect(value).toEqual('0x00')
  })

  it('increases with INCREASE_LIQUIDITY_UL and closes each currency so netted fees cannot revert', () => {
    const { calldata } = V4PositionManager.addCallParameters(position, {
      tokenId,
      slippageTolerance,
      deadline,
      underlyingAmountsMax: limits,
    })
    const actions = modifyLiquiditiesActions(calldata)
    expect(actions.map((a) => a.actionType)).toEqual([
      Actions.INCREASE_LIQUIDITY_UL,
      Actions.CLOSE_CURRENCY,
      Actions.CLOSE_CURRENCY,
    ])
    expect(param(actions[0], 'tokenId')).toEqual(String(tokenId))
    expect(param(actions[0], 'amount0Max')).toEqual(limits.amount0)
    expect(param(actions[0], 'amount1Max')).toEqual(limits.amount1)
  })

  it('sends the native maximum as value and sweeps the rest back on a native pool', () => {
    const { calldata, value } = V4PositionManager.addCallParameters(nativePosition, {
      recipient,
      slippageTolerance,
      deadline,
      useNative: ether,
      underlyingAmountsMax: limits,
    })
    const actions = modifyLiquiditiesActions(calldata)
    expect(actions[0].actionType).toEqual(Actions.MINT_POSITION_UL)
    expect(actions[actions.length - 1].actionType).toEqual(Actions.SWEEP)
    expect(BigInt(value)).toEqual(BigInt(limits.amount0))
  })

  it('keeps the share-denominated actions when no underlying limits are given', () => {
    const { calldata } = V4PositionManager.addCallParameters(position, { recipient, slippageTolerance, deadline })
    expect(modifyLiquiditiesActions(calldata)[0].actionType).toEqual(Actions.MINT_POSITION)
  })

  it('refuses underlying limits on a migration, whose mint is paid in shares', () => {
    expect(() =>
      V4PositionManager.addCallParameters(position, {
        recipient,
        slippageTolerance,
        deadline,
        migrate: true,
        underlyingAmountsMax: limits,
      })
    ).toThrow(UNDERLYING_LIMITS_MIGRATE)
  })

  it('decreases with DECREASE_LIQUIDITY_UL and the given minimums', () => {
    const { calldata } = V4PositionManager.removeCallParameters(position, {
      tokenId,
      liquidityPercentage: new Percent(1, 4),
      slippageTolerance,
      deadline,
      underlyingAmountsMin: limits,
    })
    const [decrease, take] = modifyLiquiditiesActions(calldata)
    expect(decrease.actionType).toEqual(Actions.DECREASE_LIQUIDITY_UL)
    expect(param(decrease, 'liquidity')).toEqual('1250000')
    expect(param(decrease, 'amount0Min')).toEqual(limits.amount0)
    expect(param(decrease, 'amount1Min')).toEqual(limits.amount1)
    expect(take.actionType).toEqual(Actions.TAKE_PAIR)
  })

  it('burns with BURN_POSITION_UL and the given minimums', () => {
    const { calldata } = V4PositionManager.removeCallParameters(position, {
      tokenId,
      liquidityPercentage: new Percent(1),
      burnToken: true,
      slippageTolerance,
      deadline,
      underlyingAmountsMin: limits,
    })
    const [burn] = modifyLiquiditiesActions(calldata)
    expect(burn.actionType).toEqual(Actions.BURN_POSITION_UL)
    expect(param(burn, 'amount0Min')).toEqual(limits.amount0)
    expect(param(burn, 'amount1Min')).toEqual(limits.amount1)
  })
})

describe('Kittycorn action ids', () => {
  it('match the contract constants', () => {
    expect(Actions.WRAP).toEqual(0x15)
    expect(Actions.TAKE_IN_KIND).toEqual(0x80)
    expect(Actions.MINT_POSITION_UL).toEqual(0x81)
    expect(Actions.INCREASE_LIQUIDITY_UL).toEqual(0x82)
    expect(Actions.DECREASE_LIQUIDITY_UL).toEqual(0x83)
    expect(Actions.BURN_POSITION_UL).toEqual(0x84)
  })
})

describe('Kittycorn planner actions', () => {
  it('encodes TAKE_IN_KIND as currency, recipient, amount and defaults to the full credit', () => {
    const planner = new V4Planner()
    planner.addTakeInKind(tUSDC, recipient)
    planner.addTakeInKind(tWETH, recipient, BigNumber.from(42))
    const [all, some] = V4BaseActionsParser.parseCalldata(planner.finalize()).actions
    expect(all.actionType).toEqual(Actions.TAKE_IN_KIND)
    expect(param(all, 'currency').toLowerCase()).toEqual(tUSDC.address.toLowerCase())
    expect(param(all, 'recipient').toLowerCase()).toEqual(recipient)
    expect(param(all, 'amount')).toEqual('0')
    expect(param(some, 'currency').toLowerCase()).toEqual(tWETH.address.toLowerCase())
    expect(param(some, 'amount')).toEqual('42')
  })

  it('encodes WRAP with its amount', () => {
    const planner = new V4Planner()
    planner.addWrap(BigNumber.from(1000))
    const [wrap] = V4BaseActionsParser.parseCalldata(planner.finalize()).actions
    expect(wrap.actionType).toEqual(Actions.WRAP)
    expect(param(wrap, 'amount')).toEqual('1000')
  })
})
