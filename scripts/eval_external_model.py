"""Evaluasi model eksternal (kelas berbeda) pada test gabungan proyek ini.

Label proyek dipetakan ke kelas model eksternal lewat VARIANTS; kelas yang tidak
dipetakan dibuang. Dipakai untuk membandingkan model pihak ketiga dengan v2 secara
adil pada gambar yang sama. Contoh yang pernah diuji: gianlucasposito/YOLO-Waste-Detection
(Glass, Metal, Paper, Plastic, Waste), hasilnya di bawah v2 pada semua kelas.

  E:/trashrack-train/venv/Scripts/python.exe scripts/eval_external_model.py --weights ext/best_model.pt
"""
import argparse
import os
import shutil
from pathlib import Path

SRC = Path("E:/trashrack-data/yolo_v2")
OUT = Path("E:/trashrack-data/ext_eval")
EXT_NAMES = ["Glass", "Metal", "Paper", "Plastic", "Waste"]
# id kelas proyek -> id kelas model eksternal
# proyek: 0 botol, 2 styrofoam, 3 kaleng, 7 kaca, 8 kardus
VARIANTS = {
    "A_glass_metal_paper": {7: 0, 3: 1, 8: 2},
    "B_plastic_from_botol": {0: 3},
    "C_plastic_from_styrofoam": {2: 3},
}


def build(name, mp):
    for kind in ("images", "labels"):
        (OUT / name / kind / "test").mkdir(parents=True, exist_ok=True)
    n_gt = {}
    for sp in ("test_taco", "test_sc"):
        for img in (SRC / "images" / sp).glob("*"):
            dst = OUT / name / "images" / "test" / img.name
            if not dst.exists():
                try:
                    os.link(img, dst)
                except OSError:
                    shutil.copy2(img, dst)
            lab = SRC / "labels" / sp / (img.stem + ".txt")
            lines = []
            if lab.exists():
                for line in lab.read_text().splitlines():
                    p = line.split()
                    if p and int(p[0]) in mp:
                        lines.append(" ".join([str(mp[int(p[0])])] + p[1:]))
                        n_gt[mp[int(p[0])]] = n_gt.get(mp[int(p[0])], 0) + 1
            (OUT / name / "labels" / "test" / (img.stem + ".txt")).write_text("\n".join(lines) + ("\n" if lines else ""))
    names = "\n".join(f"  {i}: {n}" for i, n in enumerate(EXT_NAMES))
    y = OUT / name / "data.yaml"
    y.write_text(f"path: {(OUT / name).as_posix()}\ntrain: images/test\nval: images/test\ntest: images/test\nnc: 5\nnames:\n{names}\n")
    return y, n_gt


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--weights", default="E:/trashrack-train/ext/best_model.pt")
    args = ap.parse_args()

    from ultralytics import YOLO

    model = YOLO(args.weights)
    for name, mp in VARIANTS.items():
        y, n_gt = build(name, mp)
        r = model.val(data=str(y), split="test", device=0, plots=False, verbose=False)
        print("EXT[%s] GT instances %s" % (name, {EXT_NAMES[k]: v for k, v in n_gt.items()}))
        idx = list(r.box.ap_class_index)
        for k in n_gt:
            if k in idx:
                j = idx.index(k)
                print("EXT[%s] %s AP50 %.3f P %.3f R %.3f" % (name, EXT_NAMES[k], r.box.ap50[j], r.box.p[j], r.box.r[j]))
            else:
                print("EXT[%s] %s tidak muncul di metrik" % (name, EXT_NAMES[k]))


if __name__ == "__main__":
    main()
