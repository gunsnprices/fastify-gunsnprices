// Type check of the typings: compiled with tsc --noEmit (npm run test:types).
import Fastify, { FastifyInstance } from 'fastify'
import fastifyGunsnprices, { FastifyGunsnpricesOptions, GunsnpricesApi, Caliber, ProductInfo } from '../..'
import { fastifyGunsnprices as named } from '../..'
import required = require('../..')

const app: FastifyInstance = Fastify()

app.register(fastifyGunsnprices)
app.register(fastifyGunsnprices, { routes: true })
app.register(fastifyGunsnprices, { routes: true, prefix: '/api/guns' })
app.register(named, {})
app.register(required, { routes: false })
app.register(required.default)
app.register(required.fastifyGunsnprices)

const options: FastifyGunsnpricesOptions = { routes: true, prefix: '' }
app.register(fastifyGunsnprices, options)

// @ts-expect-error unknown option
app.register(fastifyGunsnprices, { route: true })

// @ts-expect-error wrong type
app.register(fastifyGunsnprices, { prefix: 1 })

const api: GunsnpricesApi = app.gunsnprices
const info: ProductInfo = api.parseTitle('Glock 19 Gen 5 9mm', { price: 500 })
const caliber: Caliber | null = api.normalizeCaliber('9mm Luger')
const cost: number | null = api.costPerRound(18.99, api.roundsPerBox('50 rounds'))
const calibers: Caliber[] = api.listCalibers()
const version: string = api.VERSION

app.get('/x', async () => ({ info, caliber, cost, calibers: calibers.length, version, kind: info.kind }))

// @ts-expect-error frozen API
app.gunsnprices.parseTitle = () => info

// @ts-expect-error no such function
app.gunsnprices.somethingElse()
