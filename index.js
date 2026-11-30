'use strict'

const fp = require('fastify-plugin')
const schemas = require('./lib/schemas')

const DEFAULT_PREFIX = '/gunsnprices'

let library

// The gunsnprices package is an ES module. Load it once and share it between registrations.
function loadLibrary () {
  if (!library) library = import('gunsnprices')
  return library
}

/**
 * Decorates the instance with `fastify.gunsnprices` (the gunsnprices parser API) and,
 * with `routes: true`, serves the parser as JSON routes under `prefix` (default /gunsnprices).
 */
async function fastifyGunsnprices (fastify, opts) {
  const gnp = await loadLibrary()
  const api = Object.freeze({ ...gnp })

  // Registering the plugin twice (for example routes under two prefixes) keeps the first decorator.
  if (!fastify.hasDecorator('gunsnprices')) {
    fastify.decorate('gunsnprices', api)
  }

  if (opts.routes) {
    const prefix = opts.prefix === undefined ? DEFAULT_PREFIX : opts.prefix
    await fastify.register(routes, { prefix, gnp: api })
  }
}

// Plain (encapsulated) plugin, so that the prefix applies to the routes only.
async function routes (fastify, { gnp }) {
  fastify.get('/parse', { schema: schemas.parse }, async (request) => {
    const { title, ...rest } = request.query
    const options = {}
    for (const key of ['price', 'brand', 'mpn', 'sku', 'kind']) {
      if (rest[key] !== undefined) options[key] = rest[key]
    }
    return gnp.parseTitle(title, options)
  })

  fastify.get('/caliber', { schema: schemas.caliber }, async (request, reply) => {
    const caliber = gnp.normalizeCaliber(request.query.q)
    if (!caliber) {
      reply.code(404)
      return { statusCode: 404, error: 'Not Found', message: `No caliber found in "${request.query.q}"` }
    }
    return caliber
  })

  fastify.get('/calibers', { schema: schemas.calibers }, async (request) => {
    const list = gnp.listCalibers()
    const { type } = request.query
    return type ? list.filter((c) => c.type === type) : list
  })

  fastify.get('/cost-per-round', { schema: schemas.costPerRound }, async (request, reply) => {
    const { price, title } = request.query
    let { rounds } = request.query
    if (rounds === undefined) rounds = gnp.roundsPerBox(title)
    if (!rounds) {
      reply.code(400)
      return { statusCode: 400, error: 'Bad Request', message: `No round count found in "${title}"` }
    }
    return { price, rounds, costPerRound: gnp.costPerRound(price, rounds) }
  })
}

module.exports = fp(fastifyGunsnprices, {
  fastify: '4.x || 5.x',
  name: 'fastify-gunsnprices'
})
module.exports.default = module.exports
module.exports.fastifyGunsnprices = module.exports
