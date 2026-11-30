"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useMemo, useState, useTransition } from "react";
import { BookOpenText, Download, Eye, FileText, Image as IkonGambar, LoaderCircle, LogOut, Search, UserRound } from "lucide-react";
import { keluarBankSoal, masukBankSoal } from "@/app/(situs)/bank-soal/aksi";
import { JENIS_UJIAN, LABEL_UJIAN, TINGKAT_KELAS, ukuranRapi, type Soal, type TingkatKelas } from "@/lib/bank-soal/tipe";

type SoalPublik = Omit<Soal, "oleh">;

export function MasukBankSoal() {
  const id = useId();
  const router = useRouter();
  const [nisn, setNisn] = useState("");
  const [galat, setGalat] = useState("");
  const [sibuk, mulai] = useTransition();

  return (
    <div className="mx-auto max-w-[720px] rounded-[18px] border border-line bg-paper p-6 shadow-card md:p-10">
      <h2 className="text-h3 text-ink">Masuk dengan NISN</h2>
      <p className="mt-2 text-ink-2">Bank soal khusus siswa SMAN 1 Brang Rea. NISN (10 angka) ada di kartu pelajar atau rapor.</p>
      <form
        className="mt-8 flex flex-col gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          setGalat("");
          mulai(async () => {
            try {
              const h = await masukBankSoal(nisn);
              if (h.ok) router.refresh();
              else setGalat(h.pesan);
            } catch {
              setGalat("Koneksi ke server gagal. Coba lagi.");
            }
          });
        }}
      >
        <div className="flex flex-col gap-2">
          <label htmlFor={`${id}-nisn`} className="text-sm font-semibold text-ink">
            NISN
          </label>
          <input
            id={`${id}-nisn`}
            className="field font-mono tracking-wider"
            inputMode="numeric"
            autoComplete="off"
            maxLength={14}
            placeholder="Contoh: 0081234567"
            value={nisn}
            onChange={(e) => setNisn(e.target.value.replace(/[^\d]/g, ""))}
            aria-invalid={galat ? true : undefined}
            required
          />
        </div>
        {galat && (
          <p role="alert" className="rounded-[10px] border border-[#fecdca] bg-[#fef3f2] px-4 py-3 text-sm text-[#912018]">
            {galat}
          </p>
        )}
        <div>
          <button type="submit" className="btn-solid" disabled={sibuk || nisn.length < 10}>
            {sibuk ? <LoaderCircle size={18} className="animate-spin" aria-hidden="true" /> : <BookOpenText size={18} aria-hidden="true" />}
            Buka bank soal
          </button>
        </div>
      </form>
    </div>
  );
}

const pilihCls = "field !h-11 w-full min-w-0 !py-0 text-[0.9375rem]";

