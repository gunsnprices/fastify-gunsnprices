'use strict'

const { test, describe, before, after } = require('node:test')
const assert = require('node:assert/strict')
const Fastify = require('fastify')

const plugin = require('..')

describe('routes with the default prefix', () => {
  let app
  before(async () => {
    app = Fastify()
    await app.register(plugin, { routes: true })
  })
  after(() => app.close())

  test('GET /gunsnprices/parse parses a title', async () => {
    const res = await app.inject({ url: '/gunsnprices/parse', query: { title: 'Glock 19 Gen 5 9mm 4.02in 15rd' } })
    assert.equal(res.statusCode, 200)
    assert.equal(res.headers['content-type'], 'application/json; charset=utf-8')
    const body = res.json()
    assert.equal(body.kind, 'firearm')
    assert.equal(body.brand, 'Glock')
    assert.deepEqual(body.model, {
      brand: 'Glock', family: 'Glock 19', model: 'Glock 19 Gen 5', generation: '5', configs: [], features: [], source: 'title'
    })
    assert.deepEqual(body.caliber, {
      id: '9x19mmparabellum',
      name: '9×19mm Parabellum',
      type: 'handgun',
      url: 'https://gunsnprices.com/ammo/handgun-ammo/9-19mm-parabellum'
    })
    assert.equal(body.calibers.length, 1)
    assert.equal(body.capacity, 15)
    assert.equal(body.barrelLength, 4.02)
    assert.equal(body.rounds, null)
    assert.equal(body.costPerRound, null)
  })

  test('GET /gunsnprices/parse with a price gives costPerRound for ammo', async () => {
    const res = await app.inject({
      url: '/gunsnprices/parse',
      query: { title: 'Federal American Eagle 9mm Luger 115gr FMJ 50 Rounds', price: '18.99' }
    })
    assert.equal(res.statusCode, 200)
    const body = res.json()
    assert.equal(body.kind, 'ammo')
    assert.equal(body.model, null)
    assert.equal(body.rounds, 50)
    assert.equal(body.costPerRound, 0.3798)
  })

  test('GET /gunsnprices/parse passes brand, mpn and kind through', async () => {
    const res = await app.inject({
      url: '/gunsnprices/parse',
      query: { title: 'Some 9mm thing', brand: 'Acme', kind: 'ammo' }
    })
    assert.equal(res.statusCode, 200)
    assert.equal(res.json().brand, 'Acme')
    assert.equal(res.json().kind, 'ammo')

    const mpn = await app.inject({ url: '/gunsnprices/parse', query: { title: 'Pistol', brand: 'Glock', mpn: 'PA195S203' } })
    assert.equal(mpn.statusCode, 200)
    assert.equal(mpn.json().model && mpn.json().model.source, 'mpn')
  })

  test('GET /gunsnprices/parse validates the query', async () => {
    let res = await app.inject({ url: '/gunsnprices/parse' })
    assert.equal(res.statusCode, 400)
    assert.match(res.json().message, /title/)

    res = await app.inject({ url: '/gunsnprices/parse', query: { title: '' } })
    assert.equal(res.statusCode, 400)

    res = await app.inject({ url: '/gunsnprices/parse', query: { title: 'Glock 19', kind: 'knife' } })
    assert.equal(res.statusCode, 400)

    res = await app.inject({ url: '/gunsnprices/parse', query: { title: 'Glock 19', price: 'free' } })
    assert.equal(res.statusCode, 400)
  })

  test('GET /gunsnprices/caliber normalizes a caliber or finds one in a text', async () => {
    let res = await app.inject({ url: '/gunsnprices/caliber', query: { q: '9MM LUGER' } })
    assert.equal(res.statusCode, 200)
    assert.deepEqual(res.json(), {
      id: '9x19mmparabellum',
      name: '9×19mm Parabellum',
      type: 'handgun',
      url: 'https://gunsnprices.com/ammo/handgun-ammo/9-19mm-parabellum'
    })

    res = await app.inject({ url: '/gunsnprices/caliber', query: { q: 'PMC Bronze 5.56 NATO 55gr FMJ 20 Rounds' } })
    assert.equal(res.statusCode, 200)
    assert.equal(res.json().name, '5.56×45mm NATO')
  })

  test('GET /gunsnprices/caliber is 404 for an unknown caliber and 400 without q', async () => {
    let res = await app.inject({ url: '/gunsnprices/caliber', query: { q: 'cleaning kit' } })
    assert.equal(res.statusCode, 404)
    assert.deepEqual(res.json(), { statusCode: 404, error: 'Not Found', message: 'No caliber found in "cleaning kit"' })

    res = await app.inject({ url: '/gunsnprices/caliber' })
    assert.equal(res.statusCode, 400)
  })

  test('GET /gunsnprices/calibers lists calibers, optionally by type', async () => {
    let res = await app.inject({ url: '/gunsnprices/calibers' })
    assert.equal(res.statusCode, 200)
    const all = res.json()
    assert.ok(all.length > 250)
    assert.deepEqual(Object.keys(all[0]), ['id', 'name', 'type', 'url'])
    const names = all.map((c) => c.name)
    assert.deepEqual(names, [...names].sort())

    res = await app.inject({ url: '/gunsnprices/calibers', query: { type: 'shotgun' } })
    const shotgun = res.json()
    assert.ok(shotgun.length > 3 && shotgun.length < all.length)
    assert.ok(shotgun.every((c) => c.type === 'shotgun'))
    assert.ok(shotgun.some((c) => c.name === '12 Gauge'))

    res = await app.inject({ url: '/gunsnprices/calibers', query: { type: 'laser' } })
    assert.equal(res.statusCode, 400)
  })

  test('GET /gunsnprices/cost-per-round from price and rounds', async () => {
    const res = await app.inject({ url: '/gunsnprices/cost-per-round', query: { price: '18.99', rounds: '50' } })
    assert.equal(res.statusCode, 200)
    assert.deepEqual(res.json(), { price: 18.99, rounds: 50, costPerRound: 0.3798 })
  })

  test('GET /gunsnprices/cost-per-round reads the round count from a title', async () => {
    let res = await app.inject({
      url: '/gunsnprices/cost-per-round',
      query: { price: '289.99', title: 'Winchester 9mm 1000 Round Case' }
    })
    assert.equal(res.statusCode, 200)
    assert.deepEqual(res.json(), { price: 289.99, rounds: 1000, costPerRound: 0.29 })

    res = await app.inject({ url: '/gunsnprices/cost-per-round', query: { price: '289.99', title: 'Winchester 9mm' } })
    assert.equal(res.statusCode, 400)
    assert.equal(res.json().message, 'No round count found in "Winchester 9mm"')
  })

  test('GET /gunsnprices/cost-per-round validates the query', async () => {
    let res = await app.inject({ url: '/gunsnprices/cost-per-round', query: { price: '18.99' } })
    assert.equal(res.statusCode, 400)

    res = await app.inject({ url: '/gunsnprices/cost-per-round', query: { rounds: '50' } })
    assert.equal(res.statusCode, 400)

    res = await app.inject({ url: '/gunsnprices/cost-per-round', query: { price: '0', rounds: '50' } })
    assert.equal(res.statusCode, 400)

    res = await app.inject({ url: '/gunsnprices/cost-per-round', query: { price: '18.99', rounds: '2.5' } })
    assert.equal(res.statusCode, 400)

    res = await app.inject({ url: '/gunsnprices/cost-per-round', query: { price: '18.99', rounds: '0' } })
    assert.equal(res.statusCode, 400)
  })
})

