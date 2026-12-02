// ============================================================================
// yolo.js - Inferensi YOLO di browser (onnxruntime-web)
// Model : public/yolo/best.onnx  (hasil export dari best.pt)
// ============================================================================

const YOLO_CFG = {
  modelUrl: "yolo/best.onnx",
  size: 640,        // harus sama dengan imgsz saat export/training
  conf: 0.40,       // ambang confidence (sama dengan config.yaml)
  iou: 0.50         // ambang NMS (hanya dipakai jika model tidak NMS-free)
};

// URUTAN HARUS SAMA dengan "names" di data.yaml hasil training.
// Model latihan (dataset Floating-Waste, 5 kelas):
const YOLO_NAMES = ["bottle", "can", "carton", "paper", "plastic"];

// SEMENTARA: pemetaan kelas model latihan -> 6 kelas proposal di web.
// Ubah/hapus pemetaan ini ketika model final (6 kelas sungai) sudah dilatih.
// Kelas model yang tidak ada di sini akan diabaikan.
const YOLO_TO_WEB = {
  bottle: "botol_plastik",
  can: "kaleng_logam",
  plastic: "kantong_plastik",
  carton: "kemasan_sachet",
  paper: "sampah_organik"
};

let yoloSession = null;

async function loadYolo() {
  if (typeof ort === "undefined") throw new Error("onnxruntime-web tidak termuat");
  // Tanpa cross-origin isolation, WASM multi-thread tidak tersedia -> pakai 1 thread
  ort.env.wasm.numThreads = self.crossOriginIsolated
    ? Math.min(4, navigator.hardwareConcurrency || 1)
    : 1;
  yoloSession = await ort.InferenceSession.create(YOLO_CFG.modelUrl, {
    executionProviders: ["wasm"]
  });
  console.log("[YOLO] siap. input:", yoloSession.inputNames, "output:", yoloSession.outputNames);
  return yoloSession;
}

// Resize + padding abu-abu (letterbox) agar rasio gambar tetap, lalu ubah ke tensor NCHW
function yoloLetterbox(img, size) {
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  const r = Math.min(size / w, size / h);
  const nw = Math.round(w * r);
  const nh = Math.round(h * r);
  const dx = Math.floor((size - nw) / 2);
  const dy = Math.floor((size - nh) / 2);

  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d", { willReadFrequently: true });
  g.fillStyle = "rgb(114,114,114)";
  g.fillRect(0, 0, size, size);
  g.drawImage(img, 0, 0, w, h, dx, dy, nw, nh);

  const px = g.getImageData(0, 0, size, size).data;
  const area = size * size;
  const arr = new Float32Array(3 * area);
  for (let i = 0; i < area; i++) {
    arr[i] = px[i * 4] / 255;
    arr[area + i] = px[i * 4 + 1] / 255;
    arr[2 * area + i] = px[i * 4 + 2] / 255;
  }
  return { arr, r, dx, dy, w, h };
}

function yoloIoU(a, b) {
  const x1 = Math.max(a.x1, b.x1), y1 = Math.max(a.y1, b.y1);
  const x2 = Math.min(a.x2, b.x2), y2 = Math.min(a.y2, b.y2);
  const inter = Math.max(0, x2 - x1) * Math.max(0, y2 - y1);
  const areaA = (a.x2 - a.x1) * (a.y2 - a.y1);
  const areaB = (b.x2 - b.x1) * (b.y2 - b.y1);
  return inter / Math.max(1e-9, areaA + areaB - inter);
}

// NMS per kelas
function yoloNms(cands, iouThr) {
  cands.sort((a, b) => b.score - a.score);
  const keep = [];
  for (const c of cands) {
    let ok = true;
    for (const k of keep) {
      if (k.cls === c.cls && yoloIoU(k, c) > iouThr) { ok = false; break; }
    }
    if (ok) keep.push(c);
  }
  return keep;
}

