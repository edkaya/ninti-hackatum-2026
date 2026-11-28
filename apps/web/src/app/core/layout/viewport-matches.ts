import { DOCUMENT } from '@angular/common';
import { inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { fromEvent, map } from 'rxjs';

export function viewportMatches(query: string) {
  const media = inject(DOCUMENT).defaultView?.matchMedia?.(query);
  if (!media) return signal(false).asReadonly();
  return toSignal(fromEvent<MediaQueryListEvent>(media, 'change').pipe(
    map(({ matches }) => matches),
  ), { initialValue: media.matches });
}
