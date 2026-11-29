import {StrictMode} from 'react'
import {createRoot} from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import {DevSupport} from "@react-buddy/ide-toolbox";
import {ComponentPreviews, useInitial} from "./dev";
import {registerPreloadErrorHandler} from "./utils/lazyWithRetry";
import {installGlobalErrorHandlers} from "./utils/logger";
import {registerSW} from "virtual:pwa-register";

installGlobalErrorHandlers();
registerPreloadErrorHandler();
registerSW({
    immediate: true,
    onRegisterError() {
        // Crawlers (e.g. Googlebot WRS) and restricted contexts reject SW registration; ignore to avoid unhandledrejection noise.
    },
});

createRoot(document.getElementById('root')!).render(
    <StrictMode>
        <DevSupport ComponentPreviews={ComponentPreviews}
                    useInitialHook={useInitial}
        >
            <App/>
        </DevSupport>
    </StrictMode>,
)
