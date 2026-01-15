/**
 * @file CSP Test App - Frame Domains and Base URI Domains testing
 */
import { useApp } from "@modelcontextprotocol/ext-apps/react";
import { StrictMode, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import styles from "./csp-test-app.module.css";

const IMPLEMENTATION = { name: "CSP Test App", version: "1.0.0" };

type TestStatus = "idle" | "pass" | "fail";

interface ViolationEntry {
  id: number;
  time: string;
  directive: string;
  blockedUri: string;
}

function CspTestApp() {
  const { app, error } = useApp({
    appInfo: IMPLEMENTATION,
    capabilities: {},
  });

  if (error) {
    return (
      <main className={styles.container}>
        <div className={styles.header}>
          <h2>CSP Test</h2>
          <span className={`${styles.badge} ${styles.error}`}>Error</span>
        </div>
        <div className={`${styles.testResult} ${styles.fail}`}>{error.message}</div>
      </main>
    );
  }

  if (!app) {
    return (
      <main className={styles.container}>
        <div className={styles.header}>
          <h2>CSP Test</h2>
        </div>
        <div>Connecting...</div>
      </main>
    );
  }

  return <CspTestInner />;
}

function CspTestInner() {
  const iframeContainerRef = useRef<HTMLDivElement>(null);
  const [frameTestStatus, setFrameTestStatus] = useState<TestStatus>("idle");
  const [frameTestMessage, setFrameTestMessage] = useState<string>("Click a test button to begin");
  const [baseUriTestStatus, setBaseUriTestStatus] = useState<TestStatus>("idle");
  const [baseUriTestMessage, setBaseUriTestMessage] = useState<string>("Click a test button to begin");
  const [cspViolations, setCspViolations] = useState<ViolationEntry[]>([]);
  const [testRunning, setTestRunning] = useState(false);

  // Global CSP violation listener
  useEffect(() => {
    const handleViolation = (e: SecurityPolicyViolationEvent) => {
      addViolation(e);
    };

    document.addEventListener("securitypolicyviolation", handleViolation);

    return () => {
      document.removeEventListener("securitypolicyviolation", handleViolation);
    };
  }, []);

  const addViolation = (e: SecurityPolicyViolationEvent) => {
    const entry: ViolationEntry = {
      id: Date.now(),
      time: new Date().toLocaleTimeString(),
      directive: e.violatedDirective,
      blockedUri: e.blockedURI,
    };

    setCspViolations((prev) => [entry, ...prev].slice(0, 50)); // Keep last 50
  };

  const clearViolations = () => {
    setCspViolations([]);
  };

  // Frame Domains Tests
  const testAllowedFrame = () => {
    setFrameTestStatus("idle");
    setFrameTestMessage("Testing allowed frame (YouTube)...");
    setTestRunning(true);

    // Clear previous iframe
    if (iframeContainerRef.current) {
      iframeContainerRef.current.innerHTML = "";
    }

    const iframe = document.createElement("iframe");
    iframe.src = "https://www.youtube.com/embed/dQw4w9WgXcQ";
    iframe.width = "560";
    iframe.height = "315";
    iframe.style.border = "none";
    iframe.style.borderRadius = "8px";
    iframe.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture";

    let violationDetected = false;
    let loaded = false;

    const violationHandler = (e: SecurityPolicyViolationEvent) => {
      if (e.blockedURI.includes("youtube.com") || e.blockedURI.includes("youtube-nocookie.com")) {
        violationDetected = true;
        setFrameTestStatus("fail");
        setFrameTestMessage("FAIL: YouTube iframe was blocked by CSP");
        setTestRunning(false);
        document.removeEventListener("securitypolicyviolation", violationHandler);
      }
    };

    iframe.onload = () => {
      loaded = true;
      if (!violationDetected) {
        setFrameTestStatus("pass");
        setFrameTestMessage("PASS: YouTube iframe loaded successfully");
        setTestRunning(false);
      }
      document.removeEventListener("securitypolicyviolation", violationHandler);
    };

    iframe.onerror = () => {
      if (!violationDetected) {
        setFrameTestStatus("fail");
        setFrameTestMessage("FAIL: YouTube iframe failed to load (network error?)");
        setTestRunning(false);
      }
      document.removeEventListener("securitypolicyviolation", violationHandler);
    };

    document.addEventListener("securitypolicyviolation", violationHandler);

    // Timeout after 10 seconds
    setTimeout(() => {
      document.removeEventListener("securitypolicyviolation", violationHandler);
      if (!loaded && !violationDetected) {
        setFrameTestStatus("fail");
        setFrameTestMessage("FAIL: YouTube iframe timed out");
        setTestRunning(false);
      }
    }, 10000);

    iframeContainerRef.current?.appendChild(iframe);
  };

  const testBlockedFrame = () => {
    setFrameTestStatus("idle");
    setFrameTestMessage("Testing blocked frame (example.com)...");
    setTestRunning(true);

    // Clear previous iframe
    if (iframeContainerRef.current) {
      iframeContainerRef.current.innerHTML = "";
    }

    const iframe = document.createElement("iframe");
    iframe.src = "https://example.com";
    iframe.width = "560";
    iframe.height = "315";
    iframe.style.border = "none";
    iframe.style.borderRadius = "8px";

    let violationDetected = false;
    let loaded = false;

    const violationHandler = (e: SecurityPolicyViolationEvent) => {
      if (e.blockedURI.includes("example.com") && e.violatedDirective.includes("frame")) {
        violationDetected = true;
        setFrameTestStatus("pass");
        setFrameTestMessage("PASS: CSP correctly blocked example.com iframe");
        setTestRunning(false);
        document.removeEventListener("securitypolicyviolation", violationHandler);
      }
    };

    iframe.onload = () => {
      loaded = true;
      if (!violationDetected) {
        setFrameTestStatus("fail");
        setFrameTestMessage("FAIL: example.com iframe was NOT blocked by CSP");
        setTestRunning(false);
      }
      document.removeEventListener("securitypolicyviolation", violationHandler);
    };

    iframe.onerror = () => {
      // Error might mean it was blocked
      if (!violationDetected && !loaded) {
        // Wait a bit to see if violation event fires
        setTimeout(() => {
          if (!violationDetected) {
            setFrameTestStatus("fail");
            setFrameTestMessage("FAIL: Unclear result - iframe errored but no CSP violation detected");
            setTestRunning(false);
          }
        }, 1000);
      }
      document.removeEventListener("securitypolicyviolation", violationHandler);
    };

    document.addEventListener("securitypolicyviolation", violationHandler);

    // Timeout after 5 seconds
    setTimeout(() => {
      document.removeEventListener("securitypolicyviolation", violationHandler);
      if (!loaded && !violationDetected) {
        setFrameTestStatus("fail");
        setFrameTestMessage("FAIL: No clear result - neither loaded nor blocked by CSP");
        setTestRunning(false);
      }
    }, 5000);

    iframeContainerRef.current?.appendChild(iframe);
  };

  const clearFrameTest = () => {
    if (iframeContainerRef.current) {
      iframeContainerRef.current.innerHTML = "";
    }
    setFrameTestStatus("idle");
    setFrameTestMessage("Click a test button to begin");
    setTestRunning(false);
  };

  // Base URI Domains Tests
  const testAllowedBaseUri = () => {
    setBaseUriTestStatus("idle");
    setBaseUriTestMessage("Testing allowed base URI (jsdelivr)...");
    setTestRunning(true);

    // Remove existing base elements
    document.querySelectorAll("base").forEach((el) => el.remove());

    const base = document.createElement("base");
    const testUrl = "https://cdn.jsdelivr.net/";

    let violationDetected = false;

    const violationHandler = (e: SecurityPolicyViolationEvent) => {
      if (
        e.violatedDirective.includes("base-uri") &&
        e.blockedURI.includes("jsdelivr")
      ) {
        violationDetected = true;
        setBaseUriTestStatus("fail");
        setBaseUriTestMessage(`FAIL: CSP blocked allowed base URI: ${testUrl}`);
        setTestRunning(false);
        document.removeEventListener("securitypolicyviolation", violationHandler);
      }
    };

    document.addEventListener("securitypolicyviolation", violationHandler);

    try {
      base.href = testUrl;
      document.head.appendChild(base);

      setTimeout(() => {
        document.removeEventListener("securitypolicyviolation", violationHandler);

        if (!violationDetected && document.querySelector(`base[href="${testUrl}"]`)) {
          setBaseUriTestStatus("pass");
          setBaseUriTestMessage(`PASS: Base URI set to ${testUrl}`);
        } else if (!violationDetected) {
          setBaseUriTestStatus("fail");
          setBaseUriTestMessage("FAIL: Base element not found in DOM");
        }

        setTestRunning(false);
        // Clean up
        base.remove();
      }, 2000);
    } catch (err) {
      setBaseUriTestStatus("fail");
      setBaseUriTestMessage(`FAIL: Exception - ${err}`);
      setTestRunning(false);
      document.removeEventListener("securitypolicyviolation", violationHandler);
    }
  };

  const testBlockedBaseUri = () => {
    setBaseUriTestStatus("idle");
    setBaseUriTestMessage("Testing blocked base URI (unpkg)...");
    setTestRunning(true);

    // Remove existing base elements
    document.querySelectorAll("base").forEach((el) => el.remove());

    const base = document.createElement("base");
    const testUrl = "https://unpkg.com/";

    let violationDetected = false;

    const violationHandler = (e: SecurityPolicyViolationEvent) => {
      if (
        e.violatedDirective.includes("base-uri") &&
        e.blockedURI.includes("unpkg")
      ) {
        violationDetected = true;
        setBaseUriTestStatus("pass");
        setBaseUriTestMessage(`PASS: CSP correctly blocked ${testUrl}`);
        setTestRunning(false);
        document.removeEventListener("securitypolicyviolation", violationHandler);
      }
    };

    document.addEventListener("securitypolicyviolation", violationHandler);

    try {
      base.href = testUrl;
      document.head.appendChild(base);

      setTimeout(() => {
        document.removeEventListener("securitypolicyviolation", violationHandler);

        if (!violationDetected) {
          setBaseUriTestStatus("fail");
          setBaseUriTestMessage(`FAIL: CSP did not block ${testUrl}`);
        }

        setTestRunning(false);
        // Clean up
        base.remove();
      }, 2000);
    } catch (err) {
      // Exception might be thrown by CSP
      if (!violationDetected) {
        setBaseUriTestStatus("pass");
        setBaseUriTestMessage(`PASS: Exception thrown (CSP may have blocked): ${err}`);
      }
      setTestRunning(false);
      document.removeEventListener("securitypolicyviolation", violationHandler);
    }
  };

  const clearBaseTest = () => {
    setBaseUriTestStatus("idle");
    setBaseUriTestMessage("Click a test button to begin");
    setTestRunning(false);
    // Clean up any base elements
    document.querySelectorAll("base").forEach((el) => el.remove());
  };

  return (
    <main className={styles.container}>
      <div className={styles.header}>
        <h2>CSP Test (Frame & Base URI Domains)</h2>
        <span className={`${styles.badge} ${styles.connected}`}>Connected</span>
      </div>

      {/* Frame Domains Tests */}
      <div className={styles.section}>
        <h3>Frame Domains (iframe) Tests</h3>
        <div className={styles.buttonRow}>
          <button onClick={testAllowedFrame} disabled={testRunning}>
            Test Allowed Frame (YouTube)
          </button>
          <button onClick={testBlockedFrame} disabled={testRunning}>
            Test Blocked Frame (example.com)
          </button>
          <button onClick={clearFrameTest} disabled={testRunning} className={styles.clear}>
            Clear Frame Test
          </button>
        </div>

        <div className={styles.iframeContainer} ref={iframeContainerRef} />

        <div className={`${styles.testResult} ${styles[frameTestStatus]}`}>
          {frameTestMessage}
        </div>
      </div>

      {/* Base URI Domains Tests */}
      <div className={styles.section}>
        <h3>Base URI Domains Tests</h3>
        <div className={styles.buttonRow}>
          <button onClick={testAllowedBaseUri} disabled={testRunning}>
            Test Allowed Base URI (jsdelivr)
          </button>
          <button onClick={testBlockedBaseUri} disabled={testRunning}>
            Test Blocked Base URI (unpkg)
          </button>
          <button onClick={clearBaseTest} disabled={testRunning} className={styles.clear}>
            Clear Base Test
          </button>
        </div>

        <div className={`${styles.baseUriStatus} ${styles[baseUriTestStatus]}`}>
          {baseUriTestMessage}
        </div>
      </div>

      {/* CSP Violations Log */}
      <div className={styles.section}>
        <div className={styles.violationsLog}>
          <div className={styles.violationsHeader}>
            <h4>CSP Violations Log</h4>
            <button onClick={clearViolations}>Clear</button>
          </div>
          <div className={styles.violationsList}>
            {cspViolations.map((violation) => (
              <div key={violation.id} className={styles.violationEntry}>
                <div>
                  <span className={styles.violationTime}>{violation.time}</span>
                  <span className={styles.violationDirective}>{violation.directive}</span>
                </div>
                <div className={styles.violationUri}>Blocked: {violation.blockedUri}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <CspTestApp />
  </StrictMode>,
);
