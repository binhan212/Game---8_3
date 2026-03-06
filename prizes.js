/**
 * ============================================
 * PRIZES DATA - Dữ liệu giải thưởng mặc định
 * ============================================
 *
 * Mỗi giải thưởng bao gồm:
 * - id:          Mã định danh duy nhất
 * - name:        Tên giải thưởng (hiển thị trên vòng quay)
 * - description: Mô tả chi tiết giải thưởng
 * - image:       Emoji hoặc URL ảnh minh họa (VD: "images/a.png")
 * - probability: Trọng số trúng thưởng (số càng cao, xác suất càng lớn)
 */

const defaultPrizes = [
  {
    id: 1,
    name: "Du lịch Dubai",
    description: "Chuyến du lịch Dubai tự túc — Phần quà: Một tờ Bản đồ thế giới và 1 gói Cháo ăn liền.",
    image: "🗺️",
    probability: 1
  },
  {
    id: 2,
    name: "Apple 17 Pro Max",
    description: "Apple 17 Pro Max — Phần quà: 1 quả Táo cắn dở + 1 gói súp hảo hảo.",
    image: "🍎",
    probability: 1
  },
  {
    id: 3,
    name: "Tấm bảo vệ máy rửa bát",
    description: "Tấm bảo vệ máy rửa bát — Phần quà: Một đôi Găng tay cao su màu hồng.",
    image: "🧤",
    probability: 1
  },
  {
    id: 4,
    name: "Voucher Gội đầu dưỡng sinh",
    description: "Voucher Gội đầu dưỡng sinh — Phần quà: Một gói Dầu gội bồ kết + một cái Gáo nhựa.",
    image: "🪣",
    probability: 1
  },
  {
    id: 5,
    name: "Giải Jackpot độc đắc",
    description: "Được yêu cầu 1 trong các sếp tặng quà (quà tinh thần hoặc vật chất là theo ý sếp).",
    image: "🎰",
    probability: 1
  },
  {
    id: 6,
    name: "Vé Concert: Không bao giờ quên",
    description: "Các anh em cùng hát tặng chị em 1 bài hát thật ý nghĩa.",
    image: "🎤",
    probability: 1
  },
  {
    id: 7,
    name: "Giải Bạch thủ",
    description: "Giải Bạch thủ — Cả Bữa tiệc được nghe bạn hát một bài.",
    image: "🎵",
    probability: 1
  },
  {
    id: 8,
    name: "Ba chỉ vàng",
    description: "Ba chỉ vàng — Một hộp 3 chỉ Meat Deli bọc màu vàng.",
    image: "🥩",
    probability: 1
  },
  {
    id: 9,
    name: "Giải Ba càng",
    description: "Giải Ba càng — Chụp ảnh cùng 3 người bạn cho là lầy lội nhất Trung tâm KDGP.",
    image: "📸",
    probability: 1
  },
  {
    id: 10,
    name: "Giải tổng động viên",
    description: "Giải tổng động viên: Vì bạn xứng đáng — Tất cả đẳng nam nhi trên bàn tiệc đồng khởi chúc mừng bạn. Nếu bạn không thể uống, không ai được dè bỉu bạn.",
    image: "🏆",
    probability: 1
  }
];
const musicAudio = [
  "audio/bai1.mp3",
  "audio/bai2.mp3",
  "audio/bai3.mp3",
  "audio/bai4.mp3",
  "audio/bai5.mp3",
  "audio/bai6.mp3",
  "audio/bai7.mp3",
  "audio/bai8.mp3",
  "audio/bai9.mp3",
  "audio/bai10.mp4"
]