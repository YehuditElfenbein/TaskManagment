import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { TEST_API_URL, provideApiTesting } from '../../../../testing/api-testing';
import { chooseOptionByLabel, query, submitForm, textOf, typeInto } from '../../../../testing/dom-testing';
import { buildTask } from '../../../../testing/fixtures';
import { Task } from '../task.models';
import { TaskFormDialog, buildTaskChanges } from './task-form-dialog';

describe('buildTaskChanges', () => {
  const original = buildTask({
    title: 'Write copy',
    description: 'Draft',
    status: 'todo',
    priority: 'normal',
    assignee_id: 4,
    due_date: '2026-12-01',
  });
  const unchanged = {
    title: 'Write copy',
    description: 'Draft',
    status: 'todo',
    priority: 'normal',
    assigneeId: 4,
    dueDate: '2026-12-01',
  };

  it('returns an empty object when nothing changed (whitespace is ignored)', () => {
    expect(buildTaskChanges(original, { ...unchanged, title: '  Write copy ' })).toEqual({});
  });

  it('uses the snake_case keys PATCH requires and sends null for cleared fields', () => {
    expect(
      buildTaskChanges(original, { ...unchanged, description: ' ', assigneeId: null, dueDate: '', status: 'done' }),
    ).toEqual({ description: null, assignee_id: null, due_date: null, status: 'done' });
  });

  it('never sends an undocumented status or priority', () => {
    const odd = buildTask({ status: 'bogus', priority: 'urgent' });
    expect(
      buildTaskChanges(odd, {
        title: odd.title,
        description: odd.description ?? '',
        status: 'bogus',
        priority: 'urgent',
        assigneeId: null,
        dueDate: '',
      }),
    ).toEqual({});
  });

  it('treats an empty-string due date from the server like no due date', () => {
    const task = buildTask({ due_date: '' });
    expect(buildTaskChanges(task, { ...unchanged, title: task.title, description: task.description ?? '', assigneeId: null, dueDate: '' })).not.toEqual(
      jasmine.objectContaining({ due_date: jasmine.anything() }),
    );
  });
});

describe('TaskFormDialog', () => {
  const tasksUrl = `${TEST_API_URL}/api/tasks`;
  const members = [
    { id: 3, name: 'QA Alpha' },
    { id: 4, name: 'Shira Cohen' },
  ];
  let fixture: ComponentFixture<TaskFormDialog>;
  let element: HTMLElement;
  let http: HttpTestingController;
  let saved: Task[];
  let unchangedCount: number;
  let missing: Task[];

  async function render(task: Task | null = null, defaultStatus: 'todo' | 'in_progress' | 'done' = 'todo'): Promise<void> {
    fixture = TestBed.createComponent(TaskFormDialog);
    fixture.componentRef.setInput('projectId', 2);
    fixture.componentRef.setInput('task', task);
    fixture.componentRef.setInput('defaultStatus', defaultStatus);
    fixture.componentRef.setInput('members', members);
    element = fixture.nativeElement as HTMLElement;
    saved = [];
    unchangedCount = 0;
    fixture.componentInstance.saved.subscribe((value) => saved.push(value));
    fixture.componentInstance.unchanged.subscribe(() => unchangedCount++);
    missing = [];
    fixture.componentInstance.missing.subscribe((task) => missing.push(task));
    await fixture.whenStable();
  }

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [TaskFormDialog], providers: provideApiTesting() });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('requires a title and sends nothing without one', async () => {
    await render();
    submitForm(element);
    await fixture.whenStable();

    expect(textOf(element)).toContain('Enter a title for the task.');
    expect(document.activeElement?.id).toBe('task-title');
    http.expectNone(tasksUrl);
  });

  it('creates a task with the camelCase body, the column status and null for empty fields', async () => {
    await render(null, 'in_progress');
    expect(query(element, 'h2').textContent).toContain('Add task');
    expect(query<HTMLSelectElement>(element, '#task-status').value).toBe('in_progress');

    typeInto(element, '#task-title', '  Plan launch ');
    chooseOptionByLabel(element, '#task-priority', 'High');
    chooseOptionByLabel(element, '#task-assignee', 'Shira Cohen');
    submitForm(element);
    await fixture.whenStable();

    const request = http.expectOne(tasksUrl);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      projectId: 2,
      title: 'Plan launch',
      description: null,
      status: 'in_progress',
      priority: 'high',
      assigneeId: 4,
      dueDate: null,
    });
    const created = buildTask({ id: 50, title: 'Plan launch' });
    request.flush(created, { status: 201, statusText: 'Created' });
    await fixture.whenStable();
    expect(saved).toEqual([created]);
  });

  it('sends the chosen due date as YYYY-MM-DD', async () => {
    await render();
    typeInto(element, '#task-title', 'Ship');
    typeInto(element, '#task-due-date', '2026-12-24');
    submitForm(element);
    await fixture.whenStable();

    const request = http.expectOne(tasksUrl);
    expect(request.request.body.dueDate).toBe('2026-12-24');
    request.flush(buildTask({ id: 51 }), { status: 201, statusText: 'Created' });
  });

  it('pre-fills an edit and patches only the changed fields', async () => {
    const task = buildTask({ id: 10, title: 'Write copy', status: 'todo', priority: 'normal', assignee_id: 4, due_date: '2026-12-01' });
    await render(task);
    expect(query(element, 'h2').textContent).toContain('Edit task');
    expect(query<HTMLInputElement>(element, '#task-title').value).toBe('Write copy');
    expect(query<HTMLSelectElement>(element, '#task-assignee').selectedOptions[0].textContent?.trim()).toBe('Shira Cohen');
    expect(query<HTMLInputElement>(element, '#task-due-date').value).toBe('2026-12-01');

    typeInto(element, '#task-title', 'Write final copy');
    chooseOptionByLabel(element, '#task-assignee', 'Unassigned');
    submitForm(element);
    await fixture.whenStable();

    const request = http.expectOne(`${tasksUrl}/10`);
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({ title: 'Write final copy', assignee_id: null });
    request.flush(buildTask({ id: 10, title: 'Write final copy', assignee_id: null }));
    await fixture.whenStable();
    expect(saved.length).toBe(1);
  });

  it('reports an edit without changes instead of sending a request', async () => {
    await render(buildTask({ id: 10 }));
    submitForm(element);
    await fixture.whenStable();

    http.expectNone(`${tasksUrl}/10`);
    expect(unchangedCount).toBe(1);
  });

  it('keeps an assignee who is not in the member list', async () => {
    await render(buildTask({ id: 10, assignee_id: 99 }));
    expect(query<HTMLSelectElement>(element, '#task-assignee').selectedOptions[0].textContent?.trim()).toBe('User #99');
  });

  it('reports a task that was deleted meanwhile (404) so the board can remove it', async () => {
    await render(buildTask({ id: 10, title: 'Old' }));
    typeInto(element, '#task-title', 'New');
    submitForm(element);
    await fixture.whenStable();
    http.expectOne(`${tasksUrl}/10`).flush({ error: 'Task not found' }, { status: 404, statusText: 'Not Found' });
    await fixture.whenStable();

    expect(missing.map((task) => task.id)).toEqual([10]);
    expect(saved).toEqual([]);
  });
});
