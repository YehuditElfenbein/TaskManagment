import { Component, provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { query, textOf } from '../../../../testing/dom-testing';
import { EmptyState } from './empty-state';
import { ErrorState } from './error-state';
import { LoadingState } from './loading-state';

@Component({
  imports: [LoadingState, ErrorState, EmptyState],
  template: `
    <app-loading-state label="Loading teams…" />
    <app-error-state heading="Teams could not be loaded" message="Server down" (retry)="retries = retries + 1" />
    <app-empty-state heading="No teams yet" message="Create one">
      <button type="button" id="cta">Create</button>
    </app-empty-state>
  `,
})
class StatesHost {
  retries = 0;
}

describe('state components', () => {
  it('render accessible loading, error and empty states', async () => {
    TestBed.configureTestingModule({ imports: [StatesHost], providers: [provideZonelessChangeDetection()] });
    const fixture = TestBed.createComponent(StatesHost);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;

    expect(textOf(query(element, '[role="status"]'))).toBe('Loading teams…');
    const alert = query(element, '[role="alert"]');
    expect(textOf(alert)).toContain('Teams could not be loaded');
    expect(textOf(alert)).toContain('Server down');
    expect(textOf(query(element, 'app-empty-state'))).toContain('No teams yet');
    expect(element.querySelector('#cta')).not.toBeNull();

    query<HTMLButtonElement>(alert, 'button').click();
    expect(fixture.componentInstance.retries).toBe(1);
  });
});
