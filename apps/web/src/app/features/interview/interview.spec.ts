import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import type { AvatarName, CaseSummary } from '@ninti/shared';
import { routes } from '../../app.routes';
import { AvatarViewer } from '../../core/avatar/avatar-viewer';
import { RealtimeAvatar } from '../../core/avatar/realtime-avatar/realtime-avatar';
import { RealtimeCall } from '../../core/realtime/realtime-call';
import { Interview } from './interview';

describe('Consultation room', () => {
  it('starts the chosen case and fetches debug data only after opting in', async () => {
    const start = vi.fn();
    const end = vi.fn();
    const status = signal('idle');
    const selected = signal<AvatarName>('Harold');
    const viewer = {
      selected,
      loading: signal(false),
      canSelect: signal(true),
      message: signal(''),
      initialize: vi.fn(),
      setStream: vi.fn(),
      resumeAudio: vi.fn(),
    };
    await TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter(routes)],
    })
      .overrideComponent(Interview, {
        set: {
          providers: [
            {
              provide: RealtimeCall,
              useValue: { status, error: signal(null), remoteStream: signal(null), start, end },
            },
          ],
        },
      })
      .overrideComponent(RealtimeAvatar, {
        set: { providers: [{ provide: AvatarViewer, useValue: viewer }] },
      })
      .compileComponents();

    const harness = await RouterTestingHarness.create();
    const http = TestBed.inject(HttpTestingController);
    const entry: CaseSummary = {
      id: 'case-one',
      title: 'Double vision',
      version: 1,
      status: 'draft',
      avatar: 'Nicole',
    };
    await harness.navigateByUrl('/');
    http.expectOne('/api/cases').flush([entry]);
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(TestBed.inject(Router).url).toBe('/cases');
    expect(harness.routeNativeElement?.querySelector('app-case-card a')?.getAttribute('href')).toBe(
      '/consultation/case-one',
    );
    http.expectNone('/api/cases/case-one/door-note');

    await harness.navigateByUrl('/consultation/case-one', Interview);
    const root = harness.routeNativeElement!;
    http.expectNone('/api/cases');
    http.expectOne('/api/cases/debug-status').flush({ enabled: true });
    await harness.fixture.whenStable();
    http.expectOne('/api/cases/case-one/door-note').flush({
      ...entry,
      age: { value: 35, unit: 'years' },
      sex: 'female',
      speaker: 'patient',
      reasonForVisit: entry.title,
    });
    http.expectNone('/api/cases/case-one/debug');
    harness.detectChanges();

    root.querySelector<HTMLButtonElement>('.consultation button')?.click();
    expect(start).toHaveBeenCalledExactlyOnceWith('Nicole', 'case-one');
    const dialog = root.querySelector<HTMLDialogElement>('.patient-info')!;
    const showModal = vi.fn();
    dialog.showModal = showModal;
    root.querySelector<HTMLButtonElement>('.consultation .secondary')?.click();
    expect(showModal).toHaveBeenCalledOnce();
    harness.detectChanges();
    http.expectOne('/api/cases/case-one/debug').flush({ meta: { diagnosis: 'Example diagnosis' } });
    harness.detectChanges();
    expect(root.querySelector('.patient-info pre')?.textContent).toContain('Example diagnosis');
    status.set('connected');
    await harness.navigateByUrl('/cases');
    http.expectOne('/api/cases').flush([entry]);
    expect(end).toHaveBeenCalledOnce();
    http.verify();
  });
});
