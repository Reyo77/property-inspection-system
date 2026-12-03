import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen, fireEvent } from '@testing-library/react';
import { I18nProvider } from './i18n';
import { App } from './App';

function renderAt(path: string) {
  window.history.pushState({}, '', path);
  return render(<I18nProvider><App /></I18nProvider>);
}

afterEach(cleanup);

describe('public site', () => {
  it('shows the home page and switches to French', () => {
    window.localStorage.clear();
    renderAt('/?lang=en');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Move-in inspection');
    fireEvent.click(screen.getByRole('button', { name: 'Français' }));
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Inspection d’emménagement');
    expect(document.documentElement.lang).toBe('fr');
  });
  it('has privacy, terms and contact pages', () => {
    renderAt('/privacy-policy?lang=en');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Privacy policy');
  });
  it('terms page in French', () => {
    renderAt('/terms?lang=fr');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Conditions d’utilisation');
  });
  it('contact lists email and both offices', () => {
    renderAt('/contact?lang=en');
    expect(screen.getByText('b.chandarealtyinc@hotmail.com')).toBeTruthy();
    expect(screen.getByText(/1111 St-Urban/)).toBeTruthy();
    expect(screen.getByText(/350 Boul. De Maisonneuve/)).toBeTruthy();
  });
  it('unknown page shows not found', () => {
    renderAt('/nope?lang=en');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Page not found');
  });
});
