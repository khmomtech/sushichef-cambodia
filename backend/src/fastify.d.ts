import '@fastify/jwt';
import type { AdminPrincipal } from './adminAuth';

declare module '@fastify/jwt' {
  interface FastifyJWT {
    // `typ: 'staff'` marks a back-office session, so a customer token can never
    // be mistaken for one (see principalOf in adminAuth.ts).
    payload: { sub: string; typ?: string; pv?: number };
    user: { sub: string; typ?: string; pv?: number };
  }
}

declare module 'fastify' {
  interface FastifyRequest {
    /** Set by requireAdmin/requireManager/requireOwner. */
    admin?: AdminPrincipal;
  }

  interface FastifyInstance {
    authed: import('fastify').preHandlerHookHandler;
  }
}
