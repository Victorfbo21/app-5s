import { HealthStatus } from '@/features/health';

export function HomePage() {
  return (
    <section>
      <h1>Bem-vindo</h1>
      <HealthStatus />
    </section>
  );
}
