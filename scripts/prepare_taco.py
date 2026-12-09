"""Siapkan dataset YOLO 10 kelas dari TACO. Data di luar repo (E:/trashrack-data)."""
import argparse, json, random, shutil, sys, time, urllib.request
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ANN_URL = "https://raw.githubusercontent.com/pedropro/TACO/master/data/annotations.json"
CLASSES = ["botol_plastik", "kantong_plastik", "styrofoam", "kaleng_logam", "sampah_organik",
           "kemasan_sachet", "gelas_plastik", "kaca", "kertas_kardus", "wadah_makanan"]

# Nama kategori TACO ASLI -> kelas proyek. Yang tidak ada di sini dibuang.
# Ragu: 'Other plastic wrapper' (kantong), 'Crisp packet' (sachet), 'Drink carton' (kardus).
TACO_MAP = {
    "Clear plastic bottle": "botol_plastik", "Other plastic bottle": "botol_plastik",
    "Plastic film": "kantong_plastik", "Garbage bag": "kantong_plastik",
    "Single-use carrier bag": "kantong_plastik", "Polypropylene bag": "kantong_plastik",
    "Other plastic wrapper": "kantong_plastik",
    "Styrofoam piece": "styrofoam", "Foam cup": "styrofoam", "Foam food container": "styrofoam",
    "Food Can": "kaleng_logam", "Drink can": "kaleng_logam", "Aerosol": "kaleng_logam",
    "Food waste": "sampah_organik",
    "Crisp packet": "kemasan_sachet",
    "Disposable plastic cup": "gelas_plastik", "Other plastic cup": "gelas_plastik",
    "Glass bottle": "kaca", "Broken glass": "kaca", "Glass jar": "kaca", "Glass cup": "kaca",
    "Other carton": "kertas_kardus", "Egg carton": "kertas_kardus", "Drink carton": "kertas_kardus",
    "Corrugated carton": "kertas_kardus", "Meal carton": "kertas_kardus", "Pizza box": "kertas_kardus",
    "Toilet tube": "kertas_kardus", "Normal paper": "kertas_kardus", "Magazine paper": "kertas_kardus",
    "Paper bag": "kertas_kardus",
    "Disposable food container": "wadah_makanan", "Tupperware": "wadah_makanan",
    "Spread tub": "wadah_makanan", "Other plastic container": "wadah_makanan",
}


def build_cat_map(categories):
    """{taco_cat_id: class_idx}; kategori tak terpetakan dibuang."""
    return {c["id"]: CLASSES.index(TACO_MAP[c["name"]]) for c in categories if c["name"] in TACO_MAP}


def coco_to_yolo(bbox, w, h):
    """COCO [x,y,w,h] piksel -> (cx,cy,w,h) ternormalisasi, di-clip ke gambar. None bila kosong."""
    x, y, bw, bh = bbox
    x1, y1, x2, y2 = max(0, x), max(0, y), min(w, x + bw), min(h, y + bh)
    if x2 - x1 <= 1 or y2 - y1 <= 1:
        return None
    return ((x1 + x2) / 2 / w, (y1 + y2) / 2 / h, (x2 - x1) / w, (y2 - y1) / h)


def split_images(ids, seed=0):
    ids = sorted(ids)
    random.Random(seed).shuffle(ids)
    n = len(ids)
    a, b = round(n * 0.7), round(n * 0.85)
    return {"train": ids[:a], "val": ids[a:b], "test": ids[b:]}


def fetch(url, dest, tries=3):
    if dest.exists() and dest.stat().st_size > 0:
        return True
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
            with urllib.request.urlopen(req, timeout=30) as r:
                data = r.read()
            tmp = dest.with_suffix(".part")
            tmp.write_bytes(data)
            tmp.replace(dest)
            return True
        except Exception:
            time.sleep(1 + i)
    return False


