'use strict';
if (location.hash === '#report-section') {
  history.replaceState(history.state, '', location.pathname + location.search);
}

const button = document.querySelector('#camera');
const statusLine = document.querySelector('#status');
const result = document.querySelector('#result');
const video = document.querySelector('video');
const overlay = document.querySelector('canvas');
const ctx = overlay.getContext('2d');
let session = null, modelPromise;

function stop(message) {
  session = null;
  video.srcObject?.getTracks().forEach(track => track.stop());
  video.srcObject = null;
  video.parentElement.hidden = true;
  ctx.clearRect(0, 0, overlay.width, overlay.height);
  result.textContent = '';
  statusLine.textContent = message;
  button.textContent = 'Aktifkan kamera';
}

function draw(detections, current, now) {
  const predictions = detections.filter(({ class: id, score }) =>
    (id !== 'botol_plastik' || score >= 0.40) && (id !== 'kaca' || score >= 0.30));
  const previous = now - current.lastFrame <= 500 ? current.tracks : [];
  current.lastFrame = now;
  const pairs = [];
  predictions.forEach(({ bbox }, i) => {
    previous.forEach(track => {
      const iou = YoloOnnx.boxIou(bbox, track.bbox);
      if (iou >= 0.4) pairs.push({ i, track, iou });
    });
  });
  const matches = new Map(), used = new Set();
  for (const { i, track } of pairs.sort((a, b) => b.iou - a.iou)) {
    if (matches.has(i) || used.has(track)) continue;
    matches.set(i, track);
    used.add(track);
  }
  // Dua suara sebelumnya harus sama untuk mengalahkan prediksi terbaru.
  current.tracks = predictions.map(({ bbox, class: id, score }, i) => {
    const prior = matches.get(i);
    const historical = prior && prior.id === prior.before && prior.id !== id;
    const name = (historical ? prior.id : id).replaceAll('_', ' ');
    const label = historical ? `${name} (terakhir)` : `${name} ${Math.round(score * 100)}%`;
    if (prior) bbox = bbox.map((value, k) => (value + prior.bbox[k]) / 2);
    return { bbox, id, before: prior?.id, label };
  });
  const w = video.videoWidth, h = video.videoHeight;
  if (overlay.width !== w || overlay.height !== h) { overlay.width = w; overlay.height = h; }
  ctx.clearRect(0, 0, w, h);
  ctx.lineWidth = 3;
  ctx.font = 'bold 16px sans-serif';
  const labels = current.tracks.map(({ bbox: [x, y, width, height], label }) => {
    ctx.strokeStyle = '#45ffbe';
    ctx.strokeRect(x, y, width, height);
    const top = Math.max(0, y - 22);
    const labelWidth = ctx.measureText(label).width + 8;
    const left = Math.max(0, Math.min(w - labelWidth, x));
    ctx.fillStyle = '#103b32';
    ctx.fillRect(left, top, labelWidth, 22);
    ctx.fillStyle = '#fff';
    ctx.fillText(label, left + 4, top + 17);
    return label;
  });
  result.textContent = labels.length ? labels.join(' · ') : 'Belum ada sampah terdeteksi.';
}

button.addEventListener('click', async () => {
  if (session) return stop('Kamera dihentikan.');
  if (!navigator.mediaDevices?.getUserMedia) return stop('Akses kamera tidak tersedia. Gunakan HTTPS atau localhost.');
  const current = session = {};
  button.textContent = 'Batalkan';
  statusLine.textContent = 'Meminta izin kamera…';
  let failure = 'Kamera tidak bisa dibuka. Periksa apakah kamera tersedia dan tidak sedang digunakan.';
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
    if (current !== session) { stream.getTracks().forEach(track => track.stop()); return; }
    video.srcObject = stream;
    stream.getVideoTracks().forEach(track => track.addEventListener('ended', () => {
      if (current === session) stop('Kamera terputus.');
    }, { once: true }));
    video.parentElement.hidden = false;
    await video.play();
    if (current !== session) return;
    button.textContent = 'Hentikan kamera';
    statusLine.textContent = 'Memuat model YOLO ONNX…';
    failure = 'Model YOLO ONNX gagal dimuat. Periksa koneksi lalu coba lagi.';
    modelPromise ??= YoloOnnx.load({ checkCanShape: true, modelUrl: '/models/best_sampah.onnx' }).catch(error => {
      modelPromise = null; throw error;
    });
    const model = await modelPromise;
    failure = 'Analisis gambar gagal. Coba aktifkan kamera kembali.';
    while (current === session) {
      if (!document.hidden && video.readyState >= 2) {
        const predictions = await model.detect(video);
        if (current !== session) return;
        draw(predictions, current, performance.now());
        statusLine.textContent = `YOLO ONNX aktif (${model.backend}).`;
      }
      await new Promise(resolve => setTimeout(resolve, 125));
    }
  } catch (error) {
    if (current === session) stop(error.name === 'NotAllowedError' ? 'Izin kamera ditolak. Izinkan kamera di pengaturan situs lalu coba lagi.' : failure);
  }
});
window.addEventListener('pagehide', () => stop('Kamera dihentikan.'));
