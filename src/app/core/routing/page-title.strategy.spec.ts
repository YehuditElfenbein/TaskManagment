import { Component, provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { TitleStrategy, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { PageTitleStrategy } from './page-title.strategy';

@Component({ template: '' })
class EmptyPage {}

describe('PageTitleStrategy', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideRouter([
          { path: 'teams', title: 'Teams', component: EmptyPage },
          { path: 'untitled', component: EmptyPage },
        ]),
        { provide: TitleStrategy, useClass: PageTitleStrategy },
      ],
    });
  });

  it('appends the app name to the route title', async () => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/teams');
    expect(TestBed.inject(Title).getTitle()).toBe('Teams | WolfTasks');
  });

  it('falls back to the app name for routes without a title', async () => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/untitled');
    expect(TestBed.inject(Title).getTitle()).toBe('WolfTasks');
  });
});

describe('PageTitleStrategy with query parameters', () => {
  it('keeps a title refined by the page when only query parameters change', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideRouter([{ path: 'board', title: 'Task board', component: EmptyPage }]),
        { provide: TitleStrategy, useClass: PageTitleStrategy },
      ],
    });
    const harness = await RouterTestingHarness.create();
    const title = TestBed.inject(Title);

    await harness.navigateByUrl('/board');
    expect(title.getTitle()).toBe('Task board | WolfTasks');
    title.setTitle('Website Redesign board | WolfTasks');

    await harness.navigateByUrl('/board?task=4');
    expect(title.getTitle()).toBe('Website Redesign board | WolfTasks');
  });
});
