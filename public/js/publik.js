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

function draw(predictions) {
  const w = video.videoWidth, h = video.videoHeight;
  if (overlay.width !== w || overlay.height !== h) { overlay.width = w; overlay.height = h; }
  ctx.clearRect(0, 0, w, h);
  ctx.lineWidth = 3;
  ctx.font = 'bold 16px sans-serif';
  const labels = predictions.map(({ bbox: [x, y, width, height], class: id, score }) => {
    const label = `${id.replaceAll('_', ' ')} ${Math.round(score * 100)}%`;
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
    modelPromise ??= YoloOnnx.load({ modelUrl: '/models/best_sampah.onnx' }).catch(error => {
      modelPromise = null; throw error;
    });
    const model = await modelPromise;
    failure = 'Analisis gambar gagal. Coba aktifkan kamera kembali.';
    while (current === session) {
      if (!document.hidden && video.readyState >= 2) {
        const predictions = await model.detect(video);
        if (current !== session) return;
        draw(predictions);
        statusLine.textContent = `YOLO ONNX aktif (${model.backend}).`;
      }
      await new Promise(resolve => setTimeout(resolve, 125));
    }
  } catch (error) {
    if (current === session) stop(error.name === 'NotAllowedError' ? 'Izin kamera ditolak. Izinkan kamera di pengaturan situs lalu coba lagi.' : failure);
  }
});
window.addEventListener('pagehide', () => stop('Kamera dihentikan.'));
