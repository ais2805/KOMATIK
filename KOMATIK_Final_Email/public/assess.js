import { C, api } from "./v5-client.js";
import { esc } from "./core.js";
export const title = (k) => (k === "pre" ? "Tes Awal" : "Tes Akhir");
export const btn = (id, label, style = "secondary") =>
  `<button type="button" class="btn ${style}" data-x="${id}">${label}</button>`;
export const when = (x) =>
  x
    ? new Date(x).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" }) + " WIB"
    : "—";
export function teacherView(root) {
  root.innerHTML =
    '<main class="exam" id="main"><a href="#guru">← Ruang Guru</a><h1>Asesmen Awal dan Akhir</h1><section id="desk">Memuat sesi…</section></main>';
  const desk = root.querySelector("#desk");
  import("./exam-teacher.js")
    .then((t) => t.openDesk(desk))
    .catch((e) => (desk.textContent = e.message));
}
let checking = false,
  clock;
export function monitor() {
  async function check() {
    if (checking || C.role !== "student" || document.hidden) return;
    checking = true;
    try {
      const gate = await api("exam-status");
      if (
        C.role === "student" &&
        JSON.stringify({ ...gate, started: null }) !==
          JSON.stringify({ ...C.gate, started: null })
      ) {
        if (
          gate?.phase === C.gate?.phase &&
          gate?.started &&
          gate.allowed &&
          document.querySelector("#sheet") &&
          gate.sid === C.gate?.sid &&
          gate.until === C.gate?.until
        )
          return;
        location.reload();
      }
    } catch (e) {
      if (e.status === 401) location.reload();
    } finally {
      checking = false;
    }
  }
  setInterval(check, 20000);
  for (const name of ["focus", "online", "pageshow", "hashchange"])
    window.addEventListener(name, check);
}
export function gateView(root, route, map, profile) {
  const g = C.gate,
    k = g.phase,
    student = C.state.student || {},
    name = title(k);
  const adventure =
    (sessionStorage.getItem("view-" + C.id) ||
      C.state.mode ||
      "petualangan") === "petualangan";
  clearInterval(clock);
  document.querySelector("#dialog")?.close();
  root.innerHTML = `<main class="exam" id="main"><div class="exrow"><img width="48" src="assets/koma-3d.webp" alt=""><b>KOMATIK</b><a href="#beranda">Beranda</a><a href="#profil">Profil Developer</a><button class="btn secondary small" data-v5="logout">Keluar</button></div><section id="task"></section></main>`;
  const el = root.querySelector("#task");
  if (route === "profil") {
    el.innerHTML = profile();
    return;
  }
  const message = g.post
    ? "Selamat! Tes Akhirmu sudah selesai."
    : g.pre && k !== "post"
      ? "Tes Awal selesai!"
      : g.allowed
        ? "Siap untuk " + name + "?"
        : "Halo, Penjelajah!";
  const info = g.post
    ? "Jawabanmu sudah tersimpan. Terima kasih sudah belajar dan berpetualang bersama Si KOMA!"
    : g.pre && k !== "post"
      ? "Jawabanmu sudah tersimpan. Sekarang, tunggu arahan gurumu untuk memulai penjelajahan."
      : !g.pre && !g.allowed
        ? "Sebelum memulai petualangan di Pulau Pola, tunggu gurumu membuka Tes Awal, ya!"
        : g.allowed
          ? "Kerjakan sendiri sesuai kemampuanmu."
          : "Tunggu gurumu membuka Tes Akhir, ya!";
  const intro = g.allowed && route === k;
  el.innerHTML = intro
    ? `<article class="card"><span class="eyebrow">${esc(student.name || "")} · ${esc(student.code || "")} · 5 soal ${g.minutes ? " · " + g.minutes + " menit" : ""}</span><h1>${name}</h1>${k === "pre" ? "<p>Sebelum memulai penjelajahan di Pulau Pola, ayo tunjukkan apa yang sudah kamu ketahui!</p><p>Bacalah setiap soal dengan teliti. Tuliskan jawaban dan jelaskan bagaimana kamu menemukan jawabannya.</p><p>Kerjakan sendiri sesuai kemampuanmu. Tidak perlu takut salah.</p>" : "<p>Kamu sudah mengikuti kegiatan belajar bersama Si KOMA. Sekarang, ayo tunjukkan apa yang sudah kamu pelajari!</p><p>Bacalah setiap soal dengan teliti. Tuliskan jawaban dan jelaskan cara kamu menyelesaikannya secara mandiri.</p>"}${btn("begin", (g.started ? "Lanjutkan " : "Mulai ") + name, "")}</article>`
    : `
 <nav class="exrow examnav"><a href="#beranda">Beranda</a>${["pre", "Materi", "Aktivitas", "Kuis", "Games", "Evaluasi", "Laboratorium Pola", "post"].map((t) => (["pre", "post"].includes(t) ? (k === t && g.allowed ? '<a href="#' + t + '">' + title(t) + "</a>" : "<span>" + (g[t] ? "✓ " : "🔒 ") + title(t) + "</span>") : btn("lock", "🔒 " + t))).join("")}<a href="#profil">Profil Developer</a></nav>
 <article class="card"><span class="eyebrow">PULAU POLA · ASESMEN</span><h1>${message}</h1><p>${info}</p>
 <div class="exrow">${["pre", "post"].map((t) => (t === k && g.allowed ? `<a class="btn" href="#${k}">${name} →</a>` : `<b>${g[t] ? "✓" : "🔒"} ${title(t)}</b>`)).join("")}${btn("check", "Periksa akses")}${btn("switch", adventure ? "Mode Biasa" : "Mode Petualangan")}</div><p id="notice" role="status">${g.start ? "Mulai " + when(g.start) : ""} ${g.until ? " · Batas " + when(g.until) : ""}</p></article>
 ${adventure ? map() : '<div class="exrow">' + ["Materi", "Memahami Masalah", "Menemukan Pola", "Membuat Aturan", "Menyusun Langkah", "Kuis", "Games", "Evaluasi", "Laboratorium Pola"].map((x) => btn("lock", "🔒 " + x)).join("") + "</div>"}`;
  el.querySelectorAll(
    ".atlas-next,.atlas-footer,.atlas-intro button,.map-koma",
  ).forEach((x) => x.remove());
  el.querySelectorAll(".atlas a").forEach((x) => {
    x.href = "#beranda";
    x.dataset.x = "lock";
    x.removeAttribute("aria-label");
    x.querySelector("small").textContent = "🔒 Terkunci";
  });
  const on = (id, fn) =>
    el.querySelectorAll('[data-x="' + id + '"]').forEach(
      (b) =>
        (b.onclick = (e) => {
          e.preventDefault();
          fn();
        }),
    );
  on("check", () => location.reload());
  on("switch", () => {
    sessionStorage.setItem(
      "view-" + C.id,
      adventure ? "serius" : "petualangan",
    );
    C.draw();
  });
  on("lock", () => {
    el.querySelector("#notice").textContent = g.pre
      ? "Tunggu gurumu membuka pembelajaran, ya!"
      : "Selesaikan Tes Awal terlebih dahulu, ya! Setelah mengumpulkan jawaban dan mendapatkan izin dari gurumu, kamu bisa mulai menjelajahi Pulau Pola.";
    el.querySelector("#notice").scrollIntoView({ block: "center" });
  });
  on("begin", async () => {
    const start = el.querySelector('[data-x="begin"]');
    start.disabled = true;
    const body = { sid: g.sid, student: C.id, kind: k },
      key = "draft-" + g.sid + C.id + k;
    try {
      const d = await api("exam-start", body);
      if (!el.isConnected) return;
      const scratch = [];
      let i = 0,
        timer,
        pending = Promise.resolve(),
        msg = "Tersimpan di KOMATIK",
        dirty = false,
        locked = false;
      const local = JSON.parse(localStorage.getItem(key) || "null");
      if (
        local &&
        JSON.stringify(local.answers) !== JSON.stringify(d.answers)
      ) {
        if (
          local.rev === d.rev ||
          confirm(
            "Ada draf berbeda di perangkat ini. Gunakan draf perangkat ini? Pilih Batal untuk memakai draf server.",
          )
        ) {
          d.answers = local.answers;
          dirty = true;
        } else localStorage.removeItem(key);
      }
      const deadline = d.until ? Date.now() + d.until - d.now : 0;
      C.gate.until = d.until;
      C.gate.started = true;
      function status(s) {
        msg = s;
        const p = el.querySelector("#saved");
        if (p) p.textContent = s;
      }
      function cache() {
        try {
          localStorage.setItem(
            key,
            JSON.stringify({ rev: d.rev, answers: d.answers }),
          );
        } catch {
          status("Perangkat penuh. Jangan tutup halaman.");
        }
      }
      function save(send = false) {
        clearTimeout(timer);
        pending = pending.then(async () => {
          if ((!dirty && !send) || locked || C.id !== body.student) return;
          const answers = d.answers.slice();
          try {
            const r = await api(send ? "exam-send" : "exam-save", {
              ...body,
              answers,
              rev: d.rev,
            });
            d.rev = r.rev;
            if (r.sent) {
              locked = true;
              localStorage.removeItem(key);
              location.replace(location.pathname + "#beranda");
              location.reload();
              return;
            }
            dirty = JSON.stringify(answers) !== JSON.stringify(d.answers);
            if (dirty) cache();
            else localStorage.removeItem(key);
            status(dirty ? "Draf di perangkat" : "Tersimpan di KOMATIK");
          } catch (e) {
            status("Belum terkirim. " + e.message);
            if (send) {
              locked = false;
              draw();
            }
          }
        });
        return pending;
      }
      const state = (n) =>
        ["Kosong", "Belum lengkap", "Lengkap"][
          d.answers.slice(n * 2, n * 2 + 2).filter((x) => x.trim()).length
        ];
      const nav = () =>
        d.qs
          .map((_, n) =>
            btn("q" + n, n + 1 + " · " + state(n), i === n ? "" : "secondary"),
          )
          .join("");
      const tick = () => {
        const p = el.querySelector("#time");
        if (p && deadline) {
          const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
          p.textContent = left
            ? "Sisa " +
              Math.floor(left / 60) +
              ":" +
              String(left % 60).padStart(2, "0")
            : "Waktu habis. Hubungi guru.";
        }
      };
      function draw(review = false) {
        const q = d.qs[i];
        el.innerHTML = `<article class="card" id="sheet"><div class="exrow"><b>${name} · ${i + 1} dari 5</b><strong id="time"></strong><small id="saved" role="status">${esc(msg)}</small></div><div class="exrow" id="numbers">${nav()}</div>
    ${
      review
        ? `<h2>Apakah kamu sudah selesai?</h2><p>Periksa kembali jawabanmu. Setelah dikumpulkan, jawaban tidak dapat diubah lagi.</p><p>${d.answers.some((x) => !x.trim()) ? "Masih ada jawaban kosong. Kamu tetap boleh mengumpulkan." : "Semua bagian terisi."}</p>${btn("back", "Periksa Kembali")}${btn("send", "Ya, Kumpulkan Jawaban", "")}`
        : `
    <h2>${esc(q.title)}</h2><p>${esc(q.parts[0])}</p>${q.img ? `<img class="question" src="${q.img}" alt="Gambar ${esc(q.title)}">` : ""}
    ${[0, 1].map((j) => `<label>${j ? "b" : "a"}. ${esc(q.parts[j + 1])}<textarea maxlength="6000" rows="3" placeholder="Tuliskan jawabanmu di sini">${esc(d.answers[i * 2 + j])}</textarea></label>`).join("")}
    <details><summary>Coretan pribadi</summary><small>Coretan tidak dikirim. Kamu juga bisa memakai kertas buram sesuai arahan guru.</small><textarea id="scratch" rows="3"></textarea></details>
    <div class="exrow">${i ? btn("prev", "Sebelumnya") : ""}${i < 4 ? btn("next", "Berikutnya", "") : ""}${btn("review", "Periksa dan kumpulkan")}</div>`
    }</article>`;
        tick();
        const go = (n) => {
          if (dirty) save();
          i = n;
          draw();
          window.scrollTo(0, 0);
        };
        d.qs.forEach((_, n) => on("q" + n, () => go(n)));
        const pad = el.querySelector("#scratch");
        if (pad) {
          pad.value = scratch[i] || "";
          pad.oninput = () => (scratch[i] = pad.value);
        }
        el.querySelectorAll("textarea:not(#scratch)").forEach(
          (x, j) =>
            (x.oninput = () => {
              d.answers[i * 2 + j] = x.value;
              dirty = true;
              status("Menyimpan…");
              cache();
              clearTimeout(timer);
              timer = setTimeout(() => save(), 800);
              el.querySelector("[data-x=q" + i + "]").textContent =
                i + 1 + " · " + state(i);
            }),
        );
        on("prev", () => go(i - 1));
        on("next", () => go(i + 1));
        on("review", () => draw(true));
        on("back", () => draw());
        on("send", () => {
          el.querySelectorAll("button").forEach((x) => (x.disabled = true));
          status("Mengirim…");
          save(true);
        });
      }
      window.addEventListener("online", () => {
        if (el.isConnected && dirty) save();
      });
      draw();
      clock = setInterval(tick, 1000);
      if (dirty) save();
    } catch (e) {
      alert(e.message);
      start.disabled = false;
    }
  });
}
