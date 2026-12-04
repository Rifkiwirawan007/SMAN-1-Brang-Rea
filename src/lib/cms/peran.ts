/**
 * Peran pengguna dashboard dan hak aksesnya. Aman dipakai di server maupun klien.
 * - admin: semua fitur.
 * - editor: konten saja (berita, agenda, prestasi, ekskul, galeri, halaman), tanpa pengaturan sekolah,
 *   pesan masuk, statistik, akun pengguna, dan log aktivitas.
 */
export type Peran = "admin" | "editor" | "guru" | "bk" | "osis" | "kepsek" | "wakasek";

export const LABEL_PERAN: Record<Peran, string> = { admin: "Admin", editor: "Editor", guru: "Guru", bk: "Guru BK", osis: "Pengelola bank soal", kepsek: "Kepala sekolah", wakasek: "Wakasek" };
export const KET_PERAN: Record<Peran, string> = {
  admin: "Semua fitur, termasuk info sekolah, pesan masuk, statistik, akun, dan log aktivitas.",
  editor: "Kelola konten: berita, agenda, prestasi, ekskul, galeri, dan isi halaman.",
  guru: "Absensi siswa saja: scan QR kartu siswa, absen kelas per jam pelajaran, ubah status (sakit/izin/alpa), izin keluar siswa, catat poin pelanggaran, dan kelola data siswa.",
  bk: "Laporan siswa (membaca laporan perundungan/masalah, menindaklanjuti, membalas pelapor) dan poin pelanggaran tata tertib.",
  osis: "Bank soal saja: unggah, ubah, dan hapus soal ujian (PDF/foto). Cocok untuk pengurus OSIS. Tanpa akses data siswa.",
  kepsek: "Pantauan KBM: kehadiran guru per jam pelajaran, kehadiran siswa, dan rekap/laporannya. Hanya melihat, tidak mengubah data.",
  wakasek: "Semua fitur guru (absensi, absen kelas, izin keluar, poin) ditambah Pantauan KBM, menandai guru izin, dan hari tanpa KBM.",
};

/** Admin dan editor: pengelola konten situs. */
const SEMUA: Peran[] = ["admin", "editor"];
const ADMIN: Peran[] = ["admin"];
const ABSENSI: Peran[] = ["admin", "guru", "wakasek"];
/** Laporan siswa bersifat rahasia: hanya guru BK dan admin. */
const LAPORAN: Peran[] = ["admin", "bk"];
/** Poin pelanggaran tata tertib: semua guru termasuk guru BK. */
const POIN: Peran[] = ["admin", "guru", "bk", "wakasek"];

/** Kunci modul/halaman dashboard → peran yang boleh membuka. */
export const AKSES: Record<string, Peran[]> = {
  ringkasan: SEMUA,
  akun: ["admin", "editor", "guru", "bk", "osis", "kepsek", "wakasek"],
  pantauan: ["admin", "kepsek", "wakasek"],
  "pantauan-atur": ["admin", "wakasek"],
  "bank-soal": ["admin", "osis"],
  absensi: ABSENSI,
  "absen-kelas": ABSENSI,
  jadwal: ADMIN,
  "izin-keluar": ABSENSI,
  laporan: LAPORAN,
  poin: POIN,
  "poin-aturan": ADMIN,
  siswa: ABSENSI,
  kelulusan: ADMIN,
  media: SEMUA,
  berita: SEMUA,
  agenda: SEMUA,
  prestasi: SEMUA,
  "poster-prestasi": SEMUA,
  ekskul: SEMUA,
  galeri: SEMUA,
  hero: SEMUA,
  sambutan: SEMUA,
  profil: SEMUA,
  akademik: SEMUA,
  kesiswaan: SEMUA,
  spmb: SEMUA,
  sekolah: ADMIN,
  pesan: ADMIN,
  statistik: ADMIN,
  pengguna: ADMIN,
  aktivitas: ADMIN,
};

export function boleh(peran: Peran | undefined, modul: string): boolean {
  if (!peran) return false;
  return AKSES[modul]?.includes(peran) ?? false;
}
