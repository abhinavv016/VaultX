import { clerkMiddleware, type ClerkMiddlewareOptions } from '@clerk/express';
import cors from 'cors';
import express, { type Application, type Router } from 'express';
import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middlewares/errorHandler.js';
import { createApiRouter } from './routes/index.js';
import type { TigrisStorageService } from './services/tigris.service.js';
import type { ClerkProfileFetcher } from './types/auth.types.js';

export interface CreateAppOptions {
  clerkOptions?: ClerkMiddlewareOptions;
  profileFetcher?: ClerkProfileFetcher;
  extraApiRouter?: Router;
  storage?: TigrisStorageService;
}

export const createApp = (options: CreateAppOptions = {}): Application => {
  const app = express();

  app.use(
    cors({
      origin: env.clientUrl,
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    }),
  );

  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true }));

  const hasCustomClerk = Boolean(options.clerkOptions?.secretKey || options.clerkOptions?.jwtKey);
  const hasEnvClerk = Boolean(env.clerkSecretKey || env.clerkJwtKey);

  if (hasCustomClerk) {
    app.use(clerkMiddleware(options.clerkOptions));
  } else if (hasEnvClerk) {
    app.use(
      clerkMiddleware({
        ...(env.clerkPublishableKey ? { publishableKey: env.clerkPublishableKey } : {}),
        ...(env.clerkSecretKey ? { secretKey: env.clerkSecretKey } : {}),
        ...(env.clerkJwtKey ? { jwtKey: env.clerkJwtKey } : {}),
      }),
    );
  }

  app.get('/', (_req, res) => {
    res.status(200).json({
      success: true,
      message: 'VaultX API Server',
      healthEndpoint: `${env.apiPrefix}/health`,
    });
  });

  app.use(
    env.apiPrefix,
    createApiRouter({
      profileFetcher: options.profileFetcher,
      requireConfiguredKeys: !hasCustomClerk,
      storage: options.storage,
    }),
  );

  if (options.extraApiRouter) {
    app.use(env.apiPrefix, options.extraApiRouter);
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};
