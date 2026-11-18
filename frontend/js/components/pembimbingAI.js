// Pembimbing Berpikir: bimbingan bertahap model Rigorous Mathematical Thinking (RMT).
// Siswa memilih di fase mana ia bingung: ① Memahami soal (Input) → ② Merencanakan (Elaborasi)
// → ③ Memeriksa jawaban (Output/Validasi). Server (Gemini) membalas SATU langkah kecil + satu
// pertanyaan pengarah, tanpa jawaban akhir. Offline / AI mati → petunjuk tersimpan di HP.
// Beban kognitif: panel tertutup sampai diminta, hanya balasan terbaru yang tampil, tanpa panggilan otomatis.

import { api, GalatApi } from '../api.js';
import { h, idAcak } from '../ui.js';

const TAHAP = [
  { id: 'pahami', nomor: '①', label: 'Memahami soal', fase: 'input' },
  { id: 'rencana', nomor: '②', label: 'Merencanakan langkah', fase: 'elaborasi' },
  { id: 'periksa', nomor: '③', label: 'Memeriksa jawaban', fase: 'output' },
];

const NAMA_FASE = {
  input: 'Fase Input · memahami soal',
  elaborasi: 'Fase Elaborasi · mengolah & merencanakan',
  output: 'Fase Output · menulis & memeriksa',
};

// CERMIN backend/pembimbing.py (PERTANYAAN_TAHAP & INDEKS_DASAR) — dipakai saat offline.
const PERTANYAAN_TAHAP = {
  pahami: 'Apa saja yang DIKETAHUI dan apa yang DITANYA di soal ini?',
  rencana: 'Alat apa yang cocok dipakai (diagram panah, tabel, grafik, atau rumus), dan apa langkah pertamamu?',
  periksa: 'Coba cek lagi: kalau jawabanmu dimasukkan kembali ke soal, apakah semuanya cocok?',
};
const INDEKS_DASAR = { pahami: 0, rencana: 1, periksa: 2 };
const MAKS_RIWAYAT = 6;

function petunjukLokal(soal, tahap, bantuanKe) {
  const daftar = soal.hint || [];
  const indeks = Math.min(Math.max(INDEKS_DASAR[tahap], bantuanKe - 1), daftar.length - 1);
  return {
    fase: TAHAP.find((t) => t.id === tahap).fase,
    jenis: 'petunjuk',
    pesan: daftar.length ? daftar[indeks] : 'Baca lagi soalnya pelan-pelan dan tandai informasi yang penting.',
    pertanyaan: PERTANYAAN_TAHAP[tahap],
    sumber: 'lokal',
  };
}

/**
 * @param soal objek soal latihan dari bank soal
 * @param ambilJawaban () => jawaban siswa saat ini (atau null)
 */
