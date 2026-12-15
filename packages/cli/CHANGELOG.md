# @amritk/mjst

## 0.28.3

### Patch Changes

- f6a83bc: `mjst lint` and `@amritk/lint` start faster when they don't need the JSON Schema validator or the YAML parser. A lint run loads `@amritk/runtime-validators` only when its ruleset has a `schema` rule or a custom function, and it loads `@amritk/yaml` only when it parses YAML. A tiny JSON spec with a core-functions ruleset now loads neither. The public API is unchanged and nothing synchronous became async. On Node 20.0–20.18 and 22.0–22.11, which cannot `require()` an ES module, both modules are still imported up front, as before.
- Updated dependencies [5f91395]
- Updated dependencies [f6a83bc]
- Updated dependencies [e0a95a9]
  - @amritk/validation@0.6.3
  - @amritk/lint@0.10.2
  - @amritk/adapters@0.6.11

## 0.28.2

### Patch Changes

- 3f17e59: Depend on `json-schema-typed` ^9, whose `JSONSchema` types the published declarations reference.
- Updated dependencies [3f17e59]
- Updated dependencies [f2b30a7]
  - @amritk/adapters@0.6.11
  - @amritk/generate-examples@0.8.13
  - @amritk/helpers@0.26.1
  - @amritk/validation@0.6.2
  - @amritk/resolve-refs@0.11.0
  - @amritk/asyncapi@0.3.9
  - @amritk/lint@0.10.1

## 0.28.1

### Patch Changes

- Updated dependencies [9d6b0ee]
  - @amritk/yaml@0.8.1
  - @amritk/lint@0.10.1

## 0.28.0

### Minor Changes

