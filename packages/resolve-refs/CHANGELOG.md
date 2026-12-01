# @amritk/resolve-refs

## 0.11.0

### Minor Changes

- f2b30a7: Remote `$ref` fetches now connect only to the addresses the SSRF guard verified. Previously the DNS check (`verifyDns`) and the connection each resolved the host name separately, so a DNS-rebinding record could answer the check with a public address and the connection with a private one (`127.0.0.1`, `169.254.169.254`, an RFC 1918 host), and the response was returned to the caller. The check now runs inside the connection's own lookup, so a name is resolved once per connection and every redirect hop is pinned the same way. `Host`, SNI and certificate checks still use the host name.
  
  What changes for callers: when the DNS check is on (the default, unless `verifyDns: false`, `allowPrivateHosts`, or `allowedHosts` is set) and no `fetch` option is passed, remote documents are fetched with a built-in `node:http`/`node:https` client instead of the global `fetch`. Code that intercepted those requests by replacing `globalThis.fetch` must pass its client as the `fetch` option instead. A custom `fetch` makes its own connections and cannot be pinned, so for it the DNS check is still a pre-flight that a rebinding record can get past. That built-in client also connects directly: it does not use `HTTP_PROXY`/`HTTPS_PROXY`, which Bun's `fetch` (and Node's, with `NODE_USE_ENV_PROXY`) honour. A proxy resolves names itself, so it cannot be pinned. Where egress only works through one, pass `verifyDns: false`, list the hosts in `allowedHosts`, or pass a proxy-aware `fetch`. A DNS answer that is not an IP address is now refused, and so is a remote URL with credentials in it (`https://user:pass@host/`), as `fetch` already did.
  
  Thanks to Vishal Suwalka (@vsuwalka01) for reporting this.

## 0.10.0

### Minor Changes

