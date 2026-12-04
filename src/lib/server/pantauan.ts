import "server-only";
import { bacaJson, filePrivat, ubahJson } from "@/lib/server/penyimpanan";
import { bacaAbsenBulan, bacaSiswa } from "@/lib/server/absensi";
import { bacaJadwal, bacaSesiRentang, bacaSesiTanggal } from "@/lib/server/jadwal";
import { bacaSemuaPengguna } from "@/lib/server/pengguna";
import { tanggalIni } from "@/lib/absensi/tipe";
import {
  KBM_KOSONG,
  persenHadir,
  rentangTanggal,
  siswaHari,
  statusHari,
  tambahRekapGuru,
  waktuWita,
  type DataKbm,
  type RekapGuru,
} from "@/lib/pantauan/tipe";

/** data/privat/kbm.json: guru izin + tanggal/jam tanpa KBM. */
const FILE = filePrivat("kbm");
export const bacaKbm = async (): Promise<DataKbm> => ({ ...KBM_KOSONG, ...(await bacaJson<Partial<DataKbm>>(FILE, {})) });
export const ubahKbm = (fn: (d: DataKbm) => DataKbm) => ubahJson<DataKbm>(FILE, KBM_KOSONG, (d) => fn({ ...KBM_KOSONG, ...d }));

const bulanDi = (dari: string, sampai: string) => [...new Set(rentangTanggal(dari, sampai).map((t) => t.slice(0, 7)))];

async function adminSet() {
  return new Set((await bacaSemuaPengguna()).filter((u) => u.peran === "admin").map((u) => u.id));
}

const sekarang = () => {
  const w = waktuWita(new Date().toISOString());
  return { tanggal: w.tanggal, menit: w.menit };
};

/** Semua data untuk papan satu tanggal. */
export async function pantauanTanggal(tanggal: string) {
  const [jadwal, sesi, kbm, siswa, absen, admin] = await Promise.all([
    bacaJadwal(),
    bacaSesiTanggal(tanggal),
    bacaKbm(),
    bacaSiswa(),
    bacaAbsenBulan(tanggal.slice(0, 7)),
    adminSet(),
  ]);
  const now = sekarang();
  const sel = statusHari(jadwal, tanggal, sesi, kbm, now, admin);
  return {
    jadwal,
    sel,
    /** Hari yang sudah lewat tanpa satu pun absen kelas: kemungkinan libur yang belum ditandai. */
    tanpaAbsenKelas: sesi.length === 0 && tanggal < now.tanggal,
    kelasSiswa: siswaHari(siswa, absen, sesi, tanggal),
    izin: kbm.izin.filter((x) => x.tanggal === tanggal),
    tanpaKbm: kbm.tanpaKbm.filter((x) => x.tanggal === tanggal),
  };
}

export type RekapKelasRentang = { kelas: string; siswa: number; hari: number; hadir: number; terlambat: number; sakit: number; izin: number; alpa: number; bolos: number; persen: number };

/** Rekap guru (per jam pelajaran) + rekap kelas (kehadiran siswa) untuk rentang tanggal. */
export async function rekapRentang(dari: string, sampai: string) {
  const akhir = sampai > tanggalIni() ? tanggalIni() : sampai;
  const [jadwal, sesi, kbm, siswa, absenBulan, admin] = await Promise.all([
    bacaJadwal(),
    bacaSesiRentang(dari.slice(0, 7), akhir.slice(0, 7)),
    bacaKbm(),
    bacaSiswa(),
    Promise.all(bulanDi(dari, akhir).map(bacaAbsenBulan)),
    adminSet(),
  ]);
  const absen = absenBulan.flat();
  const adaAbsen = new Set(absen.map((a) => a.tanggal));
  const guru = new Map<string, RekapGuru>();
  const kelas = new Map<string, RekapKelasRentang>();
  const now = sekarang();
  let hariEfektif = 0;
  const adaSesi = new Set(sesi.map((s) => s.tanggal));
  for (const t of dari <= akhir ? rentangTanggal(dari, akhir) : []) {
    // Hari tanpa satu pun absen kelas di seluruh sekolah = libur/belum memakai sistem: tidak dihitung kosong.
    if (adaSesi.has(t) || t === now.tanggal) tambahRekapGuru(guru, statusHari(jadwal, t, sesi, kbm, now, admin));
    if (!adaAbsen.has(t)) continue;
    hariEfektif++;
    for (const r of siswaHari(siswa, absen, sesi, t)) {
      const liburSehari = kbm.tanpaKbm.some((x) => x.tanggal === t && !x.jamDari && (!x.kelas.length || x.kelas.includes(r.kelas)));
      if (liburSehari) continue;
      const k = kelas.get(r.kelas) ?? { kelas: r.kelas, siswa: r.siswa, hari: 0, hadir: 0, terlambat: 0, sakit: 0, izin: 0, alpa: 0, bolos: 0, persen: 0 };
      k.hari++;
      k.siswa = r.siswa;
      k.hadir += r.hadir;
      k.terlambat += r.terlambat;
      k.sakit += r.sakit;
      k.izin += r.izin;
      k.alpa += r.alpa + r.belum;
      k.bolos += r.bolos;
      kelas.set(r.kelas, k);
    }
  }
  for (const k of kelas.values()) k.persen = persenHadir({ siswa: k.siswa * k.hari, hadir: k.hadir, terlambat: k.terlambat });
  return {
    sampai: akhir,
    hariEfektif,
    guru: [...guru.values()].sort((a, b) => a.nama.localeCompare(b.nama, "id")),
    kelas: [...kelas.values()].sort((a, b) => a.kelas.localeCompare(b.kelas, "id", { numeric: true })),
    jadwal,
  };
}
