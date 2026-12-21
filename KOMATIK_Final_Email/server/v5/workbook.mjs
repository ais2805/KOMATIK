import ExcelJS from "exceljs";
import { groups, labels, sub, report, score } from "../../public/metrics.js";
export async function xlsx(rows, identity, tab = 0) {
  const wb = new ExcelJS.Workbook(),
    x = report(rows),
    n = rows.length + 1;
  wb.views = [{ activeTab: [0, 1, 2, 4][tab] || 0 }];
  wb.calcProperties.fullCalcOnLoad = true;
  const sheets = [
    "Peserta",
    "Awal",
    "Akhir",
    "Pasangan",
    "Gain",
    "Indikator",
    "Grafik",
    "Belum lengkap",
  ].map((name) =>
    wb.addWorksheet(name, {
      views: [{ state: "frozen", ySplit: 1, xSplit: 1 }],
    }),
  );
  const [people, pre, post, pairs, gain, ind, chart, missing] = sheets;
  const f = (formula, result) => ({ formula, result: result ?? "" });
  people.addRow(["Peserta", "Kelompok", "Kelas", "Kehadiran"]);
  for (const t of [pre, post])
    t.addRow([
      "Peserta",
      ...Array.from({ length: 10 }, (_, i) => sub(i)),
      "Final",
      "Skor",
      "Nilai",
    ]);
  pairs.addRow([
    "Peserta",
    "Awal",
    "Akhir",
    "Lengkap",
    "Perubahan",
    "Awal berpasangan",
    "Akhir berpasangan",
  ]);
  missing.addRow(["Peserta", "Status awal", "Status akhir"]);
  rows.forEach((r, j) => {
    const i = j + 2,
      id =
        identity === "Nama lengkap"
          ? r.nama
          : identity === "Inisial"
            ? r.nama
                .split(/\s+/)
                .map((x) => x[0])
                .join("")
            : r.kode;
    people.addRow([id, r.group, r.kelas, r.absent ? "Tidak hadir" : "—"]);
    const a = score(r.pre),
      b = score(r.post),
      ok = x.pairs.includes(r);
    for (const [k, t] of [
      ["pre", pre],
      ["post", post],
    ]) {
      const z = score(r[k]);
      t.addRow([
        id,
        ...(r[k]?.grades || Array(10).fill(null)),
        z != null ? 1 : 0,
        f(
          `IF(AND(L${i}=1,COUNT(B${i}:K${i})=10),SUM(B${i}:K${i}),"")`,
          z == null ? "" : z / 2.5,
        ),
        f(`IF(ISNUMBER(M${i}),M${i}/40*100,"")`, z),
      ]);
    }
    pairs.addRow([
      id,
      ...["Awal", "Akhir"].map((k, j) => f(`${k}!N${i}`, [a, b][j])),
      f(`IF(AND(COUNT(B${i}:C${i})=2,Peserta!D${i}<>"Tidak hadir"),1,0)`, +ok),
      f(`IF(D${i}=1,C${i}-B${i},"")`, ok ? b - a : null),
      ...["B", "C"].map((c, j) =>
        f(`IF(D${i}=1,${c}${i},"")`, ok ? [a, b][j] : null),
      ),
    ]);
    if (!ok)
      missing.addRow([
        id,
        ...["pre", "post"].map((k) =>
          r.absent
            ? "Tidak hadir"
            : !r[k]?.sent
              ? "Belum terkumpul"
              : r[k].final
                ? "Lengkap"
                : "Koreksi belum selesai",
        ),
      ]);
  });
  gain.addRow(["Komponen", "Hasil"]);
  gain.addRow(["Jumlah pasangan", f("SUM(Pasangan!D2:D" + n + ")", x.n)]);
  for (const [i, c] of ["F", "G"].entries())
    gain.addRow([
      i ? "Rerata akhir" : "Rerata awal",
      f(`IF(B2>0,SUM(Pasangan!${c}2:${c}${n})/B2,"")`, i ? x.b : x.a),
    ]);
  gain.addRow(["Selisih", f('IF(B2>0,B4-B3,"")', x.delta)]);
  gain.addRow([
    "N-Gain klasikal",
    f('IF(OR(B2=0,B3=100),"",B5/(100-B3))', x.g),
  ]);
  gain.addRow([
    "Kategori",
    f(
      'IF(B2=0,"Belum ada pasangan",IF(B3=100,"Tidak dapat dihitung (penyebut nol)",IF(B6>=0.7,"Tinggi",IF(B6>=0.3,"Sedang",IF(B6<0,"Rendah · rata-rata menurun","Rendah")))))',
      x.category,
    ),
  ]);
  ind.addRow(["Indikator", "Awal (%)", "Akhir (%)", "Selisih"]);
  groups.forEach((ids, i) =>
    ind.addRow([
      labels[i],
      ...["Awal", "Akhir"].map((name, j) =>
        f(
          'IF(Gain!B2=0,"",(' +
            ids
              .map((t) => {
                const c = String.fromCharCode(66 + t);
                return `SUMPRODUCT(Pasangan!D2:D${n},${name}!${c}2:${c}${n})`;
              })
              .join("+") +
            ")/(Gain!B2*8)*100)",
          x.indicators[i][j],
        ),
      ),
      f(
        `IF(Gain!B2=0,"",C${i + 2}-B${i + 2})`,
        x.n ? x.indicators[i][1] - x.indicators[i][0] : null,
      ),
    ]),
  );
  chart.addRow(["Pengukuran", "Nilai", "Grafik (0–100)"]);
  for (const [i, l] of ["Rerata", ...labels].entries())
    for (const j of [0, 1]) {
      const z = i ? x.indicators[i - 1][j] : j ? x.b : x.a;
      chart.addRow([
        l + (j ? " akhir" : " awal"),
        f(i ? "Indikator!" + (j ? "C" : "B") + (i + 1) : "Gain!B" + (j + 3), z),
        f(
          'IF(Gain!B2=0,"",REPT("█",ROUND(B' + (2 * i + j + 2) + "/4,0)))",
          "█".repeat(Math.round(z / 4)),
        ),
      ]);
    }
  for (const sheet of sheets) {
    sheet.columns.forEach((c, i) => {
      c.width =
        i === 0 || sheet === gain || sheet === chart
          ? 43
          : sheet === pre || sheet === post
            ? 10
            : 25;
    });
    sheet.eachRow((r, i) => {
      r.height = 23;
      r.eachCell((c) => {
        if (i === 1) {
          c.fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: "FF166F65" },
          };
          c.font = { bold: true, color: { argb: "FFFFFFFF" } };
        } else if (c.formula) c.numFmt = "0.00";
      });
    });
  }
  return wb.xlsx.writeBuffer();
}
