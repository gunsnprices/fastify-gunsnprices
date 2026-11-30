'use strict'

// JSON schemas of the optional routes: validation of the query string and fast serialization of the responses.

const CALIBER_TYPES = ['handgun', 'rifle', 'rimfire', 'shotgun', 'airgun', 'muzzleloader']

const caliber = {
  $id: 'fastify-gunsnprices/caliber',
  type: 'object',
  properties: {
    id: { type: 'string', description: 'stable id, for example 9x19mmparabellum' },
    name: { type: 'string', description: 'display name, for example 9×19mm Parabellum' },
    type: { type: 'string', enum: CALIBER_TYPES },
    url: { type: 'string', description: 'price comparison page on GunsNPrices, or an empty string' }
  },
  required: ['id', 'name', 'type', 'url']
}

const model = {
  type: 'object',
  nullable: true,
  properties: {
    brand: { type: 'string' },
    family: { type: 'string' },
    model: { type: 'string' },
    generation: { type: 'string' },
    configs: { type: 'array', items: { type: 'string' } },
    features: { type: 'array', items: { type: 'string' } },
    source: { type: 'string', enum: ['title', 'mpn'] }
  },
  required: ['brand', 'family', 'model', 'generation', 'configs', 'features', 'source']
}

const product = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    kind: { type: 'string', enum: ['firearm', 'ammo'] },
    brand: { type: 'string' },
    model,
    caliber: { ...caliber, $id: undefined, nullable: true },
    calibers: { type: 'array', items: caliber },
    capacity: { type: 'integer', nullable: true },
    barrelLength: { type: 'number', nullable: true },
    rounds: { type: 'integer', nullable: true },
    costPerRound: { type: 'number', nullable: true }
  },
  required: ['title', 'kind', 'brand', 'model', 'caliber', 'calibers', 'capacity', 'barrelLength', 'rounds', 'costPerRound']
}

const error = {
  type: 'object',
  properties: {
    statusCode: { type: 'integer' },
    error: { type: 'string' },
    message: { type: 'string' }
  }
}

const parse = {
  description: 'Parse a firearm or ammunition product title.',
  querystring: {
    type: 'object',
    properties: {
      title: { type: 'string', minLength: 1, maxLength: 500, description: 'the product listing title' },
      price: { type: 'number', minimum: 0, description: 'listing price; with ammo it gives costPerRound' },
      brand: { type: 'string', maxLength: 100, description: 'manufacturer, if known' },
      mpn: { type: 'string', maxLength: 100, description: 'manufacturer part number, if known' },
      sku: { type: 'string', maxLength: 100, description: 'store SKU, if known' },
      kind: { type: 'string', enum: ['firearm', 'ammo'], description: 'skip the firearm/ammo guess' }
    },
    required: ['title']
  },
  response: { 200: product }
}

const caliberRoute = {
  description: 'Normalize a caliber name, or find the first caliber in a text.',
  querystring: {
    type: 'object',
    properties: {
      q: { type: 'string', minLength: 1, maxLength: 500, description: 'a caliber written any way, or a whole title' }
    },
    required: ['q']
  },
  response: { 200: caliber, 404: error }
}

const calibers = {
  description: 'The full caliber list, sorted by name.',
  querystring: {
    type: 'object',
    properties: {
      type: { type: 'string', enum: CALIBER_TYPES, description: 'only calibers of this type' }
    }
  },
  response: { 200: { type: 'array', items: caliber } }
}

const costPerRound = {
  description: 'Price of one round from a price and a round count (or a title that states the round count).',
  querystring: {
    type: 'object',
    properties: {
      price: { type: 'number', exclusiveMinimum: 0, description: 'price of the box or case' },
      rounds: { type: 'integer', minimum: 1, description: 'rounds in the box or case' },
      title: { type: 'string', minLength: 1, maxLength: 500, description: 'title to read the round count from, when rounds is not given' }
    },
    required: ['price'],
    anyOf: [{ required: ['rounds'] }, { required: ['title'] }]
  },
  response: {
    200: {
      type: 'object',
      properties: {
        price: { type: 'number' },
        rounds: { type: 'integer' },
        costPerRound: { type: 'number', description: 'rounded to 4 decimals' }
      },
      required: ['price', 'rounds', 'costPerRound']
    },
    400: error
  }
}

module.exports = { parse, caliber: caliberRoute, calibers, costPerRound, CALIBER_TYPES }
