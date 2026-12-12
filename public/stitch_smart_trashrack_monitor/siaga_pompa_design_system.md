---
name: "SMART-TRASHRACK"
description: "Sistem desain pemantauan live kamera sensor pendeteksi sampah pada screen rumah pompa dan kamera perangkat dengan gaya SaaS analitik modern yang bersih."
---

## Overview

**SMART-TRASHRACK** dirancang untuk operator ruang kontrol 24/7, petugas lapangan, dan masyarakat umum yang memantau aliran air serta akumulasi sampah pada bar screen rumah pompa maupun saluran drainase secara real-time. Gaya visual mengusung **Clean SaaS Analytics** dengan permukaan putih bersih (`#FFFFFF`), sidebar abu-abu sangat lembut (`#F9FAFB`), garis batas tipis `1px` (`#E5E7EB`), tombol aksi utama hitam pekat (`#111827`), serta lencana status pastel semantik yang langsung terbaca dalam satu pandangan.

## Colors

Palet menggunakan warna netral tajam (`#111827`) sebagai warna utama (`primary`) untuk CTA dan tab aktif, permukaan putih murni (`#FFFFFF`) untuk area kerja utama, permukaan sekunder (`#F9FAFB`) untuk sidebar navigasi dan header tabel, garis batas tipis (`#E5E7EB`), serta warna status semantik pastel untuk kategori dan tingkat keparahan deteksi sampah.

```yaml
colors:
  accent: "#DC2626"
  success: "#15803D"
  on-success: "#FFFFFF"
  success-container: "#DCFCE7"
  on-success-container: "#166534"
  warning: "#B45309"
  on-warning: "#FFFFFF"
  warning-container: "#FEF3C7"
  on-warning-container: "#92400E"
  light:
    primary: "#111827"
    on-primary: "#FFFFFF"
    primary-container: "#1F2937"
    on-primary-container: "#F9FAFB"
    secondary: "#2563EB"
    on-secondary: "#FFFFFF"
    secondary-container: "#DBEAFE"
    on-secondary-container: "#1E40AF"
    tertiary: "#7C3AED"
    on-tertiary: "#FFFFFF"
    tertiary-container: "#EDE9FE"
    on-tertiary-container: "#5B21B6"
    error: "#DC2626"
    on-error: "#FFFFFF"
    error-container: "#FEE2E2"
    on-error-container: "#991B1B"
    background: "#FFFFFF"
    on-background: "#111827"
    surface: "#FFFFFF"
    surface-dim: "#F3F4F6"
    surface-bright: "#FFFFFF"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#F9FAFB"
    surface-container: "#F3F4F6"
    surface-container-high: "#E5E7EB"
    surface-container-highest: "#D1D5DB"
    on-surface: "#111827"
    surface-variant: "#F3F4F6"
    on-surface-variant: "#6A707E"
    outline: "#9CA3AF"
    outline-variant: "#E5E7EB"
    inverse-surface: "#111827"
    inverse-on-surface: "#F9FAFB"
    inverse-primary: "#F9FAFB"
    shadow: "#000000"
    scrim: "#000000"
  dark:
    primary: "#F9FAFB"
    on-primary: "#111827"
    primary-container: "#374151"
    on-primary-container: "#F9FAFB"
    secondary: "#60A5FA"
    on-secondary: "#1B347D"
    secondary-container: "#1E40AF"
    on-secondary-container: "#DBEAFE"
    tertiary: "#A78BFA"
    on-tertiary: "#431A83"
    tertiary-container: "#5B21B6"
    on-tertiary-container: "#EDE9FE"
    error: "#F87171"
    on-error: "#641717"
    error-container: "#991B1B"
    on-error-container: "#FEE2E2"
    background: "#0F172A"
    on-background: "#F8FAFC"
    surface: "#0F172A"
    surface-dim: "#0F172A"
    surface-bright: "#1E293B"
    surface-container-lowest: "#020617"
    surface-container-low: "#1E293B"
    surface-container: "#1E293B"
    surface-container-high: "#334155"
    surface-container-highest: "#475569"
    on-surface: "#F8FAFC"
    surface-variant: "#334155"
    on-surface-variant: "#9FACBF"
    outline: "#64748B"
    outline-variant: "#334155"
    inverse-surface: "#F8FAFC"
    inverse-on-surface: "#0F172A"
    inverse-primary: "#111827"
    shadow: "#000000"
    scrim: "#000000"
```

