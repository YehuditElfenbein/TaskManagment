import { provideZonelessChangeDetection } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { query, textOf } from '../../../../testing/dom-testing';
import { buildTask } from '../../../../testing/fixtures';
import { Task, TaskStatus } from '../task.models';
import { TaskCard } from './task-card';

describe('TaskCard', () => {
  let fixture: ComponentFixture<TaskCard>;
  let element: HTMLElement;
  let emitted: TaskStatus[];

  async function render(task: Task, assigneeName: string | null = null, pending = false): Promise<void> {
    fixture.componentRef.setInput('task', task);
    fixture.componentRef.setInput('assigneeName', assigneeName);
    fixture.componentRef.setInput('pending', pending);
    await fixture.whenStable();
  }

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [TaskCard], providers: [provideZonelessChangeDetection()] });
    fixture = TestBed.createComponent(TaskCard);
    element = fixture.nativeElement as HTMLElement;
    emitted = [];
    fixture.componentInstance.statusChange.subscribe((status) => emitted.push(status));
  });

  it('shows title, description, priority, due date and assignee', async () => {
    await render(
      buildTask({ title: 'Implement auth', description: 'JWT login', priority: 'high', due_date: '2099-12-31' }),
      'Shira Cohen',
    );

    expect(query(element, 'h3').textContent?.trim()).toBe('Implement auth');
    expect(textOf(element)).toContain('JWT login');
    expect(textOf(query(element, 'app-task-priority-tag'))).toBe('Priority: High');
    expect(query(element, 'app-task-priority-tag').classList).toContain('priority--high');
    expect(textOf(query(element, '.task-card__due'))).toBe('Due Dec 31, 2099');
    expect(textOf(query(element, '.task-card__assignee'))).toContain('Assigned to Shira Cohen');
  });

  it('marks past due dates as overdue unless the task is done', async () => {
    await render(buildTask({ status: 'todo', due_date: '2020-01-01' }));
    expect(query(element, '.task-card__due').classList).toContain('is-overdue');
    expect(textOf(element)).toContain('Overdue');

    await render(buildTask({ status: 'done', due_date: '2020-01-01' }));
    expect(element.querySelector('.task-card__due.is-overdue')).toBeNull();
  });

  it('says "Unassigned" when nobody is assigned and hides an empty due date', async () => {
    await render(buildTask({ assignee_id: null, due_date: '' }));
    expect(textOf(element)).toContain('Unassigned');
    expect(element.querySelector('.task-card__due')).toBeNull();
  });

  it('selects the current status and emits the chosen one', async () => {
    await render(buildTask({ status: 'in_progress', title: 'Write copy' }));
    const select = query<HTMLSelectElement>(element, 'select');
    expect(select.value).toBe('in_progress');
    expect(query(element, `label[for="${select.id}"]`).textContent).toContain('Status of Write copy');

    select.value = 'done';
    select.dispatchEvent(new Event('change'));
    expect(emitted).toEqual(['done']);
  });

  it('shows an undocumented status as the current choice', async () => {
    await render(buildTask({ status: 'bogus' }));
    const select = query<HTMLSelectElement>(element, 'select');
    expect(select.value).toBe('bogus');
    expect(select.selectedOptions[0].disabled).toBeTrue();
  });

  it('keeps the select focusable but ignores changes while saving', async () => {
    await render(buildTask({ status: 'todo' }), null, true);
    const select = query<HTMLSelectElement>(element, 'select');
    expect(select.disabled).toBeFalse();
    expect(select.getAttribute('aria-disabled')).toBe('true');
    expect(query(element, 'article').getAttribute('aria-busy')).toBe('true');

    select.value = 'done';
    select.dispatchEvent(new Event('change'));
    expect(emitted).toEqual([]);
    expect(select.value).toBe('todo');
  });
});
