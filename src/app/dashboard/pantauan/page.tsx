import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { BarChart3, MonitorCheck } from "lucide-react";
import { wajibMasuk } from "@/lib/server/pengguna";
import { pantauanTanggal } from "@/lib/server/pantauan";
import { boleh } from "@/lib/cms/peran";
import { tanggalIni, tanggalSah } from "@/lib/absensi/tipe";
import { daftarKelasJadwal, hariDari, jamHari } from "@/lib/jadwal/tipe";
import { kunciGuru } from "@/lib/pantauan/tipe";
import { JudulHalaman } from "@/components/dasbor/ui";
import { PapanPantauan } from "@/components/dasbor/papan-pantauan";

export const instant = false;
export const metadata: Metadata = { title: "Pantauan KBM" };

export default async function HalamanPantauan({ searchParams }: PageProps<"/dashboard/pantauan">) {
  await connection();
  const p = await wajibMasuk("pantauan");
  const sp = await searchParams;
  const hariIni = tanggalIni();
  const tanggal = tanggalSah(sp.tanggal) ? sp.tanggal : hariIni;
  const d = await pantauanTanggal(tanggal);
  const hari = hariDari(tanggal);
  const jam = hari ? jamHari(d.jadwal, hari) : d.jadwal.jam.umum;
  const nJam = Math.max(0, ...Object.keys(jam).map(Number));
  const guru = new Map<string, string>();
  for (const g of d.jadwal.guru) guru.set(kunciGuru({ akunId: g.akunId, guru: g.nama }), g.nama);

  return (
    <>
      <JudulHalaman
        judul="Pantauan KBM"
        ikon={MonitorCheck}
        deskripsi="Kehadiran guru per jam pelajaran (dari absen kelas) dan kehadiran siswa hari itu. Diperbarui setiap kali halaman dibuka."
        jejak={[{ label: "Ringkasan", href: "/dashboard" }, { label: "Pantauan KBM" }]}
        aksi={
          <Link href="/dashboard/pantauan/rekap" className="d-btn d-btn-garis">
            <BarChart3 size={16} aria-hidden="true" /> Rekap &amp; unduh
          </Link>
        }
      />
      <PapanPantauan
        key={tanggal}
        tanggal={tanggal}
        hariIni={hariIni}
        nJam={nJam}
        jam={jam}
        kelas={daftarKelasJadwal(d.jadwal)}
        sel={d.sel}
        kelasSiswa={d.kelasSiswa}
        izin={d.izin}
        tanpaKbm={d.tanpaKbm}
        daftarGuru={[...guru.entries()].map(([kunci, nama]) => ({ kunci, nama })).sort((a, b) => a.nama.localeCompare(b.nama, "id"))}
        bisaAtur={boleh(p.peran, "pantauan-atur")}
        libur={!hari}
        tanpaAbsenKelas={d.tanpaAbsenKelas}
      />
    </>
  );
}
