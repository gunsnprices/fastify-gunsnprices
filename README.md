# fastify-gunsnprices

[![npm](https://img.shields.io/npm/v/fastify-gunsnprices)](https://www.npmjs.com/package/fastify-gunsnprices)
[![CI](https://github.com/gunsnprices/fastify-gunsnprices/actions/workflows/ci.yml/badge.svg)](https://github.com/gunsnprices/fastify-gunsnprices/actions/workflows/ci.yml)

Fastify plugin for gun, ammo and shooting-sports services: reads brand, model, caliber, magazine capacity, barrel
length, rounds per box and cost per round out of a product listing title, and turns any spelling of a caliber
(`9MM LUGER`, `5.56 NATO`, `12GA`, `300 BLK`) into one standard name.

```js
await fastify.register(require('fastify-gunsnprices'))

fastify.gunsnprices.parseTitle('Glock 19 Gen 5 9mm 4.02in 15rd')
// { kind: 'firearm', brand: 'Glock', model: { model: 'Glock 19 Gen 5', family: 'Glock 19', ... },
//   caliber: { id: '9x19mmparabellum', name: '9×19mm Parabellum', type: 'handgun', url: '...' },
//   capacity: 15, barrelLength: 4.02, rounds: null, costPerRound: null, ... }

fastify.gunsnprices.normalizeCaliber('9MM LUGER').name   // '9×19mm Parabellum'
fastify.gunsnprices.costPerRound(18.99, 50)              // 0.3798
```

The parser is the [`gunsnprices`](https://www.npmjs.com/package/gunsnprices) package, the one the price comparison
site [GunsNPrices](https://gunsnprices.com) uses to match the same product across 40+ US gun and ammo stores. It knows
293 calibers and the models of 50 brands. Everything runs in process: no network calls, no API key.

## Install

```bash
npm install fastify-gunsnprices
```

Fastify 4 or 5, Node.js 20 or newer.

## Usage

### The decorator

The plugin adds `fastify.gunsnprices`, the whole parser API, to the instance it is registered on (and, through
[fastify-plugin](https://github.com/fastify/fastify-plugin), to every child context).

```js
const fastify = require('fastify')()

fastify.register(require('fastify-gunsnprices'))

fastify.get('/products', async () => {
  const listings = await loadListings()
  return listings.map((item) => ({
    ...item,
    specs: fastify.gunsnprices.parseTitle(item.title, { price: item.price })
  }))
})

fastify.listen({ port: 3000 })
```

```js
// ESM
import fastifyGunsnprices from 'fastify-gunsnprices'
await fastify.register(fastifyGunsnprices)
```

| Function | Returns |
|---|---|
| `parseTitle(title, { price, brand, mpn, sku, kind })` | `kind`, `brand`, `model`, `caliber`, `calibers`, `capacity`, `barrelLength`, `rounds`, `costPerRound` |
| `normalizeCaliber(value)` | the caliber for a caliber field written any way, or the first caliber found in the text; `null` if none |
| `findCaliber(text)`, `findCalibers(text)` | the first caliber / every caliber in a text |
| `listCalibers()` | all 293 calibers: `{ id, name, type, url }`, sorted by name |
| `identifyModel(title, { brand, mpn })`, `listBrands()` | the firearm model (`Glock 19 Gen 5 MOS`) / the 50 known brands |
| `magazineCapacity(title)`, `barrelLength(title)`, `roundsPerBox(title)` | numbers read from a title, or `null` |
| `costPerRound(price, rounds)` | price per round, rounded to 4 decimals, or `null` |
| `looksLikeAmmo(title)`, `VERSION` | |

The fields and options are described in the [`gunsnprices` README](https://github.com/gunsnprices/gunsnprices-js#readme).

### The routes

With `routes: true` the plugin also serves the parser as JSON, under `/gunsnprices` by default:

```js
fastify.register(require('fastify-gunsnprices'), { routes: true, prefix: '/api/guns' })
```

| Route | Query | Response |
|---|---|---|
| `GET /parse` | `title` (required), `price`, `brand`, `mpn`, `sku`, `kind` (`firearm` or `ammo`) | the `parseTitle` result |
| `GET /caliber` | `q` (required): a caliber written any way, or a whole title | `{ id, name, type, url }`; `404` when no caliber is found |
| `GET /calibers` | `type` (optional): `handgun`, `rifle`, `rimfire`, `shotgun`, `airgun` or `muzzleloader` | the caliber list |
| `GET /cost-per-round` | `price` (required) and `rounds`, or `title` to read the round count from | `{ price, rounds, costPerRound }`; `400` when the title has no round count |

```
GET /gunsnprices/parse?title=Federal+American+Eagle+9mm+Luger+115gr+FMJ+50+Rounds&price=18.99

{ "title": "Federal American Eagle 9mm Luger 115gr FMJ 50 Rounds", "kind": "ammo", "brand": "", "model": null,
  "caliber": { "id": "9x19mmparabellum", "name": "9×19mm Parabellum", "type": "handgun",
               "url": "https://gunsnprices.com/ammo/handgun-ammo/9-19mm-parabellum" },
  "calibers": [ ... ], "capacity": null, "barrelLength": null, "rounds": 50, "costPerRound": 0.3798 }
```

```
GET /gunsnprices/caliber?q=12ga
{ "id": "12gauge", "name": "12 Gauge", "type": "shotgun", "url": "https://gunsnprices.com/ammo/shotgun-ammo/12-gauge" }

GET /gunsnprices/cost-per-round?price=289.99&title=PMC+Bronze+9mm+Luger+115gr+FMJ+1000+Round+Case
{ "price": 289.99, "rounds": 1000, "costPerRound": 0.29 }
```

Every route has a query-string schema (so a missing `title`, a non-numeric `price` or an unknown `type` is a `400`
with Fastify's usual error body) and a response schema, so the JSON is serialized by fast-json-stringify. The
schemas carry descriptions, so they show up in `@fastify/swagger`.

The routes are registered in their own encapsulated context: your hooks and decorators from the parent apply to
them, nothing of theirs leaks out.

## Options

| Option | Default | |
|---|---|---|
| `routes` | `false` | Register the four routes |
| `prefix` | `"/gunsnprices"` | URL prefix of the routes; `""` mounts them at the root |

Registering the plugin a second time (for routes under two prefixes) keeps the first decorator.

## TypeScript

Typings are included. `fastify.gunsnprices` is typed as the `gunsnprices` module, and the parser's types are
re-exported:

```ts
import Fastify from 'fastify'
import fastifyGunsnprices, { ProductInfo, Caliber } from 'fastify-gunsnprices'

const app = Fastify()
await app.register(fastifyGunsnprices, { routes: true })

const info: ProductInfo = app.gunsnprices.parseTitle('Glock 19 Gen 5 9mm')
const caliber: Caliber | null = app.gunsnprices.normalizeCaliber('9mm Luger')
```

## Example

[`examples/server.js`](examples/server.js) starts a server with the routes and a `/products` route that uses the
decorator: `npm run example`, then `curl 'http://127.0.0.1:3000/gunsnprices/caliber?q=9MM+LUGER'`.

## Tests

`npm test` runs the route and decorator tests with `node:test` and `fastify.inject`, then type-checks the typings with
`tsc`. CI runs them on Node 20, 22 and 24 against Fastify 4 and 5.

## Accuracy

Measured on 63,757 listings from 40+ US stores (October 2026): the parser finds the caliber in 91% of ammo titles and
is right in 94.9% of those; for firearms 81% and 97.8%. Many stores leave the caliber or the round count out of the
title, and then the field is `null`. Details:
[gunsnprices-js](https://github.com/gunsnprices/gunsnprices-js#accuracy).

## More

- The parser: [gunsnprices-js](https://github.com/gunsnprices/gunsnprices-js), also for
  [Python](https://pypi.org/project/gunsnprices/).
- The same features for other platforms (Eleventy, Gatsby, Node-RED, WordPress and more):
  [gunsnprices.com/developers](https://gunsnprices.com/developers).
- Questions and corrections: [open an issue](https://github.com/gunsnprices/fastify-gunsnprices/issues) or write to
  app@gunsnprices.com.

## License

MIT for the code. The caliber list and model dictionaries inside the `gunsnprices` parser are © GunsNPrices under
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) (see [LICENSE-DATA](LICENSE-DATA)).
