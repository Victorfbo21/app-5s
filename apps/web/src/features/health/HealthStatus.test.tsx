import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HealthStatus } from './HealthStatus';

afterEach(() => vi.unstubAllGlobals());

describe('HealthStatus', () => {
  it('exibe o status quando a API responde', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          new Response(
            JSON.stringify({ status: 'ok', uptime: 42, timestamp: new Date().toISOString() }),
          ),
        ),
    );

    render(<HealthStatus />);

    expect(await screen.findByText(/API online — uptime de 42s/)).toBeInTheDocument();
  });

  it('exibe erro quando a API falha', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 503 })));

    render(<HealthStatus />);

    expect(await screen.findByRole('alert')).toHaveTextContent('HTTP 503');
  });
});
