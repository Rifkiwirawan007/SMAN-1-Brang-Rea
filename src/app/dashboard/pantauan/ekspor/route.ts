import { penggunaSaatIni } from "@/lib/server/pengguna";
import { boleh } from "@/lib/cms/peran";
import { rekapRentang } from "@/lib/server/pantauan";
import { tanggalIni, tanggalSah } from "@/lib/absensi/tipe";
import { persenGuru, pilihanRentang } from "@/lib/pantauan/tipe";

const sel = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""').replace(/\r?\n/g, " ")}"`;

/** Rekap pantauan KBM (CSV, titik koma, UTF-8 + BOM agar rapi di Excel). */
export async function GET(request: Request) {
  const p = await penggunaSaatIni();
  if (!p || !boleh(p.peran, "pantauan")) return new Response("Tidak diizinkan", { status: 401 });
  const q = new URL(request.url).searchParams;
  const hariIni = tanggalIni();
  const dari = tanggalSah(q.get("dari")) ? q.get("dari")! : pilihanRentang(hariIni).bulan.dari;
  const sampai = tanggalSah(q.get("sampai")) ? q.get("sampai")! : hariIni;
  const r = await rekapRentang(dari, sampai < dari ? dari : sampai);

  const baris: string[] = [[`Rekap pantauan KBM ${dari} s.d. ${r.sampai} (${r.hariEfektif} hari sekolah)`].map(sel).join(";"), ""];
  baris.push([sel("Kehadiran guru (jam pelajaran)")].join(";"));
  baris.push(["Guru", "Terjadwal", "Masuk", "Telat mengisi", "Diganti", "Izin", "Kosong", "Persen"].map(sel).join(";"));
  for (const g of r.guru) baris.push([g.nama, g.terjadwal, g.masuk, g.telat, g.diganti, g.izin, g.kosong, persenGuru(g) ?? ""].map(sel).join(";"));
  baris.push("", sel("Kehadiran siswa per kelas"));
  baris.push(["Kelas", "Jumlah siswa", "Hari sekolah", "Hadir", "Terlambat", "Sakit", "Izin", "Alpa", "Indikasi bolos", "Persen hadir"].map(sel).join(";"));
  for (const k of r.kelas) baris.push([k.kelas, k.siswa, k.hari, k.hadir, k.terlambat, k.sakit, k.izin, k.alpa, k.bolos, k.persen].map(sel).join(";"));

  return new Response("\uFEFF" + baris.join("\r\n"), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="rekap-pantauan-kbm-${dari}-${r.sampai}.csv"`,
      "cache-control": "no-store",
    },
  });
}
