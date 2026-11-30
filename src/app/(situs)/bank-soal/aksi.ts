"use server";

import { headers } from "next/headers";
import { bolehLanjut } from "@/lib/server/batas";
import { bacaSiswa } from "@/lib/server/absensi";
import { hapusSesiSiswa, pasangSesiSiswa } from "@/lib/server/bank-soal";

/** Siswa masuk ke bank soal cukup dengan NISN. Sesi berlaku 12 jam di perangkat itu. */
export async function masukBankSoal(nisnMasuk: string): Promise<{ ok: boolean; pesan: string }> {
  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || h.get("x-real-ip") || "lokal";
  if (!bolehLanjut(`bank-soal:${ip}`, 20, 10 * 60_000)) return { ok: false, pesan: "Terlalu banyak percobaan. Coba lagi dalam 10 menit." };
  const nisn = String(nisnMasuk ?? "").replace(/\D/g, "");
  if (nisn.length !== 10) return { ok: false, pesan: "NISN terdiri dari 10 angka. Lihat di kartu pelajar atau rapor." };
  const siswa = (await bacaSiswa()).find((s) => s.nisn === nisn && s.aktif);
  if (!siswa) return { ok: false, pesan: "NISN tidak terdaftar sebagai siswa aktif. Periksa lagi, atau hubungi wali kelas." };
  await pasangSesiSiswa(siswa.id);
  return { ok: true, pesan: "" };
}

export async function keluarBankSoal() {
  await hapusSesiSiswa();
}
