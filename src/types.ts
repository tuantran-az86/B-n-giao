/**
 * @license
 * SPDX-License-License-License-Identifier: Apache-2.0
 */

export interface LogEntry {
  id: string;
  maDonHang: string;
  tenKhachHang: string;
  soDienThoai: string;
  diaChi: string;
  trangThai: "Lấy thất bại" | "Đã bàn giao" | "Đã xử lý"; // Allowed statuses
  nhanVienQuet: string;
  thoiGianQuet: string; // YYYY-MM-DD HH:mm:ss
  timestamp: number; // epoch ms for date filtering
}

/**
 * Deterministic generator to simulate a live database query of a J&T Parcel.
 * Gives realistic Vietnamese names, phone numbers, and addresses based on a hash of the barcode/QR.
 */
export function simulateJTLookup(maDonHang: string): {
  tenKhachHang: string;
  soDienThoai: string;
  diaChi: string;
} {
  const code = (maDonHang || "").trim();
  if (!code) {
    return {
      tenKhachHang: "Không rõ",
      soDienThoai: "Không rõ",
      diaChi: "Không rõ"
    };
  }

  // Create a robust seed hash
  let hash = 0;
  for (let i = 0; i < code.length; i++) {
    hash = code.charCodeAt(i) + ((hash << 5) - hash);
  }
  hash = Math.abs(hash);

  const ho = ["Nguyễn", "Trần", "Lê", "Phạm", "Hoàng", "Phan", "Vũ", "Võ", "Đặng", "Bùi", "Đỗ", "Hồ", "Ngô", "Dương"];
  const dem = ["Văn", "Thị", "Quang", "Minh", "Hồng", "Thanh", "Đức", "Ngọc", "Khánh", "Anh", "Hoài", "Tấn", "Hữu", "Xuân"];
  const ten = ["Nam", "Lan", "Hùng", "Mai", "Long", "Phượng", "Anh", "Tuấn", "Thảo", "Hải", "Linh", "Duy", "Sơn", "Trang", "Vy", "Hòa", "Huy", "Cường", "Trinh"];

  const hoIndex = hash % ho.length;
  const demIndex = (hash >> 3) % dem.length;
  const tenIndex = (hash >> 6) % ten.length;

  const hoSelected = ho[hoIndex];
  const demSelected = dem[demIndex];
  const tenSelected = ten[tenIndex];

  // Map starting numbers based on Vietnamese telcos
  const pre = ["090", "098", "091", "034", "077", "086", "039", "093"];
  const prefix = pre[hash % pre.length];
  const suffix = String(1000000 + (hash % 9000000));
  const soDienThoai = `${prefix}${suffix}`;

  const duong = [
    "Đường Lê Duẩn", "Phố Cầu Giấy", "Đường Trần Hưng Đạo", "Đường Cộng Hòa", 
    "Đường Điện Biên Phủ", "Phố Huế", "Đường Nguyễn Huệ", "Đường Cách Mạng Tháng 8", 
    "Phố Kim Mã", "Đường Hoàng Hoa Thám", "Đường Nguyễn Trãi", "Phố Bà Triệu",
    "Đường Trường Chinh", "Đường Nguyễn Văn Linh"
  ];
  const quan = [
    "Quận Đống Đa, Hà Nội", "Quận 1, TP. Hồ Chí Minh", "Quận Hải Châu, Đà Nẵng", 
    "Quận Ba Đình, Hà Nội", "Quận Tân Bình, TP. Hồ Chí Minh", "Quận Cầu Giấy, Hà Nội", 
    "Quận Bình Thạnh, TP. Hồ Chí Minh", "Quận Ngô Quyền, Hải Phòng", "Quận Ninh Kiều, Cần Thơ",
    "Quận Thanh Xuân, Hà Nội", "Quận 3, TP. Hồ Chí Minh", "Quận Sơn Trà, Đà Nẵng"
  ];

  const soNha = `${12 + (hash % 188)}`;
  const duongSelected = duong[(hash >> 2) % duong.length];
  const quanSelected = quan[(hash >> 5) % quan.length];
  const diaChi = `${soNha} ${duongSelected}, ${quanSelected}`;

  return {
    tenKhachHang: `${hoSelected} ${demSelected} ${tenSelected}`,
    soDienThoai,
    diaChi
  };
}

// Generate highly realistic initial datasets spanning different dates relative to NOWDATE: 2026-05-21
export const MOCK_NOW_EPOCH = new Date("2026-05-21T09:44:04Z").getTime();

