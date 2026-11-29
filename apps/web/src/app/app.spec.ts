import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { App } from './app';
import { routes } from './app.routes';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [App], providers: [provideRouter(routes)] }).compileComponents();
  });

  it('renders the homepage without the sidebar or top bar', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await TestBed.inject(Router).navigateByUrl('/homepage');
    fixture.detectChanges();
    const shell = fixture.nativeElement as HTMLElement;

    expect(shell.querySelector('.sidebar')).toBeNull();
    expect(shell.querySelector('.top-bar')).toBeNull();
    expect(shell.querySelector('.shell')?.classList.contains('with-sidebar')).toBe(false);
    expect(shell.querySelector('.hero h1 img')?.getAttribute('src')).toBe('ninti-logo.png');
    expect(shell.querySelector('.hero h1 span')?.textContent).toBe('Ninti');
  });

  it('shows the desktop sidebar and lets the header collapse it to an icon rail', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const shell = fixture.nativeElement as HTMLElement;
    const toggle = shell.querySelector<HTMLButtonElement>('.navigation-toggle')!;

    expect(shell.querySelector('aside nav')?.textContent).toContain('Cases');
    expect(shell.querySelector('aside img')?.getAttribute('src')).toBe('ninti-logo.png');
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(toggle.getAttribute('aria-label')).toBe('Collapse navigation');
    toggle.click();
    fixture.detectChanges();
    expect(shell.querySelector('.shell')?.classList).toContain('rail');
    expect(shell.querySelector('aside nav')?.textContent).toContain('Cases');
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(toggle.getAttribute('aria-label')).toBe('Expand navigation');
  });
});
