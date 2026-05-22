/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from "react";
import { BrowserMultiFormatReader, BarcodeFormat, DecodeHintType } from "@zxing/library";
import { Info, HelpCircle, RefreshCw, Zap, X, AlertTriangle, Keyboard, CheckCircle2, ChevronLeft } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

interface CameraScannerProps {
  scannerTypeLabel: string;
  zone: "A" | "B";
  onScanSuccess: (code: string) => void;
  onClose: () => void;
}

/**
 * Procedural synthesization of a crisp hardware scanner electronic "Beep" using Web Audio API.
 * High frequency, short exponential decay, completely offline safe.
 */
export function playBeepSound() {
  try {
    const AudioContextConfig = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextConfig) return;
    
    const audioCtx = new AudioContextConfig();
    const oscillator = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();

    oscillator.connect(gainNode);
    gainNode.connect(audioCtx.destination);

    // Standard high-efficiency barcode scanner tone: 1050Hz - 1200Hz
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(1100, audioCtx.currentTime);

    // Rapid volume rise followed by smooth decay curves
    gainNode.gain.setValueAtTime(0.2, audioCtx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.15);

    oscillator.start(audioCtx.currentTime);
    oscillator.stop(audioCtx.currentTime + 0.16);
  } catch (err) {
    console.warn("Môi trường trình duyệt chưa cho phép phát âm thanh tự động hoặc lỗi WebAudio:", err);
  }
}

