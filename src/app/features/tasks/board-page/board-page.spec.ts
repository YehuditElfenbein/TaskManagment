import { CdkDrag, CdkDragDrop, CdkDropList } from '@angular/cdk/drag-drop';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { HttpTestingController, TestRequest } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { TEST_API_URL, provideApiTesting } from '../../../../testing/api-testing';
import { click, query, submitForm, textOf, typeInto } from '../../../../testing/dom-testing';
import { buildProject, buildTask, buildTeam } from '../../../../testing/fixtures';
import { ToastService } from '../../../core/notifications/toast.service';
import { Task } from '../task.models';
import { BoardPage } from './board-page';

describe('BoardPage', () => {
  const api = TEST_API_URL;
  let fixture: ComponentFixture<BoardPage>;
  let element: HTMLElement;
  let http: HttpTestingController;

  const defaultTasks = (): Task[] => [
    buildTask({ id: 1, title: 'Gather requirements', status: 'todo', priority: 'high', assignee_id: 4 }),
    buildTask({ id: 2, title: 'Implement auth', status: 'in_progress', assignee_id: 12 }),
    buildTask({ id: 3, title: 'Research', status: 'done', priority: 'low' }),
  ];

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [BoardPage],
      providers: [...provideApiTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(BoardPage);
    element = fixture.nativeElement as HTMLElement;
  });

  afterEach(() => http.verify());

  async function open(teamId = '7', projectId = '2'): Promise<void> {
    fixture.componentRef.setInput('teamId', teamId);
    fixture.componentRef.setInput('projectId', projectId);
    await fixture.whenStable();
  }

  async function respond(options: { tasks?: Task[]; tasksStatus?: number; membersStatus?: number; projectTeam?: number } = {}): Promise<void> {
    http.expectOne(`${api}/api/teams`).flush([buildTeam({ id: 7, name: 'Core Team' })]);
    http
      .expectOne(`${api}/api/projects`)
      .flush([buildProject({ id: 2, team_id: options.projectTeam ?? 7, name: 'Website Redesign', description: 'New site' })]);
    const tasks = http.expectOne((request) => request.url === `${api}/api/tasks` && request.params.get('projectId') === '2');
    if (options.tasksStatus) {
      tasks.flush({ error: 'Not a member of the project team' }, { status: options.tasksStatus, statusText: 'Error' });
    } else {
      tasks.flush(options.tasks ?? defaultTasks());
    }
    const members = http.expectOne(`${api}/api/teams/7/members`);
    if (options.membersStatus) {
      members.flush({ error: 'boom' }, { status: options.membersStatus, statusText: 'Error' });
    } else {
      members.flush([{ id: 4, name: 'Shira Cohen' }]);
    }
    await fixture.whenStable();
  }

  function columnTitles(): string[] {
    return Array.from(element.querySelectorAll('.board-column')).map((column) =>
      textOf(query(column, '.board-column__title')),
    );
  }

  function patchFor(taskId: number): TestRequest {
    return http.expectOne((request) => request.method === 'PATCH' && request.url === `${api}/api/tasks/${taskId}`);
  }

  function selectStatus(taskId: number, status: string): void {
    const select = query<HTMLSelectElement>(element, `[data-task-id="${taskId}"] select`);
    select.value = status;
    select.dispatchEvent(new Event('change'));
  }

  it('shows the project with its tasks grouped into status columns', async () => {
    await open();
    expect(textOf(element)).toContain('Loading tasks');
    await respond();

    expect(query(element, 'h1').textContent?.trim()).toBe('Website Redesign');
    expect(textOf(element)).toContain('New site');
    expect(columnTitles()).toEqual(['To Do 1 task', 'In Progress 1 task', 'Done 1 task']);
    expect(textOf(query(element, '[data-task-id="1"]'))).toContain('Shira Cohen');
    expect(textOf(query(element, '[data-task-id="2"]'))).toContain('User #12');
    const crumbs = Array.from(element.querySelectorAll('nav[aria-label="Breadcrumb"] a')).map((a) => a.getAttribute('href'));
    expect(crumbs).toEqual(['/teams', '/teams/7/projects']);
  });

  it('shows "No tasks" in empty columns', async () => {
    await open();
    await respond({ tasks: [] });
    expect(element.querySelectorAll('.board-column__empty').length).toBe(3);
  });

  it('treats a project of another team as not available', async () => {
    await open();
    await respond({ projectTeam: 9 });
    expect(query(element, 'h1').textContent?.trim()).toBe('Project not found');
    expect(textOf(element)).toContain('This project is not available');
  });

  it('explains a 403 when the tasks cannot be read', async () => {
    await open();
    await respond({ tasksStatus: 403 });
    expect(textOf(element)).toContain('You are not a member of the team that owns this project.');
  });

  it('still shows the board when the member list fails', async () => {
    await open();
    await respond({ membersStatus: 500 });
    expect(element.querySelectorAll('app-task-card').length).toBe(3);
    expect(textOf(query(element, '[data-task-id="1"]'))).toContain('User #4');
  });

  it('moves a task through PATCH and announces it', async () => {
    await open();
    await respond();

    selectStatus(1, 'in_progress');
    await fixture.whenStable();
    expect(columnTitles()[1]).toBe('In Progress 2 tasks');

    const request = patchFor(1);
    expect(request.request.body).toEqual({ status: 'in_progress' });
    request.flush(buildTask({ id: 1, title: 'Gather requirements', status: 'in_progress', assignee_id: 4 }));
    await fixture.whenStable();

    expect(columnTitles()).toEqual(['To Do 0 tasks', 'In Progress 2 tasks', 'Done 1 task']);
    expect(query(element, 'p[role="status"]').textContent).toContain('Gather requirements moved to In Progress.');
  });

  it('puts the task back and shows a message when the move fails', async () => {
    await open();
    await respond();

    selectStatus(1, 'done');
    await fixture.whenStable();
    expect(columnTitles()[2]).toBe('Done 2 tasks');

    patchFor(1).flush({ error: 'boom' }, { status: 500, statusText: 'Server Error' });
    await fixture.whenStable();

    expect(columnTitles()).toEqual(['To Do 1 task', 'In Progress 1 task', 'Done 1 task']);
    expect(query<HTMLSelectElement>(element, '[data-task-id="1"] select').value).toBe('todo');
    expect(TestBed.inject(ToastService).toasts()[0].message).toContain('"Gather requirements" could not be moved.');
  });

  it('removes a task that was deleted elsewhere (404)', async () => {
    await open();
    await respond();

    selectStatus(3, 'todo');
    await fixture.whenStable();
    patchFor(3).flush({ error: 'Task not found' }, { status: 404, statusText: 'Not Found' });
    await fixture.whenStable();

    expect(element.querySelector('[data-task-id="3"]')).toBeNull();
    expect(TestBed.inject(ToastService).toasts()[0].message).toContain('no longer exists');
  });

  it('keeps keyboard focus on a card after it moves to another column', async () => {
    await open();
    await respond();

    const select = query<HTMLSelectElement>(element, '[data-task-id="1"] select');
    select.focus();
    selectStatus(1, 'done');
    await fixture.whenStable();

    expect(document.activeElement).toBe(query(element, '[data-task-id="1"] select'));
    patchFor(1).flush(buildTask({ id: 1, status: 'done' }));
    await fixture.whenStable();
  });
});

