import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [App], providers: [provideRouter([])] }).compileComponents();
  });

  it('shows the desktop sidebar and lets the header collapse it to an icon rail', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const shell = fixture.nativeElement as HTMLElement;
    const toggle = shell.querySelector<HTMLButtonElement>('.navigation-toggle')!;

    expect(shell.querySelector('aside nav')?.textContent).toContain('Cases');
    expect(shell.querySelector('aside img')?.getAttribute('src')).toBe('ninti-logo.png');
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(toggle.getAttribute('aria-label')).toBe('Hide navigation');
    toggle.click();
    fixture.detectChanges();
    expect(shell.querySelector('.shell')?.classList).toContain('rail');
    expect(shell.querySelector('aside nav')?.textContent).toContain('Cases');
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(toggle.getAttribute('aria-label')).toBe('Show navigation');
  });
});