export default function CameraScanner({
  scannerTypeLabel,
  zone,
  onScanSuccess,
  onClose
}: CameraScannerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const codeReaderRef = useRef<BrowserMultiFormatReader | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [torchOn, setTorchOn] = useState(false);
  const [hasTorch, setHasTorch] = useState(false);
  const [scannerError, setScannerError] = useState<string | null>(null);
  const [isFlashing, setIsFlashing] = useState(false);
  const [manualCode, setManualCode] = useState("");
  const [isInitializing, setIsInitializing] = useState(true);
  const [isEnteringManual, setIsEnteringManual] = useState(false);
  const [cameraKey, setCameraKey] = useState(0);
  const [realTimeCode, setRealTimeCode] = useState<string>("");

  // Success Pop-ups states based on J&T Active Zones
  const [scannedAlert, setScannedAlert] = useState<{ code: string; zone: "A" | "B" } | null>(null);
  const scannedAlertRef = useRef<any>(null);
  const [particles, setParticles] = useState<Array<{
    id: number;
    color: string;
    dx: string;
    dy: string;
    rot: string;
    size: string;
    shape: "circle" | "square" | "triangle";
    delay: string;
  }>>([]);

  useEffect(() => {
    scannedAlertRef.current = scannedAlert;
  }, [scannedAlert]);

  // Initialize camera and decoder
  useEffect(() => {
    setIsFlashing(false);
    setIsInitializing(true);
    
    // Explicit format configuration: support 1D Barcodes + 2D QR Code simultaneously
    const hints = new Map<DecodeHintType, any>();
    hints.set(DecodeHintType.POSSIBLE_FORMATS, [
      BarcodeFormat.CODE_128,
      BarcodeFormat.CODE_39,
      BarcodeFormat.EAN_13,
      BarcodeFormat.QR_CODE
    ]);
    hints.set(DecodeHintType.TRY_HARDER, true);

    const codeReader = new BrowserMultiFormatReader(hints);
    codeReaderRef.current = codeReader;
    
    let activeStream: MediaStream | null = null;
    let active = true;
    let processTimer: any = null;

    async function startScanner() {
      try {
        // Enforce secure camera access utilizing exact user physical constraints: facingMode: { ideal: "environment" }
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } }
        });

        if (!active) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        activeStream = stream;
        streamRef.current = stream;

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.setAttribute('playsinline', 'true');
          videoRef.current.setAttribute('webkit-playsinline', 'true');
          await videoRef.current.play().catch((playErr) => console.warn("Video play interrupted:", playErr));
        }

        // Test track for hardware torch/flash capability
        const track = stream.getVideoTracks()[0];
        if (track) {
          const capabilities = track.getCapabilities ? track.getCapabilities() : {};
          if ("torch" in capabilities || "torch" in track.getSettings()) {
            setHasTorch(true);
          }
          // Implement auto-focus constraints on the video track query
          try {
            if ("focusMode" in capabilities) {
              const modes = (capabilities as any).focusMode || [];
              if (modes.includes("continuous")) {
                await track.applyConstraints({
                  advanced: [{ focusMode: "continuous" }]
                } as any);
              }
            }
          } catch (afErr) {
            console.warn("Could not apply continuous focusMode constraint:", afErr);
          }
        }

        setIsInitializing(false);

        // A. Standard ZXing native stream reader working in parallel
        if (videoRef.current) {
          codeReader.decodeFromVideoElementContinuously(videoRef.current, (result, error) => {
            if (!active) return;
            if (scannedAlertRef.current) return; // Freeze scans if success alert popup is present
            
            if (result) {
              const scannedText = result.getText();
              if (scannedText && scannedText.trim() !== "") {
                setRealTimeCode(scannedText.trim());
                handleTriggerScan(scannedText);
              }
            }
          });
        }

        // B. Secondary High-Contrast Viewfinder Centered Adaptive Binarizer Loop for supreme 1D barcode and QR sensitivity
        const binarizeCanvas = document.createElement("canvas");
        const binarizeCtx = binarizeCanvas.getContext("2d");
        const binarizeImg = new Image();

        const processFrame = async () => {
          if (!active) return;
          if (scannedAlertRef.current) {
            processTimer = setTimeout(processFrame, 150);
            return;
          }

          if (videoRef.current && videoRef.current.readyState === 4 && !isFlashing) {
            const video = videoRef.current;
            try {
              const videoW = video.videoWidth || 640;
              const videoH = video.videoHeight || 480;

              // Crop center 80% width and 50% height region corresponding to the visual box
              const cropW = Math.round(videoW * 0.8);
              const cropH = Math.round(videoH * 0.5);
              const cropX = Math.round((videoW - cropW) / 2);
              const cropY = Math.round((videoH - cropH) / 2);

              const targetW = 480;
              const targetH = 240;
              binarizeCanvas.width = targetW;
              binarizeCanvas.height = targetH;

              if (binarizeCtx) {
                // Render portion to canvas
                binarizeCtx.drawImage(video, cropX, cropY, cropW, cropH, 0, 0, targetW, targetH);

                // Apply binarization enhancement
                try {
                  const imgData = binarizeCtx.getImageData(0, 0, targetW, targetH);
                  const data = imgData.data;

                  // 1. Calculate relative average luminosity
                  let sum = 0;
                  const totalPixels = targetW * targetH;
                  for (let i = 0; i < data.length; i += 4) {
                    const r = data[i];
                    const g = data[i + 1];
                    const b = data[i + 2];
                    sum += (0.299 * r + 0.587 * g + 0.114 * b);
                  }
                  const avg = sum / totalPixels;

                  // 2. Perform stark thresholding to erase glare and shadows
                  const threshold = avg * 0.93;

                  for (let i = 0; i < data.length; i += 4) {
                    const r = data[i];
                    const g = data[i + 1];
                    const b = data[i + 2];
                    const gray = 0.299 * r + 0.587 * g + 0.114 * b;
                    
                    const finalVal = gray < threshold ? 0 : 255;
                    data[i] = finalVal;
                    data[i + 1] = finalVal;
                    data[i + 2] = finalVal;
                  }
                  binarizeCtx.putImageData(imgData, 0, 0);

                  // Try decoding the enhanced monochrome image
                  const dataUrl = binarizeCanvas.toDataURL("image/jpeg", 0.9);
                  await new Promise<void>((resolve) => {
                    binarizeImg.onload = async () => {
                      try {
                        const result = await codeReader.decodeFromImageElement(binarizeImg);
                        if (result && result.getText()) {
                          const scannedText = result.getText();
                          if (scannedText && scannedText.trim() !== "") {
                            setRealTimeCode(scannedText.trim());
                            handleTriggerScan(scannedText);
                          }
                        }
                      } catch (e) {
                        // Suppress error logs for non-decodable frames
                      }
                      resolve();
                    };
                    binarizeImg.onerror = () => {
                      resolve();
                    };
                    binarizeImg.src = dataUrl;
                  });
                } catch (e) {
                  // Fallback
                }
              }
            } catch (err) {
              // Fail silently
            }
          }

          if (active) {
            processTimer = setTimeout(processFrame, 150);
          }
        };

        // Queue first binarizer execution
        processTimer = setTimeout(processFrame, 200);

      } catch (err: any) {
        console.error("Camera initialisation error:", err);
        setScannerError(
          "Không thể truy cập camera sau của thiết bị di động. Vui lòng cho phép quyền truy cập camera."
        );
        setIsInitializing(false);
      }
    }

    startScanner();

    return () => {
      active = false;
      if (processTimer) {
        clearTimeout(processTimer);
      }
      // Complete teardown and release components to prevent battery drain
      if (codeReaderRef.current) {
        codeReaderRef.current.reset();
      }
      if (activeStream) {
        activeStream.getTracks().forEach((track) => track.stop());
      }
    };
  }, [cameraKey]);

  // Handle uploaded gallery images
  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !codeReaderRef.current) return;
    
    // Create local object URL for the uploaded file
    const url = URL.createObjectURL(file);
    const img = new Image();
    
    img.onload = async () => {
      try {
        if (codeReaderRef.current) {
          const result = await codeReaderRef.current.decodeFromImageElement(img);
          if (result && result.getText()) {
            handleTriggerScan(result.getText());
          } else {
            alert("Không tìm thấy mã vạch hoặc mã QR hợp lệ trong ảnh. Vui lòng chọn ảnh chụp rõ ràng hơn.");
          }
        }
      } catch (err) {
        console.warn("Decode image failed:", err);
        alert("Không phát hiện được mã vạch/QR trong hình ảnh này. Hãy thử chụp ảnh khác trực diện và cận cảnh hơn.");
      } finally {
        URL.revokeObjectURL(url);
      }
    };
    img.onerror = () => {
      alert("Không thể đọc được định dạng ảnh này. Vui lòng kiểm tra lại file.");
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  const handleTriggerScan = (code: string) => {
    if (!code || isFlashing || scannedAlert) return;
    
    setRealTimeCode(code.trim());
    setIsFlashing(true);
    playBeepSound();

    // Terminate the active camera stream track immediately upon successful decode to drop system locks and prevent native player overlays
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }

    // Generate lightweight real-time particle effects
    const colors = ["#E60012", "#00AA4F", "#3b82f6", "#eab308", "#a855f7", "#ff007f"];
    const shapes: ("circle" | "square" | "triangle")[] = ["circle", "square", "triangle"];
    const burstParticles = Array.from({ length: 42 }).map((_, i) => {
      const angle = Math.random() * Math.PI * 2;
      const velocity = 80 + Math.random() * 220; // travel speed/distance
      const dx = `${Math.cos(angle) * velocity}px`;
      const dy = `${Math.sin(angle) * velocity - 30}px`; // light vertical lift
      const rot = `${Math.random() * 720 - 360}deg`;
      const size = `${Math.random() * 8 + 6}px`;
      const shape = shapes[Math.floor(Math.random() * shapes.length)];
      const delay = `${Math.random() * 0.1}s`;
      return {
        id: Date.now() + i,
        color: colors[Math.floor(Math.random() * colors.length)],
        dx,
        dy,
        rot,
        size,
        shape,
        delay
      };
    });
    setParticles(burstParticles);

    // Call success handler to push to mock J&T database in background
    onScanSuccess(code.trim());

    // Show Vietnamese alert popup centered instantly
    setScannedAlert({
      code: code.trim(),
      zone: zone
    });
  };

  const handleToggleTorch = async () => {
    if (!streamRef.current) return;
    const track = streamRef.current.getVideoTracks()[0];
    if (!track) return;

    try {
      const nextState = !torchOn;
      // TS constraint bypassing for torch advanced property
      const constraints = {
        advanced: [{ torch: nextState }]
      };
      
      await track.applyConstraints(constraints as any);
      setTorchOn(nextState);
    } catch (err) {
      console.warn("Thiết bị không hỗ trợ bật đèn flash vật lý:", err);
      alert("Đèn flash không khả dụng trên trình duyệt/thiết bị này.");
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (manualCode.trim()) {
      handleTriggerScan(manualCode.trim());
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-slate-950 text-slate-100 font-sans select-none animate-fadeIn overflow-hidden">
      
      {/* 1. Underlying Live Camera stream background (genuine WebRTC Web Player) */}
      <div className="relative flex-1 flex flex-col justify-center items-center overflow-hidden">
        
        {/* Flash/Burst feedback frame */}
        <div
          className={`absolute inset-0 transition-colors duration-200 pointer-events-none z-25 ${
            isFlashing ? "bg-emerald-500/35" : ""
          }`}
        />

        {/* Underlay Video element occupies 100% full screen */}
        {!scannerError ? (
          <video
            ref={videoRef}
            autoPlay
            muted
            playsInline
            webkit-playsinline="true"
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          />
        ) : (
          <div className="absolute inset-0 bg-slate-950 flex flex-col items-center justify-center p-6 text-center z-20">
            <AlertTriangle className="w-12 h-12 text-amber-500 mb-2 animate-bounce" />
            <p className="text-sm text-slate-300 font-semibold mb-3 leading-relaxed max-w-xs">
              {scannerError}
            </p>
            <span className="text-xs text-slate-500 max-w-xs">
              Môi trường làm việc chưa sẵn sàng. Bạn vẫn có thể sử dụng tính năng "Nhập mã bằng tay" hoặc "Sử dụng hình ảnh có sẵn" để nhập liệu.
            </span>
          </div>
        )}

        {/* 2. Sleek Floating Header Overlay (Glassmorphism layout) */}
        <div className="absolute top-0 left-0 right-0 z-30 flex items-center justify-between px-5 pt-5 pb-3 bg-gradient-to-b from-slate-950/70 to-transparent">
          {/* Left: Close Button */}
          <button
            onClick={onClose}
            id="btn-close-scanner"
            className="p-2.5 text-white hover:bg-white/10 active:scale-95 rounded-full bg-slate-950/45 border border-white/10 transition backdrop-blur-xs"
            title="Quay lại"
          >
            <X className="w-5 h-5" />
          </button>

          {/* Center: Live trigger button manual entry */}
          <button
            onClick={() => setIsEnteringManual(true)}
            className="flex items-center gap-1.5 px-4 py-2.5 bg-slate-950/60 hover:bg-slate-900 border border-white/20 hover:border-white text-xs sm:text-sm text-white font-bold rounded-full shadow-lg transition active:scale-95 backdrop-blur-xs"
          >
            <Keyboard className="w-4 h-4 text-amber-500" />
            <span>Nhập mã bằng tay</span>
          </button>

          {/* Right: Quick Tools */}
          <div className="flex items-center gap-2">
            {/* Help button */}
            <button
              onClick={() => alert("Hướng dẫn kiểm kho: Đưa camera chính diện vào góc nhãn barcode hoặc bưu gửi QR Code của J&T. Thiết bị sẽ tự động bắt nét và phát âm thanh 'Bíp' để ghi nhận đơn hàng vào cơ sở dữ liệu.")}
              className="p-2.5 text-white hover:bg-white/10 active:scale-95 rounded-full bg-slate-950/45 border border-white/10 transition backdrop-blur-xs"
              title="Hướng dẫn"
            >
              <HelpCircle className="w-5 h-5 text-slate-200" />
            </button>

            {/* Flash toggle */}
            <button
              onClick={handleToggleTorch}
              className={`p-2.5 rounded-full border transition active:scale-95 backdrop-blur-xs ${
                torchOn
                  ? "bg-amber-400 text-slate-950 border-amber-300 shadow-amber-500/30"
                  : "bg-slate-950/45 text-white border-white/10 hover:bg-white/10"
              }`}
              title="Bật/Tắt Flash"
            >
              <Zap className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* 3. Viewfinder white frame with cut-out shadow filter */}
        {!scannerError && (
          <div className="relative z-20 w-[68vw] h-[68vw] max-w-[300px] max-h-[300px] sm:w-[280px] sm:h-[280px] rounded-2xl border border-white/50 shadow-[0_0_0_9999px_rgba(3,7,18,0.72)] flex flex-col items-center justify-center bg-transparent">
            
            {/* Bright solid red corners */}
            <div className="absolute inset-0 pointer-events-none z-30">
              {/* Top-Left */}
              <div className="absolute top-0 left-0 w-8 h-8 border-t-4 border-l-4 rounded-tl-xl border-[#E60012]" />
              {/* Top-Right */}
              <div className="absolute top-0 right-0 w-8 h-8 border-t-4 border-r-4 rounded-tr-xl border-[#E60012]" />
              {/* Bottom-Left */}
              <div className="absolute bottom-0 left-0 w-8 h-8 border-b-4 border-l-4 rounded-bl-xl border-[#E60012]" />
              {/* Bottom-Right */}
              <div className="absolute bottom-0 right-0 w-8 h-8 border-b-4 border-r-4 rounded-br-xl border-[#E60012]" />
            </div>

            {/* Centered target crosshair "+" */}
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-30">
              <div className="absolute w-8 h-0.5 bg-white opacity-85 rounded-full" />
              <div className="absolute h-8 w-0.5 bg-white opacity-85 rounded-full" />
            </div>

            {/* Glowing neon green continuous vertical scanning laser line moving up/down inside frame */}
            {!isInitializing && (
              <div className="absolute left-3 right-3 h-1 bg-emerald-400 shadow-[0_0_12px_rgba(16,185,129,0.9)] opacity-90 z-20 pointer-events-none animate-laser-sweep" />
            )}

            {/* Loader indicator inside viewfinder */}
            {isInitializing && (
              <div className="absolute inset-0 bg-slate-950/85 flex flex-col items-center justify-center z-40 rounded-2xl">
                <RefreshCw className="w-8 h-8 text-amber-500 animate-spin mb-2" />
                <p className="text-xs text-slate-300 animate-pulse">Đang nạp camera hành trình...</p>
              </div>
            )}
          </div>
        )}

        {/* 4. Controls located directly below the viewfinder box */}
        <div className="relative z-25 mt-6 flex flex-col items-center">
          
          {/* Real-time result text card displayed directly below/near the video */}
          <div className="w-full max-w-[280px] bg-slate-900/90 border border-slate-800 rounded-2xl p-3 text-center shadow-xl backdrop-blur-xs mb-4">
            <p className="text-[10px] text-slate-400 uppercase font-mono tracking-wider font-bold">KẾT QUẢ QUÉT THỰC TẾ</p>
            <div className="mt-1 flex items-center justify-center gap-1.5 min-h-[24px]">
              {realTimeCode ? (
                <span className="text-xs font-mono font-black text-emerald-400 animate-pulse bg-emerald-950/40 border border-emerald-900/40 px-2 py-0.5 rounded">
                  {realTimeCode}
                </span>
              ) : (
                <span className="text-xs text-slate-500 font-medium">
                  {isInitializing ? "Đang khởi động camera..." : "Đang chờ phát hiện mã..."}
                </span>
              )}
            </div>
          </div>

          {/* Image Upload Trigger Button */}
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-2 px-6 py-2.5 bg-slate-950/60 hover:bg-slate-900 border border-white/30 hover:border-white text-xs sm:text-sm text-white font-medium rounded-full transition active:scale-95 shadow-lg"
          >
            <svg className="w-4 h-4 text-emerald-400 fill-none stroke-current" viewBox="0 0 24 24" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
              <circle cx="8.5" cy="8.5" r="1.5" />
              <polyline points="21 15 16 10 5 21" />
            </svg>
            <span>Sử dụng hình ảnh có sẵn</span>
          </button>
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleImageUpload}
            accept="image/*"
            className="hidden"
          />

          {/* Quick Reload Camera Indicator */}
          {!scannerError && !isInitializing && (
            <button
              type="button"
              onClick={() => setCameraKey((prev) => prev + 1)}
              className="mt-3.5 flex items-center gap-1 text-[10px] sm:text-xs text-slate-400 hover:text-white transition uppercase tracking-wider font-mono bg-slate-950/30 px-3 py-1.5 rounded"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Tải lại Camera</span>
            </button>
          )}

          {/* Subtitle Zone instructions */}
          <p className="text-xs text-slate-300 text-center mt-5 max-w-xs px-6 leading-relaxed">
            Hư mã? Đưa Barcode <span className="font-semibold text-white">1D (JT...)</span> hoặc bọc <span className="font-semibold text-white">QR Code</span> vào hồng tâm để kiểm tự động.
          </p>

          <div className="mt-2.5">
            <span className="text-[10px] font-mono uppercase tracking-widest text-amber-500 font-bold px-2 py-0.5 rounded bg-amber-950 border border-amber-900">
              {scannerTypeLabel} - {zone === "A" ? "ZONE CHỨC NĂNG A" : "ZONE CHỨC NĂNG B"}
            </span>
          </div>

        </div>

      </div>

      {/* 5. Beautiful Absolute Manual Input Overlay Card Dialog */}
      {isEnteringManual && (
        <div className="absolute inset-0 z-45 flex items-center justify-center bg-slate-950/90 backdrop-blur-xs px-6 animate-fadeIn">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-6 text-center shadow-2xl relative overflow-hidden animate-scaleUp">
            
            {/* Top accent bar */}
            <div className="absolute top-0 left-0 right-0 h-1 bg-amber-500" />

            {/* Header */}
            <div className="flex items-center justify-between pb-4 border-b border-slate-800/80 mb-5">
              <div className="flex items-center gap-2 text-amber-500 font-bold text-sm">
                <Keyboard className="w-5 h-5 animate-pulse" />
                <span className="uppercase tracking-wider">Nhập mã bưu gửi J&T</span>
              </div>
              <button
                type="button"
                onClick={() => setIsEnteringManual(false)}
                className="p-1.5 hover:bg-slate-850 rounded-lg text-slate-400 hover:text-white transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => {
              e.preventDefault();
              if (manualCode.trim()) {
                setIsEnteringManual(false);
                handleTriggerScan(manualCode.trim());
              }
            }} className="space-y-4">
              <div className="text-left space-y-1">
                <label className="text-[10px] text-slate-400 uppercase font-mono tracking-wider block font-bold">Mã bưu gửi / Đơn J&T</label>
                <input
                  type="text"
                  required
                  value={manualCode}
                  onChange={(e) => setManualCode(e.target.value)}
                  placeholder="Ví dụ: JT80279612345"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3.5 text-base text-slate-100 placeholder:text-slate-700 focus:outline-none focus:border-amber-500 uppercase tracking-widest font-mono text-center shadow-inner"
                  autoFocus
                />
              </div>

              {/* Grid speed demo selection buttons */}
              <div className="text-left">
                <span className="text-[10px] text-slate-500 block mb-1.5 uppercase font-mono font-bold">Click chọn nhanh mã mẫu để thử nhanh:</span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {[
                    { code: "JT80270034925", desc: "Mã J&T HN" },
                    { code: "JT80278851390", desc: "Mã J&T SG" },
                    { code: "JT80274112290", desc: "Mã J&T ĐN" }
                  ].map((tc) => (
                    <button
                      key={tc.code}
                      type="button"
                      onClick={() => {
                        setManualCode(tc.code);
                      }}
                      className={`text-xs p-2 text-left bg-slate-950 hover:bg-slate-850 rounded-lg border transition ${
                        manualCode === tc.code ? "border-amber-500 text-amber-400" : "border-slate-800 text-slate-450"
                      }`}
                    >
                      <div className="font-mono font-bold leading-none">{tc.code}</div>
                      <div className="text-[9px] text-slate-450 mt-1">{tc.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Control Buttons */}
              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsEnteringManual(false)}
                  className="flex-1 py-3 bg-slate-800 hover:bg-slate-750 text-slate-300 text-xs font-bold rounded-xl transition uppercase"
                >
                  Đóng
                </button>
                <button
                  type="submit"
                  disabled={!manualCode.trim()}
                  className="flex-grow py-3 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 disabled:opacity-40 text-slate-950 text-xs font-black rounded-xl transition uppercase tracking-wider shadow-md"
                >
                  Xác nhận mã đơn
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 6. 100% Vietnamese Centered Success Popup Alert Overlay matching exact iCheck style */}
      <AnimatePresence>
        {scannedAlert && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-white text-slate-900 overflow-y-auto px-6 py-12"
          >
            {/* Top Navigation Row */}
            <div className="absolute top-0 left-0 right-0 h-14 border-b border-slate-100 flex items-center px-4 justify-between bg-white">
              <button
                type="button"
                onClick={() => {
                  setScannedAlert(null);
                  setIsFlashing(false);
                  setParticles([]);
                  setRealTimeCode("");
                  setCameraKey((prev) => prev + 1);
                }}
                className="p-1 px-2 flex items-center gap-1 text-slate-700 hover:text-slate-900 font-bold transition rounded-lg"
              >
                <ChevronLeft className="w-6 h-6 text-slate-800" />
                <span className="text-sm font-semibold">Quay lại</span>
              </button>
              <div className="text-xs font-mono text-slate-400 bg-slate-100 px-2 py-1 rounded">
                Mã: {scannedAlert.code}
              </div>
            </div>

            {/* Glowing top line loader indicator */}
            <div className="absolute top-14 left-0 right-0 h-1 bg-gradient-to-r from-emerald-400 via-emerald-500 to-teal-400 animate-pulse" />

            <motion.div
              initial={{ scale: 0.9, y: 30, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1, transition: { type: "spring", damping: 25, stiffness: 350 } }}
              exit={{ scale: 0.9, y: 30, opacity: 0 }}
              className="w-full max-w-sm flex flex-col items-center text-center space-y-6 pt-10"
            >
              {/* Giant Custom High-Quality SVG Illustration of J&T/iCheck Contribution */}
              <div className="w-full relative flex justify-center py-2">
                <svg className="w-48 h-40 mx-auto" viewBox="0 0 200 160" fill="none" xmlns="http://www.w3.org/2000/svg">
                  {/* Background shadow glow */}
                  <circle cx="100" cy="80" r="50" fill="#01BC65" fillOpacity="0.04" />
                  
                  {/* Big Stylized Document */}
                  <rect x="52" y="15" width="96" height="130" rx="12" fill="#FFFFFF" stroke="#01BC65" strokeWidth="2.5" />
                  <rect x="62" y="27" width="22" height="6" rx="3" fill="#01BC65" fillOpacity="0.2" />
                  <rect x="62" y="44" width="76" height="4" rx="2" fill="#E2E8F0" />
                  <rect x="62" y="56" width="60" height="4" rx="2" fill="#E2E8F0" />
                  <rect x="62" y="68" width="70" height="4" rx="2" fill="#E2E8F0" />
                  <rect x="62" y="80" width="45" height="4" rx="2" fill="#E2E8F0" />
                  <rect x="62" y="92" width="65" height="4" rx="2" fill="#E2E8F0" />

                  {/* Document Clip */}
                  <rect x="85" y="7" width="30" height="10" rx="5" fill="#475569" />
                  <rect x="92" y="11" width="16" height="3" rx="1.5" fill="#94A3B8" />

                  {/* Stylized Human Figure */}
                  {/* Legs */}
                  <path d="M124 105 L132 142" stroke="#1E293B" strokeWidth="3" strokeLinecap="round" />
                  <path d="M136 105 L144 142" stroke="#1E293B" strokeWidth="3" strokeLinecap="round" />
                  {/* Shoes */}
                  <path d="M128 142 H120" stroke="#01BC65" strokeWidth="4" strokeLinecap="round" />
                  <path d="M140 142 H148" stroke="#01BC65" strokeWidth="4" strokeLinecap="round" />
                  {/* Body/Torso */}
                  <path d="M120 75C120 62 144 62 144 75L140 110H124L120 75Z" fill="#38BDF8" />
                  {/* Head */}
                  <circle cx="132" cy="50" r="11" fill="#FF8A65" />
                  {/* Hair */}
                  <path d="M121 48C121 42 126 38 132 38C138 38 143 42 143 48C143 48 138 46 132 48C126 46 121 48 121 48Z" fill="#1E293B" />
                  
                  {/* Giant Pencil */}
                  <path d="M80 120 L118 75 L124 81 L86 126 L80 120Z" fill="#FFB300" />
                  {/* Pencil lead tip */}
                  <path d="M80 120 L76 125 L82 124 L80 120Z" fill="#1E293B" />
                  {/* Pencil eraser */}
                  <rect x="117" y="72" width="6" height="8" rx="1" transform="rotate(-40 117 72)" fill="#FF8A65" />

                  {/* Floating Bubbles/Stars */}
                  <circle cx="40" cy="40" r="3" fill="#34D399" />
                  <circle cx="170" cy="90" r="4" fill="#38BDF8" fillOpacity="0.6" />
                  <path d="M165 30 L168 33 L171 30 L168 27 Z" fill="#FBBF24" />
                </svg>

                {/* Big Badge Overlay Check */}
                <div className="absolute bottom-5 right-20 bg-[#01BC65] text-white p-2 rounded-full border-4 border-white shadow-lg">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
              </div>

              {/* Text Area matching the exact mockup style */}
              <div className="space-y-2">
                <h2 className="text-xl font-sans font-extrabold text-[#01BC65] tracking-tight">
                  Bạn tìm được mã mới trên iCheck
                </h2>
                
                <div className="text-slate-500 text-sm font-medium space-y-0.5 px-3">
                  <p>Thông tin sản phẩm chưa được cập nhật.</p>
                  <p>Đóng góp thông tin ngay bạn nhé!</p>
                </div>
              </div>

              {/* Real scanned detail display badge */}
              <div className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-5 py-3 text-center space-y-1">
                <span className="text-[10px] text-slate-400 uppercase font-mono tracking-wider block font-bold leading-none">
                  {scannedAlert.zone === "A" ? "Mã số lấy thất bại" : "Mã số bưu gửi đã nhận"}
                </span>
                <span className="text-lg font-mono font-black text-slate-800 tracking-widest block select-all">
                  {scannedAlert.code}
                </span>
                <span className="text-[10.5px] font-medium text-slate-400 block">
                  Ca trực: <strong className="text-slate-600 font-semibold">{localStorage.getItem("jt_current_staff") || "Nhân viên ca trực"}</strong> • Zone {scannedAlert.zone}
                </span>
              </div>

              {/* Master Touch CTA Action Button matches the exact green button of iCheck style */}
              <div className="w-full pt-2 px-1 space-y-3">
                <button
                  type="button"
                  onClick={() => {
                    setScannedAlert(null);
                    setIsFlashing(false);
                    setParticles([]);
                    setRealTimeCode("");
                    setCameraKey((prev) => prev + 1); // Revive camera stream instantly
                  }}
                  className="w-full py-4 bg-[#01BC65] hover:bg-[#00AA4F] active:bg-[#009444] text-white text-sm font-bold rounded-xl transition shadow-[0_4px_12px_rgba(1,188,101,0.25)] uppercase tracking-wider text-center flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>Đóng góp thông tin</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setScannedAlert(null);
                    setIsFlashing(false);
                    setParticles([]);
                    setRealTimeCode("");
                    setCameraKey((prev) => prev + 1);
                  }}
                  className="w-full py-2.5 text-xs text-slate-400 hover:text-slate-600 font-bold uppercase tracking-wider cursor-pointer"
                >
                  Để sau
                </button>
              </div>

            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
