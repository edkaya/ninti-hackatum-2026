import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../app.routes';

describe('History', () => {
  it('lists interviews as cards that open their feedback, with an Excel export', async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter(routes)] });
    const harness = await RouterTestingHarness.create('/history');
    TestBed.inject(HttpTestingController).expectOne('/api/interviews').flush([{
      id: 'interview-1', caseId: 'avelios-fatigue', patientName: 'Alex Weber', reasonForVisit: 'Feeling tired', avatar: 'Harold',
      personalityLabel: 'Neutral', startedAt: '2026-11-29T10:00:00.000Z', finishedAt: '2026-11-29T10:07:05.000Z',
      factsRevealed: 6, factsTotal: 20, weightedPercent: 35, diagnosis: 'considered',
    }]);
    harness.detectChanges();
    const root = harness.routeNativeElement!;
    const card = root.querySelector('.interview-card');
    expect(card?.getAttribute('href')).toBe('/feedback/interview-1');
    expect(card?.textContent).toContain('Alex Weber');
    expect(card?.textContent).toContain('7:05');
    expect(card?.textContent).toContain('35%');
    expect(root.querySelector('a[href="/api/interviews/transcripts.xlsx"]')).not.toBeNull();
  });
});
