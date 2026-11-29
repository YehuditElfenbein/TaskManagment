import { buildTask } from '../../../testing/fixtures';
import { groupTasksByStatus } from './task-board';

describe('groupTasksByStatus', () => {
  it('always returns To Do, In Progress and Done in that order', () => {
    const columns = groupTasksByStatus([]);
    expect(columns.map((column) => column.title)).toEqual(['To Do', 'In Progress', 'Done']);
    expect(columns.every((column) => column.tasks.length === 0)).toBeTrue();
  });

  it('puts each task in the column of its status, in API order', () => {
    const columns = groupTasksByStatus([
      buildTask({ id: 1, status: 'todo', order_index: 0, created_at: '2026-11-20 10:00:00' }),
      buildTask({ id: 2, status: 'done' }),
      buildTask({ id: 3, status: 'todo', order_index: 0, created_at: '2026-11-21 10:00:00' }),
      buildTask({ id: 4, status: 'todo', order_index: -1 }),
      buildTask({ id: 5, status: 'in_progress' }),
    ]);

    expect(columns[0].tasks.map((task) => task.id)).toEqual([4, 3, 1]);
    expect(columns[1].tasks.map((task) => task.id)).toEqual([5]);
    expect(columns[2].tasks.map((task) => task.id)).toEqual([2]);
  });

  it('adds an "Other status" column only for statuses the API does not document', () => {
    const columns = groupTasksByStatus([buildTask({ id: 1, status: 'bogus' }), buildTask({ id: 2, status: 'todo' })]);
    expect(columns.map((column) => column.key)).toEqual(['todo', 'in_progress', 'done', 'other']);
    expect(columns[3].tasks.map((task) => task.id)).toEqual([1]);
  });
});
