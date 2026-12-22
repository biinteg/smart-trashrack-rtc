"""Read-only YOLO detection dataset audit. No Ultralytics cache, training or downloads.

Run with training venv: python scripts/audit_dataset.py --output <NEW directory>
"""
import argparse
from collections import defaultdict
from datetime import datetime, timezone
import hashlib
import json
import math
from pathlib import Path

from PIL import Image
import yaml

IMAGE_SUFFIXES = {'.jpg', '.jpeg', '.png', '.bmp', '.tif', '.tiff', '.webp', '.mpo', '.dng', '.pfm', '.heic'}


def validate_line(line, nc):
    """Reject non-detection rows, invalid class, nonfinite and out-of-image boxes.

    1e-6 tolerance on box edges allows six-decimal preparation rounding only.
    """
    fields = line.split()
    if len(fields) != 5:
        return ['expected 5 fields']
    try:
        cid, x, y, w, h = map(float, fields)
    except ValueError:
        return ['nonnumeric field']
    if not all(math.isfinite(v) for v in (cid, x, y, w, h)):
        return ['nonfinite field']
    errors = []
    if not cid.is_integer() or not 0 <= cid < nc:
        errors.append('class outside integer [0,nc)')
    if not (0 <= x <= 1 and 0 <= y <= 1 and 0 < w <= 1 and 0 < h <= 1):
        errors.append('center/size outside normalized range or degenerate box')
    if min(x - w / 2, y - h / 2) < -1e-6 or max(x + w / 2, y + h / 2) > 1 + 1e-6:
        errors.append('box extends outside image')
    return errors


def metadata(root):
    return {str(p): (p.stat().st_size, p.stat().st_mtime_ns)
            for p in root.rglob('*') if p.is_file()}


def dataset_paths(yaml_path):
    yaml_path = Path(yaml_path).resolve()
    config = yaml.safe_load(yaml_path.read_text(encoding='utf-8-sig'))
    root = Path(config.get('path', yaml_path.parent))
    if not root.is_absolute():
        root = yaml_path.parent / root
    root = root.resolve()
    sources = []
    for partition in ('train', 'val', 'test'):
        dirs = config.get(partition, [])
        for directory in dirs if isinstance(dirs, list) else [dirs]:
            image_dir = (root / directory).resolve()
            if not image_dir.is_dir() or 'images' not in image_dir.parts:
                raise ValueError(f'Expected images directory: {image_dir}')
            parts = list(image_dir.parts)
            parts[len(parts) - 1 - parts[::-1].index('images')] = 'labels'
            label_dir = Path(*parts).resolve()
            if not label_dir.is_dir():
                raise ValueError(f'Missing labels directory: {label_dir}')
            sources.append((partition, image_dir, label_dir))
    return config, root, sources


