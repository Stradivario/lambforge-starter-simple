import { CoreModule, HealthModule, Module } from '@gapi/core';
import { AltairModule } from '@rxdi/altair';
import { NatsClientService, NatsModule } from '@rxdi/nats';
import type { Db } from 'mongodb';

import { AccountModule } from './app/account';
import { authProviders } from './app/auth';
import { ENVIRONMENT, isDevelopment } from './app/base';
import { Database, DatabaseModule } from './app/database';
import { FormsModule } from './app/forms';
import { TodosModule } from './app/todos';
import { LambforgeConfig } from './config';

/**
 * The whole API in ONE lambda: queries, mutations AND subscriptions, public,
 * no gateway (each request proves itself with its own Firebase token).
 * Grow it into several lambdas only when you need to: skill `grow`.
 */
@Module({
  imports: [
    // NATS only when PUBSUB=nats (several replicas sharing live events).
    // With `startupTimeout` the app does not start without it.
    ...(ENVIRONMENT.PUBSUB === 'nats'
      ? [
          NatsModule.forRoot({
            name: ENVIRONMENT.NATS_SERVER_NAME,
            servers: [ENVIRONMENT.NATS_SERVER_URI],
            logging: ENVIRONMENT.NATS_SERVER_LOGGING,
            startupTimeout: ENVIRONMENT.NATS_STARTUP_TIMEOUT_MS,
          }),
        ]
      : []),
    CoreModule.forRoot(LambforgeConfig),
    // External connections are modules: no connection = the app does not
    // start (docs/features/connection-modules.md).
    DatabaseModule.forRoot({
      uri: ENVIRONMENT.MONGO_URI,
      persistence: ENVIRONMENT.PERSISTENCE,
    }),
    // GraphQL playground at /altair - development only.
    ...(isDevelopment() ? [AltairModule.forRoot()] : []),
    // Lambforge health checks: readiness = the database answers.
    HealthModule.forRoot([
      {
        name: 'database',
        deps: [Database],
        // null = in-memory persistence, nothing to check
        check: (db: Db | null) => (db ? db.command({ ping: 1 }) : true),
      },
      ...(ENVIRONMENT.PUBSUB === 'nats'
        ? [
            {
              name: 'nats',
              liveness: true,
              deps: [NatsClientService],
              check: (nats: NatsClientService) => {
                const client = nats.getClient();
                if (!nats.isReady() || !client) {
                  throw new Error('NATS not connected');
                }
                return client.flush();
              },
            },
          ]
        : []),
    ]),
    // The domains.
    AccountModule,
    FormsModule,
    TodosModule,
  ],
  // Who is calling (ON_REQUEST_HANDLER, SUBSCRIPTION_AUTH) and may they
  // (RESOLVER_HOOK).
  providers: [...authProviders],
})
export class AppModule {}
