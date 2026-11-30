/** Bank soal ujian (STS/SAS/SAT/ASAJ) yang dikumpulkan pengelola (mis. OSIS). Aman dipakai di server maupun klien. */

export const TINGKAT_KELAS = ["X", "XI", "XII"] as const;
export type TingkatKelas = (typeof TINGKAT_KELAS)[number];

export const JENIS_UJIAN = ["STS", "SAS", "SAT", "ASAJ", "Lainnya"] as const;
export type JenisUjian = (typeof JENIS_UJIAN)[number];

/** Nama resmi Kurikulum Merdeka + nama lama yang masih sering dipakai. */
export const LABEL_UJIAN: Record<JenisUjian, { singkat: string; panjang: string }> = {
  STS: { singkat: "STS (PTS)", panjang: "Sumatif Tengah Semester" },
  SAS: { singkat: "SAS (PAS/UAS)", panjang: "Sumatif Akhir Semester" },
  SAT: { singkat: "SAT (PAT/UKK)", panjang: "Sumatif Akhir Tahun" },
  ASAJ: { singkat: "ASAJ (US)", panjang: "Asesmen Sumatif Akhir Jenjang" },
  Lainnya: { singkat: "Lainnya", panjang: "Latihan / ulangan lain" },
};

export const SEMESTER = ["Ganjil", "Genap"] as const;
export type Semester = (typeof SEMESTER)[number];

export type BerkasSoal = {
  /** Nama file di disk (di dalam folder soal), mis. "1.pdf" atau "2.webp". */
  file: string;
  /** Nama asli saat diunggah. */
  nama: string;
  tipe: "pdf" | "gambar";
  ukuran: number;
};

export type Soal = {
  id: string;
  mapel: string;
  kelas: TingkatKelas;
  jenis: JenisUjian;
  semester: Semester;
  /** Tahun ajaran, mis. "2025/2026". */
  tahun: string;
  ket?: string;
  berkas: BerkasSoal[];
  oleh: { id: string; nama: string };
  waktu: string;
  diubah?: string;
};

export const tingkatSah = (k: unknown): k is TingkatKelas => TINGKAT_KELAS.includes(k as TingkatKelas);
export const jenisSah = (k: unknown): k is JenisUjian => JENIS_UJIAN.includes(k as JenisUjian);
export const semesterSah = (k: unknown): k is Semester => SEMESTER.includes(k as Semester);
export const tahunSah = (t: unknown): t is string => {
  if (typeof t !== "string" || !/^\d{4}\/\d{4}$/.test(t)) return false;
  const [a, b] = t.split("/").map(Number);
  return b === a + 1 && a >= 2000 && a <= 2100;
};

/** "XI-2" → "XI". */
export const tingkatDariKelas = (kelas: string): TingkatKelas | null => {
  const t = kelas.trim().split(/[\s-]/)[0]?.toUpperCase();
  return tingkatSah(t) ? t : null;
};

/** Tahun ajaran berjalan (Juli ganti tahun) dan beberapa tahun sebelumnya, terbaru dulu. */
export function daftarTahunAjaran(tanggal: string, jumlah = 6): string[] {
  const y = Number(tanggal.slice(0, 4));
  const awal = Number(tanggal.slice(5, 7)) >= 7 ? y : y - 1;
  return Array.from({ length: jumlah }, (_, i) => `${awal - i}/${awal - i + 1}`);
}

/** Semester bawaan untuk jenis ujian: SAS selalu ganjil, SAT/ASAJ selalu genap. */
export const semesterUntuk = (jenis: JenisUjian): Semester | null => (jenis === "SAS" ? "Ganjil" : jenis === "SAT" || jenis === "ASAJ" ? "Genap" : null);

export const MAKS_BERKAS = 20;
export const MAKS_BYTE_BERKAS = 15 * 1024 * 1024;

export const ukuranRapi = (b: number) => (b >= 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1).replace(".", ",")} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

export const judulSoal = (s: Pick<Soal, "mapel" | "kelas" | "jenis" | "tahun">) => `${s.mapel} · ${LABEL_UJIAN[s.jenis].singkat} · Kelas ${s.kelas} · ${s.tahun}`;
