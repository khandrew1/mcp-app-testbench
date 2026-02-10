/**
 * @file window.openai API Testbench
 *
 * A standalone testbench that exclusively uses the ChatGPT-specific
 * `window.openai` API surface — no MCP Apps bridge (`useApp`).
 */
import { StrictMode, useCallback, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import styles from "./openai-api-app.module.css";
import {
    useOpenAI,
    useRequestModal,
    useRequestClose,
    useRequestDisplayMode,
    useUploadFile,
    useOpenExternal,
} from "./hooks/use-openai";
import type { OpenAIGlobal } from "./hooks/use-openai";

type TabId = "state" | "apis" | "context" | "inspector";

// ═════════════════════════════════════════════════════════════════════
// Root
// ═════════════════════════════════════════════════════════════════════

function OpenAIApiApp() {
    const openai = useOpenAI();
    const available = openai !== undefined;
    const [activeTab, setActiveTab] = useState<TabId>("state");

    if (!available) {
        return (
            <main className={styles.container}>
                <div className={styles.header}>
                    <h2>window.openai Testbench</h2>
                    <span className={`${styles.badge} ${styles.error}`}>Not Available</span>
                </div>
                <div className={styles.section}>
                    <p style={{ margin: 0, fontSize: "12px", color: "#666" }}>
                        <code>window.openai</code> is <code>undefined</code>.
                        This testbench requires a ChatGPT host that injects the global.
                    </p>
                </div>
            </main>
        );
    }

    return (
        <main className={styles.container}>
            <div className={styles.header}>
                <h2>window.openai Testbench</h2>
                <span className={`${styles.badge} ${styles.connected}`}>Available</span>
            </div>

            <div className={styles.tabs}>
                {(
                    [
                        ["state", "State & Data"],
                        ["apis", "Runtime APIs"],
                        ["context", "Context"],
                        ["inspector", "Raw Inspector"],
                    ] as const
                ).map(([id, label]) => (
                    <button
                        key={id}
                        className={`${styles.tab} ${activeTab === id ? styles.active : ""}`}
                        onClick={() => setActiveTab(id)}
                    >
                        {label}
                    </button>
                ))}
            </div>

            {activeTab === "state" && <StateTab openai={openai} />}
            {activeTab === "apis" && <RuntimeApisTab openai={openai} />}
            {activeTab === "context" && <ContextTab openai={openai} />}
            {activeTab === "inspector" && <InspectorTab openai={openai} />}
        </main>
    );
}

// ═════════════════════════════════════════════════════════════════════
// State & Data Tab
// ═════════════════════════════════════════════════════════════════════

function StateTab({ openai }: { openai: OpenAIGlobal }) {
    return (
        <div className={styles.col}>
            <ToolInputSection openai={openai} />
            <ToolOutputSection openai={openai} />
            <ToolResponseMetaSection openai={openai} />
            <WidgetStateSection openai={openai} />
        </div>
    );
}

function ToolInputSection({ openai }: { openai: OpenAIGlobal }) {
    const value = openai.toolInput;
    return (
        <div className={styles.section}>
            <h3>toolInput</h3>
            <pre style={{ margin: 0, fontSize: "11px", whiteSpace: "pre-wrap", background: "white", padding: "0.5rem", borderRadius: "4px" }}>
                {value !== undefined ? JSON.stringify(value, null, 2) : "(undefined)"}
            </pre>
        </div>
    );
}

function ToolOutputSection({ openai }: { openai: OpenAIGlobal }) {
    const value = openai.toolOutput;
    return (
        <div className={styles.section}>
            <h3>toolOutput</h3>
            <pre style={{ margin: 0, fontSize: "11px", whiteSpace: "pre-wrap", background: "white", padding: "0.5rem", borderRadius: "4px" }}>
                {value !== undefined ? JSON.stringify(value, null, 2) : "(undefined)"}
            </pre>
        </div>
    );
}

function ToolResponseMetaSection({ openai }: { openai: OpenAIGlobal }) {
    const value = openai.toolResponseMetadata;
    return (
        <div className={styles.section}>
            <h3>toolResponseMetadata</h3>
            <pre style={{ margin: 0, fontSize: "11px", whiteSpace: "pre-wrap", background: "white", padding: "0.5rem", borderRadius: "4px" }}>
                {value !== undefined ? JSON.stringify(value, null, 2) : "(undefined)"}
            </pre>
        </div>
    );
}

function WidgetStateSection({ openai }: { openai: OpenAIGlobal }) {
    const [stateJson, setStateJson] = useState("{}");
    const [result, setResult] = useState<{ success: boolean; data: string } | null>(null);

    const handleSet = () => {
        if (!openai.setWidgetState) {
            setResult({ success: false, data: "setWidgetState is not available" });
            return;
        }
        try {
            const parsed = JSON.parse(stateJson);
            openai.setWidgetState(parsed);
            setResult({ success: true, data: "Widget state updated" });
        } catch (e) {
            setResult({ success: false, data: String(e) });
        }
    };

    return (
        <div className={styles.section}>
            <h3>
                widgetState / setWidgetState
                <span
                    className={`${styles.badge} ${openai.setWidgetState ? styles.connected : styles.info}`}
                    style={{ marginLeft: "0.5rem", fontSize: "0.65rem" }}
                >
                    {openai.setWidgetState ? "Writable" : "Read-only"}
                </span>
            </h3>
            <div style={{ marginBottom: "0.5rem" }}>
                <div style={{ fontSize: "11px", color: "#666", marginBottom: "0.25rem" }}>Current value:</div>
                <pre style={{ margin: 0, fontSize: "11px", whiteSpace: "pre-wrap", background: "white", padding: "0.5rem", borderRadius: "4px" }}>
                    {openai.widgetState !== undefined ? JSON.stringify(openai.widgetState, null, 2) : "(undefined)"}
                </pre>
            </div>
            <div className={styles.row}>
                <textarea
                    placeholder='{"key": "value"}'
                    value={stateJson}
                    onChange={(e) => setStateJson(e.target.value)}
                />
            </div>
            <div className={styles.row}>
                <button onClick={handleSet} disabled={!openai.setWidgetState}>
                    Set Widget State
                </button>
            </div>
            {result && (
                <div className={`${styles.result} ${result.success ? styles.success : styles.error}`}>
                    {result.data}
                </div>
            )}
        </div>
    );
}

// ═════════════════════════════════════════════════════════════════════
// Runtime APIs Tab
// ═════════════════════════════════════════════════════════════════════

function RuntimeApisTab({ openai }: { openai: OpenAIGlobal }) {
    return (
        <div className={styles.col}>
            <CallToolSection openai={openai} />
            <FollowUpMessageSection openai={openai} />
            <FileOpsSection openai={openai} />
            <DisplayModeSection />
            <ModalSection />
            <CloseSection />
            <CheckoutSection openai={openai} />
            <IntrinsicHeightSection openai={openai} />
            <OpenExternalSection />
            <SetOpenInAppUrlSection openai={openai} />
        </div>
    );
}

function CallToolSection({ openai }: { openai: OpenAIGlobal }) {
    const [toolName, setToolName] = useState("openai-api-echo");
    const [toolArgs, setToolArgs] = useState('{"message": "hello"}');
    const [result, setResult] = useState<{ success: boolean; data: string } | null>(null);

    const handleCall = async () => {
        if (!openai.callTool) {
            setResult({ success: false, data: "callTool is not available" });
            return;
        }
        try {
            const args = JSON.parse(toolArgs);
            const res = await openai.callTool(toolName, args);
            setResult({ success: true, data: JSON.stringify(res, null, 2) });
        } catch (e) {
            setResult({ success: false, data: String(e) });
        }
    };

    return (
        <div className={styles.section}>
            <h3>
                callTool
                <ApiAvailableBadge available={!!openai.callTool} />
            </h3>
            <div className={styles.row}>
                <input
                    type="text"
                    placeholder="Tool name"
                    value={toolName}
                    onChange={(e) => setToolName(e.target.value)}
                />
            </div>
            <div className={styles.row}>
                <textarea
                    placeholder='{"key": "value"}'
                    value={toolArgs}
                    onChange={(e) => setToolArgs(e.target.value)}
                />
            </div>
            <div className={styles.row}>
                <button onClick={handleCall} disabled={!openai.callTool}>
                    Call Tool
                </button>
            </div>
            {result && (
                <div className={`${styles.result} ${result.success ? styles.success : styles.error}`}>
                    <pre style={{ margin: 0, whiteSpace: "pre-wrap" }}>{result.data}</pre>
                </div>
            )}
        </div>
    );
}

function FollowUpMessageSection({ openai }: { openai: OpenAIGlobal }) {
    const [prompt, setPrompt] = useState("Hello from the openai-api testbench!");
    const [result, setResult] = useState<{ success: boolean; data: string } | null>(null);

    const handleSend = async () => {
        if (!openai.sendFollowUpMessage) {
            setResult({ success: false, data: "sendFollowUpMessage is not available" });
            return;
        }
        try {
            await openai.sendFollowUpMessage({ prompt });
            setResult({ success: true, data: "Follow-up message sent" });
        } catch (e) {
            setResult({ success: false, data: String(e) });
        }
    };

    return (
        <div className={styles.section}>
            <h3>
                sendFollowUpMessage
                <ApiAvailableBadge available={!!openai.sendFollowUpMessage} />
            </h3>
            <div className={styles.row}>
                <textarea
                    placeholder="Prompt text"
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                />
            </div>
            <div className={styles.row}>
                <button onClick={handleSend} disabled={!openai.sendFollowUpMessage}>
                    Send
                </button>
            </div>
            {result && (
                <div className={`${styles.result} ${result.success ? styles.success : styles.error}`}>
                    {result.data}
                </div>
            )}
        </div>
    );
}

function FileOpsSection({ openai }: { openai: OpenAIGlobal }) {
    const { uploadFile, supported: uploadSupported } = useUploadFile();
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [fileId, setFileId] = useState("");
    const [uploadResult, setUploadResult] = useState<{ success: boolean; data: string } | null>(null);
    const [downloadResult, setDownloadResult] = useState<{ success: boolean; data: string } | null>(null);

    const handleUpload = async () => {
        const file = fileInputRef.current?.files?.[0];
        if (!file) {
            setUploadResult({ success: false, data: "No file selected" });
            return;
        }
        try {
            const res = await uploadFile(file);
            setFileId(res.fileId);
            setUploadResult({ success: true, data: JSON.stringify(res, null, 2) });
        } catch (e) {
            setUploadResult({ success: false, data: String(e) });
        }
    };

    const handleGetDownloadUrl = async () => {
        if (!openai.getFileDownloadUrl) {
            setDownloadResult({ success: false, data: "getFileDownloadUrl is not available" });
            return;
        }
        try {
            const res = await openai.getFileDownloadUrl({ fileId });
            setDownloadResult({ success: true, data: JSON.stringify(res, null, 2) });
        } catch (e) {
            setDownloadResult({ success: false, data: String(e) });
        }
    };

    return (
        <div className={styles.section}>
            <h3>
                uploadFile / getFileDownloadUrl
                <ApiAvailableBadge available={uploadSupported} />
            </h3>
            <div style={{ marginBottom: "0.75rem" }}>
                <div style={{ fontSize: "11px", color: "#666", marginBottom: "0.25rem" }}>Upload a file:</div>
                <div className={styles.row}>
                    <input type="file" ref={fileInputRef} />
                    <button onClick={handleUpload} disabled={!uploadSupported}>
                        Upload
                    </button>
                </div>
                {uploadResult && (
                    <div className={`${styles.result} ${uploadResult.success ? styles.success : styles.error}`}>
                        <pre style={{ margin: 0, whiteSpace: "pre-wrap" }}>{uploadResult.data}</pre>
                    </div>
                )}
            </div>
            <div>
                <div style={{ fontSize: "11px", color: "#666", marginBottom: "0.25rem" }}>Get download URL:</div>
                <div className={styles.row}>
                    <input
                        type="text"
                        placeholder="File ID"
                        value={fileId}
                        onChange={(e) => setFileId(e.target.value)}
                    />
                    <button onClick={handleGetDownloadUrl} disabled={!openai.getFileDownloadUrl}>
                        Get URL
                    </button>
                </div>
                {downloadResult && (
                    <div className={`${styles.result} ${downloadResult.success ? styles.success : styles.error}`}>
                        <pre style={{ margin: 0, whiteSpace: "pre-wrap" }}>{downloadResult.data}</pre>
                    </div>
                )}
            </div>
        </div>
    );
}

function DisplayModeSection() {
    const { requestDisplayMode, supported } = useRequestDisplayMode();
    const [result, setResult] = useState<{ success: boolean; data: string } | null>(null);

    const handleRequest = async (mode: "inline" | "fullscreen" | "pip") => {
        try {
            const res = await requestDisplayMode({ mode });
            setResult({ success: true, data: JSON.stringify(res, null, 2) });
        } catch (e) {
            setResult({ success: false, data: String(e) });
        }
    };

    return (
        <div className={styles.section}>
            <h3>
                requestDisplayMode
                <ApiAvailableBadge available={supported} />
            </h3>
            <div className={styles.buttonRow}>
                <button onClick={() => handleRequest("inline")} disabled={!supported}>
                    Inline
                </button>
                <button onClick={() => handleRequest("fullscreen")} disabled={!supported}>
                    Fullscreen
                </button>
                <button onClick={() => handleRequest("pip")} disabled={!supported}>
                    PiP
                </button>
            </div>
            {result && (
                <div className={`${styles.result} ${result.success ? styles.success : styles.error}`}>
                    <pre style={{ margin: 0, whiteSpace: "pre-wrap" }}>{result.data}</pre>
                </div>
            )}
        </div>
    );
}

function ModalSection() {
    const { requestModal, supported } = useRequestModal();
    const [templateUri, setTemplateUri] = useState("");
    const [paramsJson, setParamsJson] = useState("{}");
    const [result, setResult] = useState<{ success: boolean; data: string } | null>(null);

    const handleOpen = async () => {
        try {
            const params: Record<string, unknown> = {};
            if (templateUri) params.template = templateUri;
            try {
                const parsed = JSON.parse(paramsJson);
                if (Object.keys(parsed).length > 0) params.params = parsed;
            } catch { /* ignore bad JSON */ }
            const res = await requestModal(params);
            setResult({
                success: true,
                data: res !== undefined ? JSON.stringify(res, null, 2) : "Modal opened (no return value)",
            });
        } catch (e) {
            setResult({ success: false, data: String(e) });
        }
    };

    return (
        <div className={styles.section}>
            <h3>
                requestModal
                <ApiAvailableBadge available={supported} />
            </h3>
            <div className={styles.row}>
                <input
                    type="text"
                    placeholder="Template URI (optional)"
                    value={templateUri}
                    onChange={(e) => setTemplateUri(e.target.value)}
                />
            </div>
            <div className={styles.row}>
                <textarea
                    placeholder='Params JSON (optional)'
                    value={paramsJson}
                    onChange={(e) => setParamsJson(e.target.value)}
                    rows={2}
                />
            </div>
            <div className={styles.row}>
                <button onClick={handleOpen} disabled={!supported}>
                    Open Modal
                </button>
            </div>
            {result && (
                <div className={`${styles.result} ${result.success ? styles.success : styles.error}`}>
                    <pre style={{ margin: 0, whiteSpace: "pre-wrap" }}>{result.data}</pre>
                </div>
            )}
        </div>
    );
}

function CloseSection() {
    const { requestClose, supported } = useRequestClose();
    const [result, setResult] = useState<{ success: boolean; data: string } | null>(null);

    const handleClose = async () => {
        try {
            await requestClose();
            setResult({ success: true, data: "Close requested" });
        } catch (e) {
            setResult({ success: false, data: String(e) });
        }
    };

    return (
        <div className={styles.section}>
            <h3>
                requestClose
                <ApiAvailableBadge available={supported} />
            </h3>
            <div className={styles.row}>
                <button onClick={handleClose} disabled={!supported}>
                    Request Close
                </button>
            </div>
            {result && (
                <div className={`${styles.result} ${result.success ? styles.success : styles.error}`}>
                    {result.data}
                </div>
            )}
        </div>
    );
}

function CheckoutSection({ openai }: { openai: OpenAIGlobal }) {
    const [paramsJson, setParamsJson] = useState("{}");
    const [result, setResult] = useState<{ success: boolean; data: string } | null>(null);

    const handleCheckout = async () => {
        if (!openai.requestCheckout) {
            setResult({ success: false, data: "requestCheckout is not available" });
            return;
        }
        try {
            const params = JSON.parse(paramsJson);
            const res = await openai.requestCheckout(params);
            setResult({ success: true, data: JSON.stringify(res, null, 2) });
        } catch (e) {
            setResult({ success: false, data: String(e) });
        }
    };

    return (
        <div className={styles.section}>
            <h3>
                requestCheckout
                <ApiAvailableBadge available={!!openai.requestCheckout} />
            </h3>
            <div className={styles.row}>
                <textarea
                    placeholder='Checkout params JSON'
                    value={paramsJson}
                    onChange={(e) => setParamsJson(e.target.value)}
                    rows={2}
                />
            </div>
            <div className={styles.row}>
                <button onClick={handleCheckout} disabled={!openai.requestCheckout}>
                    Request Checkout
                </button>
            </div>
            {result && (
                <div className={`${styles.result} ${result.success ? styles.success : styles.error}`}>
                    <pre style={{ margin: 0, whiteSpace: "pre-wrap" }}>{result.data}</pre>
                </div>
            )}
        </div>
    );
}

function IntrinsicHeightSection({ openai }: { openai: OpenAIGlobal }) {
    const [height, setHeight] = useState("400");
    const [result, setResult] = useState<{ success: boolean; data: string } | null>(null);

    const handleNotify = () => {
        if (!openai.notifyIntrinsicHeight) {
            setResult({ success: false, data: "notifyIntrinsicHeight is not available" });
            return;
        }
        try {
            openai.notifyIntrinsicHeight({ height: parseInt(height, 10) });
            setResult({ success: true, data: `Notified height: ${height}px` });
        } catch (e) {
            setResult({ success: false, data: String(e) });
        }
    };

    return (
        <div className={styles.section}>
            <h3>
                notifyIntrinsicHeight
                <ApiAvailableBadge available={!!openai.notifyIntrinsicHeight} />
            </h3>
            <div className={styles.row}>
                <input
                    type="number"
                    placeholder="Height (px)"
                    value={height}
                    onChange={(e) => setHeight(e.target.value)}
                    style={{ width: "100px" }}
                />
                <button onClick={handleNotify} disabled={!openai.notifyIntrinsicHeight}>
                    Notify
                </button>
            </div>
            {result && (
                <div className={`${styles.result} ${result.success ? styles.success : styles.error}`}>
                    {result.data}
                </div>
            )}
        </div>
    );
}

function OpenExternalSection() {
    const { openExternal, supported } = useOpenExternal();
    const [href, setHref] = useState("https://openai.com");
    const [result, setResult] = useState<{ success: boolean; data: string } | null>(null);

    const handleOpen = async () => {
        try {
            await openExternal(href);
            setResult({ success: true, data: "Opened" });
        } catch (e) {
            setResult({ success: false, data: String(e) });
        }
    };

    return (
        <div className={styles.section}>
            <h3>
                openExternal
                <ApiAvailableBadge available={supported} />
            </h3>
            <div className={styles.row}>
                <input
                    type="url"
                    placeholder="URL"
                    value={href}
                    onChange={(e) => setHref(e.target.value)}
                />
                <button onClick={handleOpen} disabled={!supported}>
                    Open
                </button>
            </div>
            {result && (
                <div className={`${styles.result} ${result.success ? styles.success : styles.error}`}>
                    {result.data}
                </div>
            )}
        </div>
    );
}

function SetOpenInAppUrlSection({ openai }: { openai: OpenAIGlobal }) {
    const [href, setHref] = useState("https://example.com/app");
    const [result, setResult] = useState<{ success: boolean; data: string } | null>(null);

    const handleSet = () => {
        if (!openai.setOpenInAppUrl) {
            setResult({ success: false, data: "setOpenInAppUrl is not available" });
            return;
        }
        try {
            openai.setOpenInAppUrl({ href });
            setResult({ success: true, data: `Set to: ${href}` });
        } catch (e) {
            setResult({ success: false, data: String(e) });
        }
    };

    return (
        <div className={styles.section}>
            <h3>
                setOpenInAppUrl
                <ApiAvailableBadge available={!!openai.setOpenInAppUrl} />
            </h3>
            <div className={styles.row}>
                <input
                    type="url"
                    placeholder="App URL"
                    value={href}
                    onChange={(e) => setHref(e.target.value)}
                />
                <button onClick={handleSet} disabled={!openai.setOpenInAppUrl}>
                    Set URL
                </button>
            </div>
            {result && (
                <div className={`${styles.result} ${result.success ? styles.success : styles.error}`}>
                    {result.data}
                </div>
            )}
        </div>
    );
}

// ═════════════════════════════════════════════════════════════════════
// Context Tab
// ═════════════════════════════════════════════════════════════════════

function ContextTab({ openai }: { openai: OpenAIGlobal }) {
    const contextProps: Array<{ key: string; value: unknown }> = [
        { key: "theme", value: openai.theme },
        { key: "displayMode", value: openai.displayMode },
        { key: "maxHeight", value: openai.maxHeight },
        { key: "safeArea", value: openai.safeArea },
        { key: "view", value: openai.view },
        { key: "userAgent", value: openai.userAgent },
        { key: "locale", value: openai.locale },
    ];

    return (
        <div className={styles.col}>
            <div className={styles.section}>
                <h3>Context Properties</h3>
                <dl className={styles.contextGrid}>
                    {contextProps.map(({ key, value }) => (
                        <ContextRow key={key} label={key} value={value} />
                    ))}
                </dl>
            </div>
        </div>
    );
}

function ContextRow({ label, value }: { label: string; value: unknown }) {
    const display =
        value === undefined
            ? "(undefined)"
            : typeof value === "object"
              ? JSON.stringify(value)
              : String(value);

    return (
        <>
            <dt>{label}</dt>
            <dd>{display}</dd>
        </>
    );
}

// ═════════════════════════════════════════════════════════════════════
// Raw Inspector Tab
// ═════════════════════════════════════════════════════════════════════

function InspectorTab({ openai }: { openai: OpenAIGlobal }) {
    const entries = Object.keys(openai).map((key) => {
        const val = (openai as Record<string, unknown>)[key];
        return {
            key,
            type: typeof val,
            value: typeof val === "function" ? "(function)" : val,
        };
    });

    const [refreshKey, setRefreshKey] = useState(0);
    const handleRefresh = useCallback(() => setRefreshKey((k) => k + 1), []);

    return (
        <div className={styles.col} key={refreshKey}>
            <div className={styles.section}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.5rem" }}>
                    <h3 style={{ margin: 0 }}>Full key dump of window.openai</h3>
                    <button className={styles.secondary} onClick={handleRefresh} style={{ padding: "0.25rem 0.5rem", fontSize: "0.75rem" }}>
                        Refresh
                    </button>
                </div>
                <div className={styles.inspector}>
                    <table style={{ width: "100%", borderCollapse: "collapse" }}>
                        <thead>
                            <tr style={{ borderBottom: "1px solid #e5e7eb", textAlign: "left" }}>
                                <th style={{ padding: "0.25rem 0.5rem", fontWeight: 600 }}>Key</th>
                                <th style={{ padding: "0.25rem 0.5rem", fontWeight: 600 }}>Type</th>
                                <th style={{ padding: "0.25rem 0.5rem", fontWeight: 600 }}>Value</th>
                            </tr>
                        </thead>
                        <tbody>
                            {entries.map(({ key, type, value }) => (
                                <tr key={key} style={{ borderBottom: "1px solid #f3f4f6" }}>
                                    <td style={{ padding: "0.25rem 0.5rem", fontWeight: 500 }}>{key}</td>
                                    <td style={{ padding: "0.25rem 0.5rem", color: "#6b7280" }}>{type}</td>
                                    <td style={{ padding: "0.25rem 0.5rem", maxWidth: "250px", overflow: "hidden", textOverflow: "ellipsis" }}>
                                        {typeof value === "string"
                                            ? value
                                            : JSON.stringify(value)?.slice(0, 100) ?? "(undefined)"}
                                    </td>
                                </tr>
                            ))}
                            {entries.length === 0 && (
                                <tr>
                                    <td colSpan={3} style={{ padding: "1rem", textAlign: "center", color: "#6b7280" }}>
                                        No keys found on window.openai
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}

// ═════════════════════════════════════════════════════════════════════
// Shared UI
// ═════════════════════════════════════════════════════════════════════

function ApiAvailableBadge({ available }: { available: boolean }) {
    return (
        <span
            className={`${styles.badge} ${available ? styles.connected : styles.info}`}
            style={{ marginLeft: "0.5rem", fontSize: "0.65rem" }}
        >
            {available ? "Available" : "N/A"}
        </span>
    );
}

// ═════════════════════════════════════════════════════════════════════
// Render
// ═════════════════════════════════════════════════════════════════════

createRoot(document.getElementById("root")!).render(
    <StrictMode>
        <OpenAIApiApp />
    </StrictMode>,
);