## Typography

Sistem tipografi menggunakan **Inter** untuk seluruh judul, label navigasi, metrik, dan teks antarmuka agar bersih dan konsisten dengan gaya SaaS analitik modern, dipadukan dengan **JetBrains Mono** untuk cap waktu, koordinat GPS, ID kamera, dan angka telemetri `tabular-nums`.

```yaml
typography:
  display-lg:
    fontFamily: "Inter"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 40px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Inter"
    fontSize: 26px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Inter"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 32px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Inter"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: -0.15px
  title-lg:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  title-md:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  body-md:
    fontFamily: "Inter"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Inter"
    fontSize: 13px
    fontWeight: 600
    lineHeight: 18px
    letterSpacing: 0px
  label-md:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0px
  label-sm:
    fontFamily: "Inter"
    fontSize: 11px
    fontWeight: 600
    lineHeight: 14px
    letterSpacing: 0.1px
  mono-md:
    fontFamily: "JetBrains Mono"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 18px
    letterSpacing: 0px
  mono-sm:
    fontFamily: "JetBrains Mono"
    fontSize: 11px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0px
```

## Layout & Spacing

Tata letak menggunakan **App-Shell Sidebar Kiri (`240px`) + Area Kerja Utama Fluida** dengan top utility bar, sub-tab bergaris bawah, baris filter chip, dan grid 12-kolom untuk panel analitik serta tabel data. Jarak antar-zona utama menggunakan `20px`–`24px`, dengan padding kartu `16px`.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 40px
  page-margin: 24px
```

## Elevation & Depth

Hierarki kedalaman menggunakan **Flat Hairline Borders** (`1px solid #E5E7EB` via `border-light-outline-variant`) tanpa bayangan drop-shadow pada kartu maupun tabel. Pemisahan visual tercipta melalui kontras halus antara sidebar (`#F9FAFB`) dan kanvas utama (`#FFFFFF`).

## Shapes

Sudut membulat presisi (`8px` untuk kartu, tombol, dan filter chip; `6px` untuk item navigasi sidebar; `9999px` untuk lencana status pastel).

```yaml
rounded:
  sm: 6px
  DEFAULT: 8px
  md: 10px
  lg: 12px
  xl: 16px
  full: 9999px
```

## Motion & Micro-interaction

Transisi bersifat cepat dan fungsional. Pergantian status kamera atau filter tab merespons dalam `100ms`, sedangkan panel detail atau peringatan baru masuk dengan kurva deselerasi `220ms`. Tidak ada animasi dekoratif yang mengganggu fokus operator.

```yaml
motion:
  state-change:
    duration: 100ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Nada suara**: Ringkas, faktual, dan langsung ke tindakan operasional (contoh: `"Tumpukan plastik terdeteksi di Pintu Screen A1"` daripada `"Sistem mendeteksi adanya potensi gangguan"`).
- **Kapitalisasi**: Sentence case untuk label dan deskripsi peringatan; uppercase hanya untuk kode kamera atau badge status singkat (`LIVE`, `SIAGA 2`).
- **Terminologi**: Gunakan istilah baku operasional rumah pompa: *Screen* (bukan *saringan*), *Tinggi Muka Air (TMA)*, *Sumbatan*, *Kamera Sensor*, dan *Log Deteksi*.
- **Format angka & waktu**: Gunakan satuan metrik (`cm`, `%`, `m³/dtk`), format waktu 24 jam (`14:32:08 WIB`), dan `tabular-nums` pada semua nilai sensor.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Alert** → `@components/alert.html` — `alert-info`
- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`
