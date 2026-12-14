export const QUIZ_BANK = {
  1: {
    subject: 'Matematika — Kelas 10-A',
    question: 'Untuk dekorasi panggung Festival Sekolah, 3 pita sepanjang 4,5 meter dipotong menjadi bagian 1,5 meter. Berapa potongan pita yang didapat?',
    options: [
      { text: '9 potongan pita', correct: true },
      { text: '6 potongan pita', correct: false },
      { text: '12 potongan pita', correct: false },
    ],
  },
  2: {
    subject: 'Bahasa Indonesia — Kelas 10-A',
    question: 'Kalimat yang tepat untuk surat undangan resmi Festival Sekolah kepada orang tua murid adalah...',
    options: [
      { text: 'Kami mengundang Bapak/Ibu untuk menghadiri acara Festival Sekolah.', correct: true },
      { text: 'Jangan lupa datang ya ke festival sekolah kita nanti!', correct: false },
      { text: 'Pokoknya wajib hadir di acara sekolah hari Sabtu.', correct: false },
    ],
  },
  3: {
    subject: 'Pengetahuan Umum — Persiapan Festival',
    question: 'Agar jadwal acara panggung tidak molor saat hari-H, dokumen apa yang paling wajib disiapkan panitia?',
    options: [
      { text: 'Rundown acara dan penanggung jawab tiap sesi', correct: true },
      { text: 'Daftar menu makan siang penonton saja', correct: false },
      { text: 'Poster warna-warni tanpa jam acara', correct: false },
    ],
  },
};

export function getQuestText(state) {
  if (state.day === 1) {
    if (!state.flags.d1_busari) return 'Masuk ke Ruang Kelas (kiri) dan temui Bu Sari.';
    if (!state.flags.d1_raka) return 'Bicara dengan Raka di depan kelas tentang berkas yang hilang.';
    if (!state.flags.d1_quiz) return 'Duduk di bangku kelas untuk mengikuti pelajaran.';
    if (!state.flags.d1_nadia) return 'Temui Nadia di Kantin (kanan) sebelum pulang.';
    return 'Pergi ke Gerbang Sekolah untuk pulang dan lanjut ke Hari 2.';
  }
  if (state.day === 2) {
    if (!state.flags.d2_board) return 'Cek Papan Pengumuman di koridor tengah.';
    if (!state.flags.d2_nadia) return 'Tanyakan petunjuk kotak biru ke Nadia di Kantin.';
    if (!state.flags.d2_quiz) return 'Ikuti jam pelajaran di bangku Ruang Kelas.';
    if (!state.flags.d2_raka) return 'Laporkan petunjuk ke Raka dan Bu Sari.';
    return 'Pulang lewat Gerbang Sekolah untuk bersiap ke Hari 3.';
  }
  if (state.day === 3) {
    if (!state.flags.d3_quiz) return 'Ikuti briefing & kuis terakhir di bangku Ruang Kelas.';
    if (!state.flags.d3_busari) return 'Temui Bu Sari untuk menyerahkan laporan akhir Festival!';
    return 'Pergi ke Gerbang untuk melihat Ending Festival Sekolah!';
  }
  return 'Jelajahi sekolah bersama Luna.';
}

