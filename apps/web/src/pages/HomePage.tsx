import { HealthStatus } from '@/features/health';

export function HomePage() {
  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold text-primary">Bem-vindo</h1>
      <HealthStatus />
    </section>
  );
}