- 6985bcf: `resolveRefsFromFile` takes a `bundle` option: each `$ref` target in another document is hoisted into the root's `$defs` once and its refs point there, a ref into the root is kept as written, and a ref that points inside another document's definition hoists that whole definition and points into it. The output is one document whose refs all resolve inside it. A document that declares an absolute `$id` is embedded whole under `$defs` with that `$id` kept, so its own `#/...` pointers still read against it, and refs to anything in it name it by that `$id` URI — the form JSON Schema defines for a bundled resource, where a `#/...` pointer running into it is not one it promises to resolve; a ref by an embedded resource's `$id` is kept as written for the same reason. A ref from inside an embedded resource names its target by absolute URI, or is inlined when the target has none, rather than written as a `#/...` pointer that would name the wrong resource. A document with a relative `$id` is still inlined. Types generated from an embedded document's definitions are named from their path inside it (`CommonMoney` for `common.json`'s `Money`).

  `mjst` now bundles a schema with cross-file or remote `$ref`s instead of inlining it, so the generated code changes for those schemas: each shared definition is one named type file, as it is when the same definitions sit in one file, where before every use of a shared schema — internal refs included, once any `$ref` crossed a file — was emitted as its own inline copy. On schemas whose definitions reference each other in layers that was exponential: a 104-definition schema split into two files generated 143 MB in 22 s and now generates 613 KB in 0.2 s, identical to the single-file output. Schemas whose refs all stay in one document are unaffected.

### Patch Changes

- Updated dependencies [6985bcf]
- Updated dependencies [acd9933]
- Updated dependencies [3296a16]
  - @amritk/resolve-refs@0.10.0
  - @amritk/lint@0.10.0

## 0.27.3

### Patch Changes

- 82c8960: `mjst lint` loads less at startup. A run on a single file no longer imports `fast-glob`, which is now loaded only for a glob, a directory or several paths. `@amritk/resolve-refs` is loaded only when `$ref` resolution is on, so a `--no-resolve` run skips it; a default run still loads it. On a tiny OpenAPI file this takes about 30–55 ms off a run with a ruleset of plain style checks on Node, and about 25–45 ms off runs on Bun, with or without `-r oas`. The Node `-r oas` gain is within run-to-run noise.
- Updated dependencies [c462f78]
  - @amritk/lint@0.9.0

## 0.27.2

### Patch Changes

- Updated dependencies [a46c816]
  - @amritk/validation@0.6.1
  - @amritk/helpers@0.26.0
  - @amritk/adapters@0.6.10
  - @amritk/asyncapi@0.3.8
  - @amritk/generate-examples@0.8.12

## 0.27.1

### Patch Changes

- Updated dependencies [148a651]
- Updated dependencies [147bf5d]
- Updated dependencies [148a651]
  - @amritk/lint@0.8.0
  - @amritk/validation@0.6.0
  - @amritk/adapters@0.6.9

## 0.27.0

### Minor Changes

- cee59ae: Name `integer` in type errors, and make the generated output compile in a strict project unchanged.

  - **`type: integer` reports "must be integer".** A fractional value for an `integer` property was told it "must be number", which it already was. The validator, coercer and repairer now report the declared type (`/retries must be integer`, `must be integer or null`), as the runtime interpreter and Ajv already did. The strict parser does the same (`expected integer, got number`). This changes error text: anything that matched on the old "must be number" message for an `integer` schema needs updating.
  - **The output type-checks under `noPropertyAccessFromIndexSignature`.** The generated code read properties off a `Record<string, unknown>` with a dot, which that flag rejects with `TS4111` in every generated file. Property reads now use the bracket form (`obj["name"]`), and the generated-code type tests compile with the flag on. Engines compile both forms to the same load, so this costs nothing at runtime. **Breaking for direct callers:** `safeAccessor` in `@amritk/helpers` now returns the bracket form for plain identifiers too (`input["name"]`, not `input.name`).
  - **`--banner` passes line comments through.** Text that starts with `//` is emitted as written instead of wrapped in a JSDoc block, so `--banner "// @ts-nocheck"` works. Text that mixes comment and plain lines is still wrapped. TypeScript only honors that directive as a line comment.
  - **Docs.** The CLI README now says up front that a project type-checking the output wants `--import-ext js`, since the `.ts` default needs `allowImportingTsExtensions`.

### Patch Changes

- cee59ae: Name the kinds a union accepts when no branch takes the value's kind, and warn about `null` when moving off Ajv.

  - **A failing `anyOf` / `oneOf` names the accepted kinds when the value matches none of them.** With `--branch-errors` (and always in `@amritk/runtime-validators`), a value whose kind no branch accepts used to get only "must match a schema in anyOf", which names no field and no reason. It now also gets one `type` error naming what the union accepts: `'true'` against an object-or-`false` union reports `must be object or boolean`, with `params.type` set to `['object', 'boolean']`. Kinds from a multi-type branch or a nested union are flattened into the list. Nothing is claimed when a `oneOf` failed by matching more than one branch, or when a branch could not explain itself. The generated validators and the interpreter build the same error, and the parity suite checks that.
  - **Docs.** The Ajv migration notes now warn that a caller treating a rejected document as absent will silently drop any block holding a `null` that Ajv used to coerce, and say how to keep the old behavior on purpose.

- Updated dependencies [cee59ae]
- Updated dependencies [cee59ae]
  - @amritk/validation@0.5.0
  - @amritk/helpers@0.25.0
  - @amritk/adapters@0.6.9
  - @amritk/asyncapi@0.3.7
  - @amritk/generate-examples@0.8.11
  - @amritk/api@0.16.7
  - @amritk/lint@0.7.1
  - @amritk/resolve-refs@0.9.0

## 0.26.2

### Patch Changes

- e6b3655: Repair through map keys, and make `--branch-errors` free again on valid input.

  - **`repairX` repairs positions under `additionalProperties` and `patternProperties`.** The position lookup walked `properties`, `prefixItems` and `items` only, so anything reached through a map key came back with no repairs and the document stayed invalid: `{ inMap: { anyKey: {} } }` against an `additionalProperties` object with a required `name` was left unrepaired. A key now goes to the first pattern it matches, then to `additionalProperties`, the same division the validator and the coercer draw. A declared or pattern-claimed key with nothing to repair toward is never repaired toward `additionalProperties`.
  - **`--branch-errors` costs nothing on a combinator that passes.** Each `anyOf` / `oneOf` branch used to be tested by an inline closure that collected its errors as it went, so valid input paid for an error array per branch, and inside a map walk the closure made the engine allocate a scope for every key. A failing branch is now explained by a hoisted `_explainN(value, path)` that runs only after the combinator has failed. On valid input the generated validator does exactly what it does with the option off. Error output is unchanged.
  - **Docs.** The `coerceX` speedup over Ajv is stated as what it is: the cost of the clone Ajv needs when it may not mutate its input. In-place Ajv on a large document can come out modestly ahead. `repairX` is described as an autofix tool rather than a stricter validator: accepting only `valid` with an empty `repairs` gives exactly `coerceX`'s verdicts. The migration notes say that `null` is the difference from Ajv you will meet most.

- Updated dependencies [e6b3655]
  - @amritk/validation@0.4.1
  - @amritk/adapters@0.6.8

## 0.26.1

### Patch Changes

- Updated dependencies [d73d1af]
  - @amritk/generate-markdown@0.12.0

## 0.26.0

### Minor Changes

- 10ea3b0: `mjst lint` no longer lints the salvage of a malformed `$ref`-referenced YAML file. A referenced file with a YAML parse error, or with more than one `---` document (of which only the first was read), is now reported as an `unresolved-ref` finding at the `$ref` that names it, with the file's path and the problem's `line:col` — so a run that used to pass on silently corrupted data now fails. Duplicate keys in a referenced YAML file are still accepted (last value wins), as in a referenced JSON file.

  YAML parse errors from `mjst` AsyncAPI generation now name each problem's `path:line:col`, and a multi-document refusal points at the `---`/`...` marker the second document follows. The wording of both changed: `Failed to parse YAML: <path>:<line>:<col>: …` (the path is no longer repeated in the header) and `<path>:<line>:<col>: this file contains multiple YAML documents (another one follows this marker); …`. `unresolved-ref` messages and `Failed to resolve $refs` errors no longer start with a stray `Error: `.

  The linted document (and an AsyncAPI or JSON Schema input) is no longer read and parsed a second time when it carries cross-file `$ref`s; on an 11 MB YAML spec this takes the resolve step from ~970 ms to ~550 ms.

  A multi-document (`---`) root is now resolved one document at a time, each as a root of its own: `#/…` — and a `$ref` naming the root file, or one pointing back at it from a referenced file — means the document the reference is written in. Previously only the first document's `$ref`s were resolved (cross-file refs in later documents, including missing files, were silently skipped), and a stream with only internal refs resolved each `#/…` against the array of documents and reported it unresolved. The resolved view keeps the linted shape: an array of documents, addressed as `$[i]` in rules, whether or not a rule is `resolved`. Findings and `unresolved-ref`s land on the right document's lines; a failure inside a referenced file is anchored at the start of the document that pulled it in.

  `@amritk/resolve-refs`: new `rootDocument` option on `resolveRefsFromFile` — the root's already-parsed value. When set, the root file is neither read nor parsed; its location still anchors relative refs, `allowedRoots`, and `origins`. The value is only read, never written to or aliased into the result.

- d9e08e1: Harden the YAML parser adapter and the YAML edit model.

  This is a `minor` because results change for documents that used to lint clean or fix cleanly: a document that previously passed can now get parser findings from the new `@amritk/yaml` diagnostics, findings in CR-only files move to different line numbers, and the edit model no longer treats a non-canonical index segment such as `'01'` as an index.

  - A mapping key built from nested aliases no longer hangs linting: the position index now renders keys with `@amritk/yaml`'s budgeted `keyText` instead of its own unbounded copy.
  - A document whose projection exhausts its budget (an alias bomb in values, or excessive projection depth) is reported as an error diagnostic at the start of that document, with `undefined` data, instead of throwing out of `createDocument`, `lint`, and the CLI.
  - Parser-level YAML diagnostics now carry the parser's stable `code` (e.g. `DUPLICATE_KEY`, `UNKNOWN_DIRECTIVE`). Lint findings still report `code: 'parser'`.
  - Line numbers treat a lone CR and CR LF as one line break each (YAML 1.2 §5.4), so positions in CR-only files match the parser; JSON positions follow the same rule.
  - Fixes now apply under a null key (`~: 1`), an alias key (`*k : 1`), and a collection key (`? [a, b]`): the edit model addresses keys by the same text `toJS` projects. A sequence index segment must now be canonical (`'1'`, not `'01'` or `' 1'`), otherwise the edit is a no-op.

- 7aad726: Resolve YAML finding positions on demand instead of indexing every node up front.

  `parseYaml` used to walk the whole document after parsing to record a range for every path, which cost more than the parse itself on a large spec (on OpenAI's 2.8 MB OpenAPI document, lint's YAML parse drops from ~110 ms to ~40 ms, and a full `lintDocument` run with the OpenAPI ruleset from ~250 ms to ~140 ms). A lookup now walks from the root along the requested path and returns the same range the index did for every path — merged keys, merge lists, aliases, duplicate keys, multi-document streams, and the `closest` fallback included. Repeated candidates reached through aliased duplicate keys are folded and merged-key answers are cached, so a lookup stays linear in the document even for hostile alias and merge shapes, and a lookup that exhausts its work budget falls back to following the value `toJS` keeps rather than an unrelated shadowed node.

  One deliberate change: a key brought in by `<<` now resolves to the value `toJS` takes it from. When a merge source itself merges (`s: &s {<<: *b, a: 1}` merged into `m`), its own `a` wins, as it does in the data; the index used to point at `b`'s `a`. A duplicated key inside a merge source likewise resolves to its last occurrence.

  The opt-in `incompatibleValues` check now runs its own linear scan. A non-finite value reached through several aliases is reported once instead of once per alias path, a merged non-finite value that lands in the data behind a duplicate key, which the old walk skipped, is now reported, and merged values follow the same `toJS` rule as positions (so `{<<: {<<: *b, a: .inf}}` reports the `.inf` the data holds, and a value the source overrides is no longer reported).

### Patch Changes

- 2247615: `coerceX` now coerces inside `anyOf`, `oneOf`, `allOf` and `if`/`then`/`else`, and beside a `$ref`. Before, a union coerced a scalar only when every branch was a plain scalar type. An object branch, a `$ref`, a constrained scalar or a nested union left the whole position untouched, so `{ enabled: "true" }` under `anyOf: [string, { enabled: boolean }]` was rejected, even though the same `{ type: "boolean" }` outside a union was coerced.

  The order at a union is observable, so here it is:

  1. A branch the value already matches, as written, wins, and nothing is coerced. Under `anyOf: [{ type: "string" }, { const: false }]`, `false` stays `false`. Ajv turns it into `"false"` because it coerces into the first branch that will take the value.
  2. Otherwise each branch coerces the value its own way, and a result counts only if that branch then matches it. "Matches" is the validator's own verdict for that branch.
  3. If the branches that match after coercion disagree on the value, nothing is coerced and the validator reports the value as written. If they agree, that value is taken. The order the branches were written in never changes the answer.

  `allOf` coerces through each subschema in turn. `if`/`then`/`else` coerces toward `then` when the value, as it stands after the node's own properties were coerced, matches `if`, and toward `else` otherwise.

  `coerceX` is faster than Ajv's `coerceTypes` on every case in the new `bench:validators:coerce` comparison, on Bun and on Node. Against Ajv cloning its input first, it is 3–36× faster on valid input, 1.4–2× on input that needs coercing, and 1.6–3.4× on input that cannot be coerced. Three changes make that happen:

  - A valid document is answered by `isX` and handed back as the same object, without being walked, wherever `isX` is a standalone guard.
  - Union branch tests are emitted as plain functions instead of closures.
  - The walks only check `Object.hasOwn` on a value that is about to be written.

  A boolean check of a `$ref` inside `validateX` (an `anyOf`/`oneOf`/`not`/`if` branch, or an array tail) now calls the target's `isX` instead of its `validateX`, so a branch that fails builds no errors. Such files now import `isX` too.

  This changes behaviour. Values that used to be rejected under a union, an `allOf` or a condition may now be coerced and accepted. A union with a constrained scalar branch is now judged branch by branch: under `anyOf: [{ type: "string", minLength: 3 }, { type: "number" }]`, `"7"` becomes `7` where it used to stay `"7"` and fail. `coerceUnion` also counts two offered types that coerce to the same value as one reading, so `"1"` under `number | integer` becomes `1` instead of being declined.

- 6aa5e62: The coercing `parseX` now returns exactly what `coerceX` returns whenever `coerceX` accepts the document, and only repairs what `coerceX` would reject. That holds through `anyOf`, `oneOf`, `allOf`, `if`/`then`/`else`, `$ref` and recursion, and a differential test pins it over random schemas.

  Before, a union, `allOf` or `if` in a parser was checked but never coerced into:

  - `{ enabled: "true" }` under an `allOf` of a `$ref`'d union came through untouched.
  - `5` under `anyOf: [string, { const: false }]` was repaired to `""`.
  - Some already-valid documents were rewritten: `{}` under `anyOf: [{ type: integer }, { allOf: [...] }]` became `1`.

  A scalar definition reached through `$ref` (`{ type: "number" }`) repaired `"-1"` to `0`, where the same schema written inline as a property coerced it to `-1`.

  How it works: a definition whose own tree has `anyOf`/`oneOf`/`allOf`/`if`/`not` now carries an exact test (`matchesX`) and the validator's coercion walk (`coerceXInput`) in front of its repairing parser. Every definition such a one reaches through `$ref` carries them too. The repairing parser becomes the private `_parseXRepair`, and the index barrel now leaves out any export whose name starts with `_`.

  This changes behaviour and output:

  - Parse output changes for schemas with combinators: documents that used to be repaired are now coerced, and already-valid ones are returned unchanged. Parser code grows for such schemas, to about twice its size on a large OpenAPI document. Schemas without combinators emit exactly what they did before.
  - A scalar definition now coerces its value the way a property of the same type does.
  - `strict` and `stripUnknown` parsers are unchanged.
  - Generated validators test each `anyOf`/`oneOf`/`not`/`if` branch through a named, shared function instead of an IIFE. JavaScriptCore allocated that IIFE's closure on every call. On a union-heavy config this makes `coerceX` about 2× faster on Bun, and `validateX` gains the same way. Output size is unchanged within 0.3%.
  - A boolean test of a `$ref` calls the target's `isX`, so a failing branch builds no errors.
  - The parser no longer declares nested shape checks and `_every…` item loops that no fast path reads. They were `TS6133` errors under `noUnusedLocals` on 37 of the 38 such cases in the OpenAI spec.

  `@amritk/helpers` adds `@amritk/helpers/coercion-runtime` (`coerceScalar`, `coerceUnion`, `valuesEqual`, `allUnique`, `everyItem`, `escapePointer`). It is byte-identical to the runtime a validator build emits, and a test enforces that.

  `bench:validators:node` and `bench:parsers:node` run under Node again. They import the generator through the package entry instead of extensionless source paths.

- Updated dependencies [10ea3b0]
- Updated dependencies [2247615]
- Updated dependencies [d9e08e1]
- Updated dependencies [7aad726]
- Updated dependencies [6aa5e62]
- Updated dependencies [5c5f803]
- Updated dependencies [798a95c]
- Updated dependencies [7f70372]
- Updated dependencies [bf3b98c]
- Updated dependencies [00c17a9]
- Updated dependencies [0d5bad4]
- Updated dependencies [5a0dc30]
  - @amritk/resolve-refs@0.9.0
  - @amritk/validation@0.4.0
  - @amritk/lint@0.7.0
  - @amritk/helpers@0.24.0
  - @amritk/yaml@0.8.0
  - @amritk/adapters@0.6.8
  - @amritk/asyncapi@0.3.6
  - @amritk/generate-examples@0.8.10

## 0.25.1

### Patch Changes

- aa8ea0b: Load the generator pipeline (validation engines, adapters, `$ref` resolver, AsyncAPI extraction, example and contract emitters) only once a run needs it. `mjst --help` and `mjst --version` no longer import it, which roughly halves their startup time.
- Updated dependencies [8d2c7ac]
- Updated dependencies [b39bb2e]
- Updated dependencies [69cfe7d]
- Updated dependencies [c1d153b]
- Updated dependencies [2d03b3c]
- Updated dependencies [cba72f4]
- Updated dependencies [18903c4]
- Updated dependencies [1e29978]
- Updated dependencies [781f5a0]
- Updated dependencies [7a15021]
- Updated dependencies [c3bb2b4]
- Updated dependencies [475d7e8]
- Updated dependencies [d8f6272]
- Updated dependencies [a7bf02b]
- Updated dependencies [fc7276d]
- Updated dependencies [8ef66cd]
- Updated dependencies [de09d82]
  - @amritk/api@0.16.6
  - @amritk/asyncapi@0.3.5
  - @amritk/generate-examples@0.8.9
  - @amritk/helpers@0.23.3
  - @amritk/validation@0.3.2
  - @amritk/lint@0.6.2
  - @amritk/resolve-refs@0.8.0
  - @amritk/yaml@0.7.3
  - @amritk/adapters@0.6.7

## 0.25.0

### Minor Changes

- 342c453: Let a schema choose how a property table marks required properties, and make the **Required** column the default.

  `x-mjst.markdown.table.required` is now `"column"` or any other string. `"column"` — the default — renders a **Required** column with a ✅, dropped when no row is required. Any other string is a suffix put right after each required property's name, as markdown or inline HTML, appended exactly as written: `"*"` hugs the name, `" *"` does not, and `""` marks nothing. Line endings become spaces and live `|`s are escaped so a suffix cannot break its row. `MarkdownOptions.table.required` and `mjst markdown --required-style <text>` take the same values.

  ```json
  {
    "x-mjst": {
      "markdown": { "table": { "required": "<br><sub><i>required</i></sub>" } }
    }
  }
  ```

  | Property                             | Type     | Description       |
  | ------------------------------------ | -------- | ----------------- |
  | `host`<br><sub><i>required</i></sub> | `string` | The host to bind. |
  | `port`                               | `number` | The port to bind. |

  **Breaking:** tables that set no `required` now get the **Required** column instead of `` `name` _required_ ``; set `"required": " _required_"` to keep the old output. `"marker"` is no longer a keyword — it is read as a literal suffix like any other string, so replace it with `" _required_"`. `--required-style` no longer rejects values other than `marker` and `column`.

- f9354c2: Read documentation settings from `x-mjst` instead of `x-doc`.

  The docs now share mjst's one vendor extension with the type generators, and a key means what its position says. Everything the markdown renderer reads moves under `x-mjst.markdown` — on the root it configures the pages, on a property it documents that property — and `hidden`, which is not about markdown in particular, sits on `x-mjst` itself beside hints like `brand`:

  ```json
  {
    "x-mjst": {
      "markdown": {
        "pages": [{ "id": "advanced", "file": "advanced.md" }],
        "table": { "required": "*" }
      }
    },
    "properties": {
      "userId": {
        "type": "string",
        "x-mjst": { "brand": "UserId", "markdown": { "page": "advanced" } }
      },
      "debugToken": { "type": "string", "x-mjst": { "hidden": true } }
    }
  }
  ```

  A `$ref` site's `x-mjst` still merges with its definition's key by key, and `markdown` merges key by key again, so a ref site that names a page or adds a brand keeps the definition's examples.

  **Breaking:** `x-doc` is no longer read. Move `"x-doc": { … }` to `"x-mjst": { "markdown": { … } }`, and `x-doc.hidden` to `x-mjst.hidden` — a `hidden` left under `markdown` throws rather than being ignored, since ignoring it would publish the option it was meant to hide.

### Patch Changes

- Updated dependencies [342c453]
- Updated dependencies [2c9b852]
- Updated dependencies [f9354c2]
  - @amritk/generate-markdown@0.11.0
  - @amritk/helpers@0.23.2
  - @amritk/validation@0.3.1
  - @amritk/adapters@0.6.6
  - @amritk/asyncapi@0.3.4
  - @amritk/generate-examples@0.8.8

## 0.24.0

### Minor Changes

- 8751e86: Let a schema drop the **Type:** line from its headings, and keep an enum's values on the page when a type label is hidden.

  The root `x-doc.headings.type` takes `auto` (the default: every heading states its type, as before) or `never`, which drops the **Type:** line under every property heading on every page. **Required** stays. `MarkdownOptions.headings.type` and `mjst markdown --type-label <auto|never>` override it.

  ```json
  { "x-doc": { "headings": { "type": "never" } } }
  ```

  An enum's **Allowed values:** line used to be skipped whenever the property's type label spelled the values out, even when that label was not printed. Hiding the label therefore hid the values too. The line is now skipped only when the reader can see the label. This also fixes `x-doc.table.type: 'never'`: an enum under a type-less table now gets a block below its row listing its allowed values, and the row links to it. Schemas that use that setting will see new `### name` blocks, so regenerate and read the diff.

### Patch Changes

- Updated dependencies [8751e86]
  - @amritk/generate-markdown@0.10.0

## 0.23.0

### Minor Changes

- 3a1eb80: The property table a `layout: 'table'` renders is now the schema's to shape,
  through a root `x-doc.table`, and its defaults changed. Every page generated
  with a table looks different afterwards, so regenerate and read the diff.

  ```json
  {
    "x-doc": {
      "table": { "type": "never", "requiredFirst": true }
    }
  }
  ```

  | Member          | Values                              | What it decides                                |
  | --------------- | ----------------------------------- | ---------------------------------------------- |
  | `type`          | `auto` (default), `always`, `never` | The **Type** column                            |
  | `default`       | `auto` (default), `always`, `never` | The **Default** column                         |
  | `required`      | `marker` (default), `column`        | Where requiredness is said                     |
  | `requiredFirst` | `false` (default), `true`           | Whether the required properties head the table |

  Root only, so every table on every page agrees;
  `generateMarkdownFiles(schema, { table })` and `mjst markdown`'s
  `--type-column`, `--default-column`, `--required-style` and `--required-first`
  override it per member.

  **`auto` is new, and it is the default for both columns.** A column is rendered
  when a row fills it with something the reader could act on — **Default**
  already worked that way, and **Type** now does too. A table whose every row
  would say `object`, or state no type at all, drops the column; one with enums,
  arrays or maps (`"comma" | "brackets"`, `string[]`, `Record<string, Target>`)
  keeps it, and so does one where every row is `string`, that being a fact about
  the options rather than the absence of one.

  **Requiredness defaults to `marker`**, so the `Required` column is gone unless
  a schema asks for it back with `"required": "column"`:

  ```md
  | `organization` _required_ | Identity of the organization publishing the SDKs… |
  ```

  On a real page five rows in twenty are required, so the column carried one bit
  and a lot of blanks, and on a narrow viewport it took the width from
  **Description**.

  **`requiredFirst` heads each table with the properties that have to be filled
  in**, for a reader skimming for exactly that. It stays one table — the order
  groups them and the marker (or the column) still says which is which — and it
  is a stable partition, so `sort` and `x-doc.order` decide the order within each
  group. The blocks below a table follow their rows, so they are reordered with
  them.

  **A row now links to the property's own section on the same page.** Linking was
  already there but gated on the page differing, so a property with a `###`
  section directly below the table — its example, its notes, its own nested table
  — was left an inert code span, and a reader had to scroll and search for it. It
  is a link now (`[`organization`](#organization)`), and a property whose
  section lives on another page gets the anchor as well
  (`configuration/typescript.md#packagename`) rather than just the file.

  Only the properties that actually have a heading are linked. Most rows in a
  table say everything they have to say and get no section at all, and a link to
  an anchor no heading answers takes the reader nowhere with nothing in the
  markdown that looks wrong — so the heading itself claims the anchor as it
  renders, and the row reads back what it claimed. Anchors follow GitHub's rules,
  slugged from the text the heading renders as rather than its markdown, and a
  page that carries a name twice numbers the second `#name-1`. A cross-page anchor
  is the one that is not numbered: a page's anchors are that page's to hand out.

- 6453b6d: Add `--validators-only`: emit the validator half and no parser.

  Every run that was not `--types-only` carried a parser, whether or not anything
  asked for one. `--validators` added `isX`/`validateX` _beside_ a parser rather
  than instead of one, so the library's own default — a type and the functions that
  judge it, nothing that builds a value — had no spelling on the CLI. Generating
  code that only ever judges input it did not produce meant taking a parser along
  and ignoring it.

  `--validators-only` is the mirror of `--types-only` at the other end of the
  ladder: one run with nothing that rewrites a document, the other with nothing
  that executes at all. It implies `--validators`, so it does not need it as well,
  and `--check`, `--coerce` and `--repair` shape its output exactly as they shape
  `--validators`. It is rejected alongside `--types-only` and `--out-file`, for the
  same reasons `--validators` already was.

  `--validators` itself is unchanged and still emits a parser, so nothing existing
  moves.

### Patch Changes

- 6453b6d: Rename `@amritk/parsers` to `@amritk/validation`.

  The package composes two engines and reaches seven modes — `types`, `guard`,
  `validate`, `check`, `coerce`, `repair`, `parse` — and `parsers` named the one of
  them its dominant engine cannot express. Six of the seven come from the validator
  engine; the parser engine supplies `parse` alone, and the package's own default
  (`['types', 'guard', 'validate']`) emits no parser at all, so the name described
  a mode that is absent from a default build.

  Nothing moves but the name. No export, option, mode or emitted byte changes, and
  `@amritk/parsers` never reached npm — the release that would have published it
  failed on that package alone, so there is no deprecation to follow and no
  version of it for anyone to be holding.

- Updated dependencies [845f625]
- Updated dependencies [3a1eb80]
- Updated dependencies [6453b6d]
  - @amritk/helpers@0.23.1
  - @amritk/validation@0.3.0
  - @amritk/generate-markdown@0.9.0
  - @amritk/adapters@0.6.5
  - @amritk/asyncapi@0.3.3
  - @amritk/generate-examples@0.8.7

## 0.22.0

### Minor Changes

- fcb615d: Explain a failing `anyOf` / `oneOf` with the errors of the branch that was
  plainly the one meant. In generated validators this is `--branch-errors`, off by
  default; the interpreter does it always, on the cold path it already had.

  "must match a schema in anyOf" names no field and no reason. The branch errors
  are computed anyway to answer the yes/no question, and generated validators threw
  all of them away — so a typo in one field of a union-rooted definition pointed at
  the whole object rather than at the field.

  Both now select a branch by the same rule. Branches that rejected the value's
  _kind_ are dropped first: a branch wanting a string has nothing to say about an
  object, which leaves a `string | { … }` union — the commonest shape in a
  hand-written config schema — with the one branch that was talking about this
  value. When several survive they all describe the same kind of value, and the tie
  is broken the way a discriminated union reads from the outside. Nothing extra is
  reported when no branch stands out; "the branch with the fewest errors" would
  answer here too, and answers wrongly on `oneOf: [aReference, theActualThing]`.

  **Why it is a flag.** Collecting branch errors costs about 30% of the throughput
  of a _valid_ instance against a union-rooted schema, because each branch is
  handed a collector it closes over. Off, the generated code is exactly what it
  would be without the option — no buffer, no collector, byte for byte. On, the
  buffer is created by the first branch that has something to put in it, so a value
  matching the first branch still allocates nothing; an eagerly-created one cost
  40% rather than 30%.

  The combinator's own error still comes first, so code matching on `keyword ===
'anyOf'` is unaffected. Errors a reported branch produces now carry their real
  instance path.

- 667df39: `--validators` now emits one directory instead of two, and there is a new
  `--check`.

  **What changes for you.** A run with `--validators` used to produce two trees:
  the parsers at the output root, and a parallel `validators/` subtree holding
  `validateX` / `isX`. It produced two of everything, including two declarations of
  the same `X` — structurally identical, but two things to keep in step, and two
  import paths to remember. There is now one tree:

  ```
  workflow.ts         export type Workflow, plus isWorkflow / validateWorkflow
  workflow.parse.ts   parseWorkflow, importing the type from ./workflow
  validation-result.ts
  index.ts            a barrel over all of it
  ```

  So `import { validateWorkflow } from './generated/validators/index.js'` becomes
  `import { validateWorkflow } from './generated/index.js'`, and the parser half
  moves from `workflow.ts` to `workflow.parse.ts`. Under `--schema-dir` and
  `--input asyncapi` the same thing happens per schema: each schema's own
  subdirectory carries both halves, and the top-level `validators/` mirror is gone.
  Importing from the generated `index` — which is what the README has always shown
  — you will not notice the move at all; a deep import into `validators/…` needs
  the path updated.

  Only runs asking for validators change shape. `mjst generate --out-dir …` on its
  own, with `--types-only`, or with `--strict`, emits exactly the files and names it
  emitted before: with no validator half there is nothing to collide with, so the
  parser keeps `workflow.ts` and its own type, and no `validation-result.ts` is
  written.

  The point of it is that there is now exactly one `export type Workflow` in the
  output, and the guard, the validator and the parser are all talking about it. Two
  trees could only promise that; one directory means it.

  **`--check`.** A new flag, gated behind `--validators` like `--coerce` and
  `--repair`, emitting `checkX` beside `validateX`. It returns the same
  `ValidationResult`, carrying only the error that stopped it: where `validateX`
  walks the whole document to collect every violation, `checkX` gives up at the
  first and costs a single error object. Reach for it when a failure has to be
  reported but only the first thing wrong matters — a service refusing to boot on a
  bad config does not need the other nine. When nothing has to be reported at all,
  `isX` is cheaper still, since it builds no error object.

  Under the hood the CLI now drives `@amritk/validation` — one call, one options
  object — instead of calling `@amritk/generate-parsers` and
  `@amritk/generate-validators` positionally and stitching their output together.
  One consequence worth naming: `--unknown-keys` reached the validators but was
  silently dropped for the parsers on the `--input asyncapi` path. It now reaches
  both.

- 3a26591: Add `--repair`: validators that coerce, validate, and then repair — reporting the
  errors they repaired.

  `--coerce` moves a value that is already right but written in the wrong type, and
  substitutes nothing. A coercing parser substitutes freely and reports nothing. The
  gap between them is the common case: a document you want to accept as far as it
  can be accepted, while still being told what you had to accept it _despite_.

  `repairX(input)` returns `RepairResult<T>` — `{ valid: true, value, repairs }`, or
  `{ valid: false, value, errors, repairs }` when something could not be repaired. It
  coerces, runs the very same `validateX`, repairs each rejected position to a value
  the schema itself supplies — a `default`, a `const`, the first `enum` member, or a
  fallback built to satisfy that position's own bounds — and re-validates, until the
  document is accepted or nothing further can be repaired.

  **The repairs are the validator's own errors.** Not a parallel account of what went
  wrong, but the same objects, with the same `path`, `keyword` and `params` the value
  would have been rejected with. That is the point of driving repair from the errors
  rather than threading a collector through the emitters: a caller logging a repair
  logs exactly what a rejection would have said, and the two cannot drift apart
  because there is only one of them.

  Read the verdict by the tolerance you want. A document needing nothing is `valid:
true` with an empty `repairs`. One fully repaired is `valid: true` with a non-empty
  one, so `valid` alone does not tell you the input was clean — check `repairs.length`
  when that matters. One that could not be fully repaired is `valid: false` carrying
  both what was repaired and what is still wrong with the value handed back.

  **How much it will substitute.** Everything `@amritk/generate-parsers` substitutes in
  its coercing mode, down to fabricating an `"xxx"` for a `minLength: 3` and building a
  whole object for a root that arrived as `"nope"`. A differential test pins that: the
  same schema and the same document through both engines produce the same result. They
  can, because `getDefaultValue` and `generateDefaultFromPattern` moved into
  `@amritk/helpers` and both now read one table rather than two that agree today. The
  one deliberate difference is `minItems`, where a short array is padded here and left
  short by the parser — so the parser can hand back a document its own schema rejects
  and this cannot.

  The input is never modified, everything a repair did not touch is shared rather than
  copied, a position is repaired at most once so an unsatisfiable schema reports rather
  than spins, and whatever comes back `valid: true` is a value `validateX` accepts.

  Off by default; on the CLI it is `--repair`, which implies `--coerce` and needs
  `--validators`. Also documents `coerce` and `branchErrors` in the
  `buildValidatorSchema` signature, which the README and AI.md had not caught up with.

- 3670138: Add `--coerce`: generated validators that coerce scalars toward what the schema
  declares, and then validate.

  For every type `X`, a `coerceX(input) => { valid: true, value } | { valid:
false, errors }` is emitted alongside the existing `validateX` and `isX`, which
  are unchanged. Off by default and free when off.

  **Nothing is substituted.** A value that cannot be coerced into a valid one
  reaches the validator untouched, so the error names what the caller actually
  wrote, with the keyword and params that rejected it. `maxRetries: "many"` is an
  error, not a `0`. And the constraint keywords run on the coerced value, so `"3"`
  against `{ type: 'integer', minimum: 5 }` becomes `3` and _then_ fails
  `minimum` — an answer neither a strict parser nor a repairing one can give.

  **The input is never modified.** `value` is the input itself when nothing needed
  coercing, and otherwise a copy sharing everything the coercion did not touch, so
  callers do not pay for the defensive clone an in-place coercer forces.

  **More precise than Ajv, in the safe direction.** The table is Ajv's
  `coerceTypes` minus the cells where Ajv guesses: no whitespace-to-zero
  (`Number(" ")` is `0`), no `0x`/`Infinity` strings, no trailing-point numerals,
  and nothing coerced to or from `null` — `null` is a JSON value in its own right
  and usually means "not set". Every value this coerces, Ajv coerces to the same
  value, which is pinned as a property over the whole table and structurally over
  a fuzz: a migration off Ajv never changes a value, it turns some of Ajv's silent
  repairs into errors instead. Leading zeros and exponents stay, both being
  ordinary ways to write a number in a YAML file.

  **Unions are coerced when the answer is forced.** At a position offering several
  scalar types — an array-form `type`, or a union of scalar branches — the value is
  coerced only if exactly one of them can take it, so `string | { … }` turns `7`
  into `"7"` while `number | string` leaves `true` alone and lets the validator
  say what is wrong with it. A value that is already one of the offered types is
  left alone. Ajv instead walks its own coercion list in order, which makes `"1"` a
  number under `["number", "string"]` and a string under `["string", "number"]`;
  the answer should not depend on the order the union was written in.

### Patch Changes

- eb52b44: Stop warning about `--force` on every run. The flag has been a no-op since
  0.21.0 and stays one — but it is in the old docs, so everyone who followed them
  got a line of noise on every build for a flag that now merely describes the
  default. It is still accepted, and the help text still says it is deprecated,
  which is where someone looks when they are ready to clean a script up.
- Updated dependencies [9b0fb68]
- Updated dependencies [fcb615d]
- Updated dependencies [cacfeae]
- Updated dependencies [e786470]
- Updated dependencies [5c0f50f]
- Updated dependencies [9a1260e]
- Updated dependencies [f699039]
- Updated dependencies [3a26591]
- Updated dependencies [3670138]
  - @amritk/validation@0.2.0
  - @amritk/helpers@0.23.0
  - @amritk/adapters@0.6.4
  - @amritk/api@0.16.5
  - @amritk/generate-examples@0.8.6
  - @amritk/lint@0.6.1
  - @amritk/resolve-refs@0.7.1
  - @amritk/asyncapi@0.3.2

## 0.21.1

### Patch Changes

- Updated dependencies [c1ab994]
  - @amritk/generate-validators@0.18.0
  - @amritk/generate-parsers@0.24.0
  - @amritk/helpers@0.22.0
  - @amritk/adapters@0.6.3
  - @amritk/asyncapi@0.3.1
  - @amritk/generate-examples@0.8.5

## 0.21.0

### Minor Changes

- 017bc0c: Add the `mjst markdown <schema>` subcommand: renders a JSON Schema as
  documentation with `@amritk/generate-markdown`. It writes the prose reference
  pages by default (`--out-dir`, `--file`, `--title`, `--language`, `--layout`,
  `--sort`, `--heading-level`), or with `--table` splices the HTML config table
  into a markdown file between its markers (`--readme`).

### Patch Changes

- Updated dependencies [017bc0c]
  - @amritk/generate-markdown@0.8.0
  - @amritk/generate-parsers@0.23.0

## 0.20.0

### Minor Changes

- c12bcf3: Key channel contracts on the wire tag a payload declares, not the AsyncAPI message name.

  **Breaking:** `stripDiscriminator(payload, discriminator, messageName)` is now
  `stripDiscriminator(payload, discriminator)` and returns `{ schema, tag? }` — the
  message name is no longer an input, because the payload's own `const` is the
  better answer. Contract keys change for any document whose message names differ
  from its wire tags.

  A payload usually states its tag itself (`type: { const: 'bot_added' }`), and
  that value is what arrives on the wire. Keying on the message name instead
  emitted contracts listening for frames that never come, and skipped every
  message whose name disagreed — the AsyncAPI _name_ is a document-authoring
  handle that 2.x messages inside a `oneOf` often do not have at all. The name is
  now only the fallback for a payload that pins nothing. On the vendored Slack RTM
  document, `mjst --input asyncapi --message-contracts` goes from 0 of 47 messages
  (2.6) and 3 of 47 (3.0) to 45 of 47 in both majors; the two dropped are genuine
  collisions, where Slack declares two messages for one wire tag.

  Also refused now, with a clear reason: a payload pinning its tag to a non-string,
  which no frame could ever be routed by.

- 15ad934: Let generated validators enforce `format`.

  The generator treated `format` as an annotation with no way to say otherwise,
  while the interpreter run as `@amritk/api` runs it enforces them — so swapping
  build-time validators into an API built on runtime ones silently loosened it.
  `buildValidatorSchema` and the CLI's `--formats` now take `'all'` or a list, and
  generated code checks exactly those, in `validateX` and in the flat `isX` alike.
  Off by default: `format` stays an annotation, which is 2020-12's own reading.

  The checks are emitted into a `formats.ts` beside the validators — only the ones
  the schema names — because generated output is dependency-free and cannot import
  the interpreter's table. The two implementations are run against each other over
  the official suite's whole optional/format corpus and required to agree on every
  case.

- c12bcf3: Let a ruleset file extend a built-in lint preset.

  `mjst lint` only consulted its preset table for a literal `--ruleset asyncapi`.
  A `.lint.yaml` saying `extends: [asyncapi]` — discovered automatically, or passed
  as `--ruleset ./.lint.yaml` — failed with `Cannot resolve extended ruleset
"asyncapi"`, so there was no way to layer project rules on top of a preset from
  a config file.

  Both presets (`asyncapi`, `oas`) and both aliases (`loupe:`, `spectral:`) now
  resolve through either path, and the preset's own functions and format detectors
  come with them, which a definition alone cannot carry. Relative `extends` and
  custom `functions` still resolve next to the ruleset file. A ruleset extending
  _both_ presets is refused with a message saying why, instead of a resolution
  failure from inside the resolver.

### Patch Changes

- c12bcf3: Say in each generated channel contract that headers were not projected.

  `--message-contracts` writes payloads only: an `@amritk/api` contract describes
  WebSocket frames, which carry no headers of their own. A message's `headers`
  schema still gets its own generated tree, so a module for a channel that
  declares any now names those messages and points at `<message>-headers/` rather
  than leaving the omission to be discovered.

- Updated dependencies [c12bcf3]
- Updated dependencies [c12bcf3]
- Updated dependencies [c12bcf3]
- Updated dependencies [15ad934]
- Updated dependencies [15ad934]
- Updated dependencies [c12bcf3]
- Updated dependencies [15ad934]
  - @amritk/asyncapi@0.3.0
  - @amritk/generate-validators@0.17.0
  - @amritk/generate-parsers@0.23.0
  - @amritk/helpers@0.21.0
  - @amritk/lint@0.6.0
  - @amritk/api@0.16.4
  - @amritk/adapters@0.6.2
  - @amritk/generate-examples@0.8.4
  - @amritk/resolve-refs@0.7.1

## 0.19.0

### Minor Changes

- 5c4a2e5: Drop `.mjst-manifest.json` and the ownership check it existed for

  Generation used to record every path it wrote in a `.mjst-manifest.json` at the
  root of the output directory, and refuse to replace any file that record did not
  claim. That put a bookkeeping sidecar in everyone's output directory — and, with
  `--out-file src/types.ts`, in the middle of hand-written source — to guard
  against something version control already shows and reverts.

  **Breaking:** a generated file now replaces whatever sits at its path, without
  asking. Point `--out-dir` at a directory you are happy to have overwritten, and
  review the diff the way you would any other generated output. No manifest is
  written, and an existing one is inert — delete it.

  `--force` is deprecated. It is still accepted, so scripts and config files
  carrying it keep working, but it does nothing and warns; drop it at your
  convenience.

  What has not changed is the guarantee that motivated the manifest in the first
  place: `--build` still only ever removes the intermediate `.ts` sources the run
  itself generated, so compiling into a directory never deletes a file that was
  already there. Generation is also still staged and renamed into place, so a run
  that fails part-way leaves the output directory exactly as it found it.

### Patch Changes

- Updated dependencies [da4af50]
- Updated dependencies [c226e64]
- Updated dependencies [36927c8]
- Updated dependencies [42bc8fe]
  - @amritk/generate-parsers@0.22.0
  - @amritk/generate-validators@0.16.1

## 0.18.0

### Minor Changes

- 5364409: AsyncAPI documents now generate `defineMessages` channel contracts, not just
  parsers.

  Phase one made `mjst --input asyncapi` produce a parser and validator per
  message _payload_. That is half of what the document says. The other half —
  which messages belong to which channel, which way each one flows, and which one
  a given frame is — is exactly what `@amritk/api`'s message contracts need and
  what a payload schema cannot express. `--message-contracts` writes it down:

  ```bash
  mjst --input asyncapi --schema api.yaml --out-dir src/generated --message-contracts
  ```

  ```ts
  import { rootMessages } from "./generated/contracts";
  import { bindMessages } from "@amritk/api";

  const channel = bindMessages(rootMessages, socket);
  for await (const message of channel.messages) {
    if (message.type === "say") console.log(message.text); // narrowed, from the document
  }
  ```

  One `contracts/<channel>.ts` per channel, each a `defineMessages({ … })` with
  the schemas inline as `as const` literals, plus a barrel. `receive` becomes
  `clientToServer` and `send` becomes `serverToClient` — the direction names
  already agreed, which is why phase one normalized 2.x's `publish`/`subscribe`
  into them.

  **The message name is the wire tag, and the tag leaves the payload.**
  `@amritk/api` reads the discriminator off a frame to select the message, then
  removes it before validating the payload — so `assertMessageSchema` refuses a
  schema that still declares it, and a schema that did would be unsatisfiable
  anyway. AsyncAPI documents, meanwhile, almost always declare it: a channel
  carrying a `oneOf` of messages has nothing _but_ the tag to tell them apart, so
  `type: { const: 'hello' }` is how the document says which message this is. The
  two conventions are the same fact written twice, and the generator reconciles
  them by trusting the message name and dropping the copy (with its `required`
  entry).

  Only a declaration that _agrees_ with the message name is dropped. A payload
  pinning the tag to some other value is skipped with a warning rather than
  silently rewritten — the wire tag and the contract key would disagree, and the
  emitted contract would listen for a frame that never arrives. This is not a
  hypothetical: Slack's RTM document names its messages `botChanged`,
  `emojiRemoved`, `channelArchive` while the wire carries `bot_added`,
  `emoji_changed`, `channel_archive`, so three of its forty-seven messages project
  cleanly and the rest are reported with the reason. A message no operation names
  has no direction and is skipped the same way; a message with no payload at all
  gets `{ type: 'object' }`, because dropping it would close a legitimate frame as
  `unknown-type`.

  **`--discriminator <prop>`** covers a document whose frames are not tagged
  `type`, and a channel can say so itself with `x-mjst: { discriminator: 'event' }`
  — now part of the `x-mjst` extension (`getMjstDiscriminator` in
  `@amritk/helpers`), read off the channel rather than off a schema. The channel's
  own declaration wins over the flag: one flag covers a whole run, and a run may
  span channels that disagree. Gemini's market-data feed is the case that needs
  this — its payload's `type` is the market schema's own `oneOf` selector
  (`heartbeat` / `update`), so the message tag has to be some other property.

  **The generated contracts import `@amritk/api`, which is the consumer's
  dependency, not the CLI's.** The files say so in their header, the CLI prints a
  tip when the package is not declared where the output lands (the same
  nearest-`package.json` walk `--helpers` auto-detection uses), and `--build`
  leaves the contract modules as `.ts` — handing `tsc` an import the output's
  project has not installed yet would fail the whole compilation, parsers
  included. `--message-contracts` requires `--input asyncapi` and refuses
  `--types-only`, since a contract is a runtime value.

  `@amritk/asyncapi` grows the shaping layer behind all of this, usable on its
  own and with no dependency on `@amritk/api`: `buildChannelContract(channel,
{ discriminator? })` → `{ exportName, discriminator, clientToServer,
serverToClient, issues }`, plus `resolveDiscriminator`, `stripDiscriminator`
  and `sanitizeToken`. `NormalizedChannel` gains the `discriminator` its
  `x-mjst` extension declared.

  One name does not survive the projection: a message called `__proto__` is
  skipped with an issue. Message names come from the document, and that one is
  the single key an object literal cannot carry — `{ "__proto__": … }` in the
  emitted contract would set the prototype instead of declaring a message, and no
  quoting escapes it. The direction maps are built through `Map` and
  `Object.fromEntries` so nothing else can go the same way silently.

### Patch Changes

- Updated dependencies [5364409]
  - @amritk/asyncapi@0.2.0
  - @amritk/helpers@0.20.0
  - @amritk/adapters@0.6.1
  - @amritk/generate-examples@0.8.3
  - @amritk/generate-parsers@0.21.1
  - @amritk/generate-validators@0.16.1

## 0.17.0

### Minor Changes

- 21145a6: The generate pipeline now consumes AsyncAPI documents: `mjst --input asyncapi
--schema api.yaml --out-dir src/generated` walks an AsyncAPI 2.0–2.6 or 3.0
  document (JSON or YAML) and generates parsers — plus `--validators`,
  `--examples`, `--build`, and the rest of the existing flags — for **every
  message payload and headers schema** it declares, each in its own
  `channels/<channel>/<message>[-headers]/` subtree, exactly the way
  `--schema-dir` gives each schema file its own directory.

  **What "consumes" means, concretely.** A new `@amritk/asyncapi` package (this
  release) does the document work, and it is usable on its own
  (`extractAsyncApi(document)` → normalized model, `listMessageSchemas(model)` →
  generator inputs; no I/O, parsing and cross-file `$ref` resolution stay the
  caller's job):

  - Both majors normalize into one 3.0-shaped model. 2.x `publish` becomes
    `receive` and `subscribe` becomes `send` — directions named from the
    application's point of view, the same convention as `@amritk/api`'s message
    contracts, and the reason AsyncAPI 3.0 renamed the pair itself.
  - Message and operation traits are shallow-merged _before_ `schemaFormat` is
    read, so a trait-contributed format gates its payload like an inline one.
  - Payloads are normalized to the JSON Schema 2020-12 the generators expect:
    the AsyncAPI default dialect (a draft-07 superset) and declared draft-07 go
    through the draft-07 upgrade, OpenAPI-format payloads get `nullable` folded
    into `type`, declared 2020-12 passes through. 3.0 Multi Format Schema
    Objects are unwrapped.
  - Every `$ref` into `#/components/schemas/...` is rebased into a local
    `$defs` with the referenced components copied in transitively, so each
    extracted schema is **self-contained** — and still yields one named type
    per component rather than an inlined blob.
  - A payload whose `schemaFormat` is not a JSON Schema dialect (Avro,
    Protobuf, RAML, …) is skipped with a warning naming the message and format;
    the document's other messages still generate. Only a document yielding
    nothing generatable fails the run.

  **`mjst lint` grows preset names.** `--ruleset asyncapi` (aliases
  `loupe:asyncapi`, `spectral:asyncapi`) and `--ruleset oas` (aliases
  `loupe:oas`, `spectral:oas`) now resolve to the built-in presets from
  `@amritk/lint/rules/*` — previously the presets shipped in the library but the
  CLI could only load ruleset _files_, so linting an AsyncAPI document from the
  CLI meant writing a JS ruleset by hand. Unknown names still resolve as file
  paths.

  **`@amritk/adapters`**: `SourceFormat` gains `'asyncapi'`. It is a
  document-on-disk format like `'json'`, not an adapter — `getAdapter('asyncapi')`
  still throws, and the CLI branches before reaching it.

  Flag interactions: `--input asyncapi` rejects `--schema-dir`, `--out-file`,
  `--root-type`, and `--export`, each with an error saying why. Root type names
  come from message identity (`lightMeasured` → `LightMeasured`), never the
  schema `title` — two messages titled "Event" stay distinct. Colliding output
  names dedupe deterministically (`-2`, `-3`, …) with a warning rather than
  failing, because documents in the wild collide.

  **`@amritk/helpers`**: `upgradeDraft07Schema` now merges the renamed
  `definitions` into an authored `$defs` block instead of replacing it — a
  draft-07 document carrying both no longer loses every authored entry (and the
  refs pointing at them) during the upgrade.

  This is phase one of AsyncAPI support: generating `defineMessages`-compatible
  channel contracts, and projecting AsyncAPI documents _from_ `@amritk/api`
  route contracts, are the planned follow-ups.

- eb425fe: Nested objects are hoisted into a local on every fast path, and how a closed
  object proves it has no undeclared key is now an option: `unknownKeys`.

  **Hoisting.** The validators' `isX` / `validateX` guards used to read every
  member of a nested object through a fresh cast — `typeof (obj.deeplyNested as
Record<string, unknown>).foo`, once per member, plus twice more for the key
  count. They now load each nested object once, `const _n0 = obj.deeplyNested as
Record<string, unknown>`, guard it with `typeof _n0 === 'object' && _n0 !==
null` before the first member read, and read every member (and count every key)
  through the local, at any depth, for required and optional nested objects and
  for object array items alike. V8 had already commoned the loads; on
  JavaScriptCore the local is what lets the guard be optimised at all — under the
  moltar harness `isAssertStrict` on Bun 1.4 goes from ~45M ops/s to the harness
  floor (~300M on the measuring box, the call eliminated). A guard that hoists
  or counts is now a run of early exits (`if (!(…)) return …`) rather than one
  nested `&&` chain.

  The parsers already read nested objects through cached locals, but their fast
  path proved a nested object with a _call_ — `validateDoc_NestedShape(_nested)` —
  and that call was the one thing left on the strict fast path JavaScriptCore
  would not see through. The parent's guard now spells the nested predicate out
  over the local (`typeof _nested === "object" && … && Object.keys(_nested).length
=== 2`), built from the shape validator's own checks so the two cannot disagree,
  one level deep and within the same size budget as the strip-build inlining.
  `parseStrict` under the moltar harness on Bun 1.4 goes from ~45M ops/s to the
  harness floor, and Node gains the saved call (~10%). The call stays where the
  predicate is not one expression: a per-key walk, a `for…in` count under
  `count-enumerable`, or a nested object past the budget.

  The cold-path split's object check is called behind the object test —
  `if (!isObject(input)) _assertDocObject(input)` — rather than unconditionally. A
  call the fast path always makes to a function that can throw is a call
  JavaScriptCore keeps, and with it the whole parser: under the moltar harness on
  Bun 1.4 the strict and the strip parse both measured ~50M ops/s with the
  unconditional call and ~220M, the harness floor, behind the test.

  **`unknownKeys: 'count-keys' | 'count-enumerable'`** — on `buildSchema` (15th
  positional), `buildValidatorSchema` (5th), and the CLI (`--unknown-keys`, or
  `unknownKeys` in the config file). `'count-keys'` is `Object.keys(obj).length
=== N` (in the parsers behind an `Object.getPrototypeOf(input) ===
Object.prototype` guard, which keeps an own-key count sound against an inherited
  declared key); `'count-enumerable'` is `let c = 0; for (const k in obj) c++`,
  which allocates nothing and needs no prototype guard. When a declared property is
  optional both fall back to the per-key `for…in` walk. The two trade places
  between engines, measured under the moltar harness (Bun 1.4.0 / Node 22, each
  case alone in its own process): `assertStrict` ~300M / 19M ops/s with
  `count-keys` against 22M / 22M with `count-enumerable`; `parseStrict` ~220M /
  14M against 13M / 14M. The default is **`'count-keys'`** — mjst benches on Bun,
  where it is never the slower form and is 3× faster on the strict parse.
  Node-only consumers gain from `'count-enumerable'` (10–20% on that box, up to
  1.7–2× on faster hardware). The choice is made at generation time; the emitted
  code never detects its runtime.

  Every verdict on a value that could have come from JSON is unchanged under
  either strategy, and the differential suites against Ajv and
  `@amritk/runtime-validators` pass as before. The two strategies do read
  different key sets on a value JSON cannot hold (an enumerable key on a crafted
  prototype): `for…in` agrees with the cold paths exactly, `Object.keys` accepts an
  inherited extra the cold path would report — which is what `main` always did.

  `@amritk/helpers` gains `unknown-keys-strategy` (the type, the list, the default
  and a guard), shared by both generators and the CLI. `bun run
bench:moltar:leaderboard` prints one row per strategy for every runtime it
  finds, so both variants are measured side by side.

### Patch Changes

- c8cb8b0: Generated types no longer reject instances an `if`/`then` conditional accepts.

  An `if` is a test, not a requirement, and its `then` binds only the instances
  that pass the test. The type generator used to fold the `if` and `then` property
  blocks into the surrounding object as _required_ properties, and merged an
  `else` in beside them. `{ allOf: [{ if: { a: true }, then: { b: true } }] }` next
  to optional `a` and `b` emitted `{ a?: boolean; b?: boolean } & { a: true; b:
true }`, so `{}` and `{ a: false }` — both valid — failed to type-check; the bare
  form emitted `{ a: true; b: true }` outright. The runtime validators and parsers
  were already right; only the declared type was wrong.

  **Lowering chosen: a union, with a sound fallback.** A conditional now lowers to
  `(if ∧ then) | (¬if ∧ else)`:

  - The matched branch folds `if` and `then` into one literal, requiring only
    the keys their own `required` lists name, with a `then` `$ref` intersected
    onto that branch alone (`({ kind: "a" } & Extra) | { kind?: "b" }`).
  - The unmatched branch is the negation of the test, spelled against the finite
    values the tested property may hold — a `boolean`, `enum`, `const` or `null`
    type declared in the schema's own `properties`, or in the composing schema's
    when the conditional is an inline `allOf` member — intersected with `else`
    when there is one. So the example above becomes `{ a?: boolean; b?: boolean }
& ({ a: true; b: true } | { a?: false })`, which TypeScript narrows on the
    way the schema does.
  - When the unmatched side cannot be spelled — the tested property is a string,
    the test is a `$ref` or a composition, and there is no `else` — the
    conditional is **dropped** from the type, which is what 0.7.1 did for the
    `allOf`-wrapped form. Lossy but sound: nothing the schema accepts is refused.
    A `$defs` entry that is nothing but an `if`/`then` (OpenAPI's `type-http`)
    therefore emits `{}` in its own file, where it used to emit an intersection
    that rejected every other security-scheme type.
  - An `allOf` member that is a local `$ref` to such a definition is read
    through when the generator has the root document (every generator passes
    it): the composing type keeps the ref's name _and_ gains the definition's
    conditional lowered against its own property block, so OpenAPI's
    `security-scheme` narrows on `type` the way the schema does — `TypeHttp &
({ type: "http"; scheme: string } | { type?: "apiKey" | … })`.

  An `allOf` member that is only its conditional renders as that union rather than
  as `{} & (…)`, and `if: true` / `if: false` take their decided branch.

  The coerce parser's non-object fallback is asserted to the type when the schema
  composes a conditional through `allOf` (inline or by `$ref`), as it already was
  for a schema carrying its own `if`: a literal built from the schema's own
  required keys lands in no branch of the lowered union, and the emitted file did
  not compile — nor did it before, when the same intersection was `never`.

- Updated dependencies [21145a6]
- Updated dependencies [eb425fe]
- Updated dependencies [3c5d1c9]
- Updated dependencies [c8cb8b0]
- Updated dependencies [7947ca4]
  - @amritk/asyncapi@0.1.0
  - @amritk/adapters@0.6.0
  - @amritk/helpers@0.19.0
  - @amritk/generate-validators@0.16.0
  - @amritk/generate-parsers@0.21.0
  - @amritk/generate-examples@0.8.2
  - @amritk/api@0.16.3
  - @amritk/lint@0.5.3
  - @amritk/resolve-refs@0.7.1

## 0.16.1

### Patch Changes

- Updated dependencies [049b0e9]
- Updated dependencies [049b0e9]
  - @amritk/api@0.16.2
  - @amritk/helpers@0.18.0
  - @amritk/generate-parsers@0.20.1
  - @amritk/generate-validators@0.15.1
  - @amritk/adapters@0.5.2
  - @amritk/generate-examples@0.8.1
  - @amritk/lint@0.5.2
  - @amritk/resolve-refs@0.7.1

## 0.16.0

### Minor Changes

- 69fa1f6: Cut the hot-path cost of generated parsers and of every barrel a CommonJS
  consumer calls through.

  - **Strip builds no longer prove "no undeclared key" before their fast path.**
    A strip build returns a literal naming only the declared properties, so an
    extra is dropped by construction and proving its absence first bought nothing.
    Parsers that must _reject_ an extra keep the proof. **This is an observable
    change:** a stripping parser used to hand a clean nested object or array
    element back by reference, so `parse(x).nested === x.nested`; it is now always
    a fresh object. For a parser whose job is to strip, that is the safer default —
    a caller mutating the result can no longer reach the input.
  - **A single-use nested sub-parser's fast path is inlined at its one call
    site,** with the call kept for everything it does not cover. The expansion is
    one level deep by construction and capped per parser.
  - **Generated `index.ts` barrels re-export values as `const` aliases.**
    TypeScript lowers `export { x } from './x.js'` to a CommonJS _accessor_, so a
    CJS consumer paid a property getter on every call through the barrel; the alias
    form lowers to a plain data property. Types keep the `export type { … } from`
    form. Both forms tree-shake identically in esbuild and rollup.

  Measured on Node 22 with `benny`, one variant per process, median of five, on
  the `typescript-runtime-type-benchmarks` payload and its four cases, with each
  result consumed so nothing is eliminated as dead. Reached through the generated
  barrel, compiled with `--module commonjs`:

  | case           | before |  after |       |
  | -------------- | -----: | -----: | ----: |
  | `parseSafe`    |  27.9M |  44.0M | 1.58x |
  | `parseStrict`  |  22.8M |  27.8M | 1.22x |
  | `assertLoose`  |  57.0M | 134.8M | 2.36x |
  | `assertStrict` |  32.3M |  43.8M | 1.36x |

  Importing the module directly under ESM, where only the parser changes apply,
  `parseSafe` goes 34.1M → 41.4M (1.21x) and the other three are unchanged.

  Absolute figures are machine-specific and two ceilings bound them: an empty
  benchmark case measures ~115M ops/s here, so `assertLoose` is already reporting
  the harness rather than the validator; and a parse whose result is discarded (as
  the harness discards it) has its allocation scalar-replaced, which flatters every
  `parse*` number. Forcing the result to escape, `parseSafe` reads 30.8M → 37.2M
  against 50.2M for a hand-written parser — 61% of hand-written before, 74% after.

### Patch Changes

- Updated dependencies [829329d]
- Updated dependencies [5e45680]
- Updated dependencies [69fa1f6]
  - @amritk/generate-validators@0.15.0
  - @amritk/generate-parsers@0.20.0
  - @amritk/helpers@0.17.0
  - @amritk/generate-examples@0.8.0
  - @amritk/adapters@0.5.1
  - @amritk/api@0.16.1
  - @amritk/lint@0.5.1
  - @amritk/resolve-refs@0.7.1

## 0.15.0

### Minor Changes

- 14d06c8: Add an Apache Avro adapter at `@amritk/adapters/avro-to-json-schema`, wired into
  the CLI as `--input avro`.

  Avro is the schema language most event-driven APIs actually use, and it is the
  one format here with no JSON Schema exporter to delegate to — so the conversion
  is implemented in full. It still adds **no dependency**: an `.avsc` is already
  JSON, so there is nothing to parse that `JSON.parse` does not.

  ```ts
  import { avroToJsonSchema } from "@amritk/adapters/avro-to-json-schema";

  const jsonSchema = avroToJsonSchema(JSON.parse(avsc));
  ```

  ```sh
  mjst --schema user.avsc --input avro --out-dir ./generated
  ```

  Every named type (`record`, `enum`, `fixed`) is defined once under its
  **fullname** in `$defs` and referenced by `$ref` everywhere it appears, so a
  recursive type stays finite and `com.example.User` generates a `ComExampleUser`
  type rather than an inline shape repeated at each use site. Unlike the other
  formats, `--schema` points at the JSON document itself rather than a JS/TS
  module — nothing is imported, so `--export` does not apply.

  **Pick the encoding you mean.** Avro is a binary format with a _separately
  specified_ JSON encoding, and the two readings of "the JSON for this schema"
  genuinely disagree, so the adapter makes you choose:

  | `encoding`           | Describes                                                                  | Unions                                                   | `bytes`                   | Fields with a `default` |
  | :------------------- | :------------------------------------------------------------------------- | :------------------------------------------------------- | :------------------------ | :---------------------- |
  | `'json'` _(default)_ | the object your application code sees                                      | plain `anyOf`; `["null", T]` collapses to a nullable `T` | base64                    | optional                |
  | `'avro-json'`        | the spec's JSON encoding, as sent under `application/vnd.apache.avro+json` | single-key wrappers tagged with the branch's fullname    | codepoint-per-byte string | required                |

  The `default` column is not a style choice. Avro has **no optional fields** —
  every declared field is present in the encoding, and a `default` is only
  consulted during schema resolution, when reading data written against a
  _different_ schema. So `'avro-json'` marks every field required, because that is
  what is on the wire, while `'json'` treats a defaulted field as optional,
  because that is the shape application code deals with. For the same reason a
  latin-1 byte `default` is dropped under `'json'` rather than mistranslated:
  `default` is not annotation-only here, since `@amritk/generate-parsers` coerces
  with it.

  Two mappings look like gaps and are deliberate:

  - **A `long` gets no bounds.** Its range is ±2^63, which no JSON number can
    represent — a stated `maximum` would round to 2^63 and be both wrong and
    unreachable. An `int` _is_ bounded, since ±2^31 lands exactly on a double.
  - **Date and time logical types stay integers.** Avro encodes
    `timestamp-millis` as a `long` in its JSON encoding as much as in binary, so
    `format: 'date-time'` would describe a string that never arrives. Only `uuid`
    narrows its base type.

  The default **value** is translated, not copied: Avro states a union's default as
  a bare value of its first branch, so under `'avro-json'` it is wrapped to match
  the branch tagging the data uses (`null` stays bare), and under `'json'` a
  latin-1 byte default is dropped rather than mistranslated into base64. Both rules
  apply at any depth, and a byte value anywhere inside a default drops the whole
  default — a half-translated one is worse than none.

  `decimal` and `duration` degrade to their base type and are reported through the
  existing widening warning (`strict: true` throws instead). An unrecognised
  `logicalType` falls through to its base type silently, which the Avro spec
  requires, as does one declared on a base it is not defined for. Names are
  validated against the spec's pattern, since a name is written straight into a
  `$defs` key and the `$ref` pointing at it. `aliases` and field `order` describe how _two_ schemas relate during
  resolution and have no place in a single document's shape, so they are ignored.
  A duplicate name, a reference to an undefined name, or a malformed
  `record`/`enum`/`fixed` throws rather than converting to something wrong.

### Patch Changes

- Updated dependencies [14d06c8]
- Updated dependencies [4d5f1bb]
- Updated dependencies [2b7901f]
- Updated dependencies [b6dcb13]
- Updated dependencies [0f27eeb]
- Updated dependencies [ec764d0]
- Updated dependencies [1c328af]
- Updated dependencies [1a74eaa]
- Updated dependencies [d8ceda5]
- Updated dependencies [18b817a]
- Updated dependencies [6771a4f]
- Updated dependencies [69ca72b]
- Updated dependencies [1fd154c]
- Updated dependencies [d8ceda5]
- Updated dependencies [3557eb5]
- Updated dependencies [fc60a77]
- Updated dependencies [11a280f]
- Updated dependencies [b4be038]
- Updated dependencies [e65a96b]
- Updated dependencies [06261b1]
- Updated dependencies [eb58f18]
- Updated dependencies [118aca9]
- Updated dependencies [be45c14]
- Updated dependencies [178eab0]
- Updated dependencies [5563205]
- Updated dependencies [41b14ae]
- Updated dependencies [7ca3bd8]
- Updated dependencies [41f8173]
- Updated dependencies [e65a96b]
- Updated dependencies [cb7b35a]
- Updated dependencies [a12b888]
- Updated dependencies [77f2f78]
- Updated dependencies [e091f22]
- Updated dependencies [d8f08b9]
- Updated dependencies [bbda384]
- Updated dependencies [8af6bb0]
- Updated dependencies [3a54baf]
- Updated dependencies [543fbe8]
- Updated dependencies [53651a1]
- Updated dependencies [bce4aa6]
- Updated dependencies [c6a1f16]
- Updated dependencies [62c81b8]
- Updated dependencies [9a2510f]
- Updated dependencies [1e77678]
- Updated dependencies [ea377c7]
- Updated dependencies [f97fac4]
- Updated dependencies [d8ceda5]
- Updated dependencies [892f306]
- Updated dependencies [261f650]
- Updated dependencies [637684a]
- Updated dependencies [4102fdf]
- Updated dependencies [d8ceda5]
- Updated dependencies [4f12bad]
- Updated dependencies [78b7972]
- Updated dependencies [95f3cd8]
- Updated dependencies [c90143f]
- Updated dependencies [ae4f785]
- Updated dependencies [f938dd7]
- Updated dependencies [b3364fd]
- Updated dependencies [7e452e1]
- Updated dependencies [b957e36]
  - @amritk/adapters@0.5.0
  - @amritk/generate-examples@0.7.0
  - @amritk/api@0.16.0
  - @amritk/lint@0.5.0
  - @amritk/generate-validators@0.14.0
  - @amritk/generate-parsers@0.19.5
  - @amritk/resolve-refs@0.7.1
  - @amritk/yaml@0.7.2
  - @amritk/helpers@0.16.0

## 0.14.9

### Patch Changes

- 34c5eaf: Report a config option named after an `Object.prototype` member as unknown.
  `validateConfig` indexed its known-options table directly, so a config
  containing `"constructor"`, `"toString"` or `"valueOf"` found the prototype
  member and type-checked the value against it — answering `expected undefined,
received string` instead of the unknown-option message that lists the real
  options and makes the typo obvious.
- Updated dependencies [34c5eaf]
- Updated dependencies [34c5eaf]
- Updated dependencies [34c5eaf]
- Updated dependencies [34c5eaf]
- Updated dependencies [34c5eaf]
- Updated dependencies [34c5eaf]
- Updated dependencies [34c5eaf]
- Updated dependencies [6f04ced]
  - @amritk/adapters@0.4.4
  - @amritk/api@0.15.2
  - @amritk/generate-examples@0.6.4
  - @amritk/generate-parsers@0.19.4
  - @amritk/helpers@0.15.4
  - @amritk/lint@0.4.8
  - @amritk/resolve-refs@0.7.0
  - @amritk/generate-validators@0.13.1

## 0.14.8

### Patch Changes

- Updated dependencies [36f03a2]
- Updated dependencies [823ea4e]
  - @amritk/generate-validators@0.13.0
  - @amritk/helpers@0.15.3
  - @amritk/adapters@0.4.3
  - @amritk/generate-examples@0.6.3
  - @amritk/generate-parsers@0.19.3

## 0.14.7

### Patch Changes

- d646199: Stop the README from tripping a WAF rule in front of the registry, which is what
  has refused every publish of these two packages since 2026-08-04.

  The 403 was never npm's. `npm publish` embeds the README as plain text in the
  publish document, and both READMEs used `../../../etc/passwd` as the example of a
  `$ref` that walks out of the schema's directory — the line documenting the
  traversal guard. Cloudflare, in front of `registry.npmjs.org`, read that as a
  path-traversal attempt and rejected the PUT with its own HTML interstitial. npm
  discards the response body, so all that reached the job log was its canned
  "forbidden by your security policy" line with no reason attached, and the failure
  looked like a registry block on the two package names.

  It explains the shape of the outage exactly: these were the only two packages
  carrying the string, which is why the other ten published from the same run.
  `@amritk/runtime-validators` documents `file:///etc/passwd` and publishes fine —
  the rule wants the traversal _and_ the `/etc/` path together, and either alone
  passes.

  The example is now `../../../secrets.env`, which documents the same thing: a path
  outside the document tree. No behaviour changes — the guard itself, and the paths
  it refuses, are untouched.

- Updated dependencies [2e3399a]
- Updated dependencies [3e9869b]
- Updated dependencies [d646199]
  - @amritk/helpers@0.15.2
  - @amritk/resolve-refs@0.6.0
  - @amritk/adapters@0.4.2
  - @amritk/generate-examples@0.6.2
  - @amritk/generate-parsers@0.19.2
  - @amritk/generate-validators@0.12.2
  - @amritk/lint@0.4.7

## 0.14.6

### Patch Changes

- 0b294a1: Retry the publish that npm has refused since 0.14.0 and 0.5.0.

  Every version of these two since 2026-08-04 has been built, tested and packed by
  the release job and then refused by the registry with an empty 403, while the
  other ten packages publish from the same run. Nothing in either package changed
  here — the bump gives the release a version to attempt while the block is with
  npm support.

- Updated dependencies [0b294a1]
  - @amritk/resolve-refs@0.5.3
  - @amritk/lint@0.4.7

## 0.14.5

### Patch Changes

- 2e5dada: Republish after 0.14.4 and 0.5.1 never reached npm.

  Both versions were built, tested and packed by the release job, and both were
  refused by the registry with a bare 403 while the other ten packages published
  from the same job. Nothing in either package changed — this bump exists to give
  the release something to publish, so npm has the versions its consumers expect.

- Updated dependencies [2e5dada]
  - @amritk/resolve-refs@0.5.2
  - @amritk/lint@0.4.7

## 0.14.4

### Patch Changes

- 4178e8d: Patch release across all packages.
- Updated dependencies [4178e8d]
  - @amritk/adapters@0.4.1
  - @amritk/api@0.15.1
  - @amritk/generate-examples@0.6.1
  - @amritk/generate-parsers@0.19.1
  - @amritk/generate-validators@0.12.1
  - @amritk/helpers@0.15.1
  - @amritk/lint@0.4.7
  - @amritk/resolve-refs@0.5.1
  - @amritk/yaml@0.7.1

## 0.14.3

### Patch Changes

- Updated dependencies [ae367f8]
  - @amritk/api@0.15.0

## 0.14.2

### Patch Changes

- Updated dependencies [fb67e63]
- Updated dependencies [eb4e216]
  - @amritk/api@0.14.0
  - @amritk/yaml@0.7.0
  - @amritk/lint@0.4.6

## 0.14.1

### Patch Changes

- Updated dependencies [7d2c805]
- Updated dependencies [05d0b29]
- Updated dependencies [a6bd637]
  - @amritk/yaml@0.6.0
  - @amritk/lint@0.4.5

## 0.14.0

### Minor Changes

- 2c08493: Add `--allowed-roots` so a split spec can reach a sibling directory again

  `@amritk/resolve-refs` now confines a local `$ref` to the directory holding the
  document it appears in, which closed a real path-traversal hole
  (`{"$ref": "/etc/passwd"}` used to be read and inlined). The CLI inherited that
  default with no way to widen it, so a completely ordinary multi-version layout —
  `specs/v1/api.json` referencing `../common/user.json` — started failing, and the
  error told the user to "set allowedRoots", a _library_ option nothing on the
  command line could reach.

  `--allowed-roots <dirs>` is that escape hatch, on both `mjst generate` and
  `mjst lint`, alongside an `allowedRoots` config-file key. On the generate path it
  takes a comma-separated list or the flag repeated (matching `--allowed-hosts`);
  on `lint` you repeat the flag (matching its `--allowed-hosts`). Relative entries
  resolve against the current working directory, from a config file as readily as
  from the flag, which is how `schema` and `outDir` already behave.

  Two things it deliberately does not do. It does not replace the default: the
  schema's (or linted document's) own directory stays allowed, so naming a shared
  `common/` folder cannot revoke the one directory nobody would think to list. And
  it does not widen anything on its own — there is no implicit default drawn from
  the config file's location, because a config file usually sits at the repo root
  and quietly granting read access to the whole project tree is not a decision
  anyone would read into `--config`. A `$ref` that lands outside every named root
  is still refused.

  Refusals now name the flag that exists (`pass --allowed-roots <dir> …`) instead
  of leaving the library's option name as the only lead.

- a8f96c9: Stop the CLI from succeeding quietly, and make generation safe to write

  **`mjst lint` no longer exits 0 when its file arguments match nothing.** A glob
  or path that resolved to zero files fell through to the stdin branch; in CI
  there is no TTY, so stdin is an empty pipe and the linter dutifully reported
  "No problems found" on an empty document and exited 0. A typo'd path turned a
  lint gate into a silent no-op that reported success. Document arguments that
  match nothing now exit 2 with `No files matched: …`, and only a run with no
  document arguments at all reads stdin.

  **`mjst lint` rejects unknown flags.** yargs was built without `.strict()`, so
  `--bogus-flag`, a mistyped `--fail-severity`, or a misspelled `--allowed-hosts`
  was dropped and the run silently used the defaults — the opposite of the
  generate command's deliberate strictness. A non-numeric `--concurrency` now
  reports what is wrong instead of crashing with `Invalid array length`.

  **Generation never clobbers a file it did not write.** A generated name that
  collided with a hand-written file (`index.ts` is the common one) overwrote it
  without a word, and `--build` then deleted it along with the other intermediate
  sources. Each run records what it wrote in a `.mjst-manifest.json` at the root
  of the output directory: paths listed there are reclaimed freely, so
  regenerating still needs no ceremony, while anything else aborts the run before
  a byte is written. The new `--force` flag opts out. This covers every output the
  CLI produces — the parser tree, `--validators`, `--examples`, and `--out-file`,
  which is the one most likely to be aimed at hand-written source
  (`--out-file src/types.ts` used to overwrite that file silently and, under
  `--build`, delete it afterwards). For `--out-file` the manifest lands in the
  directory holding the file, alongside the `--build` output and any generated
  examples.

  **Generation is atomic.** Files are staged under temporary names and renamed
  into place only once the whole set has been written, so a mid-run failure (a
  `_helpers` path occupied by a regular file, a full disk) leaves the output
  directory exactly as it found it instead of a half-generated tree.

  **`--root-type` is validated, and writes are confined to the output
  directory.** `--root-type '../../Escaped'` — from the command line or from a
  config file — wrote outside `--out-dir` and emitted a type name that could not
  compile. The name must now be a TypeScript identifier, and the writer
  independently refuses any path that resolves outside the output directory.

  **Config files are validated.** Every key was guarded by a `typeof` check whose
  failure branch was "drop it", so `{"strcit": true, "strict": "true"}` generated
  non-strict output and exited 0 while the same typo on the command line was
  rejected. Unknown keys and wrong types now fail with the offending pointer and
  the expected type, and `config.schema.json` closes the object with
  `additionalProperties: false`.

  **`-v` / `-h` / `--version` / `--help` are only honored in flag position.** Both
  predicates scanned the whole argv, so any flag whose _value_ was `-v` (say
  `--type-suffix -v`) printed the version, generated nothing, and exited 0.

  Smaller argument-parsing fixes: `--` is accepted as the end-of-flags terminator
  instead of being rejected as an unknown flag; `--config` with no value is an
  error rather than a silently skipped config file; a missing config file reports
  `Config file not found: …` instead of a raw `ENOENT`; an `--out-dir` pointing at
  an existing file explains itself instead of surfacing `EEXIST … mkdir`; a stray
  positional (`mjst genrate --schema …`) is rejected rather than quietly generating
  as if the typo were not there; and `--build --types-only` no longer claims to
  have built `.js` files that were never emitted.

- 2c9982c: Fix the published manifests so the packages install, resolve, and dedupe correctly

  **Types resolve on TypeScript's default config.** Every package was
  exports-only: nine declared `"module": "./dist/index.js"` (a field neither Node
  nor TypeScript reads) and nothing declared `types`. A consumer on
  `moduleResolution: "node10"` — still the default when `module` is `commonjs` —
  cannot see `exports` at all, so `import { lintDocument } from '@amritk/lint'`
  failed with `TS2307: Cannot find module '@amritk/lint' or its corresponding type
declarations`. Each package with a `.` export now also declares `main` and
  `types`; `@amritk/helpers` and `@amritk/adapters` have no `.` export (they are
  subpath-only), so they declare a `typesVersions` wildcard mapping instead, which
  gives their subpaths the same node10 fallback. All of it is ignored under
  `node16`/`nodenext`/`bundler`, where `exports` still wins.

  **`workspace:*` resolves to a caret, not an exact pin.** All fourteen
  inter-package edges shipped as exact versions, so installing two `@amritk/*`
  packages published at different times pulled in two copies of their shared
  dependency. That is not merely wasteful: the module-level caches those packages
  rely on are per-copy, so the `WeakMap` validator cache in
  `@amritk/runtime-validators` silently stopped hitting. Pre-1.0 a caret stays
  narrow (`^0.9.1` is `>=0.9.1 <0.10.0`) and breaking changes here already ride a
  minor bump.

  **`@amritk/helpers` stops shipping 21 source files it does not need.** Embedded
  mode reads four helper sources (`is-object`, `validate-array`,
  `validate-record`, `has-ref`) out of the installed package at generation time,
  so `src` has to ship — but only those four. `files` now lists them explicitly
  instead of globbing all of `src`, cutting the tarball from 78 files / 206 kB to
  63 / 112 kB.

  **Two packages no longer declare a dependency they never import.**
  `@amritk/mjst` and `@amritk/generate-parsers` both listed
  `@amritk/generate-markdown` under `dependencies`, but the only importer is each
  package's `scripts/generate-readme.ts`, which is not published. Both moved to
  `devDependencies`. `@amritk/adapters` likewise dropped its
  `@sinclair/typebox` peer dependency: the TypeBox adapter is purely structural
  (it strips symbol keys) and imports nothing. `valibot` stays — it is a genuine
  transitive peer of `@valibot/to-json-schema`.

  **`@amritk/mjst` fixes.** `json-schema-typed` moved to `dependencies`, because
  the shipped `dist/emit-examples.d.ts` imports types from it. The package gained
  an `exports` map, so it is no longer deep-importable in its entirety. And the
  build now marks `dist/cli.js` executable: `npm pack` records on-disk modes, and
  package managers only `chmod` bin targets when they link them, so flows that
  consume the tarball directly (vendoring, Docker `npm pack` + `tar -x`) hit
  `EACCES`.

### Patch Changes

- Updated dependencies [a342117]
- Updated dependencies [f5a52b7]
- Updated dependencies [365c6c1]
- Updated dependencies [299ed2a]
- Updated dependencies [2eed2e5]
- Updated dependencies [d989bc4]
- Updated dependencies [de0952c]
- Updated dependencies [213ecc4]
- Updated dependencies [9cb45a0]
- Updated dependencies [ef77708]
- Updated dependencies [5afbfd4]
- Updated dependencies [eb80ca6]
- Updated dependencies [798fd7a]
- Updated dependencies [874856f]
- Updated dependencies [2c9982c]
- Updated dependencies [f439570]
- Updated dependencies [fa8620c]
- Updated dependencies [cb0ef39]
- Updated dependencies [08b2833]
- Updated dependencies [d749ee2]
- Updated dependencies [945e8f2]
- Updated dependencies [f9f790a]
- Updated dependencies [0d4bed2]
- Updated dependencies [947d44a]
- Updated dependencies [7757788]
- Updated dependencies [7839a38]
- Updated dependencies [007aa05]
- Updated dependencies [1b720e2]
- Updated dependencies [c1a176f]
- Updated dependencies [00eb0c9]
  - @amritk/api@0.13.0
  - @amritk/generate-examples@0.6.0
  - @amritk/generate-validators@0.12.0
  - @amritk/generate-parsers@0.19.0
  - @amritk/helpers@0.15.0
  - @amritk/resolve-refs@0.5.0
  - @amritk/lint@0.4.4
  - @amritk/adapters@0.4.0
  - @amritk/yaml@0.5.0

## 0.13.9

### Patch Changes

- Updated dependencies [dd8f407]
  - @amritk/api@0.12.0

## 0.13.8

### Patch Changes

- Updated dependencies [e6f0ff2]
  - @amritk/yaml@0.4.0
  - @amritk/lint@0.4.3

## 0.13.7

### Patch Changes

- 65771d4: Repair the workspace type check and complete the published manifests

  `bun run types:check` had been failing for three packages and nothing in CI ran
  it. `@amritk/lint`, `@amritk/runtime-validators`, and `@amritk/yaml` were the
  only tsconfigs without the `**/*.test.ts` exclude the other nine carry, so their
  test files pulled the shared OpenAPI fixture loader into the program, where its
  `@amritk/resolve-refs` / `@amritk/yaml` imports do not resolve from the repo
  root. CI now runs `types:check` alongside the lint and test steps.

  Every package declares `engines: { node: '>=20' }`, matching the Node target the
  CLI already emits for, so an install on an older runtime warns instead of
  failing at run time. Every library also declares `sideEffects: false` so bundlers
  can tree-shake them — relevant to `@amritk/runtime-validators`, `@amritk/lint`,
  and `@amritk/yaml`, which are built to ship into browsers and Workers. The CLI
  is excluded: its bin runs on import.

  `@amritk/runtime-validators` no longer depends on `json-schema-typed`. It never
  imported the package, and the dependency was installed by every consumer of the
  one package whose design goal is staying self-contained.

- Updated dependencies [65771d4]
- Updated dependencies [dcc2ea4]
- Updated dependencies [491bde2]
- Updated dependencies [fe8191b]
  - @amritk/generate-validators@0.11.12
  - @amritk/generate-examples@0.5.6
  - @amritk/generate-markdown@0.4.5
  - @amritk/generate-parsers@0.18.0
  - @amritk/resolve-refs@0.4.5
  - @amritk/helpers@0.14.0
  - @amritk/adapters@0.3.6
  - @amritk/lint@0.4.2
  - @amritk/yaml@0.3.5
  - @amritk/api@0.11.0

## 0.13.6

### Patch Changes

- Updated dependencies [42fdea2]
  - @amritk/api@0.10.0

## 0.13.5

### Patch Changes

- Updated dependencies [6191ec9]
- Updated dependencies [e072b47]
- Updated dependencies [2b74018]
  - @amritk/api@0.9.0

## 0.13.4

### Patch Changes

- Updated dependencies [d0a6e99]
- Updated dependencies [a09134f]
- Updated dependencies [2e757e3]
- Updated dependencies [217cb66]
  - @amritk/api@0.8.0
  - @amritk/adapters@0.3.5
  - @amritk/helpers@0.13.5
  - @amritk/generate-examples@0.5.5
  - @amritk/generate-validators@0.11.11
  - @amritk/lint@0.4.1
  - @amritk/generate-parsers@0.17.2

## 0.13.3

### Patch Changes

- Updated dependencies [d5282f8]
- Updated dependencies [3c3611c]
  - @amritk/api@0.7.0

## 0.13.2

### Patch Changes

- 1901231: Ship AI-agent-facing docs. Each package now includes an `AI.md` in its published
  tarball — a mental model, a minimal runnable example, and the gotchas most
  likely to trip up an LLM — and gains `@example` JSDoc on its primary exports. A
  root `llms.txt` / `llms-full.txt` (generated by `bun run generate-llms`) indexes
  them, and `@amritk/mini` adds a `check:reactivity` guard for the compilerless-JSX
  "called signal" footgun.
- Updated dependencies [1901231]
- Updated dependencies [019ecbc]
- Updated dependencies [e197c0c]
- Updated dependencies [019ecbc]
  - @amritk/generate-validators@0.11.10
  - @amritk/generate-examples@0.5.4
  - @amritk/generate-markdown@0.4.4
  - @amritk/generate-parsers@0.17.1
  - @amritk/resolve-refs@0.4.4
  - @amritk/adapters@0.3.4
  - @amritk/helpers@0.13.4
  - @amritk/lint@0.4.0
  - @amritk/api@0.6.1
  - @amritk/yaml@0.3.4

## 0.13.1

### Patch Changes

- Updated dependencies [d82bae9]
  - @amritk/api@0.6.0

## 0.13.0

### Minor Changes

- e40dc3e: Add a `compile-api` subcommand — `mjst compile-api <routes-module> --out <file>` — that loads a module of `@amritk/api` route contracts and compiles them with `compileToModule` into a fused fetch-handler module, so producing the compiled engine no longer requires a hand-written build script. Supports `--routes-import`, `--options <json-file>` (spread into the compile options), `--open-api-path`, and `--max-body-bytes`.

### Patch Changes

- Updated dependencies [da1be72]
- Updated dependencies [824b869]
- Updated dependencies [5395bed]
- Updated dependencies [09ff86c]
- Updated dependencies [da1be72]
- Updated dependencies [ca672c3]
  - @amritk/api@0.5.0

## 0.12.3

### Patch Changes

- 6e7c65e: Slim published packages — comments are now stripped from the compiled JS in `dist` (they were duplicating the JSDoc that already ships in the `.d.ts` files, which is what editors read), and `@amritk/lint` now minifies its bundled OpenAPI meta-schema JSON documents. Unpacked size drops ~30% across the board (for example `@amritk/lint` 448 kB → 307 kB, `@amritk/generate-parsers` 293 kB → 191 kB) with no behavior change: declaration files keep their docs, `/* @__PURE__ */` annotations and the CLI shebang survive, and `@amritk/helpers` still ships its TypeScript sources for embedded mode.
- Updated dependencies [57d617a]
- Updated dependencies [6e7c65e]
  - @amritk/generate-parsers@0.17.0
  - @amritk/adapters@0.3.3
  - @amritk/generate-examples@0.5.3
  - @amritk/generate-markdown@0.4.3
  - @amritk/generate-validators@0.11.9
  - @amritk/helpers@0.13.3
  - @amritk/lint@0.3.3
  - @amritk/resolve-refs@0.4.3
  - @amritk/yaml@0.3.3

## 0.12.2

### Patch Changes

- 4e23c02: Packaging fixes across all published packages: the `types` export condition now precedes runtime conditions (`default`/`import`) so TypeScript resolves the declared `.d.ts` explicitly instead of relying on file adjacency, and published tarballs now include the LICENSE file (copied in during the publish job).
- Updated dependencies [4e23c02]
  - @amritk/adapters@0.3.2
  - @amritk/generate-examples@0.5.2
  - @amritk/generate-markdown@0.4.2
  - @amritk/generate-parsers@0.16.3
  - @amritk/generate-validators@0.11.8
  - @amritk/helpers@0.13.2
  - @amritk/lint@0.3.2
  - @amritk/resolve-refs@0.4.2
  - @amritk/yaml@0.3.2

## 0.12.1

### Patch Changes

- 797a156: Fix a batch of correctness bugs found in a cross-package audit:

  - **`@amritk/lint`**: the `alphabetical` rule compared decimal numeric strings lexically because of an inverted numeric guard, flagging correctly-ordered lists like `["9.5", "10"]` and missing genuinely out-of-order ones. Numeric strings now compare numerically on both sides.
  - **`@amritk/mjst`** (CLI): the `validators` key in a JSON config file was silently ignored, so `validators: true` in a config never emitted `validateX`/`isX` files. It is now read like every other boolean flag.
  - **`@amritk/runtime-validators`**:
    - `minContains: 0` together with `maxContains` no longer wrongly rejects arrays under `unevaluatedItems` (it now marks the array evaluated, matching Ajv).
    - the `ipv6` format now accepts IPv4-mapped / IPv4-embedded addresses (e.g. `::ffff:192.168.0.1`), rebuilt from the RFC 4291 grammar.
    - local `$ref` fragments are percent-decoded per RFC 6901 §6, so a ref like `#/$defs/a%20b` resolves to the key `a b` instead of throwing.
  - **`@amritk/helpers`**: `escapeRegexPattern('')` now emits `(?:)` instead of an empty body, so a schema `pattern: ""` no longer generates `//.test(...)` (a comment) that breaks the generated file. This also fixes the empty-pattern case in generated parsers and validators.
  - **`@amritk/generate-examples`**: integer arbitraries now round fractional bounds (`minimum: 2.5`, `exclusiveMinimum: 5.5`) to satisfiable integers instead of handing `fc.integer` a non-integral bound that throws at sample time; number arbitraries honour the tighter of an inclusive/exclusive bound pair instead of dropping the exclusive one.
  - **`@amritk/generate-validators`**: schema-controlled property names are now escaped when embedded in generated error-path template literals, so a key containing a backtick or `${…}` can no longer break compilation or inject an interpolation; paths also JSON-Pointer-escape `~` and `/` to match the interpreter.
  - **`@amritk/adapters`**: the Valibot adapter now targets Draft 2020-12, so tuples emit `prefixItems` (validated downstream) instead of draft-07 `items: [...]` (silently under-validated).

- Updated dependencies [df10916]
- Updated dependencies [f2857b6]
- Updated dependencies [248a412]
- Updated dependencies [69b9841]
- Updated dependencies [a676e8d]
- Updated dependencies [2a89506]
- Updated dependencies [737b390]
- Updated dependencies [797a156]
- Updated dependencies [8c69893]
- Updated dependencies [6eac298]
  - @amritk/adapters@0.3.1
  - @amritk/generate-parsers@0.16.2
  - @amritk/generate-validators@0.11.7
  - @amritk/lint@0.3.1
  - @amritk/helpers@0.13.1
  - @amritk/generate-examples@0.5.1
  - @amritk/resolve-refs@0.4.1
  - @amritk/yaml@0.3.1

## 0.12.0

### Minor Changes

- 15602f2: Add an `--examples` flag (config `"examples": true`) that wires
  `@amritk/generate-examples` into the CLI.

  When set, alongside the parser output mjst also emits a `fast-check` arbitrary
  (`FooArbitrary`) and a concrete example value (`fooExample`) for every schema.
  The test-data files are written into an `examples/` subdirectory of the output
  destination so they never collide with the parser files (both otherwise produce
  `<name>.ts` / `index.ts`). The flag works with both `--schema` and
  `--schema-dir` — under `--schema-dir` the examples mirror the schema layout
  beneath `examples/`.

  The generated arbitraries import `fast-check`, which consumers must install as a
  (dev) dependency; the static example values have no runtime dependencies. The
  example sources are intentionally left out of `--build`.

- 5293b35: Add a `--validators` flag (config key `"validators": true`) to the `mjst` CLI.
  When set, the CLI also emits validation functions alongside the generated
  parsers: for every generated type `X` you get a `validateX` (returning a rich
  `ValidationResult` with JSON-Pointer error paths) and an `isX` boolean type
  guard, produced by `@amritk/generate-validators`. The validator files carry the
  same schema-derived filenames as the parsers, so they land in a `validators/`
  subdirectory of the output to avoid colliding. This works with both `--schema`
  and `--schema-dir` (the `validators/` tree mirrors the parser layout) and with
  `--build`; it cannot be combined with `--types-only` or `--out-file`, which emit
  no runtime code. The README overview previously claimed the CLI produced
  validators — it now does.
- fbb3ef0: Resolve external and remote `$ref`s when generating parsers. The codegen path
  previously did a bare `JSON.parse`, so a schema referencing another file
  (`{ "$ref": "./address.json" }`) or a remote URL failed. Schema loading now
  dereferences cross-file and remote references with `@amritk/resolve-refs`,
  inlining them into a single schema before generation. Same-document
  (`#/$defs/...`) refs are left untouched so named-type output is unchanged.

  The same safety flags as `mjst lint` are exposed — `--resolve-remote`,
  `--allowed-hosts`, and `--allow-private-hosts` — with remote fetching off by
  default (a schema with a remote `$ref` fails rather than making a network call
  unless opted in). Unresolvable references (a missing file, a refused host, a bad
  URL) fail the run with the underlying reason. Works with `--schema-dir`, where
  each schema resolves its own references.

- a0e1fbb: Surface `$ref` resolution failures as lint findings. `mjst lint` previously
  discarded the resolver's `errors` array, so a typo'd `$ref`, a missing file, or
  a refused/failed remote fetch produced no diagnostic at all. A `LintResolver`
  may now return `diagnostics`, and the CLI resolver maps each resolution error to
  a finding — anchored to the offending ref's position in the source document
  where recoverable, or reported at document level otherwise.

### Patch Changes

- 345aeb7: Document the `--banner` flag in the bundled `config.schema.json` so config-file
  users can discover and validate it, and regenerate the CLI README config table
  to include it. Also refresh the stale `config` property description, which
  enumerated the supported keys but omitted `input`, `export`, `stripUnknown`,
  `caseInsensitive`, and `banner`.
- Updated dependencies [815f9ab]
- Updated dependencies [a6f4606]
- Updated dependencies [88b549a]
- Updated dependencies [e8d97e7]
- Updated dependencies [9c98116]
- Updated dependencies [7b37ec2]
- Updated dependencies [9bf3330]
- Updated dependencies [47fe796]
- Updated dependencies [1dbe5bc]
- Updated dependencies [317a940]
- Updated dependencies [e612130]
- Updated dependencies [2bf31d3]
- Updated dependencies [ce0d515]
- Updated dependencies [9d05033]
- Updated dependencies [a0e1fbb]
- Updated dependencies [ef43b87]
- Updated dependencies [2392836]
- Updated dependencies [acfe75e]
- Updated dependencies [c74cd35]
- Updated dependencies [297ccba]
- Updated dependencies [641afa9]
- Updated dependencies [4715e6f]
- Updated dependencies [22c4b8f]
- Updated dependencies [8e4cd38]
- Updated dependencies [29b7a18]
- Updated dependencies [ce79384]
- Updated dependencies [a834a17]
- Updated dependencies [5d89429]
  - @amritk/adapters@0.3.0
  - @amritk/generate-examples@0.5.0
  - @amritk/lint@0.3.0
  - @amritk/helpers@0.13.0
  - @amritk/generate-parsers@0.16.1
  - @amritk/generate-validators@0.11.6
  - @amritk/resolve-refs@0.4.0
  - @amritk/yaml@0.3.0

## 0.11.0

### Minor Changes

- 161c2fc: Add a `caseInsensitive` option for case-insensitive `enum`/`const` coercion.

  When enabled, a coercing parser normalizes a mis-cased string to the exact casing of the declared `enum`/`const` member it matches case-insensitively (e.g. `hElLo` → `hello`) instead of coercing it to the default. It applies to object properties, array items, and top-level enum/const parsers. Coerce mode only — strict parsers still reject a casing mismatch.

  Performance is unaffected on already-valid input: the exact `===` fast path (and the shape validators / deep guards built on it) is unchanged, and the case-insensitive lookup is emitted only on the coercion failure branch, so a correctly-cased value never runs it.

  `buildSchema` takes a new trailing `caseInsensitive` argument; `mjst` exposes it as the `--case-insensitive` flag and the `caseInsensitive` config key.

- 7147396: Resolve `$ref`, `$dynamicRef`/`$dynamicAnchor`, and `$recursiveRef`/`$recursiveAnchor` when linting.

  `@amritk/resolve-refs` now dereferences plain-name anchors (`#node` → `$anchor`/`$dynamicAnchor`) and the dynamic/recursive reference keywords, in both the in-memory and cross-file resolvers. Dynamic/recursive references bind to their document-global anchor (the single-bundle case; nested `$id` base-URI re-scoping is not modelled).

  `mjst lint` now dereferences documents before running rules, so rules with `resolved: true` (the ruleset default) see through references — including cross-file refs, whose findings are attributed to the referenced file's own `line:column`. New flags: `--no-resolve` to disable, and `--resolve-remote` / `--allowed-hosts` / `--allow-private-hosts` to opt into fetching remote (`http(s)`) refs (off by default so a lint run stays offline).

### Patch Changes

- Updated dependencies [161c2fc]
- Updated dependencies [273bbce]
- Updated dependencies [7147396]
  - @amritk/generate-parsers@0.16.0
  - @amritk/lint@0.2.0
  - @amritk/resolve-refs@0.3.0

## 0.10.0

### Minor Changes

- 195873d: Add `@amritk/lint`: a format-agnostic JSON/YAML style-guide linter with JSON
  Schema and custom rules, in a single package.

  - `@amritk/lint` — parsing (exact source positions), the engine (documents,
    ruleset loading/merging, a compiled JSONPath, the rule runner), the built-in
    rule functions (`schema` (JSON Schema, via `@amritk/runtime-validators`),
    `truthy`, `pattern`, `casing`, `alphabetical`, `length`, `enumeration`, `xor`,
    …), and the auto-fix plumbing. `lintDocument` returns structured findings;
    rendering them is left to the caller.
  - `@amritk/mjst` — gains a `lint` subcommand: `mjst lint <files> -r <ruleset>`,
    with `.lint.*` ruleset discovery, a compact `file:line:col` report, and
    severity-based exit codes.

  JSON/YAML linting with JSON Schema and custom rules only — no OpenAPI-specific
  rulesets, functions, or `$ref` resolution.

### Patch Changes

- Updated dependencies [195873d]
  - @amritk/lint@0.1.0

## 0.9.0

### Minor Changes

- 1bb7a25: Add `--help` / `-h` and print usage when the CLI is invoked with no arguments.

  Running `mjst` with no arguments (or `mjst --help` / `-h` / `help`) previously
  errored with "--out-dir or --out-file is required". It now prints a usage
  summary listing every flag — schema, schema-dir, out-dir, out-file, input,
  export, types-only, build, strict, log-warnings, strip-unknown, readonly,
  helpers, type-suffix, banner, import-ext, root-type, config, and version.

- 1bb7a25: Select `package` helpers mode only when `@amritk/helpers` is a declared
  dependency of the target project.

  Auto-detection previously chose `package` mode whenever `@amritk/helpers` was
  merely _resolvable_, which includes being hoisted into `node_modules` as a
  transitive dependency of `@amritk/mjst`. The generated code then worked under
  npm/bun's hoisted layouts but broke under pnpm/isolated installs, where an
  undeclared package is unreachable at runtime. Detection now reads the nearest
  `package.json` above the output directory and picks `package` only when
  `@amritk/helpers` is listed in its dependencies (or dev/peer/optional);
  otherwise it falls back to the self-contained `embedded` mode and prints a tip
  to declare `@amritk/helpers` for a shared helper copy. The explicit
  `--helpers package|embedded` override still skips detection.

- 1bb7a25: Default generated relative imports to the literal `.ts` extension so the output
  runs under Node without a build step.

  Generated `.ts` files imported siblings as `./x.js` — the TS NodeNext form Bun
  and tsc resolve to the `.ts` file, but Node's type stripping (Node ≥ 22.18)
  throws `ERR_MODULE_NOT_FOUND` because it does not remap `.js` → `.ts`. The CLI
  now defaults `--import-ext` (config key `importExt`) to `ts`, emitting the
  literal on-disk paths, so `node generated/index.ts` loads and parses directly.

  `js` remains available for consumers who compile the output, and `--build`
  still selects `js` automatically (tsc cannot emit from `.ts` specifiers). tsc
  consumers running the `.ts` sources directly must set
  `allowImportingTsExtensions` — documented in the CLI README. `--import-ext ts`
  combined with `--build` stays an error.

- 1bb7a25: Derive the root type name from the schema instead of always using `Document`
  (breaking).

  The root type is now named after the schema — its `title`, falling back to the
  schema filename in PascalCase (`program.json` → `Program`, `spec-plan.json` →
  `SpecPlan`), and only then to `Document`. Generating from two schemas no longer
  forces import aliasing: the functions become `parseProgram` /
  `validateProgramShape` and nested types `SpecPlan_AxiomsItem`. A new
  `--root-type <Name>` flag overrides the name for a single `--schema` run; it is
  rejected with `--schema-dir`, where each schema derives its own root.

  This is breaking for consumers importing `parseDocument` / `validateDocumentShape`
  today — update those imports to the new schema-derived names.

  Fixed a latent generator bug this surfaced: a JSON Schema meta-schema special
  case (a pass-through, validation-free parser) fired on any type literally named
  `Schema`. It now applies only to `$ref`-reached definitions, so a common
  `schema.json` root gets a real parser instead of a silent pass-through.

### Patch Changes

- Updated dependencies [1bb7a25]
- Updated dependencies [1bb7a25]
  - @amritk/generate-parsers@0.15.0
  - @amritk/helpers@0.12.0
  - @amritk/adapters@0.2.16

## 0.8.0

### Minor Changes

- 9253843: Add `--import-ext <js|ts>` (config key `importExt`) to control the extension
  emitted on relative import specifiers in generated output — cross-file `$ref`
  imports, the `index.ts` barrel, and embedded `_helpers/` imports.

  The default stays `js` (the standard TS NodeNext form, required by `--build`).
  Passing `ts` emits the literal on-disk paths so the generated `.ts` sources run
  directly under Node's type stripping (Node 22.6+ with
  `--experimental-strip-types`, on by default from Node 23) with no compile step.
  `--import-ext ts` is rejected in combination with `--build`, since tsc refuses
  to emit from `.ts` specifiers.

  `buildSchema` gains a trailing `importExt` parameter, and
  `generateIndexBarrel` accepts an `importExt` option.