- 6985bcf: `resolveRefsFromFile` takes a `bundle` option: each `$ref` target in another document is hoisted into the root's `$defs` once and its refs point there, a ref into the root is kept as written, and a ref that points inside another document's definition hoists that whole definition and points into it. The output is one document whose refs all resolve inside it. A document that declares an absolute `$id` is embedded whole under `$defs` with that `$id` kept, so its own `#/...` pointers still read against it, and refs to anything in it name it by that `$id` URI — the form JSON Schema defines for a bundled resource, where a `#/...` pointer running into it is not one it promises to resolve; a ref by an embedded resource's `$id` is kept as written for the same reason. A ref from inside an embedded resource names its target by absolute URI, or is inlined when the target has none, rather than written as a `#/...` pointer that would name the wrong resource. A document with a relative `$id` is still inlined. Types generated from an embedded document's definitions are named from their path inside it (`CommonMoney` for `common.json`'s `Money`).

  `mjst` now bundles a schema with cross-file or remote `$ref`s instead of inlining it, so the generated code changes for those schemas: each shared definition is one named type file, as it is when the same definitions sit in one file, where before every use of a shared schema — internal refs included, once any `$ref` crossed a file — was emitted as its own inline copy. On schemas whose definitions reference each other in layers that was exponential: a 104-definition schema split into two files generated 143 MB in 22 s and now generates 613 KB in 0.2 s, identical to the single-file output. Schemas whose refs all stay in one document are unaffected.

## 0.9.0

### Minor Changes

- 10ea3b0: `mjst lint` no longer lints the salvage of a malformed `$ref`-referenced YAML file. A referenced file with a YAML parse error, or with more than one `---` document (of which only the first was read), is now reported as an `unresolved-ref` finding at the `$ref` that names it, with the file's path and the problem's `line:col` — so a run that used to pass on silently corrupted data now fails. Duplicate keys in a referenced YAML file are still accepted (last value wins), as in a referenced JSON file.

  YAML parse errors from `mjst` AsyncAPI generation now name each problem's `path:line:col`, and a multi-document refusal points at the `---`/`...` marker the second document follows. The wording of both changed: `Failed to parse YAML: <path>:<line>:<col>: …` (the path is no longer repeated in the header) and `<path>:<line>:<col>: this file contains multiple YAML documents (another one follows this marker); …`. `unresolved-ref` messages and `Failed to resolve $refs` errors no longer start with a stray `Error: `.

  The linted document (and an AsyncAPI or JSON Schema input) is no longer read and parsed a second time when it carries cross-file `$ref`s; on an 11 MB YAML spec this takes the resolve step from ~970 ms to ~550 ms.

  A multi-document (`---`) root is now resolved one document at a time, each as a root of its own: `#/…` — and a `$ref` naming the root file, or one pointing back at it from a referenced file — means the document the reference is written in. Previously only the first document's `$ref`s were resolved (cross-file refs in later documents, including missing files, were silently skipped), and a stream with only internal refs resolved each `#/…` against the array of documents and reported it unresolved. The resolved view keeps the linted shape: an array of documents, addressed as `$[i]` in rules, whether or not a rule is `resolved`. Findings and `unresolved-ref`s land on the right document's lines; a failure inside a referenced file is anchored at the start of the document that pulled it in.

  `@amritk/resolve-refs`: new `rootDocument` option on `resolveRefsFromFile` — the root's already-parsed value. When set, the root file is neither read nor parsed; its location still anchors relative refs, `allowedRoots`, and `origins`. The value is only read, never written to or aliased into the result.

## 0.8.0

### Minor Changes

- fc7276d: Resolve references faster, and read JSON Pointer array indices strictly.

  - A repeated reference is answered from the cache before its pointer is parsed or its anchor searched for, pointer segments with nothing to decode skip decoding, and the resource and anchor walks share one path array instead of copying it per node. `resolveRefs` on the OpenAI API schema takes about 40% less time, and 50–80% less on schemas that reuse definitions heavily. Output is unchanged.
  - **Behavior change:** an array index in a pointer must be spelled as RFC 6901 says (`0`, or digits with no leading zero). `#/allOf/0x1`, `#/allOf/01`, `#/allOf/1e0` and `#/allOf/` used to land on an element; they are now unresolvable and reported in `errors`.

## 0.7.1

### Patch Changes

- 0f27eeb: Re-measure every published benchmark table on Bun 1.4.

  The tables were labelled Bun 1.3 and predate both the runtime upgrade and this
  release's interpreter work, so every one of them was re-run rather than
  relabelled. All measurements come from one Linux x64 box with nothing else on
  it, each package's own `bun run bench`, and the machine is named in each table's
  caption — compare columns within a table, not against a figure you remember.

  Three of them changed in ways a version label would have hidden:

  - **`@amritk/lint`** — Spectral's JSONPath engine used to throw on the 2.8 MB
    OpenAI spec under Bun, so that row was published as mjst-only. It no longer
    throws, and the row is a real comparison now (~0.73 s against ~7.4 s). The
    bench keeps its guard, since that failure was runtime-specific.
  - **`@amritk/api`** — Bun 1.4 made web-standard `Request`/`Response`
    construction far cheaper, which lifted every column of the Bun table (bare
    Hono went ~185k → ~503k ops/s). The compiled engine still leads the
    like-for-like `hono + zod` column on Bun and Node, but it no longer leads
    _unvalidated_ Hono on the GET cases, and under workerd it now trails
    `hono + zod` on the static GET. The prose says so.
  - **`@amritk/runtime-validators`** — the interpreter is much faster than when
    the ratios against Ajv were written, so the cold-path win narrows to ~96–870×
    (from ~90–1600×) and the steady-state loss narrows to ~6–11× (from ~15–25×).

  `@amritk/generate-parsers`, `@amritk/generate-validators`, `@amritk/resolve-refs`
  and `@amritk/yaml` keep the same shape and conclusions with refreshed numbers.

- a12b888: Read documents that start with a UTF-8 byte-order mark.

  A BOM is an encoding marker, but once the bytes are decoded it is a stray
  `U+FEFF` in front of the `{`, and `JSON.parse` refuses it — so a schema written
  on Windows failed the whole resolve with an `Unrecognized token` naming an
  invisible character. It is now dropped before parsing, for the default parser
  and any custom `parse` alike.

- 8af6bb0: Report each resolve error at the `$ref` that caused it.

  `ResolveError.path` promised "the location of the offending `$ref`" and never
  delivered one: it was empty for a missing file, a refused host, or an external
  ref, and for an unresolvable internal ref it held the path to the _target_ — a
  node the document by definition does not contain. A caller anchoring a
  diagnostic on it (the CLI does) sent the reader to the top of the file, or to
  whichever node sat nearest the hole.

  It is now the path to the reference as written in the document you named, ending
  in the keyword, so `['properties', 'pet', '$ref']` points at the `$ref` line
  itself. It stays empty where there is genuinely nowhere to point: a budget the
  whole resolve overran, or a reference living in another document.

- 9a2510f: Fix a `TypeError` escaping `resolveRefsFromFile`, speed up `$id` scope lookup, and
  widen the non-public address check.

  - A `$ref` whose location does not parse (`//[bad`) inside a document reached
    remotely threw `TypeError [ERR_INVALID_URL]` straight out of the resolver,
    breaking the package's contract that a bad ref is collected on `errors` and
    never thrown. It is now reported and the reference kept, like any other
    unresolvable one.
  - Looking up the base URI a node's `$id` establishes scanned every registered
    resource, which is quadratic in the number of `$id`s — the shape bundled
    schemas have. It is an identity lookup now: a document with 8,000 `$id`s
    resolves in ~42ms instead of ~772ms.
  - `isPrivateHost` now also refuses IPv4 multicast (`224.0.0.0/4`) and reserved
    (`240.0.0.0/4`, which is where `255.255.255.255` lives). Neither is a public
    unicast destination.

- d8ceda5: A "Cannot resolve" error for a ref in a sub-document no longer reports a
  position from the root document.

  `refPathAt` indexes the root document only, so it can answer for a ref that
  lives there and nothing else. Called unguarded, it matched a ref in a
  sub-document against the root's index and handed back the position of an
  identical ref there — pointing a diagnostic at a line that is not the offending
  one. The prefetch loop already guarded this the same way; the error path now
  does too, reporting an empty path when there is no position to give.

## 0.7.0

### Minor Changes

- 34c5eaf: **Behavior change:** a `$ref` whose target could not be read is now _kept_ in
  the resolved output instead of being inlined. Code that relied on a refused ref
  becoming `{}` (or vanishing) will now see an unresolved `$ref` there — which is
  the point: the old shapes silently dropped every constraint on the referencing
  node, and inside an array `undefined` became `null`, so
  `allOf: [{ $ref: <refused> }]` serialized to `allOf: [null]`, not a schema at
  all. `errors` is unchanged. Note that a ref the SSRF or `allowedRoots` guard
  refused stays in the output too — the guard is this resolver's, so handing the
  result to a second, unguarded resolver reopens the question it answered.

  Alongside that, six ways a resolve could hand back a document that is wrong
  rather than incomplete:

  A hoisted cycle target could overwrite a definition the output already had. The
  guard seeded its taken-name set from the _source_ root's `$defs`, but hoists
  attach to the _resolved_ root's — different documents under a pure-`$ref` root
  — so the hoist silently replaced a definition and re-pointed every kept
  `#/$defs/<name>` at the wrong schema. Names now settle against the map actually
  written to, with the emitted ref sites rewritten in place.

  A kept relative ref is re-expressed against the root document. `./c.json`
  written in `sub/b.json` was re-emitted verbatim into a root-based output, where
  it names the root's own `c.json` — a different file that may well exist and
  resolve cleanly. All four sites that keep a reference now share one
  implementation, so a fix to one cannot miss the others. Refs carrying a scheme
  (`urn:`, `http:`) are left alone, and a bare fragment is pointed back at the
  document that wrote it. `$dynamicRef` and `$recursiveRef` are never rebased —
  those carry an anchor name, not a location.

  A subtree the depth limit hands back whole is rebased the same way, with the
  resolver's own role walk so a `$ref` sitting in `enum`/`const`/`default`
  instance data is left as the literal the author wrote, and with a visited set —
  `detach` preserves cycles deliberately, and without one a cyclic document from
  a non-root file never returned at all.

  A class instance a custom `parse` put in value position is no longer flattened:
  value-position subtrees are deep-copied so a caller cannot corrupt the session
  cache, but that copy rebuilt everything as plain objects, so js-yaml's `Date`
  for a YAML timestamp turned `default: 2020-01-01` into `default: {}`.

  OpenAPI 3.0's singular `example` now counts as instance data, so a `$ref` inside
  an example value is no longer inlined over the literal the author wrote.

## 0.6.0

### Minor Changes

- 3e9869b: Fix six bugs found by an audit of the resolver, two of them security-relevant.

  - **JSON Pointer lookup walked the prototype chain.** `{"$ref": "#/constructor"}`
    resolved to `Object`'s constructor and inlined a JS function into the
    dereferenced document; on a process where anything had polluted
    `Object.prototype`, an arbitrary `#/<name>` resolved to the injected value
    instead of being reported as unresolvable. Only own properties are addressable
    now.
  - **The remote-document cache scope ignored the host guards.** `assertPublicHost`
    runs at fetch time only, so a call made with `allowPrivateHosts` (or an
    `allowedHosts` entry) warmed the session cache for a URL that a
    default-options call would have refused — and the later call, hitting the
    cache, never reached the guard. `allowPrivateHosts` and `allowedHosts` are now
    part of the cache key, alongside the credentials and limits already there.
  - **Cross-file cycle hoisting could overwrite a root `$defs` entry** (when the
    root declares `$defs` directly; a root whose `$defs` arrives through a `$ref`
    is not yet covered). The hoisted
    name is derived from the ref's file basename, so `b.json` collided with a root
    definition already called `b` and silently re-pointed every kept `#/$defs/b`
    cycle ref at the wrong schema.
  - **A fragment that resolved to nothing inside a document that loaded fine
    inlined as `undefined` with nothing on `errors`** — the key vanished on
    serialization, so a required property silently lost every constraint it had.
    It is now reported and the node kept, matching `resolveRefs`. A ref into a
    document that failed to load is unchanged (the loader already reports that).
  - **Results aliased the session cache.** Value-position subtrees (`enum`,
    `const`, `default`, `examples`) and subtrees past `maxDepth` were handed back
    by reference from the process-wide remote cache, so a caller mutating its own
    result corrupted every later resolve in the process.
  - **`pathToRef` did not percent-encode.** A `$defs` key containing `%` produced a
    kept cycle `$ref` that read back as a different key, so it resolved to nothing
    in the output document.
  - A second `$ref` to the same missing target was handed the _first_ ref's node,
    inheriting its sibling keywords. The kept node now resolves its own siblings
    and no longer aliases the parsed document.
  - A subtree handed back past `maxDepth` still aliased the session cache: the
    copy was bounded by `maxDepth`, which is exactly the condition that call site
    guarantees, so it never ran. The copy is iterative now and needs no bound.
  - A ref whose document a `maxDocuments` / `totalTimeoutMs` budget stopped the
    resolver reaching is no longer reported twice.
  - The deep copy preserves key order and terminates on a cyclic document from a
    custom `parse` (a recursive YAML anchor produces one).
  - A ref whose document a budget stopped the resolver reaching keeps its node,
    rather than the referencing node vanishing on serialization.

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

## 0.5.3

### Patch Changes

- 0b294a1: Retry the publish that npm has refused since 0.14.0 and 0.5.0.

  Every version of these two since 2026-08-04 has been built, tested and packed by
  the release job and then refused by the registry with an empty 403, while the
  other ten packages publish from the same run. Nothing in either package changed
  here — the bump gives the release a version to attempt while the block is with
  npm support.

## 0.5.2

### Patch Changes

- 2e5dada: Republish after 0.14.4 and 0.5.1 never reached npm.

  Both versions were built, tested and packed by the release job, and both were
  refused by the registry with a bare 403 while the other ten packages published
  from the same job. Nothing in either package changed — this bump exists to give
  the release something to publish, so npm has the versions its consumers expect.

## 0.5.1

### Patch Changes

- 4178e8d: Patch release across all packages.

## 0.5.0

### Minor Changes

- d749ee2: Keep a `$dynamicRef` the dynamic scope has to answer, instead of inlining one
  wrong target

  A `$dynamicRef` binds at _evaluation_ time to the outermost `$dynamicAnchor` of
  its name along the chain of resources actually being applied, so the same keyword
  can resolve to different schemas depending on where evaluation entered from.
  Inlining happens once, which means a resolver that inlines every `$dynamicRef` is
  guessing — and a wrong guess changes what the document accepts, in both
  directions.

  So it no longer guesses. Where the binding is decidable it inlines as before:

  - a **pointer fragment** (`#`, `#/$defs/items`) is a plain `$ref` per the spec —
    there is no anchor to late-bind to;
  - an **anchor name declared at most once** in the document has only one schema the
    dynamic lookup could ever reach.

  Where it is not decidable — an anchor name declared twice or more — the
  `$dynamicRef` stays in the output, along with the scaffolding it needs to resolve
  at validation time: the `$dynamicAnchor`s it may bind to and the `$id`s that
  delimit the resources those anchors live in. Inlining anything whose copy would
  drop a resource out of that chain is held back for the same reason. This is the
  move the resolver already makes for a reference cycle — keep the reference rather
  than collapse it to one wrong answer — now covering both cases under one rule.

  Consumers see no new API and no new errors: a kept reference is not a failure, it
  is a reference the resolver could not answer without changing the document's
  meaning, resolvable against the output exactly as it was against the input.
  `trackOrigins` records nothing for one, because nothing was copied in its place.

  On the `$ref` corpus of the official JSON Schema Test Suite the package is now at
  **170 / 170**.

  Two limits stay, documented in the code: a multi-document `resolveRefsFromFile`
  still inlines (preservation only helps when the scaffolding survives into the
  output, which a single-document resolve guarantees and a flattened multi-document
  one does not), and 2019-09's `$recursiveRef` has the same defect but no corpus to
  move it against.

- 945e8f2: Close the local-file, cache-scoping, and fan-out gaps in the resolver's guards

  This package's selling point is a default-deny SSRF guard. These are the places
  the guard did not reach.

  **Local `$ref`s are now confined to the root document's directory.** `$ref`
  resolution against the filesystem had no containment check and no way to turn it
  off: `{"$ref": "../../../etc/passwd"}` (or an absolute path) read whatever the
  process could read, and any caller supplying the YAML `parse` callback the docs
  recommend got arbitrary text, not just JSON. A local ref must now resolve under
  `dirname(rootLocation)`; both the lexical and the symlink-resolved path have to
  land inside it, so a symlink planted in the tree cannot be used to escape.

  This is a **behavior change**: a legitimate cross-directory ref
  (`../common/schemas.json` — a very normal split-spec layout) now fails until you
  widen it with the new `allowedRoots`, which the refusal message names. The
  default was chosen to match the stance the remote path already took — deny, then
  opt in — since the escaping ref and the traversal attack are the same shape and
  only the caller can tell them apart. The root document you name is exempt; it is
  what you asked for. `localRefs: false` refuses cross-file reads entirely.

  **The session cache no longer leaks documents across credentials.** It was keyed
  by URL alone, so a call carrying one tenant's `Authorization` header handed that
  tenant's private document straight to a later call carrying no credentials at
  all — and in-flight coalescing additionally made the second caller inherit the
  first one's `fetch`, `timeoutMs`, and `maxBytes`. Both keys now include a digest
  of the effective headers plus the `fetch`/`parse` identities and the transfer
  limits. The cache is also bounded now (10-minute TTL, 256 entries, LRU
  eviction) instead of growing for the life of the process, and
  `clearRemoteCache(url)` can drop a single document.

  **A resolve is bounded as a whole.** A root document with 500 `$ref`s to distinct
  URLs drove 501 fetches with nothing but the per-hop timeout bounding it — an
  egress amplifier and a host scanner, from the resolver's network position. New
  `maxDocuments` (500) and `totalTimeoutMs` (60s, applied across the whole resolve
  and not just per hop) cap it.

  **Deeply nested documents no longer throw.** `'{"a":'.repeat(20000)` raised
  `RangeError: Maximum call stack size exceeded` out of the walkers, breaking the
  package's stated contract that errors are collected and never thrown. Every
  recursive walk is depth-capped (`maxDepth`, default 512); past the limit the
  subtree is left unresolved and one `ResolveError` is recorded.

  **The SSRF guard is no longer name-blind.** `metadata.google.internal`,
  `metadata.goog`, `metadata`, `instance-data`, and anything under the reserved
  `.internal` TLD are refused by name — the IP check missed all of them, because
  callers reach the metadata service by name. The new `assertPublicHost` also
  resolves each remote hostname and refuses it when _any_ address it points at is
  non-public, which closes the `127.0.0.1.nip.io` class of bypass; it fails closed,
  and `verifyDns: false` (or an `allowedHosts` entry) opts out where names resolve
  at an egress proxy. DNS rebinding is narrowed, not closed: pinning the connection
  to the verified address is not something Node's `fetch` exposes, and the README
  says so rather than overclaiming.

  **Missing IP ranges added:** `fec0::/10` (deprecated site-local),
  `198.18.0.0/15` (benchmarking), and `192.0.0.0/24` (IETF protocol assignments).

  **`allowedHosts` is no longer a footgun.** Matching was case-sensitive and
  port-exact, so `['example.com']` refused `https://example.com:8443/a.json` and
  `['EXAMPLE.com']` refused everything — failing closed, but pushing users toward
  `allowPrivateHosts`, which is a real hole. Entries now match case-insensitively;
  an entry without a port matches any port, and one with a port must match it
  (a URL that omits the port counts as its protocol default).

### Patch Changes

- 798fd7a: Measure every schema-consuming package against the official JSON Schema Test
  Suite, the way `@amritk/yaml` is measured against the YAML test suite

  The required Draft 2020-12 tests (46 files, 383 groups, 1299 cases) are vendored
  under `fixtures/json-schema-test-suite`, and four packages now run them on every
  build. Each carries an expected-failure list naming every case it does not pass
  and why, and each suite fails when a case moves in **either** direction — a
  regression breaks the build, and so does a case that starts passing while its
  entry stays behind. Nothing is published: the corpus and the harnesses live
  outside every `files` list.

  | package                       | measured on                                      | rate                |
  | ----------------------------- | ------------------------------------------------ | ------------------- |
  | `@amritk/runtime-validators`  | `validate` and `validateGuard` verdicts          | 1250 / 1299 (96.2%) |
  | `@amritk/generate-parsers`    | strict parsers, generated → linked → executed    | 1180 / 1299 (90.8%) |
  | `@amritk/generate-validators` | generated predicate validators, likewise         | 987 / 1299 (76.0%)  |
  | `@amritk/resolve-refs`        | verdict preserved after inlining (`$ref` corpus) | 160 / 170 (94.1%)   |

  The generators are measured through the code they emit, not the source text they
  emit: each suite schema is generated whole, compiled, and linked in memory, so the
  `$ref`'d sibling files and the embedded runtime helpers run too. `resolve-refs`
  has no verdicts of its own, so it is held to semantic preservation — the resolved
  document must accept exactly what the original did, judged by
  `@amritk/runtime-validators` over the cases the interpreter already answers
  correctly, which is the population where a resolution bug is visible and nothing
  else is.

  Those rates are where the packages _end up_. The suites were written first and
  found real defects — a validator that accepted everything for a schema without a
  `type`, `required` satisfied by an inherited `toString`, refs that emitted
  uncompilable output, `$ref`-shaped data inlined as a reference — each fixed in its
  own commit alongside this one. What remains is documented case by case, and each
  package's README carries a "Conformance, measured" section with its number and the
  reasons behind it.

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

- 08b2833: Resolve a `#/pointer` inside an `$id` scope against the resource that declares it

  A fragment-only ref was hard-coded to resolve against the document root, so
  `{ "$id": "…/base.json", "$defs": { "inner": … }, "properties": { "x": { "$ref": "#/$defs/inner" } } }`
  nested inside a larger document reported "Cannot resolve internal `$ref`" — the
  pointer names a definition of the _embedded resource_, not of the root. It now
  looks in the resource named by the base URI in scope first, and falls back to the
  document root only when the pointer matches nothing there. The fallback is what
  keeps bundled documents working: a bundled OpenAPI file points at
  `#/components/schemas/…` from inside an `$id` scope, and when both could match the
  resource wins, which is the order the spec asks for.

  That also settles pointer-form `$dynamicRef`s (`#/$defs/items`) inside an `$id`
  scope: the spec says a `$dynamicRef` whose fragment is a pointer behaves exactly
  like `$ref`, so resolving it against its enclosing resource is right by
  construction.

  On the `$ref` corpus of the official JSON Schema Test Suite the package is at
  **160 / 170**. The corpus grew from 107 with `@amritk/runtime-validators`' `$id`
  work — it is the reference-carrying cases the interpreter answers correctly, which
  is the population where a resolution bug is visible at all. What is left is one
  documented limit: a `$dynamicRef` binds at evaluation time to the outermost
  `$dynamicAnchor` along the _dynamic_ scope, so inlining it statically collapses it
  to a single target and cannot be right in general.

- f9f790a: Stop inlining a `$ref`-shaped object that is data, not a reference

  `{ "$defs": { "a_string": { "type": "string" } }, "enum": [ { "$ref": "#/$defs/a_string" } ] }`
  references nothing. `enum` holds _instances_, and one of them happens to be an
  object with a `$ref` key — but the walk was purely structural, so it inlined that
  object and turned "the enum containing `{"$ref": …}`" into "the enum containing
  `{"type": "string"}`", changing what the document matches in both directions. The
  official suite carries the case under exactly that name: _"naive replacement of
  `$ref` with its destination is not correct"_.

  Every structural walk in the package now carries the **role** of the node it is
  at — a schema, a map of author-chosen names to schemas, instance data, or
  something outside the vocabulary. `enum` / `const` / `default` / `examples` hand
  their subtree back untouched; `properties` / `patternProperties` / `$defs` /
  `definitions` / `dependentSchemas` / `dependencies` suppress keyword reading one
  level down, so a definition legitimately _named_ `enum` is still a definition and
  a property named `$ref` is still a property — the trap in the naive version of
  this fix, which the resource registry had; and an unrecognized keyword yields
  `unknown`, which is absorbing, so OpenAPI's `components`/`paths` and `x-` vendor
  blocks are walked exactly as before.

  Two consequences beyond the inlining itself: the resource registry no longer
  registers an `$id`/`$anchor` that is part of a value or a property name, and
  `resolveRefsFromFile` no longer reads a file or opens a network connection for a
  `$ref` string sitting inside an `enum`.

  This takes the package to **107 / 107** on the `$ref` corpus of the official JSON
  Schema Test Suite, with an empty expected-failure list.

## 0.4.5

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

## 0.4.4

### Patch Changes

- 1901231: Ship AI-agent-facing docs. Each package now includes an `AI.md` in its published
  tarball — a mental model, a minimal runnable example, and the gotchas most
  likely to trip up an LLM — and gains `@example` JSDoc on its primary exports. A
  root `llms.txt` / `llms-full.txt` (generated by `bun run generate-llms`) indexes
  them, and `@amritk/mini` adds a `check:reactivity` guard for the compilerless-JSX
  "called signal" footgun.

## 0.4.3

### Patch Changes

- 6e7c65e: Slim published packages — comments are now stripped from the compiled JS in `dist` (they were duplicating the JSDoc that already ships in the `.d.ts` files, which is what editors read), and `@amritk/lint` now minifies its bundled OpenAPI meta-schema JSON documents. Unpacked size drops ~30% across the board (for example `@amritk/lint` 448 kB → 307 kB, `@amritk/generate-parsers` 293 kB → 191 kB) with no behavior change: declaration files keep their docs, `/* @__PURE__ */` annotations and the CLI shebang survive, and `@amritk/helpers` still ships its TypeScript sources for embedded mode.

## 0.4.2

### Patch Changes

- 4e23c02: Packaging fixes across all published packages: the `types` export condition now precedes runtime conditions (`default`/`import`) so TypeScript resolves the declared `.d.ts` explicitly instead of relying on file adjacency, and published tarballs now include the LICENSE file (copied in during the publish job).

## 0.4.1

### Patch Changes

- 8c69893: Close an SSRF-guard gap for IPv4-in-IPv6 addresses. `isPrivateHost` only decoded the IPv4-**mapped** form (`::ffff:X:Y`), so the WHATWG-URL-normalized hex of an IPv4-**compatible** address slipped through: `http://[::127.0.0.1]/` normalizes to `::7f00:1` and `http://[::169.254.169.254]/` (cloud metadata) to `::a9fe:a9fe`, neither of which the mapped-only check matched — and `denialReason` then allowed the fetch. The guard now fully expands the IPv6 address and rejects every private IPv4 embedding the URL parser can produce (compatible `::X:Y`, mapped `::ffff:X:Y`, translated `::ffff:0:X:Y`, and NAT64 `64:ff9b::/96`), plus the fully-expanded loopback `0:0:0:0:0:0:0:1`. Public embeddings (e.g. `::ffff:1.1.1.1`) remain allowed.

## 0.4.0

### Minor Changes

- 641afa9: Close four resolution gaps:

  - **Cycles keep their recursive branch.** A reference cycle no longer collapses
    to an empty `{}` stub. The cycle point stays a `$ref` that resolves within
    the output document — a cross-file cycle target is hoisted into the root's
    `$defs` — so recursive schemas survive dereferencing intact.
  - **`$id` base-URI scoping.** A ref whose URI (resolved against the enclosing
    base) matches an embedded resource's `$id` now resolves to it without
    fetching, and `$anchor`/`$dynamicAnchor` names bind within the resource that
    declares them before any document-global fallback — so bundled schemas and
    duplicate anchor names resolve correctly. Plain `#/pointer` fragments stay
    document-root-relative, and document retrieval remains location-based; the
    exact subset is documented in the README.
  - **OpenAPI Reference Objects.** A `$ref` whose only siblings are `summary` /
    `description` inlines the target with those annotations overriding, instead
    of an `allOf` wrapper that is invalid in Path Item / Response / Parameter
    positions.
  - **Remote fetch options.** New `ResolveOptions`: `headers` (record or per-URL
    function; never sent across cross-origin redirects), `fetch` (custom
    implementation — the SSRF guard still checks every hop), `timeoutMs`,
    `maxRedirects`, `maxBytes`, and `cache: false` to bypass the session cache
    for one call.

### Patch Changes

- 4715e6f: `resolveRefs` now records an error for each external (non-`#`) `$ref` it
  encounters instead of silently leaving the node unresolved. The in-memory
  resolver can't load other documents, so an external ref (another file or an
  http(s) URL) is kept in place and surfaced on `result.errors` with a message
  pointing callers at `resolveRefsFromFile` — matching how unresolvable internal
  pointers are already reported, so a half-resolved document no longer passes
  without a diagnostic.
