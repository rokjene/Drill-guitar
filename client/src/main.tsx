import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

// Service worker temporarily disabled for cache clearing
// Uncomment after clearing browser cache
/*
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js')
      .then(registration => {
        console.log('SW registered: ', registration);
        
        // Handle updates
        registration.addEventListener('updatefound', () => {
          const newWorker = registration.installing;
          
          newWorker?.addEventListener('statechange', () => {
            if (newWorker.state === 'installed') {
              if (navigator.serviceWorker.controller) {
                // New update available
                if (confirm('Nova verzija aplikacije je na voljo! Osveži za posodobitev?')) {
                  window.location.reload();
                }
              } else {
                // Content is cached for first time
                console.log('Aplikacija je sedaj na voljo za uporabo brez internetne povezave!');
              }
            }
          });
        });
      })
      .catch(registrationError => {
        console.log('SW registration failed: ', registrationError);
      });
  });
}
*/

createRoot(document.getElementById("root")!).render(<App />);