export function getNpcDialogue(npcId, state) {
  const { day, flags } = state;

  if (npcId === 'busari') {
    if (day === 1 && !flags.d1_busari) {
      return [
        { speaker: 'Bu Sari', role: 'Wali Kelas 10-A', emo: 'joy', text: 'Selamat pagi, Luna! Ibu senang kamu datang tepat waktu hari ini.' },
        { speaker: 'Bu Sari', role: 'Wali Kelas 10-A', emo: 'sorrow', text: 'Ibu butuh bantuanmu. Berkas proposal dan anggaran Festival Sekolah tiba-tiba hilang dari meja guru!' },
        {
          speaker: 'Luna', role: 'Siswi 10-A', emo: 'fun',
          text: 'Apa yang harus Luna lakukan dulu, Bu?',
          choices: [
            {
              label: 'Siap Bu! Aku akan tanya Raka dan mulai mencarinya.',
              effect: { social: 8, flag: 'd1_busari' },
              reply: { speaker: 'Bu Sari', role: 'Wali Kelas 10-A', emo: 'joy', text: 'Terima kasih, Luna! Coba temui Raka di luar kelas dan jangan lupa ikut pelajaran ya.' },
            },
            {
              label: 'Apakah mungkin ada yang meminjamnya tanpa izin?',
              effect: { academic: 5, social: 4, flag: 'd1_busari' },
              reply: { speaker: 'Bu Sari', role: 'Wali Kelas 10-A', emo: 'fun', text: 'Pengamatan bagus! Coba tanya Raka dulu, dia terakhir merapikan meja kemarin sore.' },
            },
          ],
        },
      ];
    }
    if (day === 2 && flags.d2_nadia && !flags.d2_raka) {
      return [
        { speaker: 'Bu Sari', role: 'Wali Kelas 10-A', emo: 'fun', text: 'Sudah dapat petunjuk dari Nadia? Jangan lupa diskusikan juga dengan Raka ya.' },
      ];
    }
    if (day === 3 && flags.d3_quiz && !flags.d3_busari) {
      return [
        { speaker: 'Bu Sari', role: 'Wali Kelas 10-A', emo: 'joy', text: 'Luna! Raka baru saja melapor bahwa berkasnya ternyata terbawa masuk ke kotak arsip OSIS oleh anak klub musik!' },
        {
          speaker: 'Luna', role: 'Siswi 10-A', emo: 'joy',
          text: 'Syukurlah berkasnya ketemu sebelum Festival dimulai!',
          choices: [
            {
              label: 'Ayo kita langsung susun ulang panggung bersama Raka & Nadia!',
              effect: { social: 15, academic: 5, flag: 'd3_busari' },
              reply: { speaker: 'Bu Sari', role: 'Wali Kelas 10-A', emo: 'joy', text: 'Semangat yang luar biasa! Sekarang menuju Gerbang untuk pembukaan Festival!' },
            },
            {
              label: 'Aku cek ulang rincian anggarannya biar tidak ada yang meleset.',
              effect: { academic: 15, social: 5, flag: 'd3_busari' },
              reply: { speaker: 'Bu Sari', role: 'Wali Kelas 10-A', emo: 'fun', text: 'Teliti sekali! Ibu bangga padamu. Ayo ke Gerbang untuk melihat hasil akhirnya!' },
            },
          ],
        },
      ];
    }
    return [
      { speaker: 'Bu Sari', role: 'Wali Kelas 10-A', emo: 'fun', text: 'Tetap jaga energi dan semangat belajarnya ya, Luna!' },
    ];
  }

  if (npcId === 'raka') {
    if (day === 1 && flags.d1_busari && !flags.d1_raka) {
      return [
        { speaker: 'Raka', role: 'Ketua Kelas 10-A', emo: 'sorrow', text: 'Luna! Gawat, kemarin aku taruh berkas Festival di map biru, tapi pagi ini sudah tidak ada.' },
        {
          speaker: 'Luna', role: 'Siswi 10-A', emo: 'fun',
          text: 'Tenang, Raka. Kita cari bareng!',
          choices: [
            {
              label: 'Kamu ingat siapa saja yang masih di sekolah kemarin sore?',
              effect: { social: 8, flag: 'd1_raka' },
              reply: { speaker: 'Raka', role: 'Ketua Kelas 10-A', emo: 'joy', text: 'Seingatku Nadia sempat lewat koridor membawa kotak perlengkapan. Coba cek dia di kantin nanti!' },
            },
            {
              label: 'Ayo masuk kelas dulu biar tidak telat pelajaran, habis itu kita selidiki.',
              effect: { academic: 6, social: 4, flag: 'd1_raka' },
              reply: { speaker: 'Raka', role: 'Ketua Kelas 10-A', emo: 'fun', text: 'Setuju! Setelah kuis kelas, jangan lupa mampir ke kantin temui Nadia ya.' },
            },
          ],
        },
      ];
    }
    if (day === 2 && flags.d2_nadia && !flags.d2_raka) {
      return [
        { speaker: 'Raka', role: 'Ketua Kelas 10-A', emo: 'joy', text: 'Oh! Jadi map biru itu masuk ke kotak arsip klub musik di ruang sebelah? Untung kamu teliti, Luna!' },
        {
          speaker: 'Raka', role: 'Ketua Kelas 10-A', emo: 'fun',
          text: 'Besok pagi aku akan ambil kuncinya ke pembina OSIS. Hari ini kamu bisa istirahat dulu.',
          choices: [
            {
              label: 'Oke Raka, besok kita ketemu lagi di kelas!',
              effect: { social: 10, flag: 'd2_raka' },
              reply: { speaker: 'Raka', role: 'Ketua Kelas 10-A', emo: 'joy', text: 'Siap! Hati-hati di jalan pulang ya.' },
            },
          ],
        },
      ];
    }
    return [
      { speaker: 'Raka', role: 'Ketua Kelas 10-A', emo: 'fun', text: 'Kerja sama kita mantap, Luna. Festival pasti berjalan lancar!' },
    ];
  }

  if (npcId === 'nadia') {
    if (day === 1 && flags.d1_raka && !flags.d1_nadia) {
      return [
        { speaker: 'Nadia', role: 'Sahabat — Area Kantin', emo: 'joy', text: 'Hai Luna! Capek habis pelajaran ya? Sini istirahat sebentar.' },
        { speaker: 'Nadia', role: 'Sahabat — Area Kantin', emo: 'fun', text: 'Soal map biru Raka... kemarin sore aku lihat ada catatan baru ditempel di Papan Pengumuman koridor!' },
        {
          speaker: 'Luna', role: 'Siswi 10-A', emo: 'joy',
          text: 'Wah, makasih infonya Nadia!',
          choices: [
            {
              label: 'Besok pagi aku langsung cek Papan Pengumuman!',
              effect: { social: 10, energy: 10, flag: 'd1_nadia' },
              reply: { speaker: 'Nadia', role: 'Sahabat — Area Kantin', emo: 'joy', text: 'Sama-sama! Nih minum teh manis dulu biar energimu balik.' },
            },
          ],
        },
      ];
    }
    if (day === 2 && flags.d2_board && !flags.d2_nadia) {
      return [
        { speaker: 'Nadia', role: 'Sahabat — Area Kantin', emo: 'fun', text: 'Oh, catatan di papan bilang kotak perlengkapan biru dipindah ke gudang OSIS ya?' },
        {
          speaker: 'Nadia', role: 'Sahabat — Area Kantin', emo: 'joy',
          text: 'Berarti map biru Festival pasti ikut terbawa ke sana!',
          choices: [
            {
              label: 'Bener banget! Aku mau kabari Raka sekarang.',
              effect: { social: 10, flag: 'd2_nadia' },
              reply: { speaker: 'Nadia', role: 'Sahabat — Area Kantin', emo: 'joy', text: 'Semangat Luna! Kamu cocok banget jadi detektif sekolah.' },
            },
          ],
        },
      ];
    }
    return [
      { speaker: 'Nadia', role: 'Sahabat — Area Kantin', emo: 'joy', text: 'Kalau energimu menipis, jangan lupa jajan di konter kantin sebelahku ya!' },
    ];
  }

  return [{ speaker: 'Info', role: 'Sekolah', emo: 'neutral', text: '...' }];
}
