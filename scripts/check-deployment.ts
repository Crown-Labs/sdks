import { readFileSync } from 'fs'
import { deepStrictEqual, equal, ok } from 'assert'
import { getKittycornDeployment } from '../sdks/v4-sdk/src/tokenize'

const [file] = process.argv.slice(2)
if (!file) throw new Error('Usage: bun run g:check-deployment <confirmed contracts manifest>')
const manifest = JSON.parse(readFileSync(file, 'utf8'))
equal(manifest.confirmed, true, 'Deployment receipts must be confirmed')
const registry = getKittycornDeployment(manifest.chainId)
if (!registry) throw new Error('Unsupported manifest chain ID')

const address = (s: string) => {
  ok(/^0x[\da-f]{40}$/i.test(s) && !/^0x0{40}$/i.test(s), 'Expected a nonzero deployment address')
  return s.toLowerCase()
}
for (const key of ['bank', 'positionManager', 'router', 'lens', 'migrator', 'quoter'] as const) {
  equal(address(registry[key]), address(manifest[key]), key)
}
const actual = registry.tokens.map(({ tokenize }) => address(tokenize.address)).sort()
deepStrictEqual(actual, manifest.tokenize.map(address).sort(), 'Tokenize contracts')
if (registry.chainId === 84532) {
  const keys = { 'downtrend-hedge': 'hedgeVault', 'trend-long': 'longVault', hold: 'holdVault' } as const
  equal(registry.strategies.length, Object.keys(keys).length)
  for (const [policy, key] of Object.entries(keys)) {
    const entry = registry.strategies.find((s) => s.policy === policy)
    ok(entry, policy)
    equal(address(entry.vault.address), address(manifest[key]), key)
  }
} else {
  equal(manifest.vaults.length, manifest.strategies.length)
  equal(manifest.vaults.length, manifest.vaultMarkets.length)
  const expected = manifest.vaults.map((vault: string, i: number) =>
    [vault, manifest.strategies[i], manifest.vaultMarkets[i]].map(address).join('/')
  )
  const registered = registry.strategies.map((s) => [s.vault.address, s.strategy, s.market.address].map(address).join('/'))
  deepStrictEqual(registered.sort(), expected.sort(), 'Vault, strategy and market registrations')
}
console.log('Registry matches the core and vault addresses in the confirmed manifest for chain', registry.chainId)
