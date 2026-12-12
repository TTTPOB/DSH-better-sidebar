/** Load the published browser factories; the package roots are empty Host plugins. */
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

const require = createRequire(import.meta.url)
type Factory = (resolve: (specifier: string) => unknown) => Record<string, unknown>

export function clientFactory(id: string): Record<string, unknown> {
  const entry = require.resolve(id + '/client')
  const factories = new Map<string, Factory>()
  const loaded = new Map<string, Record<string, unknown>>()
  const register = ({ chunk, factory }: { chunk?: string; factory: Factory }) => {
    factories.set(chunk === undefined ? id : './' + chunk, factory)
  }
  const resolve = (name: string): unknown => {
    if (name.startsWith('./client.') && !factories.has(name)) load(join(dirname(entry), name))
    const factory = factories.get(name)
    if (!factory) return require(name)
    if (!loaded.has(name)) loaded.set(name, factory(resolve))
    return loaded.get(name)
  }
  const browser = typeof window === 'undefined' || window.document === undefined ? new (require('jsdom').JSDOM)('<!doctype html>').window : window
  Object.assign(resolve, { async: async (name: string) => resolve(name) })
  function load(file: string) {
    const source = readFileSync(file, 'utf8')
    const evaluate = new Function('register', 'window', 'document', source.replaceAll('window.__ModuleLoader__.load(', 'register('))
    evaluate(register, browser, browser.document)
  }
  load(entry)
  return resolve(id) as Record<string, unknown>
}
