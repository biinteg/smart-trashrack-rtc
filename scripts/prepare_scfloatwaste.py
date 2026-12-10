"""Gabungkan SC-FloatWaste (bagian Indonesia) dengan dataset TACO YOLO hasil prepare_taco.py.

Hasil: E:/trashrack-data/yolo_v2 dengan split
  train / val   = TACO train/val + SC train/val
  test_taco     = test TACO asli (pembanding adil dengan v1)
  test_sc       = test SC (dibagi per SESI, bukan per frame, supaya tidak bocor)

Kelas SC yang tidak punya padanan jelas dibuang (Packaging, Other_packaging,
S_bubblewrap sengaja TIDAK dipetakan ke kemasan_sachet).
"""
import argparse
import json
import os
import random
import re
import shutil
from collections import Counter, defaultdict
from pathlib import Path

CLASSES = [
    "botol_plastik", "kantong_plastik", "styrofoam", "kaleng_logam", "sampah_organik",
    "kemasan_sachet", "gelas_plastik", "kaca", "kertas_kardus", "wadah_makanan",
]

# nama kategori SC asli -> nama kelas proyek
SC_TO_PROJECT = {
    "D_polystyrene": "styrofoam",
    "H_beveragebottle": "botol_plastik",
    "H_otherbottle": "botol_plastik",
    "M_beveragecan": "kaleng_logam",
    "M_foodcan/tin": "kaleng_logam",
    "M_aerosol": "kaleng_logam",
    "PH_cup": "gelas_plastik",
    "P_cardboard": "kertas_kardus",
    "P_foodcontainer": "wadah_makanan",
    "G_beveragebottle": "kaca",
}

# Pemetaan tambahan (opsi --extended), berdasarkan pemeriksaan visual potongan gambar:
#   Packaging        = bungkus plastik lunak (snack/sachet/plastik hitam) -> kemasan_sachet
#   Other_packaging  = kantong/plastik bening kusut                       -> kantong_plastik
#   T_wood/timber    = ranting dan papan kayu di air                      -> sampah_organik
# Ini asumsi, bukan label resmi SC-FloatWaste; nilai lewat evaluasi di test TACO.
SC_EXTENDED = {
    "Packaging": "kemasan_sachet",
    "Other_packaging": "kantong_plastik",
    "T_wood/timber": "sampah_organik",
}


def convert_bbox(bbox, img_w, img_h):
    """COCO [x,y,w,h] piksel -> YOLO (cx,cy,w,h) ternormalisasi, dipotong ke gambar.

    Mengembalikan None bila bbox degenerate (lebar/tinggi <= 1 piksel setelah dipotong).
    """
    x, y, w, h = bbox
    x1, y1 = max(0.0, x), max(0.0, y)
    x2, y2 = min(float(img_w), x + w), min(float(img_h), y + h)
    if x2 - x1 <= 1 or y2 - y1 <= 1:
        return None
    return ((x1 + x2) / 2 / img_w, (y1 + y2) / 2 / img_h, (x2 - x1) / img_w, (y2 - y1) / img_h)


def session_key(file_name):
    """Nama file tanpa akhiran _frame_NNNN: semua frame satu sesi masuk split yang sama."""
    stem = Path(file_name).stem
    return re.sub(r"_frame_\d+$", "", stem)


def split_groups(keys, seed=42, ratios=(0.70, 0.15, 0.15)):
    """Bagi daftar kunci grup menjadi train/val/test secara deterministik."""
    keys = sorted(set(keys))
    random.Random(seed).shuffle(keys)
    n = len(keys)
    n_train = round(n * ratios[0])
    n_val = round(n * ratios[1])
    out = {}
    for i, k in enumerate(keys):
        out[k] = "train" if i < n_train else ("val" if i < n_train + n_val else "test")
    return out


def link_or_copy(src, dst):
    if os.path.exists(dst):
        return
    try:
        os.link(src, dst)
    except OSError:
        shutil.copy2(src, dst)


