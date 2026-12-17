import { describe, expect, test } from 'bun:test'
import { defaultAbiCoder, Interface } from '@ethersproject/abi'
import { CurrencyAmount, Percent, Token, TradeType } from '@kittycorn-labs/sdk-core'
import { encodeSqrtRatioX96, TickMath } from '@kittycorn-labs/v3-sdk'
import {
  Pool,
  Route,
  KITTYCORN_BASE as base,
  KITTYCORN_BASE_SEPOLIA as config,
  getTokenizePairs,
  isTokenizeConversion,
  Trade as V4Trade,
} from '@kittycorn-labs/v4-sdk'
import { Trade } from './entities/trade'
import { buildKittycornMethodParameters } from './kittycorn'

const a = config.tokens[0],
  b = config.tokens[1]
const zero = '0x0000000000000000000000000000000000000000'
const options = { recipient: '0x0000000000000000000000000000000000001234', slippageTolerance: new Percent(1, 100) }
const conversions = getTokenizePairs(84532).map(([x, y, fee, tickSpacing, hooks]) => {
  const price = encodeSqrtRatioX96(2, 1)
  return new Pool(x, y, fee, tickSpacing, hooks, price, '1000000000000000000', TickMath.getTickAtSqrtRatio(price))
})
function route(fee = 100) {
  return new Route(
    [
      conversions[0],
      new Pool(a.tokenize, b.tokenize, fee, 1, zero, encodeSqrtRatioX96(1, 1), '1000000000000', 0),
      conversions[1],
    ],
    a.underlying,
    b.underlying
  )
}
function trade(type = TradeType.EXACT_INPUT, split = false) {
  const leg = (fee: number) => ({
    routev4: route(fee),
    inputAmount: CurrencyAmount.fromRawAmount(a.underlying, '1000000'),
    outputAmount: CurrencyAmount.fromRawAmount(b.underlying, '2000000'),
  })
  return new Trade({ v4Routes: split ? [leg(100), leg(500)] : [leg(100)], tradeType: type })
}
function decode(type = TradeType.EXACT_INPUT, split = false) {
  const result = buildKittycornMethodParameters(trade(type, split), options, 84532)
  expect(result.to).toBe(config.router)
  expect(result.value).toBe('0x00')
  const [plan] = new Interface(['function executeActions(bytes)']).decodeFunctionData('executeActions', result.calldata)
  return defaultAbiCoder.decode(['bytes', 'bytes[]'], plan)
}
const swapType =
  'tuple(address currency,tuple(address intermediateCurrency,uint24 fee,int24 tickSpacing,address hooks,bytes hookData)[] path,uint256[] minHopPriceX36,uint128 amount,uint128 limit)'

