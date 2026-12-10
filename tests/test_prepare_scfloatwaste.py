import importlib.util
from pathlib import Path

_spec = importlib.util.spec_from_file_location(
    "prepare_scfloatwaste", Path(__file__).resolve().parents[1] / "scripts" / "prepare_scfloatwaste.py"
)
m = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(m)


def test_convert_bbox_normalizes_center_format():
    cx, cy, w, h = m.convert_bbox([100, 50, 200, 100], 1000, 500)
    assert (round(cx, 3), round(cy, 3), round(w, 3), round(h, 3)) == (0.2, 0.2, 0.2, 0.2)


def test_convert_bbox_clips_to_image():
    cx, cy, w, h = m.convert_bbox([-50, 0, 100, 100], 200, 100)
    assert round(w, 3) == 0.25 and round(cx, 3) == 0.125


def test_convert_bbox_degenerate_returns_none():
    assert m.convert_bbox([10, 10, 0, 50], 100, 100) is None
    assert m.convert_bbox([500, 10, 20, 20], 100, 100) is None


def test_session_key_strips_frame_suffix():
    assert m.session_key("images/Indonesia/bandung_citarik5_2024_october_8_6_frame_0013.jpg") == (
        "bandung_citarik5_2024_october_8_6"
    )
    assert m.session_key("a_frame_0001.jpg") == m.session_key("a_frame_0099.jpg")


def test_split_groups_deterministic_and_covers_all():
    keys = [f"s{i}" for i in range(40)]
    a = m.split_groups(keys, seed=1)
    assert a == m.split_groups(keys, seed=1)
    assert set(a) == set(keys)
    assert set(a.values()) == {"train", "val", "test"}
    assert sum(v == "train" for v in a.values()) == 28


def test_mapping_targets_valid_and_sachet_not_auto_mapped():
    assert set(m.SC_TO_PROJECT.values()) <= set(m.CLASSES)
    assert set(m.SC_EXTENDED.values()) <= set(m.CLASSES)
    # mode default (strict) tidak memetakan kelas yang meragukan
    assert not {"Packaging", "Other_packaging", "S_bubblewrap", "T_wood/timber"} & set(m.SC_TO_PROJECT)
    assert m.SC_TO_PROJECT["D_polystyrene"] == "styrofoam"
    # mode --extended: pemetaan tambahan tidak menimpa pemetaan strict
    assert not set(m.SC_EXTENDED) & set(m.SC_TO_PROJECT)
    assert m.SC_EXTENDED["Packaging"] == "kemasan_sachet"
    assert m.SC_EXTENDED["Other_packaging"] == "kantong_plastik"
    assert m.SC_EXTENDED["T_wood/timber"] == "sampah_organik"
