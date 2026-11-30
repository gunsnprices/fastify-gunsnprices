'use strict'

// node examples/server.js
// then: curl 'http://127.0.0.1:3000/gunsnprices/parse?title=Glock+19+Gen+5+9mm+4.02in+15rd'
//       curl 'http://127.0.0.1:3000/gunsnprices/caliber?q=9MM+LUGER'
//       curl 'http://127.0.0.1:3000/gunsnprices/cost-per-round?price=18.99&rounds=50'
//       curl 'http://127.0.0.1:3000/products'

const Fastify = require('fastify')
const fastifyGunsnprices = require('..')

const app = Fastify({ logger: true })

app.register(fastifyGunsnprices, { routes: true })

// Your own routes use the decorator.
app.get('/products', async () => {
  const listings = [
    { title: 'Federal American Eagle 9mm Luger 115gr FMJ 50 Rounds', price: 18.99 },
    { title: 'Glock 19 Gen 5 9mm 4.02in 15rd', price: 539 }
  ]
  return listings.map((item) => ({ ...item, specs: app.gunsnprices.parseTitle(item.title, { price: item.price }) }))
})

app.listen({ port: 3000 }).catch((err) => {
  app.log.error(err)
  process.exit(1)
})