describe('a pool token without a Tokenize vault (Base)', () => {
  const [usdc, , cbbtc] = base.tokens
  const rainbow = base.poolTokens![0]
  const hook = '0x0005C00f91022BC1fA01E214a6DCF5633Cd41540'
  const convert = getTokenizePairs(8453).map(([x, y, fee, tickSpacing, hooks]) => {
    const price = encodeSqrtRatioX96(1, 1)
    return new Pool(x, y, fee, tickSpacing, hooks, price, '1000000000000000000', TickMath.getTickAtSqrtRatio(price))
  })
  const plain = new Pool(usdc.tokenize, cbbtc.tokenize, 500, 10, zero, encodeSqrtRatioX96(1, 1), '1000000000000', 0)
  const hooked = new Pool(rainbow, cbbtc.tokenize, 3000, 60, hook, encodeSqrtRatioX96(1, 1), '1000000000000', 0)
  const plan = (routev4: Route<any, any>, type: TradeType) => {
    const out = routev4.output.equals(rainbow) ? rainbow : usdc.underlying
    const into = routev4.input.equals(rainbow) ? rainbow : usdc.underlying
    const result = buildKittycornMethodParameters(
      new Trade({
        v4Routes: [
          {
            routev4,
            inputAmount: CurrencyAmount.fromRawAmount(into, '1000000'),
            outputAmount: CurrencyAmount.fromRawAmount(out, '2000000'),
          },
        ],
        tradeType: type,
      }),
      options,
      8453
    )
    expect(result.to).toBe(base.router)
    const [encoded] = new Interface(['function executeActions(bytes)']).decodeFunctionData(
      'executeActions',
      result.calldata
    )
    const [actions, params] = defaultAbiCoder.decode(['bytes', 'bytes[]'], encoded)
    const [swap] = defaultAbiCoder.decode([swapType], params[0])
    return {
      actions,
      swap,
      settled: defaultAbiCoder.decode(['address', 'uint256', 'bool'], params[1])[0],
      taken: defaultAbiCoder.decode(['address', 'address', 'uint256'], params[2])[0],
    }
  }
  const buy = new Route([convert[0], plain, hooked], usdc.underlying, rainbow)
  const sell = new Route([hooked, plain, convert[0]], rainbow, usdc.underlying)

  test('buying it converts the input only, names the hook on its hop and takes the token itself', () => {
    const { actions, swap, settled, taken } = plan(buy, TradeType.EXACT_INPUT)
    expect(actions).toBe('0x070b0e')
    expect(swap.currency).toBe(usdc.underlying.address)
    expect(swap.path.map((p: { intermediateCurrency: string }) => p.intermediateCurrency)).toEqual([
      usdc.tokenize.address,
      cbbtc.tokenize.address,
      rainbow.address,
    ])
    expect(swap.path.map((p: { hooks: string }) => p.hooks)).toEqual([zero, zero, hook])
    expect(settled).toBe(usdc.tokenize.address)
    expect(taken).toBe(rainbow.address)
  })

  test('selling it settles the token itself and converts the output only, in both trade types', () => {
    for (const type of [TradeType.EXACT_INPUT, TradeType.EXACT_OUTPUT]) {
      const { swap, settled, taken } = plan(sell, type)
      expect(swap.path.map((p: { hooks: string }) => p.hooks)).toContain(hook)
      expect(settled).toBe(rainbow.address)
      expect(taken).toBe(usdc.tokenize.address)
    }
  })

  test('a token the deployment does not name is refused, and so is a chain without a deployment', () => {
    const stranger = new Pool(
      new Token(8453, '0x00000000000000000000000000000000000000aa', 18, 'X'),
      cbbtc.tokenize,
      3000,
      60,
      zero,
      encodeSqrtRatioX96(1, 1),
      '1000000000000',
      0
    )
    const route = new Route([convert[0], plain, stranger], usdc.underlying, stranger.token0)
    const strange = new Trade({
      v4Routes: [
        {
          routev4: route,
          inputAmount: CurrencyAmount.fromRawAmount(usdc.underlying, '1000000'),
          outputAmount: CurrencyAmount.fromRawAmount(stranger.token0, '2000000'),
        },
      ],
      tradeType: TradeType.EXACT_INPUT,
    })
    expect(() => buildKittycornMethodParameters(strange, options, 8453)).toThrow('distinct supported')
    expect(() => buildKittycornMethodParameters(trade(), options, 1)).toThrow('no deployment')
  })
})

