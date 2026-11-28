import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import type { PatientSummary } from '@ninti/shared';
import { describe, expect, it, vi } from 'vitest';
import { routes } from '../../app.routes';
import { AvatarViewer } from '../../core/avatar/avatar-viewer';
import { RealtimeAvatar } from '../../core/avatar/realtime-avatar/realtime-avatar';
import { RealtimeCall, type CallStatus } from '../../core/realtime/realtime-call';
import { Interview } from './interview';

const patient: PatientSummary = {
  caseId: 'test',
  personaId: 'preset',
  doorNote: { name: 'Test patient', age: 40, sex: 'female', setting: 'Practice', reasonForVisit: 'Practice case' },
  avatar: 'Jane',
};

describe('interview flow', () => {
  it('uses the selected case for the avatar, call, feedback, and retry', async () => {
    vi.stubGlobal('ResizeObserver', class {
      observe() {}
      unobserve() {}
      disconnect() {}
    });
    const status = signal<CallStatus>('idle');
    const initializeAvatar = vi.fn();
    const call = {
      status,
      remoteStream: signal(null),
      error: signal(null),
      muted: signal(false),
      start: vi.fn(() => status.set('connected')),
      end: vi.fn(() => status.set('ended')),
    };

    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    }).overrideComponent(Interview, {
      set: { providers: [{ provide: RealtimeCall, useValue: call }] },
    }).overrideComponent(RealtimeAvatar, {
      set: {
        providers: [{
          provide: AvatarViewer,
          useValue: {
            ready: signal(false),
            loading: signal(false),
            message: signal(''),
            initialize: initializeAvatar,
            setStream: vi.fn(),
            resumeAudio: vi.fn(),
          },
        }],
      },
    });

    const harness = await RouterTestingHarness.create('/consultation/test');
    const router = TestBed.inject(Router);
    const http = TestBed.inject(HttpTestingController);
    const settle = async () => {
      harness.detectChanges();
      await harness.fixture.whenStable();
      harness.detectChanges();
    };
    const click = async (label: string) => {
      const button = [...harness.routeNativeElement!.querySelectorAll<HTMLElement>('button, [role="tab"]')]
        .find((item) => item.textContent?.trim() === label);
      expect(button, label).toBeDefined();
      button!.click();
      await settle();
    };

    http.expectOne('/api/cases/test/door-note').flush(patient);
    await settle();
    expect(harness.routeNativeElement?.querySelector('img')?.getAttribute('src')).toBe('avatars/portraits/Jane-transparent.png');
    await click('Enter interview');
    expect(router.url).toBe('/interview/test');
    expect(initializeAvatar).toHaveBeenCalledWith(expect.any(HTMLElement), 'Jane');
    await click('Start interview');
    expect(call.start).toHaveBeenCalledWith(undefined, 'test');

    const notes = harness.routeNativeElement!.querySelector('textarea')!;
    notes.value = 'Ask about daily activities.';
    notes.dispatchEvent(new Event('input'));
    await click('Interview help');
    const checkbox = harness.routeNativeElement!.querySelector<HTMLInputElement>('#topic-opening')!;
    checkbox.click();
    await settle();

    await click('End interview');
    expect(call.end).toHaveBeenCalledOnce();
    expect(router.url).toBe('/feedback');
    expect(harness.routeNativeElement!.querySelector('.covered-list')?.textContent).toContain('Opening and main concern');
    expect(harness.routeNativeElement!.querySelector('.saved-notes')?.textContent).toContain('Ask about daily activities.');

    const retry = harness.routeNativeElement!.querySelector('a[href="/consultation/test"]');
    expect(retry?.textContent).toContain('Try again');
    await harness.navigateByUrl('/consultation/test');
    http.expectOne('/api/cases/test/door-note').flush(patient);
    await settle();
    await click('Enter interview');
    expect(harness.routeNativeElement!.querySelector('textarea')?.value).toBe('');
    http.verify();
  });
});
