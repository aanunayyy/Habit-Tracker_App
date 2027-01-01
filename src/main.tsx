import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

// Register service worker safely with automatic update activation
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  registerSW({
    immediate: true,
    onRegisteredSW(_swUrl, registration) {
      if (registration) {
        // Check for updated app versions periodically without touching user data
        window.setInterval(() => {
          void registration.update();
        }, 60 * 60 * 1000);
      }
    },
    onRegisterError() {
      // Service worker registration may be restricted inside some sandboxed frames.
    },
  });
}

createRoot(document.getElementById('root')!).render(<App />);
