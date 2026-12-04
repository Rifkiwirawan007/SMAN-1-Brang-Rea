/** Pantauan kepala sekolah: kehadiran guru per jam (dari absen kelas) + kehadiran siswa. Aman di server maupun klien. */
import { ZONA, type CatatanAbsen, type Siswa, type StatusAbsen } from "@/lib/absensi/tipe";
import { blokKelas, daftarKelasJadwal, hariDari, type Blok, type Jadwal, type SesiMapel } from "@/lib/jadwal/tipe";

export type JenisIzin = "izin" | "sakit" | "dinas";
export const LABEL_IZIN: Record<JenisIzin, string> = { izin: "Izin", sakit: "Sakit", dinas: "Dinas luar" };

/** Guru izin/sakit/dinas pada satu tanggal (seharian atau jam tertentu). */
export type IzinGuru = {
  id: string;
  tanggal: string;
  guru: { kunci: string; nama: string };
  jenis: JenisIzin;
  jamDari?: number;
  jamSampai?: number;
  ket?: string;
  oleh: string;
  waktu: string;
};

/** Tanggal/jam tanpa kegiatan belajar (kegiatan sekolah, ujian, libur). kelas kosong = semua kelas. */
export type TanpaKbm = {
  id: string;
  tanggal: string;
  jamDari?: number;
  jamSampai?: number;
  kelas: string[];
  ket: string;
  oleh: string;
  waktu: string;
};

export type DataKbm = { izin: IzinGuru[]; tanpaKbm: TanpaKbm[] };
export const KBM_KOSONG: DataKbm = { izin: [], tanpaKbm: [] };

/** Batas wajar mengisi absen kelas setelah jam mulai. */
export const TOLERANSI_MENIT = 15;

export type StatusJam = "masuk" | "telat" | "diganti" | "kosong" | "izin" | "libur" | "belum" | "menunggu";
export const LABEL_JAM: Record<StatusJam, string> = {
  masuk: "Masuk",
  telat: "Telat mengisi",
  diganti: "Diganti",
  kosong: "Kosong",
  izin: "Guru izin",
  libur: "Tidak ada KBM",
  belum: "Belum mulai",
  menunggu: "Berlangsung",
};
export const WARNA_JAM: Record<StatusJam, string> = {
  masuk: "bg-[#dcf3e4] text-[#0d5c2e] border-[#9fd9b4]",
  telat: "bg-[#fef3c7] text-[#854d0e] border-[#f5d77f]",
  diganti: "bg-[#dbeafe] text-[#1e40af] border-[#9cc0f7]",
  kosong: "bg-[#fee2e2] text-[#991b1b] border-[#f5a3a3]",
  izin: "bg-[#eceeed] text-[#4b5552] border-[#d3d8d6]",
  libur: "bg-[#eceeed] text-[#4b5552] border-[#d3d8d6]",
  belum: "bg-paper text-muted border-line border-dashed",
  menunggu: "bg-paper text-ink-2 border-line",
};

/** Satu blok jam pelajaran dengan statusnya. */
export type SelJam = {
  kelas: string;
  jamMulai: number;
  jamSelesai: number;
  mapel: string;
  guru: string;
  kunciGuru: string;
  mulai: string;
  selesai: string;
  status: StatusJam;
  ket?: string;
  diisi?: { nama: string; jam: string };
  tidakHadir?: number;
  jumlahSiswa?: number;
};

export const kunciGuru = (b: { akunId?: string; guru: string }) => b.akunId ?? `nama:${b.guru}`;
export const jp = (b: { jamMulai: number; jamSelesai: number }) => b.jamSelesai - b.jamMulai + 1;

