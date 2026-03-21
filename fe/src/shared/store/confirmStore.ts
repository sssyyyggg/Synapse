import { create } from 'zustand';

interface ConfirmState {
  isOpen: boolean;
  message: string;
  resolve: ((value: boolean) => void) | null;
  showConfirm: (message: string) => Promise<boolean>;
  confirm: () => void;
  cancel: () => void;
}

export const useConfirmStore = create<ConfirmState>((set, get) => ({
  isOpen: false,
  message: '',
  resolve: null,
  showConfirm: (message) => {
    return new Promise((resolve) => {
      set({ isOpen: true, message, resolve });
    });
  },
  confirm: () => {
    get().resolve?.(true);
    set({ isOpen: false, resolve: null });
  },
  cancel: () => {
    get().resolve?.(false);
    set({ isOpen: false, resolve: null });
  }
}));
