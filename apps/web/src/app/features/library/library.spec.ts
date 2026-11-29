import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../app.routes';

const personalities = [{ id: 'neutral', label: 'Neutral', description: '', builtIn: true, speakingStyle: 'plain', traits: { anxiety: 1, talkativeness: 2, openness: 3, trustAtStart: 3, healthLiteracy: 2, humour: 1 } }];

describe('Case routes', () => {
  it('opens the homepage, links to Home, and requests a selected door note from its URL', async () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter(routes)],
    });

    const harness = await RouterTestingHarness.create('/');
    const http = TestBed.inject(HttpTestingController);
    expect(TestBed.inject(Router).url).toBe('/homepage');
    const home = harness.routeNativeElement;
    expect(home?.querySelector('h1')?.textContent?.trim()).toBe('Ninti');
    expect(home?.querySelector('picture img')?.getAttribute('src')).toBe('consultation-hero.gif');
    const start = home?.querySelector('a');
    expect(start?.getAttribute('href')).toBe('/home');
    expect(start?.textContent).toContain('Step into the clinic');
    http.expectNone('/api/cases');
    await harness.navigateByUrl('/cases');
    http.expectOne('/api/personalities').flush(personalities);
    http.expectOne('/api/cases').flush([
      {
        caseId: 'agentclinic-medqa-extended-001',
        defaults: { personalityId: 'neutral', avatar: 'Nicole' },
        compatibleAvatars: ['Nicole'],
        doorNote: { name: 'Maya Reed', age: 35, sex: 'female', reasonForVisit: 'Double vision' },
      },
      {
        caseId: 'agentclinic-medqa-extended-003',
        defaults: { personalityId: 'neutral', avatar: 'Nicole' },
        compatibleAvatars: ['Nicole'],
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
    expect(harness.routeNativeElement?.textContent).toContain('Female · 35 years old');
    expect(harness.routeNativeElement?.textContent).toContain('Male · 8 months old');
    expect(harness.routeNativeElement?.textContent).toContain('Who are you seeing today?');
    const href = harness.routeNativeElement?.querySelector('.case-card a')?.getAttribute('href');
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

  it('adds a saved case to the catalog from the creation dialog', async () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter(routes)],
    });
    const harness = await RouterTestingHarness.create('/cases');
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('/api/personalities').flush(personalities);
    http.expectOne('/api/cases').flush([]);
    await harness.fixture.whenStable();
    harness.detectChanges();

    const root = harness.routeNativeElement!;
    const dialog = root.querySelector<HTMLDialogElement>('dialog')!;
    dialog.showModal = vi.fn();
    dialog.close = vi.fn();
    [...root.querySelectorAll<HTMLButtonElement>('button')].find((button) => button.textContent?.includes('Build a patient'))!.click();
    expect(dialog.showModal).toHaveBeenCalledOnce();
    harness.detectChanges();
    const values = {
      name: 'Example Patient',
      age: '59',
      sex: 'female',
      reasonForVisit: 'Cough',
      diagnosis: 'Private diagnosis',
      avatar: 'Angela',
      presentingComplaint: 'It’s worse at night.',
    };
    for (const [field, value] of Object.entries(values)) {
      // History fields bind their control name dynamically, so there is no attribute to select by.
      const selector = field === 'presentingComplaint' ? '.history textarea' : `[formcontrolname="${field}"]`;
      const control = dialog.querySelector<HTMLInputElement>(selector)!;
      control.value = value;
      control.dispatchEvent(
        new Event(control.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }),
      );
    }
    dialog
      .querySelector('form')!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    const request = http.expectOne({ method: 'POST', url: '/api/cases' });
    expect(request.request.body).toMatchObject({
      name: values.name,
      diagnosis: values.diagnosis,
      age: 59,
      history: { presentingComplaint: values.presentingComplaint },
    });
    request.flush({
      caseId: 'created-example',
      defaults: { personalityId: 'neutral', avatar: 'Angela' },
      compatibleAvatars: ['Angela'],
      doorNote: {
        name: values.name,
        age: 59,
        sex: 'female',
        reasonForVisit: values.reasonForVisit,
      },
    });
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(dialog.close).toHaveBeenCalledOnce();
    const card = root.querySelector('a[href="/consultation/created-example"]')?.closest('li');
    expect(card?.textContent).toContain('Female · 59 years old');
    expect(root.textContent).not.toContain('Private diagnosis');
    http.verify();
  });

  it('deletes a case through its settings popup', async () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter(routes)],
    });
    const harness = await RouterTestingHarness.create('/cases');
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('/api/personalities').flush(personalities);
    http.expectOne('/api/cases').flush([
      {
        caseId: 'created-example',
        defaults: { personalityId: 'neutral', avatar: 'Nicole' },
        compatibleAvatars: ['Nicole'],
        doorNote: { name: 'Example Patient', age: 59, sex: 'female', reasonForVisit: 'Cough' },
      },
    ]);
    await harness.fixture.whenStable();
    harness.detectChanges();

    const root = harness.routeNativeElement!;
    const settings = root.querySelector<HTMLButtonElement>('.case-settings-button')!;
    settings.click();
    harness.detectChanges();
    const actions = root.querySelectorAll<HTMLButtonElement>('.case-options button');
    expect(actions).toHaveLength(1);
    expect(actions[0].textContent).toContain('Delete case');
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    try {
      actions[0].click();
      http
        .expectOne({ method: 'DELETE', url: '/api/cases/created-example' })
        .flush(null, { status: 204, statusText: 'No Content' });
      await harness.fixture.whenStable();
      harness.detectChanges();
      expect(root.textContent).toContain('No cases available.');
      http.verify();
    } finally {
      confirm.mockRestore();
    }
  });
});
