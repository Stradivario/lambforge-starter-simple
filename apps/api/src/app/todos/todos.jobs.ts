import { Inject, Injectable } from '@gapi/core';
import { type Observable, of } from 'rxjs';
import { map, switchMap } from 'rxjs/operators';

import { ENVIRONMENT, today } from '../base';
import { Stores } from '../database';
import type { TodoRecord } from './todos.records';

/** What a run of the daily jobs did - the scheduler's answer. */
export interface JobReport {
  date: string;
  removed: number;
}

/**
 * The daily jobs, run by the scheduler lambda (`runDailyJobs`, SYSTEM only:
 * it proves itself with the service key). Idempotent: a second run the same
 * day finds nothing more to do. A new recurring job goes here (skill
 * `cron-function`) - never a timer inside the API.
 */
@Injectable()
export class TodoJobs {
  constructor(@Inject(Stores) private stores: Stores) {}

  /** Delete todos done more than KEEP_DONE_DAYS ago. */
  runDaily(): Observable<JobReport> {
    const date = today();
    const before = new Date(
      Date.parse(`${date}T00:00:00Z`) - ENVIRONMENT.KEEP_DONE_DAYS * 86_400_000,
    ).toISOString();
    const todos = this.stores.collection<TodoRecord>('todos');
    return todos.find({ done: true }).pipe(
      map((done) => done.filter((t) => t.doneAt && t.doneAt < before)),
      switchMap((old) =>
        old.length ? todos.remove({ id: { in: old.map((t) => t.id) } }) : of(0),
      ),
      map((removed) => ({ date, removed })),
    );
  }
}
