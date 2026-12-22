'use strict';
const $ = selector => document.querySelector(selector);
const input = $('#file'), preview = $('#preview'), overlay = $('#overlay'), run = $('#run');
const statusLine = $('#status'), drop = $('#drop'), rows = $('tbody');
let version = 0, url, modelPromise;

function reset(message = 'Menunggu foto.') {
  version++;
  run.disabled = true;
  preview.hidden = true;
  preview.removeAttribute('src');
  if (url) URL.revokeObjectURL(url);
  url = null;
  input.value = '';
  $('#name').textContent = 'Belum ada foto';
  overlay.replaceChildren();
  rows.replaceChildren();
  $('#count').textContent = '';
  statusLine.textContent = message;
}

async function select(files) {
  const list = Array.from(files);
  reset();
  const current = version, file = list[0];
  if (list.length !== 1 || !['image/jpeg','image/png','image/webp'].includes(file.type) || !file.size || file.size > 10 * 1024 * 1024) {
    statusLine.textContent = 'Pilih satu JPG, PNG, atau WEBP hingga 10 MB.';
    return;
  }
  try {
    preview.src = url = URL.createObjectURL(file);
    await preview.decode();
    if (current !== version) return;
    preview.hidden = false;
    $('#name').textContent = file.name;
    run.disabled = false;
    statusLine.textContent = 'Foto siap dianalisis.';
  } catch {
    if (current === version) reset('Foto tidak dapat dibaca. Pilih foto lain.');
  }
}

function svg(tag, attributes) {
  const element = document.createElementNS(overlay.namespaceURI, tag);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
  return element;
}

// Kotak mengikuti skala foto, label tetap dalam piksel layar.
function positionLabels() {
  const {a: scale, e: dx, f: dy} = overlay.getCTM();
  if (!scale) return;
  for (const group of overlay.querySelectorAll('g')) {
    const [background, text] = group.children;
    const width = text.getComputedTextLength() + 8;
    background.setAttribute('width', width);
    const left = Math.max(0, Math.min(overlay.clientWidth - width, dx + group.dataset.x * scale));
    const top = Math.max(0, dy + group.dataset.y * scale - 22);
    group.setAttribute('transform', `scale(${1 / scale}) translate(${left - dx} ${top - dy})`);
  }
}
new ResizeObserver(positionLabels).observe(overlay);

function render(detections) {
  overlay.setAttribute('viewBox', `0 0 ${preview.naturalWidth} ${preview.naturalHeight}`);
  detections.forEach(({bbox: [x,y,width,height], class: id, score}, i) => {
    const name = id.replaceAll('_',' '), confidence = `${Math.round(score*100)}%`;
    const rect = svg('rect', {x,y,width,height,fill:'none',stroke:'#34f5ba','stroke-width':3,'vector-effect':'non-scaling-stroke'});
    const group = svg('g', {'data-x':x, 'data-y':y});
    const text = svg('text', {x:4, y:17, fill:'#fff', 'font-size':16, 'font-weight':'bold', 'font-family':'sans-serif'});
    text.textContent = `${name} ${confidence}`;
    group.append(svg('rect', {height:22, fill:'#103b32'}), text);
    overlay.append(rect, group);
    const row = rows.insertRow();
    for (const value of [i+1,name,confidence]) row.insertCell().textContent = value;
  });
  positionLabels();
  $('#count').textContent = detections.length ? `${detections.length} objek teridentifikasi.` : 'Tidak ada objek terdeteksi pada foto ini.';
}
run.onclick = async () => {
  const current = version;
  run.disabled = true;
  overlay.replaceChildren(); rows.replaceChildren(); $('#count').textContent = '';
  statusLine.textContent = 'Memuat YOLO ONNX…';
  try {
    modelPromise ??= YoloOnnx.load({checkCanShape: true, modelUrl:'/models/best_sampah.onnx'}).catch(error => { modelPromise = null; throw error; });
    const model = await modelPromise;
    if (current !== version) return;
    statusLine.textContent = 'Menganalisis foto…';
    const predictions = await model.detect(preview);
    if (current !== version) return;
    render(predictions);
    statusLine.textContent = `Selesai · YOLO ONNX (${model.backend})`;
  } catch {
    if (current === version) {
      rows.replaceChildren(); overlay.replaceChildren();
      statusLine.textContent = 'Analisis gagal. Periksa koneksi untuk memuat runtime, lalu coba lagi.';
    }
  } finally { if (current === version) run.disabled = false; }
};
document.querySelectorAll('.pick').forEach(button => button.onclick = () => input.click());
input.onchange = () => select(input.files);
$('#reset').onclick = () => reset();
$('#boxes').onchange = event => overlay.style.visibility = event.target.checked ? 'visible' : 'hidden';
drop.ondragover = event => { event.preventDefault(); drop.classList.add('over'); };
drop.ondragleave = () => drop.classList.remove('over');
drop.ondrop = event => { event.preventDefault(); drop.classList.remove('over'); select(event.dataTransfer.files); };
window.addEventListener('pagehide', () => reset());
