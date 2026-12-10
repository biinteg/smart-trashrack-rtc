// State Global
let currentImage = null;
let currentFileName = "";
let lastAnalysisResult = null;
let aiModel = null;
let aiModelLoadPromise = null;
let aiModelKind = null; // "yolo" | "coco"
let currentImageUrl = null;
let imageSelectionId = 0;
const STORAGE_KEY = "smart_trashrack_logs";

// 6 Kelas Resmi Proposal (Tabel 2.2) + 4 kelas tambahan (gelas_plastik, kaca, kertas_kardus, wadah_makanan)
const PROPOSAL_CLASSES = [
  { id: "botol_plastik", name: "botol_plastik", label: "Botol Plastik", category: "anorganik", color: "#3b82f6", rgba: "rgba(59, 130, 246, 0.22)" },
  { id: "kantong_plastik", name: "kantong_plastik", label: "Kantong Plastik", category: "anorganik", color: "#ec4899", rgba: "rgba(236, 72, 153, 0.22)" },
  { id: "styrofoam", name: "styrofoam", label: "Styrofoam", category: "anorganik", color: "#f97316", rgba: "rgba(249, 115, 22, 0.22)" },
  { id: "kaleng_logam", name: "kaleng_logam", label: "Kaleng Logam", category: "anorganik", color: "#a855f7", rgba: "rgba(168, 85, 247, 0.22)" },
  { id: "sampah_organik", name: "sampah_organik", label: "Sampah Organik", category: "organik", color: "#10b981", rgba: "rgba(16, 185, 129, 0.22)" },
  { id: "kemasan_sachet", name: "kemasan_sachet", label: "Kemasan Sachet", category: "anorganik", color: "#ef4444", rgba: "rgba(239, 68, 68, 0.22)" },
  { id: "gelas_plastik", name: "gelas_plastik", label: "Gelas Plastik", category: "anorganik", color: "#06b6d4", rgba: "rgba(6, 182, 212, 0.22)" },
  { id: "kaca", name: "kaca", label: "Kaca", category: "anorganik", color: "#14b8a6", rgba: "rgba(20, 184, 166, 0.22)" },
  { id: "kertas_kardus", name: "kertas_kardus", label: "Kertas & Kardus", category: "anorganik", color: "#a16207", rgba: "rgba(161, 98, 7, 0.22)" },
  { id: "wadah_makanan", name: "wadah_makanan", label: "Wadah Makanan", category: "anorganik", color: "#eab308", rgba: "rgba(234, 179, 8, 0.22)" }
];

// Elemen DOM
const dropZone = document.getElementById("dropZone");
const fileInput = document.getElementById("fileInput");
const selectedFileName = document.getElementById("selectedFileName");
const btnSample = document.getElementById("btnSample");
const btnAnalyze = document.getElementById("btnAnalyze");
const resultsSection = document.getElementById("resultsSection");
const imgOriginal = document.getElementById("imgOriginal");
const canvasAnnotated = document.getElementById("canvasAnnotated");
const aiModelStatus = document.getElementById("aiModelStatus");

// Status & Metrik DOM
const statusBanner = document.getElementById("statusBanner");
const statusIcon = document.getElementById("statusIcon");
const statusTitle = document.getElementById("statusTitle");
const statusDesc = document.getElementById("statusDesc");
const metricOrganic = document.getElementById("metricOrganic");
const countOrganic = document.getElementById("countOrganic");
const metricInorganic = document.getElementById("metricInorganic");
const countInorganic = document.getElementById("countInorganic");
const metricTotal = document.getElementById("metricTotal");
const progressBar = document.getElementById("progressBar");
const progressText = document.getElementById("progressText");
const classBreakdownContainer = document.getElementById("classBreakdownContainer");

// Form & History DOM
const noteInput = document.getElementById("noteInput");
const btnSaveLog = document.getElementById("btnSaveLog");
const logsTableBody = document.getElementById("logsTableBody");
const btnExportCSV = document.getElementById("btnExportCSV");
const btnClearLogs = document.getElementById("btnClearLogs");

// Summary Stats DOM
const statTotalLogs = document.getElementById("statTotalLogs");
const statAvgCoverage = document.getElementById("statAvgCoverage");
const statDangerCount = document.getElementById("statDangerCount");
const statLastCheck = document.getElementById("statLastCheck");

// Inisialisasi
document.addEventListener("DOMContentLoaded", () => {
  setupEventListeners();
  loadLogs();
  aiModelStatus.textContent = "Model AI dimuat saat gambar dipilih";
});

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = src;
    script.onload = resolve;
    script.onerror = reject;
    document.head.appendChild(script);
  });
}

async function loadAIModel() {
  // Utama: YOLO kustom 10 kelas (ONNX). Cadangan: COCO-SSD bila model/runtime gagal dimuat.
  try {
    aiModel = await YoloOnnx.load({ modelUrl: "models/best_sampah.onnx" });
    aiModelKind = "yolo";
    updateModelBadge("ready");
    return aiModel;
  } catch (err) {
    console.warn("Gagal memuat model YOLO, beralih ke COCO-SSD:", err);
    aiModel = null;
  }
  try {
    await loadScript("https://cdn.jsdelivr.net/npm/@tensorflow/tfjs");
    await loadScript("https://cdn.jsdelivr.net/npm/@tensorflow-models/coco-ssd");
    aiModel = await cocoSsd.load({ base: "mobilenet_v2" });
    aiModelKind = "coco";
    updateModelBadge("ready");
    return aiModel;
  } catch (err) {
    console.warn("Gagal memuat COCO-SSD Neural Network, menggunakan fallback CV:", err);
    updateModelBadge("fallback");
    return null;
  }
}

function prepareAIModel() {
  if (!aiModelLoadPromise) aiModelLoadPromise = loadAIModel();
}

function updateModelBadge(state) {
  if (!aiModelStatus) return;
  if (state === "ready") {
    aiModelStatus.className = "hidden sm:inline-flex items-center gap-2 text-xs px-3.5 py-1.5 rounded-full bg-[#DFF8D3] text-[#1D7A22] border border-[#46C81E]/25 font-semibold";
    aiModelStatus.innerHTML = `<span class="w-2 h-2 rounded-full bg-[#46C81E]"></span> ${aiModelKind === "yolo" ? "YOLO 10 Kelas Siap" : "AI Neural Net Siap"}`;
  } else {
    aiModelStatus.className = "hidden sm:inline-flex items-center gap-2 text-xs px-3.5 py-1.5 rounded-full bg-[#D6ECFF] text-[#1D4ED8] border border-[#3C82F6]/25 font-semibold";
    aiModelStatus.innerHTML = `<span class="w-2 h-2 rounded-full bg-[#3C82F6]"></span> Mode CV Segmentasi`;
  }
}

