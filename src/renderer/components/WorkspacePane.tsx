import { type ReactNode } from 'react';
import { resolvePageTitle, type Page, type WorkspaceTab } from './WorkspaceChrome';
import PageErrorBoundary from './PageErrorBoundary';

export function makeTab(page: Page, titleOverride?: string, tFn?: (key: string) => string): WorkspaceTab {
  return { id: page, page, title: titleOverride || resolvePageTitle(page, undefined, tFn) };
}

export function PagePane({
  active,
  splitRole,
  children,
  pageId,
}: {
  active: boolean;
  splitRole?: 'primary' | 'secondary' | null;
  children: ReactNode;
  pageId?: string;
}) {
  const roleClass = splitRole === 'primary' ? ' is-split-primary' : splitRole === 'secondary' ? ' is-split-secondary' : '';
  return (
    <div
      className={`page-pane${active ? ' is-active' : ''}${roleClass}`}
      hidden={!active}
      aria-hidden={!active}
    >
      <PageErrorBoundary label={pageId || 'page'}>
        {children}
      </PageErrorBoundary>
    </div>
  );
}

export function paneRole(pageId: Page, primary: Page, secondary: Page | null): 'primary' | 'secondary' | null {
  if (secondary && pageId === secondary) return 'secondary';
  if (pageId === primary) return 'primary';
  return null;
}