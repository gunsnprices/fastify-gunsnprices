import { FastifyPluginAsync } from 'fastify'
import type * as gunsnprices from 'gunsnprices'

declare module 'fastify' {
  interface FastifyInstance {
    /** The gunsnprices parser API: parseTitle, normalizeCaliber, findCalibers, listCalibers, costPerRound and the rest. */
    gunsnprices: fastifyGunsnprices.GunsnpricesApi
  }
}

type FastifyGunsnprices = FastifyPluginAsync<fastifyGunsnprices.FastifyGunsnpricesOptions>

declare namespace fastifyGunsnprices {
  /** Everything the gunsnprices package exports, frozen. */
  export type GunsnpricesApi = Readonly<typeof gunsnprices>

  export interface FastifyGunsnpricesOptions {
    /** Serve the parser as JSON routes (GET /parse, /caliber, /calibers, /cost-per-round). Default false. */
    routes?: boolean
    /** URL prefix of the routes. Default "/gunsnprices"; "" mounts them at the root. */
    prefix?: string
  }

  export type { Caliber, ModelMatch, ParseOptions, ProductInfo } from 'gunsnprices'

  export const fastifyGunsnprices: FastifyGunsnprices
  export { fastifyGunsnprices as default }
}

declare function fastifyGunsnprices (
  ...params: Parameters<FastifyGunsnprices>
): ReturnType<FastifyGunsnprices>

export = fastifyGunsnprices