function setupEventListeners() {
  dropZone.addEventListener("click", () => fileInput.click());
  fileInput.addEventListener("change", handleFileSelect);

  dropZone.addEventListener("dragover", (e) => {
    e.preventDefault();
    dropZone.classList.add("border-[#3366FF]", "bg-[#F0F5FF]");
  });

  dropZone.addEventListener("dragleave", () => {
    dropZone.classList.remove("border-[#3366FF]", "bg-[#F0F5FF]");
  });

  dropZone.addEventListener("drop", (e) => {
    e.preventDefault();
    dropZone.classList.remove("border-[#3366FF]", "bg-[#F0F5FF]");
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleImage(e.dataTransfer.files[0]);
    }
  });

  btnSample.addEventListener("click", generateSyntheticSample);
  document.getElementById("btnCamera").addEventListener("click", toggleCamera);
  btnAnalyze.addEventListener("click", runAnalysis);
  btnSaveLog.addEventListener("click", saveCurrentLog);
  btnExportCSV.addEventListener("click", exportCSV);

  btnClearLogs.addEventListener("click", () => {
    if (confirm("Apakah Anda yakin ingin menghapus seluruh riwayat data log?")) {
      localStorage.removeItem(STORAGE_KEY);
      loadLogs();
    }
  });
}

function handleFileSelect(e) {
  if (e.target.files && e.target.files[0]) {
    handleImage(e.target.files[0]);
  }
}

function handleImage(file) {
  if (!file.type.startsWith("image/")) return;
  const selectionId = ++imageSelectionId;
  btnAnalyze.disabled = true;
  currentImage = null;
  currentFileName = file.name;
  selectedFileName.textContent = `Citra terpilih: ${file.name}`;
  selectedFileName.classList.remove("hidden");

  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => {
    if (selectionId !== imageSelectionId) {
      URL.revokeObjectURL(url);
      return;
    }
    if (currentImageUrl) URL.revokeObjectURL(currentImageUrl);
    currentImageUrl = url;
    currentImage = img;
    btnAnalyze.disabled = false;
    prepareAIModel();
  };
  img.onerror = () => {
    URL.revokeObjectURL(url);
    if (selectionId === imageSelectionId) selectedFileName.textContent = "Gambar tidak dapat dibuka. Pilih JPG atau PNG yang valid.";
  };
  img.src = url;
}

function generateSyntheticSample() {
  ++imageSelectionId;
  const canvas = document.createElement("canvas");
  canvas.width = 640;
  canvas.height = 480;
  const ctx = canvas.getContext("2d");

  // Aliran air sungai
  const grad = ctx.createLinearGradient(0, 0, 0, 480);
  grad.addColorStop(0, "#334155");
  grad.addColorStop(1, "#1e293b");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 640, 480);

  // Jeruji besi trash rack
  ctx.strokeStyle = "#94a3b8";
  ctx.lineWidth = 6;
  ctx.strokeRect(45, 55, 550, 370);

  ctx.strokeStyle = "#64748b";
  ctx.lineWidth = 4;
  for (let x = 80; x < 590; x += 40) {
    ctx.beginPath();
    ctx.moveTo(x, 55);
    ctx.lineTo(x, 425);
    ctx.stroke();
  }

  // Gambar sampel objek sampah nyata di atas saringan agar terdeteksi CV
  // 1. Botol plastik vertikal dengan tutup biru
  ctx.fillStyle = "rgba(226, 232, 240, 0.85)";
  ctx.fillRect(150, 210, 46, 130);
  ctx.fillStyle = "#1d4ed8";
  ctx.fillRect(163, 194, 20, 16);
  ctx.fillStyle = "#0284c7";
  ctx.fillRect(150, 250, 46, 35);

  // 2. Kantong plastik merah
  ctx.fillStyle = "#dc2626";
  ctx.beginPath();
  ctx.ellipse(340, 290, 65, 48, 0.2, 0, Math.PI * 2);
  ctx.fill();

  // 3. Sampah organik dedaunan hijau
  ctx.fillStyle = "#15803d";
  ctx.beginPath();
  ctx.ellipse(490, 260, 48, 28, -0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(515, 295, 42, 24, 0.3, 0, Math.PI * 2);
  ctx.fill();

  const img = new Image();
  img.onload = () => {
    currentImage = img;
    currentFileName = "esp32cam_vga_sample.jpg";
    selectedFileName.textContent = "Menggunakan: Citra Sintetis Saringan Pintu Air (ESP32-CAM 640x480)";
    selectedFileName.classList.remove("hidden");
    btnAnalyze.disabled = false;
    prepareAIModel();
    runAnalysis();
  };
  img.src = canvas.toDataURL("image/jpeg");
}

// ==================== UTILITAS COMPUTER VISION NYATA ====================

function rgbToHsv(r, g, b) {
  const rn = r / 255, gn = g / 255, bn = b / 255;
  const max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  const s = max === 0 ? 0 : d / max;
  return { h, s, v: max };
}

