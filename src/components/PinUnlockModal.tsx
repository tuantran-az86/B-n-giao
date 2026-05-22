/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from "react";
import { Lock, Unlock, X, CornerDownLeft, ShieldAlert } from "lucide-react";

interface PinUnlockModalProps {
  zoneLabel: string;
  onSuccess: () => void;
  onClose: () => void;
}

export default function PinUnlockModal({
  zoneLabel,
  onSuccess,
  onClose
}: PinUnlockModalProps) {
  const [pin, setPin] = useState<string>("");
  const [isError, setIsError] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>("");

  const targetPin = "556222";

  const handleKeyPress = (num: string) => {
    if (isError) {
      setIsError(false);
      setErrorMsg("");
    }
    if (pin.length < 6) {
      const nextPin = pin + num;
      setPin(nextPin);
      
      // Auto submit upon reaching 6 digits
      if (nextPin === targetPin) {
        onSuccess();
      } else if (nextPin.length === 6) {
        // Wait 150ms then trigger error shake
        setTimeout(() => {
          setIsError(true);
          setErrorMsg("Mật khẩu quản lý không đúng!");
          setPin("");
        }, 150);
      }
    }
  };

  const handleBackspace = () => {
    if (isError) {
      setIsError(false);
      setErrorMsg("");
    }
    setPin(prev => prev.slice(0, -1));
  };

  const handleClear = () => {
    setPin("");
    setIsError(false);
    setErrorMsg("");
  };

  // Keyboard support for desktop testing
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      } else if (e.key >= "0" && e.key <= "9") {
        handleKeyPress(e.key);
      } else if (e.key === "Backspace") {
        handleBackspace();
      } else if (e.key === "Delete" || e.key === "c" || e.key === "C") {
        handleClear();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [pin, isError]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
      <div className="w-full max-w-sm bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden font-sans">
        
        {/* Header visual */}
        <div className="p-5 text-center border-b border-slate-800/60 relative">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 text-slate-400 hover:text-white p-1 rounded-full hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
          
          <div className="mx-auto w-12 h-12 rounded-full bg-red-500/10 flex items-center justify-center text-red-500 mb-2">
            <Lock className="w-5 h-5" />
          </div>
          <h3 className="text-base font-display font-bold text-white uppercase tracking-wider">
            XÁC THỰC QUẢN LÝ
          </h3>
          <p className="text-xs text-slate-400 mt-1">
            Mở khóa sửa đổi: <span className="text-red-500 font-semibold">{zoneLabel}</span>
          </p>
        </div>

        {/* PIN display dots */}
        <div className="p-6 flex flex-col items-center justify-center">
          
          {/* Output Dots */}
          <div 
            className={`flex items-center justify-center gap-4 py-4 px-8 rounded-xl bg-slate-950/70 w-full max-w-[240px] border border-slate-800 transition-all ${
              isError ? "border-red-500 animate-[shake_0.4s_ease-in-out]" : "border-slate-800"
            }`}
          >
            {[...Array(6)].map((_, idx) => (
              <div
                key={idx}
                className={`w-3.5 h-3.5 rounded-full border-2 transition-all duration-100 ${
                  idx < pin.length
                    ? isError
                      ? "bg-red-500 border-red-500 scale-110"
                      : "bg-emerald-500 border-emerald-500 scale-110"
                    : "border-slate-600 bg-transparent"
                }`}
              />
            ))}
          </div>

          {/* Prompt/Error Status */}
          <div className="h-6 mt-3 text-center">
            {isError ? (
              <div className="flex items-center gap-1.5 justify-center text-red-400 text-xs font-semibold animate-bounce">
                <ShieldAlert className="w-3.5 h-3.5" />
                <span>{errorMsg}</span>
              </div>
            ) : (
              <span className="text-xs text-slate-500 font-mono">
                Nhập mã PIN gồm 6 số để tiếp tục (PIN: 556222)
              </span>
            )}
          </div>
        </div>

        {/* Touch Keypad Grid */}
        <div className="bg-slate-950 p-6 grid grid-cols-3 gap-3.5">
          {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((num) => (
            <button
              key={num}
              type="button"
              onClick={() => handleKeyPress(num)}
              className="h-14 font-display font-bold text-lg rounded-xl text-slate-100 bg-slate-900 border border-slate-800/80 active:bg-slate-800 focus:outline-none transition active:scale-95 shadow-sm active:border-emerald-500 flex items-center justify-center"
            >
              {num}
            </button>
          ))}

          {/* Backspace Button */}
          <button
            type="button"
            onClick={handleBackspace}
            className="h-14 font-medium text-xs rounded-xl text-slate-400 bg-slate-900 border border-slate-800/50 active:bg-slate-800 active:text-white transition active:scale-95 flex items-center justify-center uppercase font-mono"
          >
            Xóa
          </button>

          {/* Zero Button */}
          <button
            type="button"
            onClick={() => handleKeyPress("0")}
            className="h-14 font-display font-bold text-lg rounded-xl text-slate-100 bg-slate-900 border border-slate-800/80 active:bg-slate-800 focus:outline-none transition active:scale-95 shadow-sm active:border-emerald-500 flex items-center justify-center"
          >
            0
          </button>

          {/* Clear All Button */}
          <button
            type="button"
            onClick={handleClear}
            className="h-14 font-medium text-xs rounded-xl text-slate-400 bg-slate-900 border border-slate-800/50 active:bg-slate-800 active:text-white transition active:scale-95 flex items-center justify-center uppercase font-mono"
          >
            Xóa hết
          </button>
        </div>

        {/* Modal Manual Action Row */}
        <div className="bg-slate-900/40 p-4 shrink-0 flex gap-2 border-t border-slate-800/40">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-xs font-bold uppercase tracking-wider transition"
          >
            Hủy Bỏ
          </button>
        </div>

      </div>
      
      {/* Dynamic Keyframes Shake Animation Injection */}
      <style>{`
        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          20%, 60% { transform: translateX(-8px); }
          40%, 80% { transform: translateX(8px); }
        }
      `}</style>
    </div>
  );
}
