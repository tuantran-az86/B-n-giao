import React, { useState, useEffect, useRef } from "react";
import { BrowserMultiFormatReader, BarcodeFormat, DecodeHintType } from "@zxing/library";
import {
  Scan,
  Lock,
  Unlock,
  Trash2,
  User,
  Clock,
  Search,
  Calendar,
  LogOut,
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  Send,
  Inbox,
  MessageSquare,
  Sparkles,
  RefreshCw,
  Plus,
  HelpCircle
} from "lucide-react";

// Specifying type structures
interface OrderItem {
  id: string;
  customerName: string;
  phone: string;
  address: string;
  status: "Lấy thất bại" | "Đã bàn giao";
  staff: string;
  time: string;
  timestamp: number;
}

// Pre-populate with beautiful, realistic initial logs to demonstrate audit capabilities
const initialZoneAData: OrderItem[] = [
  {
    id: "JTE100192837",
    customerName: "Nguyễn Văn Hoàng",
    phone: "0912345678",
    address: "78 Trần Hưng Đạo, Hoàn Kiếm, Hà Nội",
    status: "Lấy thất bại",
    staff: "Trần Minh Hòa",
    time: "2026-05-21 14:15:22",
    timestamp: new Date("2026-05-21T14:15:22").getTime()
  },
  {
    id: "JTE100193843",
    customerName: "Phạm Thanh Thúy",
    phone: "0968112233",
    address: "142/9 Điện Biên Phủ, Quận 1, TP. HCM",
    status: "Lấy thất bại",
    staff: "Trần Minh Hòa",
    time: "2026-05-21 11:24:01",
    timestamp: new Date("2026-05-21T11:24:01").getTime()
  },
  {
    id: "JTE100185934",
    customerName: "Lê Minh Quân",
    phone: "0977884400",
    address: "88 Lạch Tray, Ngô Quyền, Hải Phòng",
    status: "Lấy thất bại",
    staff: "Nguyễn Trung Thực",
    time: "2026-05-20 09:30:15",
    timestamp: new Date("2026-05-20T09:30:15").getTime()
  }
];

const initialZoneBData: OrderItem[] = [
  {
    id: "JTE200384729",
    customerName: "Vũ Thị Mai",
    phone: "0982345112",
    address: "32 Nguyễn Chí Thanh, Đống Đa, Hà Nội",
    status: "Đã bàn giao",
    staff: "Trần Minh Hòa",
    time: "2026-05-21 15:10:45",
    timestamp: new Date("2026-05-21T15:10:45").getTime()
  },
  {
    id: "JTE200371928",
    customerName: "Đỗ Anh Tuấn",
    phone: "0901239988",
    address: "55 Lê Duẩn, Hải Châu, Đà Nẵng",
    status: "Đã bàn giao",
    staff: "Trần Minh Hòa",
    time: "2026-05-21 13:02:11",
    timestamp: new Date("2026-05-21T13:02:11").getTime()
  },
  {
    id: "JTE200351239",
    customerName: "Hoàng Đức Anh",
    phone: "0934556677",
    address: "210 Nguyễn Văn Cừ, Long Biên, Hà Nội",
    status: "Đã bàn giao",
    staff: "Nguyễn Trung Thực",
    time: "2026-05-20 16:40:00",
    timestamp: new Date("2026-05-20T16:40:00").getTime()
  }
];

