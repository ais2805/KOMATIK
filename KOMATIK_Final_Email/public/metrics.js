export const labels = [
  "Mengajukan dugaan",
  "Menemukan pola atau hubungan",
  "Memberikan justifikasi",
  "Melakukan generalisasi",
  "Menarik kesimpulan",
];
export const groups = [
  [0, 2],
  [1, 3],
  [4, 6],
  [5, 8],
  [7, 9],
];
export const sub = (i) => 1 + Math.floor(i / 2) + (i % 2 ? "b" : "a");
export const score = (t) =>
  t?.sent &&
  t.final &&
  t.grades.length === 10 &&
  t.grades.every(Number.isInteger)
    ? t.grades.reduce((s, x) => s + x, 0) * 2.5
    : null;
export const fmt = (x) => (x == null ? "—" : x.toFixed(2).replace(".", ","));
export function gain(x, y, n = 1) {
  const gap = 100 * n - x,
    d = y - x,
    g = n && gap ? d / gap : null;
  return {
    g,
    category: !n
      ? "Belum ada pasangan"
      : !gap
        ? "Tidak dapat dihitung (penyebut nol)"
        : 10 * d >= 7 * gap
          ? "Tinggi"
          : 10 * d >= 3 * gap
            ? "Sedang"
            : d < 0
              ? "Rendah · rata-rata menurun"
              : "Rendah",
  };
}
export function report(rows) {
  const pairs = rows.filter(
      (r) => !r.absent && score(r.pre) != null && score(r.post) != null,
    ),
    n = pairs.length;
  const totals = ["pre", "post"].map((k) =>
    pairs.reduce((s, r) => s + score(r[k]), 0),
  );
  const [a, b] = totals.map((x) => (n ? x / n : null));
  return {
    ...gain(...totals, n),
    n,
    a,
    b,
    pairs,
    delta: n ? b - a : null,
    counts: [1, 0, -1].map(
      (d) =>
        pairs.filter((r) => Math.sign(score(r.post) - score(r.pre)) === d)
          .length,
    ),
    indicators: groups.map((ids) =>
      ["pre", "post"].map((k) =>
        n
          ? (100 *
              pairs.reduce(
                (s, r) => s + ids.reduce((u, i) => u + r[k].grades[i], 0),
                0,
              )) /
            (8 * n)
          : null,
      ),
    ),
  };
}
