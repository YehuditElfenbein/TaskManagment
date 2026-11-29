import { TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { firstValueFrom } from 'rxjs';
import { TEST_API_URL, provideApiTesting } from '../../../testing/api-testing';
import { buildTask } from '../../../testing/fixtures';
import { TaskBoardStore } from './task-board.store';

describe('TaskBoardStore', () => {
  let store: TaskBoardStore;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [...provideApiTesting(), TaskBoardStore] });
    store = TestBed.inject(TaskBoardStore);
    http = TestBed.inject(HttpTestingController);
    store.setTasks([buildTask({ id: 1, status: 'todo', title: 'Write copy' }), buildTask({ id: 2, status: 'done' })]);
  });

  afterEach(() => http.verify());

  function columnOf(taskId: number): string | undefined {
    return store.columns().find((column) => column.tasks.some((task) => task.id === taskId))?.key;
  }

  it('moves the card immediately, sends PATCH and keeps the server version', async () => {
    const result = firstValueFrom(store.moveTask(1, 'in_progress'));

    expect(columnOf(1)).toBe('in_progress');
    expect(store.pendingIds().has(1)).toBeTrue();
    const request = http.expectOne(`${TEST_API_URL}/api/tasks/1`);
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({ status: 'in_progress' });
    request.flush(buildTask({ id: 1, status: 'in_progress', title: 'Write copy', updated_at: '2026-11-26 10:00:00' }));

    expect((await result).updated_at).toBe('2026-11-26 10:00:00');
    expect(store.find(1)?.updated_at).toBe('2026-11-26 10:00:00');
    expect(store.pendingIds().has(1)).toBeFalse();
  });

  it('restores the previous column when the server rejects the change', async () => {
    const result = firstValueFrom(store.moveTask(1, 'done'));
    expect(columnOf(1)).toBe('done');

    http.expectOne(`${TEST_API_URL}/api/tasks/1`).flush({ error: 'boom' }, { status: 500, statusText: 'Server Error' });

    await expectAsync(result).toBeRejected();
    expect(columnOf(1)).toBe('todo');
    expect(store.pendingIds().has(1)).toBeFalse();
  });

  it('sends nothing for an unchanged status, an unknown task or a task that is already saving', () => {
    store.moveTask(2, 'done').subscribe();
    store.moveTask(99, 'done').subscribe();
    http.expectNone(`${TEST_API_URL}/api/tasks/2`);

    store.moveTask(1, 'in_progress').subscribe({ error: () => undefined });
    store.moveTask(1, 'done').subscribe();
    const requests = http.match(`${TEST_API_URL}/api/tasks/1`);
    expect(requests.length).toBe(1);
    requests[0].flush(buildTask({ id: 1, status: 'in_progress' }));
  });

  it('inserts, replaces and removes tasks', () => {
    store.upsert(buildTask({ id: 3, status: 'todo', title: 'New' }));
    store.upsert(buildTask({ id: 1, status: 'done', title: 'Renamed' }));
    store.remove(2);

    expect(store.tasks().map((task) => `${task.id}:${task.title}`)).toEqual(['1:Renamed', '3:New']);
  });
});
