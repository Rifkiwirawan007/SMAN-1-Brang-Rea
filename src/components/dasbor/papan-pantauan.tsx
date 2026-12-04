"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { CalendarOff, ChevronLeft, ChevronRight, LoaderCircle, Trash2, UserX } from "lucide-react";
import { hapusTandaKbm, tandaiIzinGuru, tandaiTanpaKbm } from "@/app/dashboard/pantauan/aksi";
import { useKonfirmasi, useToast } from "@/components/dasbor/penyedia";
import { Kartu, Lencana } from "@/components/dasbor/ui";
import { tanggalPanjang } from "@/lib/absensi/tipe";
import {
  dihitung,
  jp,
  LABEL_IZIN,
  LABEL_JAM,
  persenHadir,
  WARNA_JAM,
  type IzinGuru,
  type JenisIzin,
  type RekapKelasHari,
  type SelJam,
  type StatusJam,
  type TanpaKbm,
} from "@/lib/pantauan/tipe";

const geser = (t: string, n: number) => {
  const d = new Date(`${t}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const singkat = (nama: string) => nama.split(",")[0];
const URUT: StatusJam[] = ["masuk", "telat", "diganti", "kosong", "izin", "libur", "menunggu", "belum"];

export function PapanPantauan({
  tanggal,
  hariIni,
  nJam,
  jam,
  kelas,
  sel,
  kelasSiswa,
  izin,
  tanpaKbm,
  daftarGuru,
  bisaAtur,
  libur,
  tanpaAbsenKelas,
}: {
  tanggal: string;
  hariIni: string;
  nJam: number;
  jam: Record<string, [string, string]>;
  kelas: string[];
  sel: SelJam[];
  kelasSiswa: RekapKelasHari[];
  izin: IzinGuru[];
  tanpaKbm: TanpaKbm[];
  daftarGuru: { kunci: string; nama: string }[];
  bisaAtur: boolean;
  libur: boolean;
  tanpaAbsenKelas: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const konfirmasi = useKonfirmasi();
  const [pilih, setPilih] = useState<SelJam | null>(null);
  const buka = (t: string) => router.push(`/dashboard/pantauan?tanggal=${t}`);

  /* ---------- ringkasan ---------- */
  const jumlah = useMemo(() => {
    const r = Object.fromEntries(URUT.map((s) => [s, 0])) as Record<StatusJam, number>;
    for (const s of sel) r[s.status] += jp(s);
    return r;
  }, [sel]);
  const wajib = sel.filter((s) => dihitung(s.status) && s.status !== "izin").reduce((n, s) => n + jp(s), 0);
  const siswa = kelasSiswa.reduce(
    (a, r) => ({ siswa: a.siswa + r.siswa, hadir: a.hadir + r.hadir, terlambat: a.terlambat + r.terlambat, sakit: a.sakit + r.sakit, izin: a.izin + r.izin, alpa: a.alpa + r.alpa, belum: a.belum + r.belum, bolos: a.bolos + r.bolos }),
    { siswa: 0, hadir: 0, terlambat: 0, sakit: 0, izin: 0, alpa: 0, belum: 0, bolos: 0 },
  );
  const kosong = sel.filter((s) => s.status === "kosong");

  /* ---------- form atur ---------- */
  const [form, setForm] = useState<"izin" | "kbm" | null>(null);
  const [guru, setGuru] = useState("");
  const [jenis, setJenis] = useState<JenisIzin>("izin");
  const [jamDari, setJamDari] = useState(0);
  const [jamSampai, setJamSampai] = useState(0);
  const [ket, setKet] = useState("");
  const [kelasPilih, setKelasPilih] = useState<string[]>([]);
  const [sibuk, setSibuk] = useState(false);
  const reset = () => {
    setForm(null);
    setGuru("");
    setJamDari(0);
    setJamSampai(0);
    setKet("");
    setKelasPilih([]);
  };
  const kirim = async () => {
    setSibuk(true);
    try {
      const jamR = jamDari ? { jamDari, jamSampai: jamSampai || jamDari } : {};
      const h =
        form === "izin"
          ? await tandaiIzinGuru({ tanggal, guru, jenis, ket, ...jamR })
          : await tandaiTanpaKbm({ tanggal, kelas: kelasPilih, ket, ...jamR });
      toast(h.pesan, h.ok ? "sukses" : "galat");
      if (h.ok) {
        reset();
        router.refresh();
      }
    } catch {
      toast("Koneksi ke server gagal. Coba lagi.", "galat");
    } finally {
      setSibuk(false);
    }
  };
  const hapus = async (j: "izin" | "tanpaKbm", id: string) => {
    if (!(await konfirmasi({ judul: "Hapus tanda ini?", pesan: "Jam yang terkait akan kembali dihitung seperti biasa.", tombol: "Hapus", bahaya: true }))) return;
    const h = await hapusTandaKbm(j, id);
    toast(h.pesan, h.ok ? "sukses" : "galat");
    if (h.ok) router.refresh();
  };
  const pilihanJam = Array.from({ length: nJam }, (_, i) => i + 1);

  return (
    <div className="flex min-w-0 flex-col gap-6">
      {/* Navigasi tanggal */}
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="d-btn d-btn-garis d-btn-ikon" onClick={() => buka(geser(tanggal, -1))} aria-label="Hari sebelumnya">
          <ChevronLeft size={16} aria-hidden="true" />
        </button>
        <input type="date" className="d-input w-auto" value={tanggal} max={hariIni} onChange={(e) => e.target.value && buka(e.target.value)} aria-label="Tanggal" />
        <button type="button" className="d-btn d-btn-garis d-btn-ikon" onClick={() => buka(geser(tanggal, 1))} disabled={tanggal >= hariIni} aria-label="Hari berikutnya">
          <ChevronRight size={16} aria-hidden="true" />
        </button>
        <span className="ml-1 font-semibold text-ink">{tanggalPanjang(tanggal)}</span>
        {tanggal !== hariIni && (
          <button type="button" className="d-btn d-btn-garis d-btn-kecil" onClick={() => buka(hariIni)}>
            Hari ini
          </button>
        )}
      </div>

      {libur ? (
        <Kartu>
          <p className="py-6 text-center text-muted">Hari Minggu, tidak ada jadwal pelajaran.</p>
        </Kartu>
      ) : (
        <>
          {/* Ringkasan */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="d-kartu p-4">
              <p className="text-sm text-muted">Siswa hadir</p>
              <p className="mt-1 text-3xl font-bold tabular-nums text-ink">
                {siswa.hadir + siswa.terlambat}
                <span className="text-base font-medium text-muted"> / {siswa.siswa}</span>
              </p>
              <p className="mt-1 text-xs text-muted">{persenHadir(siswa)}% · {siswa.terlambat} terlambat</p>
            </div>
            <div className="d-kartu p-4">
              <p className="text-sm text-muted">Siswa tidak hadir</p>
              <p className="mt-1 text-3xl font-bold tabular-nums text-ink">{siswa.sakit + siswa.izin + siswa.alpa}</p>
              <p className="mt-1 text-xs text-muted">
                Sakit {siswa.sakit} · Izin {siswa.izin} · Alpa {siswa.alpa}
                {siswa.belum > 0 && ` · belum scan ${siswa.belum}`}
              </p>
            </div>
            <div className="d-kartu p-4">
              <p className="text-sm text-muted">Jam diajar guru</p>
              <p className="mt-1 text-3xl font-bold tabular-nums text-ink">
                {jumlah.masuk + jumlah.telat}
                <span className="text-base font-medium text-muted"> / {wajib} JP</span>
              </p>
              <p className="mt-1 text-xs text-muted">
                {jumlah.telat} telat mengisi · {jumlah.diganti} diganti · {jumlah.izin} izin
              </p>
            </div>
            <div className={`d-kartu p-4 ${jumlah.kosong ? "ring-2 ring-[#f5a3a3]" : ""}`}>
              <p className="text-sm text-muted">Jam kosong</p>
              <p className={`mt-1 text-3xl font-bold tabular-nums ${jumlah.kosong ? "text-[#b42318]" : "text-ink"}`}>{jumlah.kosong} JP</p>
              <p className="mt-1 text-xs text-muted">{siswa.bolos > 0 ? `${siswa.bolos} siswa indikasi bolos` : "Tidak ada indikasi bolos"}</p>
            </div>
          </div>

          {tanpaAbsenKelas && (
            <p className="rounded-xl border border-[#f5d77f] bg-[#fffaeb] px-4 py-3 text-sm text-[#854d0e]">
              Tidak ada satu pun absen kelas di tanggal ini. Bila hari ini libur atau ada kegiatan sekolah, tandai lewat tombol <b>Tidak ada KBM</b> agar tidak
              terhitung kosong. Hari seperti ini juga tidak dihitung di rekap.
            </p>
          )}

          {/* Papan kelas × jam */}
          <Kartu
            judul="Kehadiran guru per jam pelajaran"
            deskripsi="Dari absen kelas. Klik kotak untuk melihat rinciannya. Lewat 15 menit dari jam mulai tanpa absen kelas = kosong."
            isiClassName="p-0"
          >
            <div className="flex flex-wrap gap-2 border-b border-line px-5 py-3">
              {URUT.filter((s) => s !== "belum" && s !== "menunggu").map((s) => (
                <span key={s} className={`rounded-md border px-2 py-0.5 text-xs font-medium ${WARNA_JAM[s]}`}>
                  {LABEL_JAM[s]}
                </span>
              ))}
            </div>
            <div className="d-gulir-tipis overflow-x-auto">
              <table className="w-full min-w-[980px] table-fixed border-separate border-spacing-1 p-3 text-left text-xs">
                <thead>
                  <tr>
                    <th className="w-16 px-1 text-muted">Kelas</th>
                    {pilihanJam.map((n) => (
                      <th key={n} className="px-1 font-medium text-muted">
                        Jam {n}
                        <span className="block font-normal">{jam[String(n)]?.[0]?.replace(":", ".")}</span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {kelas.map((k) => {
                    const baris = sel.filter((s) => s.kelas === k).sort((a, b) => a.jamMulai - b.jamMulai);
                    const sel2: React.ReactNode[] = [];
                    let n = 1;
                    for (const s of baris) {
                      for (; n < s.jamMulai; n++) sel2.push(<td key={`k${n}`} className="rounded-md bg-paper-2/60" />);
                      const on = pilih?.kelas === s.kelas && pilih.jamMulai === s.jamMulai;
                      sel2.push(
                        <td key={s.jamMulai} colSpan={jp(s)} className="p-0">
                          <button
                            type="button"
                            onClick={() => setPilih(on ? null : s)}
                            className={`block h-full min-h-[46px] w-full rounded-md border px-1.5 py-1 text-left leading-tight ${WARNA_JAM[s.status]} ${on ? "outline outline-2 outline-offset-1 outline-brand-ink" : ""}`}
                            title={`${s.mapel} · ${s.guru} · ${LABEL_JAM[s.status]}`}
                          >
                            <span className="block truncate font-semibold">{s.mapel}</span>
                            <span className="block truncate opacity-80">{singkat(s.guru)}</span>
                          </button>
                        </td>,
                      );
                      n = s.jamSelesai + 1;
                    }
                    for (; n <= nJam; n++) sel2.push(<td key={`k${n}`} className="rounded-md bg-paper-2/60" />);
                    return (
                      <tr key={k}>
                        <th className="px-1 font-semibold text-ink">{k}</th>
                        {sel2}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {pilih && (
              <div className="flex flex-wrap items-start gap-x-8 gap-y-2 border-t border-line bg-paper px-5 py-4 text-sm">
                <div>
                  <p className="font-semibold text-ink">
                    {pilih.kelas} · {pilih.mapel}
                  </p>
                  <p className="text-muted">
                    Jam {pilih.jamMulai}
                    {pilih.jamSelesai > pilih.jamMulai ? `–${pilih.jamSelesai}` : ""} ({pilih.mulai.replace(":", ".")}–{pilih.selesai.replace(":", ".")}) · {pilih.guru}
                  </p>
                </div>
                <div>
                  <span className={`rounded-md border px-2 py-0.5 text-xs font-semibold ${WARNA_JAM[pilih.status]}`}>{LABEL_JAM[pilih.status]}</span>
                  {pilih.ket && <p className="mt-1 text-ink-2">{pilih.ket}</p>}
                  {pilih.diisi && (
                    <p className="mt-1 text-ink-2">
                      Diisi {pilih.diisi.nama} pukul {pilih.diisi.jam} WITA · {pilih.tidakHadir ?? 0} dari {pilih.jumlahSiswa ?? 0} siswa tidak hadir
                    </p>
                  )}
                </div>
              </div>
            )}
          </Kartu>

          <div className="grid min-w-0 gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,420px)] [&>*]:min-w-0">
            {/* Kehadiran siswa per kelas */}
            <Kartu judul="Kehadiran siswa per kelas" deskripsi="Dari absensi pagi (scan gerbang). Bolos = hadir pagi tapi alpa di jam pelajaran." isiClassName="p-0">
              <div className="overflow-x-auto">
                <table className="d-tabel">
                  <thead>
                    <tr>
                      <th>Kelas</th>
                      <th className="!text-right">Hadir</th>
                      <th className="!text-right">Terlambat</th>
                      <th className="!text-right">Sakit</th>
                      <th className="!text-right">Izin</th>
                      <th className="!text-right">Alpa</th>
                      <th className="!text-right">Bolos</th>
                      <th className="!text-right">%</th>
                    </tr>
                  </thead>
                  <tbody>
                    {kelasSiswa.map((r) => {
                      const p = persenHadir(r);
                      return (
                        <tr key={r.kelas}>
                          <td className="font-semibold">{r.kelas}</td>
                          <td className="text-right tabular-nums">
                            {r.hadir + r.terlambat}/{r.siswa}
                          </td>
                          <td className="text-right tabular-nums">{r.terlambat || "–"}</td>
                          <td className="text-right tabular-nums">{r.sakit || "–"}</td>
                          <td className="text-right tabular-nums">{r.izin || "–"}</td>
                          <td className="text-right tabular-nums">{r.alpa + r.belum || "–"}</td>
                          <td className="text-right tabular-nums">{r.bolos || "–"}</td>
                          <td className="text-right">
                            <Lencana warna={p >= 95 ? "hijau" : p >= 90 ? "kuning" : "merah"}>{p}%</Lencana>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Kartu>

            <div className="flex min-w-0 flex-col gap-6">
              <Kartu judul={`Jam kosong (${kosong.length})`} isiClassName="p-0">
                {kosong.length === 0 ? (
                  <p className="px-5 py-6 text-center text-sm text-muted">Tidak ada jam kosong.</p>
                ) : (
                  <ul className="divide-y divide-line">
                    {kosong.map((s) => (
                      <li key={`${s.kelas}-${s.jamMulai}`} className="flex items-center gap-3 px-5 py-2.5 text-sm">
                        <span className="w-12 shrink-0 font-semibold text-ink">{s.kelas}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-ink">{s.guru}</span>
                          <span className="block truncate text-xs text-muted">
                            {s.mapel} · Jam {s.jamMulai}
                            {s.jamSelesai > s.jamMulai ? `–${s.jamSelesai}` : ""}
                          </span>
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </Kartu>

              {(bisaAtur || izin.length > 0 || tanpaKbm.length > 0) && (
                <Kartu
                  judul="Izin guru & kegiatan"
                  deskripsi="Jam yang ditandai jadi abu-abu dan tidak dihitung kosong."
                  isiClassName="p-0"
                  aksi={
                    bisaAtur && !form ? (
                      <div className="flex gap-1.5">
                        <button type="button" className="d-btn d-btn-garis d-btn-kecil" onClick={() => setForm("izin")}>
                          <UserX size={14} aria-hidden="true" /> Guru izin
                        </button>
                        <button type="button" className="d-btn d-btn-garis d-btn-kecil" onClick={() => setForm("kbm")}>
                          <CalendarOff size={14} aria-hidden="true" /> Tidak ada KBM
                        </button>
                      </div>
                    ) : undefined
                  }
                >
                  {form && (
                    <div className="flex flex-col gap-3 border-b border-line bg-paper px-5 py-4">
                      <p className="text-sm font-semibold text-ink">{form === "izin" ? "Tandai guru izin" : "Tandai tidak ada KBM"} · {tanggalPanjang(tanggal)}</p>
                      {form === "izin" ? (
                        <>
                          <select className="d-input" value={guru} onChange={(e) => setGuru(e.target.value)} aria-label="Guru">
                            <option value="">Pilih guru</option>
                            {daftarGuru.map((g) => (
                              <option key={g.kunci} value={g.kunci}>
                                {g.nama}
                              </option>
                            ))}
                          </select>
                          <div className="flex flex-wrap gap-1.5">
                            {(Object.keys(LABEL_IZIN) as JenisIzin[]).map((j) => (
                              <button key={j} type="button" onClick={() => setJenis(j)} className={`d-btn d-btn-kecil ${jenis === j ? "d-btn-utama" : "d-btn-garis"}`}>
                                {LABEL_IZIN[j]}
                              </button>
                            ))}
                          </div>
                        </>
                      ) : (
                        <div>
                          <p className="d-label">Kelas</p>
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            <button type="button" onClick={() => setKelasPilih([])} className={`d-btn d-btn-kecil ${kelasPilih.length === 0 ? "d-btn-utama" : "d-btn-garis"}`}>
                              Semua kelas
                            </button>
                            {kelas.map((k) => (
                              <button
                                key={k}
                                type="button"
                                onClick={() => setKelasPilih((d) => (d.includes(k) ? d.filter((x) => x !== k) : [...d, k]))}
                                className={`d-btn d-btn-kecil ${kelasPilih.includes(k) ? "d-btn-utama" : "d-btn-garis"}`}
                              >
                                {k}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                      <div className="grid grid-cols-2 gap-2">
                        <label className="flex flex-col gap-1">
                          <span className="d-label">Dari jam</span>
                          <select className="d-input" value={jamDari} onChange={(e) => setJamDari(Number(e.target.value))}>
                            <option value={0}>Seharian</option>
                            {pilihanJam.map((n) => (
                              <option key={n} value={n}>
                                Jam {n}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="flex flex-col gap-1">
                          <span className="d-label">Sampai jam</span>
                          <select className="d-input" value={jamSampai} onChange={(e) => setJamSampai(Number(e.target.value))} disabled={!jamDari}>
                            <option value={0}>{jamDari ? `Jam ${jamDari}` : "Seharian"}</option>
                            {pilihanJam.filter((n) => n > jamDari).map((n) => (
                              <option key={n} value={n}>
                                Jam {n}
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>
                      <input className="d-input" value={ket} onChange={(e) => setKet(e.target.value)} maxLength={120} placeholder={form === "izin" ? "Keterangan (opsional), mis. MGMP di Taliwang" : "Kegiatan, mis. Class meeting, SAS, Upacara HUT RI"} />
                      <div className="flex gap-2">
                        <button type="button" className="d-btn d-btn-utama d-btn-kecil" onClick={kirim} disabled={sibuk || (form === "izin" ? !guru : ket.trim().length < 3)}>
                          {sibuk && <LoaderCircle size={14} className="animate-spin" aria-hidden="true" />} Simpan
                        </button>
                        <button type="button" className="d-btn d-btn-garis d-btn-kecil" onClick={reset}>
                          Batal
                        </button>
                      </div>
                    </div>
                  )}
                  {izin.length === 0 && tanpaKbm.length === 0 ? (
                    !form && <p className="px-5 py-6 text-center text-sm text-muted">Belum ada tanda untuk tanggal ini.</p>
                  ) : (
                    <ul className="divide-y divide-line">
                      {tanpaKbm.map((x) => (
                        <li key={x.id} className="flex items-start gap-3 px-5 py-2.5 text-sm">
                          <CalendarOff size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-muted" />
                          <span className="min-w-0 flex-1">
                            <span className="block font-medium text-ink">{x.ket}</span>
                            <span className="block text-xs text-muted">
                              {x.kelas.length ? x.kelas.join(", ") : "Semua kelas"} · {x.jamDari ? `Jam ${x.jamDari}–${x.jamSampai}` : "Seharian"} · oleh {x.oleh}
                            </span>
                          </span>
                          {bisaAtur && (
                            <button type="button" className="d-btn d-btn-hantu-bahaya d-btn-kecil" onClick={() => hapus("tanpaKbm", x.id)} aria-label="Hapus">
                              <Trash2 size={14} aria-hidden="true" />
                            </button>
                          )}
                        </li>
                      ))}
                      {izin.map((x) => (
                        <li key={x.id} className="flex items-start gap-3 px-5 py-2.5 text-sm">
                          <UserX size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-muted" />
                          <span className="min-w-0 flex-1">
                            <span className="block font-medium text-ink">
                              {x.guru.nama} · {LABEL_IZIN[x.jenis]}
                            </span>
                            <span className="block text-xs text-muted">
                              {x.jamDari ? `Jam ${x.jamDari}–${x.jamSampai}` : "Seharian"}
                              {x.ket ? ` · ${x.ket}` : ""} · oleh {x.oleh}
                            </span>
                          </span>
                          {bisaAtur && (
                            <button type="button" className="d-btn d-btn-hantu-bahaya d-btn-kecil" onClick={() => hapus("izin", x.id)} aria-label="Hapus">
                              <Trash2 size={14} aria-hidden="true" />
                            </button>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </Kartu>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