- 22c4b8f: Fix two SSRF-guard gaps in remote `$ref` resolution:

  - Trailing-dot hostnames (`localhost.`, `api.localhost.`) — the FQDN-root form
    that resolves to the same address — bypassed the by-name loopback check.
    `isPrivateHost` now strips a trailing dot before matching, so these are
    refused by default like their dotless forms.
  - The process-global remote document cache was consulted before the SSRF/policy
    check, so a URL fetched once under permissive options (`allowPrivateHosts`, a
    broad `allowedHosts`) could be served to a later call whose options
    (`remote: false`, a stricter host set, or the default private-host guard)
    should refuse it. The policy is now re-evaluated on every remote serve,
    including cache hits.

## 0.3.0

### Minor Changes

- 7147396: Resolve `$ref`, `$dynamicRef`/`$dynamicAnchor`, and `$recursiveRef`/`$recursiveAnchor` when linting.

  `@amritk/resolve-refs` now dereferences plain-name anchors (`#node` → `$anchor`/`$dynamicAnchor`) and the dynamic/recursive reference keywords, in both the in-memory and cross-file resolvers. Dynamic/recursive references bind to their document-global anchor (the single-bundle case; nested `$id` base-URI re-scoping is not modelled).

  `mjst lint` now dereferences documents before running rules, so rules with `resolved: true` (the ruleset default) see through references — including cross-file refs, whose findings are attributed to the referenced file's own `line:column`. New flags: `--no-resolve` to disable, and `--resolve-remote` / `--allowed-hosts` / `--allow-private-hosts` to opt into fetching remote (`http(s)`) refs (off by default so a lint run stays offline).

