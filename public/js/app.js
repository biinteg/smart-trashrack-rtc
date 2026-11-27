// State Global
let currentImage = null;
let currentFileName = "";
let lastAnalysisResult = null;
const STORAGE_KEY = "smart_trashrack_logs";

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
  // Drag and Drop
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

  // Tombol Sampel Sintetis
  btnSample.addEventListener("click", generateSyntheticSample);

  // Tombol Jalankan Analisis
  btnAnalyze.addEventListener("click", runAnalysis);

  // Tombol Simpan Riwayat
  btnSaveLog.addEventListener("click", saveCurrentLog);

  // Tombol Ekspor CSV
  btnExportCSV.addEventListener("click", exportCSV);

  // Tombol Hapus Riwayat
  btnClearLogs.addEventListener("click", () => {
    if (confirm("Apakah Anda yakin ingin menghapus seluruh riwayat pemeriksaan?")) {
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
  selectedFileName.textContent = `File terpilih: ${file.name}`;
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
  canvas.width = 800;
  canvas.height = 500;
  const ctx = canvas.getContext("2d");

  // Warna air sungai
  const grad = ctx.createLinearGradient(0, 0, 0, 500);
  grad.addColorStop(0, "#1e3a5f");
  grad.addColorStop(1, "#0f172a");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 800, 500);

  // Rangka jeruji trash rack
  ctx.strokeStyle = "#94a3b8";
  ctx.lineWidth = 6;
  ctx.strokeRect(60, 60, 680, 380);

  // Batang jeruji saringan vertikal
  ctx.strokeStyle = "#475569";
  ctx.lineWidth = 4;
  for (let x = 90; x < 740; x += 35) {
    ctx.beginPath();
    ctx.moveTo(x, 60);
    ctx.lineTo(x, 440);
    ctx.stroke();
  }

  const img = new Image();
  img.onload = () => {
    currentImage = img;
    currentFileName = "sample_trashrack_pintu_air.png";
    selectedFileName.textContent = "Menggunakan: Sampel Sintetis Pintu Air";
    selectedFileName.classList.remove("hidden");
    btnAnalyze.disabled = false;
    runAnalysis();
  };
  img.src = canvas.toDataURL("image/png");
}

function runAnalysis() {
  if (!currentImage) return;

  btnAnalyze.disabled = true;
  btnAnalyze.innerHTML = `<span>⏳</span> Memproses AI...`;

  setTimeout(() => {
    // Tampilkan foto asli
    imgOriginal.src = currentImage.src;

    // Siapkan canvas anotasi
    canvasAnnotated.width = currentImage.naturalWidth || currentImage.width;
    canvasAnnotated.height = currentImage.naturalHeight || currentImage.height;
    const ctx = canvasAnnotated.getContext("2d");

    // Gambar background foto asli
    ctx.drawImage(currentImage, 0, 0, canvasAnnotated.width, canvasAnnotated.height);

    const w = canvasAnnotated.width;
    const h = canvasAnnotated.height;

    // Kategori & Label Simulasi
    const orgLabels = ["Organik: Ranting Kayu", "Organik: Dedaunan", "Organik: Eceng Gondok", "Organik: Limbah Batang"];
    const inorgLabels = ["Anorganik: Botol Plastik", "Anorganik: Kantong Kresek", "Anorganik: Styrofoam", "Anorganik: Kaleng Minuman"];

    const numOrg = Math.floor(Math.random() * 4) + 2;
    const numInorg = Math.floor(Math.random() * 5) + 2;

    let orgAreaAcc = 0;
    let inorgAreaAcc = 0;

    const rackXmin = w * 0.1;
    const rackXmax = w * 0.9;
    const rackYmin = h * 0.2;
    const rackYmax = h * 0.88;

    // Gambar Bounding Box Organik (Hijau Emerald)
    for (let i = 0; i < numOrg; i++) {
      const bw = Math.floor(Math.random() * (w * 0.18)) + w * 0.08;
      const bh = Math.floor(Math.random() * (h * 0.16)) + h * 0.07;
      const x = Math.floor(Math.random() * (rackXmax - rackXmin - bw)) + rackXmin;
      const y = Math.floor(Math.random() * (rackYmax - rackYmin - bh)) + rackYmin;

      const conf = (Math.random() * 0.18 + 0.80).toFixed(2);
      const label = `${orgLabels[Math.floor(Math.random() * orgLabels.length)]} (${Math.round(conf * 100)}%)`;

      // Fill & Outline
      ctx.fillStyle = "rgba(16, 185, 129, 0.25)";
      ctx.fillRect(x, y, bw, bh);
      ctx.strokeStyle = "#10b981";
      ctx.lineWidth = 3;
      ctx.strokeRect(x, y, bw, bh);

      // Label Badge
      ctx.fillStyle = "#059669";
      ctx.fillRect(x, Math.max(0, y - 22), ctx.measureText(label).width + 16, 22);
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 12px sans-serif";
      ctx.fillText(label, x + 6, Math.max(14, y - 6));

      orgAreaAcc += bw * bh;
    }

    // Gambar Bounding Box Anorganik (Merah / Rose)
    for (let i = 0; i < numInorg; i++) {
      const bw = Math.floor(Math.random() * (w * 0.16)) + w * 0.06;
      const bh = Math.floor(Math.random() * (h * 0.15)) + h * 0.06;
      const x = Math.floor(Math.random() * (rackXmax - rackXmin - bw)) + rackXmin;
      const y = Math.floor(Math.random() * (rackYmax - rackYmin - bh)) + rackYmin;

      const conf = (Math.random() * 0.17 + 0.82).toFixed(2);
      const label = `${inorgLabels[Math.floor(Math.random() * inorgLabels.length)]} (${Math.round(conf * 100)}%)`;

      // Fill & Outline
      ctx.fillStyle = "rgba(244, 63, 94, 0.25)";
      ctx.fillRect(x, y, bw, bh);
      ctx.strokeStyle = "#f43f5e";
      ctx.lineWidth = 3;
      ctx.strokeRect(x, y, bw, bh);

      // Label Badge
      ctx.fillStyle = "#e11d48";
      ctx.fillRect(x, Math.max(0, y - 22), ctx.measureText(label).width + 16, 22);
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 12px sans-serif";
      ctx.fillText(label, x + 6, Math.max(14, y - 6));

      inorgAreaAcc += bw * bh;
    }

    // Hitung Persentase Tutupan
    const effectiveRackArea = (w * h) * 0.75;
    const orgPct = Math.min(50, Math.round((orgAreaAcc / effectiveRackArea) * 100 * 10) / 10);
    const inorgPct = Math.min(50, Math.round((inorgAreaAcc / effectiveRackArea) * 100 * 10) / 10);
    const totalPct = Math.min(98, Math.round((orgPct + inorgPct) * 10) / 10);

    // Tentukan Status
    let status = "NORMAL";
    if (totalPct >= 70) {
      status = "BAHAYA";
    } else if (totalPct >= 30) {
      status = "WASPADA";
    }

    lastAnalysisResult = {
      filename: currentFileName,
      organicPct: orgPct,
      inorganicPct: inorgPct,
      totalPct: totalPct,
      organicCount: numOrg,
      inorganicCount: numInorg,
      status: status,
      timestamp: new Date().toLocaleString("id-ID")
    };

    renderResults(lastAnalysisResult);

    btnAnalyze.disabled = false;
    btnAnalyze.innerHTML = `<span>🚀</span> Jalankan Analisis Deteksi AI`;
    resultsSection.classList.remove("hidden");
    resultsSection.scrollIntoView({ behavior: "smooth" });
  }, 400);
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
    statusTitle.textContent = `STATUS: NORMAL (Aliran Bersih - ${res.totalPct}% Tutupan)`;
    statusDesc.textContent = "Kapasitas saringan air masih optimal. Aliran air berjalan lancar tanpa hambatan.";
    metricStatus.className = "text-2xl font-bold text-emerald-400";
    progressBar.className = "h-full rounded-full transition-all duration-700 bg-emerald-500";
  } else if (res.status === "WASPADA") {
    statusBanner.classList.add("bg-amber-950/40", "border-amber-500/40", "text-amber-300");
    statusIcon.textContent = "🟡";
    statusTitle.textContent = `STATUS: WASPADA (Sampah Mulai Menumpuk - ${res.totalPct}% Tutupan)`;
    statusDesc.textContent = "Timbunan sampah terdeteksi signifikan. Disarankan memantau pintu air dan bersiap membersihkan.";
    metricStatus.className = "text-2xl font-bold text-amber-400";
    progressBar.className = "h-full rounded-full transition-all duration-700 bg-amber-500";
  } else {
    statusBanner.classList.add("bg-rose-950/40", "border-rose-500/40", "text-rose-300");
    statusIcon.textContent = "🔴";
    statusTitle.textContent = `STATUS: BAHAYA (Penyumbatan Kritis - ${res.totalPct}% Tutupan)`;
    statusDesc.textContent = "Timbunan sampah melebihi ambang batas aman! Segera lakukan pembersihan manual atau aktifkan pengeruk.";
    metricStatus.className = "text-2xl font-bold text-rose-500";
    progressBar.className = "h-full rounded-full transition-all duration-700 bg-rose-500";
  }
}

