# Changelog

## 0.1.0 (2026-11-30)

First release, for Fastify 4 and 5.

- `fastify.gunsnprices`: the `gunsnprices` parser API (`parseTitle`, `normalizeCaliber`, `findCalibers`, `listCalibers`, `costPerRound` and the rest) as a decorator.
- Optional JSON routes with `routes: true`: `GET /parse`, `GET /caliber`, `GET /calibers`, `GET /cost-per-round` under a `prefix` (default `/gunsnprices`), with query validation and response schemas.
- TypeScript typings, including the `FastifyInstance` augmentation.
- Built on the `gunsnprices` parser 0.1.2.