function colorDistance(r1, g1, b1, r2, g2, b2) {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

// Estimasi warna latar belakang (background) dari tepi gambar (border strip)
function estimateBorderBackground(data, sW, sH) {
  const buckets = new Map();
  const margin = 4;

  for (let y = 0; y < sH; y++) {
    for (let x = 0; x < sW; x++) {
      if (x >= margin && x < sW - margin && y >= margin && y < sH - margin) continue;
      const idx = (y * sW + x) * 4;
      const r = data[idx], g = data[idx + 1], b = data[idx + 2];
      const qr = Math.round(r / 24) * 24;
      const qg = Math.round(g / 24) * 24;
      const qb = Math.round(b / 24) * 24;
      const key = `${qr},${qg},${qb}`;
      const existing = buckets.get(key) || { count: 0, rSum: 0, gSum: 0, bSum: 0 };
      existing.count++;
      existing.rSum += r;
      existing.gSum += g;
      existing.bSum += b;
      buckets.set(key, existing);
    }
  }

  // Ambil hingga 3 klaster warna latar belakang dominan
  const sorted = Array.from(buckets.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 3);

  const totalBorderPixels = (sW * sH) - ((sW - 2 * margin) * (sH - 2 * margin));
  return sorted
    .filter(c => c.count > totalBorderPixels * 0.08)
    .map(c => ({
      r: c.rSum / c.count,
      g: c.gSum / c.count,
      b: c.bSum / c.count
    }));
}

function isBackgroundPixel(r, g, b, bgColors) {
  for (const bg of bgColors) {
    if (colorDistance(r, g, b, bg.r, bg.g, bg.b) < 42) {
      return true;
    }
  }
  return false;
}

// Analisis statistik piksel di dalam bounding box tertentu
function analyzeBoxPixels(data, sW, sH, bx, by, bw, bh, bgColors) {
  const x1 = Math.max(0, Math.floor(bx));
  const y1 = Math.max(0, Math.floor(by));
  const x2 = Math.min(sW - 1, Math.floor(bx + bw));
  const y2 = Math.min(sH - 1, Math.floor(by + bh));

  let count = 0;
  let fgCount = 0;
  let redCount = 0, pinkCount = 0, blackCount = 0, greenCount = 0;
  let whiteCount = 0, blueCount = 0, colorfulCount = 0, greyMetallicCount = 0, coolTintCount = 0;
  let satSum = 0, valSum = 0, brownCount = 0;

  for (let y = y1; y <= y2; y++) {
    for (let x = x1; x <= x2; x++) {
      const idx = (y * sW + x) * 4;
      const r = data[idx], g = data[idx + 1], b = data[idx + 2];
      count++;

      if (isBackgroundPixel(r, g, b, bgColors)) continue;
      fgCount++;

      const { h, s, v } = rgbToHsv(r, g, b);
      satSum += s;
      valSum += v;

      if ((h < 18 || h > 342) && s > 0.45 && v > 0.25) redCount++;
      else if (h >= 290 && h <= 342 && s > 0.25 && v > 0.35) pinkCount++;
      else if (h >= 70 && h <= 165 && s > 0.25 && v > 0.18 && g > r * 1.15) greenCount++;
      else if (v < 0.20) blackCount++;
      else if (v > 0.73 && s < 0.14) whiteCount++;
      else if (h >= 185 && h <= 245 && s > 0.35) blueCount++;
      else if (s < 0.16 && v >= 0.32 && v <= 0.73) greyMetallicCount++;

      // cokelat/krem (kardus, kertas, kaca cokelat): hue 15-50, saturasi sedang, tidak gelap
      if (h >= 15 && h <= 50 && s >= 0.2 && s <= 0.75 && v >= 0.25 && v <= 0.9) brownCount++;
      if (b > r + 5) coolTintCount++;
      if (s > 0.45 && v > 0.30) colorfulCount++;
    }
  }

  const denom = Math.max(1, fgCount);
  const aspectRatio = bh / Math.max(1, bw);

  return {
    totalPixels: count,
    fgRatio: fgCount / Math.max(1, count),
    redRatio: redCount / denom,
    pinkRatio: pinkCount / denom,
    blackRatio: blackCount / denom,
    greenRatio: greenCount / denom,
    brownRatio: brownCount / denom,
    whiteRatio: whiteCount / denom,
    blueRatio: blueCount / denom,
    greyMetallicRatio: greyMetallicCount / denom,
    coolTintRatio: coolTintCount / denom,
    colorfulRatio: colorfulCount / denom,
    meanSat: satSum / denom,
    meanVal: valSum / denom,
    aspectRatio
  };
}

// YOLO kustom sudah memberi nama kelas proyek langsung; hanya COCO-SSD yang perlu dipetakan lewat fitur piksel
function mapDetectionClass(name, stats) {
  if (aiModelKind === "yolo") return PROPOSAL_CLASSES.some(c => c.id === name) ? name : null;
  return mapCocoToProposalClass(name, stats);
}

// Memetakan hasil deteksi COCO-SSD ke 6 kelas proposal menggunakan fitur piksel internal
function mapCocoToProposalClass(cocoClass, stats) {
  const cls = cocoClass.toLowerCase();

  // Abaikan objek latar belakang non-sampah
  const ignoredClasses = [
    "person", "dining table", "chair", "couch", "bed", "bench",
    "tv", "laptop", "keyboard", "mouse", "refrigerator", "sink",
    "toilet", "car", "truck", "motorcycle", "boat"
  ];
  if (ignoredClasses.includes(cls)) return null;

  // Logam sungguhan: abu-abu pekat, tanpa semburat dingin (plastik bening memantulkan latar sehingga bersemburat dingin)
  const looksMetal = stats.greyMetallicRatio > 0.65 && stats.blueRatio < 0.03 &&
    stats.coolTintRatio < 0.30 && stats.colorfulRatio < 0.20;

  // Botol terdeteksi oleh neural network
  if (cls === "bottle") {
    if (looksMetal && stats.aspectRatio < 2.2) return "kaleng_logam";
    // COCO hanya mengenali bentuk botol, bukan bahannya. Hindari menamai kaca sebagai plastik.
    if (stats.blueRatio > 0.06 || stats.coolTintRatio > 0.34 || hasClearLabeledBody(stats)) return "botol_plastik";
    // Kaca hanya bila warnanya khas botol kaca (hijau tua / cokelat tua) dan tanpa label putih berwarna:
    // >45% piksel hijau gelap, atau >60% cokelat dengan kecerahan rata-rata <0.55 (botol bir/kecap).
    if (stats.greenRatio > 0.45 && stats.meanVal < 0.6) return "kaca";
    if (stats.brownRatio > 0.6 && stats.meanVal < 0.55) return "kaca";
    return null;
  }

  // Gelas / cup: putih = styrofoam, logam pekat = kaleng; plastik hanya bila ada bukti;
  // mug keramik tebal dan gelas gelap solid bukan sampah yang dilacak.
  if (cls === "cup") {
    if (stats.whiteRatio > 0.55 && stats.meanSat < 0.15) return "styrofoam";
    if (looksMetal) return "kaleng_logam";
    // gelap solid: >50% piksel hitam atau kecerahan rata-rata <0.30
    if (stats.blackRatio > 0.5 || stats.meanVal < 0.30) return null;
    // plastik bening memantulkan latar -> semburat dingin >30%
    if (stats.coolTintRatio > 0.30) return "gelas_plastik";
    // mug keramik: hampir seluruh kotak terisi (fgRatio >0.92), tanpa semburat dingin
    if (stats.fgRatio > 0.92) return null;
    // gelas berwarna cerah: >=15% piksel mencolok, saturasi rata-rata >=0.25, kotak terisi 25-92%
    if (stats.colorfulRatio >= 0.15 && stats.meanSat >= 0.25 && stats.fgRatio >= 0.25) return "gelas_plastik";
    return null;
  }

  // Gelas kaca / piala
  if (cls === "wine glass") return "kaca";

  // Mangkuk / wadah makanan
  if (cls === "bowl") {
    if (stats.whiteRatio > 0.45 && stats.meanSat < 0.18) return "styrofoam";
    // putih/krem pucat (>25% putih, saturasi <0.25) atau kotak terisi padat (>70%)
    if ((stats.whiteRatio > 0.25 && stats.meanSat < 0.25 && stats.fgRatio > 0.3) || stats.fgRatio > 0.7) return "wadah_makanan";
    return null;
  }

  // Buku: kertas/kardus hanya bila dominan cokelat/krem polos (>50% cokelat, tidak mencolok, saturasi <0.6)
  if (cls === "book" && stats.brownRatio > 0.5 && stats.colorfulRatio < 0.35 && stats.meanSat < 0.6) return "kertas_kardus";

  // Tas / gumpalan plastik sering dikenali COCO-SSD sebagai handbag/backpack/suitcase
  if (cls === "handbag" && stats.fgRatio > 0.55 && stats.colorfulRatio > 0.25) return "kantong_plastik";

  // Organik / tanaman
  if (["banana", "apple", "orange", "broccoli", "carrot", "potted plant"].includes(cls)) {
    return "sampah_organik";
  }

  // Kemasan pipih / sachet (sering dikenali sebagai book / remote / cell phone / kite)
  return null;
}

// Hitung rasio overlap (irisan terhadap luas kotak kandidat)
function hasClearLabeledBody(stats) {
  return stats.whiteRatio > 0.16 && stats.colorfulRatio > 0.08 &&
    stats.colorfulRatio < 0.65 && stats.greyMetallicRatio < 0.35;
}

// Ukur pemanjangan komponen sepanjang sumbu utamanya, termasuk objek diagonal.
function isSlenderComponent(pixels, stride, scaleX, scaleY) {
  let xx = 0, yy = 0, xy = 0, meanX = 0, meanY = 0, count = 0;
  for (const pixel of pixels) {
    const x = (pixel % stride) / scaleX;
    const y = Math.floor(pixel / stride) / scaleY;
    const dx = x - meanX, dy = y - meanY;
    count++;
    meanX += dx / count;
    meanY += dy / count;
    xx += dx * (x - meanX);
    yy += dy * (y - meanY);
    xy += dx * (y - meanY);
  }
  const spread = Math.hypot(xx - yy, 2 * xy);
  return xx + yy + spread > 3.2 * (xx + yy - spread);
}

function boxOverlapRatio(boxA, boxB) {
  const x1 = Math.max(boxA.x, boxB.x);
  const y1 = Math.max(boxA.y, boxB.y);
  const x2 = Math.min(boxA.x + boxA.w, boxB.x + boxB.w);
  const y2 = Math.min(boxA.y + boxA.h, boxB.y + boxB.h);

  if (x2 <= x1 || y2 <= y1) return 0;
  const inter = (x2 - x1) * (y2 - y1);
  const minArea = Math.min(boxA.w * boxA.h, boxB.w * boxB.h);
  return inter / Math.max(1, minArea);
}

// Segmentasi objek foreground berbasis Connected Components (menangkap plastik/daun yang terlewat COCO-SSD)
function resemblesBanana(data, pixels, stride, left, top, width, height) {
  // Periksa warna dan kelengkungan garis tengah pada sumbu terpanjang.
  const horizontal = width >= height;
  const length = Math.max(width, height);
  const breadth = Math.min(width, height);
  const sums = [0, 0, 0];
  const counts = [0, 0, 0];
  let yellow = 0;
  for (const pixel of pixels) {
    const offset = pixel * 4;
    const { h, s, v } = rgbToHsv(data[offset], data[offset + 1], data[offset + 2]);
    if (h >= 36 && h <= 65 && s > 0.35 && v > 0.45) yellow++;
    const x = pixel % stride - left;
    const y = Math.floor(pixel / stride) - top;
    const bucket = Math.floor(3 * (horizontal ? x : y) / length);
    sums[bucket] += horizontal ? y : x;
    counts[bucket]++;
  }
  if (yellow < pixels.length * 0.58 || counts.includes(0)) return false;
  const [a, b, c] = sums.map((sum, i) => sum / counts[i]);
  return Math.abs(b - (a + c) / 2) > breadth * 0.10;
}

function classifyWasteShape(data, pixels, stride, left, top, width, height, stats) {
  const fill = pixels.length / (width * height);
  const upper = [0, 0, 0];
  let warm = 0;
  for (const pixel of pixels) {
    const x = (pixel % stride - left) / width;
    const y = (Math.floor(pixel / stride) - top) / height;
    if (y < 0.22) upper[Math.floor(x * 3)]++;
    const i = pixel * 4;
    const { h, s, v } = rgbToHsv(data[i], data[i + 1], data[i + 2]);
    if (h >= 32 && h <= 62 && s > 0.28 && v > 0.65) warm++;
  }
  // Dua pegangan terpisah di bagian atas dan badan kantong yang penuh.
  const smallerHandle = Math.min(upper[0], upper[2]);
  if (smallerHandle > pixels.length * 0.018 && upper[1] < smallerHandle * 0.35 &&
      fill > 0.60 && height > width * 0.8) return "kantong_plastik";
  // Daging buah terang dengan siluet memanjang atau tidak beraturan.
  if (warm > pixels.length * 0.55 && fill < 0.72 &&
      (width > height * 1.65 || height > width * 1.15)) return "sampah_organik";
  // Permukaan kaleng memiliki pantulan terang dan bagian gelap dengan sedikit warna pekat.
  if (stats.colorfulRatio < 0.09 && stats.whiteRatio > 0.06 &&
      stats.blackRatio > 0.015 && stats.greyMetallicRatio + stats.blackRatio > 0.10 &&
      stats.coolTintRatio < 0.30 && fill > 0.36) return "kaleng_logam";
  return null;
}

function detectForegroundBlobs(data, sW, sH, fullW, fullH, existingBoxes, bgColors) {
  const visited = new Uint8Array(sW * sH);
  const mask = new Uint8Array(sW * sH);

  const scaleX = sW / fullW;
  const scaleY = sH / fullH;

  // Tandai area yang bukan background dan belum tertutup oleh box COCO-SSD
  for (let y = 0; y < sH; y++) {
    for (let x = 0; x < sW; x++) {
      const idx = y * sW + x;
      const pIdx = idx * 4;
      const r = data[pIdx], g = data[pIdx + 1], b = data[pIdx + 2];

      if (isBackgroundPixel(r, g, b, bgColors)) continue;

      // Abaikan jeruji abu-abu tipis jika terlalu seragam
      let covered = false;
      for (const box of existingBoxes) {
        const bx1 = box.x * scaleX;
        const by1 = box.y * scaleY;
        const bx2 = (box.x + box.w) * scaleX;
        const by2 = (box.y + box.h) * scaleY;
        if (x >= bx1 && x <= bx2 && y >= by1 && y <= by2) {
          covered = true;
          break;
        }
      }
      if (!covered) {
        mask[idx] = 1;
      }
    }
  }

  // BFS Connected Components
  const blobs = [];
  const minBlobPixels = Math.max(24, Math.floor(sW * sH * 0.004));

  for (let y = 0; y < sH; y++) {
    for (let x = 0; x < sW; x++) {
      const startIdx = y * sW + x;
      if (mask[startIdx] === 0 || visited[startIdx] === 1) continue;

      const queue = [startIdx];
      visited[startIdx] = 1;
      let minX = x, maxX = x, minY = y, maxY = y;
      let pixelCount = 0;

      let head = 0;
      while (head < queue.length) {
        const curr = queue[head++];
        const cx = curr % sW;
        const cy = Math.floor(curr / sW);
        pixelCount++;

        if (cx < minX) minX = cx;
        if (cx > maxX) maxX = cx;
        if (cy < minY) minY = cy;
        if (cy > maxY) maxY = cy;

        // 8-connectivity (atau jarak 2 piksel agar gumpalan plastik yang berdekatan menyatu)
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            if (dx === 0 && dy === 0) continue;
            const nx = cx + dx;
            const ny = cy + dy;
            if (nx >= 0 && nx < sW && ny >= 0 && ny < sH) {
              const nIdx = ny * sW + nx;
              if (mask[nIdx] === 1 && visited[nIdx] === 0) {
                visited[nIdx] = 1;
                queue.push(nIdx);
              }
            }
          }
        }
      }

      if (pixelCount < minBlobPixels) continue;

      const bw = maxX - minX + 1;
      const bh = maxY - minY + 1;
      // Abaikan garis tepi/jeruji yang sangat tipis
      if (bw < 6 || bh < 6) continue;
      if (bw / bh > 6 || bh / bw > 6) continue;

      const stats = analyzeBoxPixels(data, sW, sH, minX, minY, bw, bh, bgColors);
      if (stats.fgRatio < 0.25) continue;

      // Klasifikasi blob berdasarkan fitur warna & bentuk nyata
      let classId = null;
      const isElongatedBottleShape = stats.aspectRatio >= 1.45 || stats.aspectRatio <= 0.72;
      const hasBottleTint = stats.blueRatio > 0.015 || stats.coolTintRatio > 0.25;

      const shapeClass = classifyWasteShape(data, queue, sW, minX, minY, bw, bh, stats);
      if (shapeClass) {
        classId = shapeClass;
      } else if (resemblesBanana(data, queue, sW, minX, minY, bw, bh)) {
        classId = "sampah_organik";
      } else if (!isElongatedBottleShape && stats.greenRatio > 0.45 && stats.fgRatio > 0.60 && stats.colorfulRatio < 0.30) {
        classId = "sampah_organik";
      } else if ((stats.redRatio > 0.45 || stats.pinkRatio > 0.45) && stats.fgRatio > 0.65) {
        classId = "kantong_plastik";
      } else if ((isElongatedBottleShape && hasBottleTint && stats.blueRatio > 0.06) ||
          (hasClearLabeledBody(stats) && isSlenderComponent(queue, sW, scaleX, scaleY))) {
        classId = "botol_plastik";
      }

      if (!classId) continue;

      const fullBox = {
        x: Math.round((minX / sW) * fullW),
        y: Math.round((minY / sH) * fullH),
        w: Math.round((bw / sW) * fullW),
        h: Math.round((bh / sH) * fullH),
        classId
      };

      // Cek agar tidak tumpang tindih dengan existingBoxes
      const isDuplicate = existingBoxes.some(eb => boxOverlapRatio(eb, fullBox) > 0.35);
      if (!isDuplicate) {
        blobs.push(fullBox);
      }
    }
  }

  return blobs;
}

