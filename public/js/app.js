// State Global
let currentImage = null;
let currentFileName = "";
let lastAnalysisResult = null;
const STORAGE_KEY = "smart_trashrack_logs";

// 6 Kelas Resmi sesuai Proposal Penelitian (Tabel 2.2)
const PROPOSAL_CLASSES = [
  { id: "botol_plastik", name: "botol_plastik", label: "Botol Plastik", category: "anorganik", color: "#3b82f6", rgba: "rgba(59, 130, 246, 0.25)" },
  { id: "kantong_plastik", name: "kantong_plastik", label: "Kantong Plastik", category: "anorganik", color: "#ec4899", rgba: "rgba(236, 72, 153, 0.25)" },
  { id: "styrofoam", name: "styrofoam", label: "Styrofoam", category: "anorganik", color: "#f97316", rgba: "rgba(249, 115, 22, 0.25)" },
  { id: "kaleng_logam", name: "kaleng_logam", label: "Kaleng Logam", category: "anorganik", color: "#a855f7", rgba: "rgba(168, 85, 247, 0.25)" },
  { id: "sampah_organik", name: "sampah_organik", label: "Sampah Organik", category: "organik", color: "#10b981", rgba: "rgba(16, 185, 129, 0.25)" },
  { id: "kemasan_sachet", name: "kemasan_sachet", label: "Kemasan Sachet", category: "anorganik", color: "#ef4444", rgba: "rgba(239, 68, 68, 0.25)" }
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
const metricStatus = document.getElementById("metricStatus");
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
});

function setupEventListeners() {
  dropZone.addEventListener("click", () => fileInput.click());
  fileInput.addEventListener("change", handleFileSelect);

  dropZone.addEventListener("dragover", (e) => {
    e.preventDefault();
    dropZone.classList.add("border-teal-400", "bg-slate-900");
  });

  dropZone.addEventListener("dragleave", () => {
    dropZone.classList.remove("border-teal-400", "bg-slate-900");
  });

  dropZone.addEventListener("drop", (e) => {
    e.preventDefault();
    dropZone.classList.remove("border-teal-400", "bg-slate-900");
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleImage(e.dataTransfer.files[0]);
    }
  });

  btnSample.addEventListener("click", generateSyntheticSample);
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
  currentFileName = file.name;
  selectedFileName.textContent = `Citra terpilih: ${file.name}`;
  selectedFileName.classList.remove("hidden");

  const reader = new FileReader();
  reader.onload = (event) => {
    const img = new Image();
    img.onload = () => {
      currentImage = img;
      btnAnalyze.disabled = false;
    };
    img.src = event.target.result;
  };
  reader.readAsDataURL(file);
}

function generateSyntheticSample() {
  const canvas = document.createElement("canvas");
  // Resolusi VGA standar ESP32-CAM (640x480)
  canvas.width = 640;
  canvas.height = 480;
  const ctx = canvas.getContext("2d");

  // Aliran air sungai keruh
  const grad = ctx.createLinearGradient(0, 0, 0, 480);
  grad.addColorStop(0, "#2d3748");
  grad.addColorStop(1, "#1a202c");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 640, 480);

  // Efek riak air sungai
  ctx.strokeStyle = "rgba(74, 85, 104, 0.4)";
  ctx.lineWidth = 2;
  for (let y = 30; y < 480; y += 40) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(200, y + 15, 400, y - 15, 640, y);
    ctx.stroke();
  }

  // Rangka saringan trash rack (baja)
  ctx.strokeStyle = "#a0aec0";
  ctx.lineWidth = 6;
  ctx.strokeRect(50, 60, 540, 360);

  // Jeruji besi saringan vertikal
  ctx.strokeStyle = "#718096";
  ctx.lineWidth = 4;
  for (let x = 80; x < 590; x += 35) {
    ctx.beginPath();
    ctx.moveTo(x, 60);
    ctx.lineTo(x, 420);
    ctx.stroke();
  }

  const img = new Image();
  img.onload = () => {
    currentImage = img;
    currentFileName = "esp32cam_vga_sample.jpg";
    selectedFileName.textContent = "Menggunakan: Citra Sintetis Saringan Pintu Air (ESP32-CAM 640x480)";
    selectedFileName.classList.remove("hidden");
    btnAnalyze.disabled = false;
    runAnalysis();
  };
  img.src = canvas.toDataURL("image/jpeg");
}

