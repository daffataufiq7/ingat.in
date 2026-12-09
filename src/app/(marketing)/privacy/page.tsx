import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Kebijakan Privasi",
  description: "Kebijakan Privasi dan perlindungan data pribadi pengguna Ingat.in.",
};

export default function PrivacyPolicyPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
      <h1 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
        Kebijakan Privasi Ingat.in
      </h1>
      <p className="mt-2 text-xs text-muted-foreground">
        Terakhir diperbarui: Desember 2026
      </p>

      <div className="mt-8 space-y-6 text-sm leading-relaxed text-muted-foreground">
        <section className="space-y-2">
          <h2 className="text-lg font-bold text-foreground">
            1. Data yang Kami Kumpulkan
          </h2>
          <p>
            Ingat.in mengumpulkan informasi minimal yang diperlukan untuk menjalankan layanan manajemen tugas dan pengingat, meliputi: nama, alamat email, kata sandi yang telah di-hash secara kriptografis (bcrypt), preferensi zona waktu, daftar tugas/kategori yang Anda buat, serta nomor WhatsApp apabila Anda memilih untuk menautkannya secara sukarela.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-foreground">
            2. Penggunaan Data &amp; Integrasi WhatsApp
          </h2>
          <p>
            Nomor WhatsApp yang Anda tautkan hanya digunakan untuk memproses perintah tugas yang Anda kirimkan dan mengirimkan pengingat tugas sesuai persetujuan notifikasi (opt-in consent) yang tercatat. Kami tidak menyimpan isi percakapan pribadi yang tidak relevan; catatan log pesan hanya menyimpan ringkasan tersanitasi dan nomor telepon yang disamarkan.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-foreground">
            3. Isolasi Data &amp; Privasi Administrator
          </h2>
          <p>
            Setiap catatan tugas, kategori, dan pengingat diisolasi berdasarkan identitas pengguna. Administrator sistem hanya dapat melihat statistik agregat kesehatan sistem dan tidak memiliki akses ke judul tugas pribadi maupun isi percakapan WhatsApp Anda secara bawaan.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-foreground">
            4. Pemrosesan Bahasa Alami (NLP &amp; AI Opsional)
          </h2>
          <p>
            Secara bawaan, pesan tugas diproses menggunakan pengurai berbasis aturan (rule-based parser) internal. Apabila fitur AI opsional (Google Gemini API) diaktifkan pada lingkungan server, teks perintah hanya diproses untuk mengekstrak struktur tugas dan divalidasi ketat sebelum disimpan.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-foreground">
            5. Hak Ekspor &amp; Penghapusan Akun (Retensi Data)
          </h2>
          <p>
            Anda memiliki hak penuh untuk mengunduh salinan seluruh data akun Anda dalam format JSON, mencabut persetujuan pengingat WhatsApp kapan saja, atau menghapus akun secara permanen melalui menu Pengaturan. Saat akun dihapus, seluruh data tugas, kategori, pengingat, tautan WhatsApp, dan log pesan terkait dihapus secara permanen dari basis data utama.
          </p>
        </section>
      </div>
    </div>
  );
}
