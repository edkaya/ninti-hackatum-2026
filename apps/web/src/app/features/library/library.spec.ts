import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../app.routes';

describe('Case routes', () => {
  it('opens the catalog at home and requests a selected door note from its URL', async () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter(routes)],
    });

    const harness = await RouterTestingHarness.create('/');
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('/api/cases').flush([
      {
        caseId: 'agentclinic-medqa-extended-001',
        personaId: 'default',
        doorNote: { name: 'Maya Reed', age: 35, sex: 'female', reasonForVisit: 'Double vision' },
      },
      {
        caseId: 'agentclinic-medqa-extended-003',
        personaId: 'default',
        doorNote: {
          name: 'Leo Shaw',
          age: 8 / 12,
          sex: 'male',
          reasonForVisit: 'Feeding difficulties',
        },
      },
    ]);
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(TestBed.inject(Router).url).toBe('/cases');
    expect(harness.routeNativeElement?.textContent).toContain('Maya Reed (F, 35)');
    expect(harness.routeNativeElement?.textContent).toContain('Leo Shaw (M, 8 mo)');
    const href = harness.routeNativeElement?.querySelector('a')?.getAttribute('href');
    expect(href).toBe('/consultation/agentclinic-medqa-extended-001');

    await harness.navigateByUrl(href!);
    http.expectOne('/api/cases/agentclinic-medqa-extended-001/door-note').flush(null, {
      status: 404,
      statusText: 'Not Found',
    });
    harness.detectChanges();
    expect(harness.routeNativeElement?.querySelector('[role=alert]')?.textContent).toContain(
      'could not be loaded',
    );

    await harness.navigateByUrl('/consultation');
    http.expectOne('/api/patient').flush(null, { status: 404, statusText: 'Not Found' });
    http.verify();
  });
});
