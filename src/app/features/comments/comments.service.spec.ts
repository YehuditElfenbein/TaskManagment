import { TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { firstValueFrom } from 'rxjs';
import { TEST_API_URL, provideApiTesting } from '../../../testing/api-testing';
import { buildComment } from '../../../testing/fixtures';
import { CommentsService } from './comments.service';

describe('CommentsService', () => {
  let service: CommentsService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: provideApiTesting() });
    service = TestBed.inject(CommentsService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('loads the comments of one task through the taskId query parameter', async () => {
    const comments = [buildComment()];
    const result = firstValueFrom(service.getComments(10));

    const request = http.expectOne(
      (req) => req.url === `${TEST_API_URL}/api/comments` && req.params.get('taskId') === '10',
    );
    expect(request.request.method).toBe('GET');
    request.flush(comments);

    expect(await result).toEqual(comments);
  });

  it('creates a comment with taskId and body', async () => {
    const created = { id: 101, task_id: 10, user_id: 3, body: 'Ship it', created_at: '2026-11-26 02:00:00' };
    const result = firstValueFrom(service.createComment({ taskId: 10, body: 'Ship it' }));

    const request = http.expectOne(`${TEST_API_URL}/api/comments`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ taskId: 10, body: 'Ship it' });
    request.flush(created, { status: 201, statusText: 'Created' });

    expect(await result).toEqual(created);
  });
});
