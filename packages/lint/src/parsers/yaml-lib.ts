import type * as Yaml from '@amritk/yaml'
import { loadYamlSync } from '#lint-deferred'

/**
 * The parts of `@amritk/yaml` this package calls, loaded the first time any of
 * them is called rather than when the package is imported. A lint run over a
 * JSON document never calls one, so it never loads the YAML parser.
 *
 * Each export starts as a stand-in that loads the module, swaps every export
 * for the real function and forwards the call. Importers read these through
 * ES module live bindings, so after the first call they call `@amritk/yaml`
 * directly and the stand-ins cost nothing on the hot paths of a YAML parse.
 * How the module loads depends on the runtime; see `../deferred/lazy.ts`.
 */
const load = (): typeof Yaml => {
  const yaml = loadYamlSync()
  isAlias = yaml.isAlias
  isMap = yaml.isMap
  isPair = yaml.isPair
  isScalar = yaml.isScalar
  isSeq = yaml.isSeq
  keyText = yaml.keyText
  parseAllDocuments = yaml.parseAllDocuments
  parseDocument = yaml.parseDocument
  return yaml
}

export let isAlias: typeof Yaml.isAlias = ((node) => load().isAlias(node)) as typeof Yaml.isAlias
export let isMap: typeof Yaml.isMap = ((node) => load().isMap(node)) as typeof Yaml.isMap
export let isPair: typeof Yaml.isPair = ((node) => load().isPair(node)) as typeof Yaml.isPair
export let isScalar: typeof Yaml.isScalar = ((node) => load().isScalar(node)) as typeof Yaml.isScalar
export let isSeq: typeof Yaml.isSeq = ((node) => load().isSeq(node)) as typeof Yaml.isSeq
export let keyText: typeof Yaml.keyText = (...args) => load().keyText(...args)
export let parseAllDocuments: typeof Yaml.parseAllDocuments = (...args) => load().parseAllDocuments(...args)
export let parseDocument: typeof Yaml.parseDocument = (...args) => load().parseDocument(...args)
