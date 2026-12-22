// Detektor YOLO (ONNX) untuk browser lewat onnxruntime-web.
// Antarmuka sama dengan COCO-SSD: detect(source, maxDet, minScore) -> [{ bbox:[x,y,w,h], class, score }]
// Model: yolo26s hasil latih proyek (10 kelas), keluaran [1, 4+10, 8400] = cx,cy,w,h + skor kelas (tanpa NMS).
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.YoloOnnx = factory();
})(typeof self !== "undefined" ? self : this, function () {
  const CLASS_NAMES = [
    "botol_plastik", "kantong_plastik", "styrofoam", "kaleng_logam", "sampah_organik",
    "kemasan_sachet", "gelas_plastik", "kaca", "kertas_kardus", "wadah_makanan"
  ];
  const INPUT_SIZE = 640;
  const ORT_VERSION = "1.22.0";
  const ORT_BASE = `https://cdn.jsdelivr.net/npm/onnxruntime-web@${ORT_VERSION}/dist/`;

  // Skala + padding agar gambar muat di kotak size x size tanpa mengubah rasio (letterbox)
  function letterboxParams(srcW, srcH, size = INPUT_SIZE) {
    const r = Math.min(size / srcW, size / srcH);
    const nw = Math.round(srcW * r), nh = Math.round(srcH * r);
    return { r, nw, nh, padX: Math.floor((size - nw) / 2), padY: Math.floor((size - nh) / 2) };
  }

  function boxIou(a, b) {
    const x1 = Math.max(a[0], b[0]), y1 = Math.max(a[1], b[1]);
    const x2 = Math.min(a[0] + a[2], b[0] + b[2]), y2 = Math.min(a[1] + a[3], b[1] + b[3]);
    const inter = Math.max(0, x2 - x1) * Math.max(0, y2 - y1);
    const uni = a[2] * a[3] + b[2] * b[3] - inter;
    return uni > 0 ? inter / uni : 0;
  }

  // NMS per kelas: urut skor menurun, buang kotak sekelas yang IoU-nya melebihi ambang
  function nms(dets, iouThr) {
    const sorted = dets.slice().sort((a, b) => b.score - a.score);
    const keep = [];
    for (const d of sorted) {
      if (!keep.some(k => k.class === d.class && boxIou(k.bbox, d.bbox) > iouThr)) keep.push(d);
    }
    return keep;
  }

  // data: Float32Array berurutan [4+nc][N]. Mengembalikan kotak dalam koordinat gambar asli.
  function decode(data, numAnchors, numClasses, lb, srcW, srcH, minScore, iouThr, maxDet, pixels) {
    const cands = [];
    for (let i = 0; i < numAnchors; i++) {
      let best = -1, bestScore = minScore;
      for (let c = 0; c < numClasses; c++) {
        const s = data[(4 + c) * numAnchors + i];
        if (s >= bestScore) { bestScore = s; best = c; }
      }
      if (best < 0) continue;
      const cx = data[i], cy = data[numAnchors + i], w = data[2 * numAnchors + i], h = data[3 * numAnchors + i];
      const x1 = Math.max(0, (cx - w / 2 - lb.padX) / lb.r);
      const y1 = Math.max(0, (cy - h / 2 - lb.padY) / lb.r);
      const x2 = Math.min(srcW, (cx + w / 2 - lb.padX) / lb.r);
      const y2 = Math.min(srcH, (cy + h / 2 - lb.padY) / lb.r);
      if (x2 - x1 < 2 || y2 - y1 < 2) continue;
      const candidate = { bbox: [x1, y1, x2 - x1, y2 - y1], class: CLASS_NAMES[best], score: bestScore };
      if (!pixels || keepCan(candidate, lb, pixels)) cands.push(candidate);
    }
    return nms(cands, iouThr).slice(0, maxDet);
  }

  // Heuristik eksperimen: kemasan lebar bisa terbaca sebagai kaleng lemah.
  // Pertahankan siluet memanjang, objek kecil/terpotong dan tutup dari atas.
  function keepCan({class: label, score, bbox}, {r, padX, padY, nw, nh}, pixels) {
    if (label !== "kaleng_logam" || score >= 0.4) return true;
    const [x, y, w, h] = bbox.map(v => v * r);
    if (Math.min(w, h) < 96 || Math.max(w, h) > 1.25 * Math.min(w, h) ||
        x < 1 || y < 1 || x + w >= nw - 1 || y + h >= nh - 1) return true;

    // Cari kontras tepi pada radius konsisten di sekeliling elips.
    for (const radius of [0.4, 0.45, 0.48]) {
      let edges = 0;
      for (let i = 0; i < 24; i++) {
        const angle = i * Math.PI / 12;
        const luminance = scale => {
          const u = Math.floor(padX + x + w * (0.5 + scale * Math.cos(angle)));
          const v = Math.floor(padY + y + h * (0.5 + scale * Math.sin(angle)));
          const p = 4 * (v * INPUT_SIZE + u);
          return (pixels[p] + 2 * pixels[p + 1] + pixels[p + 2]) / 4;
        };
        if (Math.abs(luminance(radius - 0.02) - luminance(radius + 0.02)) >= 35) edges++;
      }
      if (edges >= 18) return true;
    }
    return false;
  }

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = src; s.onload = resolve; s.onerror = () => reject(new Error("Gagal memuat " + src));
      document.head.appendChild(s);
    });
  }

  async function load(opts = {}) {
    const modelUrl = opts.modelUrl || "models/best_sampah.onnx";
    const iouThr = opts.iou != null ? opts.iou : 0.5;
    const useGpu = typeof navigator !== "undefined" && !!navigator.gpu;
    // bundel webgpu juga memuat WASM, jadi cukup satu skrip untuk kedua jalur
    if (typeof ort === "undefined") await loadScript(ORT_BASE + (useGpu ? "ort.webgpu.min.js" : "ort.min.js"));
    ort.env.wasm.wasmPaths = ORT_BASE;
    ort.env.wasm.numThreads = (typeof crossOriginIsolated !== "undefined" && crossOriginIsolated)
      ? Math.min(4, navigator.hardwareConcurrency || 1) : 1;
    const resp = await fetch(modelUrl);
    if (!resp.ok) throw new Error(`Model ${modelUrl}: HTTP ${resp.status}`);
    const modelBytes = new Uint8Array(await resp.arrayBuffer());
    const create = eps => ort.InferenceSession.create(modelBytes, { executionProviders: eps, graphOptimizationLevel: "all" });
    let session = null, backend = "wasm";
    if (useGpu) {
      try { session = await create(["webgpu"]); backend = "webgpu"; }
      catch (err) { console.warn("WebGPU tidak bisa dipakai, beralih ke WASM:", err); }
    }
    if (!session) session = await create(["wasm"]);
    const inputName = session.inputNames[0];
    // pemanasan: kompilasi shader/alokasi agar frame pertama tidak lambat
    await session.run({ [inputName]: new ort.Tensor("float32", new Float32Array(3 * INPUT_SIZE * INPUT_SIZE), [1, 3, INPUT_SIZE, INPUT_SIZE]) });
    const canvas = document.createElement("canvas");
    canvas.width = INPUT_SIZE; canvas.height = INPUT_SIZE;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    let busy = Promise.resolve(); // satu inferensi pada satu waktu

    function preprocess(source, srcW, srcH, lb) {
      ctx.fillStyle = "rgb(114,114,114)";
      ctx.fillRect(0, 0, INPUT_SIZE, INPUT_SIZE);
      ctx.drawImage(source, 0, 0, srcW, srcH, lb.padX, lb.padY, lb.nw, lb.nh);
      const px = ctx.getImageData(0, 0, INPUT_SIZE, INPUT_SIZE).data;
      const plane = INPUT_SIZE * INPUT_SIZE;
      const out = new Float32Array(3 * plane);
      for (let i = 0, p = 0; i < plane; i++, p += 4) {
        out[i] = px[p] / 255; out[plane + i] = px[p + 1] / 255; out[2 * plane + i] = px[p + 2] / 255;
      }
      return {out, px};
    }

    async function runOnce(source, maxDet, minScore) {
      const srcW = source.videoWidth || source.naturalWidth || source.width;
      const srcH = source.videoHeight || source.naturalHeight || source.height;
      if (!srcW || !srcH) return [];
      const lb = letterboxParams(srcW, srcH);
      const {out: rgb, px} = preprocess(source, srcW, srcH, lb);
      const input = new ort.Tensor("float32", rgb, [1, 3, INPUT_SIZE, INPUT_SIZE]);
      const res = await session.run({ [inputName]: input });
      const out = res[session.outputNames[0]];
      const [, rows, anchors] = out.dims;
      return decode(out.data, anchors, rows - 4, lb, srcW, srcH, minScore, iouThr, maxDet,
        opts.checkCanShape ? px : null);
    }

    return {
      kind: "yolo",
      backend,
      detect(source, maxDet = 20, minScore = 0.25) {
        const job = busy.then(() => runOnce(source, maxDet, minScore));
        busy = job.catch(() => {});
        return job;
      }
    };
  }

  return { CLASS_NAMES, INPUT_SIZE, letterboxParams, boxIou, nms, decode, keepCan, load };
});
