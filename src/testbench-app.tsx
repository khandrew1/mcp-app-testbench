/**
 * @file MCP App Test Bench - Interactive testing for MCP App Spec functions.
 */
import type { App, McpUiHostContext } from "@modelcontextprotocol/ext-apps";
import { useApp } from "@modelcontextprotocol/ext-apps/react";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { StrictMode, useCallback, useEffect, useState, useRef } from "react";
import { createRoot } from "react-dom/client";
import styles from "./testbench-app.module.css";
import { useOpenAI, useRequestModal, useRequestClose } from "./hooks/use-openai";

const IMPLEMENTATION = { name: "MCP App Test Bench", version: "1.0.0" };

type LogEntry = {
    id: number;
    time: string;
    method: string;
    data: unknown;
};

type TabId = "requests" | "notifications" | "context" | "visibility";

type CancellationInfo = {
    cancelled: boolean;
    reason?: string;
    timestamp?: string;
};

function TestBenchApp() {
    const [logs, setLogs] = useState<LogEntry[]>([]);
    const [toolResult, setToolResult] = useState<CallToolResult | null>(null);
    const [hostContext, setHostContext] = useState<McpUiHostContext | undefined>();
    const [cancellationInfo, setCancellationInfo] = useState<CancellationInfo | null>(null);
    const logIdRef = useRef(0);

    const addLog = useCallback((method: string, data: unknown) => {
        const entry: LogEntry = {
            id: logIdRef.current++,
            time: new Date().toLocaleTimeString(),
            method,
            data,
        };
        setLogs((prev) => [entry, ...prev].slice(0, 100));
    }, []);

    const { app, error } = useApp({
        appInfo: IMPLEMENTATION,
        capabilities: {},
        onAppCreated: (app) => {
            app.onteardown = async (params) => {
                addLog("teardown", params);
                return {};
            };
            app.ontoolinput = async (input) => {
                addLog("tool-input", input);
            };
            app.ontoolinputpartial = async (input) => {
                addLog("tool-input-partial", input);
            };
            app.ontoolresult = async (result) => {
                addLog("tool-result", result);
                setToolResult(result);
            };
            app.ontoolcancelled = async (params) => {
                addLog("tool-cancelled", params);
                setCancellationInfo({
                    cancelled: true,
                    reason: (params as { reason?: string })?.reason,
                    timestamp: new Date().toLocaleTimeString(),
                });
            };
            app.onhostcontextchanged = (params) => {
                addLog("host-context-changed", params);
                setHostContext((prev) => ({ ...prev, ...params }));
            };
            app.onerror = (err) => {
                addLog("error", err);
            };
        },
    });

    useEffect(() => {
        if (app) {
            setHostContext(app.getHostContext());
        }
    }, [app]);

    if (error) {
        return (
            <main className={styles.container}>
                <div className={styles.header}>
                    <h2>MCP App Test Bench</h2>
                    <span className={`${styles.badge} ${styles.error}`}>Error</span>
                </div>
                <div className={`${styles.result} ${styles.error}`}>{error.message}</div>
            </main>
        );
    }

    if (!app) {
        return (
            <main className={styles.container}>
                <div className={styles.header}>
                    <h2>MCP App Test Bench</h2>
                </div>
                <div>Connecting...</div>
            </main>
        );
    }

    return (
        <TestBenchInner
            app={app}
            logs={logs}
            clearLogs={() => setLogs([])}
            hostContext={hostContext}
            toolResult={toolResult}
            cancellationInfo={cancellationInfo}
        />
    );
}

interface TestBenchInnerProps {
    app: App;
    logs: LogEntry[];
    clearLogs: () => void;
    hostContext?: McpUiHostContext;
    toolResult: CallToolResult | null;
    cancellationInfo: CancellationInfo | null;
}

function TestBenchInner({ app, logs, clearLogs, hostContext, cancellationInfo }: TestBenchInnerProps) {
    const [activeTab, setActiveTab] = useState<TabId>("requests");

    return (
        <main className={styles.container}>
            <div className={styles.header}>
                <h2>MCP App Test Bench</h2>
                <span className={`${styles.badge} ${styles.connected}`}>Connected</span>
            </div>

            <div className={styles.tabs}>
                <button
                    className={`${styles.tab} ${activeTab === "requests" ? styles.active : ""}`}
                    onClick={() => setActiveTab("requests")}
                >
                    Requests
                </button>
                <button
                    className={`${styles.tab} ${activeTab === "notifications" ? styles.active : ""}`}
                    onClick={() => setActiveTab("notifications")}
                >
                    Notifications ({logs.length})
                </button>
                <button
                    className={`${styles.tab} ${activeTab === "context" ? styles.active : ""}`}
                    onClick={() => setActiveTab("context")}
                >
                    Context
                </button>
                <button
                    className={`${styles.tab} ${activeTab === "visibility" ? styles.active : ""}`}
                    onClick={() => setActiveTab("visibility")}
                >
                    Visibility
                </button>
            </div>

            {activeTab === "requests" && <RequestsTab app={app} hostContext={hostContext} cancellationInfo={cancellationInfo} />}
            {activeTab === "notifications" && <NotificationsTab logs={logs} clearLogs={clearLogs} />}
            {activeTab === "context" && <ContextTab app={app} hostContext={hostContext} />}
            {activeTab === "visibility" && <VisibilityTab app={app} />}
        </main>
    );
}

// ============= REQUESTS TAB =============

