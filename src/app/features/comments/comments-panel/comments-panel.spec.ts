import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpTestingController, TestRequest } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { TEST_API_URL, provideApiTesting } from '../../../../testing/api-testing';
import { query, submitForm, textOf, typeInto } from '../../../../testing/dom-testing';
import { buildAuthUser, buildComment } from '../../../../testing/fixtures';
import { buildTokenExpiringIn } from '../../../../testing/jwt-testing';
import { CommentsPanel } from './comments-panel';

describe('CommentsPanel', () => {
  const commentsUrl = `${TEST_API_URL}/api/comments`;
  let fixture: ComponentFixture<CommentsPanel>;
  let element: HTMLElement;
  let http: HttpTestingController;

  beforeEach(async () => {
    sessionStorage.setItem(
      'wolftasks.session',
      JSON.stringify({ token: buildTokenExpiringIn(3600), user: buildAuthUser({ id: 3, name: 'QA Alpha' }) }),
    );
    TestBed.configureTestingModule({
      imports: [CommentsPanel],
      providers: [...provideApiTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(CommentsPanel);
    fixture.componentRef.setInput('taskId', 10);
    element = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  });

  afterEach(() => {
    http.verify();
    sessionStorage.clear();
  });

  function listRequest(taskId = 10): TestRequest {
    return http.expectOne((request) => request.method === 'GET' && request.url === commentsUrl && request.params.get('taskId') === String(taskId));
  }

  it('loads the comments of the task, oldest first, with author and time', async () => {
    expect(textOf(element)).toContain('Loading comments');
    listRequest().flush([
      buildComment({ id: 1, author_name: 'Shira Cohen', body: 'First\nsecond line', created_at: '2026-11-23 12:00:00' }),
      buildComment({ id: 2, author_name: 'QA Alpha', body: 'Reply' }),
    ]);
    await fixture.whenStable();

    const items = Array.from(element.querySelectorAll('.comment'));
    expect(items.map((item) => item.querySelector('.comment__author')?.textContent?.trim())).toEqual(['Shira Cohen', 'QA Alpha']);
    expect(items[0].querySelector('.comment__body')?.textContent).toBe('First\nsecond line');
    expect(items[0].querySelector('time')?.getAttribute('datetime')).toBe('2026-11-23T12:00:00.000Z');
    expect(textOf(element)).toContain('Comments (2)');
  });

  it('shows an empty state', async () => {
    listRequest().flush([]);
    await fixture.whenStable();
    expect(textOf(element)).toContain('No comments yet.');
  });

  it('shows a load error with retry', async () => {
    listRequest().flush({ error: 'Not authorized to view comments for this task' }, { status: 403, statusText: 'Forbidden' });
    await fixture.whenStable();
    expect(textOf(element)).toContain('You are not a member of this project’s team');

    query<HTMLButtonElement>(element, 'app-error-state button').click();
    await fixture.whenStable();
    listRequest().flush([]);
    await fixture.whenStable();
    expect(textOf(element)).toContain('No comments yet.');
  });

  it('rejects an empty or whitespace-only comment', async () => {
    listRequest().flush([]);
    await fixture.whenStable();

    typeInto(element, '#comment-body', '   ');
    submitForm(element);
    await fixture.whenStable();

    expect(textOf(element)).toContain('Write something before sending.');
    http.expectNone((request) => request.method === 'POST');
  });

  it('adds a comment, shows it with the signed-in user as author and clears the field', async () => {
    listRequest().flush([buildComment({ id: 1 })]);
    await fixture.whenStable();

    typeInto(element, '#comment-body', '  Looks great  ');
    submitForm(element);
    await fixture.whenStable();
    const request = http.expectOne((req) => req.method === 'POST' && req.url === commentsUrl);
    expect(request.request.body).toEqual({ taskId: 10, body: 'Looks great' });
    expect(query<HTMLButtonElement>(element, 'button[type="submit"]').disabled).toBeTrue();
    request.flush(
      { id: 7, task_id: 10, user_id: 3, body: 'Looks great', created_at: '2026-11-26 09:00:00' },
      { status: 201, statusText: 'Created' },
    );
    await fixture.whenStable();

    const last = query(element, '[data-comment-id="7"]');
    expect(textOf(query(last, '.comment__author'))).toBe('QA Alpha');
    expect(textOf(query(last, '.comment__body'))).toBe('Looks great');
    expect(query<HTMLTextAreaElement>(element, '#comment-body').value).toBe('');
    expect(textOf(query(element, '.comments__status'))).toBe('Your comment was added.');
    expect(textOf(element)).toContain('Comments (2)');
  });

  it('keeps the text and explains the problem when sending fails', async () => {
    listRequest().flush([]);
    await fixture.whenStable();

    typeInto(element, '#comment-body', 'Draft that must not be lost');
    submitForm(element);
    await fixture.whenStable();
    http.expectOne((req) => req.method === 'POST').error(new ProgressEvent('error'));
    await fixture.whenStable();

    expect(textOf(query(element, '[role="alert"]'))).toContain('Cannot reach the WolfTasks server');
    expect(query<HTMLTextAreaElement>(element, '#comment-body').value).toBe('Draft that must not be lost');
  });

  it('sends with Ctrl+Enter', async () => {
    listRequest().flush([]);
    await fixture.whenStable();

    typeInto(element, '#comment-body', 'Quick note');
    query(element, '#comment-body').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true }));
    await fixture.whenStable();

    http.expectOne((req) => req.method === 'POST').flush(
      { id: 8, task_id: 10, user_id: 3, body: 'Quick note', created_at: '2026-11-26 09:00:00' },
      { status: 201, statusText: 'Created' },
    );
  });

  it('reloads when it is reused for another task', async () => {
    listRequest().flush([buildComment({ id: 1, body: 'For task 10' })]);
    await fixture.whenStable();

    fixture.componentRef.setInput('taskId', 11);
    await fixture.whenStable();
    listRequest(11).flush([buildComment({ id: 2, task_id: 11, body: 'For task 11' })]);
    await fixture.whenStable();

    expect(textOf(element)).toContain('For task 11');
    expect(textOf(element)).not.toContain('For task 10');
  });
});