export default function App() {
  // Staff Log-in State with local storage sync
  const [currentStaff, setCurrentStaff] = useState<string>(() => {
    return localStorage.getItem("jt_current_staff") || "";
  });
  const [staffInput, setStaffInput] = useState<string>("");
  const [isLogged, setIsLogged] = useState<boolean>(() => {
    return !!localStorage.getItem("jt_current_staff");
  });

  // Swapped default active partition per vietnam request (Starts with B for Outbound delivery)
  const [activeZone, setActiveZone] = useState<"A" | "B">("B");

  // Historical data arrays with localStorage recovery
  const [zoneAData, setZoneAData] = useState<OrderItem[]>(() => {
    const saved = localStorage.getItem("jt_zoneA_data_v2");
    return saved ? JSON.parse(saved) : initialZoneAData;
  });

  const [zoneBData, setZoneBData] = useState<OrderItem[]>(() => {
    const saved = localStorage.getItem("jt_zoneB_data_v2");
    return saved ? JSON.parse(saved) : initialZoneBData;
  });

  useEffect(() => {
    localStorage.setItem("jt_zoneA_data_v2", JSON.stringify(zoneAData));
  }, [zoneAData]);

  useEffect(() => {
    localStorage.setItem("jt_zoneB_data_v2", JSON.stringify(zoneBData));
  }, [zoneBData]);

  // Scanner UI States
  const [isScannerOpen, setIsScannerOpen] = useState<boolean>(false);
  const [scanResultPopup, setScanResultPopup] = useState<string | null>(null);

  // Management controls password constraints (PIN: 556222)
  const [isTableUnlocked, setIsTableUnlocked] = useState<boolean>(false);
  const [pinInput, setPinInput] = useState<string>("");
  const [showPinModal, setShowPinModal] = useState<boolean>(false);
  const [selectedOrders, setSelectedOrders] = useState<string[]>([]);

  // Search filter options
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [dateFilter, setDateFilter] = useState<"all" | "today" | "yesterday" | "7days" | "custom">("all");
  const [customCalendarDate, setCustomCalendarDate] = useState<string>("2026-05-21");

  // Offline-first AI Logistics assistant state
  const [isChatOpen, setIsChatOpen] = useState<boolean>(false);
  const [chatInput, setChatInput] = useState<string>("");
  const [chatMessages, setChatMessages] = useState<{ sender: "user" | "bot"; text: string }[]>([
    {
      sender: "bot",
      text: "Xin chào! Tôi là Trợ lý Kiểm Kho AI. Hôm nay tôi có thể hỗ trợ gì cho bạn về số liệu bưu gửi tại bưu cục J&T?"
    }
  ]);

  const videoRef = useRef<HTMLVideoElement>(null);
  const codeReaderRef = useRef<BrowserMultiFormatReader | null>(null);

  // Digital ticking header system clock
  const [liveClockStr, setLiveClockStr] = useState<string>("");
  useEffect(() => {
    const tickClock = () => {
      const now = new Date();
      const h = String(now.getHours()).padStart(2, "0");
      const m = String(now.getMinutes()).padStart(2, "0");
      const s = String(now.getSeconds()).padStart(2, "0");
      setLiveClockStr(`${h}:${m}:${s}`);
    };
    tickClock();
    const interval = setInterval(tickClock, 1000);
    return () => clearInterval(interval);
  }, []);

  // Secure hardware-driven auto-play inline camera lifecycle with ultra-sensitive canvas re-scan loop
  useEffect(() => {
    if (!isScannerOpen) return;

    let localStream: MediaStream | null = null;
    let intervalId: any = null;

    // Set up optimized decoder hints for J&T barcodes
    const hints = new Map();
    hints.set(DecodeHintType.POSSIBLE_FORMATS, [
      BarcodeFormat.CODE_128,
      BarcodeFormat.CODE_39,
      BarcodeFormat.EAN_13,
      BarcodeFormat.QR_CODE
    ]);
    hints.set(DecodeHintType.TRY_HARDER, true);

    const codeReader = new BrowserMultiFormatReader(hints);
    codeReaderRef.current = codeReader;

    const initializeWebcam = async () => {
      try {
        // FORCE HIGH-RESOLUTION & AUTOFOCUS CONSTRAINTS
        const constraints: MediaStreamConstraints = {
          video: {
            facingMode: { ideal: "environment" },
            width: { ideal: 1920, min: 1280 },
            height: { ideal: 1080, min: 720 },
            frameRate: { ideal: 30 }
          }
        };

        const stream = await navigator.mediaDevices.getUserMedia(constraints);
        localStream = stream;

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.setAttribute("playsinline", "true");
          videoRef.current.setAttribute("webkit-playsinline", "true");
          
          await videoRef.current.play();

          // Create an offscreen canvas for high-speed frame analytical manipulation
          const canvas = document.createElement("canvas");
          
          // IMPLEMENT FAST CANVASES RE-SCAN LOOP (100ms) with Contrast / Binarization programmatic refinement
          intervalId = setInterval(async () => {
            if (!videoRef.current || videoRef.current.paused || videoRef.current.ended) return;

            const video = videoRef.current;
            const width = video.videoWidth || 640;
            const height = video.videoHeight || 480;

            if (canvas.width !== width || canvas.height !== height) {
              canvas.width = width;
              canvas.height = height;
            }

            const ctx = canvas.getContext("2d");
            if (!ctx) return;

            // Draw current video track frame onto offscreen canvas
            ctx.drawImage(video, 0, 0, width, height);

            // Fetch pixel matrix and perform binarization to maximize print contract
            const imgData = ctx.getImageData(0, 0, width, height);
            const data = imgData.data;
            for (let i = 0; i < data.length; i += 4) {
              const r = data[i];
              const g = data[i + 1];
              const b = data[i + 2];
              // Programmatic grayscale luminance calculation
              const gray = 0.299 * r + 0.587 * g + 0.114 * b;
              // High contrast binarization barrier cut-off at 128 (Boost contrast)
              const binarized = gray < 128 ? 0 : 255;
              data[i] = binarized;
              data[i + 1] = binarized;
              data[i + 2] = binarized;
            }
            ctx.putImageData(imgData, 0, 0);

            // Feed the refined high-contrast canvas pixels directly into the binary bitmap decoder
            try {
              const result = await codeReader.decodeOnce(canvas as any);
              if (result) {
                const codeTxt = result.getText();
                if (codeTxt && codeTxt.trim()) {
                  playHardwareBeep();

                  // Cleanup tracking interval & streaming devices
                  if (intervalId) clearInterval(intervalId);
                  
                  if (localStream) {
                    localStream.getTracks().forEach((track) => track.stop());
                  }
                  codeReader.reset();
                  setIsScannerOpen(false);

                  // Process routing
                  handleScanSuccess(codeTxt.trim());
                }
              }
            } catch (err) {
              // Ignore decoding exceptions on blur frames, retry continuously on the next 100ms tick
            }
          }, 100);
        }
      } catch (err) {
        console.error("Camera acquisition failed under primary profile, trying fallback...", err);
        try {
          // Fallback webcam stream matching broad PC/Mac emulation environments
          const streamFallback = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: "user" }
          });
          localStream = streamFallback;
          
          if (videoRef.current) {
            videoRef.current.srcObject = streamFallback;
            videoRef.current.setAttribute("playsinline", "true");
            videoRef.current.setAttribute("webkit-playsinline", "true");
            await videoRef.current.play();

            const canvasFallback = document.createElement("canvas");
            intervalId = setInterval(async () => {
              if (!videoRef.current || videoRef.current.paused || videoRef.current.ended) return;

              const video = videoRef.current;
              const width = video.videoWidth || 640;
              const height = video.videoHeight || 480;

              if (canvasFallback.width !== width || canvasFallback.height !== height) {
                canvasFallback.width = width;
                canvasFallback.height = height;
              }

              const ctx = canvasFallback.getContext("2d");
              if (!ctx) return;

              ctx.drawImage(video, 0, 0, width, height);

              // Contrast boost binarization
              const imgData = ctx.getImageData(0, 0, width, height);
              const data = imgData.data;
              for (let i = 0; i < data.length; i += 4) {
                const r = data[i];
                const g = data[i + 1];
                const b = data[i + 2];
                const gray = 0.299 * r + 0.587 * g + 0.114 * b;
                const binarized = gray < 128 ? 0 : 255;
                data[i] = binarized;
                data[i + 1] = binarized;
                data[i + 2] = binarized;
              }
              ctx.putImageData(imgData, 0, 0);

              try {
                const result = await codeReader.decodeOnce(canvasFallback as any);
                if (result) {
                  const codeTxt = result.getText();
                  if (codeTxt && codeTxt.trim()) {
                    playHardwareBeep();
                    if (intervalId) clearInterval(intervalId);
                    if (localStream) {
                      localStream.getTracks().forEach((t) => t.stop());
                    }
                    codeReader.reset();
                    setIsScannerOpen(false);
                    handleScanSuccess(codeTxt.trim());
                  }
                }
              } catch (e) {
                // Ignore frame decode fails
              }
            }, 100);
          }
        } catch (fallbackErr) {
          console.error("All media hardware streams exhausted:", fallbackErr);
          alert("Không thể khởi động camera thật trên thiết bị. Vui lòng cấp quyền truy cập webcam trong trình duyệt!");
          setIsScannerOpen(false);
        }
      }
    };

    setTimeout(initializeWebcam, 100);

    return () => {
      if (intervalId) clearInterval(intervalId);
      if (localStream) {
        localStream.getTracks().forEach((track) => track.stop());
      }
      if (codeReaderRef.current) {
        codeReaderRef.current.reset();
      }
    };
  }, [isScannerOpen]);

  // Robust Electronic beep buzzer function using Web Audio API to prevent delayed sounds
  const playHardwareBeep = () => {
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.type = "sine";
      osc.frequency.value = 1350; // Distinct scanner chirp
      gain.gain.setValueAtTime(0.08, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.12);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.12);
    } catch (e) {
      // Audio fallback using online sound assets
      const audio = new Audio("https://assets.mixkit.co/active_storage/sfx/2568/2568-84.wav");
      audio.volume = 0.2;
      audio.play().catch(() => {});
    }
  };

  const handleScanSuccess = (code: string) => {
    const vietnamTime = new Date().toLocaleString("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" });
    const mockNames = [
      "Nguyễn Văn An",
      "Trần Thị Bình",
      "Lê Hoàng Cường",
      "Phạm Minh Đạt",
      "Vũ Hải Đăng",
      "Đặng Thanh Hằng",
      "Bùi Quang Vinh"
    ];
    const mockAddresses = [
      "12 Tôn Thất Thuyết, Cầu Giấy, Hà Nội",
      "45 Nguyễn Huệ, Bến Nghé, Quận 1, TP. HCM",
      "78 Lê Lợi, Hải Châu, Đà Nẵng",
      "102 Cách Mạng Tháng Tám, Cần Thơ",
      "16 Quang Trung, Hồng Bàng, Hải Phòng"
    ];

    const randomName = mockNames[Math.floor(Math.random() * mockNames.length)];
    const randomAddress = mockAddresses[Math.floor(Math.random() * mockAddresses.length)];
    const randomPhone = `0987${Math.floor(100000 + Math.random() * 900000)}`;

    const newOrder: OrderItem = {
      id: code.toUpperCase().trim(),
      customerName: randomName,
      phone: randomPhone,
      address: randomAddress,
      status: activeZone === "A" ? "Lấy thất bại" : "Đã bàn giao",
      staff: currentStaff || "Hệ thống J&T",
      time: vietnamTime,
      timestamp: Date.now()
    };

    if (activeZone === "A") {
      setZoneAData((prev) => [newOrder, ...prev]);
    } else {
      setZoneBData((prev) => [newOrder, ...prev]);
    }

    setScanResultPopup(code);
    setIsScannerOpen(false);
  };

  // Staff log-out workflow
  const handleLogout = () => {
    if (confirm("Xác nhận đăng xuất hoặc bàn giao ca trực cho nhân viên khác?")) {
      setCurrentStaff("");
      setIsLogged(false);
      localStorage.removeItem("jt_current_staff");
    }
  };

  const handleLoggedSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!staffInput.trim()) return;
    const cleanStaff = staffInput.trim();
    setCurrentStaff(cleanStaff);
    setIsLogged(true);
    localStorage.setItem("jt_current_staff", cleanStaff);
  };

  // 90 days retention compliance thresholds (90 * 24 * 60 * 60 * 1000)
  const epoch90DaysAgo = Date.now() - 90 * 24 * 60 * 60 * 1000;

  // Filter application algorithms
  const processFilterData = (data: OrderItem[]) => {
    return data.filter((item) => {
      // 1. Maintain 90 days strict retention constraint
      if (item.timestamp < epoch90DaysAgo) return false;

      // 2. Barcode query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        if (!item.id.toLowerCase().includes(q) && !item.customerName.toLowerCase().includes(q)) {
          return false;
        }
      }

      // 3. Time filter splits
      const dateOnlyStr = item.time.split(" ")[0]; // YYYY-MM-DD
      const todayString = new Date().toISOString().split("T")[0]; // Local YYYY-MM-DD
      const yesterdayObj = new Date();
      yesterdayObj.setDate(yesterdayObj.getDate() - 1);
      const yesterdayString = yesterdayObj.toISOString().split("T")[0];

      if (dateFilter === "today") {
        return dateOnlyStr === todayString;
      }
      if (dateFilter === "yesterday") {
        return dateOnlyStr === yesterdayString;
      }
      if (dateFilter === "7days") {
        const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
        return item.timestamp >= sevenDaysAgo;
      }
      if (dateFilter === "custom") {
        return dateOnlyStr === customCalendarDate;
      }

      return true;
    });
  };

  const filteredA = processFilterData(zoneAData);
  const filteredB = processFilterData(zoneBData);

  // Pin verification logic
  const handleVerifyPin = () => {
    if (pinInput === "556222") {
      setIsTableUnlocked(true);
      setShowPinModal(false);
      setPinInput("");
    } else {
      alert("Sai mã PIN bảo mật dành cho quản lý!");
    }
  };

  const handleDeleteSelected = () => {
    if (confirm(`Bạn có chắc chắn muốn xóa vĩnh viễn ${selectedOrders.length} dòng dữ liệu đã chọn?`)) {
      if (activeZone === "A") {
        setZoneAData((prev) => prev.filter((item) => !selectedOrders.includes(item.id)));
      } else {
        setZoneBData((prev) => prev.filter((item) => !selectedOrders.includes(item.id)));
      }
      setSelectedOrders([]);
      setIsTableUnlocked(false);
    }
  };

  // AI Warehouse chat assistant onSubmit
  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;

    const userText = chatInput.trim();
    const cleanText = userText.toLowerCase();
    let botReply =
      "Tôi chỉ hỗ trợ giải đáp nhanh số liệu thống kê đơn hàng trong ngày. Bạn vui lòng hỏi về số lượng 'bàn giao' hoặc 'thất bại'.";

    // Dynamic calculations
    const todayStr = new Date().toISOString().split("T")[0];
    const todayBCount = zoneBData.filter((item) => item.time.startsWith(todayStr)).length;
    const todayACount = zoneAData.filter((item) => item.time.startsWith(todayStr)).length;

    if (cleanText.includes("bàn giao") || cleanText.includes("ban giao") || cleanText.includes("bán giao")) {
      botReply = `Báo cáo: Hôm nay hệ thống ghi nhận có tổng cộng ${todayBCount} đơn hàng bàn giao thành công!`;
    } else if (cleanText.includes("thất bại") || cleanText.includes("that bai")) {
      botReply = `Báo cáo: Hôm nay bưu cục ghi nhận có ${todayACount} đơn hàng lấy không thành công (Zone A lưu kho).`;
    } else if (cleanText.includes("tổng") || cleanText.includes("tong") || cleanText.includes("báo cáo")) {
      botReply = `Báo cáo ca trực hôm nay: Có ${todayBCount} bưu gửi bưu tá đã bàn giao thành công, và ${todayACount} bưu gửi lấy thất bại lưu tại Zone A.`;
    }

    setChatMessages((prev) => [
      ...prev,
      { sender: "user", text: userText },
      { sender: "bot", text: botReply }
    ]);
    setChatInput("");
  };

  // Login Wall screen if authentication is empty
  if (!isLogged) {
    return (
      <div className="fixed inset-0 bg-slate-950 flex items-center justify-center p-4 z-50">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-orange-950 via-slate-950 to-black opacity-90" />
        
        <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-6 w-full max-w-sm shadow-2xl relative z-10 overflow-hidden backdrop-blur-md">
          {/* Top orange absolute strip */}
          <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-orange-500 to-red-600 animate-pulse" />
          
          <div className="text-center space-y-3 pt-4">
            <div className="w-16 h-16 rounded-2xl bg-orange-500 flex items-center justify-center mx-auto shadow-lg shadow-orange-500/20 text-white font-black italic text-xl">
              J&T
            </div>
            <div className="space-y-1">
              <span className="text-[10px] uppercase font-mono tracking-widest text-orange-400 font-extrabold block">
                BƯU CỤC VẬN HÀNH CHUYÊN NGHIỆP
              </span>
              <h2 className="text-xl font-sans font-black text-white uppercase tracking-tight">
                VÀO CA KIỂM KHO
              </h2>
            </div>
            <p className="text-xs text-slate-400 max-w-xs mx-auto">
              Nhập họ tên đầy đủ để hệ thống ghi nhận nhật ký bưu bối và định cấu hình máy quét thông minh.
            </p>
          </div>

          <form onSubmit={handleLoggedSubmit} className="mt-6 space-y-4">
            <div className="space-y-1.5">
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                Nhân viên vận hành ca trực *
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-500">
                  <User className="w-4 h-4" />
                </span>
                <input
                  type="text"
                  required
                  value={staffInput}
                  onChange={(e) => setStaffInput(e.target.value)}
                  placeholder="Ví dụ: Nguyễn Văn Bảo"
                  className="w-full pl-10 pr-4 py-3 bg-slate-950 border border-slate-800 rounded-2xl text-white placeholder:text-slate-600 font-medium focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500 transition-all text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={!staffInput.trim()}
              className="w-full bg-gradient-to-r from-orange-500 to-red-600 disabled:from-slate-800 disabled:to-slate-800 disabled:text-slate-500 text-white font-extrabold py-3.5 rounded-2xl text-xs uppercase tracking-widest shadow-lg shadow-orange-500/10 active:scale-95 transition-all cursor-pointer"
            >
              Vào ca hoạt động
            </button>
          </form>

          <div className="mt-5 text-center">
            <span className="text-[9px] font-semibold text-slate-600 uppercase tracking-wider block">
              Hệ thống lưu giữ kiểm duyệt • Version 2.1.0
            </span>
          </div>
        </div>
      </div>
    );
  }

  // Choose display list based on active partitioning
  const currentLogs = activeZone === "A" ? filteredA : filteredB;

  return (
    <div className="min-h-screen bg-slate-50 font-sans pb-28 text-slate-800 relative select-none antialiased">
      
      {/* BRAND HEADER BAR */}
      <header className="bg-gradient-to-r from-slate-900 via-[#1a1f2c] to-slate-950 text-white p-4 sticky top-0 z-40 shadow-md flex justify-between items-center border-b border-slate-800">
        <div className="flex items-center gap-2.5">
          <div className="bg-[#E60012] text-white px-2.5 py-0.5 rounded-lg font-black italic tracking-tight text-lg shadow-md flex items-center justify-center">
            J&T
          </div>
          <div>
            <h1 className="font-sans font-black text-xs tracking-wider text-white uppercase leading-none">
              WAREHOUSE CHUYÊN PHÁT
            </h1>
            <p className="text-[10px] text-slate-400 mt-1 font-medium">
              Nhân viên: <span className="font-extrabold text-orange-400 hover:underline cursor-pointer" onClick={handleLogout}>{currentStaff}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {/* Running Clock */}
          <div className="hidden xs:flex items-center gap-1.5 font-mono text-xs font-black text-slate-300 bg-slate-800 px-2.5 py-1.5 rounded-xl border border-slate-700/50">
            <Clock className="w-3.5 h-3.5 text-orange-500" />
            <span>{liveClockStr || "14:21:40"}</span>
          </div>
          
          <button
            onClick={handleLogout}
            title="Đổi nhân viên trực"
            className="p-2 bg-slate-800/80 hover:bg-red-950/20 text-slate-400 hover:text-red-500 border border-slate-700/80 rounded-xl transition"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* OPERATIONS SEGMENT TABS (Zone B first, Zone A second - Vietnamese custom rule) */}
      <div className="grid grid-cols-2 bg-white border-b border-slate-200 sticky top-[65px] z-30 shadow-xs">
        
        {/* Zone B: Bàn giao Tab (Placed First per vietnam swap request) */}
        <button
          onClick={() => {
            setActiveZone("B");
            setSelectedOrders([]);
          }}
          className={`py-4 px-2 text-center transition-all duration-200 flex flex-col items-center justify-center border-b-4 ${
            activeZone === "B"
              ? "border-[#01BC65] text-[#01BC65] bg-emerald-50/20 font-black"
              : "border-transparent text-slate-500 font-bold hover:bg-slate-50 hover:text-slate-700"
          }`}
        >
          <div className="flex items-center gap-1.5 justify-center">
            <Send className="w-4 h-4" />
            <span className="text-[11px] uppercase tracking-wider">ĐƠN BÀN GIAO ({zoneBData.length})</span>
          </div>
          <span className="text-[9px] font-mono text-slate-400 mt-1 block">Zone B (Bán bưu bối)</span>
        </button>

        {/* Zone A: Lấy thất bại Tab (Placed Second per vietnam swap request) */}
        <button
          onClick={() => {
            setActiveZone("A");
            setSelectedOrders([]);
          }}
          className={`py-4 px-2 text-center transition-all duration-200 flex flex-col items-center justify-center border-b-4 ${
            activeZone === "A"
              ? "border-[#E60012] text-[#E60012] bg-red-50/20 font-black"
              : "border-transparent text-slate-500 font-bold hover:bg-slate-50 hover:text-slate-700"
          }`}
        >
          <div className="flex items-center gap-1.5 justify-center">
            <Inbox className="w-4 h-4" />
            <span className="text-[11px] uppercase tracking-wider">ĐƠN LẤY THẤT BẠI ({zoneAData.length})</span>
          </div>
          <span className="text-[9px] font-mono text-slate-400 mt-1 block">Zone A (Hàng hoàn khuyết)</span>
        </button>

      </div>

      {/* COMPREHENSIVE SCAN TRIGGER DASHBOARD CONTAINER */}
      <div className="max-w-md mx-auto p-4 space-y-4 mt-2">
        
        {/* Operation introduction banner */}
        <div className="bg-slate-900 text-slate-300 p-4 rounded-2xl shadow-sm border border-slate-800 text-xs">
          <div className="flex justify-between items-center">
            <span className={`px-2 py-0.5 text-[9px] font-bold uppercase rounded ${
              activeZone === "B" ? "bg-emerald-950 text-emerald-400 border border-emerald-900" : "bg-red-950 text-red-400 border border-red-900"
            }`}>
              Phân khúc: Zone {activeZone}
            </span>
            <span className="text-[10px] text-slate-500">Giới hạn lưu trữ: <strong className="text-yellow-500">90 ngày</strong></span>
          </div>
          <p className="mt-2 text-slate-400 leading-relaxed">
            {activeZone === "B" 
              ? "Tính năng hỗ trợ ghi nhận hàng hóa bưu bối bàn giao trực tiếp bưu tá đi phát hoặc bàn giao xe tải. Mã vạch hợp lệ có định dạng JTE + số." 
              : "Tính năng hỗ trợ quét bưu gửi bưu tá mang về lưu giữ tại bưu cục do lấy hàng không thành công hoặc người nhận từ chối."
            }
          </p>
        </div>

        {/* Visual laser scanner sweep button mimic */}
        <div className="bg-white border border-slate-200 rounded-3xl p-5 shadow-sm text-center flex flex-col items-center justify-center space-y-4">
          <div 
            onClick={() => setIsScannerOpen(true)}
            className={`w-20 h-20 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-center shadow-inner cursor-pointer hover:bg-slate-100 transition duration-200 relative group overflow-hidden ${
              activeZone === "B" ? "hover:border-emerald-400" : "hover:border-red-400"
            }`}
          >
            {/* Pulsing visual core */}
            <Scan className={`w-10 h-10 ${activeZone === "B" ? "text-emerald-500" : "text-red-500"}`} />
            
            {/* Visual sweep laser line inside the mock icon */}
            <div className={`absolute left-0 right-0 h-0.5 shadow-md ${activeZone === "B" ? "bg-emerald-500" : "bg-red-500"} animate-[scanLaserAnimation_2.5s_infinite_linear]`} />
          </div>

          <div className="space-y-1">
            <h3 className="font-sans font-black text-sm text-slate-800">KHỞI ĐỘNG WEBCAM MODULE</h3>
            <p className="text-xs text-slate-400">Thiết bị sẽ truy xuất trực tiếp camera WebRTC của bưu cục.</p>
          </div>

          {/* Real Master scan action button */}
          <button 
            type="button"
            onClick={() => setIsScannerOpen(true)}
            className={`w-full py-4 text-xs font-black select-none text-white tracking-wider rounded-2xl shadow-lg cursor-pointer transform hover:-translate-y-0.5 active:translate-y-0 justify-center items-center flex gap-2 transition-all ${
              activeZone === "B" 
                ? "bg-gradient-to-r from-emerald-500 to-teal-600 shadow-emerald-500/15 hover:shadow-emerald-500/25" 
                : "bg-gradient-to-r from-red-500 to-orange-600 shadow-red-500/15 hover:shadow-red-500/25"
            }`}
          >
            <span>📷</span>
            <span>MỞ CAMERA QUÉT ZONE {activeZone}</span>
          </button>
        </div>

        {/* DATA AUDITING AND TIME RETENTION FILTERS CONTAINER */}
        <div className="bg-white border border-slate-200 rounded-3xl p-4 shadow-sm space-y-3.5">
          <div className="flex justify-between items-center border-b border-slate-100 pb-2">
            <h4 className="text-xs font-extrabold text-slate-700 uppercase tracking-widest flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-orange-500" />
              Bộ lọc đối soát dữ liệu
            </h4>
            <span className="text-[10px] font-mono text-slate-400 bg-slate-100 px-2 py-0.5 rounded">Hạn 90 ngày</span>
          </div>

          {/* Tracking ID search query card */}
          <div className="relative">
            <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400">
              <Search className="w-4 h-4" />
            </span>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Nhập mã bưu gửi / tên người nhận..."
              className="w-full pl-10 pr-9 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs placeholder:text-slate-400 font-medium text-slate-800 focus:outline-none focus:border-orange-500 focus:bg-white transition"
            />
            {searchQuery && (
              <button 
                onClick={() => setSearchQuery("")}
                className="absolute inset-y-0 right-0 flex items-center pr-3.5 text-slate-400 hover:text-slate-600"
              >
                ✕
              </button>
            )}
          </div>

          {/* Dropdown selections */}
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Thời hạn lọc</span>
              <select
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value as any)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2 py-2 text-[11px] font-bold text-slate-700 focus:outline-none focus:border-orange-500"
              >
                <option value="all">90 ngày qua (Tất cả)</option>
                <option value="today">Hôm nay ({new Date().toISOString().split("T")[0]})</option>
                <option value="yesterday">Hôm qua</option>
                <option value="7days">7 ngày vừa qua</option>
                <option value="custom">Chọn ngày lịch cứng...</option>
              </select>
            </div>

            <div className="space-y-1">
              <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Chọn ngày cứng</span>
              <div className="relative">
                <input
                  type="date"
                  value={customCalendarDate}
                  max={new Date().toISOString().split("T")[0]} // No future date selection
                  onChange={(e) => {
                    setCustomCalendarDate(e.target.value);
                    setDateFilter("custom");
                  }}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2 py-2 text-[11px] font-bold text-slate-700 focus:outline-none focus:border-orange-500 min-h-[33px]"
                />
              </div>
            </div>
          </div>

          {/* Quick Filter chips */}
          <div className="flex flex-wrap gap-1 border-t border-slate-50 pt-2.5">
            <button
              onClick={() => setDateFilter("all")}
              className={`px-3 py-1 text-[10px] font-bold tracking-tight rounded-full border transition ${
                dateFilter === "all" ? "bg-slate-900 border-slate-900 text-white" : "bg-slate-100 border-slate-200 text-slate-600 hover:bg-slate-250"
              }`}
            >
              Tất cả (90 ngày)
            </button>
            <button
              onClick={() => setDateFilter("today")}
              className={`px-3 py-1 text-[10px] font-bold tracking-tight rounded-full border transition ${
                dateFilter === "today" ? "bg-orange-600 border-orange-600 text-white" : "bg-slate-100 border-slate-200 text-slate-600 hover:bg-slate-250"
              }`}
            >
              Hôm nay
            </button>
            <button
              onClick={() => setDateFilter("yesterday")}
              className={`px-3 py-1 text-[10px] font-bold tracking-tight rounded-full border transition ${
                dateFilter === "yesterday" ? "bg-amber-600 border-amber-600 text-white" : "bg-slate-100 border-slate-200 text-slate-600 hover:bg-slate-250"
              }`}
            >
              Hôm qua
            </button>
            <button
              onClick={() => setDateFilter("7days")}
              className={`px-3 py-1 text-[10px] font-bold tracking-tight rounded-full border transition ${
                dateFilter === "7days" ? "bg-emerald-600 border-emerald-600 text-white" : "bg-slate-100 border-slate-200 text-slate-600 hover:bg-slate-250"
              }`}
            >
              7 ngày qua
            </button>
          </div>
        </div>

        {/* LOGISTICS DATA TABLE & AUDIT HISTORIES */}
        <div className="bg-white border border-slate-200 rounded-3xl shadow-sm overflow-hidden space-y-0.5">
          
          {/* Header Action Block */}
          <div className="p-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
            <div className="space-y-0.5">
              <span className="text-[9px] text-slate-400 uppercase font-black tracking-wider block">DỮ LIỆU ĐỐI CHIẾU</span>
              <h4 className="text-xs font-black text-slate-900 uppercase">
                {activeZone === "B" ? "LỊCH SỬ QUÉT BÀN GIAO" : "LỊCH SỬ THẤT BẠI QUÉT HOÀN"}
              </h4>
            </div>

            {/* Locked Action controls toggle */}
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] text-slate-500 font-bold">Quản lý:</span>
              <button
                type="button"
                onClick={() => {
                  if (isTableUnlocked) {
                    setIsTableUnlocked(false);
                    setSelectedOrders([]);
                  } else {
                    setShowPinModal(true);
                  }
                }}
                className={`p-2 rounded-xl border transition ${
                  isTableUnlocked 
                    ? "bg-emerald-50 border-emerald-200 text-emerald-600 shadow-xs" 
                    : "bg-slate-100 border-slate-200 text-slate-500 hover:bg-slate-200"
                }`}
                title={isTableUnlocked ? "Click để khóa lại" : "Nhập PIN quản lý để sửa/xóa dữ liệu"}
              >
                {isTableUnlocked ? <Unlock className="w-4 h-4 animate-shake" /> : <Lock className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Delete Action Bar when administrative access is open */}
          {isTableUnlocked && selectedOrders.length > 0 && (
            <div className="p-3 bg-red-100 border-b border-red-200 shrink-0 flex items-center justify-between gap-1.5 anim-fadeIn">
              <span className="text-xs font-bold text-red-700">
                Lao lý: Đã đánh dấu {selectedOrders.length} bưu gửi
              </span>
              <button 
                type="button"
                onClick={handleDeleteSelected}
                className="px-3.5 py-1.5 bg-red-600 hover:bg-red-700 text-white font-bold text-[11px] rounded-lg tracking-wider transition-all flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                XÓA ĐỒNG LOẠT
              </button>
            </div>
          )}

          {/* Structured List Display table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[700px]">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-200 text-slate-600 font-bold text-xs uppercase tracking-wider">
                  {isTableUnlocked && <th className="p-3.5 w-12 text-center">Chọn</th>}
                  <th className="p-3.5 text-xs text-slate-600">Mã Bưu Gửi</th>
                  <th className="p-3.5 text-xs text-slate-600">Họ và Tên</th>
                  <th className="p-3.5 text-xs text-slate-600">Số Điện Thoại</th>
                  <th className="p-3.5 text-xs text-slate-600">Địa chỉ phát</th>
                  <th className="p-3.5 text-xs text-slate-600">Bưu cục trạng thái</th>
                  <th className="p-3.5 text-xs text-slate-600">Thời gian quét</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-150 text-xs font-medium">
                {currentLogs.length === 0 ? (
                  <tr>
                    <td 
                      colSpan={isTableUnlocked ? 7 : 6} 
                      className="p-8 text-center text-slate-400 font-bold bg-slate-50/50"
                    >
                      Bưu cục chưa cập nhật bản ghi nào khớp bộ lọc.
                    </td>
                  </tr>
                ) : (
                  currentLogs.map((item) => (
                    <tr 
                      key={item.id} 
                      className="hover:bg-slate-50/50 transition duration-150"
                    >
                      {isTableUnlocked && (
                        <td className="p-3 text-center">
                          <input
                            type="checkbox"
                            checked={selectedOrders.includes(item.id)}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedOrders((prev) => [...prev, item.id]);
                              } else {
                                setSelectedOrders((prev) => prev.filter((id) => id !== item.id));
                              }
                            }}
                            className="w-4.5 h-4.5 rounded border-slate-300 text-orange-500 focus:ring-orange-500"
                          />
                        </td>
                      )}
                      
                      <td className="p-3.5 font-bold font-mono text-slate-900 tracking-wider">
                        {item.id}
                      </td>

                      <td className="p-3.5 text-slate-700 font-semibold">
                        {item.customerName}
                      </td>

                      <td className="p-3.5 text-slate-600 font-mono">
                        {item.phone}
                      </td>

                      <td className="p-3.5 text-slate-550 text-[11px] max-w-[150px] truncate" title={item.address}>
                        {item.address}
                      </td>

                      <td className="p-3.5">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          item.status === "Đã bàn giao" 
                            ? "bg-emerald-100 text-emerald-800" 
                            : "bg-red-100 text-red-800"
                        }`}>
                          {item.status}
                        </span>
                      </td>

                      <td className="p-3.5 font-mono text-slate-400">
                        {item.time}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

        </div>

      </div>

      {/* WEBRTC FULL- SCREEN VIDEO HARDWARE VIEWPORT OVERLAY (MỞ CAMERA THẬT) */}
      {isScannerOpen && (
        <div className="fixed inset-0 bg-slate-950 z-50 flex flex-col justify-between overflow-hidden">
          
          <div className="relative w-full h-full flex-1 bg-black">
            {/* Direct autoPlay muted playsInline native track stream */}
            <video
              ref={videoRef}
              className="absolute inset-0 w-full h-full object-cover"
              playsInline
              muted
              autoPlay
            />

            {/* Transparent J&T Overlays with a precise 280px cutout mask */}
            <div className="absolute inset-0 flex flex-col pointer-events-none z-10">
              <div className="bg-slate-950/70 flex-1 flex items-end justify-center pb-4">
                <p className="text-white text-[10px] uppercase font-black tracking-widest bg-slate-900/90 border border-slate-800 px-3 py-1 rounded">
                  HỘP THƯƠNG HIỆU J&T CODES 128
                </p>
              </div>

              <div className="h-[280px] flex">
                <div className="bg-slate-950/70 flex-1" />
                
                {/* Visual Viewfinder box target area */}
                <div className="w-[280px] h-[280px] relative border-2 border-transparent relative">
                  
                  {/* Neon Red Corner brackets */}
                  <div className="absolute top-0 left-0 w-8 h-8 border-t-4 border-l-4 border-red-600 rounded-tl-lg" />
                  <div className="absolute top-0 right-0 w-8 h-8 border-t-4 border-r-4 border-red-600 rounded-tr-lg" />
                  <div className="absolute bottom-0 left-0 w-8 h-8 border-b-4 border-l-4 border-red-600 rounded-bl-lg" />
                  <div className="absolute bottom-0 right-0 w-8 h-8 border-b-4 border-r-4 border-red-600 rounded-br-lg" />

                  {/* Animated laser line sweeper */}
                  <div className="absolute left-0 right-0 h-1 bg-gradient-to-r from-transparent via-red-500 to-transparent shadow-[0_0_12px_#ef4444] animate-[scanLaserAnimation_2s_infinite_linear]" />
                </div>

                <div className="bg-slate-950/70 flex-1" />
              </div>

              <div className="bg-slate-950/70 flex-1 flex flex-col items-center pt-6 px-4">
                <p className="text-white text-center text-xs font-bold leading-normal bg-black/40 px-4 py-2 rounded-full tracking-wide max-w-[280px]">
                  VUI LÒNG ĐƯA MÃ VẠCH J&T HOẶC MÃ SẢN PHẨM VÀO GIỮA KHUNG HÌNH CHỮ NHẬT ĐỎ
                </p>
              </div>
            </div>

            {/* Floating Upper Controls overlay */}
            <div className="absolute top-4 left-4 right-4 flex justify-between items-center z-20">
              <button
                type="button"
                onClick={() => setIsScannerOpen(false)}
                className="bg-black/50 text-white font-extrabold w-10 h-10 rounded-full flex items-center justify-center text-lg active:scale-90 transition border border-white/10"
              >
                ✕
              </button>
              
              <div className="text-[10px] text-white bg-slate-900/90 border border-slate-800 font-extrabold tracking-widest uppercase px-3.5 py-1.5 rounded-full">
                Mục: {activeZone === "B" ? "Bàn giao" : "Thất bại"}
              </div>
            </div>

          </div>

        </div>
      )}

      {/* SCAN RESULTS WORKFLOW POPUPS (iCheck style UI Contribution) */}
      {scanResultPopup && (
        <div className="fixed inset-0 bg-slate-950/70 flex items-center justify-center p-4 z-50 animate-[fadeIn_0.2s_ease-out_forwards]">
          
          <div className="bg-white rounded-3xl p-6 w-full max-w-sm shadow-2xl relative text-center overflow-hidden">
            
            {/* Beautiful top gradient strip */}
            <div className="absolute top-0 left-0 right-0 h-2 bg-gradient-to-r from-[#01BC65] to-teal-400" />
            
            {/* Top Navigation Row */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <button
                type="button"
                onClick={() => {
                  setScanResultPopup(null);
                  setIsScannerOpen(true); // Return instantly to scanning
                }}
                className="p-1 px-2 flex items-center gap-1 text-slate-500 hover:text-slate-800 text-xs font-bold transition rounded-lg"
              >
                <ChevronLeft className="w-4 h-4 text-slate-800" />
                <span>Quay lại</span>
              </button>
              <div className="text-[10px] font-mono text-slate-400 bg-slate-100 px-2 py-0.5 rounded">
                Mã: {scanResultPopup}
              </div>
            </div>

            {/* Beautiful SVG Clipboard and Figure Contribution Illustration */}
            <div className="w-full relative flex justify-center py-2.5">
              <svg className="w-40 h-32 mx-auto" viewBox="0 0 200 160" fill="none" xmlns="http://www.w3.org/2000/svg">
                <circle cx="100" cy="80" r="50" fill="#01BC65" fillOpacity="0.05" />
                <rect x="52" y="15" width="96" height="130" rx="12" fill="#FFFFFF" stroke="#01BC65" strokeWidth="2" />
                <rect x="62" y="27" width="22" height="6" rx="3" fill="#01BC65" fillOpacity="0.2" />
                <rect x="62" y="44" width="76" height="4" rx="2" fill="#E2E8F0" />
                <rect x="62" y="56" width="60" height="4" rx="2" fill="#E2E8F0" />
                <rect x="62" y="68" width="70" height="4" rx="2" fill="#E2E8F0" />
                <rect x="62" y="80" width="45" height="4" rx="2" fill="#E2E8F0" />
                
                {/* Little Figure */}
                <path d="M124 105 L132 142" stroke="#1E293B" strokeWidth="2.5" />
                <path d="M136 105 L144 142" stroke="#1E293B" strokeWidth="2.5" />
                <path d="M120 75C120 62 144 62 144 75 L140 110 H124 L120 75Z" fill="#38BDF8" />
                <circle cx="132" cy="50" r="10" fill="#FF8A65" />
                <path d="M80 120 L118 75 L124 81 L86 126 L80 120Z" fill="#FFB300" />
                <path d="M80 120 L76 125 L82 124 L80 120Z" fill="#1E293B" />
              </svg>
              
              {/* Badge Check Overlay */}
              <div className="absolute bottom-4 right-14 bg-[#01BC65] text-white p-1.5 rounded-full border-2 border-white shadow-md">
                <CheckCircle2 className="w-5 h-5" />
              </div>
            </div>

            {/* Text content inspired by iCheck design mockup */}
            <div className="space-y-1.5 mt-2">
              <h3 className="text-base font-black text-[#01BC65] tracking-tight">
                Bạn tìm được mã mới trên iCheck
              </h3>
              <p className="text-slate-500 text-[11px] font-semibold leading-normal px-2">
                Thông tin sản phẩm chưa được cập nhật dữ liệu. Đóng góp thông tin bưu cục ngay bạn nhé!
              </p>
            </div>

            {/* Tracking detail badge */}
            <div className="w-full bg-slate-50 border border-slate-150 rounded-2xl p-3 text-center my-4 space-y-1">
              <span className="text-[9px] text-slate-400 uppercase font-mono tracking-widest block font-bold leading-none">
                {activeZone === "B" ? "MÃ SỐ BÀN GIAO GHI NHẬN" : "MÃ SỐ BÁO LỖI LẤY THẤT BẠI"}
              </span>
              <span className="text-base font-mono font-black text-slate-800 tracking-wider block select-all">
                {scanResultPopup}
              </span>
            </div>

            {/* iCheck Touch Action CTA buttons */}
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => {
                  setScanResultPopup(null);
                  setIsScannerOpen(true); // Return directly to active scan
                }}
                className="w-full py-3.5 bg-[#01BC65] hover:bg-[#00AA4F] active:bg-[#009444] text-white text-xs font-black rounded-xl shadow-lg shadow-emerald-500/10 uppercase tracking-widest cursor-pointer flex justify-center items-center gap-1.5"
              >
                <span>Đóng góp thông tin</span>
              </button>

              <button
                type="button"
                onClick={() => setScanResultPopup(null)}
                className="w-full py-2 text-xs font-bold text-slate-400 hover:text-slate-600 uppercase tracking-wider cursor-pointer"
              >
                Để sau
              </button>
            </div>

          </div>

        </div>
      )}

      {/* SECURITY ACCESS PIN DIALOG MODAL (PIN: 556222) */}
      {showPinModal && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50 animate-[fadeIn_0.15s_ease-out_forwards]">
          <div className="bg-white rounded-3xl p-5 w-full max-w-xs shadow-2xl space-y-4">
            <div className="text-center">
              <Lock className="w-8 h-8 text-orange-500 mx-auto" />
              <h4 className="font-extrabold text-slate-800 text-sm uppercase mt-1">Xác minh quản lý</h4>
              <p className="text-[10px] text-slate-500 mt-1">
                Nhập mã khóa để cho phép sửa đổi hoặc xóa bưu gửi
              </p>
            </div>

            <input
              type="password"
              placeholder="••••••"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              className="w-full border border-slate-200 rounded-xl py-2.5 text-center text-lg font-black focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500 tracking-widest bg-slate-50"
            />

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowPinModal(false);
                  setPinInput("");
                }}
                className="bg-slate-100 hover:bg-slate-200 text-slate-600 py-3 rounded-xl font-bold text-xs uppercase text-center cursor-pointer"
              >
                HỦY
              </button>
              
              <button
                type="button"
                onClick={handleVerifyPin}
                className="bg-[#E60012] hover:bg-red-700 text-white py-3 rounded-xl font-extrabold text-xs uppercase text-center cursor-pointer"
              >
                XÁC NHẬN
              </button>
            </div>
          </div>
        </div>
      )}

      {/* OFFLINE AI WAREHOUSE AUDIT LOG BOT */}
      <div className="fixed bottom-4 right-4 z-40">
        
        {/* Toggle bubble button */}
        <button
          type="button"
          onClick={() => setIsChatOpen(!isChatOpen)}
          className="w-14 h-14 bg-gradient-to-tr from-slate-900 to-black text-white hover:to-slate-900 rounded-full shadow-2xl flex items-center justify-center border border-slate-800 relative cursor-pointer active:scale-95 transition-all"
        >
          {isChatOpen ? "✕" : "💬"}
          
          {/* Decorative small orange glowing dot */}
          <span className="absolute top-0 right-0 w-3 h-3 bg-red-500 rounded-full border-2 border-white animate-ping" />
          <span className="absolute top-0 right-0 w-3 h-3 bg-red-500 rounded-full border-2 border-white" />
        </button>

        {isChatOpen && (
          <div className="absolute bottom-16 right-0 w-[310px] h-[380px] bg-white rounded-3xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden animate-[fadeIn_0.18s_ease-out_forwards]">
            
            {/* Heading row */}
            <div className="bg-slate-900 text-white px-4 py-3 font-semibold text-xs flex items-center justify-between border-b border-slate-800">
              <div className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                <span>Trợ lý Kiểm Kho AI (Offline)</span>
              </div>
              <span className="text-[9px] text-slate-500">J&T BOT</span>
            </div>

            {/* Conversation Messages area */}
            <div className="flex-1 p-3 overflow-y-auto flex flex-col gap-2.5 bg-slate-50">
              {chatMessages.map((msg, i) => (
                <div 
                  key={i} 
                  className={`p-3 max-w-[85%] rounded-2xl text-[11px] font-medium leading-relaxed ${
                    msg.sender === "bot" 
                      ? "bg-white border border-slate-150 text-slate-800 mr-auto rounded-tl-none" 
                      : "bg-orange-500 text-white ml-auto rounded-tr-none"
                  }`}
                >
                  {msg.text}
                </div>
              ))}
            </div>

            {/* Submit Question form */}
            <form onSubmit={handleChatSubmit} className="border-t border-slate-150 p-2 flex gap-1 bg-white">
              <input
                type="text"
                placeholder="Hỏi về số lượng bàn giao, thất bại..."
                className="flex-1 border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium focus:outline-none focus:border-orange-500 placeholder:text-slate-400 text-slate-800"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
              />
              <button 
                type="submit" 
                className="bg-orange-500 hover:bg-orange-600 text-white font-extrabold px-3.5 py-2 rounded-xl text-xs uppercase cursor-pointer transition"
              >
                Gửi
              </button>
            </form>

          </div>
        )}

      </div>

      {/* Global CSS Injector Animations */}
      <style>{`
        @keyframes scanLaserAnimation {
          0% { top: 0%; }
          50% { top: 100%; }
          100% { top: 0%; }
        }
        @keyframes fadeIn {
          from { opacity: 0; transform: scale(0.97); }
          to { opacity: 1; transform: scale(1); }
        }
      `}</style>

    </div>
  );
}
