import { revalidatePath } from "next/cache";
import { penggunaSaatIni } from "@/lib/server/pengguna";
import { boleh } from "@/lib/cms/peran";
import { catatAktivitas } from "@/lib/server/aktivitas";
import { idBaru } from "@/lib/server/penyimpanan";
import { GalatSoal, hapusFolderSoal, simpanBerkasSoal, ubahBankSoal } from "@/lib/server/bank-soal";
import { jenisSah, judulSoal, MAKS_BERKAS, semesterSah, tahunSah, tingkatSah, type BerkasSoal, type Soal } from "@/lib/bank-soal/tipe";

/** Unggah satu paket soal (PDF dan/atau foto) beserta keterangannya. Body: multipart/form-data. */
export async function POST(request: Request) {
  const p = await penggunaSaatIni();
  if (!p || !boleh(p.peran, "bank-soal")) return Response.json({ pesan: "Sesi berakhir. Silakan masuk lagi." }, { status: 401 });

  const asal = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (asal && host && new URL(asal).host !== host) return Response.json({ pesan: "Permintaan ditolak." }, { status: 403 });

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return Response.json({ pesan: "Berkas tidak terbaca. Coba unggah lagi." }, { status: 400 });
  }
  const teks = (k: string) => String(form.get(k) ?? "").trim().replace(/\s+/g, " ");
  const mapel = teks("mapel").slice(0, 80);
  const kelas = teks("kelas");
  const jenis = teks("jenis");
  const semester = teks("semester");
  const tahun = teks("tahun");
  const ket = teks("ket").slice(0, 200);
  const berkas = form.getAll("berkas").filter((b): b is File => b instanceof File && b.size > 0);

  if (mapel.length < 2) return Response.json({ pesan: "Isi mata pelajaran." }, { status: 400 });
  if (!tingkatSah(kelas)) return Response.json({ pesan: "Pilih kelas." }, { status: 400 });
  if (!jenisSah(jenis)) return Response.json({ pesan: "Pilih jenis ujian." }, { status: 400 });
  if (!semesterSah(semester)) return Response.json({ pesan: "Pilih semester." }, { status: 400 });
  if (!tahunSah(tahun)) return Response.json({ pesan: "Pilih tahun ajaran." }, { status: 400 });
  if (!berkas.length) return Response.json({ pesan: "Pilih minimal satu PDF atau foto soal." }, { status: 400 });
  if (berkas.length > MAKS_BERKAS) return Response.json({ pesan: `Maksimal ${MAKS_BERKAS} berkas sekali unggah.` }, { status: 400 });

  const id = idBaru();
  const tersimpan: BerkasSoal[] = [];
  try {
    for (const [i, b] of berkas.entries()) tersimpan.push(await simpanBerkasSoal(id, i + 1, b));
  } catch (e) {
    await hapusFolderSoal(id);
    if (e instanceof GalatSoal) return Response.json({ pesan: e.message }, { status: 400 });
    console.error(e);
    return Response.json({ pesan: "Gagal menyimpan berkas. Coba lagi." }, { status: 500 });
  }

  const soal: Soal = { id, mapel, kelas, jenis, semester, tahun, ket: ket || undefined, berkas: tersimpan, oleh: { id: p.id, nama: p.nama }, waktu: new Date().toISOString() };
  await ubahBankSoal((semua) => [soal, ...semua]);
  await catatAktivitas(p, "buat", "bank-soal", { target: judulSoal(soal), targetId: id, ket: `${tersimpan.length} berkas` });
  revalidatePath("/dashboard/bank-soal");
  return Response.json({ ok: true, pesan: "Soal diunggah dan langsung tampil untuk siswa.", soal });
}
