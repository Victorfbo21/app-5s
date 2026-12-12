/**
 * Contratos compartilhados entre web e api.
 * Regra: apenas tipos/constantes puros — nada de infraestrutura ou dependências de runtime.
 * Importe sempre com `import type` para que nada deste pacote vá para o runtime.
 */

export interface HealthResponse {
  status: 'ok';
  /** Tempo de atividade do processo, em segundos. */
  uptime: number;
  /** Data/hora ISO 8601 da resposta. */
  timestamp: string;
}
