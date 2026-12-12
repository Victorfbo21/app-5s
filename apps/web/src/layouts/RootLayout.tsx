import { House, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { NavLink, Outlet } from 'react-router';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useUiStore } from '@/stores/uiStore';

export function RootLayout() {
  const sidebarOpen = useUiStore((state) => state.sidebarOpen);
  const toggleSidebar = useUiStore((state) => state.toggleSidebar);

  return (
    <div className="flex min-h-screen flex-col">
      <header className="flex items-center gap-3 bg-primary px-4 py-3 text-primary-foreground">
        <Button
          variant="ghost"
          size="icon"
          className="text-primary-foreground hover:bg-white/10 hover:text-primary-foreground"
          onClick={toggleSidebar}
          aria-expanded={sidebarOpen}
          aria-controls="sidebar"
          aria-label={sidebarOpen ? 'Recolher menu' : 'Expandir menu'}
        >
          {sidebarOpen ? (
            <PanelLeftClose aria-hidden="true" />
          ) : (
            <PanelLeftOpen aria-hidden="true" />
          )}
        </Button>
        <strong className="text-lg">Qualidade 5S</strong>
      </header>

      <div className="flex flex-1">
        <aside id="sidebar" hidden={!sidebarOpen} className="w-56 shrink-0 border-r bg-muted p-3">
          <nav aria-label="Navegação principal">
            <NavLink
              to="/"
              end
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium hover:bg-accent hover:text-accent-foreground',
                  isActive && 'bg-secondary text-secondary-foreground',
                )
              }
            >
              <House className="size-4" aria-hidden="true" />
              Início
            </NavLink>
          </nav>
        </aside>

        <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
