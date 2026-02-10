/**
 * React hooks for accessing the ChatGPT-specific `window.openai` API.
 *
 * These are optional ChatGPT extensions — they only work when the widget
 * is hosted inside ChatGPT. In other MCP Apps hosts, `window.openai`
 * will be undefined.
 */
import { useCallback, useSyncExternalStore } from "react";

// ─── Types ───────────────────────────────────────────────────────────

interface OpenAIRequestModalParams {
    template?: string;
    params?: Record<string, unknown>;
}

interface OpenAIRequestDisplayModeParams {
    mode: "inline" | "fullscreen" | "pip";
}

interface OpenAIUploadFileResult {
    fileId: string;
}

interface OpenAIGetFileDownloadUrlResult {
    downloadUrl: string;
}

interface OpenAIGlobal {
    // State & data
    toolInput?: unknown;
    toolOutput?: unknown;
    toolResponseMetadata?: unknown;
    widgetState?: unknown;
    setWidgetState?: (state: unknown) => void;

    // Widget runtime APIs
    callTool?: (name: string, args: Record<string, unknown>) => Promise<unknown>;
    sendFollowUpMessage?: (params: { prompt: string }) => Promise<void>;
    uploadFile?: (file: File) => Promise<OpenAIUploadFileResult>;
    getFileDownloadUrl?: (params: { fileId: string }) => Promise<OpenAIGetFileDownloadUrlResult>;
    requestDisplayMode?: (params: OpenAIRequestDisplayModeParams) => Promise<unknown>;
    requestModal?: (params: OpenAIRequestModalParams) => Promise<unknown>;
    requestClose?: () => Promise<void>;
    requestCheckout?: (params: unknown) => Promise<unknown>;
    notifyIntrinsicHeight?: (params: unknown) => void;
    openExternal?: (params: { href: string }) => Promise<void>;
    setOpenInAppUrl?: (params: { href: string }) => void;

    // Context
    theme?: string;
    displayMode?: string;
    maxHeight?: number;
    safeArea?: unknown;
    view?: string;
    userAgent?: string;
    locale?: string;
}

declare global {
    interface Window {
        openai?: OpenAIGlobal;
    }
}

// ─── Core hook: subscribe to window.openai availability ──────────────

function getSnapshot(): OpenAIGlobal | undefined {
    return window.openai;
}

function getServerSnapshot(): OpenAIGlobal | undefined {
    return undefined;
}

/**
 * A stable reference doesn't work for `useSyncExternalStore` since
 * window.openai could appear at any time (injected by the host).
 * Instead, poll on an interval and notify subscribers.
 */
const listeners = new Set<() => void>();
let cachedOpenAI: OpenAIGlobal | undefined = undefined;

function checkForOpenAI() {
    const current = window.openai;
    if (current !== cachedOpenAI) {
        cachedOpenAI = current;
        for (const listener of listeners) {
            listener();
        }
    }
}

// Poll every 500ms for the global to appear
if (typeof window !== "undefined") {
    setInterval(checkForOpenAI, 500);
    // Also check immediately on load
    checkForOpenAI();
}

function subscribe(callback: () => void) {
    listeners.add(callback);
    return () => listeners.delete(callback);
}

/**
 * Returns `window.openai` if available, or `undefined` if the host
 * hasn't injected it (e.g. non-ChatGPT host).
 */
export function useOpenAI(): OpenAIGlobal | undefined {
    return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

// ─── Convenience hooks ───────────────────────────────────────────────

/**
 * Returns `true` once `window.openai` is available.
 */
export function useOpenAIAvailable(): boolean {
    const openai = useOpenAI();
    return openai !== undefined;
}

/**
 * Hook for calling `window.openai.requestModal`.
 * Returns `{ requestModal, supported }`.
 */
export function useRequestModal() {
    const openai = useOpenAI();
    const supported = openai?.requestModal !== undefined;

    const requestModal = useCallback(
        async (params: OpenAIRequestModalParams = {}) => {
            if (!openai?.requestModal) {
                throw new Error("window.openai.requestModal is not available");
            }
            return openai.requestModal(params);
        },
        [openai],
    );

    return { requestModal, supported };
}

/**
 * Hook for calling `window.openai.requestClose`.
 */
export function useRequestClose() {
    const openai = useOpenAI();
    const supported = openai?.requestClose !== undefined;

    const requestClose = useCallback(async () => {
        if (!openai?.requestClose) {
            throw new Error("window.openai.requestClose is not available");
        }
        return openai.requestClose();
    }, [openai]);

    return { requestClose, supported };
}

/**
 * Hook for calling `window.openai.requestDisplayMode`.
 */
export function useRequestDisplayMode() {
    const openai = useOpenAI();
    const supported = openai?.requestDisplayMode !== undefined;

    const requestDisplayMode = useCallback(
        async (params: OpenAIRequestDisplayModeParams) => {
            if (!openai?.requestDisplayMode) {
                throw new Error("window.openai.requestDisplayMode is not available");
            }
            return openai.requestDisplayMode(params);
        },
        [openai],
    );

    return { requestDisplayMode, supported };
}

/**
 * Hook for file upload via `window.openai.uploadFile`.
 */
export function useUploadFile() {
    const openai = useOpenAI();
    const supported = openai?.uploadFile !== undefined;

    const uploadFile = useCallback(
        async (file: File) => {
            if (!openai?.uploadFile) {
                throw new Error("window.openai.uploadFile is not available");
            }
            return openai.uploadFile(file);
        },
        [openai],
    );

    return { uploadFile, supported };
}

/**
 * Hook for opening external links via `window.openai.openExternal`.
 */
export function useOpenExternal() {
    const openai = useOpenAI();
    const supported = openai?.openExternal !== undefined;

    const openExternal = useCallback(
        async (href: string) => {
            if (!openai?.openExternal) {
                throw new Error("window.openai.openExternal is not available");
            }
            return openai.openExternal({ href });
        },
        [openai],
    );

    return { openExternal, supported };
}

export type { OpenAIGlobal, OpenAIRequestModalParams };
