"""Run: E:/trashrack-train/venv/Scripts/python.exe tests/test_audit_dataset.py"""
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))


def test_audit_dataset():
    from scripts.audit_dataset import audit_dataset, validate_line
    from PIL import Image

    assert validate_line('0 0.5 0.5 1 1', 2) == []
    for line in ('nan 0.5 0.5 1 1', '0 nan 0.5 1 1', '2 0.5 0.5 1 1',
                 '0.5 0.5 0.5 1 1', '0 0.5 0.5 0 1', '0 0.1 0.5 1 1',
                 '0 0.5 0.5 inf 1', '0 0.5 0.5 1', '-1 0.5 0.5 1 1'):
        assert validate_line(line, 2), line
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        for split in ('train', 'val'):
            (root / 'images' / split).mkdir(parents=True)
            (root / 'labels' / split).mkdir(parents=True)
        image = root / 'images/train/a.png'
        Image.new('RGB', (8, 8), 'red').save(image)
        (root / 'images/val/b.png').write_bytes(image.read_bytes())
        (root / 'labels/train/a.txt').write_text('0 0.5 0.5 1 1\n')
        (root / 'labels/val/b.txt').write_text('1 0.5 0.5 1 1\n')
        (root / 'images/train/bad.jpg').write_bytes(b'broken')
        (root / 'labels/train/orphan.txt').write_text('\n  \n0 nan 0.5 1 1\n\n')
        (root / 'data.yaml').write_text('path: ' + root.as_posix() + '\ntrain: images/train\nval: images/val\nnc: 2\nnames: [a, b]\n')
        before = {p: p.read_bytes() for p in root.rglob('*') if p.is_file()}
        report = audit_dataset(root / 'data.yaml')
        assert report['totals']['images'] == 3
        assert report['totals']['labels'] == 3
        assert report['totals']['objects'] == 3
        assert report['totals']['valid_objects'] == 2
        assert len(report['corrupt_images']) == 1
        assert len(report['missing_labels']) == 1
        assert len(report['orphan_labels']) == 1
        assert len(report['invalid_labels']) == 1
        assert report['invalid_labels'][0]['line'] == 3
        assert len(report['exact_duplicates']) == 1
        assert report['exact_duplicates'][0]['cross_partition']
        assert report['exact_duplicates'][0]['label_conflict']
        assert report['source_metadata_unchanged']
        assert all(p.read_bytes() == content for p, content in before.items())


def test_output_guard():
    import subprocess
    import yaml
    from scripts.audit_dataset import metadata

    with tempfile.TemporaryDirectory() as tmp:
        base = Path(tmp)
        root = base / 'dataset'
        external = base / 'external'
        for source in (root, external):
            (source / 'images/train').mkdir(parents=True)
            (source / 'labels/train').mkdir(parents=True)
        (base / 'configs').mkdir()
        config = base / 'configs/data.yaml'
        config.write_text(yaml.safe_dump({'path': '../dataset',
                          'train': (external / 'images/train').as_posix(), 'names': ['a']}))
        before = metadata(base)
        for source in (root, external / 'images/train', external / 'labels/train'):
            for output in (source, source / 'forbidden'):
                result = subprocess.run([sys.executable, 'scripts/audit_dataset.py',
                                         '--datasets', str(config), '--output', str(output)],
                                        cwd=Path(__file__).resolve().parents[1],
                                        capture_output=True, text=True)
                assert result.returncode == 2, result.stdout + result.stderr
                assert 'output must be outside dataset' in result.stderr, result.stderr
                assert metadata(base) == before


if __name__ == '__main__':
    test_output_guard()
    test_audit_dataset()
    print('PASS: output guard (external YAML/root/images/labels), label validation, counts, corrupt/missing pairs, cross-split conflict, read-only')
