/**
 * @file App that demonstrates sending size changes to the host.
 */
import { App, PostMessageTransport } from "@modelcontextprotocol/ext-apps";
import { useCallback, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import styles from "./size-changed-app.module.css";


const IMPLEMENTATION = { name: "Test Size Changed", version: "1.0.0" };


const log = {
  info: console.log.bind(console, "[SIZE-TEST]"),
  warn: console.warn.bind(console, "[SIZE-TEST]"),
  error: console.error.bind(console, "[SIZE-TEST]"),
};


function TestSizeChangedApp() {
  const [app, setApp] = useState<App | null>(null);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    let mounted = true;

    async function connect() {
      try {
        const transport = new PostMessageTransport(window.parent, window);
        const appInstance = new App(IMPLEMENTATION, {}, { autoResize: false });

        // Register handlers before connecting
        appInstance.onteardown = async () => {
          log.info("App is being torn down");
          return {};
        };
        appInstance.onerror = log.error;

        await appInstance.connect(transport);

        if (mounted) {
          setApp(appInstance);
          setError(null);
        }
      } catch (err) {
        if (mounted) {
          setApp(null);
          setError(err instanceof Error ? err : new Error("Failed to connect"));
        }
      }
    }

    connect();

    return () => {
      mounted = false;
    };
  }, []);

  if (error) return <div><strong>ERROR:</strong> {error.message}</div>;
  if (!app) return <div>Connecting...</div>;

  return <TestSizeChangedAppInner app={app} />;
}


interface TestSizeChangedAppInnerProps {
  app: App;
}
function TestSizeChangedAppInner({ app }: TestSizeChangedAppInnerProps) {
  const [width, setWidth] = useState(400);
  const [height, setHeight] = useState(300);

  const handleSendSizeChanged = useCallback(async () => {
    try {
      log.info(`Sending size changed: ${width}x${height}`);
      await app.sendSizeChanged({ width, height });
      log.info("Size changed notification sent successfully");
    } catch (e) {
      log.error("Failed to send size changed:", e);
    }
  }, [app, width, height]);

  return (
    <main className={styles.main}>
      <p className={styles.notice}>Watch activity in the DevTools console!</p>

      <div className={styles.action}>
        <p>
          <strong>Current Size:</strong> <code>{width} × {height}</code>
        </p>
      </div>

      <div className={styles.action}>
        <label htmlFor="width-input">Width (px):</label>
        <input
          id="width-input"
          type="number"
          value={width}
          onChange={(e) => setWidth(Number(e.target.value))}
          min={100}
          max={1920}
        />
      </div>

      <div className={styles.action}>
        <label htmlFor="height-input">Height (px):</label>
        <input
          id="height-input"
          type="number"
          value={height}
          onChange={(e) => setHeight(Number(e.target.value))}
          min={100}
          max={1080}
        />
      </div>

      <div className={styles.action}>
        <button onClick={handleSendSizeChanged}>Send Size Changed</button>
      </div>
    </main>
  );
}


createRoot(document.getElementById("root")!).render(
  <TestSizeChangedApp />,
);