## 0.2.3

### Patch Changes

- c288a90: Security and robustness hardening:

  - **resolve-refs**: the SSRF guard now rejects non-`http(s)` redirect targets, so a
    remote schema can no longer bounce a fetch to `file://`/`data:` and disclose
    local files; remote fetches also gain a timeout and a response-size cap.
  - **generate-parsers / generate-validators / helpers**: schema-controlled strings
    (property names, enum values, patterns, required keys) are now escaped via
    `JSON.stringify` before being emitted into generated TypeScript. Previously a
    crafted enum value or property name could break out of — or inject code into —
    the generated output.
  - **runtime-validators**: recursive `$ref` schemas (e.g. `{ $ref: '#' }`) no longer
    overflow the stack; property presence is checked with `Object.hasOwn`, fixing a
    false-accept of an inherited `constructor` and a false-reject of a real
    `__proto__` property.
  - **yaml**: alias expansion is bounded (billion-laughs protection) and parser
    nesting is depth-limited, so a tiny adversarial document can no longer hang the
    process or overflow the stack.
  - **helpers / yaml / resolve-refs**: `__proto__` keys in untrusted input are stored
    as own data instead of mutating an object's prototype.

## 0.2.2

### Patch Changes

- 1e2b4f5: Preserve keywords sibling to a `$ref` when inlining. Per JSON Schema 2020-12 a
  `$ref` does not suppress its sibling keywords — they apply alongside the
  referenced schema — but the resolver replaced the whole node with the resolved
  target, silently dropping constraints like `maxLength`, `minimum`, `enum`, or an
  extra `required`. Siblings are now combined with the target in an `allOf` (so a
  constraint present on both sides is never lost), while a `$ref` with no siblings
  still inlines directly as before. The sibling-free target is what gets cached, so
  each occurrence keeps its own siblings.

  The same fix applies to the cross-file/remote resolver (`resolveRefsFromFile`),
  which additionally now recurses into a `$ref` node's siblings during prefetch, so
  a cross-file `$ref` that appears beside another `$ref` is loaded and inlined
  instead of being missed.