### Patch Changes

- Updated dependencies [91dab2b]
- Updated dependencies [9253843]
  - @amritk/generate-parsers@0.14.0
  - @amritk/helpers@0.11.0
  - @amritk/adapters@0.2.15

## 0.7.16

### Patch Changes

- Updated dependencies [18df9f7]
- Updated dependencies [02f6b05]
  - @amritk/generate-parsers@0.13.0
  - @amritk/helpers@0.10.3
  - @amritk/adapters@0.2.14

## 0.7.15

### Patch Changes

- 4501ff0: Robustness fixes across the CLI and peripheral generators:

  - **generate-examples**: recursive schemas now emit lazily-tied fast-check
    arbitraries (`fc.letrec`) instead of code that crashed with a TDZ
    `ReferenceError`; `pattern`s are escaped so a `/` no longer breaks the emitted
    regex literal, and `minLength`/`maxLength` are honored alongside a pattern;
    tuples, `allOf`, `additionalProperties`, and combined `minimum`+`exclusiveMinimum`
    bounds are handled.
  - **cli**: config files no longer silently drop the `helpers`/`typeSuffix`/`banner`
    keys; unknown or value-missing flags now error instead of being ignored; schema
    discovery skips `node_modules` and dot-directories; a missing `npx`/`tsc` is
    distinguished from a real compile failure.
  - **generate-markdown**: `x-icon` is HTML-escaped, and a README missing its
    markers is no longer clobbered with a table-only file.
  - **exports** maps now order the `types` condition before `default` so type
    resolution works.

