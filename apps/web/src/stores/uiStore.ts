import { create } from 'zustand';
import { persist } from 'zustand/middleware';

type UiState = {
  sidebarOpen: boolean;
  toggleSidebar: () => void;
};

export const UI_STORE_KEY = 'qualidade5s-ui';

/** Preferências de interface que valem para o app inteiro (persistidas no localStorage). */
export const useUiStore = create<UiState>()(
  persist(
    (set) => ({
      sidebarOpen: true,
      toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),
    }),
    {
      name: UI_STORE_KEY,
      partialize: (state) => ({ sidebarOpen: state.sidebarOpen }),
    },
  ),
);