def audit_dataset(yaml_path):
    yaml_path = Path(yaml_path).resolve()
    config, root, sources = dataset_paths(yaml_path)
    before = metadata(root)
    raw_names = config['names']
    names = dict(enumerate(raw_names)) if isinstance(raw_names, list) else {int(k): v for k, v in raw_names.items()}
    nc = int(config.get('nc', len(names)))
    if set(names) != set(range(nc)):
        raise ValueError('names must have contiguous IDs matching nc')
    report = {'dataset': root.as_posix(), 'yaml': yaml_path.as_posix(),
              'created_utc': datetime.now(timezone.utc).isoformat(), 'classes': names,
              'splits': {}, 'invalid_labels': [], 'corrupt_images': [],
              'missing_labels': [], 'orphan_labels': [], 'ambiguous_pairs': [],
              'exact_duplicates': [], 'near_duplicates': [],
              'near_duplicate_method': 'Pillow 64-bit dHash, Hamming <=4, cross-partition only; exact SHA256 excluded. Candidates, not proof. Not all visual duplicates detected.',
              'box_edge_tolerance': 1e-6,
              'notes': ['objects counts all nonblank label rows, including orphan and invalid rows; valid_objects excludes invalid rows.',
                        'Per-class objects include rows with parseable valid class IDs; images_per_class uses valid boxes paired with images.',
                        'Label conflict compares sorted numeric rows, ignoring row order/whitespace; missing labels are distinct.',
                        'Exact duplicate search covers all configured partitions; near duplicates are heuristic candidates only.',
                        'SC extended mappings in prepare_scfloatwaste.py are assumptions, not independently verified semantic ground truth.']}
    hashes = defaultdict(list)
    records = []
    label_signatures = {}
    seen_dirs = set()
    for partition in ('train', 'val', 'test'):
        for source_partition, image_dir, label_dir in sources:
            if source_partition != partition:
                continue
            if image_dir in seen_dirs:
                raise ValueError(f'Directory configured more than once: {image_dir}')
            seen_dirs.add(image_dir)
            split = image_dir.name
            if split in report['splits']:
                raise ValueError(f'Duplicate split name: {split}')
            images = sorted(p for p in image_dir.rglob('*') if p.is_file() and p.suffix.lower() in IMAGE_SUFFIXES)
            labels = sorted(label_dir.rglob('*.txt'))
            stats = {'partition': partition, 'images': len(images), 'labels': len(labels),
                     'objects': 0, 'valid_objects': 0, 'empty_labels': 0,
                     'objects_per_class': {name: 0 for name in names.values()},
                     'valid_objects_per_class': {name: 0 for name in names.values()},
                     'images_per_class': {name: 0 for name in names.values()}}
            report['splits'][split] = stats
            image_pairs = defaultdict(list)
            for image in images:
                image_pairs[image.relative_to(image_dir).with_suffix('.txt')].append(image)
            label_classes = {}
            for label in labels:
                rel = label.relative_to(label_dir)
                if rel not in image_pairs:
                    report['orphan_labels'].append(label.as_posix())
                try:
                    lines = [(number, line) for number, line in enumerate(
                        label.read_text(encoding='utf-8-sig').splitlines(), 1) if line.strip()]
                except (OSError, UnicodeError) as exc:
                    report['invalid_labels'].append({'path': label.as_posix(), 'line': None, 'errors': [str(exc)]})
                    label_signatures[label] = ('unreadable',)
                    continue
                stats['empty_labels'] += not lines
                stats['objects'] += len(lines)
                signatures, classes = [], set()
                for line_no, line in lines:
                    errors = validate_line(line, nc)
                    try:
                        values = tuple(float(v) for v in line.split())
                        signatures.append(repr(values))
                        cid = values[0]
                        if math.isfinite(cid) and cid.is_integer() and int(cid) in names:
                            stats['objects_per_class'][names[int(cid)]] += 1
                    except (ValueError, IndexError):
                        signatures.append(line.strip())
                    if errors:
                        report['invalid_labels'].append({'path': label.as_posix(), 'line': line_no, 'text': line, 'errors': errors})
                    else:
                        cid = int(float(line.split()[0]))
                        stats['valid_objects'] += 1
                        stats['valid_objects_per_class'][names[cid]] += 1
                        classes.add(cid)
                label_signatures[label] = tuple(sorted(signatures))
                label_classes[label] = classes
            for rel, paired in image_pairs.items():
                if len(paired) > 1:
                    report['ambiguous_pairs'].append([p.as_posix() for p in paired])
                label = label_dir / rel
                if not label.is_file():
                    report['missing_labels'].extend(p.as_posix() for p in paired)
                for image in paired:
                    for cid in label_classes.get(label, set()):
                        stats['images_per_class'][names[cid]] += 1
                    record = {'path': image.as_posix(), 'split': split, 'partition': partition,
                              'label': label.as_posix() if label.is_file() else None}
                    try:
                        with image.open('rb') as stream:
                            digest = hashlib.file_digest(stream, 'sha256').hexdigest()
                    except OSError as exc:
                        report['corrupt_images'].append({'path': image.as_posix(), 'error': str(exc)})
                        continue
                    record['sha256'] = digest
                    hashes[digest].append(record)
                    try:
                        with Image.open(image) as im:
                            im.verify()
                        with Image.open(image) as im:
                            im.load()
                            # ponytail: dHash misses crops/rotations; use reviewed embeddings if needed.
                            thumb = im.convert('L').resize((9, 8), Image.Resampling.LANCZOS)
                            small = thumb.tobytes()
                            dhash = sum((small[y * 9 + x] > small[y * 9 + x + 1]) << (y * 8 + x)
                                        for y in range(8) for x in range(8))
                        records.append((record, dhash))
                    except (OSError, ValueError, Image.DecompressionBombError) as exc:
                        report['corrupt_images'].append({'path': image.as_posix(), 'error': str(exc)})
    for digest, members in sorted(hashes.items()):
        if len(members) > 1:
            signatures = {label_signatures.get(Path(m['label']), ('missing',)) if m['label'] else ('missing',) for m in members}
            report['exact_duplicates'].append({'sha256': digest, 'members': members,
                                              'cross_partition': len({m['partition'] for m in members}) > 1,
                                              'cross_split': len({m['split'] for m in members}) > 1,
                                              'label_conflict': len(signatures) > 1})
    for i, (left, lh) in enumerate(records):
        for right, rh in records[i + 1:]:
            if left['partition'] == right['partition'] or left['sha256'] == right['sha256']:
                continue
            distance = (lh ^ rh).bit_count()
            if distance <= 4:
                report['near_duplicates'].append({'left': left['path'], 'right': right['path'], 'hamming': distance})
    keys = ('images', 'labels', 'objects', 'valid_objects', 'empty_labels')
    report['totals'] = {key: sum(s[key] for s in report['splits'].values()) for key in keys}
    assert report['totals']['valid_objects'] == sum(sum(s['valid_objects_per_class'].values()) for s in report['splits'].values())
    report['source_metadata_unchanged'] = before == metadata(root)
    if not report['source_metadata_unchanged']:
        raise RuntimeError('Source file list/size/mtime changed during audit; audit is not stable')
    report['verified_source_files'] = len(before)
    return report


