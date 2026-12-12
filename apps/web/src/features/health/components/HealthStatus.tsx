import { CircleAlert, CircleCheck, LoaderCircle } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useHealth } from '../hooks/useHealth';

export function HealthStatus() {
  const health = useHealth();

  if (health.status === 'loading') {
    return (
      <Alert role="status" className="border-transparent bg-muted text-muted-foreground">
        <LoaderCircle className="animate-spin" aria-hidden="true" />
        <AlertDescription>Verificando API…</AlertDescription>
      </Alert>
    );
  }

  if (health.status === 'error') {
    return (
      <Alert variant="destructive">
        <CircleAlert aria-hidden="true" />
        <AlertDescription>API indisponível: {health.message}</AlertDescription>
      </Alert>
    );
  }

  return (
    <Alert role="status" className="border-eco/30 bg-eco/10 text-eco">
      <CircleCheck aria-hidden="true" />
      <AlertDescription className="text-foreground">
        API online — uptime de {health.data.uptime}s
      </AlertDescription>
    </Alert>
  );
}
