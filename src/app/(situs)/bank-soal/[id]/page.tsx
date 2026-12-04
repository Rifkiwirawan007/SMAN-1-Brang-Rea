import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, Download, ExternalLink } from "lucide-react";
import { bacaBankSoal, siswaBankSoal } from "@/lib/server/bank-soal";
import { penggunaSaatIni } from "@/lib/server/pengguna";
import { boleh } from "@/lib/cms/peran";
import { LABEL_UJIAN, ukuranRapi } from "@/lib/bank-soal/tipe";
import { PageHero } from "@/components/ui/page-hero";

export const metadata: Metadata = { title: "Lihat soal", robots: { index: false } };
export const instant = false;

/** Cache Components mewajibkan minimal satu param; isi sebenarnya selalu dibaca saat diminta (butuh sesi NISN). */
export async function generateStaticParams() {
  return [{ id: "_" }];
}

async function Isi({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  if (!(await siswaBankSoal())) {
    const p = await penggunaSaatIni();
    if (!p || !boleh(p.peran, "bank-soal")) redirect("/bank-soal");
  }
  const s = (await bacaBankSoal()).find((x) => x.id === id);
  if (!s) notFound();
  const url = (file: string, unduh = false) => `/bank-soal/berkas/${s.id}/${file}${unduh ? "?unduh=1" : ""}`;

  return (
    <>
    <PageHero
      judul={s.mapel}
      teks={`${LABEL_UJIAN[s.jenis].panjang} · Kelas ${s.kelas} · Semester ${s.semester} · ${s.tahun}`}
      gambar="/images/sekolah/banner-kelas.jpg"
      alt="Siswa SMAN 1 Brang Rea belajar di dalam kelas"
      posisiGambar="center 45%"
      jejak={[{ label: "Beranda", href: "/" }, { label: "Bank soal", href: "/bank-soal" }, { label: s.mapel }]}
    />
    <section className="section-y" aria-label="Lihat soal">
    <div className="container-site">
    <div className="mx-auto flex max-w-[900px] flex-col gap-6">
      <Link href="/bank-soal" className="inline-flex items-center gap-2 self-start text-sm font-medium text-brand hover:underline">
        <ArrowLeft size={16} aria-hidden="true" /> Kembali ke daftar soal
      </Link>

      <div className="rounded-[18px] border border-line bg-paper p-5 shadow-card md:p-6">
        <div className="flex flex-wrap gap-1.5 text-xs font-semibold">
          <span className="rounded-full bg-brand-soft px-2.5 py-1 text-brand">
            {LABEL_UJIAN[s.jenis].singkat} · {LABEL_UJIAN[s.jenis].panjang}
          </span>
          <span className="rounded-full bg-paper-2 px-2.5 py-1 text-ink-2">Kelas {s.kelas}</span>
        </div>
        <h2 className="mt-3 text-h3 text-ink">{s.mapel}</h2>
        <p className="mt-1 text-ink-2">
          Semester {s.semester} · Tahun ajaran {s.tahun}
        </p>
        {s.ket && <p className="mt-2 text-sm text-ink-2">{s.ket}</p>}

        <ul id="unduh" className="mt-5 flex flex-col divide-y divide-line rounded-xl border border-line">
          {s.berkas.map((b, i) => (
            <li key={b.file} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <span className="min-w-0 flex-1 text-sm">
                <span className="block font-medium text-ink">
                  {b.tipe === "pdf" ? "PDF" : "Foto"} {s.berkas.length > 1 ? `halaman ${i + 1}` : ""}
                </span>
                <span className="block truncate text-xs text-muted">
                  {b.nama} · {ukuranRapi(b.ukuran)}
                </span>
              </span>
              <a href={url(b.file)} target="_blank" rel="noopener" className="btn-pill !px-3.5 !py-1.5 text-sm">
                <ExternalLink size={15} aria-hidden="true" /> Buka
              </a>
              <a href={url(b.file, true)} download className="btn-solid !px-3.5 !py-1.5 text-sm">
                <Download size={15} aria-hidden="true" /> Unduh
              </a>
            </li>
          ))}
        </ul>
      </div>

      {/* Pratinjau */}
      <div className="flex flex-col gap-5">
        {s.berkas.map((b, i) =>
          b.tipe === "pdf" ? (
            <div key={b.file} className="overflow-hidden rounded-[18px] border border-line bg-paper-2">
              <object data={url(b.file)} type="application/pdf" className="block h-[80vh] min-h-[480px] w-full" aria-label={`Pratinjau PDF ${i + 1}`}>
                <div className="flex flex-col items-center gap-3 px-6 py-14 text-center">
                  <p className="text-ink-2">Pratinjau PDF tidak didukung di perangkat ini.</p>
                  <a href={url(b.file)} target="_blank" rel="noopener" className="btn-solid">
                    <ExternalLink size={17} aria-hidden="true" /> Buka PDF
                  </a>
                </div>
              </object>
            </div>
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={b.file} src={url(b.file)} alt={`Soal ${s.mapel} halaman ${i + 1}`} loading={i < 2 ? "eager" : "lazy"} className="w-full rounded-[18px] border border-line bg-white" />
          ),
        )}
      </div>
    </div>
    </div>
    </section>
    </>
  );
}

export default function HalamanLihatSoal(props: PageProps<"/bank-soal/[id]">) {
  return (
    <Suspense fallback={<div className="mx-auto mt-40 h-[300px] max-w-[900px] animate-pulse rounded-[18px] bg-paper-2" />}>
      <Isi params={props.params} />
    </Suspense>
  );
}