describe('BoardPage task actions', () => {
  const api = TEST_API_URL;
  let fixture: ComponentFixture<BoardPage>;
  let element: HTMLElement;
  let http: HttpTestingController;
  let router: Router;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [BoardPage],
      providers: [...provideApiTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    spyOn(router, 'navigate').and.resolveTo(true);
    fixture = TestBed.createComponent(BoardPage);
    element = fixture.nativeElement as HTMLElement;
    fixture.componentRef.setInput('teamId', '7');
    fixture.componentRef.setInput('projectId', '2');
    await fixture.whenStable();
    http.expectOne(`${api}/api/teams`).flush([buildTeam({ id: 7, name: 'Core Team' })]);
    http.expectOne(`${api}/api/projects`).flush([buildProject({ id: 2, team_id: 7, name: 'Website Redesign' })]);
    http.expectOne((request) => request.url === `${api}/api/tasks`).flush([
      buildTask({ id: 1, title: 'Gather requirements', status: 'todo' }),
      buildTask({ id: 3, title: 'Research', status: 'done' }),
    ]);
    http.expectOne(`${api}/api/teams/7/members`).flush([{ id: 4, name: 'Shira Cohen' }]);
    await fixture.whenStable();
  });

  afterEach(() => http.verify());

  function toasts(): string[] {
    return TestBed.inject(ToastService).toasts().map((toast) => toast.message);
  }

  it('creates a task from a column with that column preselected and shows it at once', async () => {
    const addButtons = Array.from(element.querySelectorAll<HTMLButtonElement>('.board-column__add'));
    expect(addButtons.map((button) => textOf(button))).toEqual([
      '+ Add task to To Do',
      '+ Add task to In Progress',
      '+ Add task to Done',
    ]);
    addButtons[1].click();
    await fixture.whenStable();
    expect(query<HTMLSelectElement>(element, '#task-status').value).toBe('in_progress');

    typeInto(element, '#task-title', 'Implement auth');
    submitForm(element, 'app-task-form-dialog form');
    await fixture.whenStable();
    http
      .expectOne((request) => request.method === 'POST')
      .flush(buildTask({ id: 9, title: 'Implement auth', status: 'in_progress' }), { status: 201, statusText: 'Created' });
    await fixture.whenStable();

    expect(element.querySelector('app-task-form-dialog')).toBeNull();
    expect(query(element, '[data-task-id="9"]').classList).toContain('is-new');
    expect(textOf(query(element, '#column-title-in_progress'))).toBe('In Progress 1 task');
    expect(toasts()).toContain('Task "Implement auth" was added.');
  });

  it('edits a task from its card and updates the board', async () => {
    click(element, '[data-task-id="1"] [aria-label="Edit Gather requirements"]');
    await fixture.whenStable();
    typeInto(element, '#task-title', 'Gather all requirements');
    submitForm(element, 'app-task-form-dialog form');
    await fixture.whenStable();
    const request = http.expectOne((req) => req.method === 'PATCH' && req.url === `${api}/api/tasks/1`);
    expect(request.request.body).toEqual({ title: 'Gather all requirements' });
    request.flush(buildTask({ id: 1, title: 'Gather all requirements', status: 'todo' }));
    await fixture.whenStable();

    expect(textOf(query(element, '[data-task-id="1"] h3'))).toBe('Gather all requirements');
    expect(toasts()).toContain('Task "Gather all requirements" was updated.');
  });

  it('deletes a task only after confirmation', async () => {
    click(element, '[data-task-id="3"] [aria-label="Delete Research"]');
    await fixture.whenStable();
    expect(textOf(query(element, 'app-confirm-dialog'))).toContain('“Research” will be deleted permanently');
    http.expectNone((request) => request.method === 'DELETE');

    click(element, 'app-confirm-dialog .btn-danger');
    await fixture.whenStable();
    const request = http.expectOne((req) => req.method === 'DELETE' && req.url === `${api}/api/tasks/3`);
    request.flush(null, { status: 204, statusText: 'No Content' });
    await fixture.whenStable();

    expect(element.querySelector('[data-task-id="3"]')).toBeNull();
    expect(element.querySelector('app-confirm-dialog')).toBeNull();
    expect(toasts()).toContain('Task "Research" was deleted.');
  });

  it('keeps the task and the dialog open when deletion fails', async () => {
    click(element, '[data-task-id="3"] [aria-label="Delete Research"]');
    await fixture.whenStable();
    click(element, 'app-confirm-dialog .btn-danger');
    await fixture.whenStable();
    http.expectOne((req) => req.method === 'DELETE').error(new ProgressEvent('error'));
    await fixture.whenStable();

    expect(element.querySelector('[data-task-id="3"]')).not.toBeNull();
    expect(textOf(query(element, 'app-confirm-dialog [role="alert"]'))).toContain('Cannot reach the WolfTasks server');
  });

  it('opens task details through the ?task= query parameter', async () => {
    click(element, '[data-task-id="1"] .task-card__open');
    expect(router.navigate).toHaveBeenCalledWith([], jasmine.objectContaining({ queryParams: { task: 1 }, replaceUrl: false }));

    fixture.componentRef.setInput('task', '1');
    await fixture.whenStable();
    expect(query(element, 'app-task-details-dialog .modal__title').textContent?.trim()).toBe('Gather requirements');
    http.expectOne((request) => request.url === `${api}/api/comments` && request.params.get('taskId') === '1').flush([]);
  });

  it('drops a ?task= that is not on the board and says so', async () => {
    fixture.componentRef.setInput('task', '404');
    await fixture.whenStable();

    expect(element.querySelector('app-task-details-dialog')).toBeNull();
    expect(router.navigate).toHaveBeenCalledWith([], jasmine.objectContaining({ queryParams: { task: null }, replaceUrl: true }));
    expect(toasts()).toContain('That task is not on this board. It may have been deleted.');
  });
});

