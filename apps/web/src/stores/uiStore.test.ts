import { describe, expect, it } from 'vitest';
import { UI_STORE_KEY, useUiStore } from './uiStore';

describe('useUiStore', () => {
  it('começa com a sidebar aberta', () => {
    expect(useUiStore.getState().sidebarOpen).toBe(true);
  });

  it('alterna a sidebar e persiste a preferência', () => {
    useUiStore.getState().toggleSidebar();

    expect(useUiStore.getState().sidebarOpen).toBe(false);
    expect(JSON.parse(localStorage.getItem(UI_STORE_KEY) ?? '{}')).toMatchObject({
      state: { sidebarOpen: false },
    });
  });
});
