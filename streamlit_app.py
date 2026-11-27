import os
import sys
from pathlib import Path
from datetime import datetime
from PIL import Image, ImageDraw
import numpy as np
import pandas as pd
import streamlit as st

# Pastikan path modul terdaftar
BASE_DIR = Path(__file__).resolve().parent
sys.path.append(str(BASE_DIR))

# Impor fungsi detektor dummy dan database manager
from detector import simulate_detection
from src.database.db_manager import DatabaseManager

# Konfigurasi Halaman Streamlit
st.set_page_config(
    page_title="Smart Trashrack RTC - Pemantauan Pintu Air",
    page_icon="🌊",
    layout="wide",
    initial_sidebar_state="expanded"
)

# Inisialisasi Database SQLite
DB_PATH = os.path.join(str(BASE_DIR), "database", "logs.db")
db = DatabaseManager(db_path=DB_PATH)

def generate_default_sample() -> Image.Image:
    """Membuat gambar sintetis berpola saringan trash rack untuk pengujian cepat."""
    w, h = 720, 480
    img = Image.new("RGB", (w, h), color=(30, 60, 90)) # Warna air sungai
    draw = ImageDraw.Draw(img)
    
    # Gambar kisi-kisi jeruji trash rack (garis vertikal)
    rack_top, rack_bottom = int(h * 0.15), int(h * 0.88)
    rack_left, rack_right = int(w * 0.08), int(w * 0.92)
    
    # Border trash rack
    draw.rectangle([rack_left, rack_top, rack_right, rack_bottom], outline=(180, 190, 200), width=6)
    
    # Batang jeruji vertikal
    bar_spacing = 35
    for x in range(rack_left + bar_spacing, rack_right, bar_spacing):
        draw.line([(x, rack_top), (x, rack_bottom)], fill=(120, 130, 140), width=3)
        
    return img

def render_status_alert(status: str, total_pct: float):
    """Menampilkan banner status kondisi saringan trash rack."""
    if status == "NORMAL":
        st.success(
            f"✅ **STATUS: NORMAL (Aliran Bersih - {total_pct}% Tutupan)**\n\n"
            "Kapasitas saringan air masih optimal. Aliran air berjalan lancar tanpa hambatan berarti."
        )
    elif status == "WASPADA":
        st.warning(
            f"⚠️ **STATUS: WASPADA (Sampah Mulai Menumpuk - {total_pct}% Tutupan)**\n\n"
            "Timbunan sampah terdeteksi signifikan. Disarankan memantau pintu air dan bersiap membersihkan."
        )
    else:
        st.error(
            f"🚨 **STATUS: BAHAYA (Penyumbatan Kritis - {total_pct}% Tutupan)**\n\n"
            "Level sampah melebihi ambang batas aman! Segera lakukan pembersihan manual atau aktifkan alat pengeruk sampah."
        )

