import request from 'supertest';
import { describe, expect, it } from 'vitest';
import type { HealthResponse } from '@qualidade5s/shared';
import { createApp } from '../src/app.js';

const app = createApp();

describe('GET /health', () => {
  it('responde 200 com o contrato HealthResponse', async () => {
    const res = await request(app).get('/health');

    expect(res.status).toBe(200);
    const body = res.body as HealthResponse;
    expect(body.status).toBe('ok');
    expect(typeof body.uptime).toBe('number');
    expect(Number.isNaN(Date.parse(body.timestamp))).toBe(false);
  });

  it('gera um X-Request-Id quando não recebe um', async () => {
    const res = await request(app).get('/health');
    expect(res.headers['x-request-id']).toMatch(/^[\w-]+$/);
  });

  it('reaproveita o X-Request-Id recebido', async () => {
    const res = await request(app).get('/health').set('X-Request-Id', 'abc-123');
    expect(res.headers['x-request-id']).toBe('abc-123');
  });
});

describe('rotas inexistentes', () => {
  it('responde 404 com o requestId no corpo', async () => {
    const res = await request(app).get('/nao-existe');
    expect(res.status).toBe(404);
    expect(res.body.error.requestId).toBe(res.headers['x-request-id']);
  });
});