describe('BoardPage drag and drop', () => {
  const api = TEST_API_URL;
  let fixture: ComponentFixture<BoardPage>;
  let http: HttpTestingController;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [BoardPage],
      providers: [...provideApiTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(BoardPage);
    fixture.componentRef.setInput('teamId', '7');
    fixture.componentRef.setInput('projectId', '2');
    await fixture.whenStable();
    http.expectOne(`${api}/api/teams`).flush([buildTeam({ id: 7 })]);
    http.expectOne(`${api}/api/projects`).flush([buildProject({ id: 2, team_id: 7 })]);
    http.expectOne((request) => request.url === `${api}/api/tasks`).flush([
      buildTask({ id: 1, title: 'Gather requirements', status: 'todo' }),
      buildTask({ id: 5, title: 'Legacy', status: 'bogus' }),
    ]);
    http.expectOne(`${api}/api/teams/7/members`).flush([]);
    await fixture.whenStable();
  });

  afterEach(() => http.verify());

  function dropLists(): CdkDropList<string>[] {
    return fixture.debugElement.queryAll(By.directive(CdkDropList)).map((debug) => debug.injector.get(CdkDropList));
  }

  function drop(from: CdkDropList<string>, to: CdkDropList<string>, task: Task): void {
    to.dropped.emit({
      container: to,
      previousContainer: from,
      item: { data: task } as CdkDrag<Task>,
      previousIndex: 0,
      currentIndex: 0,
      isPointerOverContainer: true,
      distance: { x: 120, y: 0 },
      dropPoint: { x: 400, y: 200 },
      event: new MouseEvent('mouseup'),
    } as CdkDragDrop<string, string, Task>);
  }

  it('renders one drop zone per column, including empty columns', () => {
    expect(dropLists().map((list) => list.data)).toEqual(['todo', 'in_progress', 'done', 'other']);
  });

  it('changes the status when a card is dropped on another column', async () => {
    const [todo, inProgress] = dropLists();
    drop(todo, inProgress, buildTask({ id: 1, title: 'Gather requirements', status: 'todo' }));
    await fixture.whenStable();

    const request = http.expectOne((req) => req.method === 'PATCH' && req.url === `${api}/api/tasks/1`);
    expect(request.request.body).toEqual({ status: 'in_progress' });
    request.flush(buildTask({ id: 1, title: 'Gather requirements', status: 'in_progress' }));
    await fixture.whenStable();
    expect(textOf(query(fixture.nativeElement as HTMLElement, '#column-title-in_progress'))).toBe('In Progress 1 task');
  });

  it('does nothing when a card is dropped back on its own column', () => {
    const [todo] = dropLists();
    drop(todo, todo, buildTask({ id: 1, status: 'todo' }));
    http.expectNone((req) => req.method === 'PATCH');
  });

  it('never accepts cards in the "Other status" column', () => {
    const lists = dropLists();
    const drag = { data: buildTask() } as CdkDrag<Task>;
    expect(lists[3].enterPredicate(drag, lists[3])).toBeFalse();
    expect(lists[0].enterPredicate(drag, lists[0])).toBeTrue();
  });
});

