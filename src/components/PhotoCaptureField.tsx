import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import { Camera, RotateCcw, Trash2, Upload, VideoOff } from 'lucide-react';
import { EmployeeAvatar } from './EmployeeAvatar';
import { playCameraShutter } from '../utils/soundVoice';

interface PhotoCaptureFieldProps {
  fullName: string;
  department: string;
  avatarUrl: string;
  soundEnabled: boolean;
  error?: string;
  onChange: (nextAvatarUrl: string) => void;
}

const TARGET_SIZE = 360;

function drawSquareThumbnail(
  source: HTMLVideoElement | HTMLImageElement,
  sourceWidth: number,
  sourceHeight: number,
  mirror: boolean,
): string {
  const canvas = document.createElement('canvas');
  canvas.width = TARGET_SIZE;
  canvas.height = TARGET_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const side = Math.min(sourceWidth, sourceHeight);
  const sx = (sourceWidth - side) / 2;
  const sy = (sourceHeight - side) / 2;

  ctx.save();
  if (mirror) {
    ctx.translate(TARGET_SIZE, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(source, sx, sy, side, side, 0, 0, TARGET_SIZE, TARGET_SIZE);
  ctx.restore();

  return canvas.toDataURL('image/jpeg', 0.85);
}

export function PhotoCaptureField({
  fullName,
  department,
  avatarUrl,
  soundEnabled,
  error,
  onChange,
}: PhotoCaptureFieldProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraLoading, setCameraLoading] = useState(false);
  const [cameraError, setCameraError] = useState('');

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
    setCameraLoading(false);
  }, []);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  const startCamera = async () => {
    setCameraError('');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Camera access is not supported in this browser. Use Upload Photo instead.');
      return;
    }

    setCameraLoading(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user',
          width: { ideal: 640 },
          height: { ideal: 640 },
        },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      });
    } catch {
      setCameraError(
        'Could not access your camera. Allow camera permission or upload a photo file instead.',
      );
      stopCamera();
    } finally {
      setCameraLoading(false);
    }
  };

  const handleCaptureSelfie = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;

    const dataUrl = drawSquareThumbnail(
      video,
      video.videoWidth,
      video.videoHeight,
      true,
    );
    if (dataUrl) {
      if (soundEnabled) {
        playCameraShutter();
      }
      onChange(dataUrl);
      stopCamera();
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    setCameraError('');
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setCameraError('Please select a valid image file (JPEG, PNG, or WebP).');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const compressed = drawSquareThumbnail(img, img.width, img.height, false);
        if (compressed) {
          onChange(compressed);
        }
      };
      img.onerror = () => {
        setCameraError('Could not read the selected image.');
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <EmployeeAvatar
            name={fullName || 'New Employee'}
            department={department}
            avatarUrl={avatarUrl}
            size="lg"
          />
          <div>
            <div className="text-sm font-semibold text-slate-900">
              Employee Profile Photo
            </div>
            <p className="text-xs text-slate-600 mt-0.5">
              Take a live selfie with your camera or upload an image file.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
          {!cameraActive ? (
            <button
              type="button"
              onClick={startCamera}
              disabled={cameraLoading}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
            >
              <Camera className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {cameraLoading
                  ? 'Starting Camera...'
                  : avatarUrl
                    ? 'Retake Selfie'
                    : 'Take Selfie'}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={stopCamera}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap"
            >
              <VideoOff className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Cancel Camera</span>
            </button>
          )}

          <input
            ref={fileInputRef}
            id="employee-photo-upload"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFileChange}
            className="sr-only"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5 text-indigo-600" aria-hidden="true" />
            <span>Upload Photo</span>
          </button>

          {avatarUrl && !cameraActive && (
            <button
              type="button"
              onClick={() => onChange('')}
              aria-label="Remove profile photo"
              className="inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-medium text-rose-700 bg-white border border-slate-200 hover:bg-rose-50 hover:border-rose-200 rounded-lg transition-colors whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Remove</span>
            </button>
          )}
        </div>
      </div>

      {cameraActive && (
        <div className="pt-2 border-t border-slate-200 flex flex-col sm:flex-row items-center gap-4">
          <div className="relative w-44 h-44 rounded-xl overflow-hidden border-2 border-indigo-500 bg-slate-900 shrink-0">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover -scale-x-100"
            />
          </div>
          <div className="space-y-2.5 text-center sm:text-left">
            <p className="text-xs text-slate-600">
              Center your face inside the square frame and click <strong>Capture Selfie</strong>.
            </p>
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
              <button
                type="button"
                onClick={handleCaptureSelfie}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors"
              >
                <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Capture Selfie</span>
              </button>
              <button
                type="button"
                onClick={stopCamera}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Close Camera</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {(cameraError || error) && (
        <p role="alert" className="text-xs text-rose-600">
          {cameraError || error}
        </p>
      )}
    </div>
  );
}
