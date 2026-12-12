import { randomUUID } from 'node:crypto';
import type { RequestHandler } from 'express';

const HEADER = 'X-Request-Id';
const VALID_ID = /^[\w-]{1,128}$/;

/** Reaproveita o X-Request-Id recebido (se válido) ou gera um novo, e o devolve na resposta. */
export const requestId: RequestHandler = (req, res, next) => {
  const incoming = req.get(HEADER);
  req.id = incoming && VALID_ID.test(incoming) ? incoming : randomUUID();
  res.setHeader(HEADER, req.id);
  next();
};