interface RequestsTabProps {
    app: App;
    hostContext?: McpUiHostContext;
    cancellationInfo: CancellationInfo | null;
}

function RequestsTab({ app, hostContext, cancellationInfo }: RequestsTabProps) {
    return (
        <div className={styles.col}>
            <CallToolSection app={app} />
            <SendMessageSection app={app} />
            <SendLogSection app={app} />
            <OpenLinkSection app={app} />
            <DisplayModeSection app={app} hostContext={hostContext} />
            <UpdateModelContextSection app={app} />
            <SizeChangedSection app={app} />
            <PermissionsSection />
            <ToolCancellationSection
                app={app}
                cancellationInfo={cancellationInfo}
            />
            <WindowOpenAISection />
            <ModalSection />
        </div>
    );
}

function CallToolSection({ app }: { app: App }) {
    const [toolName, setToolName] = useState("get-time");
    const [toolArgs, setToolArgs] = useState("{}");
    const [result, setResult] = useState<{ success: boolean; data: string } | null>(null);

    const handleCall = async () => {
        try {
            const args = JSON.parse(toolArgs);
            const res = await app.callServerTool({ name: toolName, arguments: args });
            setResult({ success: !res.isError, data: JSON.stringify(res, null, 2) });
        } catch (e) {
            setResult({ success: false, data: String(e) });
        }
    };

    return (
        <div className={styles.section}>
            <h3>callServerTool</h3>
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
                <button onClick={handleCall}>Call Tool</button>
            </div>
            {result && (
                <div className={`${styles.result} ${result.success ? styles.success : styles.error}`}>
                    {result.data}
                </div>
            )}
        </div>
    );
}

function SendMessageSection({ app }: { app: App }) {
    const [text, setText] = useState("Hello from Test Bench!");
    const [result, setResult] = useState<{ success: boolean; data: string } | null>(null);

    const handleSend = async () => {
        try {
            const res = await app.sendMessage({
                role: "user",
                content: [{ type: "text", text }],
            }, { signal: AbortSignal.timeout(5000) });
            setResult({ success: !res.isError, data: res.isError ? "Rejected" : "Accepted" });
        } catch (e) {
            setResult({ success: false, data: String(e) });
        }
    };

    return (
        <div className={styles.section}>
            <h3>sendMessage</h3>
            <div className={styles.row}>
                <textarea
                    placeholder="Message text"
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                />
            </div>
            <div className={styles.row}>
                <button onClick={handleSend}>Send Message</button>
            </div>
            {result && (
                <div className={`${styles.result} ${result.success ? styles.success : styles.error}`}>
                    {result.data}
                </div>
            )}
        </div>
    );
}

function SendLogSection({ app }: { app: App }) {
    const [text, setText] = useState("Test log message");
    const [level, setLevel] = useState<"debug" | "info" | "notice" | "warning" | "error" | "critical" | "alert" | "emergency">("info");
    const [sent, setSent] = useState(false);

    const handleSend = async () => {
        await app.sendLog({ level, data: text });
        setSent(true);
        setTimeout(() => setSent(false), 1500);
    };

    return (
        <div className={styles.section}>
            <h3>sendLog</h3>
            <div className={styles.row}>
                <select value={level} onChange={(e) => setLevel(e.target.value as typeof level)}>
                    <option value="debug">debug</option>
                    <option value="info">info</option>
                    <option value="notice">notice</option>
                    <option value="warning">warning</option>
                    <option value="error">error</option>
                    <option value="critical">critical</option>
                    <option value="alert">alert</option>
                    <option value="emergency">emergency</option>
                </select>
                <input
                    type="text"
                    placeholder="Log message"
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                />
                <button onClick={handleSend}>Send</button>
            </div>
            {sent && <div className={`${styles.result} ${styles.success}`}>Sent!</div>}
        </div>
    );
}

function OpenLinkSection({ app }: { app: App }) {
    const [url, setUrl] = useState("https://modelcontextprotocol.io/");
    const [result, setResult] = useState<{ success: boolean; data: string } | null>(null);

    const handleOpen = async () => {
        try {
            const res = await app.openLink({ url });
            setResult({ success: !res.isError, data: res.isError ? "Rejected" : "Opened" });
        } catch (e) {
            setResult({ success: false, data: String(e) });
        }
    };

    return (
        <div className={styles.section}>
            <h3>openLink</h3>
            <div className={styles.row}>
                <input
                    type="url"
                    placeholder="URL to open"
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                />
                <button onClick={handleOpen}>Open</button>
            </div>
            {result && (
                <div className={`${styles.result} ${result.success ? styles.success : styles.error}`}>
                    {result.data}
                </div>
            )}
        </div>
    );
}

