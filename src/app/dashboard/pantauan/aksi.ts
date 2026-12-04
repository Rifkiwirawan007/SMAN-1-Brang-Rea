"use server";

import { revalidatePath } from "next/cache";
import { penggunaSaatIni } from "@/lib/server/pengguna";
import { boleh } from "@/lib/cms/peran";
import { catatAktivitas } from "@/lib/server/aktivitas";
import { idBaru } from "@/lib/server/penyimpanan";
import { bacaJadwal } from "@/lib/server/jadwal";
import { ubahKbm } from "@/lib/server/pantauan";
import { tanggalSah } from "@/lib/absensi/tipe";
import { daftarKelasJadwal } from "@/lib/jadwal/tipe";
import { LABEL_IZIN, kunciGuru, type JenisIzin } from "@/lib/pantauan/tipe";

export type HasilKbm = { ok: boolean; pesan: string };

async function pengatur() {
  const p = await penggunaSaatIni();
  if (!p || !boleh(p.peran, "pantauan-atur")) return null;
  return p;
}

function rentangJam(dari: unknown, sampai: unknown): { jamDari?: number; jamSampai?: number } | string {
  const a = Number(dari) || 0;
  const b = Number(sampai) || 0;
  if (!a && !b) return {};
  if (a < 1 || b < a || b > 12) return "Rentang jam tidak benar.";
  return { jamDari: a, jamSampai: b };
}

/** Tandai guru izin/sakit/dinas pada satu tanggal: jam mengajarnya jadi abu-abu, tidak dihitung kosong. */
export async function tandaiIzinGuru(input: { tanggal: string; guru: string; jenis: JenisIzin; jamDari?: number; jamSampai?: number; ket?: string }): Promise<HasilKbm> {
  const p = await pengatur();
  if (!p) return { ok: false, pesan: "Akun Anda tidak bisa mengatur izin guru." };
  if (!tanggalSah(input.tanggal)) return { ok: false, pesan: "Pilih tanggal." };
  if (!(input.jenis in LABEL_IZIN)) return { ok: false, pesan: "Pilih jenis izin." };
  const jadwal = await bacaJadwal();
  const g = jadwal.guru.find((x) => kunciGuru({ akunId: x.akunId, guru: x.nama }) === input.guru);
  if (!g) return { ok: false, pesan: "Pilih guru." };
  const jam = rentangJam(input.jamDari, input.jamSampai);
  if (typeof jam === "string") return { ok: false, pesan: jam };
  const ket = String(input.ket ?? "").trim().replace(/\s+/g, " ").slice(0, 120);
  await ubahKbm((d) => ({
    ...d,
    izin: [
      ...d.izin,
      { id: idBaru(), tanggal: input.tanggal, guru: { kunci: input.guru, nama: g.nama }, jenis: input.jenis, ...jam, ket: ket || undefined, oleh: p.nama, waktu: new Date().toISOString() },
    ],
  }));
  await catatAktivitas(p, "buat", "pantauan", { target: g.nama, ket: `${LABEL_IZIN[input.jenis]} ${input.tanggal}${ket ? `: ${ket}` : ""}` });
  revalidatePath("/dashboard/pantauan", "layout");
  return { ok: true, pesan: `${g.nama} ditandai ${LABEL_IZIN[input.jenis].toLowerCase()}.` };
}

/** Tandai tanggal/jam tanpa KBM (kegiatan sekolah, ujian, libur) untuk semua kelas atau kelas tertentu. */
export async function tandaiTanpaKbm(input: { tanggal: string; kelas: string[]; jamDari?: number; jamSampai?: number; ket: string }): Promise<HasilKbm> {
  const p = await pengatur();
  if (!p) return { ok: false, pesan: "Akun Anda tidak bisa mengatur jadwal KBM." };
  if (!tanggalSah(input.tanggal)) return { ok: false, pesan: "Pilih tanggal." };
  const ket = String(input.ket ?? "").trim().replace(/\s+/g, " ").slice(0, 120);
  if (ket.length < 3) return { ok: false, pesan: "Tulis keterangan kegiatannya, mis. Class meeting." };
  const semua = daftarKelasJadwal(await bacaJadwal());
  const kelas = [...new Set((input.kelas ?? []).filter((k) => semua.includes(k)))];
  const jam = rentangJam(input.jamDari, input.jamSampai);
  if (typeof jam === "string") return { ok: false, pesan: jam };
  await ubahKbm((d) => ({
    ...d,
    tanpaKbm: [...d.tanpaKbm, { id: idBaru(), tanggal: input.tanggal, kelas: kelas.length === semua.length ? [] : kelas, ...jam, ket, oleh: p.nama, waktu: new Date().toISOString() }],
  }));
  await catatAktivitas(p, "buat", "pantauan", { target: "Tidak ada KBM", ket: `${input.tanggal}: ${ket}` });
  revalidatePath("/dashboard/pantauan", "layout");
  return { ok: true, pesan: "Ditandai tidak ada KBM." };
}

export async function hapusTandaKbm(jenis: "izin" | "tanpaKbm", id: string): Promise<HasilKbm> {
  const p = await pengatur();
  if (!p) return { ok: false, pesan: "Akun Anda tidak bisa mengubah ini." };
  let nama = "";
  await ubahKbm((d) => {
    if (jenis === "izin") {
      nama = d.izin.find((x) => x.id === id)?.guru.nama ?? "";
      return { ...d, izin: d.izin.filter((x) => x.id !== id) };
    }
    nama = d.tanpaKbm.find((x) => x.id === id)?.ket ?? "";
    return { ...d, tanpaKbm: d.tanpaKbm.filter((x) => x.id !== id) };
  });
  await catatAktivitas(p, "hapus", "pantauan", { target: nama || "Tanda KBM", ket: jenis === "izin" ? "Izin guru dihapus" : "Tanda tidak ada KBM dihapus" });
  revalidatePath("/dashboard/pantauan", "layout");
  return { ok: true, pesan: "Tanda dihapus." };
}
