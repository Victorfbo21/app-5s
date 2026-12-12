import { useHealth } from './useHealth';

export function HealthStatus() {
  const health = useHealth();

  if (health.status === 'loading') {
    return <p className="status">Verificando API…</p>;
  }

  if (health.status === 'error') {
    return (
      <p className="status status--error" role="alert">
        API indisponível: {health.message}
      </p>
    );
  }

  return <p className="status status--ok">API online — uptime de {health.data.uptime}s</p>;
}
