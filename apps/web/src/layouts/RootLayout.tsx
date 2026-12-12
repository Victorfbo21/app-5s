import { Outlet } from 'react-router';

export function RootLayout() {
  return (
    <div className="layout">
      <header className="layout__header">
        <strong>Qualidade 5S</strong>
      </header>
      <main className="layout__main">
        <Outlet />
      </main>
    </div>
  );
}