- Updated dependencies [1efd6e8]
- Updated dependencies [4501ff0]
- Updated dependencies [c288a90]
  - @amritk/generate-parsers@0.12.3
  - @amritk/helpers@0.10.2
  - @amritk/generate-markdown@0.4.1
  - @amritk/adapters@0.2.13

## 0.7.14

### Patch Changes

- Updated dependencies [dc740e4]
- Updated dependencies [3e6f49d]
  - @amritk/generate-markdown@0.4.0
  - @amritk/generate-parsers@0.12.2

## 0.7.13

### Patch Changes

- Updated dependencies [9afc4cc]
- Updated dependencies [7d43e6f]
  - @amritk/generate-markdown@0.3.0
  - @amritk/helpers@0.10.1
  - @amritk/generate-parsers@0.12.1
  - @amritk/adapters@0.2.12

## 0.7.12

### Patch Changes

- Updated dependencies [e57d6ca]
- Updated dependencies [b6e103d]
- Updated dependencies [8517631]
  - @amritk/adapters@0.2.11
  - @amritk/generate-parsers@0.12.0

## 0.7.11

### Patch Changes

- Updated dependencies [113f979]
  - @amritk/generate-parsers@0.11.1

## 0.7.10

### Patch Changes

- Updated dependencies [6fa79a6]
  - @amritk/generate-parsers@0.11.0