// ==================== PROSES DETEKSI HYBRID UTAMA ====================

const ANALYZE_BTN_HTML = `<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="6 3 20 12 6 21 6 3"/></svg> Jalankan Deteksi &amp; Klasifikasi Sampah`;
const ANALYZE_LOADING_HTML = `<svg class="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg> Menjalankan Inferensi Neural Network &amp; CV...`;

// Ambang status tutupan (persen) dipakai bersama jalur foto dan kamera langsung
function statusFromPct(pct) {
  return pct >= 70 ? "BAHAYA" : pct >= 30 ? "WASPADA" : "NORMAL";
}

async function runAnalysis() {
  if (!currentImage) return;

  btnAnalyze.disabled = true;
  btnAnalyze.innerHTML = ANALYZE_LOADING_HTML;

  // Tunggu model AI selesai dimuat (maksimal 25 detik; model YOLO ~36 MB agar tidak macet)
  if (!aiModel && aiModelLoadPromise) {
    try {
      await Promise.race([
        aiModelLoadPromise,
        new Promise(resolve => setTimeout(resolve, 25000))
      ]);
    } catch (_) {}
  }

  try {
    imgOriginal.src = currentImage.src;

    const w = currentImage.naturalWidth || currentImage.width;
    const h = currentImage.naturalHeight || currentImage.height;
    canvasAnnotated.width = w;
    canvasAnnotated.height = h;
    const ctx = canvasAnnotated.getContext("2d");
    ctx.drawImage(currentImage, 0, 0, w, h);

    // Siapkan canvas downscaled untuk analisis piksel & background
    const sW = 320;
    const sH = 240;
    const sampleCanvas = document.createElement("canvas");
    sampleCanvas.width = sW;
    sampleCanvas.height = sH;
    const sCtx = sampleCanvas.getContext("2d");
    sCtx.drawImage(currentImage, 0, 0, sW, sH);
    const imgData = sCtx.getImageData(0, 0, sW, sH).data;

    // 1. Estimasi warna latar belakang dari tepi citra (mencegah background putih jadi styrofoam!)
    const bgColors = estimateBorderBackground(imgData, sW, sH);

    let finalDetections = [];

    // 2. Jalankan Deteksi Neural Network (COCO-SSD)
    if (aiModel) {
      const predictions = await aiModel.detect(currentImage, 20, 0.28);

      for (const pred of predictions) {
        const [bx, by, bw, bh] = pred.bbox;
        const stats = analyzeBoxPixels(
          imgData,
          sW,
          sH,
          (bx / w) * sW,
          (by / h) * sH,
          (bw / w) * sW,
          (bh / h) * sH,
          bgColors
        );

        const mappedClass = mapDetectionClass(pred.class, stats);
        if (!mappedClass) continue;

        const candidate = {
          x: Math.max(2, Math.round(bx)),
          y: Math.max(2, Math.round(by)),
          w: Math.min(w - 4, Math.round(bw)),
          h: Math.min(h - 4, Math.round(bh)),
          classId: mappedClass
        };

        // Deduplikasi NMS sederhana untuk deteksi dari Neural Network
        const duplicate = finalDetections.some(
          d => d.classId === candidate.classId && boxOverlapRatio(d, candidate) > 0.55
        );
        if (!duplicate) {
          finalDetections.push(candidate);
        }
      }
    }

    // 3. Jalankan Segmentasi Blob Foreground untuk menangkap objek lain (plastik kresek/daun) yang terlewat
    const blobDetections = detectForegroundBlobs(imgData, sW, sH, w, h, finalDetections, bgColors);
    finalDetections = finalDetections.concat(blobDetections);

    // 4. Hitung Statistik & Gambar Bounding Box
    const classCounts = {};
    PROPOSAL_CLASSES.forEach(c => classCounts[c.id] = 0);

    let orgAreaAcc = 0;
    let inorgAreaAcc = 0;

    for (const det of finalDetections) {
      const cls = PROPOSAL_CLASSES.find(c => c.id === det.classId);
      if (!cls) continue;

      classCounts[cls.id]++;
      const { x, y, w: bw, h: bh } = det;
      const label = cls.name;

      // Gambar kotak anotasi
      ctx.fillStyle = cls.rgba;
      ctx.fillRect(x, y, bw, bh);
      ctx.strokeStyle = cls.color;
      ctx.lineWidth = Math.max(2, Math.round(Math.min(w, h) * 0.005));
      ctx.strokeRect(x, y, bw, bh);

      // Gambar label dengan posisi cerdas agar tidak terpotong tepi gambar
      const fontSize = Math.max(11, Math.min(16, Math.round(w * 0.022)));
      ctx.font = `bold ${fontSize}px sans-serif`;
      const textWidth = ctx.measureText(label).width + 12;
      const labelH = fontSize + 10;

      const labelX = Math.max(2, Math.min(w - textWidth - 2, x));
      const labelY = y >= labelH + 2 ? y - labelH : y + 2;

      ctx.fillStyle = cls.color;
      ctx.fillRect(labelX, labelY, textWidth, labelH);
      ctx.fillStyle = "#ffffff";
      ctx.fillText(label, labelX + 6, labelY + fontSize + 1);

      const area = bw * bh;
      if (cls.category === "organik") {
        orgAreaAcc += area;
      } else {
        inorgAreaAcc += area;
      }
    }

    // Kalkulasi Rasio Luas Tutupan Saringan
    const totalImgArea = w * h;
    const orgPct = Math.min(100, Math.round((orgAreaAcc / totalImgArea) * 100 * 10) / 10);
    const inorgPct = Math.min(100, Math.round((inorgAreaAcc / totalImgArea) * 100 * 10) / 10);
    const totalPct = Math.min(100, Math.round((orgPct + inorgPct) * 10) / 10);

    const status = statusFromPct(totalPct);

    const totalOrgCount = classCounts["sampah_organik"] || 0;
    const totalInorgCount = finalDetections.length - totalOrgCount;

    lastAnalysisResult = {
      filename: currentFileName,
      organicPct: orgPct,
      inorganicPct: inorgPct,
      totalPct: totalPct,
      organicCount: totalOrgCount,
      inorganicCount: totalInorgCount,
      classCounts: classCounts,
      status: status,
      timestamp: new Date().toLocaleString("id-ID")
    };

    renderResults(lastAnalysisResult);

    btnAnalyze.disabled = false;
    btnAnalyze.innerHTML = ANALYZE_BTN_HTML;
    resultsSection.classList.remove("hidden");
    resultsSection.scrollIntoView({ behavior: "smooth" });
  } catch (error) {
    console.error("Kesalahan saat menganalisis citra:", error);
    alert("Terjadi kesalahan saat menganalisis citra. Silakan coba lagi.");
    btnAnalyze.disabled = false;
    btnAnalyze.innerHTML = ANALYZE_BTN_HTML;
  }
}