const menit = (hhmm: string) => {
  const [j, m] = hhmm.split(":").map(Number);
  return j * 60 + m;
};
const fmt = new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: ZONA });
/** ISO → { tanggal YYYY-MM-DD, menit sejak 00:00, jam "HH.MM" } dalam WITA. */
export function waktuWita(iso: string) {
  const b = Object.fromEntries(fmt.formatToParts(new Date(iso)).map((p) => [p.type, p.value]));
  const j = Number(b.hour) % 24;
  return { tanggal: `${b.year}-${b.month}-${b.day}`, menit: j * 60 + Number(b.minute), jam: `${String(j).padStart(2, "0")}.${b.minute}` };
}

const kena = (r: { jamDari?: number; jamSampai?: number }, b: { jamMulai: number; jamSelesai: number }) =>
  !r.jamDari || !r.jamSampai || (r.jamDari <= b.jamSelesai && r.jamSampai >= b.jamMulai);

export function liburUntuk(kbm: DataKbm, tanggal: string, b: Blok) {
  return kbm.tanpaKbm.find((x) => x.tanggal === tanggal && (!x.kelas.length || x.kelas.includes(b.kelas)) && kena(x, b));
}

/**
 * Status setiap blok jam pelajaran pada satu tanggal.
 * sekarang = { tanggal, menit } WITA (untuk membedakan belum mulai / kosong). admin = id akun admin (mengisi atas nama guru, bukan pengganti).
 */
export function statusHari(j: Jadwal, tanggal: string, sesi: SesiMapel[], kbm: DataKbm, sekarang: { tanggal: string; menit: number }, admin: Set<string>): SelJam[] {
  const hari = hariDari(tanggal);
  if (!hari) return [];
  const peta = new Map(sesi.filter((s) => s.tanggal === tanggal).map((s) => [`${s.kelas}|${s.jamMulai}`, s]));
  const hasil: SelJam[] = [];
  for (const kelas of daftarKelasJadwal(j)) {
    for (const b of blokKelas(j, hari, kelas)) {
      const sel: SelJam = { kelas, jamMulai: b.jamMulai, jamSelesai: b.jamSelesai, mapel: b.mapel, guru: b.guru, kunciGuru: kunciGuru(b), mulai: b.mulai, selesai: b.selesai, status: "kosong" };
      const libur = liburUntuk(kbm, tanggal, b);
      const s = peta.get(`${kelas}|${b.jamMulai}`);
      const izin = kbm.izin.find((x) => x.tanggal === tanggal && x.guru.kunci === sel.kunciGuru && kena(x, b));
      if (libur) {
        sel.status = "libur";
        sel.ket = libur.ket;
      } else if (s) {
        const awal = waktuWita(s.riwayat[0]?.waktu ?? s.waktu);
        sel.diisi = { nama: s.oleh.nama, jam: awal.tanggal === tanggal ? awal.jam : `${awal.tanggal.slice(8)}/${awal.tanggal.slice(5, 7)} ${awal.jam}` };
        sel.tidakHadir = Object.keys(s.tidakHadir).length;
        sel.jumlahSiswa = s.jumlahSiswa;
        if (b.akunId && s.oleh.id && s.oleh.id !== b.akunId && !admin.has(s.oleh.id)) sel.status = "diganti";
        else if (awal.tanggal > tanggal || (b.mulai && awal.menit > menit(b.mulai) + TOLERANSI_MENIT)) sel.status = "telat";
        else sel.status = "masuk";
      } else if (izin) {
        sel.status = "izin";
        sel.ket = `${LABEL_IZIN[izin.jenis]}${izin.ket ? `: ${izin.ket}` : ""}`;
      } else if (tanggal > sekarang.tanggal) {
        sel.status = "belum";
      } else if (tanggal === sekarang.tanggal && b.mulai) {
        const m = menit(b.mulai);
        sel.status = sekarang.menit < m ? "belum" : sekarang.menit < m + TOLERANSI_MENIT ? "menunggu" : "kosong";
      }
      hasil.push(sel);
    }
  }
  return hasil;
}

/** Status yang dihitung di rekap (belum mulai / sedang berlangsung tidak dihitung). */
export const dihitung = (s: StatusJam) => s !== "belum" && s !== "menunggu" && s !== "libur";