describe('routes with a custom prefix', () => {
  test('prefix option', async (t) => {
    const app = Fastify()
    t.after(() => app.close())
    await app.register(plugin, { routes: true, prefix: '/api/guns' })

    let res = await app.inject({ url: '/api/guns/caliber', query: { q: '.45 AUTO' } })
    assert.equal(res.statusCode, 200)
    assert.equal(res.json().name, '.45 ACP')

    res = await app.inject({ url: '/gunsnprices/caliber', query: { q: '.45 AUTO' } })
    assert.equal(res.statusCode, 404)
  })

  test('empty prefix mounts the routes at the root', async (t) => {
    const app = Fastify()
    t.after(() => app.close())
    await app.register(plugin, { routes: true, prefix: '' })

    const res = await app.inject({ url: '/parse', query: { title: 'Ruger 10/22 Carbine 22LR 18.5in 10rd' } })
    assert.equal(res.statusCode, 200)
    assert.equal(res.json().caliber.name, '.22 LR')
  })

  test('registered in a scope, the decorator stays in that scope (fastify-plugin)', async (t) => {
    const app = Fastify()
    t.after(() => app.close())
    app.register(async (scope) => {
      await scope.register(plugin, { routes: true, prefix: '/inner' })
      scope.get('/inner/check', async () => ({ ok: typeof scope.gunsnprices.parseTitle }))
    })
    await app.ready()

    assert.equal((await app.inject({ url: '/inner/check' })).json().ok, 'function')
    assert.equal((await app.inject({ url: '/inner/calibers' })).statusCode, 200)
    assert.equal(app.hasDecorator('gunsnprices'), false)
  })
})