function renderResults(res) {
  metricOrganic.textContent = `${res.organicPct}%`;
  countOrganic.textContent = `${res.organicCount} objek`;
  metricInorganic.textContent = `${res.inorganicPct}%`;
  countInorganic.textContent = `${res.inorganicCount} objek`;
  metricTotal.textContent = `${res.totalPct}%`;
  progressText.textContent = `${res.totalPct}%`;
  progressBar.style.width = `${res.totalPct}%`;

  // Status Banner Styling (Semantic Board Palette)
  statusBanner.className = "p-4 rounded-2xl border flex items-center gap-3.5";
  if (res.status === "NORMAL") {
    statusBanner.classList.add("bg-[#DFF8D3]", "border-[#46C81E]/30", "text-[#14532D]");
    statusIcon.innerHTML = `<svg class="w-6 h-6 text-[#1D7A22]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/></svg>`;
    statusTitle.textContent = `STATUS: NORMAL (Aliran Sungai Bersih - ${res.totalPct}% Tutupan)`;
    statusDesc.textContent = "Kapasitas saringan air masih optimal. Aliran air berjalan lancar tanpa hambatan.";
    progressBar.className = "h-full rounded-full transition-all duration-700 bg-[#46C81E]";
  } else if (res.status === "WASPADA") {
    statusBanner.classList.add("bg-[#FFF0C2]", "border-[#F59E0B]/30", "text-[#78350F]");
    statusIcon.innerHTML = `<svg class="w-6 h-6 text-[#D97706]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>`;
    statusTitle.textContent = `STATUS: WASPADA (Sampah Mulai Menumpuk - ${res.totalPct}% Tutupan)`;
    statusDesc.textContent = "Timbunan sampah terdeteksi signifikan pada saringan. Disarankan memantau pintu air.";
    progressBar.className = "h-full rounded-full transition-all duration-700 bg-[#F59E0B]";
  } else {
    statusBanner.classList.add("bg-[#FDE1D7]", "border-[#EF4444]/30", "text-[#7F1D1D]");
    statusIcon.innerHTML = `<svg class="w-6 h-6 text-[#B91C1C]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="7.86 2 16.14 2 22 7.86 22 16.14 16.14 22 7.86 22 2 16.14 2 7.86 7.86 2"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/></svg>`;
    statusTitle.textContent = `STATUS: BAHAYA (Penyumbatan Kritis - ${res.totalPct}% Tutupan)`;
    statusDesc.textContent = "Timbunan sampah melebihi ambang batas! Berpotensi memicu luapan air. Segera lakukan pembersihan!";
    progressBar.className = "h-full rounded-full transition-all duration-700 bg-[#EF4444]";
  }

  // Render Breakdown Pills
  classBreakdownContainer.innerHTML = PROPOSAL_CLASSES.map(cls => {
    const count = res.classCounts[cls.id] || 0;
    const opacity = count > 0 ? "opacity-100 shadow-sm" : "opacity-45";
    return `
      <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border bg-white ${opacity}" style="border-color: ${cls.color}40; color: ${cls.color}">
        <span class="w-2 h-2 rounded-full" style="background-color: ${cls.color}"></span>
        <span>${cls.name}:</span>
        <strong class="font-extrabold text-slate-900">${count}</strong>
      </span>
    `;
  }).join("");
}