function DisplayModeSection({ app, hostContext }: { app: App; hostContext?: McpUiHostContext }) {
    const [result, setResult] = useState<{ success: boolean; data: string } | null>(null);
    const availableModes = hostContext?.availableDisplayModes ?? [];
    const currentMode = hostContext?.displayMode ?? "unknown";

    const handleRequest = async (mode: "inline" | "fullscreen" | "pip") => {
        try {
            const res = await app.requestDisplayMode({ mode });
            setResult({ success: true, data: `Mode set to: ${res.mode}` });
        } catch (e) {
            setResult({ success: false, data: String(e) });
        }
    };

    return (
        <div className={styles.section}>
            <h3>requestDisplayMode</h3>
            <div style={{ fontSize: "0.75rem", color: "#6b7280", marginBottom: "0.5rem" }}>
                Current: <strong>{currentMode}</strong> | Available: {availableModes.join(", ") || "none"}
            </div>
            <div className={styles.buttonRow}>
                <button onClick={() => handleRequest("inline")} disabled={!availableModes.includes("inline")}>
                    Inline
                </button>
                <button onClick={() => handleRequest("fullscreen")} disabled={!availableModes.includes("fullscreen")}>
                    Fullscreen
                </button>
                <button onClick={() => handleRequest("pip")} disabled={!availableModes.includes("pip")}>
                    PiP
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

function UpdateModelContextSection({ app }: { app: App }) {
    const [selectedFood, setSelectedFood] = useState<string>("");
    const [customFood, setCustomFood] = useState<string>("");
    const [result, setResult] = useState<{ success: boolean; data: string } | null>(null);

    const foods = [
        "Pizza",
        "Sushi",
        "Tacos",
        "Pasta",
        "Burgers",
        "Ramen",
        "Salad",
        "Custom...",
    ];

    const handleUpdateContext = async () => {
        setResult(null);
        const foodToSend = selectedFood === "Custom..." ? customFood : selectedFood;

        if (!foodToSend) {
            setResult({ success: false, data: "Please select or enter a food" });
            return;
        }

        try {
            await app.updateModelContext({
                content: [{
                    type: "text",
                    text: `User's favorite food: ${foodToSend}`,
                }],
                structuredContent: {
                    favoriteFood: foodToSend,
                    timestamp: new Date().toISOString(),
                    source: "testbench-app",
                },
            });

            setResult({
                success: true,
                data: "Context updated successfully!",
            });
        } catch (e) {
            setResult({ success: false, data: String(e) });
        }
    };

    const handleClearContext = async () => {
        setResult(null);
        try {
            await app.updateModelContext({
                content: [{
                    type: "text",
                    text: "User has not selected a favorite food yet.",
                }],
                structuredContent: {
                    favoriteFood: null,
                    cleared: true,
                },
            });

            setResult({
                success: true,
                data: "Context cleared!",
            });
            setSelectedFood("");
            setCustomFood("");
        } catch (e) {
            setResult({ success: false, data: String(e) });
        }
    };

    return (
        <div className={styles.section}>
            <h3>updateModelContext</h3>
            <p style={{ fontSize: "12px", color: "#666", margin: "0.5rem 0" }}>
                Update the host's model context with your favorite food. This context will be available in future turns.
            </p>
            <div className={styles.row}>
                <select
                    value={selectedFood}
                    onChange={(e) => setSelectedFood(e.target.value)}
                    style={{ flex: 1 }}
                >
                    <option value="">Select your favorite food...</option>
                    {foods.map((food) => (
                        <option key={food} value={food}>
                            {food}
                        </option>
                    ))}
                </select>
            </div>
            {selectedFood === "Custom..." && (
                <div className={styles.row}>
                    <input
                        type="text"
                        placeholder="Enter custom food"
                        value={customFood}
                        onChange={(e) => setCustomFood(e.target.value)}
                        style={{ flex: 1 }}
                    />
                </div>
            )}
            <div className={styles.buttonRow}>
                <button onClick={handleUpdateContext} disabled={!selectedFood && !customFood}>
                    Update Context
                </button>
                <button onClick={handleClearContext} className={styles.secondary}>
                    Clear Context
                </button>
            </div>
            {result && (
                <div className={`${styles.result} ${result.success ? styles.success : styles.error}`}>
                    {result.data}
                </div>
            )}
            <div style={{ fontSize: "11px", color: "#666", marginTop: "0.5rem", padding: "0.5rem", background: "#f9f9f9", borderRadius: "4px" }}>
                <strong>Spec behavior (lines 982-1023):</strong>
                <ul style={{ margin: "0.25rem 0 0 1.5rem", paddingLeft: 0 }}>
                    <li>Context sent via <code>content</code> (for model) and <code>structuredContent</code> (app data)</li>
                    <li>Each update overwrites previous context from this app</li>
                    <li>Host MAY defer sending until next user message</li>
                    <li>Host MAY dedupe identical updates</li>
                </ul>
            </div>
        </div>
    );
}

function SizeChangedSection({ app }: { app: App }) {
    const [width, setWidth] = useState("400");
    const [height, setHeight] = useState("300");
    const [sent, setSent] = useState(false);

    const handleSend = async () => {
        await app.sendSizeChanged({
            width: parseInt(width, 10) || undefined,
            height: parseInt(height, 10) || undefined,
        });
        setSent(true);
        setTimeout(() => setSent(false), 1500);
    };

    return (
        <div className={styles.section}>
            <h3>sendSizeChanged</h3>
            <div className={styles.row}>
                <input
                    type="number"
                    placeholder="Width"
                    value={width}
                    onChange={(e) => setWidth(e.target.value)}
                    style={{ width: "80px" }}
                />
                <span>×</span>
                <input
                    type="number"
                    placeholder="Height"
                    value={height}
                    onChange={(e) => setHeight(e.target.value)}
                    style={{ width: "80px" }}
                />
                <button onClick={handleSend}>Send</button>
            </div>
            {sent && <div className={`${styles.result} ${styles.success}`}>Sent!</div>}
        </div>
    );
}

function PermissionsSection() {
    const [geolocationResult, setGeolocationResult] = useState<{ success: boolean; data: string } | null>(null);
    const [clipboardResult, setClipboardResult] = useState<{ success: boolean; data: string } | null>(null);
    const [clipboardText, setClipboardText] = useState("Hello from MCP App!");
    const [isGettingLocation, setIsGettingLocation] = useState(false);

    const handleGetGeolocation = async () => {
        setIsGettingLocation(true);
        setGeolocationResult(null);
        try {
            const position = await new Promise<GeolocationPosition>((resolve, reject) => {
                navigator.geolocation.getCurrentPosition(resolve, reject, {
                    enableHighAccuracy: true,
                    timeout: 10000,
                    maximumAge: 0,
                });
            });

            const data = {
                latitude: position.coords.latitude,
                longitude: position.coords.longitude,
                accuracy: position.coords.accuracy,
                altitude: position.coords.altitude,
                heading: position.coords.heading,
                speed: position.coords.speed,
                timestamp: new Date(position.timestamp).toISOString(),
            };

            setGeolocationResult({
                success: true,
                data: JSON.stringify(data, null, 2),
            });
        } catch (err) {
            setGeolocationResult({
                success: false,
                data: err instanceof Error ? err.message : String(err),
            });
        } finally {
            setIsGettingLocation(false);
        }
    };

    const handleWriteClipboard = async () => {
        setClipboardResult(null);
        try {
            await navigator.clipboard.writeText(clipboardText);
            setClipboardResult({
                success: true,
                data: "Text copied to clipboard!",
            });
        } catch (err) {
            setClipboardResult({
                success: false,
                data: err instanceof Error ? err.message : String(err),
            });
        }
    };

    const handleReadClipboard = async () => {
        setClipboardResult(null);
        try {
            const text = await navigator.clipboard.readText();
            setClipboardResult({
                success: true,
                data: `Clipboard content: "${text}"`,
            });
        } catch (err) {
            setClipboardResult({
                success: false,
                data: err instanceof Error ? err.message : String(err),
            });
        }
    };

    return (
        <div className={styles.section}>
            <h3>Permissions Tests</h3>
            
            <div style={{ marginBottom: "1.5rem" }}>
                <h4 style={{ fontSize: "0.875rem", fontWeight: 600, marginBottom: "0.5rem" }}>Geolocation</h4>
                <div className={styles.row}>
                    <button onClick={handleGetGeolocation} disabled={isGettingLocation}>
                        {isGettingLocation ? "Getting Location..." : "Get Location"}
                    </button>
                </div>
                {geolocationResult && (
                    <div className={`${styles.result} ${geolocationResult.success ? styles.success : styles.error}`}>
                        <pre style={{ margin: 0, fontSize: "0.75rem", whiteSpace: "pre-wrap" }}>
                            {geolocationResult.data}
                        </pre>
                    </div>
                )}
            </div>

            <div>
                <h4 style={{ fontSize: "0.875rem", fontWeight: 600, marginBottom: "0.5rem" }}>Clipboard</h4>
                <div className={styles.row}>
                    <input
                        type="text"
                        placeholder="Text to copy"
                        value={clipboardText}
                        onChange={(e) => setClipboardText(e.target.value)}
                    />
                </div>
                <div className={styles.buttonRow}>
                    <button onClick={handleWriteClipboard}>Write to Clipboard</button>
                    <button onClick={handleReadClipboard}>Read from Clipboard</button>
                </div>
                {clipboardResult && (
                    <div className={`${styles.result} ${clipboardResult.success ? styles.success : styles.error}`}>
                        {clipboardResult.data}
                    </div>
                )}
            </div>
        </div>
    );
}

interface ToolCancellationSectionProps {
    app: App;
    cancellationInfo: { cancelled: boolean; reason?: string; timestamp?: string } | null;
}

function ToolCancellationSection({ app, cancellationInfo }: ToolCancellationSectionProps) {
    const [result, setResult] = useState<{ success: boolean; data: string } | null>(null);
    const [isRunning, setIsRunning] = useState(false);

    const handleCall = async () => {
        setIsRunning(true);
        setResult(null);
        try {
            const res = await app.callServerTool({ name: "never-completing-tool", arguments: {} });
            setResult({ success: !res.isError, data: JSON.stringify(res, null, 2) });
        } catch (e) {
            setResult({ success: false, data: String(e) });
        } finally {
            setIsRunning(false);
        }
    };

    const handleReset = () => {
        setResult(null);
        setIsRunning(false);
    };

    return (
        <div className={styles.section}>
            <h3>Tool Cancellation Test</h3>
            <p style={{ fontSize: "12px", color: "#666", margin: "0.5rem 0" }}>
                This tool <strong>hangs forever</strong> (infinite loop). The host should send a <code>tool-cancelled</code> notification when the tool does not complete.
            </p>

            {/* Cancellation Banner */}
            {cancellationInfo?.cancelled && (
                <div style={{
                    background: "linear-gradient(135deg, #fef3c7 0%, #fde68a 100%)",
                    border: "2px solid #f59e0b",
                    borderRadius: "8px",
                    padding: "1rem",
                    marginBottom: "1rem",
                }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.5rem" }}>
                        <span style={{ fontSize: "1.5rem" }}>✓</span>
                        <strong style={{ fontSize: "1rem", color: "#92400e" }}>Tool Cancelled Notification Received!</strong>
                    </div>
                    <div style={{ fontSize: "0.875rem", color: "#78350f" }}>
                        <p style={{ margin: "0 0 0.5rem 0" }}>
                            The host sent a <code style={{ background: "#fcd34d", padding: "2px 4px", borderRadius: "3px" }}>tool-cancelled</code> notification.
                        </p>
                        {cancellationInfo.reason && (
                            <p style={{ margin: "0 0 0.5rem 0" }}>
                                <strong>Reason:</strong> {cancellationInfo.reason}
                            </p>
                        )}
                        {cancellationInfo.timestamp && (
                            <p style={{ margin: 0, fontSize: "0.75rem", color: "#a16207" }}>
                                Received at: {cancellationInfo.timestamp}
                            </p>
                        )}
                    </div>
                </div>
            )}

            <div className={styles.row}>
                <button
                    onClick={handleCall}
                    disabled={isRunning}
                >
                    {isRunning ? "Running... (will hang forever)" : "Call Never-Completing Tool"}
                </button>
                {(result || cancellationInfo?.cancelled) && (
                    <button onClick={handleReset} className={styles.secondary}>
                        Reset
                    </button>
                )}
            </div>

            {result && (
                <div className={`${styles.result} ${result.success ? styles.success : styles.error}`}>
                    <pre style={{ margin: 0, fontSize: "0.75rem", whiteSpace: "pre-wrap" }}>
                        {result.data}
                    </pre>
                </div>
            )}

            <div style={{ fontSize: "11px", color: "#666", marginTop: "0.5rem", padding: "0.5rem", background: "#f9f9f9", borderRadius: "4px" }}>
                <strong>Spec behavior:</strong>
                <ul style={{ margin: "0.25rem 0 0 1.5rem", paddingLeft: 0 }}>
                    <li>Host MUST send <code>ui/notifications/tool-cancelled</code> when tool execution does not complete</li>
                    <li>Notification includes optional <code>reason</code> string</li>
                    <li>Can be triggered by tool failure, user cancellation, sampling error, etc.</li>
                    <li>The yellow banner above appears when <code>ontoolcancelled</code> is received</li>
                </ul>
            </div>
        </div>
    );
}

// ============= WINDOW.OPENAI SECTIONS =============

function WindowOpenAISection() {
    const openai = useOpenAI();
    const available = openai !== undefined;

    const capabilities = available
        ? Object.keys(openai).filter((k) => typeof (openai as Record<string, unknown>)[k] === "function")
        : [];

    const contextKeys = available
        ? Object.keys(openai).filter((k) => typeof (openai as Record<string, unknown>)[k] !== "function")
        : [];

    return (
        <div className={styles.section}>
            <h3>window.openai</h3>
            <div style={{ fontSize: "0.75rem", color: "#6b7280", marginBottom: "0.5rem" }}>
                Status:{" "}
                <span
                    className={`${styles.badge} ${available ? styles.connected : styles.error}`}
                    style={{ marginLeft: "0.25rem" }}
                >
                    {available ? "Available" : "Not Available"}
                </span>
            </div>
            {available && (
                <>
                    <div style={{ fontSize: "11px", marginBottom: "0.5rem" }}>
                        <strong>Runtime APIs:</strong>{" "}
                        {capabilities.length > 0
                            ? capabilities.map((c) => <code key={c} style={{ background: "#f0f0f0", padding: "1px 4px", borderRadius: "3px", marginRight: "4px" }}>{c}</code>)
                            : "none"}
                    </div>
                    <div style={{ fontSize: "11px" }}>
                        <strong>Context:</strong>{" "}
                        {contextKeys.length > 0
                            ? contextKeys.map((c) => (
                                  <span key={c} style={{ marginRight: "8px" }}>
                                      <code style={{ background: "#f0f0f0", padding: "1px 4px", borderRadius: "3px" }}>{c}</code>
                                      {" = "}
                                      <span style={{ color: "#666" }}>
                                          {JSON.stringify((openai as Record<string, unknown>)[c])?.slice(0, 50)}
                                      </span>
                                  </span>
                              ))
                            : "none"}
                    </div>
                </>
            )}
            <div style={{ fontSize: "11px", color: "#666", marginTop: "0.5rem", padding: "0.5rem", background: "#f9f9f9", borderRadius: "4px" }}>
                <strong>Note:</strong> <code>window.openai</code> is a ChatGPT-specific API. It will be <code>undefined</code> in non-ChatGPT MCP Apps hosts.
            </div>
        </div>
    );
}

function ModalSection() {
    const { requestModal, supported: modalSupported } = useRequestModal();
    const { requestClose, supported: closeSupported } = useRequestClose();
    const [templateUri, setTemplateUri] = useState("");
    const [paramsJson, setParamsJson] = useState("{}");
    const [result, setResult] = useState<{ success: boolean; data: string } | null>(null);

    const handleRequestModal = async (opts: { withTemplate: boolean }) => {
        setResult(null);
        try {
            const params: Record<string, unknown> = {};
            if (opts.withTemplate && templateUri) {
                params.template = templateUri;
            }
            try {
                const parsed = JSON.parse(paramsJson);
                if (Object.keys(parsed).length > 0) {
                    params.params = parsed;
                }
            } catch {
                // ignore invalid JSON for params
            }
            const res = await requestModal(params);
            setResult({
                success: true,
                data: res !== undefined ? JSON.stringify(res, null, 2) : "Modal opened (no return value)",
            });
        } catch (e) {
            setResult({ success: false, data: String(e) });
        }
    };

    const handleRequestClose = async () => {
        setResult(null);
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
                requestModal / requestClose
                <span
                    className={`${styles.badge} ${modalSupported ? styles.connected : styles.info}`}
                    style={{ marginLeft: "0.5rem", fontSize: "0.65rem" }}
                >
                    {modalSupported ? "Supported" : "Not Available"}
                </span>
            </h3>
            <p style={{ fontSize: "12px", color: "#666", margin: "0.5rem 0" }}>
                Opens a host-controlled modal via <code>window.openai.requestModal</code>.
                Optionally pass a registered template URI to show a different UI in the modal.
            </p>

            <div className={styles.row}>
                <input
                    type="text"
                    placeholder="Template URI (optional, e.g. ui://widget/detail.html)"
                    value={templateUri}
                    onChange={(e) => setTemplateUri(e.target.value)}
                    style={{ flex: 1 }}
                />
            </div>
            <div className={styles.row}>
                <textarea
                    placeholder='Params JSON (optional, e.g. {"itemId": "123"})'
                    value={paramsJson}
                    onChange={(e) => setParamsJson(e.target.value)}
                    rows={2}
                    style={{ flex: 1 }}
                />
            </div>
            <div className={styles.buttonRow}>
                <button
                    onClick={() => handleRequestModal({ withTemplate: false })}
                    disabled={!modalSupported}
                >
                    Open Modal
                </button>
                <button
                    onClick={() => handleRequestModal({ withTemplate: true })}
                    disabled={!modalSupported || !templateUri}
                >
                    Open Modal (with template)
                </button>
                <button
                    onClick={handleRequestClose}
                    disabled={!closeSupported}
                    className={styles.secondary}
                >
                    Request Close
                </button>
            </div>
            {result && (
                <div className={`${styles.result} ${result.success ? styles.success : styles.error}`}>
                    <pre style={{ margin: 0, fontSize: "0.75rem", whiteSpace: "pre-wrap" }}>
                        {result.data}
                    </pre>
                </div>
            )}
            <div style={{ fontSize: "11px", color: "#666", marginTop: "0.5rem", padding: "0.5rem", background: "#f9f9f9", borderRadius: "4px" }}>
                <strong>ChatGPT Extension:</strong>
                <ul style={{ margin: "0.25rem 0 0 1.5rem", paddingLeft: 0 }}>
                    <li><code>requestModal({"{}"})</code> — opens modal with current widget</li>
                    <li><code>requestModal({"{ template }"})</code> — opens modal with a different registered template</li>
                    <li><code>requestModal({"{ params }"})</code> — passes data to the modal instance</li>
                    <li><code>requestClose()</code> — asks the host to close the current widget</li>
                    <li>Only available in ChatGPT; <code>window.openai</code> is <code>undefined</code> elsewhere</li>
                </ul>
            </div>
        </div>
    );
}

// ============= NOTIFICATIONS TAB =============

interface NotificationsTabProps {
    logs: LogEntry[];
    clearLogs: () => void;
}

function NotificationsTab({ logs, clearLogs }: NotificationsTabProps) {
    const getMethodClass = (method: string): string => {
        if (method.includes("input")) return styles.input;
        if (method.includes("result")) return styles.result;
        if (method.includes("cancelled")) return styles.cancelled;
        if (method.includes("context")) return styles.context;
        if (method.includes("teardown")) return styles.teardown;
        return "";
    };

    return (
        <div className={styles.section}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.5rem" }}>
                <h3 style={{ margin: 0 }}>Incoming Notifications</h3>
                <button className={styles.secondary} onClick={clearLogs} style={{ padding: "0.25rem 0.5rem", fontSize: "0.75rem" }}>
                    Clear
                </button>
            </div>
            <div className={styles.log}>
                {logs.length === 0 ? (
                    <div className={styles.logEmpty}>No notifications received yet</div>
                ) : (
                    logs.map((entry) => (
                        <div key={entry.id} className={styles.logEntry}>
                            <span className={styles.logTime}>{entry.time}</span>
                            <span className={`${styles.logMethod} ${getMethodClass(entry.method)}`}>
                                {entry.method}
                            </span>
                            <span className={styles.logData}>
                                {typeof entry.data === "object" ? JSON.stringify(entry.data) : String(entry.data)}
                            </span>
                        </div>
                    ))
                )}
            </div>
        </div>
    );
}

// ============= CONTEXT TAB =============

interface ContextTabProps {
    app: App;
    hostContext?: McpUiHostContext;
}

function ContextTab({ app, hostContext }: ContextTabProps) {
    const hostCapabilities = app.getHostCapabilities();
    if (!hostContext) {
        return (
            <div className={styles.section}>
                <h3>Host Context</h3>
                <div className={styles.logEmpty}>No context available</div>
            </div>
        );
    }

    const { toolInfo, theme, displayMode, availableDisplayModes, containerDimensions, locale, timeZone, platform, deviceCapabilities, safeAreaInsets, styles: hostStyles, ...rest } = hostContext;

    return (
        <div className={styles.col}>
            <div className={styles.section}>
                <h3>Host Capabilities</h3>
                <pre style={{ fontSize: "11px", margin: 0, overflow: "auto", background: "white", padding: "0.5rem", borderRadius: "4px" }}>
                    {JSON.stringify(hostCapabilities, null, 2) ?? "—"}
                </pre>
            </div>

            <div className={styles.section}>
                <h3>Environment</h3>
                <dl className={styles.contextGrid}>
                    <dt>Theme</dt>
                    <dd>{theme ?? "—"}</dd>
                    <dt>Display Mode</dt>
                    <dd>{displayMode ?? "—"}</dd>
                    <dt>Available Modes</dt>
                    <dd>{availableDisplayModes?.join(", ") ?? "—"}</dd>
                    <dt>Locale</dt>
                    <dd>{locale ?? "—"}</dd>
                    <dt>Timezone</dt>
                    <dd>{timeZone ?? "—"}</dd>
                    <dt>Platform</dt>
                    <dd>{platform ?? "—"}</dd>
                </dl>
            </div>

            <div className={styles.section}>
                <h3>Container Dimensions</h3>
                <dl className={styles.contextGrid}>
                    {"width" in (containerDimensions ?? {}) && (
                        <>
                            <dt>Width</dt>
                            <dd>{String((containerDimensions as Record<string, unknown>).width)}px</dd>
                        </>
                    )}
                    {"maxWidth" in (containerDimensions ?? {}) && (
                        <>
                            <dt>Max Width</dt>
                            <dd>{String((containerDimensions as Record<string, unknown>).maxWidth)}px</dd>
                        </>
                    )}
                    {"height" in (containerDimensions ?? {}) && (
                        <>
                            <dt>Height</dt>
                            <dd>{String((containerDimensions as Record<string, unknown>).height)}px</dd>
                        </>
                    )}
                    {"maxHeight" in (containerDimensions ?? {}) && (
                        <>
                            <dt>Max Height</dt>
                            <dd>{String((containerDimensions as Record<string, unknown>).maxHeight)}px</dd>
                        </>
                    )}
                </dl>
            </div>

            <div className={styles.section}>
                <h3>Device Capabilities</h3>
                <dl className={styles.contextGrid}>
                    <dt>Touch</dt>
                    <dd>{deviceCapabilities?.touch != null ? String(deviceCapabilities.touch) : "—"}</dd>
                    <dt>Hover</dt>
                    <dd>{deviceCapabilities?.hover != null ? String(deviceCapabilities.hover) : "—"}</dd>
                </dl>
            </div>

            {safeAreaInsets && (
                <div className={styles.section}>
                    <h3>Safe Area Insets</h3>
                    <dl className={styles.contextGrid}>
                        <dt>Top</dt>
                        <dd>{safeAreaInsets.top}px</dd>
                        <dt>Right</dt>
                        <dd>{safeAreaInsets.right}px</dd>
                        <dt>Bottom</dt>
                        <dd>{safeAreaInsets.bottom}px</dd>
                        <dt>Left</dt>
                        <dd>{safeAreaInsets.left}px</dd>
                    </dl>
                </div>
            )}

            {toolInfo && (
                <div className={styles.section}>
                    <h3>Tool Info</h3>
                    <dl className={styles.contextGrid}>
                        <dt>Tool Name</dt>
                        <dd>{toolInfo.tool.name}</dd>
                        <dt>Description</dt>
                        <dd>{toolInfo.tool.description ?? "—"}</dd>
                    </dl>
                </div>
            )}

            {Object.keys(rest).length > 0 && (
                <div className={styles.section}>
                    <h3>Other Context</h3>
                    <pre style={{ fontSize: "11px", margin: 0, overflow: "auto" }}>
                        {JSON.stringify(rest, null, 2)}
                    </pre>
                </div>
            )}
        </div>
    );
}

// ============= VISIBILITY TAB =============

interface VisibilityTabProps {
    app: App;
}

function VisibilityTab({ app }: VisibilityTabProps) {
    return (
        <div className={styles.col}>
            <div className={styles.section}>
                <h3>Tool Visibility Testing</h3>
                <p style={{ fontSize: "13px", color: "#666", margin: "0.5rem 0" }}>
                    Test the visibility feature that controls which tools are accessible to the model vs. the app.
                    The three test tools below demonstrate different visibility configurations.
                </p>
            </div>
            <VisibilityTestSection app={app} />
        </div>
    );
}

interface TestState {
    status: "idle" | "running" | "success" | "error";
    data: string;
}

function VisibilityTestSection({ app }: { app: App }) {
    const [defaultTest, setDefaultTest] = useState<TestState>({ status: "idle", data: "" });
    const [appOnlyTest, setAppOnlyTest] = useState<TestState>({ status: "idle", data: "" });
    const [modelOnlyTest, setModelOnlyTest] = useState<TestState>({ status: "idle", data: "" });

    const callTool = async (toolName: string, setState: React.Dispatch<React.SetStateAction<TestState>>) => {
        setState({ status: "running", data: "" });
        try {
            const res = await app.callServerTool({ name: toolName, arguments: {} });
            if (res.isError) {
                setState({
                    status: "error",
                    data: JSON.stringify(res, null, 2),
                });
            } else {
                setState({
                    status: "success",
                    data: JSON.stringify(res, null, 2),
                });
            }
        } catch (e) {
            setState({
                status: "error",
                data: String(e),
            });
        }
    };

    return (
        <>
            {/* Test 1: Default Visibility */}
            <div className={styles.section}>
                <h3>
                    1. Default Visibility
                    <span className={`${styles.badge} ${styles.info}`} style={{ marginLeft: "0.5rem" }}>
                        Success Expected ✓
                    </span>
                </h3>
                <p style={{ fontSize: "12px", color: "#666", margin: "0.5rem 0 1rem 0" }}>
                    Tool should be callable by both model and app. Default behavior when visibility is omitted.
                </p>
                <div className={styles.row}>
                    <button onClick={() => callTool("visibility-test-default", setDefaultTest)}>
                        Call visibility-test-default
                    </button>
                    {defaultTest.status !== "idle" && (
                        <span
                            className={`${styles.badge} ${
                                defaultTest.status === "running"
                                    ? styles.info
                                    : defaultTest.status === "success"
                                    ? styles.success
                                    : styles.error
                            }`}
                        >
                            {defaultTest.status === "running"
                                ? "Running..."
                                : defaultTest.status === "success"
                                ? "Success"
                                : "Error"}
                        </span>
                    )}
                </div>
                {defaultTest.data && (
                    <div
                        className={`${styles.result} ${
                            defaultTest.status === "success" ? styles.success : styles.error
                        }`}
                    >
                        <pre style={{ margin: 0, fontSize: "11px", overflow: "auto" }}>{defaultTest.data}</pre>
                    </div>
                )}
            </div>

            {/* Test 2: App-Only Visibility */}
            <div className={styles.section}>
                <h3>
                    2. App-Only Visibility
                    <span className={`${styles.badge} ${styles.info}`} style={{ marginLeft: "0.5rem" }}>
                        Success Expected ✓
                    </span>
                </h3>
                <p style={{ fontSize: "12px", color: "#666", margin: "0.5rem 0 1rem 0" }}>
                    Tool is hidden from model but callable by app. Used for UI-only interactions like refresh buttons.
                    Config: <code style={{ background: "#f0f0f0", padding: "2px 4px", borderRadius: "3px" }}>visibility: ["app"]</code>
                </p>
                <div className={styles.row}>
                    <button onClick={() => callTool("visibility-test-app-only", setAppOnlyTest)}>
                        Call visibility-test-app-only
                    </button>
                    {appOnlyTest.status !== "idle" && (
                        <span
                            className={`${styles.badge} ${
                                appOnlyTest.status === "running"
                                    ? styles.info
                                    : appOnlyTest.status === "success"
                                    ? styles.success
                                    : styles.error
                            }`}
                        >
                            {appOnlyTest.status === "running"
                                ? "Running..."
                                : appOnlyTest.status === "success"
                                ? "Success"
                                : "Error"}
                        </span>
                    )}
                </div>
                {appOnlyTest.data && (
                    <div
                        className={`${styles.result} ${
                            appOnlyTest.status === "success" ? styles.success : styles.error
                        }`}
                    >
                        <pre style={{ margin: 0, fontSize: "11px", overflow: "auto" }}>{appOnlyTest.data}</pre>
                    </div>
                )}
            </div>

            {/* Test 3: Model-Only Visibility */}
            <div className={styles.section}>
                <h3>
                    3. Model-Only Visibility
                    <span className={`${styles.badge} ${styles.error}`} style={{ marginLeft: "0.5rem" }}>
                        Error Expected ✗
                    </span>
                </h3>
                <p style={{ fontSize: "12px", color: "#666", margin: "0.5rem 0 1rem 0" }}>
                    Tool is visible to model but app cannot call it. Host should reject this call.
                    Config: <code style={{ background: "#f0f0f0", padding: "2px 4px", borderRadius: "3px" }}>visibility: ["model"]</code>
                </p>
                <div className={styles.row}>
                    <button onClick={() => callTool("visibility-test-model-only", setModelOnlyTest)}>
                        Call visibility-test-model-only
                    </button>
                    {modelOnlyTest.status !== "idle" && (
                        <span
                            className={`${styles.badge} ${
                                modelOnlyTest.status === "running"
                                    ? styles.info
                                    : modelOnlyTest.status === "error"
                                    ? styles.success // Error is expected, so show as success
                                    : styles.error // Success would be unexpected
                            }`}
                        >
                            {modelOnlyTest.status === "running"
                                ? "Running..."
                                : modelOnlyTest.status === "error"
                                ? "Rejected (Expected)"
                                : "Unexpected Success"}
                        </span>
                    )}
                </div>
                {modelOnlyTest.data && (
                    <div
                        className={`${styles.result} ${
                            modelOnlyTest.status === "error" ? styles.success : styles.error
                        }`}
                    >
                        <pre style={{ margin: 0, fontSize: "11px", overflow: "auto" }}>{modelOnlyTest.data}</pre>
                    </div>
                )}
            </div>

            {/* Documentation Section */}
            <div className={styles.section}>
                <h3>Model-Side Testing (Manual Verification)</h3>
                <div style={{ fontSize: "12px", color: "#666", lineHeight: "1.6" }}>
                    <p><strong>Note:</strong> The app cannot query tools/list directly, so model-side behavior must be verified manually.</p>

                    <p><strong>Expected Host Behavior:</strong></p>
                    <ul style={{ marginLeft: "1.5rem" }}>
                        <li>Model's tool list should include <code>visibility-test-default</code> and <code>visibility-test-model-only</code></li>
                        <li>Model's tool list should NOT include <code>visibility-test-app-only</code> (hidden from model)</li>
                        <li>Model can successfully call <code>visibility-test-default</code> and <code>visibility-test-model-only</code></li>
                    </ul>

                    <p><strong>Spec Reference (SEP-1865 lines 314-393):</strong></p>
                    <ul style={{ marginLeft: "1.5rem" }}>
                        <li><code>visibility</code> defaults to <code>["model", "app"]</code> if omitted</li>
                        <li><code>"model"</code>: Tool visible to and callable by the agent</li>
                        <li><code>"app"</code>: Tool callable by the app from same server connection only</li>
                        <li>Host MUST NOT include tools without <code>"model"</code> in agent's tool list</li>
                        <li>Host MUST reject tools/call from apps for tools without <code>"app"</code> in visibility</li>
                    </ul>
                </div>
            </div>
        </>
    );
}

// ============= RENDER =============

createRoot(document.getElementById("root")!).render(
    <StrictMode>
        <TestBenchApp />
    </StrictMode>,
);
