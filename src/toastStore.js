import { playUiClick } from './soundEngine.js';

let toastListeners = [];

export function showToast(message, type = 'info', title = '') {
  const id = Date.now() + Math.random().toString(36).substring(2, 6);
  const toastItem = { id, message, type, title };
  toastListeners.forEach((fn) => fn({ action: 'add', toast: toastItem }));

  if (type === 'error') {
    playUiClick('error');
  } else {
    playUiClick('soft');
  }

  return id;
}

export const toast = {
  success: (msg, title) => showToast(msg, 'success', title),
  info: (msg, title) => showToast(msg, 'info', title),
  warning: (msg, title) => showToast(msg, 'warning', title),
  error: (msg, title) => showToast(msg, 'error', title),
};

export function subscribeToasts(handler) {
  toastListeners.push(handler);
  return () => {
    toastListeners = toastListeners.filter((fn) => fn !== handler);
  };
}
