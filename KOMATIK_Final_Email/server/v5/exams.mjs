import hashes from "./instruments.mjs";
const phases = ["wait", "pre", "learn", "post", "done", "review", "archive"];
const types = ["pre", "post"];
const fresh = () => ({
  answers: Array(10).fill(""),
  notes: Array(10).fill(""),
  grades: Array(10).fill(null),
  final: false,
  sent: null,
});
export async function exams({ a, b, store, write, bad, uid, hash, json }) {
  const get = (k) => store.get(k, { type: "json" }),
    entry = (k) => store.getWithMetadata(k, { type: "json" });
  const root = "exam1/",
    book = await entry(root + "book"),
    list = book?.data || [],
    teacher = a.role === "teacher",
    op = b.action;
  const kit = root + "kit/",
    now = Date.now(),
    ready = async () => !!(await get(kit + "ok"));
  if (teacher && op === "exam-upload") {
    if (!Object.hasOwn(hashes, b.key) || hash(b.value) !== hashes[b.key])
      bad("Paket instrumen tidak cocok.");
    await store.setJSON(kit + b.key, JSON.parse(b.value));
    if (
      (await Promise.all(Object.keys(hashes).map((k) => get(kit + k)))).every(
        Boolean,
      )
    )
      await store.setJSON(kit + "ok", true);
    return json({ ok: true });
  }
  if (teacher && op === "exam-list")
    return json({ list, ready: await ready() });
  const active = (s) => s.phase !== "archive";
  const s = teacher
    ? list.find((s) => s.id === b.sid)
    : list.find((s) => active(s) && s.members.some((m) => m.id === a.id));
  const id = teacher ? b.student : a.id,
    m = s?.members.find((m) => m.id === id);
  const saveBook = async () => {
    await write(root + "book", list, book?.etag);
    return json({ id: s?.id || list[0].id });
  };
  if (teacher && op === "exam-new") {
    if (!(await ready())) bad("Impor paket instrumen terlebih dahulu.");
    const ids = [...new Set(b.ids)];
    if (!ids.length || !b.name?.trim() || b.name.length > 100)
      bad("Isi nama dan pilih peserta.");
    for (const i of ids) {
      if (!/^[a-f0-9]{64}$/.test(i) || !(await get("student/" + i))?.active)
        bad("Peserta tidak aktif.");
      if (list.some((l) => active(l) && l.members.some((r) => r.id === i)))
        bad("Peserta masih terdaftar pada sesi lain.");
    }
    list.unshift({
      id: uid(),
      name: b.name,
      phase: "wait",
      rev: uid(),
      members: ids.map((id) => ({ id, group: "Kelas" })),
      log: [{ at: now, phase: "wait" }],
    });
    return saveBook();
  }
  if (!s) {
    if (op === "exam-status" && !teacher) return json(null);
    if (op.startsWith("exam-")) bad("Sesi tidak ditemukan.", 404);
    return null;
  }
  const base = root + s.id + "/",
    path = (id, k) => root + hash(base + id + "/" + k),
    k = b.kind;
  if (teacher && ["exam-read", "exam-export"].includes(op)) {
    const rows = await Promise.all(
      s.members.map(async (r) => {
        const student = await get("student/" + r.id),
          st = await get("state/" + r.id);
        const row = {
          ...r,
          ...student?.profil,
          done: st?.data?.done?.length || 0,
        };
        for (const t of types) {
          const v = await get(path(r.id, t));
          if (v)
            row[t] = {
              ...v,
              answers: undefined,
              notes: undefined,
              filled: v.answers.filter((x) => x.trim()).length,
            };
        }
        return row;
      }),
    );
    if (op === "exam-export") {
      if (b.tab === 4) {
        const { pdf } = await import("./exam-pdf.mjs");
        return new Response(
          await pdf(
            rows.filter((r) => b.ids.includes(r.id)),
            { ...b, name: s.name },
          ),
          {
            headers: {
              "Content-Type": "application/pdf",
              "Cache-Control": "no-store",
            },
          },
        );
      }
      const { xlsx } = await import("./workbook.mjs");
      return new Response(
        await xlsx(
          rows.filter((r) => b.ids.includes(r.id)),
          b.identity,
          b.tab,
        ),
        {
          headers: {
            "Content-Type":
              "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            "Cache-Control": "no-store",
          },
        },
      );
    }
    return json({ s, rows });
  }
  if (teacher && op === "exam-change") {
    if (!active(s) || s.rev !== b.rev)
      bad("Muat ulang sesi sebelum mengubahnya.", 409);
    const phase = b.phase;
    if (!phases.includes(phase) && phase !== "inherit")
      bad("Tahap tidak valid.");
    if (b.student) {
      if (
        !m ||
        !b.reason?.trim() ||
        phase === "archive" ||
        !Number.isInteger(b.extra) ||
        b.extra < 0 ||
        b.extra > 1440
      )
        bad("Periksa alasan dan menit tambahan.");
      Object.assign(m, {
        override: phase === "inherit" ? null : phase,
        extra: b.extra,
        absent: !!b.absent,
        group: String(b.group || "Kelas").slice(0, 70),
      });
    } else {
      if (phase === "inherit") bad("Pilih tahap.");
      if (types.includes(phase)) {
        const { start, end, minutes } = b;
        if (
          ![start, end, minutes].every(
            (x) => Number.isSafeInteger(x) && x >= 0,
          ) ||
          minutes > 1440 ||
          (end && end <= start)
        )
          bad("Periksa jadwal dan durasi.");
        s[phase] = { start, end, minutes };
      }
      s.phase = phase;
      for (const r of s.members) r.override = null;
    }
    s.rev = uid();
    s.log.push({
      at: now,
      phase,
      reason: b.reason,
      student: id,
      details: m ? { ...m } : s[phase],
    });
    return saveBook();
  }
  if (!m) bad("Pilih peserta.");
  const pre = await get(path(id, "pre")),
    post = await get(path(id, "post"));
  const phase = m.absent ? "wait" : m.override || s.phase;
  const learn =
    !!pre?.sent && ((phase === "learn" && !post) || phase === "review");
  const t = phase === "pre" ? pre : post,
    clock = s[phase] || {},
    extra = (m.extra || 0) * 60000;
  const until = Math.min(
    clock.end ? clock.end + extra : Infinity,
    clock.minutes && t?.began
      ? t.began + clock.minutes * 60000 + extra
      : Infinity,
  );
  const allowed =
    types.includes(phase) &&
    !t?.sent &&
    (!clock.start || clock.start <= now) &&
    now < until &&
    (phase === "pre" ? !post : !!pre?.sent);
  const gate = {
    sid: s.id,
    phase,
    learn,
    allowed,
    pre: !!pre?.sent,
    post: !!post?.sent,
    started: !!t?.began,
    minutes: clock.minutes,
    start: clock.start,
    until: Number.isFinite(until) ? until : null,
  };
  if (!teacher) {
    if (op === "exam-status") return json(gate);
    if (!op.startsWith("exam-")) {
      if (!learn && ["save", "submit", "email"].includes(op))
        bad("Pembelajaran terkunci.", 423);
      return gate;
    }
    if (!allowed || phase !== k || b.sid !== s.id || b.student !== id)
      bad("Tes ditutup atau sudah dikumpulkan. Periksa sesi.", 423);
  }
  if (!types.includes(k)) bad("Pilih tes.");
  const key = path(id, k),
    old = await entry(key),
    v = old?.data || fresh();
  const put = async () => {
    v.rev = uid();
    v.saved = now;
    await write(key, v, old?.etag);
    return json({ rev: v.rev, saved: now, sent: v.sent });
  };
  if (teacher) {
    if (op === "exam-detail") {
      const history = await store.list({ prefix: key + "-history/" });
      return json({
        v,
        qs: await get(kit + k),
        rubrics: await Promise.all([0, 1, 2, 3].map((i) => get(kit + k + i))),
        history: await Promise.all(history.blobs.map((z) => get(z.key))),
      });
    }
    if (
      !["exam-grade", "exam-reopen"].includes(op) ||
      !v.sent ||
      v.rev !== b.rev ||
      !active(s)
    )
      bad("Pekerjaan terkunci atau berubah.", 409);
    if (op === "exam-reopen" && !b.reason?.trim())
      bad("Isi alasan membuka kembali.");
    if (
      op === "exam-grade" &&
      (!Array.isArray(b.grades) ||
        b.grades.length !== 10 ||
        !b.grades.every((x) =>
          x === null ? !b.final : Number.isInteger(x) && x >= 0 && x <= 4,
        ) ||
        !Array.isArray(b.notes) ||
        b.notes.length !== 10 ||
        !b.notes.every((x) => typeof x === "string" && x.length <= 1000))
    )
      bad("Periksa skor dan catatan.");
    await write(key + "-history/" + uid(), {
      at: now,
      action: op,
      reason: b.reason,
      previous: v,
    });
    if (op === "exam-reopen") {
      if (k === "pre" && post) bad("Tes Akhir sudah dimulai.");
      Object.assign(v, fresh(), { answers: v.answers, began: now });
    } else
      Object.assign(v, { grades: b.grades, notes: b.notes, final: !!b.final });
    return put();
  }
  if (op === "exam-start") {
    if (!v.began) {
      v.began = now;
      await put();
    }
    return json({
      qs: await get(kit + k),
      answers: v.answers,
      rev: v.rev,
      now,
      until: Math.min(
        until,
        clock.minutes ? v.began + clock.minutes * 60000 + extra : Infinity,
      ),
    });
  }
  if (
    !v.began ||
    v.sent ||
    !["exam-save", "exam-send"].includes(op) ||
    v.rev !== b.rev
  )
    bad(
      "Ada perubahan di perangkat lain. Draf tetap disimpan di perangkat ini.",
      409,
    );
  if (
    !Array.isArray(b.answers) ||
    b.answers.length !== 10 ||
    !b.answers.every((x) => typeof x === "string" && x.length <= 6000)
  )
    bad("Periksa panjang jawaban.");
  v.answers = b.answers;
  if (op === "exam-send") {
    v.sent = now;
    v.seconds = Math.floor((now - v.began) / 1000);
  }
  return put();
}
