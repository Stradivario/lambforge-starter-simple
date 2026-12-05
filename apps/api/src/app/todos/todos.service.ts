import { randomUUID } from 'node:crypto';
import { Boom, Inject, Injectable, PubSubService } from '@gapi/core';
import {
  byUrgency,
  FormValues,
  initialValues,
  isOverdue,
  ITodo,
  ITodoInput,
  ITodoUpdateInput,
  TODO_FORM,
  validateForm,
} from '@starter/shared';
import { defer, Observable, of, throwError } from 'rxjs';
import { catchError, map, switchMap } from 'rxjs/operators';

import type { IUserType } from '../base';
import { now, today } from '../base';
import { notFound } from '../base';
import { Stores } from '../database';
import type { TodoRecord } from './todos.records';
import { todosChannel } from './todos.records';

/** The todo as it is sent: without the owner. */
export const sentTodo = ({ userId: _owner, ...todo }: TodoRecord): ITodo => ({
  ...todo,
  overdue: isOverdue(todo, today()),
});

const clean = (value?: string | null) => value?.trim() || null;

/**
 * The example domain: a person's own todos. Every query carries the owner
 * (`userId: user.id`) - a todo of someone else answers "not found". Every
 * change is published to the person's other devices.
 *
 * Replace it with your own domain (skill `add-feature`); keep the shape:
 * check the input with the shared form, scope by owner, publish.
 */
@Injectable()
export class TodosService {
  constructor(
    @Inject(Stores) private stores: Stores,
    private pubsub: PubSubService,
  ) {}

  private get todos() {
    return this.stores.collection<TodoRecord>('todos');
  }

  list(user: IUserType, openOnly = false): Observable<ITodo[]> {
    return this.todos
      .find({ userId: user.id, ...(openOnly ? { done: false } : {}) })
      .pipe(map((rows) => rows.sort(byUrgency).map(sentTodo)));
  }

  get(user: IUserType, id: string): Observable<ITodo> {
    return this.own(user, id).pipe(map(sentTodo));
  }

  /** The caller's own todo, or "not found" - never another person's. */
  private own(user: IUserType, id: string): Observable<TodoRecord> {
    return this.todos.findOne({ id, userId: user.id }).pipe(
      map((todo) => {
        if (!todo) throw notFound(user.lang, 'thing.todo');
        return todo;
      }),
    );
  }

  /** The form's own rules: the page showed exactly these messages. */
  private check(user: IUserType, values: FormValues): Observable<void> {
    const problems = validateForm(TODO_FORM, values, user.lang);
    const first = Object.values(problems).find(Boolean);
    return first ? throwError(() => Boom.badRequest(first)) : of(undefined);
  }

  create(user: IUserType, input: ITodoInput): Observable<ITodo> {
    // what was left out takes the form's starting value (priority NORMAL)
    const given = Object.fromEntries(
      Object.entries(input).filter(([, v]) => v !== undefined && v !== null),
    );
    const values = { ...initialValues(TODO_FORM), ...given } as FormValues;
    return this.check(user, values).pipe(
      switchMap(() => {
        const at = now();
        return this.todos.insert({
          id: randomUUID(),
          userId: user.id,
          title: input.title.trim(),
          notes: clean(input.notes),
          priority: String(values.priority),
          dueDate: clean(input.dueDate),
          done: false,
          doneAt: null,
          createdAt: at,
          updatedAt: at,
        });
      }),
      switchMap((todo) => this.publish(user, todo)),
    );
  }

  update(
    user: IUserType,
    id: string,
    input: ITodoUpdateInput,
  ): Observable<ITodo> {
    return this.own(user, id).pipe(
      switchMap((todo) => {
        const set: Partial<TodoRecord> = {
          ...('title' in input && input.title != null
            ? { title: input.title.trim() }
            : {}),
          ...('notes' in input ? { notes: clean(input.notes) } : {}),
          ...('priority' in input && input.priority
            ? { priority: input.priority }
            : {}),
          ...('dueDate' in input ? { dueDate: clean(input.dueDate) } : {}),
        };
        // the whole todo as it would be, through the same form
        return this.check(user, {
          ...todo,
          ...set,
        } as unknown as FormValues).pipe(
          switchMap(() =>
            this.todos.update(
              { id, userId: user.id },
              { ...set, updatedAt: now() },
            ),
          ),
        );
      }),
      switchMap((saved) => this.publish(user, saved as TodoRecord)),
    );
  }

  setDone(user: IUserType, id: string, done: boolean): Observable<ITodo> {
    return this.own(user, id).pipe(
      switchMap((todo) =>
        todo.done === done
          ? of(todo)
          : this.todos.update(
              { id, userId: user.id },
              { done, doneAt: done ? now() : null, updatedAt: now() },
            ),
      ),
      switchMap((saved) => this.publish(user, saved as TodoRecord)),
    );
  }

  remove(user: IUserType, id: string): Observable<boolean> {
    return this.own(user, id).pipe(
      switchMap((todo) =>
        this.todos
          .remove({ id, userId: user.id })
          .pipe(switchMap(() => this.publish(user, todo, true))),
      ),
      map(() => true),
    );
  }

  /**
   * Tell the person's other devices (the `todoChanged` subscription). The
   * change is already saved: a failed publish is logged, never an error.
   */
  private publish(
    user: IUserType,
    todo: TodoRecord,
    deleted = false,
  ): Observable<ITodo> {
    const sent = sentTodo(todo);
    return defer(() =>
      Promise.resolve(
        this.pubsub.publish(todosChannel(user.id), { todo: sent, deleted }),
      ),
    ).pipe(
      map(() => sent),
      catchError((e: Error) => {
        console.error('[todos] change not published:', e.message);
        return of(sent);
      }),
    );
  }
}
