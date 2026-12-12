declare global {
  namespace Express {
    interface Request {
      /** Identificador único da requisição (middleware requestId). */
      id: string;
    }
  }
}

export {};
