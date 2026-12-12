import type { RequestHandler } from 'express';
import type { HealthResponse } from '@qualidade5s/shared';

export const getHealth: RequestHandler = (_req, res) => {
  const body: HealthResponse = {
    status: 'ok',
    uptime: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  };
  res.json(body);
};
