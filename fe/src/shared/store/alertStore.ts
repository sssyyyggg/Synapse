import { create } from 'zustand';

interface AlertState {
  isOpen: boolean;
  message: string;
  type: 'info' | 'success' | 'error' | 'warning';
  showAlert: (message: string, type?: 'info' | 'success' | 'error' | 'warning', duration?: number) => void;
  hideAlert: () => void;
}

export const useAlertStore = create<AlertState>((set) => ({
  isOpen: false,
  message: '',
  type: 'info',
  showAlert: (message, type = 'info', duration = 3000) => {
    set({ isOpen: true, message, type });
    if (duration > 0) {
      setTimeout(() => {
        set({ isOpen: false });
      }, duration);
    }
  },
  hideAlert: () => set({ isOpen: false })
}));
