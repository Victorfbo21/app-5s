import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';
import { useUiStore } from '@/stores/uiStore';

const initialUiState = useUiStore.getState();

afterEach(() => {
  cleanup();
  localStorage.clear();
  useUiStore.setState(initialUiState, true);
});
