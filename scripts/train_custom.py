"""Latih yolo26n untuk 10 kelas sampah di GPU lalu evaluasi pada split test.

Pakai venv latih (torch CUDA), bukan python sistem:
  E:/trashrack-train/venv/Scripts/python.exe scripts/train_custom.py --version v2

  v1 = TACO saja                 (data: E:/trashrack-data/yolo,    dibuat prepare_taco.py)
  v2 = TACO + SC-FloatWaste      (data: E:/trashrack-data/yolo_v2, dibuat prepare_scfloatwaste.py)

Di Windows pemanggilan train HARUS di bawah `if __name__ == "__main__"`, kalau tidak
multiprocessing menimbulkan RuntimeError dan proses menggantung.
"""
import argparse

DATA_ROOT = "E:/trashrack-data"
RUNS = "E:/trashrack-train/runs"

# versi -> (folder data, [(tag evaluasi, nama yaml)])
VERSIONS = {
    "v1": ("yolo", [("TACO-test", "data.yaml")]),
    "v2": ("yolo_v2", [("TACO-test", "data_tacotest.yaml"), ("SC-test", "data_sctest.yaml"), ("GABUNGAN", "data.yaml")]),
    # v3 = v2 + pemetaan SC --extended (Packaging->sachet, Other_packaging->kantong, T_wood->organik)
    "v3": ("yolo_v3", [("TACO-test", "data_tacotest.yaml"), ("SC-test", "data_sctest.yaml"), ("GABUNGAN", "data.yaml")]),
}


def evaluate(weights, data_dir, evals):
    from ultralytics import YOLO

    model = YOLO(weights)
    for tag, yaml_name in evals:
        r = model.val(data=f"{DATA_ROOT}/{data_dir}/{yaml_name}", split="test", device=0, plots=False)
        print("TEST[%s] mAP50 %.4f mAP50-95 %.4f P %.4f R %.4f" % (tag, r.box.map50, r.box.map, r.box.mp, r.box.mr))
        present = list(r.box.ap_class_index)
        for i, n in r.names.items():
            if i in present:
                print("CLS[%s] %s AP50 %.3f" % (tag, n, r.box.ap50[present.index(i)]))
            else:
                print("CLS[%s] %s tidak ada di test" % (tag, n))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--version", choices=sorted(VERSIONS), required=True)
    ap.add_argument("--base", default="yolo26n.pt")
    ap.add_argument("--name", default=None, help="nama run (default = --version); pakai nama baru agar run lama tidak tertimpa")
    ap.add_argument("--epochs", type=int, default=150)
    ap.add_argument("--patience", type=int, default=30)
    ap.add_argument("--batch", type=int, default=16)
    ap.add_argument("--imgsz", type=int, default=640)
    ap.add_argument("--eval-only", action="store_true", help="lewati latih, hanya evaluasi best.pt")
    args = ap.parse_args()

    from ultralytics import YOLO

    data_dir, evals = VERSIONS[args.version]
    run = args.name or args.version
    if not args.eval_only:
        YOLO(args.base).train(
            data=f"{DATA_ROOT}/{data_dir}/data.yaml", epochs=args.epochs, patience=args.patience,
            imgsz=args.imgsz, batch=args.batch, workers=2, device=0, cos_lr=True, close_mosaic=10,
            project=RUNS, name=run, exist_ok=True,
        )
    evaluate(f"{RUNS}/{run}/weights/best.pt", data_dir, evals)


if __name__ == "__main__":
    main()
