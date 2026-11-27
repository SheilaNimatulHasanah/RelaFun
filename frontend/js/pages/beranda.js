// Beranda: sapaan, kartu pasang aplikasi, lanjutkan belajar, daftar modul.

import { ambilProfil, ambilProgres, keluar, modulTerakhir, modulTerbuka } from '../auth.js';
import { buatBantuKakBeranda } from '../components/bantuKakBeranda.js';
import { kartuPasang } from '../install.js';
import { DAFTAR_MODUL, ambilModul } from '../modules/daftar.js';
import { jumlahAntrean } from '../offlineQueue.js';
import { h } from '../ui.js';

function statusModul(modul) {
  const p = ambilProgres(modul.nomor);
  if (!modulTerbuka(modul.nomor)) return { kelas: 'terkunci', teks: '🔒 Selesaikan modul sebelumnya' };
  if (p.selesai) {
    const skor = p.skor_kuis === null ? '' : ` · skor ${p.skor_kuis}${p.skor_sementara ? ' ⏳' : ''}`;
    return { kelas: 'selesai', teks: `✓ Selesai${skor}` };
  }
  if (p.langkah_terakhir > 0) return { kelas: 'sedang', teks: '◐ Sedang dipelajari' };
  return { kelas: 'baru', teks: 'Belum dimulai' };
}

// Kartu perkenalan pembimbing AI. Tombol membuka/menutup panel chat Bantu Kak! di dalam kartu ini.
function kartuBantuKak() {
  let chat = null; // dibuat saat pertama dibuka (tanpa panggilan AI otomatis)
  const wadahPanel = h('div', { class: 'bantu-kak-beranda-wadah' });
  wadahPanel.hidden = true;

  const tombol = h('button', {
    class: 'tombol tombol-garis', type: 'button',
    'aria-expanded': 'false', 'aria-controls': 'panel-bantu-kak-beranda',
    onclick: () => {
      const buka = wadahPanel.hidden;
      if (buka && !chat) {
        chat = buatBantuKakBeranda();
        wadahPanel.append(chat.el);
      }
      wadahPanel.hidden = !buka;
      tombol.setAttribute('aria-expanded', String(buka));
      tombol.textContent = buka ? 'Tutup Bantu Kak!' : 'Coba tanya Bantu Kak!';
      if (buka) chat.fokus();
    },
  }, 'Coba tanya Bantu Kak!');

  return h('section', { class: 'kartu kartu-bantu-kak', 'aria-label': 'Kenalan dengan Bantu Kak!' },
    h('div', { class: 'kepala-bantu-kak' },
      h('span', { class: 'ikon-bantu-kak', 'aria-hidden': 'true' }, '💬'),
      h('h2', { class: 'judul-kartu' }, 'Kenalan dengan Bantu Kak!')),
    h('p', {}, 'Kakak pembimbing yang menemanimu berpikir langkah demi langkah. ',
      'Bantu Kak! tidak memberi jawaban, tapi membantumu menemukannya sendiri.'),
    h('p', { class: 'catatan-bantu-kak' }, 'Ada di Beranda dan soal Latihan. Tidak tersedia saat Kuis.'),
    tombol,
    wadahPanel);
}

export function halamanBeranda(wadah, { keMasuk }) {
  const profil = ambilProfil();

  const terakhir = ambilModul(modulTerakhir());
  const lanjut = terakhir && !ambilProgres(terakhir.nomor).selesai ? terakhir : null;

  const kartuModul = DAFTAR_MODUL.map((m) => {
    const status = statusModul(m);
    const terbuka = status.kelas !== 'terkunci';
    return h('li', {},
      h(terbuka ? 'a' : 'div', {
        class: `kartu-modul status-${status.kelas}${m.nomor === 0 ? ' modul-pemanasan' : ''}`,
        href: terbuka ? `#/modul/${m.nomor}` : null,
        'aria-disabled': terbuka ? null : 'true',
      },
      h('span', { class: 'ikon-modul', 'aria-hidden': 'true' }, m.ikon),
      h('span', { class: 'isi-kartu-modul' },
        h('span', { class: 'nomor-modul' }, m.nomor === 0 ? 'Pemanasan (opsional)' : `Modul ${m.nomor}`),
        h('span', { class: 'judul-modul' }, m.judul),
        h('span', { class: 'ringkas-modul' }, m.ringkas),
        h('span', { class: 'status-modul' }, status.teks))));
  });

  const tombolKeluar = h('button', {
    class: 'tombol tombol-teks', type: 'button',
    onclick: async () => {
      const sisa = jumlahAntrean();
      const pesan = sisa
        ? `Masih ada ${sisa} data yang belum terkirim ke server dan akan hilang jika keluar sekarang. Tetap keluar?`
        : 'Keluar dari RelaFun? Progres di HP ini akan dihapus (data di server tetap aman).';
      if (!window.confirm(pesan)) return;
      await keluar();
      keMasuk();
    },
  }, 'Keluar');

  wadah.append(h('div', { class: 'halaman-beranda' },
    h('section', { class: 'sapaan' },
      h('h2', {}, `Halo, ${profil?.nama || 'teman'} 👋`)),
    kartuPasang(),
    kartuBantuKak(),
    lanjut
      ? h('a', { class: 'tombol tombol-utama tombol-besar tombol-lanjut', href: `#/modul/${lanjut.nomor}` },
        `▶ Lanjutkan: Modul ${lanjut.nomor} · ${lanjut.judul}`)
      : null,
    h('h2', { class: 'judul-bagian' }, 'Daftar modul'),
    h('ol', { class: 'daftar-modul' }, ...kartuModul),
    h('nav', { class: 'menu-bawah', 'aria-label': 'Menu lain' },
      h('a', { class: 'tombol tombol-sekunder', href: '#/rangkuman' }, '📒 Rangkuman'),
      h('a', { class: 'tombol tombol-sekunder', href: '#/pasang' }, '📲 Cara memasang'),
      tombolKeluar)));
}
