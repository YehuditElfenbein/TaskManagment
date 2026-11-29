import { TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { firstValueFrom } from 'rxjs';
import { TEST_API_URL, provideApiTesting } from '../../../testing/api-testing';
import { buildTask } from '../../../testing/fixtures';
import { TasksService } from './tasks.service';

describe('TasksService', () => {
  let service: TasksService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: provideApiTesting() });
    service = TestBed.inject(TasksService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('loads the tasks of one project through the projectId query parameter', async () => {
    const tasks = [buildTask()];
    const result = firstValueFrom(service.getTasks(2));

    const request = http.expectOne(
      (req) => req.url === `${TEST_API_URL}/api/tasks` && req.params.get('projectId') === '2',
    );
    expect(request.request.method).toBe('GET');
    request.flush(tasks);

    expect(await result).toEqual(tasks);
  });

  it('creates a task with the camelCase body expected by POST', async () => {
    const body = {
      projectId: 2,
      title: 'Write copy',
      description: null,
      status: 'todo',
      priority: 'high',
      assigneeId: 4,
      dueDate: '2026-12-31',
    } as const;
    const created = buildTask({ id: 12, title: 'Write copy', priority: 'high', assignee_id: 4 });
    const result = firstValueFrom(service.createTask(body));

    const request = http.expectOne(`${TEST_API_URL}/api/tasks`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(body);
    request.flush(created, { status: 201, statusText: 'Created' });

    expect(await result).toEqual(created);
  });

  it('updates a task with the snake_case body expected by PATCH', async () => {
    const changes = { status: 'done', assignee_id: null, due_date: '2027-01-15' } as const;
    const updated = buildTask({ status: 'done', due_date: '2027-01-15' });
    const result = firstValueFrom(service.updateTask(10, changes));

    const request = http.expectOne(`${TEST_API_URL}/api/tasks/10`);
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual(changes);
    request.flush(updated);

    expect(await result).toEqual(updated);
  });

  it('deletes a task', async () => {
    const result = firstValueFrom(service.deleteTask(10), { defaultValue: undefined });

    const request = http.expectOne(`${TEST_API_URL}/api/tasks/10`);
    expect(request.request.method).toBe('DELETE');
    request.flush(null, { status: 204, statusText: 'No Content' });

    await expectAsync(result).toBeResolved();
  });
});
