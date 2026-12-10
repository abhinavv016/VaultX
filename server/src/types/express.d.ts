import type { AuthenticatedUser } from '../types/auth.types.js';

declare module 'express-serve-static-core' {
  interface Request {
    authUser?: AuthenticatedUser;
  }
}

export {};
