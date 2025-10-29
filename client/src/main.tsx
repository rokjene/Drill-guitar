import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

// Aggressively clear all service workers and caches
if ('serviceWorker' in navigator) {
  // Listen for messages from service worker
  navigator.serviceWorker.addEventListener('message', event => {
    if (event.data && event.data.type === 'SW_SELF_DESTRUCT') {
      console.log('Received self-destruct message from service worker');
      navigator.serviceWorker.getRegistrations().then(registrations => {
        registrations.forEach(registration => registration.unregister());
      });
    }
  });
  
  // Immediately unregister all service workers
  navigator.serviceWorker.getRegistrations().then(registrations => {
    for (const registration of registrations) {
      registration.unregister().then(() => {
        console.log('Service worker unregistered successfully');
      });
    }
  });
  
  // Clear all caches
  if ('caches' in window) {
    caches.keys().then(names => {
      for (const name of names) {
        caches.delete(name).then(() => {
          console.log('Cache deleted:', name);
        });
      }
    });
  }
}

createRoot(document.getElementById("root")!).render(<App />);