function saveCurrentLog() {
  if (!lastAnalysisResult) return;

  const note = noteInput.value.trim() || "Pengujian lapangan rutin";
  const newEntry = {
    id: Date.now(),
    ...lastAnalysisResult,
    note: note
  };

  const logs = getStoredLogs();
  logs.unshift(newEntry);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(logs));

  noteInput.value = "";
  alert("Hasil deteksi citra berhasil disimpan ke riwayat!");
  loadLogs();
}

function getStoredLogs() {
  const data = localStorage.getItem(STORAGE_KEY);
  return data ? JSON.parse(data) : [];
}

function loadLogs() {
  const logs = getStoredLogs();
  updateSummaryStats(logs);

  if (logs.length === 0) {
    logsTableBody.innerHTML = `
      <tr>
        <td colspan="9" class="py-8 text-center text-slate-400">
          Belum ada data pengujian tersimpan. Lakukan deteksi citra di atas untuk menambahkan data.
        </td>
      </tr>
    `;
    return;
  }

  logsTableBody.innerHTML = logs.map((log) => {
    let badgeClass = "bg-[#DFF8D3] text-[#1D7A22] border-[#46C81E]/30";
    if (log.status === "WASPADA") badgeClass = "bg-[#FFF0C2] text-[#92400E] border-[#F59E0B]/30";
    if (log.status === "BAHAYA") badgeClass = "bg-[#FDE1D7] text-[#B91C1C] border-[#EF4444]/30";

    const classPills = log.classCounts ? Object.entries(log.classCounts)
      .filter(([_, v]) => v > 0)
      .map(([k, v]) => `<span class="text-[10px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-medium mr-1">${k}:${v}</span>`)
      .join("") : "-";

    return `
      <tr class="hover:bg-slate-50/80 transition">
        <td class="py-3 px-4 font-mono text-slate-500 text-xs">${log.timestamp}</td>
        <td class="py-3 px-4 font-semibold text-slate-800 truncate max-w-[130px]">${log.filename}</td>
        <td class="py-3 px-4 text-[#1D7A22] font-semibold">${log.organicPct}% <span class="text-[10px] text-slate-400">(${log.organicCount})</span></td>
        <td class="py-3 px-4 text-[#B91C1C] font-semibold">${log.inorganicPct}% <span class="text-[10px] text-slate-400">(${log.inorganicCount})</span></td>
        <td class="py-3 px-4 font-extrabold text-slate-900">${log.totalPct}%</td>
        <td class="py-3 px-4">
          <span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${badgeClass}">
            ${log.status}
          </span>
        </td>
        <td class="py-3 px-4 max-w-[200px] truncate">${classPills}</td>
        <td class="py-3 px-4 text-slate-500 text-xs max-w-[140px] truncate">${log.note || "-"}</td>
        <td class="py-3 px-4 text-center">
          <button onclick="deleteLogItem(${log.id})" class="p-1.5 rounded-lg hover:bg-[#FDE1D7] text-[#B91C1C] transition inline-flex items-center justify-center" title="Hapus Log">
            <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
          </button>
        </td>
      </tr>
    `;
  }).join("");
}

