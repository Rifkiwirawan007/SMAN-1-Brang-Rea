import { promises as fs } from "node:fs";
import { penggunaSaatIni } from "@/lib/server/pengguna";
import { boleh } from "@/lib/cms/peran";
import { bacaBankSoal, pathBerkas, siswaBankSoal } from "@/lib/server/bank-soal";
import { jadikanSlug } from "@/lib/konten/util";

/** Sajikan berkas soal: hanya untuk siswa yang sudah masuk dengan NISN, atau pengelola di dashboard. ?unduh=1 untuk mengunduh. */
export async function GET(req: Request, { params }: RouteContext<"/bank-soal/berkas/[id]/[file]">) {
  const { id, file } = await params;
  const siswa = await siswaBankSoal();
  if (!siswa) {
    const p = await penggunaSaatIni();
    if (!p || !boleh(p.peran, "bank-soal")) return new Response("Masuk dengan NISN dulu di halaman Bank soal.", { status: 401 });
  }
  const lokasi = pathBerkas(id, file);
  const soal = (await bacaBankSoal()).find((s) => s.id === id);
  const b = soal?.berkas.find((x) => x.file === file);
  if (!lokasi || !soal || !b) return new Response("Tidak ditemukan", { status: 404 });

  let isi: Buffer;
  try {
    isi = await fs.readFile(lokasi);
  } catch {
    return new Response("Tidak ditemukan", { status: 404 });
  }
  const ext = b.tipe === "pdf" ? "pdf" : "webp";
  const urutan = soal.berkas.length > 1 ? `-${soal.berkas.indexOf(b) + 1}` : "";
  const nama = `${jadikanSlug(`soal ${soal.jenis} ${soal.mapel} kelas ${soal.kelas} ${soal.tahun.replace("/", "-")}`)}${urutan}.${ext}`;
  const unduh = new URL(req.url).searchParams.has("unduh");
  return new Response(new Uint8Array(isi), {
    headers: {
      "content-type": b.tipe === "pdf" ? "application/pdf" : "image/webp",
      "content-length": String(isi.length),
      "content-disposition": `${unduh ? "attachment" : "inline"}; filename="${nama}"`,
      "cache-control": "private, max-age=3600",
      "x-content-type-options": "nosniff",
      "x-robots-tag": "noindex",
    },
  });
}
