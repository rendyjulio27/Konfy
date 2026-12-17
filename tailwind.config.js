/** Tema Tailwind KONFY, dari Brand Guidelines (CLAUDE.md bagian 11).
 *  Catatan: di dokumen brand, label kode warna sempat tertukar (#AF9C87 tercetak di kotak hitam,
 *  #997C60 di kotak putih). Kode di bawah dipakai apa adanya sebagai nuansa pasir & kayu.
 *  Konfirmasi ke tim jika ragu sebelum memakainya untuk elemen penting. */
/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/web/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        konfy: {
          teal: '#127475', // warna utama
          krem: '#FFF1E8', // warna utama
          pasir: '#AF9C87', // warna utama (lihat catatan)
          kayu: '#997C60', // warna utama (lihat catatan)
          teal2: '#237D7E', // sekunder
          gading: '#EAE4D6', // sekunder
          arang: '#2E302F', // sekunder (teks utama)
          abu: '#EFEFEF', // sekunder
        },
      },
      // Running text beranda, sama dengan website Konfy (durasi lewat --duration).
      keyframes: {
        marquee: { to: { transform: 'translateX(calc(-100% - var(--gap, 0rem)))' } },
        'faq-masuk': { from: { opacity: '0', transform: 'scale(.95)' } },
      },
      animation: { marquee: 'marquee var(--duration, 30s) linear infinite' },
      fontFamily: {
        // Montserrat atau Inclusive Sans, cadangan Helvetica. Playfair Display & TAN Songbird
        // TIDAK dipakai di aplikasi (CLAUDE.md bagian 11).
        sans: ['Montserrat', '"Inclusive Sans"', 'Helvetica', 'Arial', 'sans-serif'],
        // Website pelanggan (src/web/toko) meniru website Konfy: isi Inter, judul Playfair Display
        // (aset resmi di Drive kelompok; disetujui Rafan 16 Des 2026, lihat CLAUDE.md bagian 11).
        toko: ['Inter', 'Helvetica', 'Arial', 'sans-serif'],
        judul: ['"Playfair Display"', 'Georgia', 'serif'],
      },
    },
  },
  plugins: [],
};
