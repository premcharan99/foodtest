import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Camera, Lock, ShieldCheck, Sparkles, Zap, AlertCircle } from 'lucide-react';
import type { AnalyzeApiResponse, NutritionAnalysisResult } from '../shared/nutrition';
import { CameraScanner } from './components/CameraScanner';
import { NutritionResults } from './components/NutritionResults';

type AppScreen = 'home' | 'camera' | 'analyzing' | 'results' | 'error';

export function App() {
  const [screen, setScreen] = useState<AppScreen>('home');
  const [analysis, setAnalysis] = useState<NutritionAnalysisResult | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const previewUrlRef = useRef<string | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const clearEphemeralSession = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    setPreviewUrl(null);
    setAnalysis(null);
    setErrorMessage(null);
  }, []);

  // Wipe temporary in-memory state when the user leaves or closes the page
  useEffect(() => {
    const handleLeave = () => {
      clearEphemeralSession();
    };
    window.addEventListener('pagehide', handleLeave);
    window.addEventListener('beforeunload', handleLeave);
    return () => {
      window.removeEventListener('pagehide', handleLeave);
      window.removeEventListener('beforeunload', handleLeave);
      handleLeave();
    };
  }, [clearEphemeralSession]);

  const handleStartScan = () => {
    clearEphemeralSession();
    setScreen('camera');
  };

  const handleCapture = async (imageBlob: Blob) => {
    clearEphemeralSession();

    const tempUrl = URL.createObjectURL(imageBlob);
    previewUrlRef.current = tempUrl;
    setPreviewUrl(tempUrl);
    setScreen('analyzing');

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const formData = new FormData();
      formData.append('image', imageBlob, 'food-scan.jpg');

      const response = await fetch('/api/analyze', {
        method: 'POST',
        body: formData,
        signal: controller.signal,
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as {
          error?: string;
          detail?: string;
        } | null;
        const message = payload?.detail
          ? `${payload.error ?? 'Analysis failed'} (${payload.detail})`
          : payload?.error || `Analysis failed with status ${response.status}`;
        throw new Error(message);
      }

      const data = (await response.json()) as AnalyzeApiResponse;
      setAnalysis(data.analysis);
      setScreen('results');
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to analyze the image with Gemini right now.'
      );
      setScreen('error');
    } finally {
      abortControllerRef.current = null;
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-950 via-slate-950 to-slate-900 text-slate-100">
      {/* Header */}
      <header className="sticky top-0 z-20 border-b border-slate-800/80 bg-slate-950/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3.5">
          <button
            type="button"
            onClick={() => {
              clearEphemeralSession();
              setScreen('home');
            }}
            className="flex items-center gap-2.5 text-left"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <span className="block text-sm font-bold tracking-tight text-white">
                NutriScan Live
              </span>
              <span className="block text-[11px] text-slate-400">
                Real-Time Gemini AI • Zero Storage
              </span>
            </div>
          </button>

          <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3 py-1 text-[11px] font-medium text-emerald-300">
            <Lock className="h-3 w-3" />
            <span>No DB / No History</span>
          </div>
        </div>
      </header>

      {/* Main */}
      <main className="mx-auto max-w-4xl px-4 py-8 sm:py-12">
        <AnimatePresence mode="wait">
          {screen === 'home' && (
            <motion.section
              key="home"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              className="mx-auto flex max-w-xl flex-col items-center text-center"
            >
              <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-slate-800 bg-slate-900/80 px-4 py-1.5 text-xs text-slate-300">
                <ShieldCheck className="h-4 w-4 text-emerald-400" />
                <span>Images analyzed in memory &amp; discarded immediately</span>
              </div>

              <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-5xl">
                Instant Food Nutrition from Your Camera
              </h1>

              <p className="mt-4 max-w-md text-sm leading-relaxed text-slate-400 sm:text-base">
                Point your camera at any meal. Gemini AI estimates portion size, calories, macros,
                glycemic index, and micronutrients in real time — with zero database, zero login,
                and zero saved history.
              </p>

              <button
                type="button"
                onClick={handleStartScan}
                className="mt-8 inline-flex items-center justify-center gap-3 rounded-2xl bg-emerald-500 px-8 py-4 text-base font-bold text-slate-950 shadow-xl shadow-emerald-500/25 transition hover:bg-emerald-400 active:scale-[0.98]"
              >
                <Camera className="h-5 w-5" />
                Scan Food
              </button>

              <div className="mt-10 grid w-full gap-3 text-left sm:grid-cols-3">
                <FeaturePill
                  icon={<Camera className="h-4 w-4 text-emerald-400" />}
                  title="1. Snap Photo"
                  description="Opens your camera directly without saving photos to disk."
                />
                <FeaturePill
                  icon={<Zap className="h-4 w-4 text-amber-400" />}
                  title="2. Live Gemini AI"
                  description="Multimodal vision estimates portion & nutrition instantly."
                />
                <FeaturePill
                  icon={<Lock className="h-4 w-4 text-sky-400" />}
                  title="3. Zero Retention"
                  description="Results stay only in temporary screen memory until cleared."
                />
              </div>
            </motion.section>
          )}

          {screen === 'camera' && (
            <CameraScanner
              key="camera"
              onCapture={handleCapture}
              onCancel={() => {
                clearEphemeralSession();
                setScreen('home');
              }}
            />
          )}

          {screen === 'analyzing' && (
            <motion.section
              key="analyzing"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              className="mx-auto flex max-w-md flex-col items-center rounded-3xl border border-slate-800 bg-slate-900/80 p-8 text-center shadow-2xl"
            >
              {previewUrl && (
                <div className="relative mb-6 h-40 w-40 overflow-hidden rounded-2xl border border-slate-700">
                  <img
                    src={previewUrl}
                    alt="Analyzing captured food"
                    className="h-full w-full object-cover opacity-80"
                  />
                  <div className="absolute inset-0 animate-pulse bg-emerald-500/15" />
                </div>
              )}

              <div className="mb-3 h-8 w-8 animate-spin rounded-full border-2 border-emerald-400 border-t-transparent" />
              <h2 className="text-lg font-bold text-white">Analyzing Food with Gemini AI...</h2>
              <p className="mt-2 text-xs leading-relaxed text-slate-400">
                Estimating serving size, calories, macronutrients, glycemic index, and blood sugar
                impact. Nothing is being stored.
              </p>
            </motion.section>
          )}

          {screen === 'results' && analysis && (
            <NutritionResults
              key="results"
              result={analysis}
              previewUrl={previewUrl}
              onNewScan={handleStartScan}
            />
          )}

          {screen === 'error' && (
            <motion.section
              key="error"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              className="mx-auto max-w-md rounded-3xl border border-rose-500/30 bg-rose-500/10 p-6 text-center"
            >
              <AlertCircle className="mx-auto h-10 w-10 text-rose-400" />
              <h2 className="mt-3 text-lg font-bold text-white">Could Not Complete Analysis</h2>
              <p className="mt-2 text-sm text-rose-200/90">
                {errorMessage ?? 'An unexpected error occurred.'}
              </p>
              <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
                <button
                  type="button"
                  onClick={handleStartScan}
                  className="inline-flex items-center justify-center gap-2 rounded-2xl bg-emerald-500 px-5 py-3 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400"
                >
                  <Camera className="h-4 w-4" />
                  Try Another Scan
                </button>
                <button
                  type="button"
                  onClick={() => {
                    clearEphemeralSession();
                    setScreen('home');
                  }}
                  className="rounded-2xl border border-slate-700 bg-slate-900 px-5 py-3 text-sm font-medium text-slate-200 transition hover:bg-slate-800"
                >
                  Back Home
                </button>
              </div>
            </motion.section>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}

function FeaturePill({
  icon,
  title,
  description,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div className="rounded-2xl border border-slate-800/90 bg-slate-900/60 p-4">
      <div className="flex items-center gap-2 text-xs font-semibold text-white">
        {icon}
        <span>{title}</span>
      </div>
      <p className="mt-1.5 text-xs leading-relaxed text-slate-400">{description}</p>
    </div>
  );
}

export default App;