window.deleteLogItem = function(id) {
  let logs = getStoredLogs();
  logs = logs.filter(item => item.id !== id);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(logs));
  loadLogs();
};

function updateSummaryStats(logs) {
  statTotalLogs.textContent = `${logs.length} kali`;
  if (logs.length > 0) {
    const avg = logs.reduce((sum, item) => sum + item.totalPct, 0) / logs.length;
    statAvgCoverage.textContent = `${avg.toFixed(1)}%`;
    const dangerCount = logs.filter(item => item.status === "BAHAYA").length;
    statDangerCount.textContent = `${dangerCount} kali`;
    statLastCheck.textContent = logs[0].timestamp;
  } else {
    statAvgCoverage.textContent = "0%";
    statDangerCount.textContent = "0 kali";
    statLastCheck.textContent = "-";
  }
}

function exportCSV() {
  const logs = getStoredLogs();
  if (logs.length === 0) {
    alert("Belum ada data untuk diekspor!");
    return;
  }

  const headers = [
    "Waktu", "Nama Citra", "Organik (%)", "Jumlah Organik", "Anorganik (%)", "Jumlah Anorganik", 
    "Total Tutupan (%)", "Status", "botol_plastik", "kantong_plastik", "styrofoam", 
    "kaleng_logam", "sampah_organik", "kemasan_sachet",
    "gelas_plastik", "kaca", "kertas_kardus", "wadah_makanan", "Catatan"
  ];

  const rows = logs.map(l => {
    const cc = l.classCounts || {};
    return [
      `"${l.timestamp}"`,
      `"${l.filename}"`,
      l.organicPct,
      l.organicCount,
      l.inorganicPct,
      l.inorganicCount,
      l.totalPct,
      `"${l.status}"`,
      cc["botol_plastik"] || 0,
      cc["kantong_plastik"] || 0,
      cc["styrofoam"] || 0,
      cc["kaleng_logam"] || 0,
      cc["sampah_organik"] || 0,
      cc["kemasan_sachet"] || 0,
      cc["gelas_plastik"] || 0,
      cc["kaca"] || 0,
      cc["kertas_kardus"] || 0,
      cc["wadah_makanan"] || 0,
      `"${l.note || ''}"`
    ];
  });

  const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map(e => e.join(","))].join("\n");
  const encodedUri = encodeURI(csvContent);
  const link = document.createElement("a");
  link.setAttribute("href", encodedUri);
  link.setAttribute("download", `riwayat_trashrack_proposal_${Date.now()}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

// ===== Kamera langsung (getUserMedia + COCO-SSD, semua di browser) =====
let liveStream = null;
let liveRunning = false;
let liveStarting = false;
let liveSession = 0;
let liveTracks = [];
const LIVE_INTERVAL_MS = 125; // ~8 FPS
const LIVE_VISIBLE_MS = 400;
const LIVE_DROP_MS = 1500;

function boxIou(a, b) {
  const iw = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const ih = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  if (iw <= 0 || ih <= 0) return 0;
  const inter = iw * ih;
  return inter / (a.w * a.h + b.w * b.h - inter);
}

// Luas gabungan (union) box dalam persen frame, lewat mask grid kasar 64x48
function unionCoveragePct(boxes, w, h) {
  const gW = 64, gH = 48;
  const mask = new Uint8Array(gW * gH);
  for (const b of boxes) {
    const x1 = Math.max(0, Math.floor((b.x / w) * gW)), x2 = Math.min(gW, Math.ceil(((b.x + b.w) / w) * gW));
    const y1 = Math.max(0, Math.floor((b.y / h) * gH)), y2 = Math.min(gH, Math.ceil(((b.y + b.h) / h) * gH));
    for (let y = y1; y < y2; y++) for (let x = x1; x < x2; x++) mask[y * gW + x] = 1;
  }
  let n = 0;
  for (let i = 0; i < mask.length; i++) n += mask[i];
  return Math.round((n / mask.length) * 1000) / 10;
}

function setLiveStatus(text) {
  const status = document.getElementById("liveStatus");
  status.textContent = text;
  status.classList.remove("hidden");
}

async function toggleCamera() {
  // klik saat memulai = batal; stopCamera menaikkan sesi sehingga start yang tertunda jadi usang
  if (liveStarting || liveRunning) return stopCamera();
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    setLiveStatus("Browser ini tidak mendukung akses kamera (butuh HTTPS).");
    return;
  }
  const btn = document.getElementById("btnCamera");
  const video = document.getElementById("liveVideo");
  const session = ++liveSession;
  const stale = () => session !== liveSession;
  liveStarting = true;
  btn.textContent = "Batal";
  setLiveStatus("Meminta izin kamera...");
  prepareAIModel(); // muat model paralel dengan izin kamera
  let stream = null;
  const fail = (msg) => {
    if (stream) stream.getTracks().forEach(t => t.stop());
    stopCamera(true);
    setLiveStatus(msg);
  };
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment", width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
  } catch (err) {
    if (stale()) return;
    return fail(err.name === "NotAllowedError" ? "Izin kamera ditolak. Izinkan kamera di pengaturan situs." : `Kamera tidak bisa dibuka: ${err.name}`);
  }
  if (stale()) { stream.getTracks().forEach(t => t.stop()); return; }
  setLiveStatus("Memuat model AI...");
  try { await aiModelLoadPromise; } catch (err) { /* ditangani lewat cek aiModel */ }
  if (stale()) { stream.getTracks().forEach(t => t.stop()); return; }
  if (!aiModel) {
    aiModelLoadPromise = null; // klik berikutnya mencoba memuat ulang
    return fail("Model AI gagal dimuat. Periksa koneksi internet.");
  }
  liveStream = stream;
  video.srcObject = stream;
  document.getElementById("liveBox").classList.remove("hidden");
  stream.getTracks().forEach(t => t.addEventListener("ended", () => {
    if (stale()) return;
    stopCamera(true);
    setLiveStatus("Kamera terputus.");
  }));
  try {
    await video.play();
  } catch (err) {
    if (stale()) { stream.getTracks().forEach(t => t.stop()); return; }
    return fail(`Video tidak bisa diputar: ${err.name || err}`);
  }
  if (stale()) { stream.getTracks().forEach(t => t.stop()); return; }
  liveStarting = false;
  liveRunning = true;
  btn.textContent = "Matikan Kamera";
  liveLoop(session);
}

function stopCamera(keepStatus) {
  liveSession++; // batalkan start tertunda dan hentikan loop lama
  liveRunning = false;
  liveStarting = false;
  liveTracks = [];
  if (liveStream) liveStream.getTracks().forEach(t => t.stop());
  liveStream = null;
  document.getElementById("liveVideo").srcObject = null;
  document.getElementById("liveBox").classList.add("hidden");
  document.getElementById("btnCamera").textContent = "Aktifkan Kamera";
  if (!keepStatus) document.getElementById("liveStatus").classList.add("hidden");
}

let liveFpsEma = 0;
document.addEventListener("visibilitychange", () => { liveFpsEma = 0; });

async function liveLoop(session) {
  const video = document.getElementById("liveVideo");
  const canvas = document.getElementById("liveCanvas");
  const ctx = canvas.getContext("2d");
  const sW = 320, sH = 240;
  const sample = document.createElement("canvas");
  sample.width = sW; sample.height = sH;
  const sCtx = sample.getContext("2d", { willReadFrequently: true });
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  let last = performance.now();
  liveFpsEma = 0;

  while (liveRunning && session === liveSession) {
    if (document.hidden) { await sleep(500); last = performance.now(); continue; } // jeda saat tab tersembunyi
    const t0 = performance.now();
    const w = video.videoWidth, h = video.videoHeight;
    if (!w || !h) { await sleep(100); continue; }
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    try {
      sCtx.drawImage(video, 0, 0, sW, sH);
      const imgData = sCtx.getImageData(0, 0, sW, sH).data;
      const bgColors = estimateBorderBackground(imgData, sW, sH);
      const preds = await aiModel.detect(video, 20, 0.2);
      if (!liveRunning || session !== liveSession) return;
      const nowMs = performance.now();
      // hanya prediksi dengan kelas valid yang boleh menyentuh track
      const cands = [];
      for (const p of preds) {
        const [bx, by, bw, bh] = p.bbox;
        const stats = analyzeBoxPixels(imgData, sW, sH, (bx / w) * sW, (by / h) * sH, (bw / w) * sW, (bh / h) * sH, bgColors);
        const classId = mapDetectionClass(p.class, stats);
        if (classId) cands.push({ box: { x: bx, y: by, w: bw, h: bh }, classId, score: p.score });
      }
      // pasangan track-prediksi berdasarkan IoU menurun (satu-satu)
      const pairs = [];
      liveTracks.forEach((t, ti) => cands.forEach((c, ci) => {
        const v = boxIou(t, c.box);
        if (v >= 0.3) pairs.push({ ti, ci, v });
      }));
      pairs.sort((a, b) => b.v - a.v);
      const usedT = new Set(), usedC = new Set();
      for (const { ti, ci } of pairs) {
        if (usedT.has(ti) || usedC.has(ci)) continue;
        usedT.add(ti); usedC.add(ci);
        const t = liveTracks[ti], c = cands[ci];
        for (const k of ["x", "y", "w", "h"]) t[k] = t[k] * 0.5 + c.box[k] * 0.5;
        t.seen = nowMs; t.hits++; t.classId = c.classId;
      }
      cands.forEach((c, ci) => {
        if (!usedC.has(ci) && c.score >= 0.28) liveTracks.push({ ...c.box, classId: c.classId, seen: nowMs, hits: 1 });
      });
      liveTracks = liveTracks.filter(t => nowMs - t.seen < LIVE_DROP_MS);
      const dets = liveTracks.filter(t => t.hits >= 2 && nowMs - t.seen <= LIVE_VISIBLE_MS);
      ctx.clearRect(0, 0, w, h);
      ctx.lineWidth = 3;
      ctx.font = "bold 14px sans-serif";
      for (const d of dets) {
        const cls = PROPOSAL_CLASSES.find(c => c.id === d.classId);
        ctx.strokeStyle = cls.color;
        ctx.strokeRect(d.x, d.y, d.w, d.h);
        const tw = ctx.measureText(cls.name).width + 10;
        const ly = d.y >= 22 ? d.y - 22 : d.y + 2;
        ctx.fillStyle = cls.color;
        ctx.fillRect(d.x, ly, tw, 20);
        ctx.fillStyle = "#fff";
        ctx.fillText(cls.name, d.x + 5, ly + 15);
      }
      const pct = unionCoveragePct(dets, w, h);
      const now = performance.now();
      const inst = 1000 / Math.max(1, now - last);
      liveFpsEma = liveFpsEma ? liveFpsEma * 0.8 + inst * 0.2 : inst;
      last = now;
      setLiveStatus(`${statusFromPct(pct)} | tutupan ${pct}% | ${dets.length} objek | ${liveFpsEma.toFixed(1)} FPS`);
    } catch (err) {
      console.warn("Loop kamera:", err);
      await sleep(500);
    }
    await sleep(Math.max(0, LIVE_INTERVAL_MS - (performance.now() - t0)));
  }
}