export function buatPembimbing(soal, { ambilJawaban }) {
  let bantuanKe = 0;
  let sibuk = false;
  const riwayat = [];

  const tombolBuka = h('button', {
    class: 'tombol tombol-pembimbing', type: 'button', 'aria-expanded': 'false',
    onclick: () => bukaPanel(!panel.hidden ? false : true),
  }, '🧭 Butuh bantuan berpikir?');

  const pesanPengantar = h('p', { class: 'pengantar-pembimbing' }, 'Di bagian mana kamu bingung? Pilih satu:');
  const tombolTahap = TAHAP.map((t) => h('button', {
    class: 'tombol tombol-tahap', type: 'button', 'data-tahap': t.id,
    onclick: () => minta(t.id, null),
  }, h('span', { class: 'nomor-tahap', 'aria-hidden': 'true' }, t.nomor), ` ${t.label}`));

  const inputPesan = h('textarea', {
    class: 'input-pembimbing', rows: 2, maxlength: 300,
    placeholder: 'Atau tulis pertanyaanmu sendiri… (tidak perlu menulis nama)',
    'aria-label': 'Pertanyaan untuk pembimbing',
  });
  const tombolKirim = h('button', {
    class: 'tombol tombol-sekunder', type: 'button',
    onclick: () => {
      const teks = inputPesan.value.trim();
      if (!teks) { inputPesan.focus(); return; }
      minta(tebakTahap(), teks);
    },
  }, 'Tanya');

  const status = h('p', { class: 'pesan-status', 'aria-live': 'polite' });
  const kotakBalasan = h('div', { class: 'balasan-pembimbing', 'aria-live': 'polite' });
  kotakBalasan.hidden = true;
  const daftarRiwayat = h('ol', { class: 'riwayat-pembimbing' });
  const lipatanRiwayat = h('details', { class: 'lipatan-riwayat' },
    h('summary', {}, 'Bimbingan sebelumnya'), daftarRiwayat);
  lipatanRiwayat.hidden = true;

  const panel = h('section', { class: 'panel-pembimbing', 'aria-label': 'Pembimbing Berpikir' },
    pesanPengantar,
    h('div', { class: 'pilihan-tahap' }, ...tombolTahap),
    kotakBalasan,
    h('div', { class: 'baris-tanya' }, inputPesan, tombolKirim),
    status,
    lipatanRiwayat);
  panel.hidden = true;

  function bukaPanel(buka = true) {
    panel.hidden = !buka;
    tombolBuka.setAttribute('aria-expanded', String(buka));
    tombolBuka.textContent = buka ? '🧭 Tutup pembimbing' : '🧭 Butuh bantuan berpikir?';
  }

  function tebakTahap() {
    // Pertanyaan bebas: bila jawaban sudah diisi, anggap siswa sedang memeriksa; jika belum, memahami.
    return ambilJawaban() === null ? 'pahami' : 'periksa';
  }

  function aturSibuk(nilai) {
    sibuk = nilai;
    [...tombolTahap, tombolKirim].forEach((t) => { t.disabled = nilai; });
    status.textContent = nilai ? 'Pembimbing sedang berpikir…' : '';
  }

  function tampilkan(balasan) {
    const isi = [
      h('p', { class: 'fase-pembimbing' }, NAMA_FASE[balasan.fase] || ''),
      h('p', { class: 'isi-balasan' }, balasan.pesan),
    ];
    if (balasan.pertanyaan) isi.push(h('p', { class: 'pertanyaan-pembimbing' }, `🤔 ${balasan.pertanyaan}`));
    isi.push(h('p', { class: 'sumber-balasan' },
      balasan.sumber === 'gemini' ? 'Dibantu AI. AI bisa keliru: tetap periksa sendiri, ya.' : 'Petunjuk tersimpan.'));
    kotakBalasan.replaceChildren(...isi);
    kotakBalasan.hidden = false;
  }

  function simpanRiwayat(peran, teks) {
    if (!teks) return;
    riwayat.push({ peran, teks });
    while (riwayat.length > MAKS_RIWAYAT) riwayat.shift();
  }

  function pindahkanKeRiwayat() {
    if (kotakBalasan.hidden) return;
    const teks = [...kotakBalasan.querySelectorAll('.isi-balasan, .pertanyaan-pembimbing')].map((p) => p.textContent).join(' ');
    daftarRiwayat.prepend(h('li', {}, teks));
    lipatanRiwayat.hidden = false;
  }

  async function minta(tahap, pesan) {
    if (sibuk) return;
    bantuanKe += 1;
    tombolTahap.forEach((t) => t.classList.toggle('dipilih', t.dataset.tahap === tahap));
    aturSibuk(true);
    const data = {
      id_klien: idAcak(),
      soal_id: soal.id,
      tahap,
      jawaban: ambilJawaban(),
      pesan,
      riwayat: [...riwayat],
      bantuan_ke: bantuanKe,
    };
    let balasan;
    try {
      balasan = await api.bimbingan(data);
    } catch (galat) {
      if (galat instanceof GalatApi && galat.status === 429) {
        bantuanKe -= 1;
        aturSibuk(false);
        status.textContent = galat.message;
        return;
      }
      balasan = petunjukLokal(soal, tahap, bantuanKe);
    }
    aturSibuk(false);
    pindahkanKeRiwayat();
    simpanRiwayat('siswa', pesan || `(minta bantuan: ${TAHAP.find((t) => t.id === tahap).label})`);
    simpanRiwayat('pembimbing', `${balasan.pesan} ${balasan.pertanyaan || ''}`.trim());
    inputPesan.value = '';
    tampilkan(balasan);
  }

  const el = h('div', { class: 'pembimbing' }, tombolBuka, panel);

  return {
    el,
    jumlah: () => bantuanKe,
    /** Dipanggil setelah jawaban belum tepat: buka panel & sarankan fase memeriksa (tanpa memanggil AI). */
    tawarkanBantuan() {
      if (panel.hidden) bukaPanel(true);
      pesanPengantar.textContent = 'Jawabanmu belum tepat. Mau dibimbing? Pilih bagian yang membuatmu ragu:';
    },
  };
}
