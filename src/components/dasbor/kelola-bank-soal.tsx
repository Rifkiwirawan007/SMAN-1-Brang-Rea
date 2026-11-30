"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { ExternalLink, FileText, Image as IkonGambar, Library, LoaderCircle, Pencil, Search, Trash2, Upload, X } from "lucide-react";
import { hapusSoal, ubahSoal } from "@/app/dashboard/bank-soal/aksi";
import { useKonfirmasi, useToast } from "@/components/dasbor/penyedia";
import { Kartu, Kosong, Lencana, waktuRelatif } from "@/components/dasbor/ui";
import {
  JENIS_UJIAN,
  LABEL_UJIAN,
  MAKS_BERKAS,
  MAKS_BYTE_BERKAS,
  SEMESTER,
  semesterUntuk,
  TINGKAT_KELAS,
  ukuranRapi,
  type JenisUjian,
  type Semester,
  type Soal,
  type TingkatKelas,
} from "@/lib/bank-soal/tipe";

type Isian = { mapel: string; kelas: TingkatKelas | ""; jenis: JenisUjian | ""; semester: Semester | ""; tahun: string; ket: string };

function KolomSoal({ nilai, ubah, mapel, tahun }: { nilai: Isian; ubah: (u: Partial<Isian>) => void; mapel: string[]; tahun: string[] }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <label className="flex flex-col gap-1.5 sm:col-span-2">
        <span className="d-label">Mata pelajaran</span>
        <input className="d-input" list="daftar-mapel" value={nilai.mapel} onChange={(e) => ubah({ mapel: e.target.value })} placeholder="Ketik atau pilih, mis. Matematika" />
        <datalist id="daftar-mapel">
          {mapel.map((m) => (
            <option key={m} value={m} />
          ))}
        </datalist>
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="d-label">Kelas</span>
        <select className="d-input" value={nilai.kelas} onChange={(e) => ubah({ kelas: e.target.value as TingkatKelas })}>
          <option value="">Pilih kelas</option>
          {TINGKAT_KELAS.map((k) => (
            <option key={k} value={k}>
              Kelas {k}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="d-label">Jenis ujian</span>
        <select
          className="d-input"
          value={nilai.jenis}
          onChange={(e) => {
            const j = e.target.value as JenisUjian;
            ubah({ jenis: j, ...(semesterUntuk(j) ? { semester: semesterUntuk(j)! } : {}) });
          }}
        >
          <option value="">Pilih jenis</option>
          {JENIS_UJIAN.map((j) => (
            <option key={j} value={j}>
              {LABEL_UJIAN[j].singkat} · {LABEL_UJIAN[j].panjang}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="d-label">Semester</span>
        <select className="d-input" value={nilai.semester} onChange={(e) => ubah({ semester: e.target.value as Semester })}>
          <option value="">Pilih semester</option>
          {SEMESTER.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="d-label">Tahun ajaran</span>
        <select className="d-input" value={nilai.tahun} onChange={(e) => ubah({ tahun: e.target.value })}>
          {[...new Set([nilai.tahun, ...tahun])].filter(Boolean).map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1.5 sm:col-span-2">
        <span className="d-label">Keterangan (opsional)</span>
        <input className="d-input" value={nilai.ket} onChange={(e) => ubah({ ket: e.target.value })} maxLength={200} placeholder="Mis. paket A, peminatan, atau soal essay saja" />
      </label>
    </div>
  );
}

const lengkap = (n: Isian) => n.mapel.trim().length >= 2 && n.kelas && n.jenis && n.semester && n.tahun;

export function KelolaBankSoal({ soal, mapel, tahun, pengguna }: { soal: Soal[]; mapel: string[]; tahun: string[]; pengguna: { id: string; admin: boolean } }) {
  const router = useRouter();
  const toast = useToast();
  const konfirmasi = useKonfirmasi();
  const kosong: Isian = { mapel: "", kelas: "", jenis: "", semester: "", tahun: tahun[1] ?? tahun[0], ket: "" };

  /* ---------- Unggah ---------- */
  const [isian, setIsian] = useState<Isian>(kosong);
  const [berkas, setBerkas] = useState<File[]>([]);
  const [persen, setPersen] = useState<number | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const tambahBerkas = (daftar: FileList | null) => {
    if (!daftar) return;
    const baru = [...daftar].filter((f) => {
      const ok = f.type === "application/pdf" || f.type.startsWith("image/") || /\.(pdf|jpe?g|png|webp|heic)$/i.test(f.name);
      if (!ok) toast(`"${f.name}" bukan PDF atau foto.`, "galat");
      else if (f.size > MAKS_BYTE_BERKAS) toast(`"${f.name}" lebih dari 15 MB.`, "galat");
      return ok && f.size <= MAKS_BYTE_BERKAS;
    });
    setBerkas((d) => [...d, ...baru].slice(0, MAKS_BERKAS));
    if (inputRef.current) inputRef.current.value = "";
  };

  const unggah = () => {
    if (!lengkap(isian) || !berkas.length) return;
    const form = new FormData();
    Object.entries(isian).forEach(([k, v]) => form.append(k, v));
    berkas.forEach((b) => form.append("berkas", b));
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/bank-soal");
    xhr.upload.onprogress = (e) => e.lengthComputable && setPersen(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => {
      setPersen(null);
      let h: { ok?: boolean; pesan?: string } = {};
      try {
        h = JSON.parse(xhr.responseText);
      } catch {
        /* kosong */
      }
      if (xhr.status === 200 && h.ok) {
        toast(h.pesan ?? "Soal diunggah.", "sukses");
        setIsian({ ...kosong, mapel: "", kelas: isian.kelas, jenis: isian.jenis, semester: isian.semester, tahun: isian.tahun });
        setBerkas([]);
        router.refresh();
      } else toast(h.pesan ?? (xhr.status === 413 ? "Berkas terlalu besar." : "Gagal mengunggah. Coba lagi."), "galat");
    };
    xhr.onerror = () => {
      setPersen(null);
      toast("Koneksi terputus saat mengunggah. Coba lagi.", "galat");
    };
    setPersen(0);
    xhr.send(form);
  };

  /* ---------- Ubah / hapus ---------- */
  const [edit, setEdit] = useState<string | null>(null);
  const [isianEdit, setIsianEdit] = useState<Isian>(kosong);
  const [sibuk, setSibuk] = useState(false);

  const simpanEdit = async (id: string) => {
    if (!lengkap(isianEdit)) return;
    setSibuk(true);
    try {
      const h = await ubahSoal(id, isianEdit as Pick<Soal, "mapel" | "kelas" | "jenis" | "semester" | "tahun"> & { ket: string });
      toast(h.pesan, h.ok ? "sukses" : "galat");
      if (h.ok) {
        setEdit(null);
        router.refresh();
      }
    } catch {
      toast("Koneksi ke server gagal. Coba lagi.", "galat");
    } finally {
      setSibuk(false);
    }
  };

  const hapus = async (s: Soal) => {
    const ya = await konfirmasi({ judul: "Hapus soal ini?", pesan: `${s.mapel} · ${LABEL_UJIAN[s.jenis].singkat} · Kelas ${s.kelas} · ${s.tahun}. Berkasnya ikut terhapus.`, tombol: "Hapus", bahaya: true });
    if (!ya) return;
    const h = await hapusSoal(s.id);
    toast(h.pesan, h.ok ? "sukses" : "galat");
    if (h.ok) router.refresh();
  };

  /* ---------- Filter ---------- */
  const [fKelas, setFKelas] = useState("");
  const [fJenis, setFJenis] = useState("");
  const [cari, setCari] = useState("");
  const q = cari.trim().toLowerCase();
  const tampil = soal.filter(
    (s) => (!fKelas || s.kelas === fKelas) && (!fJenis || s.jenis === fJenis) && (!q || `${s.mapel} ${s.tahun} ${s.ket ?? ""} ${s.oleh.nama}`.toLowerCase().includes(q)),
  );
  const totalByte = soal.reduce((n, s) => n + s.berkas.reduce((m, b) => m + b.ukuran, 0), 0);

  return (
    <div className="grid min-w-0 gap-6 xl:grid-cols-[minmax(0,440px)_minmax(0,1fr)] [&>*]:min-w-0">
      <Kartu judul="Unggah soal" deskripsi="Satu paket = satu ujian satu mapel. Boleh beberapa foto (urut sesuai halaman) atau PDF." className="xl:sticky xl:top-24 xl:self-start">
        <div className="flex flex-col gap-5">
          <KolomSoal nilai={isian} ubah={(u) => setIsian((d) => ({ ...d, ...u }))} mapel={mapel} tahun={tahun} />

          <div>
            <span className="d-label">Berkas soal</span>
            <label
              className="mt-1.5 flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed border-line bg-paper px-4 py-6 text-center hover:border-brand hover:bg-brand-soft/40"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                tambahBerkas(e.dataTransfer.files);
              }}
            >
              <Upload size={22} aria-hidden="true" className="text-brand" />
              <span className="text-sm font-medium text-ink">Pilih PDF atau foto soal</span>
              <span className="text-xs text-muted">Bisa pilih beberapa sekaligus · maks. 15 MB per berkas</span>
              <input ref={inputRef} type="file" multiple accept="application/pdf,image/*" className="sr-only" onChange={(e) => tambahBerkas(e.target.files)} />
            </label>
            {berkas.length > 0 && (
              <ol className="mt-2 flex flex-col divide-y divide-line rounded-xl border border-line">
                {berkas.map((b, i) => (
                  <li key={`${b.name}-${i}`} className="flex items-center gap-2.5 px-3 py-2 text-sm">
                    <span className="w-5 shrink-0 text-right text-xs tabular-nums text-muted">{i + 1}.</span>
                    {b.type === "application/pdf" ? <FileText size={16} aria-hidden="true" className="shrink-0 text-muted" /> : <IkonGambar size={16} aria-hidden="true" className="shrink-0 text-muted" />}
                    <span className="min-w-0 flex-1 truncate text-ink">{b.name}</span>
                    <span className="shrink-0 text-xs text-muted">{ukuranRapi(b.size)}</span>
                    <button type="button" className="d-btn d-btn-garis d-btn-kecil" onClick={() => setBerkas((d) => d.filter((_, j) => j !== i))} aria-label={`Buang ${b.name}`} disabled={persen !== null}>
                      <X size={14} aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ol>
            )}
          </div>

          {persen !== null && (
            <div className="h-2 overflow-hidden rounded-full bg-paper-2" role="progressbar" aria-valuenow={persen} aria-valuemin={0} aria-valuemax={100}>
              <div className="h-full bg-brand transition-[width]" style={{ width: `${persen}%` }} />
            </div>
          )}
          <button type="button" className="d-btn d-btn-utama justify-center py-3 text-base" onClick={unggah} disabled={persen !== null || !lengkap(isian) || !berkas.length}>
            {persen !== null ? <LoaderCircle size={18} className="animate-spin" aria-hidden="true" /> : <Upload size={18} aria-hidden="true" />}
            {persen !== null ? (persen < 100 ? `Mengunggah ${persen}%` : "Memproses…") : "Unggah soal"}
          </button>
          {!lengkap(isian) && <p className="-mt-3 text-center text-xs text-muted">Lengkapi mapel, kelas, jenis ujian, dan semester.</p>}
        </div>
      </Kartu>

      <Kartu judul={`Daftar soal (${soal.length})`} deskripsi={`Total ${ukuranRapi(totalByte)}. Pengelola bisa mengubah dan menghapus unggahannya sendiri.`} isiClassName="p-0">
        <div className="flex flex-wrap items-end gap-3 border-b border-line px-5 py-4">
          <select className="d-input w-full sm:w-auto" value={fKelas} onChange={(e) => setFKelas(e.target.value)} aria-label="Filter kelas">
            <option value="">Semua kelas</option>
            {TINGKAT_KELAS.map((k) => (
              <option key={k} value={k}>
                Kelas {k}
              </option>
            ))}
          </select>
          <select className="d-input w-full sm:w-auto" value={fJenis} onChange={(e) => setFJenis(e.target.value)} aria-label="Filter jenis ujian">
            <option value="">Semua ujian</option>
            {JENIS_UJIAN.map((j) => (
              <option key={j} value={j}>
                {LABEL_UJIAN[j].singkat}
              </option>
            ))}
          </select>
          <div className="relative min-w-[200px] flex-1">
            <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input className="d-input pl-9" value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Cari mapel, tahun, pengunggah" aria-label="Cari soal" />
          </div>
        </div>

        {soal.length === 0 ? (
          <Kosong ikon={Library} judul="Belum ada soal" teks="Soal yang diunggah akan tampil di sini dan di halaman Bank soal untuk siswa." />
        ) : tampil.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-muted">Tidak ada yang cocok.</p>
        ) : (
          <ul className="divide-y divide-line">
            {tampil.map((s) => {
              const bisa = pengguna.admin || s.oleh.id === pengguna.id;
              return (
                <li key={s.id} className="px-5 py-4">
                  {edit === s.id ? (
                    <div className="flex flex-col gap-4">
                      <KolomSoal nilai={isianEdit} ubah={(u) => setIsianEdit((d) => ({ ...d, ...u }))} mapel={mapel} tahun={tahun} />
                      <div className="flex gap-2">
                        <button type="button" className="d-btn d-btn-utama d-btn-kecil" onClick={() => simpanEdit(s.id)} disabled={sibuk || !lengkap(isianEdit)}>
                          Simpan
                        </button>
                        <button type="button" className="d-btn d-btn-garis d-btn-kecil" onClick={() => setEdit(null)}>
                          Batal
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-start gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Lencana warna="hijau">{LABEL_UJIAN[s.jenis].singkat}</Lencana>
                          <Lencana warna="biru">Kelas {s.kelas}</Lencana>
                        </div>
                        <p className="mt-1.5 font-semibold text-ink">{s.mapel}</p>
                        <p className="text-sm text-ink-2">
                          Semester {s.semester} · {s.tahun}
                          {s.ket ? ` · ${s.ket}` : ""}
                        </p>
                        <p className="mt-1 text-xs text-muted">
                          {s.berkas.length} berkas · {ukuranRapi(s.berkas.reduce((n, b) => n + b.ukuran, 0))} · {s.oleh.nama}, {waktuRelatif(s.waktu)}
                        </p>
                      </div>
                      <div className="flex gap-1.5">
                        <a href={`/bank-soal/${s.id}`} target="_blank" rel="noopener" className="d-btn d-btn-garis d-btn-kecil" title="Lihat seperti siswa">
                          <ExternalLink size={14} aria-hidden="true" /> Lihat
                        </a>
                        {bisa && (
                          <>
                            <button
                              type="button"
                              className="d-btn d-btn-garis d-btn-kecil"
                              aria-label="Ubah keterangan"
                              onClick={() => {
                                setEdit(s.id);
                                setIsianEdit({ mapel: s.mapel, kelas: s.kelas, jenis: s.jenis, semester: s.semester, tahun: s.tahun, ket: s.ket ?? "" });
                              }}
                            >
                              <Pencil size={14} aria-hidden="true" />
                            </button>
                            <button type="button" className="d-btn d-btn-hantu-bahaya d-btn-kecil" aria-label="Hapus soal" onClick={() => hapus(s)}>
                              <Trash2 size={14} aria-hidden="true" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Kartu>
    </div>
  );
}
