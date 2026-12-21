import PDFDocument from "pdfkit";
import { report, labels, score, fmt } from "../../public/metrics.js";
import { resolve } from "node:path";
export function pdf(rows, b) {
  return new Promise((ok, fail) => {
    const doc = new PDFDocument({ size: "A4", margin: 42 }),
      parts = [];
    doc
      .on("data", (c) => parts.push(c))
      .on("end", () => ok(Buffer.concat(parts)))
      .on("error", fail);
    const x = report(rows),
      teal = "#107769",
      navy = "#17394a";
    doc.font(resolve("server/fonts/DejaVuSans.ttf"));
    doc.image(resolve("server/fonts/komatik.png"), 42, 35, { width: 42 });
    doc
      .fillColor(teal)
      .fontSize(17)
      .text("KOMATIK   /   Hasil asesmen", 98, 42);
    doc
      .fontSize(10)
      .fillColor(navy)
      .text(
        "SDN Bandungrejosari 1 Kota Malang   •   " +
          [...new Set(rows.map((r) => r.kelas))].join(", "),
        98,
        67,
      );
    const dates = (k) =>
      [
        ...new Set(
          rows
            .filter((r) => r[k]?.sent)
            .map((r) =>
              new Date(r[k].sent).toLocaleDateString("id-ID", {
                timeZone: "Asia/Jakarta",
              }),
            ),
        ),
      ].join(", ") || "—";
    doc.text(
      String(b.name).slice(0, 65) + "   •   " + String(b.group).slice(0, 24),
      42,
      101,
    );
    doc.text("Guru   " + String(b.teacher || "—").slice(0, 55));
    doc.text("Awal   " + dates("pre") + "     Akhir   " + dates("post"), {
      height: 31,
    });
    doc
      .fontSize(12)
      .text(
        rows.length +
          " peserta     /     " +
          x.n +
          " pasangan lengkap     /     Selisih " +
          fmt(x.delta),
        42,
        175,
      );
    doc
      .fillColor(teal)
      .fontSize(15)
      .text("N-Gain klasikal    " + fmt(x.g) + "    " + x.category, 42, 204);
    doc
      .fillColor(navy)
      .fontSize(10)
      .text("g = (rerata akhir − rerata awal) ÷ (100 − rerata awal)", 42, 233);
    if (x.n)
      doc.text(
        "g = (" +
          fmt(x.b) +
          " − " +
          fmt(x.a) +
          ") ÷ (100 − " +
          fmt(x.a) +
          ") = " +
          fmt(x.g),
      );
    doc.text(
      "Angka ditampilkan dengan pembulatan. Penghitungan menggunakan nilai lengkap.",
    );
    doc.text(
      "Biru tua   Tes Awal                          Hijau   Tes Akhir",
      42,
      306,
    );
    [[x.a, x.b], ...x.indicators].forEach((pair, i) => {
      const y = 338 + i * 59;
      doc
        .fillColor(navy)
        .text(i ? labels[i - 1] + " (%)" : "Nilai rata-rata", 42, y);
      pair.forEach((v, j) => {
        doc
          .rect(42, y + 17 + j * 13, 411, 8)
          .fill("#e9efee")
          .rect(42, y + 17 + j * 13, 4.11 * (v || 0), 8)
          .fill(j ? teal : navy);
        doc.text(fmt(v), 465, y + 14 + j * 13);
      });
    });
    doc
      .fillColor(navy)
      .text(
        ["Meningkat", "Tetap", "Menurun"]
          .map((l, i) => l + "   " + x.counts[i])
          .join("          "),
        42,
        717,
      );
    rows.forEach((r, i) => {
      if (i % 25 === 0) {
        doc.addPage();
        doc.fontSize(15).text("KOMATIK   /   Rekap peserta", 42, 42);
        doc
          .fontSize(10)
          .text("Peserta", 42, 79)
          .text("Awal", 266, 79)
          .text("Akhir", 340, 79)
          .text("Perubahan", 420, 79);
      }
      const y = 106 + (i % 25) * 25,
        a = score(r.pre),
        z = score(r.post);
      doc
        .text(
          b.identity === "Nama lengkap"
            ? r.nama
            : b.identity === "Inisial"
              ? r.nama
                  .split(/\s+/)
                  .map((w) => w[0])
                  .join("")
              : r.kode,
          42,
          y,
          { width: 215, lineBreak: false, ellipsis: true },
        )
        .text(fmt(a), 266, y)
        .text(fmt(z), 340, y)
        .text(x.pairs.includes(r) ? fmt(z - a) : "Di luar analisis", 420, y);
    });
    doc.end();
  });
}