function saveCurrentLog() {
  if (!lastAnalysisResult) return;

  const note = noteInput.value.trim() || "Pemeriksaan berkala";
  const newEntry = {
    id: Date.now(),
    ...lastAnalysisResult,
    note: note
  };

  const logs = getStoredLogs();
  logs.unshift(newEntry);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(logs));

  noteInput.value = "";
  alert("✅ Hasil analisis berhasil disimpan ke riwayat!");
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
        <td colspan="8" class="py-8 text-center text-slate-500">
          Belum ada riwayat pemeriksaan. Lakukan analisis citra di atas untuk menambahkan data.
        </td>
      </tr>
    `;
    return;
  }

  logsTableBody.innerHTML = logs.map((log) => {
    let badgeClass = "bg-emerald-500/10 text-emerald-400 border-emerald-500/20";
    if (log.status === "WASPADA") badgeClass = "bg-amber-500/10 text-amber-400 border-amber-500/20";
    if (log.status === "BAHAYA") badgeClass = "bg-rose-500/10 text-rose-400 border-rose-500/20";

    return `
      <tr class="hover:bg-slate-800/40 transition">
        <td class="py-3 px-4 font-mono text-slate-400 text-xs">${log.timestamp}</td>
        <td class="py-3 px-4 font-medium text-slate-200 truncate max-w-[140px]">${log.filename}</td>
        <td class="py-3 px-4 text-emerald-400 font-semibold">${log.organicPct}% <span class="text-[10px] text-slate-500 font-normal">(${log.organicCount})</span></td>
        <td class="py-3 px-4 text-rose-400 font-semibold">${log.inorganicPct}% <span class="text-[10px] text-slate-500 font-normal">(${log.inorganicCount})</span></td>
        <td class="py-3 px-4 font-bold text-white">${log.totalPct}%</td>
        <td class="py-3 px-4">
          <span class="px-2 py-0.5 rounded-full text-[10px] font-semibold border ${badgeClass}">
            ${log.status}
          </span>
        </td>
        <td class="py-3 px-4 text-slate-400 text-xs max-w-[180px] truncate">${log.note || "-"}</td>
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

  const headers = ["Waktu", "Nama File", "Organik (%)", "Jumlah Organik", "Anorganik (%)", "Jumlah Anorganik", "Total Tutupan (%)", "Status", "Catatan"];
  const rows = logs.map(l => [
    `"${l.timestamp}"`,
    `"${l.filename}"`,
    l.organicPct,
    l.organicCount,
    l.inorganicPct,
    l.inorganicCount,
    l.totalPct,
    `"${l.status}"`,
    `"${l.note || ''}"`
  ]);

  const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map(e => e.join(","))].join("\n");
  const encodedUri = encodeURI(csvContent);
  const link = document.createElement("a");
  link.setAttribute("href", encodedUri);
  link.setAttribute("download", `riwayat_trashrack_${Date.now()}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