def markdown(report):
    lines = [f"# Audit {Path(report['dataset']).name}", '', f"Sumber: `{report['dataset']}`", '',
             '| Split | Gambar | Label | Objek | Objek valid | Label kosong |', '|---|---:|---:|---:|---:|---:|']
    for split, stats in report['splits'].items():
        lines.append(f"| {split} | " + ' | '.join(str(stats[k]) for k in ('images', 'labels', 'objects', 'valid_objects', 'empty_labels')) + ' |')
    lines += ['', '| Split | Kelas | Objek | Objek valid | Gambar berkelas |', '|---|---|---:|---:|---:|']
    for split, stats in report['splits'].items():
        for name in report['classes'].values():
            lines.append(f"| {split} | {name} | {stats['objects_per_class'][name]} | {stats['valid_objects_per_class'][name]} | {stats['images_per_class'][name]} |")
    lines += ['', '## Temuan', '']
    for key in ('invalid_labels', 'corrupt_images', 'missing_labels', 'orphan_labels', 'ambiguous_pairs', 'exact_duplicates', 'near_duplicates'):
        lines.append(f"- {key}: {len(report[key])}")
    groups = report['exact_duplicates']
    lines += [f"- exact lintas partisi train/val/test: {sum(g['cross_partition'] for g in groups)} grup",
              f"- exact konflik label: {sum(g['label_conflict'] for g in groups)} grup",
              f"- Metadata sumber tetap: {report['source_metadata_unchanged']} ({report['verified_source_files']} berkas; daftar/ukuran/mtime)",
              '', '## Batas audit', '', report['near_duplicate_method'], '', *report['notes'], '',
              'Rincian path, label invalid, grup SHA256 dan kandidat near-duplicate tersedia di JSON pendamping. Tidak ada training atau perubahan label/split/cache.']
    return '\n'.join(lines) + '\n'


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--datasets', nargs='+', default=['E:/trashrack-data/yolo_v2/data.yaml', 'E:/trashrack-data/yolo_v3/data.yaml'])
    parser.add_argument('--output', required=True, type=Path, help='New output directory; existing directory refused')
    args = parser.parse_args()
    output = args.output.resolve()
    for dataset in args.datasets:
        _, root, sources = dataset_paths(dataset)
        for source in [root, *(directory for _, images, labels in sources for directory in (images, labels))]:
            if output == source or source in output.parents:
                parser.error('output must be outside dataset')
    output.mkdir(parents=True, exist_ok=False)
    for dataset in args.datasets:
        report = audit_dataset(dataset)
        stem = Path(report['dataset']).name
        with (output / f'{stem}.json').open('x', encoding='utf-8') as stream:
            json.dump(report, stream, ensure_ascii=False, indent=2, allow_nan=False)
        with (output / f'{stem}.md').open('x', encoding='utf-8') as stream:
            stream.write(markdown(report))
        print(json.dumps({'dataset': stem, 'totals': report['totals'],
                          'issues': {key: len(report[key]) for key in ('invalid_labels', 'corrupt_images', 'missing_labels', 'orphan_labels', 'exact_duplicates', 'near_duplicates')},
                          'source_metadata_unchanged': report['source_metadata_unchanged'],
                          'output': output.as_posix()}, ensure_ascii=False), flush=True)


if __name__ == '__main__':
    main()
