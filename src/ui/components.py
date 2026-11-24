import streamlit as st
from typing import Dict, Any

def render_sidebar() -> Dict[str, Any]:
    """Merender menu sidebar kontrol aplikasi."""
    st.sidebar.title("⚙️ Kontrol Sistem")
    st.sidebar.markdown("---")
    
    st.sidebar.subheader("🤖 Konfigurasi Model")
    conf_thresh = st.sidebar.slider("Confidence Threshold", 0.1, 1.0, 0.45, 0.05)
    iou_thresh = st.sidebar.slider("IOU Threshold", 0.1, 1.0, 0.50, 0.05)
    
    st.sidebar.markdown("---")
    st.sidebar.subheader("📐 Pengaturan Trash Rack")
    show_roi = st.sidebar.checkbox("Tampilkan Area Rack (ROI)", value=True)
    auto_log = st.sidebar.checkbox("Simpan Log Otomatis ke DB", value=True)
    
    return {
        "conf_thresh": conf_thresh,
        "iou_thresh": iou_thresh,
        "show_roi": show_roi,
        "auto_log": auto_log
    }

def render_status_badge(status: str):
    """Menampilkan indikator status trash rack."""
    if status == "NORMAL":
        st.success("🟢 STATUS: NORMAL (Aliran Bersih)")
    elif status == "WARNING":
        st.warning("🟡 STATUS: WASPADA (Sampah Mulai Menumpuk)")
    else:
        st.error("🔴 STATUS: BAHAYA (Pembersihan Diperlukan Segera!)")

def render_metrics(percentage: float, count: int, status: str):
    """Menampilkan card metrik utama."""
    col1, col2, col3 = st.columns(3)
    with col1:
        st.metric(label="📊 Persentase Sampah", value=f"{percentage:.1f}%")
    with col2:
        st.metric(label="🗑️ Jumlah Objek Terdeteksi", value=count)
    with col3:
        st.metric(label="⚠️ Level Peringatan", value=status)
