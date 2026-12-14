// Shared beat data v2: dialog 70 kata, VO speed 128 terukur 33.76 dtk + jeda antar beat.
export const DURATION = 40;
export const WATERMARK = 'mfahmi_btc';

export const BEATS = [
  { n: 1, t0: 0, t1: 3.11, set: 'room', shot: 'Close-up meja, Luna ketiduran lalu bangun kaget',
    headline: 'QUANTUM MAU BOBOL BTC?!', dialog: 'Hah?! Quantum mau membobol Bitcoin?!' },
  { n: 2, t0: 3.11, t1: 5.93, set: 'room', shot: 'Wide kamar malam, Luna menunjuk monitor chart merah',
    headline: 'BREAKING: QUANTUM THREAT', dialog: 'Chart merah, timeline panik semua!' },
  { n: 3, t0: 5.93, t1: 9.82, set: 'room', shot: 'Samping, Luna duduk typing di keyboard',
    headline: 'CEK DULU, JANGAN PANIK', dialog: 'Fiuuh... kucek dulu. Jangan panik karena headline.' },
  { n: 4, t0: 9.82, t1: 13.71, set: 'lab', shot: 'Lab quantum, Luna jalan takjub',
    headline: 'ANCAMANNYA: TANDA TANGAN BTC', dialog: 'Hmm, quantum besar bisa mengancam tanda tangan Bitcoin.' },
  { n: 5, t0: 13.71, t1: 17.44, set: 'vault', shot: 'Koin BTC retak, Luna pose stop melindungi',
    headline: 'BELUM ADA SERANGAN NYATA', dialog: 'Tapi mesinnya belum ada. Belum ada serangan nyata.' },
  { n: 6, t0: 17.44, t1: 22.8, set: 'room', shot: 'Luna baca HP di tangan, lalu lega',
    headline: 'DEV BTC AKHIRNYA BERGERAK', dialog: 'Nah! Sembilan dev Bitcoin bergerak, post-quantum prioritas! Fiuuh, lega!' },
  { n: 7, t0: 22.8, t1: 27.44, set: 'holo', shot: 'Hologram, Luna presentasi papan SHRINCS + P-521',
    headline: 'SHRINCS + P-521', dialog: 'Alamat baru: SHRINCS dan P-521. Keren, kan?' },
  { n: 8, t0: 27.44, t1: 31.73, set: 'vault', shot: 'Luna memasang perisai ke koin BTC',
    headline: 'TARGET DRAF: JANUARI 2027', dialog: 'Target drafnya Januari 2027. Masih proposal.' },
  { n: 9, t0: 31.73, t1: 36.09, set: 'roomAm', shot: 'Kamar pagi, stretching, kopi di meja',
    headline: 'JANGAN REUSE ALAMAT', dialog: 'Jangan reuse alamat, pantau migrasinya. Hehe, kopi dulu.' },
  { n: 10, t0: 36.09, t1: 40, set: 'balcony', shot: 'Balkon sunrise, Luna melambai wink',
    headline: 'BITCOIN SUDAH BANGUN DULUAN', dialog: 'Quantum belum datang, Bitcoin bangun duluan! Hehe!' },
];

export function beatAt(t) {
  return BEATS.find(b => t >= b.t0 && t < b.t1) || BEATS[BEATS.length - 1];
}