export function getSampleEntries(): { zoneA: LogEntry[]; zoneB: LogEntry[] } {
  // Let's create logs.
  // 1 day = 86400000 ms
  const oneDay = 86400000;

  const a1Code = "JT80279612345";
  const a1Lookup = simulateJTLookup(a1Code);
  const a1Date = new Date(MOCK_NOW_EPOCH - 0.1 * oneDay); // Today

  const a2Code = "JT80279184511";
  const a2Lookup = simulateJTLookup(a2Code);
  const a2Date = new Date(MOCK_NOW_EPOCH - 1.2 * oneDay); // Yesterday

  const a3Code = "JT80271239855";
  const a3Lookup = simulateJTLookup(a3Code);
  const a3Date = new Date(MOCK_NOW_EPOCH - 10 * oneDay); // 10 days ago

  const aExpiredCode = "JT80273335552";
  const aExpiredLookup = simulateJTLookup(aExpiredCode);
  const aExpiredDate = new Date(MOCK_NOW_EPOCH - 95 * oneDay); // 95 days ago (should be auto-filtered out!)

  // Zone B (Outbound / Handover)
  const b1Code = "JT80279519324";
  const b1Lookup = simulateJTLookup(b1Code);
  const b1Date = new Date(MOCK_NOW_EPOCH - 0.2 * oneDay); // Today

  const b2Code = "JT80279221156";
  const b2Lookup = simulateJTLookup(b2Code);
  const b2Date = new Date(MOCK_NOW_EPOCH - 3.5 * oneDay); // 3 days ago

  const bExpiredCode = "JT80271112223";
  const bExpiredLookup = simulateJTLookup(bExpiredCode);
  const bExpiredDate = new Date(MOCK_NOW_EPOCH - 110 * oneDay); // 110 days ago (should be auto-filtered out)

  function formatLocalTime(d: Date): string {
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    const hh = String(d.getHours()).padStart(2, "0");
    const min = String(d.getMinutes()).padStart(2, "0");
    const ss = String(d.getSeconds()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd} ${hh}:${min}:${ss}`;
  }

  return {
    zoneA: [
      {
        id: "a1",
        maDonHang: a1Code,
        tenKhachHang: a1Lookup.tenKhachHang,
        soDienThoai: a1Lookup.soDienThoai,
        diaChi: a1Lookup.diaChi,
        trangThai: "Lấy thất bại",
        nhanVienQuet: "Trần Quốc Bảo",
        thoiGianQuet: formatLocalTime(a1Date),
        timestamp: a1Date.getTime()
      },
      {
        id: "a2",
        maDonHang: a2Code,
        tenKhachHang: a2Lookup.tenKhachHang,
        soDienThoai: a2Lookup.soDienThoai,
        diaChi: a2Lookup.diaChi,
        trangThai: "Lấy thất bại",
        nhanVienQuet: "Nguyễn Văn Hùng",
        thoiGianQuet: formatLocalTime(a2Date),
        timestamp: a2Date.getTime()
      },
      {
        id: "a3",
        maDonHang: a3Code,
        tenKhachHang: a3Lookup.tenKhachHang,
        soDienThoai: a3Lookup.soDienThoai,
        diaChi: a3Lookup.diaChi,
        trangThai: "Lấy thất bại",
        nhanVienQuet: "Phan Đình Khải",
        thoiGianQuet: formatLocalTime(a3Date),
        timestamp: a3Date.getTime()
      },
      {
        id: "a4_expired",
        maDonHang: aExpiredCode,
        tenKhachHang: aExpiredLookup.tenKhachHang,
        soDienThoai: aExpiredLookup.soDienThoai,
        diaChi: aExpiredLookup.diaChi,
        trangThai: "Lấy thất bại",
        nhanVienQuet: "Trần Quốc Bảo",
        thoiGianQuet: formatLocalTime(aExpiredDate),
        timestamp: aExpiredDate.getTime()
      }
    ],
    zoneB: [
      {
        id: "b1",
        maDonHang: b1Code,
        tenKhachHang: b1Lookup.tenKhachHang,
        soDienThoai: b1Lookup.soDienThoai,
        diaChi: b1Lookup.diaChi,
        trangThai: "Đã bàn giao",
        nhanVienQuet: "Lê Hoàng Đăng",
        thoiGianQuet: formatLocalTime(b1Date),
        timestamp: b1Date.getTime()
      },
      {
        id: "b2",
        maDonHang: b2Code,
        tenKhachHang: b2Lookup.tenKhachHang,
        soDienThoai: b2Lookup.soDienThoai,
        diaChi: b2Lookup.diaChi,
        trangThai: "Đã bàn giao",
        nhanVienQuet: "Nguyễn Văn Hùng",
        thoiGianQuet: formatLocalTime(b2Date),
        timestamp: b2Date.getTime()
      },
      {
        id: "b3_expired",
        maDonHang: bExpiredCode,
        tenKhachHang: bExpiredLookup.tenKhachHang,
        soDienThoai: bExpiredLookup.soDienThoai,
        diaChi: bExpiredLookup.diaChi,
        trangThai: "Đã bàn giao",
        nhanVienQuet: "Phan Đình Khải",
        thoiGianQuet: formatLocalTime(bExpiredDate),
        timestamp: bExpiredDate.getTime()
      }
    ]
  };
}
