import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { TEST_API_URL, provideApiTesting } from '../../../../testing/api-testing';
import { query, textOf } from '../../../../testing/dom-testing';
import { buildTask } from '../../../../testing/fixtures';
import { TaskDetailsDialog } from './task-details-dialog';

describe('TaskDetailsDialog', () => {
  let fixture: ComponentFixture<TaskDetailsDialog>;
  let element: HTMLElement;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [TaskDetailsDialog], providers: [...provideApiTesting(), provideRouter([])] });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(TaskDetailsDialog);
    element = fixture.nativeElement as HTMLElement;
  });

  afterEach(() => {
    // The drawer also hosts the comments of the task.
    http.expectOne((request) => request.url === `${TEST_API_URL}/api/comments`).flush([]);
    http.verify();
  });

  it('shows every field of the task in a drawer', async () => {
    fixture.componentRef.setInput(
      'task',
      buildTask({
        title: 'Implement auth',
        description: 'Line one\nLine two',
        status: 'in_progress',
        priority: 'high',
        due_date: '2020-01-15',
        created_at: '2026-11-22 08:00:00',
      }),
    );
    fixture.componentRef.setInput('assigneeName', 'Shira Cohen');
    await fixture.whenStable();

    expect(query(element, 'dialog').classList).toContain('modal--drawer');
    expect(query(element, '.modal__title').textContent?.trim()).toBe('Implement auth');
    const fields = new Map(
      Array.from(element.querySelectorAll('.details__field')).map((field) => [
        textOf(query(field, 'dt')),
        textOf(query(field, 'dd')),
      ]),
    );
    expect(fields.get('Status')).toBe('In Progress');
    expect(fields.get('Priority')).toBe('Priority: High');
    expect(query(element, '.details__person bdi').textContent).toBe('Shira Cohen');
    expect(fields.get('Due date')).toBe('Wednesday, January 15, 2020 (overdue)');
    expect(fields.get('Created')).toContain('Nov 22, 2026');
    expect(query(element, '.details__description').textContent).toBe('Line one\nLine two');
  });

  it('shows placeholders for missing values and emits the requested actions', async () => {
    fixture.componentRef.setInput('task', buildTask({ description: null, due_date: null, assignee_id: null }));
    await fixture.whenStable();
    let edits = 0;
    let deletes = 0;
    fixture.componentInstance.editRequested.subscribe(() => edits++);
    fixture.componentInstance.deleteRequested.subscribe(() => deletes++);

    expect(textOf(element)).toContain('Unassigned');
    expect(textOf(element)).toContain('No due date');
    expect(textOf(element)).toContain('No description.');

    const [edit, remove] = Array.from(element.querySelectorAll<HTMLButtonElement>('.details__actions button'));
    edit.click();
    remove.click();
    expect([edits, deletes]).toEqual([1, 1]);
  });
});
