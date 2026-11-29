import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../app.routes';

describe('Home', () => {
  it('shows this week’s practice, the last interview, a suggestion and the three areas', async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter(routes)] });
    const harness = await RouterTestingHarness.create('/home');
    const http = TestBed.inject(HttpTestingController);
    const finishedAt = new Date().toISOString();
    const startedAt = new Date(Date.now() - 6 * 60 * 1000).toISOString();
    http.expectOne('/api/personalities').flush([]);
    http.expectOne('/api/cases').flush([
      { caseId: 'nora', defaults: { personalityId: 'neutral', avatar: 'Jane' }, compatibleAvatars: ['Jane'], doorNote: { name: 'Nora Bell', age: 23, sex: 'female', reasonForVisit: 'Knee pain' } },
      { caseId: 'maya', defaults: { personalityId: 'neutral', avatar: 'Victoria' }, compatibleAvatars: ['Victoria'], doorNote: { name: 'Maya Reed', age: 35, sex: 'female', reasonForVisit: 'Double vision' } },
    ]);
    http.expectOne('/api/interviews').flush([{
      id: 'interview-1', caseId: 'maya', patientName: 'Maya Reed', reasonForVisit: 'Double vision', avatar: 'Victoria',
      personalityLabel: 'Neutral', startedAt, finishedAt, factsRevealed: 12, factsTotal: 15, weightedPercent: 80, diagnosis: 'identified',
      coverage: { complaint: 'followedUp', symptoms: 'asked', other: 'notYet', history: 'notYet', medication: 'asked', lifestyle: 'notYet', family: 'notYet', worries: 'notYet' },
    }]);
    harness.detectChanges();
    const root = harness.routeNativeElement!;
    expect(root.querySelector('.band-metrics')?.textContent).toContain('6 min');
    expect(root.querySelector('.tone-high .score')?.textContent).toContain('80%');
    expect(root.querySelector('app-progress-strip')?.textContent).toContain('Nora Bell');
    expect([...root.querySelectorAll('.area')].map((area) => area.getAttribute('href'))).toEqual(['/cases', '/personalities', '/history']);
    expect(root.querySelector('a[href="/cases"]')?.textContent).toContain('2 patients');
    expect(root.querySelector('.dx .dial-label')?.textContent).toContain('100%');
    expect(root.querySelector('.spots')?.textContent).toContain('Practise next: Other symptoms');
    http.verify();
  });
});
