import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  Check,
  Loader2,
  RefreshCw,
  RotateCcw,
  Upload,
  X,
} from 'lucide-react';

interface CameraCaptureModalProps {
  open: boolean;
  onClose: () => void;
  onCaptureFile: (file: File) => void;
  onFallbackFilePick: () => void;
}

export const CameraCaptureModal: React.FC<CameraCaptureModalProps> = ({
  open,
  onClose,
  onCaptureFile,
  onFallbackFilePick,
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [starting, setStarting] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [capturedUrl, setCapturedUrl] = useState<string | null>(null);
  const [capturedBlob, setCapturedBlob] = useState<Blob | null>(null);

  const stopStream = useCallback(() => {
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
      stopStream();
      setStarting(true);
      setCameraError(null);

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setStarting(false);
        setCameraError(
          '현재 브라우저 환경에서 실시간 카메라를 지원하지 않습니다. 아래 버튼으로 기기 카메라 또는 앨범에서 사진을 선택해 주세요.'
        );
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: mode },
            width: { ideal: 1920 },
            height: { ideal: 1080 },
          },
          audio: false,
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
      } catch (err: unknown) {
        const name = err instanceof Error ? err.name : '';
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
          setCameraError(
            '카메라 접근 권한이 차단되어 있습니다. 브라우저 주소창에서 카메라 권한을 허용하거나, 아래 버튼으로 기기 카메라 앱을 열어 촬영해 주세요.'
          );
        } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
          setCameraError(
            '연결된 카메라 장치를 찾을 수 없습니다. 아래 버튼으로 저장된 영수증 사진 또는 기기 카메라를 이용해 주세요.'
          );
        } else {
          setCameraError(
            '카메라를 시작하지 못했습니다. 다른 앱이 카메라를 사용 중인지 확인하거나 아래 버튼으로 파일을 선택해 주세요.'
          );
        }
      } finally {
        setStarting(false);
      }
    },
    [stopStream]
  );

  useEffect(() => {
    if (!open) {
      stopStream();
      if (capturedUrl) URL.revokeObjectURL(capturedUrl);
      setCapturedUrl(null);
      setCapturedBlob(null);
      setCameraError(null);
      return;
    }

    if (!capturedUrl) {
      void startCamera(facingMode);
    }

    return () => {
      stopStream();
    };
  }, [open, facingMode, capturedUrl, startCamera, stopStream]);

  if (!open) return null;

  const handleShutter = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || video.videoWidth === 0 || video.videoHeight === 0) return;

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        stopStream();
        setCapturedBlob(blob);
        setCapturedUrl(url);
      },
      'image/jpeg',
      0.92
    );
  };

  const handleRetake = () => {
    if (capturedUrl) URL.revokeObjectURL(capturedUrl);
    setCapturedUrl(null);
    setCapturedBlob(null);
  };

  const handleConfirm = () => {
    if (!capturedBlob) return;
    const now = new Date();
    const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(
      2,
      '0'
    )}${String(now.getDate()).padStart(2, '0')}_${String(now.getHours()).padStart(
      2,
      '0'
    )}${String(now.getMinutes()).padStart(2, '0')}${String(now.getSeconds()).padStart(
      2,
      '0'
    )}`;
    const file = new File([capturedBlob], `receipt_camera_${stamp}.jpg`, {
      type: 'image/jpeg',
    });
    onCaptureFile(file);
    onClose();
  };

  const handleSwitchCamera = () => {
    setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-slate-900/70 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative z-10 flex w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-700 bg-slate-950 text-white shadow-2xl animate-fade-in-scale">
        {/* Top bar */}
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#2563EB] text-white">
              <Camera className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-[15px] font-bold leading-tight">영수증 사진 촬영</h2>
              <p className="text-[11px] text-slate-400">
                영수증이 화면 프레임 안에 선명하게 들어오도록 맞춰 촬영하세요.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
            aria-label="촬영 닫기"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Viewport */}
        <div className="relative flex aspect-[4/3] w-full items-center justify-center bg-black overflow-hidden">
          {capturedUrl ? (
            <img
              src={capturedUrl}
              alt="촬영된 영수증 미리보기"
              className="h-full w-full object-contain"
            />
          ) : cameraError ? (
            <div className="flex max-w-sm flex-col items-center gap-3 px-6 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-500/15 text-red-400">
                <AlertCircle className="h-6 w-6" />
              </div>
              <p className="text-[13px] leading-relaxed text-slate-200">
                {cameraError}
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onFallbackFilePick();
                }}
                className="mt-1 inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-[13px] font-semibold text-white hover:bg-[#1D4ED8] cursor-pointer"
              >
                <Upload className="h-4 w-4" />
                <span>기기 카메라 / 사진 선택</span>
              </button>
            </div>
          ) : (
            <>
              <video
                ref={videoRef}
                playsInline
                muted
                autoPlay
                className="h-full w-full object-cover"
              />
              {/* Receipt framing guide overlay */}
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6 sm:p-10">
                <div className="relative h-full w-full max-w-[300px] rounded-xl border border-white/35 shadow-[0_0_0_9999px_rgba(0,0,0,0.32)]">
                  <span className="absolute -left-0.5 -top-0.5 h-6 w-6 rounded-tl-xl border-l-[3px] border-t-[3px] border-[#60A5FA]" />
                  <span className="absolute -right-0.5 -top-0.5 h-6 w-6 rounded-tr-xl border-r-[3px] border-t-[3px] border-[#60A5FA]" />
                  <span className="absolute -bottom-0.5 -left-0.5 h-6 w-6 rounded-bl-xl border-b-[3px] border-l-[3px] border-[#60A5FA]" />
                  <span className="absolute -bottom-0.5 -right-0.5 h-6 w-6 rounded-br-xl border-b-[3px] border-r-[3px] border-[#60A5FA]" />
                </div>
              </div>
              {starting && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/75">
                  <Loader2 className="h-7 w-7 animate-spin text-[#60A5FA]" />
                  <span className="text-[13px] text-slate-200">
                    카메라를 연결하고 있습니다...
                  </span>
                </div>
              )}
            </>
          )}
          <canvas ref={canvasRef} className="hidden" />
        </div>

        {/* Bottom Controls */}
        <div className="flex items-center justify-between gap-3 border-t border-slate-800 bg-slate-900/95 px-5 py-4">
          {capturedUrl ? (
            <>
              <button
                type="button"
                onClick={handleRetake}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-4 py-2.5 text-[13px] font-semibold text-slate-200 hover:bg-slate-700 cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
                <span>다시 찍기</span>
              </button>
              <button
                type="button"
                onClick={handleConfirm}
                className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-5 py-2.5 text-[13px] font-semibold text-white hover:bg-[#1D4ED8] cursor-pointer"
              >
                <Check className="h-4 w-4" />
                <span>이 사진 사용하기 (AI 자동인식)</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onFallbackFilePick();
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-2 text-[12px] font-semibold text-slate-200 hover:bg-slate-700 cursor-pointer whitespace-nowrap"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>기기 카메라/앨범</span>
              </button>

              <button
                type="button"
                disabled={Boolean(cameraError) || starting}
                onClick={handleShutter}
                className="flex h-14 w-14 items-center justify-center rounded-full border-4 border-white/40 bg-white text-[#0F172A] shadow-lg transition-transform active:scale-95 disabled:opacity-40 cursor-pointer"
                aria-label="사진 촬영"
                title="촬영하기"
              >
                <span className="h-10 w-10 rounded-full border-2 border-[#0F172A]/15 bg-[#2563EB]" />
              </button>

              <button
                type="button"
                disabled={Boolean(cameraError) || starting}
                onClick={handleSwitchCamera}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-2 text-[12px] font-semibold text-slate-200 hover:bg-slate-700 disabled:opacity-40 cursor-pointer whitespace-nowrap"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>카메라 전환</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
