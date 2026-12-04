import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { BarChart3, Download, Printer } from "lucide-react";
import { wajibMasuk } from "@/lib/server/pengguna";
import { rekapRentang } from "@/lib/server/pantauan";
import { tanggalIni, tanggalPanjang, tanggalSah } from "@/lib/absensi/tipe";
import { persenGuru, pilihanRentang } from "@/lib/pantauan/tipe";
import { JudulHalaman, Kartu, Lencana } from "@/components/dasbor/ui";

export const instant = false;
export const metadata: Metadata = { title: "Rekap pantauan KBM" };

export default async function HalamanRekapPantauan({ searchParams }: PageProps<"/dashboard/pantauan/rekap">) {
  await connection();
  await wajibMasuk("pantauan");
  const sp = await searchParams;
  const hariIni = tanggalIni();
  const pilihan = pilihanRentang(hariIni);
  const dari = tanggalSah(sp.dari) ? sp.dari : pilihan.bulan.dari;
  const sampaiMinta = tanggalSah(sp.sampai) ? sp.sampai : hariIni;
  const r = await rekapRentang(dari, sampaiMinta < dari ? dari : sampaiMinta);
  const q = `dari=${dari}&sampai=${r.sampai}`;
  const warna = (p: number | null) => (p == null ? "abu" : p >= 95 ? "hijau" : p >= 85 ? "kuning" : "merah");

  return (
    <>
      <JudulHalaman
        judul="Rekap pantauan KBM"
        ikon={BarChart3}
        deskripsi={`${tanggalPanjang(dari)} – ${tanggalPanjang(r.sampai)} · ${r.hariEfektif} hari sekolah. Satuan guru = jam pelajaran (JP).`}
        jejak={[{ label: "Ringkasan", href: "/dashboard" }, { label: "Pantauan KBM", href: "/dashboard/pantauan" }, { label: "Rekap" }]}
        aksi={
          <>
            <a href={`/dashboard/pantauan/ekspor?${q}`} className="d-btn d-btn-garis">
              <Download size={16} aria-hidden="true" /> Unduh Excel
            </a>
            <a href={`/cetak-pantauan?${q}`} target="_blank" rel="noopener" className="d-btn d-btn-utama">
              <Printer size={16} aria-hidden="true" /> Cetak PDF
            </a>
          </>
        }
      />

      <form className="mb-6 flex flex-wrap items-end gap-3" method="get">
        {Object.values(pilihan).map((p) => (
          <Link key={p.label} href={`/dashboard/pantauan/rekap?dari=${p.dari}&sampai=${hariIni}`} className={`d-btn d-btn-kecil ${dari === p.dari && r.sampai === hariIni ? "d-btn-utama" : "d-btn-garis"}`}>
            {p.label}
          </Link>
        ))}
        <label className="flex flex-col gap-1">
          <span className="d-label">Dari</span>
          <input type="date" name="dari" defaultValue={dari} max={hariIni} className="d-input w-auto" />
        </label>
        <label className="flex flex-col gap-1">
          <span className="d-label">Sampai</span>
          <input type="date" name="sampai" defaultValue={r.sampai} max={hariIni} className="d-input w-auto" />
        </label>
        <button type="submit" className="d-btn d-btn-garis">
          Tampilkan
        </button>
      </form>

      <div className="flex min-w-0 flex-col gap-6">
        <Kartu judul={`Kehadiran guru (${r.guru.length})`} deskripsi="% = jam diajar sendiri (masuk + telat mengisi) dari jam wajib. Jam izin tidak dihitung wajib." isiClassName="p-0">
          <div className="overflow-x-auto">
            <table className="d-tabel">
              <thead>
                <tr>
                  <th>Guru</th>
                  <th className="!text-right">Terjadwal</th>
                  <th className="!text-right">Masuk</th>
                  <th className="!text-right">Telat isi</th>
                  <th className="!text-right">Diganti</th>
                  <th className="!text-right">Izin</th>
                  <th className="!text-right">Kosong</th>
                  <th className="!text-right">%</th>
                </tr>
              </thead>
              <tbody>
                {r.guru.map((g) => {
                  const p = persenGuru(g);
                  return (
                    <tr key={g.kunci}>
                      <td className="font-medium">{g.nama}</td>
                      <td className="text-right tabular-nums">{g.terjadwal}</td>
                      <td className="text-right tabular-nums">{g.masuk}</td>
                      <td className="text-right tabular-nums">{g.telat || "–"}</td>
                      <td className="text-right tabular-nums">{g.diganti || "–"}</td>
                      <td className="text-right tabular-nums">{g.izin || "–"}</td>
                      <td className={`text-right tabular-nums ${g.kosong ? "font-semibold text-[#b42318]" : ""}`}>{g.kosong || "–"}</td>
                      <td className="text-right">
                        <Lencana warna={warna(p)}>{p == null ? "–" : `${p}%`}</Lencana>
                      </td>
                    </tr>
                  );
                })}
                {r.guru.length === 0 && (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-muted">
                      Belum ada jam pelajaran di rentang ini.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Kartu>

        <Kartu judul="Kehadiran siswa per kelas" deskripsi="Dari absensi pagi, rata-rata per hari sekolah. Alpa termasuk siswa yang tidak scan." isiClassName="p-0">
          <div className="overflow-x-auto">
            <table className="d-tabel">
              <thead>
                <tr>
                  <th>Kelas</th>
                  <th className="!text-right">Siswa</th>
                  <th className="!text-right">Terlambat</th>
                  <th className="!text-right">Sakit</th>
                  <th className="!text-right">Izin</th>
                  <th className="!text-right">Alpa</th>
                  <th className="!text-right">Bolos</th>
                  <th className="!text-right">% hadir</th>
                </tr>
              </thead>
              <tbody>
                {r.kelas.map((k) => (
                  <tr key={k.kelas}>
                    <td className="font-semibold">{k.kelas}</td>
                    <td className="text-right tabular-nums">{k.siswa}</td>
                    <td className="text-right tabular-nums">{k.terlambat}</td>
                    <td className="text-right tabular-nums">{k.sakit}</td>
                    <td className="text-right tabular-nums">{k.izin}</td>
                    <td className="text-right tabular-nums">{k.alpa}</td>
                    <td className="text-right tabular-nums">{k.bolos}</td>
                    <td className="text-right">
                      <Lencana warna={k.persen >= 95 ? "hijau" : k.persen >= 90 ? "kuning" : "merah"}>{k.persen}%</Lencana>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Kartu>
      </div>
    </>
  );
}
