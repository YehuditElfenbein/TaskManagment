import { Injectable, inject } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterStateSnapshot, TitleStrategy } from '@angular/router';

export const APP_NAME = 'WolfTasks';

/** "Teams" -> "Teams | WolfTasks". Pages use it to refine the title once their data has loaded. */
export function formatPageTitle(pageTitle?: string): string {
  return pageTitle ? `${pageTitle} | ${APP_NAME}` : APP_NAME;
}

/** Builds document titles from the `title` of each route. */
@Injectable({ providedIn: 'root' })
export class PageTitleStrategy extends TitleStrategy {
  private readonly title = inject(Title);
  private lastPath: string | null = null;

  override updateTitle(snapshot: RouterStateSnapshot): void {
    // Query-param-only changes (such as ?task=) keep the title the page set from its data.
    const path = snapshot.url.split(/[?#]/)[0];
    if (path === this.lastPath) {
      return;
    }
    this.lastPath = path;
    this.title.setTitle(formatPageTitle(this.buildTitle(snapshot)));
  }
}
