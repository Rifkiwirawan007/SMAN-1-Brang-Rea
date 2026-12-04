import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import Link from "next/link";
import { wajibMasuk } from "@/lib/server/pengguna";
import { rekapRentang } from "@/lib/server/pantauan";
import { bacaDokumen } from "@/lib/server/penyimpanan";
import { tanggalIni, tanggalPanjang, tanggalSah } from "@/lib/absensi/tipe";
import { persenGuru, pilihanRentang } from "@/lib/pantauan/tipe";
import { TombolCetak } from "@/app/cetak-qr/tombol-cetak";
import "../cetak-poin/cetak-poin.css";

/** Laporan pantauan KBM berkop (A4), dicetak/disimpan PDF dari browser. */
export const metadata: Metadata = { title: "Cetak rekap pantauan KBM", robots: { index: false } };

type Props = { searchParams: Promise<{ dari?: string; sampai?: string }> };

export default function CetakPantauan(props: Props) {
  return (
    <Suspense fallback={<p className="cp-kosong">Memuat…</p>}>
      <Isi {...props} />
    </Suspense>
  );
}

async function Isi({ searchParams }: Props) {
  await connection();
  await wajibMasuk("pantauan");
  const sp = await searchParams;
  const hariIni = tanggalIni();
  const dari = tanggalSah(sp.dari) ? sp.dari : pilihanRentang(hariIni).bulan.dari;
  const sampai = tanggalSah(sp.sampai) ? sp.sampai : hariIni;
  const [r, sekolah] = await Promise.all([rekapRentang(dari, sampai < dari ? dari : sampai), bacaDokumen("sekolah")]);
  const titik = "…………………………………";

  return (
    <div className="cp">
      <div className="cp-alat">
        <Link href={`/dashboard/pantauan/rekap?dari=${dari}&sampai=${r.sampai}`} className="cp-kembali">
          ← Kembali
        </Link>
        <TombolCetak />
        <p className="cp-bantuan">Kertas A4, skala 100%. Pilih &quot;Simpan sebagai PDF&quot; untuk menyimpan.</p>
      </div>
      <article className="cp-lembar">
        <header className="cp-kop">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/images/logo-sman1brangrea.png" alt="" />
          <div>
            <p>PEMERINTAH PROVINSI NUSA TENGGARA BARAT</p>
            <p>DINAS PENDIDIKAN DAN KEBUDAYAAN</p>
            <p className="cp-nama">{(sekolah.nama || "SMA Negeri 1 Brang Rea").toUpperCase()}</p>
            <p className="cp-alamat">
              {sekolah.alamat?.lengkap}
              {sekolah.kontak?.email ? ` · ${sekolah.kontak.email}` : ""}
            </p>
          </div>
        </header>
        <h1 className="cp-judul">REKAP PELAKSANAAN KBM</h1>
        <p className="cp-sub">
          {tanggalPanjang(dari)} s.d. {tanggalPanjang(r.sampai)} · {r.hariEfektif} hari sekolah
        </p>

        <p>
          <b>A. Kehadiran guru per jam pelajaran (JP)</b>
        </p>
        <table className="cp-tabel">
          <thead>
            <tr>
              <th>No</th>
              <th>Nama guru</th>
              <th>Jadwal</th>
              <th>Masuk</th>
              <th>Telat isi</th>
              <th>Diganti</th>
              <th>Izin</th>
              <th>Kosong</th>
              <th>%</th>
            </tr>
          </thead>
          <tbody>
            {r.guru.map((g, i) => (
              <tr key={g.kunci}>
                <td className="cp-tengah">{i + 1}</td>
                <td>{g.nama}</td>
                <td className="cp-tengah">{g.terjadwal}</td>
                <td className="cp-tengah">{g.masuk}</td>
                <td className="cp-tengah">{g.telat}</td>
                <td className="cp-tengah">{g.diganti}</td>
                <td className="cp-tengah">{g.izin}</td>
                <td className="cp-tengah">{g.kosong}</td>
                <td className="cp-tengah">{persenGuru(g) ?? "–"}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <p>
          <b>B. Kehadiran siswa per kelas</b>
        </p>
        <table className="cp-tabel">
          <thead>
            <tr>
              <th>Kelas</th>
              <th>Siswa</th>
              <th>Terlambat</th>
              <th>Sakit</th>
              <th>Izin</th>
              <th>Alpa</th>
              <th>Bolos</th>
              <th>% hadir</th>
            </tr>
          </thead>
          <tbody>
            {r.kelas.map((k) => (
              <tr key={k.kelas}>
                <td className="cp-tengah">{k.kelas}</td>
                <td className="cp-tengah">{k.siswa}</td>
                <td className="cp-tengah">{k.terlambat}</td>
                <td className="cp-tengah">{k.sakit}</td>
                <td className="cp-tengah">{k.izin}</td>
                <td className="cp-tengah">{k.alpa}</td>
                <td className="cp-tengah">{k.bolos}</td>
                <td className="cp-tengah">{k.persen}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p style={{ fontSize: "9.5pt" }}>
          Keterangan: Masuk = absen kelas diisi guru pengampu; Telat isi = diisi lebih dari 15 menit setelah jam mulai; Diganti = diisi guru lain; Kosong = tidak ada absen
          kelas dan guru tidak ditandai izin. Jam pada kegiatan sekolah (tidak ada KBM) tidak dihitung.
        </p>

        <div className="cp-ttd" style={{ justifyContent: "flex-end" }}>
          <div>
            <p>Brang Rea, {tanggalPanjang(hariIni)}</p>
            <p>Kepala Sekolah</p>
            <p className="cp-nama-ttd">{sekolah.kepalaSekolah || titik}</p>
            <p>NIP. ………………………………</p>
          </div>
        </div>
      </article>
    </div>
  );
}
