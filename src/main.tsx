import {StrictMode} from 'react'
import {createRoot} from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import {DevSupport} from "@react-buddy/ide-toolbox";
import {ComponentPreviews, useInitial} from "./dev";
import {registerPreloadErrorHandler} from "./utils/lazyWithRetry";
import {installGlobalErrorHandlers} from "./utils/logger";

installGlobalErrorHandlers();
registerPreloadErrorHandler();

// Ensure any legacy Service Worker & Workbox caches are removed automatically on load
if ('serviceWorker' in navigator) {
    navigator.serviceWorker.getRegistrations().then((registrations) => {
        for (const registration of registrations) {
            registration.unregister().catch(() => {});
        }
    }).catch(() => {});
}
if ('caches' in window) {
    caches.keys().then((keys) => {
        for (const key of keys) {
            caches.delete(key).catch(() => {});
        }
    }).catch(() => {});
}

createRoot(document.getElementById('root')!).render(
    <StrictMode>
        <DevSupport ComponentPreviews={ComponentPreviews}
                    useInitialHook={useInitial}
        >
            <App/>
        </DevSupport>
    </StrictMode>,
)
