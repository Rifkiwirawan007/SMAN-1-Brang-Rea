"use server";

import { revalidatePath } from "next/cache";
import { penggunaSaatIni } from "@/lib/server/pengguna";
import { boleh } from "@/lib/cms/peran";
import { catatAktivitas } from "@/lib/server/aktivitas";
import { bacaBankSoal, hapusFolderSoal, ubahBankSoal } from "@/lib/server/bank-soal";
import { jenisSah, judulSoal, semesterSah, tahunSah, tingkatSah, type Soal } from "@/lib/bank-soal/tipe";

export type HasilSoal = { ok: boolean; pesan: string };

/** Pengelola hanya boleh mengubah/menghapus unggahannya sendiri; admin semuanya. */
async function bolehUbah(id: string) {
  const p = await penggunaSaatIni();
  if (!p || !boleh(p.peran, "bank-soal")) return { galat: "Sesi berakhir. Silakan masuk lagi." } as const;
  const soal = (await bacaBankSoal()).find((s) => s.id === id);
  if (!soal) return { galat: "Soal tidak ditemukan." } as const;
  if (p.peran !== "admin" && soal.oleh.id !== p.id) return { galat: "Hanya pengunggah atau admin yang bisa mengubah soal ini." } as const;
  return { p, soal } as const;
}

export async function ubahSoal(id: string, data: Pick<Soal, "mapel" | "kelas" | "jenis" | "semester" | "tahun"> & { ket?: string }): Promise<HasilSoal> {
  const c = await bolehUbah(id);
  if ("galat" in c) return { ok: false, pesan: c.galat ?? "" };
  const mapel = String(data.mapel ?? "").trim().replace(/\s+/g, " ").slice(0, 80);
  if (mapel.length < 2) return { ok: false, pesan: "Isi mata pelajaran." };
  if (!tingkatSah(data.kelas) || !jenisSah(data.jenis) || !semesterSah(data.semester) || !tahunSah(data.tahun)) return { ok: false, pesan: "Periksa isian." };
  const ket = String(data.ket ?? "").trim().replace(/\s+/g, " ").slice(0, 200);
  const baru = { mapel, kelas: data.kelas, jenis: data.jenis, semester: data.semester, tahun: data.tahun, ket: ket || undefined, diubah: new Date().toISOString() };
  await ubahBankSoal((semua) => semua.map((s) => (s.id === id ? { ...s, ...baru } : s)));
  await catatAktivitas(c.p, "ubah", "bank-soal", { target: judulSoal({ ...c.soal, ...baru }), targetId: id });
  revalidatePath("/dashboard/bank-soal");
  return { ok: true, pesan: "Perubahan disimpan." };
}

export async function hapusSoal(id: string): Promise<HasilSoal> {
  const c = await bolehUbah(id);
  if ("galat" in c) return { ok: false, pesan: c.galat ?? "" };
  await ubahBankSoal((semua) => semua.filter((s) => s.id !== id));
  await hapusFolderSoal(id);
  await catatAktivitas(c.p, "hapus", "bank-soal", { target: judulSoal(c.soal), targetId: id });
  revalidatePath("/dashboard/bank-soal");
  return { ok: true, pesan: "Soal dihapus." };
}
