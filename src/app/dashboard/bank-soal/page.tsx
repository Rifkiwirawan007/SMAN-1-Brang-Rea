import type { Metadata } from "next";
import { connection } from "next/server";
import { Library } from "lucide-react";
import { wajibMasuk } from "@/lib/server/pengguna";
import { bacaBankSoal } from "@/lib/server/bank-soal";
import { bacaJadwal } from "@/lib/server/jadwal";
import { tanggalIni } from "@/lib/absensi/tipe";
import { daftarTahunAjaran } from "@/lib/bank-soal/tipe";
import { JudulHalaman } from "@/components/dasbor/ui";
import { KelolaBankSoal } from "@/components/dasbor/kelola-bank-soal";

export const instant = false;
export const metadata: Metadata = { title: "Bank soal" };

export default async function HalamanBankSoal() {
  await connection();
  const p = await wajibMasuk("bank-soal");
  const [soal, jadwal] = await Promise.all([bacaBankSoal(), bacaJadwal()]);
  const mapel = [...new Set([...jadwal.guru.map((g) => g.mapel.trim()), ...soal.map((s) => s.mapel)].filter(Boolean))].sort((a, b) => a.localeCompare(b, "id"));

  return (
    <>
      <JudulHalaman
        judul="Bank soal"
        ikon={Library}
        deskripsi="Unggah soal ujian tahun lalu (PDF atau foto). Soal langsung tampil di halaman Bank soal untuk siswa yang masuk dengan NISN."
        jejak={[{ label: "Ringkasan", href: "/dashboard" }, { label: "Bank soal" }]}
      />
      <KelolaBankSoal soal={soal} mapel={mapel} tahun={daftarTahunAjaran(tanggalIni())} pengguna={{ id: p.id, admin: p.peran === "admin" }} />
    </>
  );
}
