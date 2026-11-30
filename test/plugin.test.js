'use strict'

const { test } = require('node:test')
const assert = require('node:assert/strict')
const Fastify = require('fastify')

const plugin = require('..')

test('exports: default and named export are the plugin', () => {
  assert.equal(typeof plugin, 'function')
  assert.equal(plugin.default, plugin)
  assert.equal(plugin.fastifyGunsnprices, plugin)
})

test('decorates the instance with the parser API', async (t) => {
  const app = Fastify()
  t.after(() => app.close())
  await app.register(plugin)

  const gnp = app.gunsnprices
  for (const name of [
    'parseTitle', 'identifyModel', 'listBrands', 'findCalibers', 'findCaliber', 'normalizeCaliber',
    'listCalibers', 'magazineCapacity', 'barrelLength', 'roundsPerBox', 'costPerRound', 'looksLikeAmmo'
  ]) {
    assert.equal(typeof gnp[name], 'function', name)
  }
  assert.match(gnp.VERSION, /^\d+\.\d+\.\d+/)
  assert.ok(Object.isFrozen(gnp))

  const ammo = gnp.parseTitle('Federal American Eagle 9mm Luger 115gr FMJ 50 Rounds', { price: 18.99 })
  assert.equal(ammo.kind, 'ammo')
  assert.equal(ammo.caliber.name, '9×19mm Parabellum')
  assert.equal(ammo.rounds, 50)
  assert.equal(ammo.costPerRound, 0.3798)

  const gun = gnp.parseTitle('Glock 19 Gen 5 9mm 4.02in 15rd')
  assert.equal(gun.kind, 'firearm')
  assert.equal(gun.model.model, 'Glock 19 Gen 5')
  assert.equal(gun.capacity, 15)
  assert.equal(gun.barrelLength, 4.02)

  assert.equal(gnp.normalizeCaliber('9MM LUGER').id, '9x19mmparabellum')
  assert.equal(gnp.normalizeCaliber('not a caliber'), null)
  assert.equal(gnp.costPerRound(18.99, 50), 0.3798)
  assert.ok(gnp.listCalibers().length > 250)
  assert.ok(gnp.listBrands().includes('Glock'))
})

test('the decorator is visible in encapsulated contexts', async (t) => {
  const app = Fastify()
  t.after(() => app.close())
  await app.register(plugin)
  app.register(async (child) => {
    child.get('/caliber-of', async (request) => child.gunsnprices.findCaliber(request.query.title))
  })

  const res = await app.inject({ url: '/caliber-of', query: { title: 'PMC Bronze 5.56 NATO 55gr FMJ' } })
  assert.equal(res.statusCode, 200)
  assert.equal(res.json().name, '5.56×45mm NATO')
})

test('no routes unless asked for', async (t) => {
  const app = Fastify()
  t.after(() => app.close())
  await app.register(plugin)

  const res = await app.inject({ url: '/gunsnprices/parse', query: { title: 'Glock 19' } })
  assert.equal(res.statusCode, 404)
})

test('can be registered twice (routes under two prefixes)', async (t) => {
  const app = Fastify()
  t.after(() => app.close())
  await app.register(plugin, { routes: true, prefix: '/v1' })
  await app.register(plugin, { routes: true, prefix: '/v2' })

  for (const prefix of ['/v1', '/v2']) {
    const res = await app.inject({ url: `${prefix}/caliber`, query: { q: '12ga' } })
    assert.equal(res.statusCode, 200, prefix)
    assert.equal(res.json().name, '12 Gauge')
  }
  assert.equal(typeof app.gunsnprices.parseTitle, 'function')
})