describe('BoardPage when tasks disappear', () => {
  const api = TEST_API_URL;
  let fixture: ComponentFixture<BoardPage>;
  let element: HTMLElement;
  let http: HttpTestingController;
  let router: Router;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [BoardPage],
      providers: [...provideApiTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    spyOn(router, 'navigate').and.resolveTo(true);
    fixture = TestBed.createComponent(BoardPage);
    element = fixture.nativeElement as HTMLElement;
    fixture.componentRef.setInput('teamId', '7');
    fixture.componentRef.setInput('projectId', '2');
    await fixture.whenStable();
    http.expectOne(`${api}/api/teams`).flush([buildTeam({ id: 7 })]);
    http.expectOne(`${api}/api/projects`).flush([buildProject({ id: 2, team_id: 7 })]);
    http.expectOne((request) => request.url === `${api}/api/tasks`).flush([buildTask({ id: 1, title: 'Gather requirements' })]);
    http.expectOne(`${api}/api/teams/7/members`).flush([]);
    await fixture.whenStable();
  });

  afterEach(() => http.verify());

  it('removes a task whose edit returns 404 and explains why', async () => {
    click(element, '[data-task-id="1"] [aria-label="Edit Gather requirements"]');
    await fixture.whenStable();
    typeInto(element, '#task-title', 'Renamed');
    submitForm(element, 'app-task-form-dialog form');
    await fixture.whenStable();
    http.expectOne((req) => req.method === 'PATCH').flush({ error: 'Task not found' }, { status: 404, statusText: 'Not Found' });
    await fixture.whenStable();

    expect(element.querySelector('app-task-form-dialog')).toBeNull();
    expect(element.querySelector('[data-task-id="1"]')).toBeNull();
    expect(TestBed.inject(ToastService).toasts()[0].message).toContain('no longer exists');
  });

  it('closes the details of a deleted task with a single URL replacement', async () => {
    fixture.componentRef.setInput('task', '1');
    await fixture.whenStable();
    http.expectOne((request) => request.url === `${api}/api/comments`).flush([]);
    click(element, 'app-task-details-dialog .details__delete');
    await fixture.whenStable();
    click(element, 'app-confirm-dialog .btn-danger');
    await fixture.whenStable();
    http.expectOne((req) => req.method === 'DELETE').flush(null, { status: 204, statusText: 'No Content' });
    await fixture.whenStable();

    const calls = (router.navigate as jasmine.Spy).calls.allArgs();
    expect(calls).toEqual([[[], jasmine.objectContaining({ queryParams: { task: null }, replaceUrl: true })]]);
    expect(element.querySelector('[data-task-id="1"]')).toBeNull();
    expect(TestBed.inject(ToastService).toasts().map((toast) => toast.message)).toEqual(['Task "Gather requirements" was deleted.']);
  });
});
