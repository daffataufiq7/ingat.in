import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Syarat & Ketentuan",
  description: "Syarat dan Ketentuan penggunaan layanan Ingat.in.",
};

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
      <h1 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
        Syarat &amp; Ketentuan Layanan
      </h1>
      <p className="mt-2 text-xs text-muted-foreground">
        Terakhir diperbarui: Desember 2026
      </p>

      <div className="mt-8 space-y-6 text-sm leading-relaxed text-muted-foreground">
        <section className="space-y-2">
          <h2 className="text-lg font-bold text-foreground">
            1. Penerimaan Ketentuan
          </h2>
          <p>
            Dengan mendaftar dan menggunakan Ingat.in, Anda menyetujui Syarat &amp; Ketentuan ini. Layanan disediakan untuk membantu pengelolaan tugas pribadi, akademik, organisasi, maupun profesional secara sah.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-foreground">
            2. Keamanan Akun &amp; Penautan WhatsApp
          </h2>
          <p>
            Anda bertanggung jawab menjaga kerahasiaan kata sandi dan kode penautan WhatsApp sekali pakai Anda. Anda hanya diperbolehkan menautkan nomor WhatsApp milik Anda sendiri dan dapat memutus koneksi kapan saja melalui dashboard maupun perintah &ldquo;Stop pengingat&rdquo;.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-foreground">
            3. Ketepatan Waktu Pengingat &amp; Ketersediaan Layanan
          </h2>
          <p>
            Ingat.in berupaya memproses pengingat terjadwal secara andal sesuai konfigurasi penjadwal cloud (pemrosesan harian sekitar pukul 08.00 WIB pada paket infrastruktur standar) serta kebijakan pengiriman resmi Meta WhatsApp Cloud API. Waktu pengiriman pesan dapat dipengaruhi oleh jaringan operator, kuota layanan pihak ketiga, atau aturan jendela pesan/template WhatsApp.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-foreground">
            4. Larangan Penyalahgunaan
          </h2>
          <p>
            Pengguna dilarang memanfaatkan webhook, API, atau asisten WhatsApp Ingat.in untuk mengirim spam, melakukan percobaan peretasan, mengotomatisasi serangan brute-force, atau melanggar kebijakan WhatsApp Business Messaging.
          </p>
        </section>
      </div>
    </div>
  );
}
