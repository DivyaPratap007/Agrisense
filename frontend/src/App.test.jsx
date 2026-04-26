import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import App from './App';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';

vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('not authenticated'))));

function renderApp(route = '/') {
  return render(
    <MemoryRouter initialEntries={[route]}>
      <ThemeProvider>
        <ToastProvider>
          <AuthProvider>
            <App />
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>
    </MemoryRouter>,
  );
}

describe('App', () => {
  it('renders landing page brand', async () => {
    renderApp('/');
    expect(await screen.findByRole('heading', { name: 'AgriSense' })).toBeInTheDocument();
  });
});
