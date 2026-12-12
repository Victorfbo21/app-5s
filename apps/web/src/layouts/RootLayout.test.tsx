import { fireEvent, render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it } from 'vitest';
import { RootLayout } from './RootLayout';

function renderLayout() {
  const router = createMemoryRouter([
    { path: '/', element: <RootLayout />, children: [{ index: true, element: <p>Conteúdo</p> }] },
  ]);
  return render(<RouterProvider router={router} />);
}

describe('RootLayout', () => {
  it('recolhe e expande a navegação principal', () => {
    renderLayout();

    expect(screen.getByRole('navigation', { name: 'Navegação principal' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Recolher menu' }));
    expect(
      screen.queryByRole('navigation', { name: 'Navegação principal' }),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Expandir menu' }));
    expect(screen.getByRole('navigation', { name: 'Navegação principal' })).toBeInTheDocument();
  });
});
