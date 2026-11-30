import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { cookies, headers } from "next/headers";
import { bacaJson, DIR_PRIVAT, filePrivat, ubahJson } from "@/lib/server/penyimpanan";
import { bacaToken, buatToken } from "@/lib/server/sesi";
import { bacaSiswa } from "@/lib/server/absensi";
import { MAKS_BYTE_BERKAS, type BerkasSoal, type Soal } from "@/lib/bank-soal/tipe";

/**
 * Daftar soal di data/privat/bank-soal.json, berkasnya di data/privat/bank-soal/<id>/.
 * Folder privat: berkas hanya disajikan lewat /bank-soal/berkas/... setelah NISN siswa dicek.
 */
const FILE = filePrivat("bank-soal");
export const DIR_SOAL = path.join(DIR_PRIVAT, "bank-soal");

export const bacaBankSoal = () => bacaJson<Soal[]>(FILE, []);
export const ubahBankSoal = (fn: (semua: Soal[]) => Soal[]) => ubahJson<Soal[]>(FILE, [], fn);

export class GalatSoal extends Error {}

/** Simpan satu berkas unggahan ke folder soal. PDF disimpan apa adanya, foto dikecilkan ke WebP. */
export async function simpanBerkasSoal(idSoal: string, urutan: number, berkas: File): Promise<BerkasSoal> {
  if (berkas.size > MAKS_BYTE_BERKAS) throw new GalatSoal(`"${berkas.name}" lebih dari 15 MB.`);
  const isi = Buffer.from(await berkas.arrayBuffer());
  const dir = path.join(DIR_SOAL, idSoal);
  await fs.mkdir(dir, { recursive: true });

  if (isi.subarray(0, 5).toString("latin1") === "%PDF-") {
    const file = `${urutan}.pdf`;
    await fs.writeFile(path.join(dir, file), isi);
    return { file, nama: berkas.name.slice(0, 120), tipe: "pdf", ukuran: isi.length };
  }

  let data: Buffer;
  try {
    data = await sharp(isi, { animated: false }).rotate().resize({ width: 2000, height: 2800, fit: "inside", withoutEnlargement: true }).webp({ quality: 80 }).toBuffer();
  } catch {
    throw new GalatSoal(`"${berkas.name}" bukan PDF atau foto. Gunakan PDF, JPG, atau PNG.`);
  }
  const file = `${urutan}.webp`;
  await fs.writeFile(path.join(dir, file), data);
  return { file, nama: berkas.name.slice(0, 120), tipe: "gambar", ukuran: data.length };
}

export async function hapusFolderSoal(idSoal: string) {
  if (!/^[a-f0-9]{6,20}$/.test(idSoal)) return;
  await fs.rm(path.join(DIR_SOAL, idSoal), { recursive: true, force: true });
}

/** Path aman ke satu berkas soal, atau null. */
export function pathBerkas(idSoal: string, file: string): string | null {
  if (!/^[a-f0-9]{6,20}$/.test(idSoal) || !/^\d{1,3}\.(pdf|webp)$/.test(file)) return null;
  return path.join(DIR_SOAL, idSoal, file);
}

/* ---------- Sesi siswa (cukup NISN) ---------- */

export const COOKIE_SISWA = "sesi_bank_soal";
const UMUR = 12 * 60 * 60;

async function pakaiHttps() {
  const h = await headers();
  const proto = h.get("x-forwarded-proto");
  if (proto) return proto.split(",")[0].trim() === "https";
  return (h.get("origin") ?? h.get("referer") ?? "").startsWith("https:");
}

export async function pasangSesiSiswa(idSiswa: string) {
  const token = buatToken({ u: `siswa:${idSiswa}`, v: 0, e: Date.now() + UMUR * 1000 });
  (await cookies()).set(COOKIE_SISWA, token, { httpOnly: true, sameSite: "lax", secure: await pakaiHttps(), path: "/", maxAge: UMUR });
}

export async function hapusSesiSiswa() {
  (await cookies()).delete(COOKIE_SISWA);
}

/** Siswa aktif yang sedang membuka bank soal, atau null. */
export async function siswaBankSoal() {
  const isi = bacaToken((await cookies()).get(COOKIE_SISWA)?.value);
  if (!isi?.u.startsWith("siswa:")) return null;
  const id = isi.u.slice(6);
  return (await bacaSiswa()).find((s) => s.id === id && s.aktif) ?? null;
}
