import { Module } from '@gapi/core';

import { TodosController } from './todos.controller';
import { TodoJobs } from './todos.jobs';
import { TodosService } from './todos.service';
import { TodosSubscription } from './todos.subscription';

/**
 * The example domain: a person's own todos (CRUD + a backend-defined form +
 * live changes on every device + a daily cleanup). Copy its shape for your
 * first domain (skill `add-feature`), then delete it.
 */
@Module({
  controllers: [TodosController, TodosSubscription],
  providers: [TodosService, TodoJobs],
})
export class TodosModule {}