// Mengubah output mentah model menjadi kandidat [{x1,y1,x2,y2,score,cls}] dalam piksel
// input (0..size). Mendukung dua format export Ultralytics:
//   (a) end-to-end / tanpa NMS : [1, N, 6]  = x1, y1, x2, y2, skor, kelas
//   (b) mentah                 : [1, 4+nc, A] atau [1, A, 4+nc] = cx, cy, w, h, skor kelas...
function decodeYoloOutput(data, dims, nc, size, confThr, iouThr) {
  if (dims.length !== 3) throw new Error("Bentuk output tidak dikenali: [" + dims.join(",") + "]");
  const cands = [];

  if (dims[2] === 6 && dims[1] !== 4 + nc) {
    // (a) end-to-end
    const N = dims[1];
    let maxCoord = 0;
    for (let i = 0; i < N; i++) {
      const o = i * 6;
      if (data[o + 4] < confThr) continue;
      maxCoord = Math.max(maxCoord, data[o], data[o + 1], data[o + 2], data[o + 3]);
    }
    const scale = maxCoord > 0 && maxCoord <= 1.5 ? size : 1; // jaga-jaga jika terkoordinat 0..1
    for (let i = 0; i < N; i++) {
      const o = i * 6;
      const score = data[o + 4];
      if (score < confThr) continue;
      cands.push({
        x1: data[o] * scale, y1: data[o + 1] * scale,
        x2: data[o + 2] * scale, y2: data[o + 3] * scale,
        score, cls: Math.round(data[o + 5])
      });
    }
    return cands;
  }

  // (b) mentah: tentukan tata letak
  let channelsFirst;
  if (dims[1] === 4 + nc) channelsFirst = true;
  else if (dims[2] === 4 + nc) channelsFirst = false;
  else throw new Error("Jumlah kelas model tidak cocok dengan YOLO_NAMES. Output: [" + dims.join(",") + "], nc=" + nc);

  const A = channelsFirst ? dims[2] : dims[1];
  const C = 4 + nc;
  const at = (a, c) => (channelsFirst ? data[c * A + a] : data[a * C + c]);
  for (let a = 0; a < A; a++) {
    let best = -1, bestScore = 0;
    for (let k = 0; k < nc; k++) {
      const s = at(a, 4 + k);
      if (s > bestScore) { bestScore = s; best = k; }
    }
    if (bestScore < confThr) continue;
    const cx = at(a, 0), cy = at(a, 1), w = at(a, 2), h = at(a, 3);
    cands.push({ x1: cx - w / 2, y1: cy - h / 2, x2: cx + w / 2, y2: cy + h / 2, score: bestScore, cls: best });
  }
  return yoloNms(cands, iouThr);
}

// Kandidat (koordinat letterbox) -> deteksi di koordinat gambar asli + pemetaan kelas web
function yoloToImageDetections(cands, meta) {
  const { r, dx, dy, w, h } = meta;
  const out = [];
  for (const c of cands) {
    const name = YOLO_NAMES[c.cls];
    const classId = YOLO_TO_WEB[name];
    if (!classId) continue;
    const x1 = Math.max(0, Math.min(w, (c.x1 - dx) / r));
    const y1 = Math.max(0, Math.min(h, (c.y1 - dy) / r));
    const x2 = Math.max(0, Math.min(w, (c.x2 - dx) / r));
    const y2 = Math.max(0, Math.min(h, (c.y2 - dy) / r));
    if (x2 - x1 < 2 || y2 - y1 < 2) continue;
    out.push({
      x: Math.round(x1), y: Math.round(y1),
      w: Math.round(x2 - x1), h: Math.round(y2 - y1),
      classId, confidence: c.score, modelClass: name
    });
  }
  return out;
}

// Dipanggil dari app.js. Mengembalikan [{x,y,w,h,classId,confidence}]
async function detectYolo(img) {
  if (!yoloSession) throw new Error("Model YOLO belum dimuat");
  const meta = yoloLetterbox(img, YOLO_CFG.size);
  const tensor = new ort.Tensor("float32", meta.arr, [1, 3, YOLO_CFG.size, YOLO_CFG.size]);
  const out = await yoloSession.run({ [yoloSession.inputNames[0]]: tensor });
  const o = out[yoloSession.outputNames[0]];
  const cands = decodeYoloOutput(o.data, o.dims, YOLO_NAMES.length, YOLO_CFG.size, YOLO_CFG.conf, YOLO_CFG.iou);
  return yoloToImageDetections(cands, meta);
}

// Untuk pengujian di Node (tidak berpengaruh di browser)
if (typeof module !== "undefined" && module.exports) {
  module.exports = { decodeYoloOutput, yoloToImageDetections, YOLO_NAMES, YOLO_TO_WEB };
}