def fname(im):
    return im["file_name"].replace("/", "_")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default="E:/trashrack-data")
    ap.add_argument("--limit", type=int, default=0, help="hanya N gambar pertama (uji cepat)")
    ap.add_argument("--seed", type=int, default=0)
    a = ap.parse_args()
    out = Path(a.out)
    taco = out / "taco"
    (taco / "images").mkdir(parents=True, exist_ok=True)
    ann_path = taco / "annotations.json"
    if not ann_path.exists():
        fetch(ANN_URL, ann_path) or sys.exit("gagal unduh annotations.json")
    d = json.loads(ann_path.read_text(encoding="utf-8"))

    print("Kategori TACO asli:")
    for c in d["categories"]:
        print(f"  {c['id']:2d} {c['name']!r} [{c['supercategory']}] -> {TACO_MAP.get(c['name'], '(dibuang)')}")
    missing = set(TACO_MAP) - {c["name"] for c in d["categories"]}
    assert not missing, f"nama tak ada di TACO: {missing}"
    cmap = build_cat_map(d["categories"])

    by_img = {}
    for an in d["annotations"]:
        if an["category_id"] in cmap:
            by_img.setdefault(an["image_id"], []).append(an)
    images = [im for im in d["images"] if im["id"] in by_img]  # hanya gambar punya kelas target
    if a.limit:
        images = images[: a.limit]
    print(f"gambar berlabel target: {len(images)}")

    ok = {}
    def job(im):
        return im["id"], fetch(im["flickr_url"], taco / "images" / fname(im))
    with ThreadPoolExecutor(8) as ex:
        for iid, good in ex.map(job, images):
            ok[iid] = good
    n_ok = sum(ok.values())
    print(f"unduh: sukses {n_ok}, gagal {len(images) - n_ok}")
    images = [im for im in images if ok[im["id"]]]

    from PIL import Image, ImageOps
    yolo = out / "yolo"
    if yolo.exists():
        shutil.rmtree(yolo)
    for s in ("train", "val", "test"):
        for k in ("images", "labels"):
            (yolo / k / s).mkdir(parents=True)
    by_id = {im["id"]: im for im in images}
    usable, skipped = [], 0
    for im in images:
        try:
            with Image.open(taco / "images" / fname(im)) as p:
                raw = p.size
                tr = ImageOps.exif_transpose(p).size
        except Exception:
            skipped += 1
            continue
        want = (im["width"], im["height"])
        if tr == want:
            mode = "copy"      # YOLO/ultralytics menerapkan EXIF sendiri -> label cocok
        elif raw == want:
            mode = "strip"     # anotasi di ruang piksel mentah: buang EXIF agar cocok
        else:
            skipped += 1
            continue
        usable.append((im["id"], mode))
    modes = dict(usable)
    sp = split_images(list(modes), a.seed)
    stats = {s: Counter() for s in sp}
    for s, ids in sp.items():
        for iid in ids:
            im = by_id[iid]
            src, name = taco / "images" / fname(im), fname(im)
            dst = yolo / "images" / s / name
            if modes[iid] == "copy":
                shutil.copyfile(src, dst)
            else:
                with Image.open(src) as p:
                    q = Image.new(p.mode, p.size); q.putdata(list(p.getdata())); q.save(dst, quality=95)
            lines = []
            for an in by_img[iid]:
                box = coco_to_yolo(an["bbox"], im["width"], im["height"])
                if box:
                    c = cmap[an["category_id"]]
                    lines.append(f"{c} " + " ".join(f"{v:.6f}" for v in box))
                    stats[s][c] += 1
            (yolo / "labels" / s / (Path(name).stem + ".txt")).write_text("\n".join(lines) + "\n")
    print(f"dipakai {len(modes)} gambar, dilewati (ukuran/EXIF/rusak) {skipped}")

    names = "\n".join(f"  {i}: {n}" for i, n in enumerate(CLASSES))
    (yolo / "data.yaml").write_text(
        f"path: {(yolo).resolve().as_posix()}\ntrain: images/train\nval: images/val\ntest: images/test\n"
        f"nc: {len(CLASSES)}\nnames:\n{names}\n", encoding="utf-8")

    print(f"\n{'kelas':18s} {'train':>6s} {'val':>6s} {'test':>6s} {'total':>6s}")
    for i, n in enumerate(CLASSES):
        v = [stats[s][i] for s in ("train", "val", "test")]
        print(f"{n:18s} {v[0]:6d} {v[1]:6d} {v[2]:6d} {sum(v):6d}" + ("  LEMAH" if sum(v) < 30 else ""))
    print("data.yaml:", (yolo / "data.yaml").resolve().as_posix())


if __name__ == "__main__":
    main()
