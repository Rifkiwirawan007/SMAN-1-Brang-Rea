import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { PageHero } from "@/components/ui/page-hero";
import { bacaBankSoal, siswaBankSoal } from "@/lib/server/bank-soal";
import { tingkatDariKelas } from "@/lib/bank-soal/tipe";
import { MasukBankSoal, DaftarBankSoal } from "@/components/bank-soal/bank-soal-siswa";

export const metadata: Metadata = {
  title: "Bank soal",
  description: "Kumpulan soal ujian STS, SAS, dan SAT tahun-tahun sebelumnya untuk latihan siswa SMA Negeri 1 Brang Rea. Masuk dengan NISN.",
};

async function Isi() {
  await connection();
  const siswa = await siswaBankSoal();
  if (!siswa) return <MasukBankSoal />;
  const soal = (await bacaBankSoal()).map(({ oleh, ...s }) => (void oleh, s));
  return <DaftarBankSoal siswa={{ nama: siswa.nama, kelas: siswa.kelas }} tingkat={tingkatDariKelas(siswa.kelas)} soal={soal} />;
}

export default function HalamanBankSoal() {
  return (
    <>
      <PageHero
        judul="Bank soal"
        teks="Soal ujian tahun-tahun sebelumnya untuk latihan: STS, SAS, dan SAT semua mata pelajaran. Khusus siswa, masuk dengan NISN."
        gambar="/images/sekolah/banner-kelas.jpg"
        alt="Siswa SMAN 1 Brang Rea belajar di dalam kelas"
        posisiGambar="center 45%"
        jejak={[{ label: "Beranda", href: "/" }, { label: "Bank soal" }]}
      />
      <section className="section-y" aria-label="Bank soal">
        <div className="container-site">
          <Suspense fallback={<div className="mx-auto h-[260px] max-w-[720px] animate-pulse rounded-[18px] bg-paper-2" />}>
            <Isi />
          </Suspense>
        </div>
      </section>
    </>
  );
}