def count_instances(label_dir):
    c = Counter()
    for f in Path(label_dir).glob("*.txt"):
        for line in f.read_text().splitlines():
            if line.strip():
                c[int(line.split()[0])] += 1
    return c


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--sc", default="E:/trashrack-data/scfloatwaste")
    ap.add_argument("--taco", default="E:/trashrack-data/yolo")
    ap.add_argument("--out", default="E:/trashrack-data/yolo_v2")
    ap.add_argument("--seed", type=int, default=42)
    ap.add_argument("--max-side", type=int, default=1280)
    ap.add_argument("--region", default="Indonesia")
    ap.add_argument("--extended", action="store_true", help="petakan juga Packaging/Other_packaging/T_wood (lihat SC_EXTENDED)")
    args = ap.parse_args()

    from PIL import Image

    mapping = {**SC_TO_PROJECT, **SC_EXTENDED} if args.extended else SC_TO_PROJECT
    sc, taco, out = Path(args.sc), Path(args.taco), Path(args.out)
    cls_id = {n: i for i, n in enumerate(CLASSES)}

    # 1) TACO: hardlink ke yolo_v2 (test TACO -> test_taco)
    taco_map = {"train": "train", "val": "val", "test": "test_taco"}
    for src_split, dst_split in taco_map.items():
        for kind in ("images", "labels"):
            (out / kind / dst_split).mkdir(parents=True, exist_ok=True)
            for f in (taco / kind / src_split).glob("*"):
                link_or_copy(f, out / kind / dst_split / f.name)

    # 2) SC bagian Indonesia (train+val json digabung, lalu dibagi ulang per sesi)
    images, anns_by_img, cat_name = {}, defaultdict(list), {}
    for part in ("instances_train.json", "instances_val.json"):
        d = json.loads((sc / "annotations" / part).read_text(encoding="utf-8"))
        for c in d["categories"]:
            cat_name[c["id"]] = c["name"]
        # id antar-berkas bisa tabrakan; kunci pakai file_name
        id2name = {}
        for im in d["images"]:
            if im.get("region") == args.region or f"/{args.region}/" in im["file_name"]:
                images[im["file_name"]] = im
                id2name[im["id"]] = im["file_name"]
        for a in d["annotations"]:
            if a["image_id"] in id2name:
                anns_by_img[id2name[a["image_id"]]].append(a)

    split_of = split_groups([session_key(f) for f in images], seed=args.seed)
    for split in ("train", "val", "test_sc"):
        for kind in ("images", "labels"):
            (out / kind / split).mkdir(parents=True, exist_ok=True)

    dropped, kept = Counter(), Counter()
    n_img, n_missing = Counter(), 0
    for fname, im in sorted(images.items()):
        src_img = sc / fname
        if not src_img.exists():
            n_missing += 1
            continue
        split = split_of[session_key(fname)]
        split = "test_sc" if split == "test" else split
        lines = []
        for a in anns_by_img[fname]:
            name = cat_name[a["category_id"]]
            if name not in mapping:
                dropped[name] += 1
                continue
            box = convert_bbox(a["bbox"], im["width"], im["height"])
            if box is None:
                dropped["(degenerate)"] += 1
                continue
            cid = cls_id[mapping[name]]
            lines.append("%d %.6f %.6f %.6f %.6f" % ((cid,) + box))
            kept[CLASSES[cid]] += 1
        if not lines:
            continue  # gambar tanpa kelas target dilewati
        stem = "sc_" + Path(fname).stem
        with Image.open(src_img) as img:
            img = img.convert("RGB")
            scale = args.max_side / max(img.size)
            if scale < 1:
                img = img.resize((round(img.width * scale), round(img.height * scale)), Image.Resampling.LANCZOS)
            img.save(out / "images" / split / (stem + ".jpg"), quality=92)
        (out / "labels" / split / (stem + ".txt")).write_text("\n".join(lines) + "\n")
        n_img[split] += 1

    # 3) data.yaml (gabungan), data_tacotest.yaml (pembanding v1), data_sctest.yaml
    names = "\n".join(f"  {i}: {n}" for i, n in enumerate(CLASSES))
    base = f"path: {out.as_posix()}\ntrain: images/train\nval: images/val\n"
    (out / "data.yaml").write_text(base + "test: [images/test_taco, images/test_sc]\nnc: 10\nnames:\n" + names + "\n")
    (out / "data_tacotest.yaml").write_text(base + "test: images/test_taco\nnc: 10\nnames:\n" + names + "\n")
    (out / "data_sctest.yaml").write_text(base + "test: images/test_sc\nnc: 10\nnames:\n" + names + "\n")

    # 4) laporan
    print("Gambar SC dipakai per split:", dict(n_img), "| berkas hilang:", n_missing)
    print("Sesi SC:", len(set(split_of)), "->", dict(Counter(split_of.values())))
    print("Anotasi SC dibuang:", dict(dropped))
    print("Anotasi SC dipakai:", dict(kept))
    print("%-16s %6s %6s %9s %8s" % ("kelas", "train", "val", "test_taco", "test_sc"))
    splits = ("train", "val", "test_taco", "test_sc")
    cnt = {s: count_instances(out / "labels" / s) for s in splits}
    for i, n in enumerate(CLASSES):
        row = [cnt[s][i] for s in splits]
        flag = "  LEMAH" if row[0] < 30 else ""
        print("%-16s %6d %6d %9d %8d%s" % ((n,) + tuple(row) + (flag,)))


if __name__ == "__main__":
    main()