describe('Kittycorn ERC4626 calldata', () => {
  test('supports only current Base Sepolia conversion pairs', () => {
    expect(getTokenizePairs(1)).toEqual([])
    expect(getTokenizePairs(42161)).toEqual([])
    expect(getTokenizePairs(11155111)).toEqual([])
    expect(conversions.every(isTokenizeConversion)).toBe(true)
    expect(isTokenizeConversion(route().pools[1])).toBe(false)
  })
  test('exact input preserves conversion currencies and settles shares with underlying', () => {
    const [actions, params] = decode()
    expect(actions).toBe('0x070b0e')
    const [swap] = defaultAbiCoder.decode([swapType], params[0])
    expect(swap.currency).toBe(a.underlying.address)
    expect(swap.path.map((p: { intermediateCurrency: string }) => p.intermediateCurrency)).toEqual([
      a.tokenize.address,
      b.tokenize.address,
      b.underlying.address,
    ])
    expect(swap.amount.toString()).toBe('1000000')
    expect(swap.limit.toString()).toBe('1980000')
    expect(swap.minHopPriceX36).toHaveLength(0)
    expect(defaultAbiCoder.decode(['address', 'uint256', 'bool'], params[1])[0]).toBe(a.tokenize.address)
    expect(defaultAbiCoder.decode(['address', 'address', 'uint256'], params[2])[0]).toBe(b.tokenize.address)
  })
  test('exact output reverses the path currencies and caps underlying input', () => {
    const [actions, params] = decode(TradeType.EXACT_OUTPUT)
    expect(actions).toBe('0x090b0e')
    const [swap] = defaultAbiCoder.decode([swapType], params[0])
    expect(swap.currency).toBe(b.underlying.address)
    expect(swap.path.map((p: { intermediateCurrency: string }) => p.intermediateCurrency)).toEqual([
      a.underlying.address,
      a.tokenize.address,
      b.tokenize.address,
    ])
    expect(swap.amount.toString()).toBe('2000000')
    expect(swap.limit.toString()).toBe('1010000')
  })
  test('disjoint pools may share conversions; settlement occurs once', () => {
    const [actions, params] = decode(TradeType.EXACT_INPUT, true)
    expect(actions).toBe('0x07070b0e')
    expect(params).toHaveLength(4)
    const r = route()
    const leg = {
      routev4: r,
      inputAmount: CurrencyAmount.fromRawAmount(a.underlying, 100),
      outputAmount: CurrencyAmount.fromRawAmount(b.underlying, 200),
    }
    expect(() => new Trade({ v4Routes: [leg, leg], tradeType: TradeType.EXACT_INPUT })).toThrow('POOLS_DUPLICATED')
    expect(() =>
      V4Trade.createUncheckedTradeWithMultipleRoutes({
        routes: [route(100), route(500)].map((route) => ({
          route,
          inputAmount: leg.inputAmount,
          outputAmount: leg.outputAmount,
        })),
        tradeType: TradeType.EXACT_INPUT,
      })
    ).not.toThrow()
  })
  test('settles plain and tokenized split routes in their respective pool currencies', () => {
    const plain = new Route(
      [new Pool(a.underlying, b.underlying, 100, 1, zero, encodeSqrtRatioX96(1, 1), '1000000000000', 0)],
      a.underlying,
      b.underlying
    )
    for (const type of [TradeType.EXACT_INPUT, TradeType.EXACT_OUTPUT]) {
      const mixed = new Trade({
        v4Routes: [plain, route()].map((routev4) => ({
          routev4,
          inputAmount: CurrencyAmount.fromRawAmount(a.underlying, 1000),
          outputAmount: CurrencyAmount.fromRawAmount(b.underlying, 1000),
        })),
        tradeType: type,
      })
      const result = buildKittycornMethodParameters(mixed, options, 84532)
      const [plan] = new Interface(['function executeActions(bytes)']).decodeFunctionData(
        'executeActions',
        result.calldata
      )
      const [actions, params] = defaultAbiCoder.decode(['bytes', 'bytes[]'], plan)
      expect(actions).toBe(type === TradeType.EXACT_INPUT ? '0x07070b0b0e0e' : '0x09090b0b0e0e')
      expect(params.slice(2).map((p: string) => defaultAbiCoder.decode(['address'], p)[0])).toEqual([
        a.underlying.address,
        a.tokenize.address,
        b.underlying.address,
        b.tokenize.address,
      ])
    }
  })
  test('rejects wrong chains, sentinel recipients and unbounded slippage', () => {
    expect(() => buildKittycornMethodParameters(trade(), options, 42161)).toThrow('no deployment')
    expect(() => buildKittycornMethodParameters(trade(), options, 8453)).toThrow('no deployment')
    for (const recipient of [
      zero,
      '0x0000000000000000000000000000000000000001',
      '0x0000000000000000000000000000000000000002',
    ])
      expect(() => buildKittycornMethodParameters(trade(), { ...options, recipient }, 84532)).toThrow('recipient')
    for (const slippageTolerance of [new Percent(-1, 100), new Percent(100, 100)])
      expect(() => buildKittycornMethodParameters(trade(), { ...options, slippageTolerance }, 84532)).toThrow(
        'Slippage'
      )
  })

  test('split minimums preserve the aggregate slippage limit when rounding', () => {
    const split = new Trade({
      v4Routes: [100, 500].map((fee) => ({
        routev4: route(fee),
        inputAmount: CurrencyAmount.fromRawAmount(a.underlying, 100),
        outputAmount: CurrencyAmount.fromRawAmount(b.underlying, 101),
      })),
      tradeType: TradeType.EXACT_INPUT,
    })
    const result = buildKittycornMethodParameters(split, options, 84532)
    const [plan] = new Interface(['function executeActions(bytes)']).decodeFunctionData(
      'executeActions',
      result.calldata
    )
    const [, params] = defaultAbiCoder.decode(['bytes', 'bytes[]'], plan)
    const limits = params.slice(0, 2).map((p: string) => defaultAbiCoder.decode([swapType], p)[0].limit)
    expect(limits[0].add(limits[1]).toString()).toBe(
      split.minimumAmountOut(options.slippageTolerance).quotient.toString()
    )
  })

  test('rounding allocation remains within each quote across split sizes and slippage', () => {
    for (const quoted of [
      [101, 101],
      [101, 333, 999],
      [10001, 20003, 30007],
    ]) {
      for (const percent of [0, 1, 25, 99]) {
        const split = new Trade({
          v4Routes: quoted.map((amount, i) => ({
            routev4: route([100, 500, 3000][i]),
            inputAmount: CurrencyAmount.fromRawAmount(a.underlying, amount),
            outputAmount: CurrencyAmount.fromRawAmount(b.underlying, amount),
          })),
          tradeType: TradeType.EXACT_INPUT,
        })
        const slippageTolerance = new Percent(percent, 100)
        const result = buildKittycornMethodParameters(split, { ...options, slippageTolerance }, 84532)
        const [plan] = new Interface(['function executeActions(bytes)']).decodeFunctionData(
          'executeActions',
          result.calldata
        )
        const [, params] = defaultAbiCoder.decode(['bytes', 'bytes[]'], plan)
        const limits = quoted.map((amount, i) => {
          const limit = defaultAbiCoder.decode([swapType], params[i])[0].limit
          expect(limit.lte(amount)).toBe(true)
          expect(limit.gt(0)).toBe(true)
          return limit
        })
        expect(limits.reduce((sum, limit) => sum.add(limit)).toString()).toBe(
          split.minimumAmountOut(slippageTolerance).quotient.toString()
        )
      }
    }
  })

  test('rejects an intermediate conversion instead of producing an invalid action plan', () => {
    const invalid = new Route(
      [
        new Pool(a.underlying, b.underlying, 100, 1, zero, encodeSqrtRatioX96(1, 1), '1000000', 0),
        conversions[1],
        new Pool(b.tokenize, config.tokens[2].underlying, 100, 1, zero, encodeSqrtRatioX96(1, 1), '1000000', 0),
      ],
      a.underlying,
      config.tokens[2].underlying
    )
    const t = new Trade({
      v4Routes: [
        {
          routev4: invalid,
          inputAmount: CurrencyAmount.fromRawAmount(a.underlying, 1000),
          outputAmount: CurrencyAmount.fromRawAmount(config.tokens[2].underlying, 1000),
        },
      ],
      tradeType: TradeType.EXACT_INPUT,
    })
    expect(() => buildKittycornMethodParameters(t, options, 84532)).toThrow('route endpoints')
  })

  test('recognizes conversion identities without hiding a real underlying/share pool', () => {
    const real = new Pool(a.underlying, a.tokenize, 100, 1, zero, encodeSqrtRatioX96(1, 1), '1000000', 0)
    expect(isTokenizeConversion(real)).toBe(false)
  })
})