## 0.2.1

### Patch Changes

- b0c83e7: Fix several correctness issues surfaced by a code review:

  - **yaml**: negative hexadecimal and octal scalars (`-0x10`, `-0o10`) no longer
    have their sign double-applied and flipped positive; out-of-range or malformed
    `\x`/`\u`/`\U` escapes in double-quoted scalars are now treated as literal text
    instead of throwing a `RangeError` (via `String.fromCodePoint`) or silently
    dropping the following characters.
  - **resolve-refs**: `pointerToPath` only coerces canonical RFC 6901 array-index
    tokens to numbers, so a numeric object key with a leading zero such as `"01"`
    is kept as a string rather than aliased to a different key. The shared
    JSON Pointer segment decode is now factored into one helper.
  - **generate-validators**: object/array `const` checks compare with a new
    order-independent `valuesEqual` runtime helper instead of `JSON.stringify`, so
    a reordered-but-equal value matches (in step with the interpreter);
    `propertyNames` now validates every key against the full subschema (length,
    enum, const, `$ref`), not just the `pattern` form; and the draft-04 boolean
    `exclusiveMinimum`/`exclusiveMaximum` form is honored.
  - **helpers**: add `hasStrictExclusiveMinimum` / `hasStrictExclusiveMaximum`
    guards for the draft-04 boolean exclusive-bound form.

