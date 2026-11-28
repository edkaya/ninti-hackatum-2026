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
  doorNote: { name: 'Test patient', age: 40, sex: 'female', setting: 'Practice', reasonForVisit: 'Practice case' },
  defaults: { personalityId: 'neutral', avatar: 'Jane' },
  compatibleAvatars: ['Jane', 'Nicole'],
};
const personalities = [
  { id: 'neutral', label: 'Neutral', description: 'Calm.' },
  { id: 'anxious', label: 'Anxious', description: 'Worried.' },
];

describe('interview flow', () => {
  it('uses the selected case for the avatar, call, feedback, and retry', async () => {
    vi.stubGlobal('ResizeObserver', class {
      observe() {}
      unobserve() {}
      disconnect() {}
    });
    const status = signal<CallStatus>('idle');
    const initializeAvatar = vi.fn();
    const avatarLoading = signal(true);
    const call = {
      status,
      remoteStream: signal(null),
      mood: signal(null),
      error: signal(null),
      muted: signal(false),
      start: vi.fn(() => status.set('connected')),
      end: vi.fn(() => status.set('ended')),
      finish: vi.fn(async () => {
        status.set('ended');
        return {
          coverage: { revealed: 1, fullyRevealed: 0, total: 1, weightedPercent: 50 },
          facts: [{ id: 'fact', category: 'hpi', text: 'Example clue', status: 'partial', released: ['First clue'], remaining: ['Deeper clue'], askedButWithheld: true, critical: true }],
          precision: 'mixed',
          diagnosis: { expected: 'Example diagnosis', outcome: 'considered' },
          transcript: [{ speaker: 'student', text: 'What brought you in?' }],
        };
      }),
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
            loading: avatarLoading,
            message: signal(''),
            initialize: initializeAvatar,
            setStream: vi.fn(),
            setMood: vi.fn(),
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
    http.expectOne('/api/personalities').flush(personalities);
    await settle();
    expect(harness.routeNativeElement?.querySelector('img')?.getAttribute('src')).toBe('avatars/portraits/Jane-transparent.png');
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toBe('Test patient');
    // The case stays veiled: placeholder rows only, and no request for the plan until "Reveal the case".
    expect(harness.routeNativeElement?.querySelector('.plan-veil .placeholder')).toBeTruthy();
    http.expectNone('/api/cases/test/plan');
    const [personalitySelect] = harness.routeNativeElement!.querySelectorAll('select');
    personalitySelect.value = 'anxious';
    personalitySelect.dispatchEvent(new Event('change'));
    await settle();
    await click('Enter interview');
    expect(router.url).toBe('/interview/test');
    expect(initializeAvatar).toHaveBeenCalledWith(expect.any(HTMLElement), 'Jane');
    expect(harness.routeNativeElement?.querySelector('.stage-loading .spinner')).toBeTruthy();
    avatarLoading.set(false);
    await settle();
    expect(harness.routeNativeElement?.querySelector('.stage-loading')).toBeNull();
    await click('Start interview');
    expect(call.start).toHaveBeenCalledWith('Jane', 'test', 'anxious', undefined);

    const notes = harness.routeNativeElement!.querySelector('textarea')!;
    notes.value = 'Ask about daily activities.';
    notes.dispatchEvent(new Event('input'));
    await click('Interview help');
    const checkbox = harness.routeNativeElement!.querySelector<HTMLInputElement>('#topic-opening')!;
    checkbox.click();
    await settle();

    await click('End interview');
    expect(call.finish).toHaveBeenCalledExactlyOnceWith('Ask about daily activities.');
    expect(call.end).not.toHaveBeenCalled();
    expect(router.url).toBe('/feedback');
    expect(harness.routeNativeElement!.querySelector('.covered-list')?.textContent).toContain('Opening and main concern');
    expect(harness.routeNativeElement!.querySelector('.saved-notes')?.textContent).toContain('Ask about daily activities.');

    const coverage = harness.routeNativeElement!.querySelector('.coverage');
    expect(coverage?.querySelector('.coverage-count')?.textContent).toContain('1 / 1');
    expect(coverage?.querySelector('.coverage-weight')?.textContent).toContain('50%');
    expect(coverage?.querySelector('.coverage-legend .partial dd')?.textContent).toBe('1');
    const assessment = harness.routeNativeElement!.querySelector('.assessment');
    expect(assessment?.textContent).toContain('Mixed precision');
    expect(assessment?.textContent).toContain('Example diagnosis');
    expect(assessment?.textContent).toContain('Deeper clue');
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
