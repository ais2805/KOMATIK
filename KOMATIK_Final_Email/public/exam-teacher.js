import { api } from "./v5-client.js";
import { esc as e } from "./core.js";
import { title, btn, when } from "./assess.js";
import { score, report, labels, groups, fmt, sub } from "./metrics.js";
const types = ["pre", "post"],
  steps = {
    wait: "Tutup akses",
    pre: "Buka Tes Awal",
    learn: "Buka Pembelajaran",
    post: "Buka Tes Akhir",
    done: "Akhiri Sesi",
    review: "Buka Kembali Pembelajaran",
    archive: "Kembali ke Pembelajaran Reguler",
  };
const options = (arr, value) =>
  arr
    .map((x) => `<option ${x === value ? "selected" : ""}>${e(x)}</option>`)
    .join("");
const table = (head, rows) =>
  `<div class="scroll"><table><thead><tr>${head.map((x) => "<th>" + x + "</th>").join("")}</tr></thead><tbody>${rows.map((r) => "<tr>" + r.map((c) => "<td>" + c + "</td>").join("") + "</tr>").join("")}</tbody></table></div>`;
const status = (r, k) => {
  const t = r[k];
  return r.absent
    ? "Tidak hadir"
    : (r.override === k ? "Tes susulan · " : "") +
        (!t
          ? "Belum mulai"
          : t.sent
            ? "Sudah dikumpulkan · " +
              (t.final ? "Sudah dikoreksi" : "Belum dikoreksi") +
              (t.filled < 10 ? " · Belum lengkap" : "")
            : !t.filled
              ? "Sedang mengerjakan"
              : "Draf tersimpan" + (t.filled < 10 ? " · Belum lengkap" : ""));
};
const bar = (x, i = 0) =>
  `<div class="bar"><span style="width:${x || 0}%;background:${["#264959", "#167e71", "#d39a2b"][i]}"></span></div>`;
const sort = (a, b) => a.kode.localeCompare(b.kode, "id", { numeric: true });
const date = (x) =>
  x ? new Date(x + 25200000).toISOString().slice(0, 16) : "";
