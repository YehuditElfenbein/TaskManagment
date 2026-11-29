import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpTestingController, TestRequest } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { TEST_API_URL, provideApiTesting } from '../../../../testing/api-testing';
import { query, textOf } from '../../../../testing/dom-testing';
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