## 0.2.0

### Minor Changes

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

- 4f03a79: Add an opt-in `trackOrigins` option to `resolveRefs` and `resolveRefsFromFile`.

  When set, the result carries an `origins` map: for every object/array inlined in
  place of a `$ref`, it records the document (`location`) and in-file path
  (`pointer`) it was defined at. Because the resolver shares one object per repeated
  `$ref` target, a consumer can map any node in the resolved tree back to its source
  with a single identity lookup — no need to re-walk the `$ref` chain across the
  unresolved documents. First-write-wins, so a node reached through a chained ref
  keeps its definition origin rather than an intermediate pointer. Also exports the
  `pointerToPath` helper and the `Origin` / `OriginMap` / `ResolveRefsOptions` types.
  The option defaults to `false`, so existing callers are unaffected.

## 0.1.2

### Patch Changes

- abab839: Percent-decode URI-encoded segments in `getByPointer` before applying `~1`/`~0` unescaping, so keys like `{volume_id}` encoded as `%7Bvolume_id%7D` resolve correctly and `%2F` within a segment is never treated as a path separator.

## 0.1.1

### Patch Changes

- 6218978: chore: version bumps

## 0.1.0

### Minor Changes

- 6fdb8bf: Add `@amritk/resolve-refs`: resolve and inline JSON Schema / OpenAPI `$ref`s —
  internal pointers, cross-file refs, and remote (http/https) documents — into a
  single dereferenced document. One-pass with per-session caching of fetched
  remote documents, cycle-safe, and guarded by a default-deny SSRF check
  (loopback / private / link-local / cloud-metadata hosts are refused unless
  explicitly allow-listed).