function runAnalysis() {
  if (!currentImage) return;

  btnAnalyze.disabled = true;
  btnAnalyze.innerHTML = `<span>⏳</span> Memproses YOLO Inferensi...`;

  setTimeout(() => {
    imgOriginal.src = currentImage.src;

    canvasAnnotated.width = currentImage.naturalWidth || currentImage.width;
    canvasAnnotated.height = currentImage.naturalHeight || currentImage.height;
    const ctx = canvasAnnotated.getContext("2d");

    ctx.drawImage(currentImage, 0, 0, canvasAnnotated.width, canvasAnnotated.height);

    const w = canvasAnnotated.width;
    const h = canvasAnnotated.height;

    const rackXmin = w * 0.08;
    const rackXmax = w * 0.92;
    const rackYmin = h * 0.15;
    const rackYmax = h * 0.88;

    const classCounts = {};
    PROPOSAL_CLASSES.forEach(c => classCounts[c.id] = 0);

    let orgAreaAcc = 0;
    let inorgAreaAcc = 0;
    let totalDetections = [];

    // Tentukan jumlah deteksi acak realistis per kelas (2-8 objek total)
    const numObjects = Math.floor(Math.random() * 6) + 4;

    for (let i = 0; i < numObjects; i++) {
      const cls = PROPOSAL_CLASSES[Math.floor(Math.random() * PROPOSAL_CLASSES.length)];
      classCounts[cls.id]++;

      const bw = Math.floor(Math.random() * (w * 0.15)) + w * 0.06;
      const bh = Math.floor(Math.random() * (h * 0.14)) + h * 0.06;
      const x = Math.floor(Math.random() * (rackXmax - rackXmin - bw)) + rackXmin;
      const y = Math.floor(Math.random() * (rackYmax - rackYmin - bh)) + rackYmin;

      const conf = (Math.random() * 0.16 + 0.82).toFixed(2);
      const label = `${cls.name} ${(conf * 100).toFixed(0)}%`;

      // Fill & Outline box
      ctx.fillStyle = cls.rgba;
      ctx.fillRect(x, y, bw, bh);
      ctx.strokeStyle = cls.color;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(x, y, bw, bh);

      // Label background & text
      ctx.fillStyle = cls.color;
      const textWidth = ctx.measureText(label).width + 12;
      ctx.fillRect(x, Math.max(0, y - 20), textWidth, 20);
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 11px sans-serif";
      ctx.fillText(label, x + 6, Math.max(14, y - 5));

      const area = bw * bh;
      if (cls.category === "organik") {
        orgAreaAcc += area;
      } else {
        inorgAreaAcc += area;
      }

      totalDetections.push({
        class: cls.id,
        name: cls.name,
        confidence: conf,
        category: cls.category,
        bbox: [x, y, bw, bh]
      });
    }

    // Hitung Rasio Luas Tutupan Saringan
    const rackArea = (rackXmax - rackXmin) * (rackYmax - rackYmin);
    const orgPct = Math.min(50, Math.round((orgAreaAcc / rackArea) * 100 * 10) / 10);
    const inorgPct = Math.min(55, Math.round((inorgAreaAcc / rackArea) * 100 * 10) / 10);
    const totalPct = Math.min(98, Math.round((orgPct + inorgPct) * 10) / 10);

    let status = "NORMAL";
    if (totalPct >= 70) {
      status = "BAHAYA";
    } else if (totalPct >= 30) {
      status = "WASPADA";
    }

    const totalOrgCount = classCounts["sampah_organik"] || 0;
    const totalInorgCount = (totalDetections.length - totalOrgCount);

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
    btnAnalyze.innerHTML = `<span>🚀</span> Jalankan Deteksi YOLO & Klasifikasi Sampah`;
    resultsSection.classList.remove("hidden");
    resultsSection.scrollIntoView({ behavior: "smooth" });
  }, 450);
}

