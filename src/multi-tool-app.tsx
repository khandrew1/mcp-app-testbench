/**
 * @file Multi-Tool Dashboard - demonstrates a single widget hydrated by multiple tool calls.
 */
import type { App } from "@modelcontextprotocol/ext-apps";
import { useApp } from "@modelcontextprotocol/ext-apps/react";
import { StrictMode, useCallback, useState } from "react";
import { createRoot } from "react-dom/client";
import styles from "./multi-tool-app.module.css";

const IMPLEMENTATION = { name: "Multi-Tool Dashboard", version: "1.0.0" };

const log = {
  info: console.log.bind(console, "[DASHBOARD]"),
  error: console.error.bind(console, "[DASHBOARD]"),
};

interface WeatherData {
  temperature: number;
  condition: string;
  location: string;
}

interface StatsData {
  activeUsers: number;
  requestsToday: number;
  uptime: string;
}

interface QuoteData {
  text: string;
  author: string;
}

function MultiToolApp() {
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [stats, setStats] = useState<StatsData | null>(null);
  const [quote, setQuote] = useState<QuoteData | null>(null);
  const [loading, setLoading] = useState(false);

  const { app, error } = useApp({
    appInfo: IMPLEMENTATION,
    capabilities: {},
    onAppCreated: (app) => {
      app.ontoolinput = async (input) => {
        log.info("Tool input:", input);
        setLoading(true);
      };

      app.ontoolresult = async (result) => {
        log.info("Tool result:", result);
        setLoading(false);
        const sc = result.structuredContent as Record<string, unknown> | undefined;
        if (!sc?.type) return;

        switch (sc.type) {
          case "weather":
            setWeather(sc.data as WeatherData);
            break;
          case "stats":
            setStats(sc.data as StatsData);
            break;
          case "quote":
            setQuote(sc.data as QuoteData);
            break;
        }
      };

      app.onerror = log.error;
    },
  });

  if (error) return <div><strong>ERROR:</strong> {error.message}</div>;
  if (!app) return <div>Connecting...</div>;

  const filledCount = [weather, stats, quote].filter(Boolean).length;

  return (
    <DashboardInner
      app={app}
      weather={weather}
      stats={stats}
      quote={quote}
      loading={loading}
      filledCount={filledCount}
    />
  );
}

interface DashboardInnerProps {
  app: App;
  weather: WeatherData | null;
  stats: StatsData | null;
  quote: QuoteData | null;
  loading: boolean;
  filledCount: number;
}

function DashboardInner({ app, weather, stats, quote, loading, filledCount }: DashboardInnerProps) {
  const callTool = useCallback(async (name: string) => {
    try {
      log.info(`Calling ${name}...`);
      await app.callServerTool({ name, arguments: {} });
    } catch (e) {
      log.error(e);
    }
  }, [app]);

  return (
    <main className={styles.main}>
      <h2 className={styles.header}>Multi-Tool Dashboard</h2>
      <p className={styles.counter}>
        {filledCount}/3 tools reported{loading ? " — loading..." : ""}
      </p>

      <div className={styles.grid}>
        {/* Weather Card */}
        <div className={styles.card}>
          <div className={styles.cardTitle}>Weather</div>
          <div className={styles.cardContent}>
            {weather ? (
              <>
                <div>{weather.location}</div>
                <div><strong>{weather.temperature}°F</strong></div>
                <div>{weather.condition}</div>
              </>
            ) : (
              <span className={styles.waiting}>Waiting for weather...</span>
            )}
          </div>
          <button className={styles.cardButton} onClick={() => callTool("dashboard-weather")}>
            Fetch Weather
          </button>
        </div>

        {/* Stats Card */}
        <div className={styles.card}>
          <div className={styles.cardTitle}>Stats</div>
          <div className={styles.cardContent}>
            {stats ? (
              <>
                <div>Users: <strong>{stats.activeUsers}</strong></div>
                <div>Requests: <strong>{stats.requestsToday}</strong></div>
                <div>Uptime: {stats.uptime}</div>
              </>
            ) : (
              <span className={styles.waiting}>Waiting for stats...</span>
            )}
          </div>
          <button className={styles.cardButton} onClick={() => callTool("dashboard-stats")}>
            Fetch Stats
          </button>
        </div>

        {/* Quote Card */}
        <div className={styles.card}>
          <div className={styles.cardTitle}>Quote</div>
          <div className={styles.cardContent}>
            {quote ? (
              <>
                <div>"{quote.text}"</div>
                <div style={{ textAlign: "right", fontSize: "0.8125rem", color: "#6b7280" }}>
                  — {quote.author}
                </div>
              </>
            ) : (
              <span className={styles.waiting}>Waiting for quote...</span>
            )}
          </div>
          <button className={styles.cardButton} onClick={() => callTool("dashboard-quote")}>
            Fetch Quote
          </button>
        </div>
      </div>
    </main>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <MultiToolApp />
  </StrictMode>,
);
