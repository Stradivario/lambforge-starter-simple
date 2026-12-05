import { Bootstrap } from '@gapi/core';

import { AppModule } from './app.module';
import { ENVIRONMENT } from './app/base';

/* Important: the Lambforge runtime sets up CoreModule.forRoot() with it. */
export { LambforgeConfig } from './config';

Bootstrap(AppModule).subscribe(() => {
  const url = `http://localhost:${ENVIRONMENT.GRAPHQL_API_PORT}${ENVIRONMENT.GRAPHQL_API_ENDPOINT}`;
  console.log(`[api] started at ${url}`);
  console.log(`[api] test query ${url}?query={status{status}}`);
});