## 0.7.9

### Patch Changes

- d1be238: Add a `stripUnknown` option to `@amritk/generate-parsers` (a `buildSchema` /
  `generateFile` / `generateParserFunction` option, the `stripUnknown` config key,
  and the `--strip-unknown` CLI flag; default `false`). When enabled, generated
  parsers build their result from the schema's declared properties only, silently
  dropping undeclared input keys at every nesting level — zod's `.strip()` / the
  `parseSafe` benchmark semantics — without treating extras as a validation error.
  It reuses the existing strict-keys machinery: the `{ ...input }` spread is dropped
  in the slow path and the fast path is gated on the `_hasOnlyKnownKeys` predicate.
  It composes with `strict` (still throws on wrong types and missing required
  properties, but strips extras instead of throwing on them) and yields to
  `additionalProperties: false`, where rejecting still wins over stripping in strict
  mode.
- Updated dependencies [d1be238]
  - @amritk/generate-parsers@0.10.0

## 0.7.8

### Patch Changes

- Updated dependencies [89a445a]
- Updated dependencies [cdfe681]
  - @amritk/generate-parsers@0.9.0
  - @amritk/helpers@0.10.0
  - @amritk/adapters@0.2.10

## 0.7.7

### Patch Changes

- 1eefe88: Generated parsers now validate inline nested objects and respect
  `additionalProperties: false`, matching the runtime interpreter and the
  just-fixed validator generator:

  - **Inline nested objects get a private sub-parser.** An object schema written
    directly under `properties` (rather than `$ref`'d) previously only passed an
    `isObject` check — its fields were never parsed, in either mode. Each inline
    nested object now gets a non-exported sub-parser, shape predicate, and type
    alias (`type OrderShipTo = Order["shipTo"]`) in the same generated file, and
    parsing recurses to any depth: coerce mode coerces nested fields (and builds
    deep defaults for non-object input), strict mode throws path-aware errors
    like `[OrderShipTo] field "zip" expected string, got number`.
  - **`additionalProperties: false` is enforced.** Strict mode throws
    `[TypeName] unknown property "key"`; coerce mode strips undeclared keys from
    the result instead of spreading them through (previously extras — including
    a potential `__proto__` — flowed straight into the typed output). The shape
    predicate and the parser fast path refuse inputs with undeclared keys so
    extras cannot survive via `{ ...input }`. The declared-keys Set is hoisted
    to module scope and the sweep is an allocation-free `for...in` loop.

  Schemas without `additionalProperties: false` generate byte-identical output
  to before, so loose parsing keeps its existing fast path. Schemas combining
  `additionalProperties: false` with `patternProperties` or composition keywords
  skip the undeclared-key handling, since the generator cannot evaluate those
  yet. The `strict` option docs and config schemas no longer claim unknown keys
  are always allowed.

- Updated dependencies [b0c83e7]
- Updated dependencies [1eefe88]
  - @amritk/helpers@0.9.0
  - @amritk/generate-parsers@0.8.0
  - @amritk/adapters@0.2.9

## 0.7.6

### Patch Changes

- 51c2032: Close package gaps and add performance improvements.

  - **resolve-refs:** the SSRF guard now follows redirects manually and re-checks
    every hop (an allow-listed host can no longer bounce to a private/metadata
    address), and detects IPv4-mapped IPv6 and decimal/octal/hex IPv4 encodings.
    Concurrent loads of the same remote URL are coalesced onto one request.
  - **runtime-validators:** adds `unevaluatedProperties` / `unevaluatedItems`
    (annotation tracking across `$ref`/`allOf`/`if`-`then`-`else`/`anyOf`/`oneOf`/
    `dependentSchemas`, matching Ajv), and a linear `uniqueItems` fast-path for
    all-primitive arrays.
  - **generate-validators:** validates `const`, `dependentRequired`, and
    `propertyNames` (pattern form); regex `pattern`s are now correctly escaped so
    patterns containing `/` (or backslashes) emit compiling literals.
  - **generate-parsers:** corrects regex `pattern` escaping (backslashes are no
    longer doubled, which previously turned `\d` into a literal backslash) via the
    shared `@amritk/helpers/escape-regex-pattern`.
  - **helpers:** new `escape-regex-pattern` export and `hasDependentRequired` /
    `hasPropertyNames` guards; `resolveDynamicRefs` now rewrites `$dynamicRef`s
    nested inside array keywords (`allOf`, `anyOf`, `oneOf`, `prefixItems`).
  - **cli:** invalid `--input` / `--helpers` values fail fast with a clear message
    instead of being silently dropped, and `tsc` build failures include the
    compiler output.
  - **adapters:** the Zod and Valibot adapters now report when an unrepresentable
    type is widened to "accept anything" instead of dropping it silently.

- Updated dependencies [51c2032]
  - @amritk/helpers@0.8.0
  - @amritk/generate-parsers@0.7.2
  - @amritk/adapters@0.2.8

## 0.7.5

### Patch Changes

- 6218978: chore: version bumps
- Updated dependencies [6218978]
  - @amritk/adapters@0.2.7
  - @amritk/generate-markdown@0.2.4
  - @amritk/generate-parsers@0.7.1
  - @amritk/helpers@0.7.1

## 0.7.4

### Patch Changes

- Updated dependencies [6fdb8bf]
  - @amritk/helpers@0.7.0
  - @amritk/generate-parsers@0.7.0
  - @amritk/adapters@0.2.6

## 0.7.3

### Patch Changes

- 8cde234: Re-publish all packages.
- Updated dependencies [8cde234]
  - @amritk/adapters@0.2.5
  - @amritk/generate-markdown@0.2.3
  - @amritk/generate-parsers@0.6.3
  - @amritk/helpers@0.6.2

## 0.7.2

### Patch Changes

- f9c426a: Render the config reference as an HTML table with a two-row layout: each property's metadata (name, flag, type, required, default) sits on one row and its description spans the full table width on the row below. This uses vertical space better and stops the description from being squeezed into a narrow column on small screens.
- Updated dependencies [f9c426a]
  - @amritk/generate-markdown@0.2.2
  - @amritk/generate-parsers@0.6.2

## 0.7.1

### Patch Changes

- Updated dependencies [ccecc67]
  - @amritk/helpers@0.6.1
  - @amritk/adapters@0.2.4
  - @amritk/generate-parsers@0.6.1

## 0.7.0

### Minor Changes

- 9fea346: Make the generated type-name suffix configurable and default it to no suffix.

  `refToName` previously always appended `Object` to every type name derived from
  a `$ref` (e.g. `Contact` → `ContactObject`). It now accepts an optional `suffix`
  that defaults to `''`, so generated types, parsers, and validators use the plain
  PascalCase name by default.

  A new `typeSuffix` option threads through the generators and the CLI
  (`--type-suffix <suffix>`) to restore or customize the suffix — pass
  `--type-suffix Object` to keep the previous `ContactObject` naming.

  **Breaking:** with no `typeSuffix` set, generated type/parser/validator names no
  longer include the `Object` suffix. Set `typeSuffix: 'Object'` (or
  `--type-suffix Object`) to preserve the old output.

### Patch Changes

- Updated dependencies [9fea346]
  - @amritk/generate-parsers@0.6.0
  - @amritk/helpers@0.6.0
  - @amritk/adapters@0.2.3

## 0.6.0

### Minor Changes

- 99f1876: Add an `--out-file` option that concatenates every generated definition into a single self-contained file instead of a directory (currently supported with `--types-only`). Add a `--readonly` option that emits every property, array, and record in the generated types as `readonly` for deeply immutable types. All CLI flags now accept both kebab-case and camelCase (e.g. `--out-dir` and `--outDir`) and are documented as kebab-case. `buildSchema` gains an optional trailing `readonly` argument, and `generateTypeDefinition` gains an optional `options` argument.
- 9a26ac1: Add `--schemaDir` for recursive generation: point mjst at a directory of JSON Schemas and it generates parsers for every `*.json` file, mirroring the directory layout under `outDir`. The runtime helpers are emitted once into a shared `outDir/_helpers/` that every nested parser imports from (via a computed relative path), and `--build` compiles the whole tree in place. `buildSchema` gains an optional `helpersImportPrefix` argument to support the shared-helpers layout.

### Patch Changes

- Updated dependencies [99f1876]
- Updated dependencies [9a26ac1]
  - @amritk/generate-parsers@0.5.0
  - @amritk/helpers@0.5.0
  - @amritk/adapters@0.2.2

## 0.5.1

### Patch Changes

- Updated dependencies [d14d39f]
  - @amritk/adapters@0.2.1

## 0.5.0

### Minor Changes

- d5da63a: Add schema adapters so the CLI can ingest schemas from external libraries. The
  new `@amritk/adapters` package converts a source schema into Draft 2020-12 JSON
  Schema before generation, leaving the core pipeline untouched. The CLI gains
  `--input <format>` — `typebox`, `zod`, `valibot`, and `effect`, alongside the
  default `json` — and `--export <name>` to pick which export of a schema module
  to use.

  Each source library is an optional peer dependency loaded at runtime. The Zod
  (Zod 4 `toJSONSchema`) and Valibot (`@valibot/to-json-schema`) adapters map
  their date types to the same `x-mjst` instanceOf extension used by TypeBox
  dates; the Effect adapter (`JSONSchema.make`) passes through Effect's encoded
  representation. Constructs JSON Schema cannot express are preserved via the
  `x-mjst` extension, which the type generator, parsers, and validators
  understand.

  Constructs that JSON Schema cannot express (e.g. TypeBox's `Type.Date()`) are
  preserved via an `x-mjst` vendor extension. The type generator, parsers, and
  validators now understand `x-mjst: { instanceOf }`, emitting the class type, an
  `instanceof` check (with `Date` coercion in non-strict parsers), and a matching
  validator error.

### Patch Changes

- Updated dependencies [d5da63a]
  - @amritk/adapters@0.2.0
  - @amritk/helpers@0.4.0
  - @amritk/generate-parsers@0.4.0

## 0.4.0

### Minor Changes

- 83eb57a: Derive the root type name from the schema's `title` instead of always using "Document". The CLI now generates types and parsers named after the schema (e.g. an "OpenAPI Document" title yields `OpenAPIDocument` / `parseOpenAPIDocument`), falling back to `Document` when the schema has no usable title. Adds a `deriveRootTypeName` helper to `@amritk/helpers`.

### Patch Changes

- Updated dependencies [83eb57a]
  - @amritk/helpers@0.3.0
  - @amritk/generate-parsers@0.3.1

## 0.3.0

### Minor Changes

- cbc0e4c: Generated parser output is now self-contained when `@amritk/helpers` isn't installed in the consumer project.

  - `@amritk/mjst` (CLI) auto-detects whether `@amritk/helpers` resolves from the consumer's `outDir`. When it doesn't, the CLI runs in **embedded** mode: the runtime helper sources are shipped alongside the generated parsers in `outDir/_helpers/` and imports are rewritten to `./_helpers/...`. When it does, the CLI runs in **package** mode (the historical behaviour) and continues to import from `@amritk/helpers/...`.
  - New `--helpers <package|embedded>` CLI flag (and config key) lets callers override auto-detection — useful for forcing self-contained output in CI or when shipping generated code to a runtime without `@amritk/helpers` installed.
  - `@amritk/generate-parsers`' `buildSchema()` takes a new optional `helpersMode` parameter; in embedded mode it appends `_helpers/<name>.ts` entries to its returned `GeneratedFile[]` for each runtime helper the generated parsers actually use.
  - The CLI's `--build` flag no longer relies on a brittle `compilerOptions.paths` mapping that pointed back into the CLI's own install location; in both modes, `tsc` now resolves helper imports via standard module resolution.
  - `@amritk/helpers` extracts `hasRef` into its own subpath export (`@amritk/helpers/has-ref`). The existing `@amritk/helpers/schema-guards` continues to re-export it for backward compatibility.

### Patch Changes

- Updated dependencies [cbc0e4c]
  - @amritk/generate-parsers@0.3.0
  - @amritk/helpers@0.2.2

## 0.2.1

### Patch Changes

- dbf49bf: Republish via npm trusted publishing (OIDC).
- Updated dependencies [dbf49bf]
  - @amritk/generate-markdown@0.2.1
  - @amritk/generate-parsers@0.2.1

## 0.2.0

### Minor Changes

- 53fa6bf: Initial public release of the mjst toolchain: a CLI plus libraries for generating TypeScript parsers, validators, and markdown documentation from JSON Schemas.
- b6e63c3: Add `strict` option that makes generated parsers throw on invalid input instead of coercing to defaults. Available as the `--strict` CLI flag, the `strict` key in `mjst.config.json`, and the `strict` argument on `buildSchema` / `generateFile` / `generateParserFunction`. Throws on non-object input, missing required properties, wrong primitive types, and enum / pattern / length / min / max / multipleOf violations. Unknown extra keys are still allowed.

### Patch Changes

- ad1efe5: chore: initial release
- Updated dependencies [ad1efe5]
- Updated dependencies [53fa6bf]
- Updated dependencies [b6e63c3]
  - @amritk/generate-markdown@0.2.0
  - @amritk/generate-parsers@0.2.0
