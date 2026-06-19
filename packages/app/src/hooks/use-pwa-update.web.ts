import { useCallback, useEffect, useState } from "react";

export interface PWAUpdateState {
  waiting: boolean;
  update: () => void;
}

/**
 * PWA update hook for web. Detects when a new service worker is waiting
 * and provides a function to activate it.
 *
 * @example
 * ```tsx
 * const { waiting, update } = usePWAUpdate();
 *
 * if (waiting) {
 *   return <UpdatePrompt onUpdate={update} />;
 * }
 * ```
 */
export function usePWAUpdate(): PWAUpdateState {
  const [waiting, setWaiting] = useState(false);
  const [registration, setRegistration] = useState<ServiceWorkerRegistration | null>(null);

  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
      return;
    }

    const setupServiceWorker = () => {
      navigator.serviceWorker.ready
        .then((reg) => {
          setRegistration(reg);

          // Check if there's already a waiting worker
          if (reg.waiting) {
            setWaiting(true);
          }

          // Listen for new waiting workers
          const handleUpdateFound = () => {
            const newWorker = reg.installing;
            if (!newWorker) return;

            const handleStateChange = () => {
              if (newWorker.state === "installed" && reg.waiting) {
                setWaiting(true);
              }
            };

            newWorker.addEventListener("statechange", handleStateChange);
          };

          reg.addEventListener("updatefound", handleUpdateFound);

          return reg;
        })
        .catch((error) => {
          console.error("Service worker setup failed:", error);
        });
    };

    setupServiceWorker();

    // Listen for controller change - indicates new worker activated
    const handleControllerChange = () => {
      window.location.reload();
    };

    navigator.serviceWorker.addEventListener("controllerchange", handleControllerChange);

    return () => {
      navigator.serviceWorker.removeEventListener("controllerchange", handleControllerChange);
    };
  }, []);

  const update = useCallback(() => {
    if (registration?.waiting) {
      // Tell the waiting service worker to skip waiting and become active
      registration.waiting.postMessage({ type: "SKIP_WAITING" }, [window.location.origin]);
      // The controllerchange listener will reload the page
    }
  }, [registration]);

  return { waiting, update };
}
