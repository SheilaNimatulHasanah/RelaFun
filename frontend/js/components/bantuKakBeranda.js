// Bantu Kak! versi Beranda: chat ringkas seputar KONSEP Relasi & Fungsi (tidak terikat soal).
// Tidak menyelesaikan soal; untuk soal, siswa diarahkan ke Latihan di modul.
// Beban kognitif: panel tertutup sampai dibuka, tanpa panggilan AI otomatis, balasan singkat.

import { api, GalatApi } from '../api.js';
import { h, idAcak } from '../ui.js';

const MAKS_RIWAYAT = 6;
const TEKS_CADANGAN_LOKAL = 'Bantu Kak! belum bisa dihubungi (mungkin sedang offline). '
  + 'Sambil menunggu, buka modul dan coba soal Latihan, ya. Tanya lagi saat internet tersambung.';

export function buatBantuKakBeranda() {
  const riwayat = [];
  let sibuk = false;

  const daftarPesan = h('ol', { class: 'bantu-kak-beranda-daftar', 'aria-live': 'polite', 'aria-label': 'Percakapan dengan Bantu Kak!' },
    h('li', { class: 'bantu-kak-beranda-gelembung bantu-kak-beranda-dari-kak' },
      h('p', {}, 'Hai! Mau tanya apa tentang Relasi dan Fungsi? Misalnya: “Apa beda relasi dan fungsi?”')));

  const input = h('textarea', {
    id: 'input-bantu-kak-beranda',
    class: 'bantu-kak-beranda-input', rows: 2, maxlength: 300,
    placeholder: 'Tulis pertanyaanmu tentang Relasi dan Fungsi… (tidak perlu menulis nama)',
  });
  const tombolTanya = h('button', { class: 'tombol tombol-utama', type: 'submit' }, 'Tanya');
  const status = h('p', { class: 'pesan-status', role: 'status' });

  const formulir = h('form', { class: 'bantu-kak-beranda-formulir' },
    h('label', { for: 'input-bantu-kak-beranda', class: 'label-kecil' }, 'Pertanyaanmu'),
    h('div', { class: 'bantu-kak-beranda-baris' }, input, tombolTanya),
    status);

  function tambahGelembung(dari, teks, { pertanyaan = '', catatan = '' } = {}) {
    const isi = [h('p', {}, teks)];
    if (pertanyaan) isi.push(h('p', { class: 'bantu-kak-beranda-pertanyaan' }, `🤔 ${pertanyaan}`));
    if (catatan) isi.push(h('p', { class: 'bantu-kak-beranda-catatan' }, catatan));
    const li = h('li', { class: `bantu-kak-beranda-gelembung bantu-kak-beranda-dari-${dari}` }, ...isi);
    daftarPesan.append(li);
    li.scrollIntoView({ block: 'nearest' });
  }

  function simpanRiwayat(peran, teks) {
    if (!teks) return;
    riwayat.push({ peran, teks });
    while (riwayat.length > MAKS_RIWAYAT) riwayat.shift();
  }

  function aturSibuk(nilai) {
    sibuk = nilai;
    tombolTanya.disabled = nilai;
    status.textContent = nilai ? 'Bantu Kak! sedang berpikir…' : '';
  }

  formulir.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (sibuk) return;
    const pesan = input.value.trim();
    if (!pesan) {
      status.textContent = 'Tulis dulu pertanyaanmu, ya.';
      input.focus();
      return;
    }
    tambahGelembung('siswa', pesan);
    input.value = '';
    aturSibuk(true);
    try {
      const balasan = await api.bimbinganUmum({ id_klien: idAcak(), pesan, riwayat: [...riwayat] });
      aturSibuk(false);
      simpanRiwayat('siswa', pesan);
      simpanRiwayat('pembimbing', `${balasan.pesan} ${balasan.pertanyaan || ''}`.trim());
      tambahGelembung('kak', balasan.pesan, {
        pertanyaan: balasan.pertanyaan,
        catatan: balasan.sumber === 'gemini' ? 'Dari Bantu Kak! (AI). AI bisa keliru: tetap periksa sendiri, ya.' : '',
      });
    } catch (galat) {
      aturSibuk(false);
      if (galat instanceof GalatApi && galat.status === 429) {
        status.textContent = galat.message;
        input.value = pesan;
        daftarPesan.lastElementChild?.remove();
        return;
      }
      tambahGelembung('kak', galat instanceof GalatApi && galat.status < 500 ? galat.message : TEKS_CADANGAN_LOKAL);
    }
  });

  const el = h('div', { class: 'bantu-kak-beranda-panel', id: 'panel-bantu-kak-beranda' }, daftarPesan, formulir);
  return { el, fokus: () => input.focus() };
}