export type RekapGuru = { kunci: string; nama: string; terjadwal: number; masuk: number; telat: number; diganti: number; izin: number; kosong: number };

export function tambahRekapGuru(peta: Map<string, RekapGuru>, sel: SelJam[]) {
  for (const s of sel) {
    if (!dihitung(s.status)) continue;
    const r = peta.get(s.kunciGuru) ?? { kunci: s.kunciGuru, nama: s.guru, terjadwal: 0, masuk: 0, telat: 0, diganti: 0, izin: 0, kosong: 0 };
    const n = jp(s);
    r.terjadwal += n;
    r[s.status as "masuk" | "telat" | "diganti" | "izin" | "kosong"] += n;
    peta.set(s.kunciGuru, r);
  }
}

/** Persen jam yang diajar sendiri dari jam wajib (jam izin tidak dihitung sebagai wajib). */
export const persenGuru = (r: RekapGuru) => {
  const wajib = r.terjadwal - r.izin;
  return wajib > 0 ? Math.round(((r.masuk + r.telat) / wajib) * 100) : null;
};

/* ---------- siswa ---------- */

export type RekapKelasHari = { kelas: string; siswa: number } & Record<StatusAbsen | "belum", number> & { bolos: number };

/** Kehadiran siswa per kelas pada satu tanggal (dari absensi pagi) + indikasi bolos (pagi masuk, alpa di jam pelajaran). */
export function siswaHari(siswa: Siswa[], absen: CatatanAbsen[], sesi: SesiMapel[], tanggal: string): RekapKelasHari[] {
  const aktif = siswa.filter((s) => s.aktif);
  const status = new Map(absen.filter((a) => a.tanggal === tanggal).map((a) => [a.siswaId, a.status]));
  const alpaKelas = new Set<string>();
  for (const s of sesi) if (s.tanggal === tanggal) for (const [id, st] of Object.entries(s.tidakHadir)) if (st === "alpa") alpaKelas.add(id);
  const peta = new Map<string, RekapKelasHari>();
  for (const s of aktif) {
    const r = peta.get(s.kelas) ?? { kelas: s.kelas, siswa: 0, hadir: 0, terlambat: 0, sakit: 0, izin: 0, alpa: 0, belum: 0, bolos: 0 };
    r.siswa++;
    const st = status.get(s.id);
    r[st ?? "belum"]++;
    if ((st === "hadir" || st === "terlambat") && alpaKelas.has(s.id)) r.bolos++;
    peta.set(s.kelas, r);
  }
  return [...peta.values()].sort((a, b) => a.kelas.localeCompare(b.kelas, "id", { numeric: true }));
}

export const persenHadir = (r: { siswa: number; hadir: number; terlambat: number }) => (r.siswa ? Math.round(((r.hadir + r.terlambat) / r.siswa) * 100) : 0);

/** Daftar tanggal dari..sampai (inklusif). */
export function rentangTanggal(dari: string, sampai: string): string[] {
  const out: string[] = [];
  const d = new Date(`${dari}T12:00:00Z`);
  const akhir = new Date(`${sampai}T12:00:00Z`);
  while (d <= akhir && out.length < 400) {
    out.push(d.toISOString().slice(0, 10));
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return out;
}

/** Senin minggu ini, awal bulan, awal semester dari tanggal. */
export function pilihanRentang(hariIni: string) {
  const d = new Date(`${hariIni}T12:00:00Z`);
  const senin = new Date(d);
  senin.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  const y = Number(hariIni.slice(0, 4));
  const m = Number(hariIni.slice(5, 7));
  return {
    minggu: { dari: senin.toISOString().slice(0, 10), label: "Minggu ini" },
    bulan: { dari: `${hariIni.slice(0, 7)}-01`, label: "Bulan ini" },
    semester: { dari: m >= 7 ? `${y}-07-01` : `${y}-01-01`, label: "Semester ini" },
  };
}