export function DaftarBankSoal({ siswa, tingkat, soal }: { siswa: { nama: string; kelas: string }; tingkat: TingkatKelas | null; soal: SoalPublik[] }) {
  const router = useRouter();
  const [kelas, setKelas] = useState<string>(tingkat ?? "");
  const [mapel, setMapel] = useState("");
  const [jenis, setJenis] = useState("");
  const [tahun, setTahun] = useState("");
  const [cari, setCari] = useState("");
  const [keluar, mulaiKeluar] = useTransition();

  const daftarMapel = useMemo(() => [...new Set(soal.map((s) => s.mapel))].sort((a, b) => a.localeCompare(b, "id")), [soal]);
  const daftarTahun = useMemo(() => [...new Set(soal.map((s) => s.tahun))].sort().reverse(), [soal]);
  const q = cari.trim().toLowerCase();
  const tampil = soal
    .filter((s) => (!kelas || s.kelas === kelas) && (!mapel || s.mapel === mapel) && (!jenis || s.jenis === jenis) && (!tahun || s.tahun === tahun))
    .filter((s) => !q || `${s.mapel} ${s.ket ?? ""}`.toLowerCase().includes(q))
    .sort((a, b) => b.tahun.localeCompare(a.tahun) || a.mapel.localeCompare(b.mapel, "id"));

  return (
    <div className="mx-auto flex max-w-[1000px] flex-col gap-6">
      <div className="flex flex-wrap items-center gap-4 rounded-[18px] border border-line bg-paper p-5 shadow-card md:p-6">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-brand-soft text-brand">
          <UserRound size={24} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-lg font-semibold text-ink">{siswa.nama}</p>
          <p className="text-sm text-muted">Kelas {siswa.kelas} · selamat belajar!</p>
        </div>
        <button type="button" className="btn-pill" disabled={keluar} onClick={() => mulaiKeluar(async () => (await keluarBankSoal(), router.refresh()))}>
          <LogOut size={16} aria-hidden="true" /> Keluar
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 rounded-[18px] border border-line bg-paper p-4 sm:p-5 md:p-6 lg:grid-cols-5">
        <label className="flex min-w-0 flex-col gap-1.5">
          <span className="text-sm font-semibold text-ink">Kelas</span>
          <select className={pilihCls} value={kelas} onChange={(e) => setKelas(e.target.value)}>
            <option value="">Semua kelas</option>
            {TINGKAT_KELAS.map((k) => (
              <option key={k} value={k}>
                Kelas {k}
              </option>
            ))}
          </select>
        </label>
        <label className="flex min-w-0 flex-col gap-1.5">
          <span className="text-sm font-semibold text-ink">Mata pelajaran</span>
          <select className={pilihCls} value={mapel} onChange={(e) => setMapel(e.target.value)}>
            <option value="">Semua mapel</option>
            {daftarMapel.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </label>
        <label className="flex min-w-0 flex-col gap-1.5">
          <span className="text-sm font-semibold text-ink">Jenis ujian</span>
          <select className={pilihCls} value={jenis} onChange={(e) => setJenis(e.target.value)}>
            <option value="">Semua ujian</option>
            {JENIS_UJIAN.map((j) => (
              <option key={j} value={j}>
                {LABEL_UJIAN[j].singkat}
              </option>
            ))}
          </select>
        </label>
        <label className="flex min-w-0 flex-col gap-1.5">
          <span className="text-sm font-semibold text-ink">Tahun ajaran</span>
          <select className={pilihCls} value={tahun} onChange={(e) => setTahun(e.target.value)}>
            <option value="">Semua tahun</option>
            {daftarTahun.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </label>
        <label className="col-span-2 flex flex-col gap-1.5 lg:col-span-1">
          <span className="text-sm font-semibold text-ink">Cari</span>
          <span className="relative">
            <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
            <input className={`${pilihCls} !pl-10`} value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Mis. biologi" />
          </span>
        </label>
      </div>

      <p className="text-sm text-muted" aria-live="polite">
        {tampil.length} paket soal
      </p>

      {tampil.length === 0 ? (
        <div className="rounded-[18px] border border-dashed border-line px-6 py-14 text-center">
          <BookOpenText size={28} aria-hidden="true" className="mx-auto text-muted" />
          <p className="mt-3 font-semibold text-ink">Belum ada soal yang cocok</p>
          <p className="mt-1 text-sm text-muted">Coba ganti filter, misalnya pilih &quot;Semua kelas&quot; atau &quot;Semua tahun&quot;.</p>
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {tampil.map((s) => {
            const total = s.berkas.reduce((n, b) => n + b.ukuran, 0);
            const pdf = s.berkas.filter((b) => b.tipe === "pdf").length;
            const foto = s.berkas.length - pdf;
            const satu = s.berkas.length === 1 ? s.berkas[0] : null;
            return (
              <li key={s.id} className="flex min-w-0 flex-col rounded-[18px] border border-line bg-paper p-5 transition-shadow hover:shadow-card">
                <div className="flex flex-wrap gap-1.5 text-xs font-semibold">
                  <span className="rounded-full bg-brand-soft px-2.5 py-1 text-brand">{LABEL_UJIAN[s.jenis].singkat}</span>
                  <span className="rounded-full bg-paper-2 px-2.5 py-1 text-ink-2">Kelas {s.kelas}</span>
                </div>
                <p className="mt-3 text-lg font-semibold leading-snug text-ink">{s.mapel}</p>
                <p className="mt-1 text-sm text-muted">
                  Semester {s.semester} · {s.tahun}
                </p>
                {s.ket && <p className="mt-2 text-sm text-ink-2">{s.ket}</p>}
                <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                  {pdf > 0 && (
                    <span className="inline-flex items-center gap-1">
                      <FileText size={14} aria-hidden="true" /> {pdf} PDF
                    </span>
                  )}
                  {foto > 0 && (
                    <span className="inline-flex items-center gap-1">
                      <IkonGambar size={14} aria-hidden="true" /> {foto} foto
                    </span>
                  )}
                  <span>{ukuranRapi(total)}</span>
                </p>
                <div className="mt-auto flex gap-2 pt-5">
                  <Link href={`/bank-soal/${s.id}`} className="btn-solid flex-1 justify-center !px-4">
                    <Eye size={17} aria-hidden="true" /> Lihat
                  </Link>
                  {satu ? (
                    <a href={`/bank-soal/berkas/${s.id}/${satu.file}?unduh=1`} className="btn-pill !px-4" download>
                      <Download size={17} aria-hidden="true" /> Unduh
                    </a>
                  ) : (
                    <Link href={`/bank-soal/${s.id}#unduh`} className="btn-pill !px-4">
                      <Download size={17} aria-hidden="true" /> Unduh
                    </Link>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
