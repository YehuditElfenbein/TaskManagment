import { AuthUser } from '../app/core/auth/auth.models';
import { TaskComment } from '../app/features/comments/comment.models';
import { Project } from '../app/features/projects/project.models';
import { Task } from '../app/features/tasks/task.models';
import { Team } from '../app/features/teams/team.models';

/** Test data shaped exactly like the verified API responses. */
export function buildAuthUser(overrides: Partial<AuthUser> = {}): AuthUser {
  return { id: 3, name: 'QA Alpha', email: 'qa.alpha@wolftasks.test', role: 'user', ...overrides };
}

export function buildTeam(overrides: Partial<Team> = {}): Team {
  return { id: 1, name: 'Core Team', created_at: '2026-11-20 10:00:00', members_count: 2, ...overrides };
}

export function buildProject(overrides: Partial<Project> = {}): Project {
  return {
    id: 2,
    team_id: 1,
    name: 'Website Redesign',
    description: 'New marketing site',
    status: 'active',
    created_at: '2026-11-21 09:30:00',
    ...overrides,
  };
}

export function buildTask(overrides: Partial<Task> = {}): Task {
  return {
    id: 10,
    project_id: 2,
    title: 'Gather requirements',
    description: 'Meet with stakeholders',
    status: 'todo',
    priority: 'normal',
    assignee_id: null,
    due_date: null,
    order_index: 0,
    created_at: '2026-11-22 08:00:00',
    updated_at: '2026-11-22 08:00:00',
    ...overrides,
  };
}

export function buildComment(overrides: Partial<TaskComment> = {}): TaskComment {
  return {
    id: 100,
    task_id: 10,
    user_id: 3,
    body: 'Looks good',
    created_at: '2026-11-23 12:00:00',
    author_name: 'QA Alpha',
    ...overrides,
  };
}