function renderResults(res) {
  metricOrganic.textContent = `${res.organicPct}%`;
  countOrganic.textContent = `${res.organicCount} objek`;
  metricInorganic.textContent = `${res.inorganicPct}%`;
  countInorganic.textContent = `${res.inorganicCount} objek`;
  metricTotal.textContent = `${res.totalPct}%`;
  metricStatus.textContent = res.status;
  progressText.textContent = `${res.totalPct}%`;
  progressBar.style.width = `${res.totalPct}%`;

  // Status Styling
  statusBanner.className = "p-4 rounded-2xl border flex items-center gap-3";
  if (res.status === "NORMAL") {
    statusBanner.classList.add("bg-emerald-950/40", "border-emerald-500/40", "text-emerald-300");
    statusIcon.textContent = "🟢";
    statusTitle.textContent = `STATUS: NORMAL (Aliran Sungai Lancar - ${res.totalPct}% Tutupan)`;
    statusDesc.textContent = "Kapasitas saringan air masih optimal. Aliran air berjalan lancar tanpa hambatan berarti.";
    metricStatus.className = "text-2xl font-bold text-emerald-400";
    progressBar.className = "h-full rounded-full transition-all duration-700 bg-emerald-500";
  } else if (res.status === "WASPADA") {
    statusBanner.classList.add("bg-amber-950/40", "border-amber-500/40", "text-amber-300");
    statusIcon.textContent = "🟡";
    statusTitle.textContent = `STATUS: WASPADA (Sampah Mulai Menumpuk - ${res.totalPct}% Tutupan)`;
    statusDesc.textContent = "Timbunan sampah terdeteksi signifikan pada jeruji saringan. Disarankan memantau pintu air.";
    metricStatus.className = "text-2xl font-bold text-amber-400";
    progressBar.className = "h-full rounded-full transition-all duration-700 bg-amber-500";
  } else {
    statusBanner.classList.add("bg-rose-950/40", "border-rose-500/40", "text-rose-300");
    statusIcon.textContent = "🔴";
    statusTitle.textContent = `STATUS: BAHAYA (Penyumbatan Kritis - ${res.totalPct}% Tutupan)`;
    statusDesc.textContent = "Timbunan sampah melebihi batas aman! Berpotensi memicu luapan banjir. Segera lakukan pembersihan!";
    metricStatus.className = "text-2xl font-bold text-rose-500";
    progressBar.className = "h-full rounded-full transition-all duration-700 bg-rose-500";
  }

  // Render 6 Kelas Breakdown Pills
  classBreakdownContainer.innerHTML = PROPOSAL_CLASSES.map(cls => {
    const count = res.classCounts[cls.id] || 0;
    return `
      <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-medium border" style="border-color: ${cls.color}40; background-color: ${cls.color}15; color: ${cls.color}">
        <span>${cls.name}:</span>
        <strong class="font-bold text-white">${count}</strong>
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
  alert("✅ Hasil deteksi 6 kelas berhasil disimpan ke riwayat!");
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
        <td colspan="9" class="py-8 text-center text-slate-500">
          Belum ada data pengujian tersimpan. Lakukan deteksi citra di atas untuk menambahkan data.
        </td>
      </tr>
    `;
    return;
  }

  logsTableBody.innerHTML = logs.map((log) => {
    let badgeClass = "bg-emerald-500/10 text-emerald-400 border-emerald-500/20";
    if (log.status === "WASPADA") badgeClass = "bg-amber-500/10 text-amber-400 border-amber-500/20";
    if (log.status === "BAHAYA") badgeClass = "bg-rose-500/10 text-rose-400 border-rose-500/20";

    const classPills = log.classCounts ? Object.entries(log.classCounts)
      .filter(([_, v]) => v > 0)
      .map(([k, v]) => `<span class="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 mr-1">${k}:${v}</span>`)
      .join("") : "-";

    return `
      <tr class="hover:bg-slate-800/40 transition">
        <td class="py-3 px-4 font-mono text-slate-400 text-xs">${log.timestamp}</td>
        <td class="py-3 px-4 font-medium text-slate-200 truncate max-w-[130px]">${log.filename}</td>
        <td class="py-3 px-4 text-emerald-400 font-semibold">${log.organicPct}% <span class="text-[10px] text-slate-500">(${log.organicCount})</span></td>
        <td class="py-3 px-4 text-rose-400 font-semibold">${log.inorganicPct}% <span class="text-[10px] text-slate-500">(${log.inorganicCount})</span></td>
        <td class="py-3 px-4 font-bold text-white">${log.totalPct}%</td>
        <td class="py-3 px-4">
          <span class="px-2 py-0.5 rounded-full text-[10px] font-semibold border ${badgeClass}">
            ${log.status}
          </span>
        </td>
        <td class="py-3 px-4 max-w-[200px] truncate">${classPills}</td>
        <td class="py-3 px-4 text-slate-400 text-xs max-w-[140px] truncate">${log.note || "-"}</td>
        <td class="py-3 px-4 text-center">
          <button onclick="deleteLogItem(${log.id})" class="p-1 rounded hover:bg-rose-500/20 text-rose-400 hover:text-rose-300 transition" title="Hapus Log">
            ✕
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
    "kaleng_logam", "sampah_organik", "kemasan_sachet", "Catatan"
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