def main():
    # Header Aplikasi
    st.title("🌊 Sistem Pemantauan Sampah Saringan Pintu Air")
    st.caption("Smart Trashrack Real-Time Control & Monitoring System | AI Computer Vision Simulation")
    st.markdown("---")

    # ==================== SIDEBAR ====================
    with st.sidebar:
        st.header("⚙️ Informasi & Kontrol")
        st.markdown(
            "Aplikasi ini menyimulasikan sistem pendeteksi akumulasi sampah pada saringan pintu air (*trash rack*). "
            "Sistem mengklasifikasikan sampah menjadi dua kategori utama:\n"
            "- 🟢 **Organik**: Ranting, kayu, dedaunan, eceng gondok.\n"
            "- 🔴 **Anorganik**: Botol plastik, kantong kresek, styrofoam, dsb."
        )
        st.markdown("---")

        st.subheader("📊 Ambang Batas Tutupan:")
        st.write("🟢 **< 30%** : NORMAL (Aman)")
        st.write("🟡 **30% - 69%** : WASPADA (Perhatian)")
        st.write("🔴 **≥ 70%** : BAHAYA (Kritis)")
        st.markdown("---")

        st.subheader("📁 Database Status")
        st.code(f"SQLite: {Path(DB_PATH).name}", language="text")
        
        # Reset Database Option
        with st.expander("🗑️ Kelola Database"):
            if st.button("Hapus Seluruh Riwayat Log", type="secondary", use_container_width=True):
                db.clear_all_logs()
                st.toast("Seluruh log berhasil dihapus!", icon="🗑️")
                st.rerun()

    # ==================== BAGIAN UTAMA: UNGGAH & DETEKSI ====================
    st.subheader("📸 1. Pengunggahan Citra Saringan Air (Trash Rack)")
    
    col_input1, col_input2 = st.columns([2, 1])
    with col_input1:
        uploaded_file = st.file_uploader(
            "Pilih foto sampah saringan pintu air dari komputer:",
            type=["jpg", "jpeg", "png"],
            help="Format yang didukung: JPG, JPEG, PNG"
        )
    with col_input2:
        st.write("**Opsi Alternatif:**")
        use_sample = st.checkbox("Gunakan Gambar Sampel Pintu Air Sintetis", value=False)

    # Menentukan gambar aktif
    active_image = None
    filename_label = "sample_trashrack.png"

    if uploaded_file is not None:
        active_image = Image.open(uploaded_file).convert("RGB")
        filename_label = uploaded_file.name
    elif use_sample:
        active_image = generate_default_sample()
        filename_label = "sample_pintu_air_sintetis.png"

    # Jalankan proses jika ada gambar yang diinput
    if active_image is not None:
        st.markdown("---")
        st.subheader("🔍 2. Pratinjau Citra & Hasil Analisis Deteksi")

        # Tombol jalankan analisis
        btn_analyze = st.button("🚀 Jalankan Analisis Deteksi Sampah", type="primary")

        # Inisialisasi session_state agar hasil analisis tidak hilang saat tombol simpan ditekan
        if "last_result" not in st.session_state or btn_analyze:
            with st.spinner("Sedang memproses citra saringan & menyimulasikan deteksi AI..."):
                analysis_result = simulate_detection(active_image)
                analysis_result["filename"] = filename_label
                st.session_state["last_result"] = analysis_result
                st.session_state["active_img_cache"] = active_image

        res = st.session_state["last_result"]
        img_to_show = st.session_state.get("active_img_cache", active_image)

        # 1. Tampilkan Pratinjau Gambar Berdampingan
        col_img_left, col_img_right = st.columns(2)
        with col_img_left:
            st.markdown("#### 🖼️ Pratinjau Foto Asli")
            st.image(img_to_show, caption=f"File: {res['filename']}", use_column_width=True)

        with col_img_right:
            st.markdown("#### 🎯 Hasil Deteksi AI & Anotasi")
            st.image(
                res["annotated_image"],
                caption=f"Anotasi: Organik (Hijau) | Anorganik (Merah/Oranye)",
                use_column_width=True
            )

        # 2. Tampilkan Alert Status
        st.markdown("---")
        render_status_alert(res["status"], res["total_percentage"])

        # 3. Tampilkan Metrik Persentase Tutupan
        st.markdown("#### 📈 Rincian Persentase Tutupan Sampah:")
        m1, m2, m3, m4 = st.columns(4)
        with m1:
            st.metric(
                label="🌿 Sampah Organik",
                value=f"{res['organic_percentage']}%",
                delta=f"{res['organic_count']} objek terdeteksi",
                delta_color="normal"
            )
        with m2:
            st.metric(
                label="🥤 Sampah Anorganik",
                value=f"{res['inorganic_percentage']}%",
                delta=f"{res['inorganic_count']} objek terdeteksi",
                delta_color="inverse"
            )
        with m3:
            st.metric(
                label="📊 Total Tutupan Trash Rack",
                value=f"{res['total_percentage']}%",
                delta="Rasio Akumulasi"
            )
        with m4:
            st.metric(
                label="🚨 Status Sistem",
                value=res["status"],
                delta="Level Bahaya" if res["status"] == "BAHAYA" else "Kondisi Aliran"
            )

        # Progress bar visual untuk persentase total tutupan
        progress_val = min(1.0, max(0.0, res["total_percentage"] / 100.0))
        st.progress(progress_val, text=f"Tingkat Hambatan Saringan: {res['total_percentage']}% dari Kapasitas Maksimal")

        # 4. Form / Tombol Simpan ke Database SQLite
        st.markdown("---")
        col_save_btn, col_note = st.columns([1, 2])
        with col_note:
            custom_note = st.text_input(
                "Catatan Tambahan (Opsional):",
                placeholder="Contoh: Kondisi setelah hujan deras, pintu air sektor 1"
            )
        with col_save_btn:
            st.write("")
            st.write("")
            if st.button("💾 Simpan Hasil Analisis ke Database", type="primary", use_container_width=True):
                new_id = db.insert_log(
                    filename=res["filename"],
                    organic_percentage=res["organic_percentage"],
                    inorganic_percentage=res["inorganic_percentage"],
                    total_percentage=res["total_percentage"],
                    organic_count=res["organic_count"],
                    inorganic_count=res["inorganic_count"],
                    status=res["status"],
                    notes=custom_note if custom_note else "Pemeriksaan berkala"
                )
                st.success(f"✅ Data analisis berhasil disimpan ke SQLite! (ID Log: #{new_id})")
                st.toast("Hasil berhasil disimpan ke database!", icon="💾")

    else:
        st.info("👆 Silakan unggah foto sampah saringan pintu air di atas atau centang opsi 'Gunakan Gambar Sampel' untuk memulai.")

    # ==================== BAGIAN TABEL RIWAYAT LOG DATABASE ====================
    st.markdown("---")
    st.subheader("📋 3. Riwayat Analisis Pintu Air (Database: `database/logs.db`)")

    # Ambil data dari SQLite
    logs = db.get_recent_logs(limit=100)

    col_tbl_ctrl1, col_tbl_ctrl2 = st.columns([3, 1])
    with col_tbl_ctrl2:
        if st.button("🔄 Muat Ulang Riwayat", use_container_width=True):
            st.rerun()

    if logs:
        df = pd.DataFrame(logs)
        
        # Format kolom agar lebih informatif dan mudah dibaca
        rename_map = {
            "id": "ID",
            "timestamp": "Waktu Analisis",
            "filename": "Nama File",
            "organic_percentage": "% Organik",
            "inorganic_percentage": "% Anorganik",
            "total_percentage": "% Total Tutupan",
            "organic_count": "Jml Organik",
            "inorganic_count": "Jml Anorganik",
            "status": "Status Pintu Air",
            "notes": "Catatan"
        }
        display_df = df.rename(columns=rename_map)

        # Tampilkan metrik ringkasan riwayat
        c1, c2, c3, c4 = st.columns(4)
        c1.metric("Total Pemeriksaan", f"{len(df)} kali")
        avg_total = round(df["total_percentage"].mean(), 1)
        c2.metric("Rata-Rata Tutupan", f"{avg_total}%")
        bahaya_count = len(df[df["status"] == "BAHAYA"])
        c3.metric("Insiden Bahaya", f"{bahaya_count} kali")
        last_time = df.iloc[0]["timestamp"] if not df.empty else "-"
        c4.metric("Pemeriksaan Terakhir", str(last_time))

        # Tampilkan Dataframe Interaktif
        st.dataframe(
            display_df,
            use_container_width=True,
            hide_index=True
        )

        # Opsi Ekspor CSV
        csv_data = display_df.to_csv(index=False).encode("utf-8")
        st.download_button(
            label="📥 Unduh Riwayat sebagai File CSV",
            data=csv_data,
            file_name=f"riwayat_trashrack_{datetime.now().strftime('%Y%m%d_%H%M%S')}.csv",
            mime="text/csv"
        )
    else:
        st.warning("Belum ada riwayat analisis yang tersimpan di database. Lakukan deteksi dan klik 'Simpan Hasil Analisis ke Database' di atas.")

if __name__ == "__main__":
    main()