export async function openDesk(el) {
  const one = (s) => el.querySelector(s),
    all = (s) => [...el.querySelectorAll(s)],
    val = (id) => one("#" + id).value;
  const call = (op, data = {}, file = false) =>
    api("exam-" + op, { sid, ...data }, file);
  let sid,
    s,
    rows,
    subset,
    group = "",
    identity = "Kode",
    list,
    ready,
    roster;
  const show = (html) => {
    el.innerHTML = html;
    scrollTo(0, 0);
  };
  async function home() {
    ({ list, ready } = await call("list"));
    show(`<article class="card"><h2>Pengaturan Pelaksanaan Pembelajaran</h2><b>Pembelajaran Reguler</b><p>Peserta di luar sesi aktif tetap belajar seperti biasa. Tes terpisah dari delapan tahap belajar dan Evaluasi.</p>
  ${ready ? btn("new", "Buat sesi asesmen", "") : '<label>Impor paket privat Instrumen_KOMATIK.json<input type="file" accept=".json" id="kit"></label>' + btn("upload", "Simpan instrumen", "")}<p id="progress"></p></article>
  ${list.map((l) => `<article class="card"><span class="eyebrow">${l.members.length} peserta · ${l.phase === "archive" ? "Arsip" : "Sesi"}</span><h2>${e(l.name)}</h2>${btn("open:" + l.id, "Pengaturan dan hasil")}</article>`).join("")}`);
  }
  async function load() {
    ({ s, rows } = await call("read"));
    rows.sort(sort);
  }
  const back = btn("manage", "← Pengaturan sesi");
  async function manage() {
    await load();
    const t = types.includes(s.phase) ? s.phase : "pre";
    show(`<div class="exrow">${btn("home", "← Semua sesi")}${btn("manage", "Perbarui")}${btn("analysis", "Analisis Keefektifan", "")}</div><article class="card"><span class="eyebrow">SESI · ${rows.length} SISWA</span><h2>${e(s.name)}</h2><b>${{ wait: "Menunggu", pre: "Tes Awal", learn: "Pembelajaran", post: "Tes Akhir", done: "Selesai", review: "Belajar kembali", archive: "Arsip" }[s.phase]}</b>
  ${s.phase === "archive" ? "" : `<details><summary>Jadwal tes dan durasi opsional · WIB</summary><p>Jadwal berlaku saat tombol buka tes dipilih. Durasi kosong berarti tanpa penghitung waktu.</p>${types.map((k) => `<h3>${title(k)}</h3><div class="exrow"><label>Mulai<input id="${k}start" type="datetime-local" value="${date(s[k]?.start)}"></label><label>Selesai<input id="${k}end" type="datetime-local" value="${date(s[k]?.end)}"></label><label>Durasi (menit)<input id="${k}min" type="number" min="0" value="${s[k]?.minutes || ""}"></label></div>`).join("")}</details><div class="exrow">${["pre", "learn", "post"].map((k) => btn("phase:" + k, steps[k], "") + btn("phase:wait", "Tutup " + (k === "learn" ? "Pembelajaran" : title(k)))).join("")}${["done", "review", "archive"].map((k) => btn("phase:" + k, steps[k])).join("")}</div>`}
  <details><summary>Riwayat pengaturan</summary>${s.log.map((l) => `<p>${when(l.at)} · ${e(rows.find((r) => r.id === l.student)?.kode || "Semua")} · ${e(l.phase)} ${e(l.reason)} ${l.details ? e(JSON.stringify(l.details, (k, v) => (k === "id" ? undefined : v))) : ""}</p>`).join("")}</details></article>
  <article class="card"><h2>Pemantauan pengerjaan</h2><div class="exrow"><label>Cari siswa<input id="search" type="search"></label><label>Status<select id="filter">${options(["Semua", "Belum mulai", "Sedang mengerjakan", "Draf tersimpan", "Belum lengkap", "Sudah dikumpulkan", "Belum dikoreksi", "Sudah dikoreksi", "Tidak hadir", "Tes susulan"])}</select></label>${btn("sort", "Urut presensi ↕")}</div><div id="grid"></div></article>`);
    function grid() {
      one("#grid").innerHTML = table(
        ["Kode", "Nama", "Tes Awal", "Belajar", "Tes Akhir", "Tindakan"],
        rows
          .filter(
            (r) =>
              (r.nama + " " + r.kode)
                .toLowerCase()
                .includes(val("search").toLowerCase()) &&
              (val("filter") === "Semua" ||
                types.some((k) => status(r, k).includes(val("filter")))),
          )
          .map((r) => [
            e(r.kode),
            e(r.nama),
            status(r, "pre"),
            r.done + "/8",
            status(r, "post"),
            btn("see:" + r.id, "Lihat"),
          ]),
      );
    }
    grid();
    one("#search").oninput = one("#filter").onchange = grid;
    one("[data-x=sort]").onclick = () => {
      rows.reverse();
      grid();
    };
  }
  function see(r) {
    show(
      back +
        `<article class="card"><h2>${e(r.nama)} · ${e(r.kode)}</h2>${types.map((k) => `<p>${title(k)} · ${status(r, k)} · Nilai ${fmt(score(r[k]))}</p><small>Mulai ${when(r[k]?.began)} · Simpan ${when(r[k]?.saved)} · Kumpul ${when(r[k]?.sent)} · ${r[k]?.seconds ?? "—"} detik</small><p>${btn("detail:" + r.id + ":" + k, "Koreksi " + title(k))}</p>`).join("")}</article>
  <article class="card"><h2>Pengaturan individual</h2><label>Kelompok<input id="grp" list="gps" value="${e(r.group)}"><datalist id="gps"><option>Kelas</option><option>Kelompok kecil</option><option>Uji coba lapangan</option></datalist></label>
  <label>Akses<select id="override">${Object.entries({
    inherit: "Ikuti sesi",
    pre: "Tes Awal susulan",
    learn: "Pembelajaran",
    post: "Tes Akhir susulan",
    wait: "Kunci",
  })
    .map(
      ([k, v]) =>
        `<option value="${k}" ${r.override === k ? "selected" : ""}>${v}</option>`,
    )
    .join(
      "",
    )}</select></label><label>Menit tambahan untuk batas waktu tes<input id="extra" type="number" min="0" value="${r.extra || 0}"></label><label><input id="abs" type="checkbox" ${r.absent ? "checked" : ""}> Tidak hadir</label><label>Alasan perubahan<input id="why"></label>${btn("individual:" + r.id, "Simpan pengaturan", "")}</article>`,
    );
  }
  async function detail(r, k) {
    const args = { student: r.id, kind: k };
    const { v, qs, rubrics, history } = await call("detail", args);
    const pages =
      k === "pre"
        ? [0, 0, 1, 1, 1, 2, 2, 2, 3, 3]
        : [0, 0, 0, 1, 1, 1, 2, 2, 2, 3];
    show(
      back +
        `<h2>Koreksi ${title(k)} · ${e(r.kode)} · ${e(r.nama)}</h2><div class="exrow">${btn("original", "Unduh Jawaban Asli Siswa")}${btn("rubric", "Unduh Rubrik Penskoran")}</div>
  <p>Nilai akhir · ${fmt(score(v))} &nbsp; | &nbsp; ${when(v.sent)} · ${v.seconds ?? "—"} detik</p><details><summary>Riwayat versi (${history.length})</summary>${history.map((h) => `<p>${when(h.at)} · ${e(h.action)} · ${e(h.reason)}</p><pre>${e(JSON.stringify(h.previous, null, 2))}</pre>`).join("")}</details>
  ${v.answers
    .map((a, i) => {
      const q = qs[i >> 1];
      return `<article class="card spread"><div><span class="eyebrow">${sub(i)} · ${labels[groups.findIndex((ids) => ids.includes(i))]}</span><h3>${e(q.title)}</h3><p>${e(q.parts[0])}</p>${q.img ? '<img class="question" src="' + q.img + '">' : ""}<b>${e(q.parts[1 + (i % 2)])}</b><h4>Jawaban siswa</h4><pre>${e(a) || "—"}</pre></div><div><b>Pedoman dan rubrik · ${sub(i)}</b><a href="${rubrics[pages[i]]}" download="Rubrik-${sub(i)}.webp"><img class="rub" src="${rubrics[pages[i]]}" alt="Pedoman jawaban dan rubrik"></a><label>Skor ${sub(i)}<select class="grade"><option value="">Belum dinilai</option>${options([0, 1, 2, 3, 4], v.grades[i])}</select></label><label>Catatan guru<textarea class="note" maxlength="1000">${e(v.notes[i])}</textarea></label></div></article>`;
    })
    .join("")}
  ${v.sent && s.phase !== "archive" ? btn("draft", "Simpan sementara") + btn("final", "Simpan Penilaian", "") + btn("next", "Simpan dan Lanjut ke Siswa Berikutnya") + btn("reopen", "Buka kembali jawaban") : "Belum dikumpulkan atau sesi telah diarsipkan."}`,
    );
    one("[data-x=original]").onclick = () =>
      download(
        new Blob(
          [
            JSON.stringify(
              { ...args, answers: v.answers, sent: v.sent, history },
              null,
              2,
            ),
          ],
          { type: "application/json" },
        ),
        "Jawaban-" + r.kode + "-" + k + ".json",
      );
    one("[data-x=rubric]").onclick = () =>
      printView(
        rubrics.map((x) => '<img class="rub" src="' + x + '">').join(""),
      );
    for (const action of ["draft", "final", "next", "reopen"]) {
      const button = one("[data-x=" + action + "]");
      if (!button) continue;
      button.onclick = async () => {
        try {
          const reason =
            action === "reopen"
              ? prompt(
                  "Alasan membuka kembali tes. Versi lama tetap tersimpan.",
                )
              : null;
          if (action === "reopen" && !reason) return;
          await call(action === "reopen" ? "reopen" : "grade", {
            ...args,
            reason,
            rev: v.rev,
            grades: all(".grade").map((x) =>
              x.value === "" ? null : +x.value,
            ),
            notes: all(".note").map((x) => x.value),
            final: action !== "draft",
          });
          await load();
          const nextRow = rows
            .slice(rows.findIndex((x) => x.id === r.id) + 1)
            .find((x) => x[k]?.sent);
          if (action === "next" && nextRow) await detail(nextRow, k);
          else see(rows.find((x) => x.id === r.id));
        } catch (err) {
          alert(err.message);
        }
      };
    }
  }
  function download(blob, name) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  }
  async function printView(html) {
    const temp = document.createElement("div");
    temp.className = "exam";
    temp.innerHTML = html;
    document.body.append(temp);
    await Promise.all(
      [...temp.querySelectorAll("img")].map((img) =>
        img.decode().catch(() => {}),
      ),
    );
    const app = document.querySelector("#app");
    app.style.setProperty("display", "none", "important");
    try {
      window.print();
    } finally {
      app.style.removeProperty("display");
      temp.remove();
    }
  }
  function analysis() {
    const gps = ["Semua", ...new Set(rows.map((r) => r.group))];
    if (!gps.includes(group)) group = "Semua";
    subset = rows.filter((r) => group === "Semua" || r.group === group);
    const x = report(subset),
      names = ["Meningkat", "Tetap", "Menurun"],
      who = (r) =>
        identity === "Kode"
          ? r.kode
          : identity === "Inisial"
            ? r.nama
                .split(/\s+/)
                .map((w) => w[0])
                .join("")
            : r.nama;
    const pair = (a, b) => `Awal ${fmt(a)}${bar(a)}Akhir ${fmt(b)}${bar(b, 1)}`;
    const dates = types.map(
      (k) =>
        [
          ...new Set(
            subset
              .filter((r) => r[k]?.sent)
              .map((r) => when(r[k].sent).split(",")[0]),
          ),
        ].join(", ") || "—",
    );
    show(
      back +
        `<h2>Analisis Keefektifan</h2><div class="exrow"><label>Kelompok<select id="group">${options(gps, group)}</select></label><label>Identitas<select id="identity">${options(["Kode", "Inisial", "Nama lengkap"], identity)}</select></label><label>Guru (opsional)<input id="teacher"></label></div>
  <div id="analysis"><img src="assets/koma-3d.webp" width="44" alt="Si KOMA"><b> KOMATIK · SDN Bandungrejosari 1 Kota Malang · ${e([...new Set(subset.map((r) => r.kelas))].join(", "))}</b><h2>${e(s.name)} · ${e(group)}</h2><p>Tes Awal ${dates[0]} · Tes Akhir ${dates[1]}</p>
  <div class="exrow">${[
    ["Peserta", subset.length],
    ["Pasangan lengkap", x.n],
    [
      "Koreksi tertunda",
      subset.filter((r) => types.some((k) => r[k]?.sent && !r[k].final)).length,
    ],
    ["Rerata awal", fmt(x.a)],
    ["Rerata akhir", fmt(x.b)],
    ["Selisih", fmt(x.delta)],
    ["N-Gain", fmt(x.g)],
  ]
    .map(([l, v]) => `<div class="tile">${l}<b>${v}</b></div>`)
    .join("")}</div>
  <article class="card"><h2>N-Gain klasikal · ${x.category}</h2><p>g = (rerata akhir − rerata awal) ÷ (100 − rerata awal)</p>${x.n ? `<p>g = (${fmt(x.b)} − ${fmt(x.a)}) ÷ (100 − ${fmt(x.a)}) = ${fmt(x.g)}</p>` : ""}<small>Perhitungan memakai nilai sebelum pembulatan.</small>${pair(x.a, x.b)}${names.map((l, i) => l + " · " + x.counts[i] + bar(x.n ? (100 * x.counts[i]) / x.n : 0, i)).join("")}</article>
  <article class="card"><h2>Capaian indikator (%)</h2>${table(
    ["Indikator", "Awal", "Akhir", "Selisih"],
    x.indicators.map(([a, b], i) => [
      labels[i] + bar(a) + bar(b, 1),
      fmt(a),
      fmt(b),
      fmt(x.n ? b - a : null),
    ]),
  )}</article>
  ${table(
    ["Peserta", "Awal", "Akhir", "Keterangan"],
    subset.map((r) => [
      e(who(r)),
      fmt(score(r.pre)),
      fmt(score(r.post)),
      x.pairs.includes(r)
        ? fmt(score(r.post) - score(r.pre)) +
          " · " +
          (score(r.post) > score(r.pre)
            ? "Meningkat"
            : score(r.post) < score(r.pre)
              ? "Menurun"
              : "Tetap")
        : status(r, "pre") + " / " + status(r, "post"),
    ]),
  )}</div>
  <div class="exrow">${["Rekap Excel", "Tabulasi Pretest", "Tabulasi Posttest", "Analisis N-Gain", "Laporan PDF"].map((l, i) => btn("file:" + i, "Unduh " + l)).join("")}</div>`,
    );
    one("#group").onchange = () => {
      group = val("group");
      analysis();
    };
    one("#identity").onchange = () => {
      identity = val("identity");
      analysis();
    };
  }
  el.onclick = async (ev) => {
    const button = ev.target.closest("[data-x]");
    if (!button) return;
    const [op, id, k] = button.dataset.x.split(":"),
      r = rows?.find((x) => x.id === id);
    button.disabled = true;
    try {
      if (op === "home") await home();
      if (op === "upload") {
        const pack = JSON.parse(await one("#kit").files[0].text());
        for (const [key, value] of Object.entries(pack)) {
          one("#progress").textContent = "Mengimpor " + key + "…";
          await call("upload", { key, value });
        }
        await home();
      }
      if (op === "new") {
        roster = (await api("roster")).students
          .filter(
            (r) =>
              r.active &&
              !list.some(
                (l) =>
                  l.phase !== "archive" && l.members.some((m) => m.id === r.id),
              ),
          )
          .sort((a, b) => sort(a.profil, b.profil));
        show(
          btn("home", "← Kembali") +
            `<article class="card"><h2>Pembelajaran dengan Asesmen Awal dan Akhir</h2><label>Nama sesi<input id="session"></label>${btn("all", "Pilih semua peserta")}${roster.map((r) => `<label><input type="checkbox" value="${r.id}"> ${e(r.profil.kode)} · ${e(r.profil.nama)}</label>`).join("")}${btn("create", "Buat sesi", "")}</article>`,
        );
      }
      if (op === "all")
        all("input[type=checkbox]").forEach((x) => (x.checked = true));
      if (
        op === "create" &&
        confirm(
          "Kunci pembelajaran bagi " +
            all(":checked").length +
            " peserta terpilih?",
        )
      ) {
        sid = (
          await call("new", {
            name: val("session"),
            ids: all(":checked").map((x) => x.value),
          })
        ).id;
        await manage();
      }
      if (op === "open" || op === "manage") {
        if (op === "open") sid = id;
        await manage();
      }
      if (op === "see") see(r);
      if (op === "analysis") analysis();
      if (op === "detail") await detail(r, k);
      if (
        op === "individual" &&
        confirm("Ubah akses satu peserta? Draf tetap tersimpan.")
      ) {
        await call("change", {
          student: id,
          phase: val("override"),
          reason: val("why"),
          extra: +val("extra"),
          absent: one("#abs").checked,
          group: val("grp"),
          rev: s.rev,
        });
        await manage();
      }
      if (op === "phase") {
        const busy = rows.filter((r) =>
          types.some((k) => r[k] && !r[k].sent),
        ).length;
        if (
          !confirm(
            steps[id] +
              " untuk " +
              rows.length +
              " siswa? Ada " +
              busy +
              " tes belum terkumpul. Draf tetap ada. Akses individual kembali mengikuti sesi." +
              (id === "archive" ? " Sesi akan diarsipkan permanen." : ""),
          )
        )
          return;
        const time = (x) =>
          val(id + x) ? Date.parse(val(id + x) + ":00+07:00") : 0;
        await call("change", {
          phase: id,
          rev: s.rev,
          ...(types.includes(id)
            ? {
                start: time("start"),
                end: time("end"),
                minutes: +val(id + "min"),
              }
            : {}),
        });
        await manage();
      }
      if (op === "file") {
        if (id === "4")
          download(
            await call(
              "export",
              {
                ids: subset.map((r) => r.id),
                identity,
                teacher: val("teacher"),
                group,
                tab: 4,
              },
              true,
            ),
            "KOMATIK-Laporan.pdf",
          );
        else
          download(
            await call(
              "export",
              { ids: subset.map((r) => r.id), identity, tab: +id },
              true,
            ),
            "KOMATIK-" +
              ["Rekap", "Pretest", "Posttest", "N-Gain"][id] +
              ".xlsx",
          );
      }
    } catch (err) {
      alert(err.message);
    } finally {
      button.disabled = false;
    }
  };
  await home();
}
