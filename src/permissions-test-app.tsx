/**
 * @file Permissions Test App - Camera and Microphone testing
 */
import { useApp } from "@modelcontextprotocol/ext-apps/react";
import { StrictMode, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import styles from "./permissions-test-app.module.css";

const IMPLEMENTATION = { name: "Permissions Test App", version: "1.0.0" };

function PermissionsTestApp() {
    const { app, error } = useApp({
        appInfo: IMPLEMENTATION,
        capabilities: {},
    });

    if (error) {
        return (
            <main className={styles.container}>
                <div className={styles.header}>
                    <h2>Permissions Test</h2>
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
                    <h2>Permissions Test</h2>
                </div>
                <div>Connecting...</div>
            </main>
        );
    }

    return <PermissionsTestInner />;
}

function PermissionsTestInner() {
    const videoRef = useRef<HTMLVideoElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const [stream, setStream] = useState<MediaStream | null>(null);
    const [cameraStatus, setCameraStatus] = useState<"idle" | "requesting" | "active" | "error">("idle");
    const [micStatus, setMicStatus] = useState<"idle" | "active" | "error">("idle");
    const [errorMessage, setErrorMessage] = useState<string>("");
    const [audioLevel, setAudioLevel] = useState<number>(0);
    const audioContextRef = useRef<AudioContext | null>(null);
    const analyserRef = useRef<AnalyserNode | null>(null);
    const animationFrameRef = useRef<number | null>(null);

    const startCamera = async () => {
        setCameraStatus("requesting");
        setErrorMessage("");
        try {
            const mediaStream = await navigator.mediaDevices.getUserMedia({
                video: { width: 640, height: 480 },
                audio: true,
            });

            setStream(mediaStream);
            setCameraStatus("active");

            if (videoRef.current) {
                videoRef.current.srcObject = mediaStream;
            }

            // Setup audio visualization
            setupAudioVisualization(mediaStream);
        } catch (err) {
            setCameraStatus("error");
            setMicStatus("error");
            setErrorMessage(err instanceof Error ? err.message : String(err));
        }
    };

    const setupAudioVisualization = (mediaStream: MediaStream) => {
        try {
            const audioContext = new AudioContext();
            const analyser = audioContext.createAnalyser();
            const source = audioContext.createMediaStreamSource(mediaStream);

            analyser.fftSize = 256;
            source.connect(analyser);

            audioContextRef.current = audioContext;
            analyserRef.current = analyser;
            setMicStatus("active");

            visualizeAudio();
        } catch (err) {
            setMicStatus("error");
            console.error("Audio setup error:", err);
        }
    };

    const visualizeAudio = () => {
        if (!analyserRef.current) return;

        const dataArray = new Uint8Array(analyserRef.current.frequencyBinCount);
        analyserRef.current.getByteFrequencyData(dataArray);

        const average = dataArray.reduce((a, b) => a + b, 0) / dataArray.length;
        setAudioLevel(average);

        animationFrameRef.current = requestAnimationFrame(visualizeAudio);
    };

    const stopCamera = () => {
        if (stream) {
            stream.getTracks().forEach((track) => track.stop());
            setStream(null);
        }

        if (audioContextRef.current) {
            audioContextRef.current.close();
            audioContextRef.current = null;
        }

        if (animationFrameRef.current) {
            cancelAnimationFrame(animationFrameRef.current);
            animationFrameRef.current = null;
        }

        analyserRef.current = null;
        setCameraStatus("idle");
        setMicStatus("idle");
        setAudioLevel(0);
    };

    const takeSnapshot = () => {
        if (!videoRef.current || !canvasRef.current) return;

        const canvas = canvasRef.current;
        const video = videoRef.current;
        const ctx = canvas.getContext("2d");

        if (!ctx) return;

        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        ctx.drawImage(video, 0, 0);
    };

    useEffect(() => {
        return () => {
            stopCamera();
        };
    }, []);

    return (
        <main className={styles.container}>
            <div className={styles.header}>
                <h2>Camera & Microphone Test</h2>
                <span className={`${styles.badge} ${cameraStatus === "active" ? styles.connected : ""}`}>
                    {cameraStatus === "active" ? "Active" : cameraStatus}
                </span>
            </div>

            <div className={styles.section}>
                <h3>Camera</h3>
                <div className={styles.videoContainer}>
                    <video
                        ref={videoRef}
                        autoPlay
                        playsInline
                        muted
                        className={styles.video}
                    />
                </div>

                <div className={styles.buttonRow}>
                    {cameraStatus !== "active" ? (
                        <button onClick={startCamera} disabled={cameraStatus === "requesting"}>
                            {cameraStatus === "requesting" ? "Requesting..." : "Start Camera & Mic"}
                        </button>
                    ) : (
                        <>
                            <button onClick={stopCamera}>Stop</button>
                            <button onClick={takeSnapshot}>Take Snapshot</button>
                        </>
                    )}
                </div>

                {errorMessage && (
                    <div className={`${styles.result} ${styles.error}`}>{errorMessage}</div>
                )}
            </div>

            <div className={styles.section}>
                <h3>Microphone</h3>
                <div className={styles.micStatus}>
                    <span>Status: <strong>{micStatus}</strong></span>
                </div>
                {micStatus === "active" && (
                    <div className={styles.audioVisualizer}>
                        <div className={styles.audioLabel}>Audio Level:</div>
                        <div className={styles.audioBar}>
                            <div
                                className={styles.audioLevel}
                                style={{ width: `${Math.min(100, (audioLevel / 128) * 100)}%` }}
                            />
                        </div>
                        <span className={styles.audioValue}>{Math.round(audioLevel)}</span>
                    </div>
                )}
            </div>

            <div className={styles.section}>
                <h3>Snapshot</h3>
                <canvas ref={canvasRef} className={styles.canvas} />
            </div>
        </main>
    );
}

createRoot(document.getElementById("root")!).render(
    <StrictMode>
        <PermissionsTestApp />
    </StrictMode>,
);
