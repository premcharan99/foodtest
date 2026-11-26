import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import { motion } from 'framer-motion';
import { Camera, RefreshCw, Upload, X, AlertCircle } from 'lucide-react';
import { captureVideoFrameToBlob, normalizeImageFileToBlob } from '../lib/imageCapture';

interface CameraScannerProps {
  onCapture: (imageBlob: Blob) => void;
  onCancel: () => void;
}

export function CameraScanner({ onCapture, onCancel }: CameraScannerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isStreamReady, setIsStreamReady] = useState(false);
  const [isCapturing, setIsCapturing] = useState(false);

  const stopCameraTracks = useCallback(() => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const startCamera = useCallback(
    async (mode: 'environment' | 'user') => {
      stopCameraTracks();
      setCameraError(null);
      setIsStreamReady(false);

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraError(
          'Live browser camera access is unavailable in this context. Use the camera/photo capture button below instead.'
        );
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: mode },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
          setIsStreamReady(true);
        }
      } catch (err) {
        const message =
          err instanceof Error && err.name === 'NotAllowedError'
            ? 'Camera permission was denied. Allow camera access or use the device camera capture button below.'
            : 'Could not open the live camera stream. You can use the device camera / photo capture button below.';
        setCameraError(message);
      }
    },
    [stopCameraTracks]
  );

  useEffect(() => {
    void startCamera(facingMode);
    return () => {
      stopCameraTracks();
    };
  }, [facingMode, startCamera, stopCameraTracks]);

  const handleTakePicture = async () => {
    if (!videoRef.current || !isStreamReady || isCapturing) return;
    setIsCapturing(true);
    try {
      const blob = await captureVideoFrameToBlob(videoRef.current);
      stopCameraTracks();
      onCapture(blob);
    } catch (err) {
      setCameraError(err instanceof Error ? err.message : 'Failed to capture image.');
      setIsCapturing(false);
    }
  };

  const handleFileCapture = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Reset input immediately so no reference persists
    event.target.value = '';
    if (!file) return;

    setIsCapturing(true);
    try {
      const blob = await normalizeImageFileToBlob(file);
      stopCameraTracks();
      onCapture(blob);
    } catch (err) {
      setCameraError(err instanceof Error ? err.message : 'Failed to process selected image.');
      setIsCapturing(false);
    }
  };

  const handleToggleFacing = () => {
    setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'));
  };

  const handleCancel = () => {
    stopCameraTracks();
    onCancel();
  };

  return (
    <motion.section
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.98 }}
      className="mx-auto w-full max-w-xl"
      aria-label="Food camera scanner"
    >
      <div className="overflow-hidden rounded-3xl border border-slate-800 bg-slate-900/90 shadow-2xl">
        {/* Top bar */}
        <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-emerald-400" />
            <span className="text-sm font-medium text-slate-200">Live Food Camera</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleToggleFacing}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-700"
              aria-label="Switch camera"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Flip
            </button>
            <button
              type="button"
              onClick={handleCancel}
              className="inline-flex items-center gap-1 rounded-full border border-slate-700 bg-slate-800/80 p-1.5 text-slate-300 transition hover:bg-slate-700 hover:text-white"
              aria-label="Close camera"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Viewfinder */}
        <div className="relative aspect-[4/5] w-full bg-slate-950 sm:aspect-[4/3]">
          <video
            ref={videoRef}
            playsInline
            muted
            autoPlay
            className={`h-full w-full object-cover ${cameraError ? 'hidden' : 'block'}`}
          />

          {/* Framing guide */}
          {!cameraError && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-8">
              <div className="h-full w-full max-h-72 max-w-72 rounded-3xl border-2 border-dashed border-emerald-400/50 shadow-[0_0_0_9999px_rgba(2,6,23,0.35)]" />
            </div>
          )}

          {/* Error / Fallback state */}
          {cameraError && (
            <div className="flex h-full flex-col items-center justify-center gap-4 p-6 text-center">
              <div className="rounded-2xl bg-amber-500/10 p-3 text-amber-400">
                <AlertCircle className="h-8 w-8" />
              </div>
              <p className="max-w-sm text-sm leading-relaxed text-slate-300">{cameraError}</p>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 rounded-2xl bg-emerald-500 px-5 py-3 text-sm font-semibold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400"
              >
                <Camera className="h-4 w-4" />
                Open Device Camera / Photo
              </button>
            </div>
          )}
        </div>

        {/* Controls */}
        <div className="flex flex-col gap-3 border-t border-slate-800 bg-slate-900/95 p-4">
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isCapturing}
              className="inline-flex items-center gap-2 rounded-2xl border border-slate-700 bg-slate-800 px-4 py-3 text-xs font-medium text-slate-200 transition hover:bg-slate-700 disabled:opacity-50"
            >
              <Upload className="h-4 w-4 text-slate-400" />
              Use Photo
            </button>

            <button
              type="button"
              onClick={handleTakePicture}
              disabled={!isStreamReady || isCapturing || Boolean(cameraError)}
              className="inline-flex flex-1 items-center justify-center gap-2.5 rounded-2xl bg-emerald-500 px-6 py-3.5 text-sm font-semibold text-slate-950 shadow-lg shadow-emerald-500/25 transition hover:bg-emerald-400 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Camera className="h-5 w-5" />
              {isCapturing ? 'Capturing...' : 'Take Food Picture'}
            </button>
          </div>

          <p className="text-center text-[11px] text-slate-400">
            Center the entire meal for better portion estimation. Image is sent directly to Gemini and never saved.
          </p>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleFileCapture}
            className="hidden"
            aria-label="Capture or select food image"
          />
        </div>
      </div>
    </motion.section>
  );
}
