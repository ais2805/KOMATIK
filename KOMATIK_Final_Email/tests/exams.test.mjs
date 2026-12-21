import {randomUUID} from "node:crypto";
import test from "node:test";
import assert from "node:assert/strict";
import { createAPI } from "../server/v5/api.mjs";
import { quiz, missions } from "../public/content.js";
import { reportPDF, rubricPDF } from "../server/v5/reports.mjs";
class MemoryStore {
  map = new Map();
  seq = 0;
  async get(k) {
    return structuredClone(this.map.get(k)?.data ?? null);
  }
  async getWithMetadata(k) {
    return structuredClone(this.map.get(k) ?? null);
  }
  async setJSON(k, data, o = {}) {
    const old = this.map.get(k);
    if ((o.onlyIfNew && old) || (o.onlyIfMatch && old?.etag !== o.onlyIfMatch))
      return { modified: false };
    const etag = String(++this.seq);
    this.map.set(k, { data: structuredClone(data), etag });
    return { modified: true, etag };
  }
  async list({ prefix = "" } = {}) {
    return {
      blobs: [...this.map.keys()]
        .filter((k) => k.startsWith(prefix))
        .map((key) => ({ key })),
    };
  }
}
function setup() {
  const store = new MemoryStore(),
    env = {
      SESSION_SECRET: randomUUID(),
      TEACHER_PASSWORD: randomUUID(),
    };
  let emails = 0;
  const api = createAPI({
    store,
    env,
    pdf: reportPDF,
    rubricPDF,
    sendEmail: async () => {
      emails++;
      return { sent: true, id: "test-mail" };
    },
  });
  async function call(body, cookie = "", origin = "https://komatik.test") {
    const r = await api(
      new Request("https://komatik.test/.netlify/functions/api", {
        method: "POST",
        headers: { origin, cookie },
        body: JSON.stringify(body),
      }),
    );
    const bytes = Buffer.from(await r.arrayBuffer());
    return {
      status: r.status,
      body: r.headers.get("content-type")?.includes("json")
        ? JSON.parse(bytes)
        : bytes,
      cookie: r.headers.get("set-cookie")?.split(";")[0] || cookie,
    };
  }
  return { store, env, call, emails: () => emails };
}
async function student(t, kode = "S01") {
  const teacher = await t.call({
    action: "teacher-login",
    password: t.env.TEACHER_PASSWORD,
  });
  const card = await t.call(
    { action: "create-student", kode, kelas: "IV-A", nama: "Siswa " + kode },
    teacher.cookie,
  );
  assert.equal(card.status, 200, JSON.stringify(card.body));
  const login = {
    action: "student-login",
    kode,
    kelas: "IV-A",
    nama: "Siswa " + kode,
    token: card.body.token,
  };
  const s = await t.call(login);
  assert.equal(s.status, 200, JSON.stringify(s.body));
  return { teacher, card, login, s };
}
import { gain, score, report } from "../public/metrics.js";
test("Paired totals include declines, preserve null, handle thresholds and zero denominator", () => {
  assert.equal(gain(58.41, 81.48).g.toFixed(2), "0.55");
  assert.equal(gain(0, 70).category, "Tinggi");
  assert.equal(gain(0, 30).category, "Sedang");
  assert.equal(gain(100, 100).g, null);
  const attempt = (n) => ({ sent: 1, final: true, grades: Array(10).fill(n) });
  const pre = attempt(3),
    post = attempt(0);
  assert.equal(score(post), 0);
  const x = report([
    { pre, post },
    { pre },
    { post },
    { pre, post, absent: true },
    { pre, post: attempt(null) },
  ]);
  assert.equal(x.n, 1);
  assert.equal(x.g, -3);
  assert.deepEqual(x.counts, [0, 0, 1]);
});
test("teacher gate, session isolation, grade integrity, versioned reopening, regular fallback", async () => {
  const t = setup(),
    { teacher, card, s } = await student(t),
    id = card.body.id;
  const old = await t.store.get("state/" + id);
  const call = (op, b = {}, role = teacher) =>
    t.call({ action: "exam-" + op, ...b }, role.cookie);
  assert.equal(
    (await call("upload", { key: "pre", value: "bad" })).status,
    400,
  );
  await t.store.setJSON("exam1/kit/ok", true);
  const create = () => call("new", { name: "Example", ids: [id] });
  const sid = (await create()).body.id;
  assert.ok(sid);
  const change = async (phase) =>
    call("change", {
      phase,
      sid,
      start: 0,
      end: 0,
      minutes: 0,
      rev: (await call("read", { sid })).body.s.rev,
    });
  const args = { sid, kind: "pre", student: id };
  assert.equal((await t.call({ action: "save" }, s.cookie)).status, 423);
  assert.equal((await call("detail", args, s)).status, 423);
  await change("learn");
  assert.equal((await call("status", {}, s)).body.learn, false);
  await change("pre");
  assert.equal((await call("start", { ...args, kind: "post" }, s)).status, 423);
  const q = await call("start", args, s);
  assert.equal(q.status, 200);
  const draft = { ...args, rev: q.body.rev, answers: Array(10).fill("x") };
  const send = await call("send", draft, s);
  assert.equal(send.status, 200);
  assert.equal((await call("send", draft, s)).status, 423);
  assert.equal((await call("status", {}, s)).body.learn, false);
  await change("learn");
  assert.equal((await call("status", {}, s)).body.learn, true);
  const grade = {
    ...args,
    rev: send.body.rev,
    grades: Array(10).fill(null),
    notes: Array(10).fill(""),
    final: true,
  };
  assert.equal((await call("grade", grade)).status, 400);
  const result = await call("grade", { ...grade, grades: Array(10).fill(3) });
  assert.equal(result.status, 200);
  assert.equal(score((await call("read", { sid })).body.rows[0].pre), 75);
  await change("post");
  assert.equal((await call("status", {}, s)).body.learn, false);
  assert.equal(
    (
      await call("reopen", {
        ...args,
        rev: result.body.rev,
        reason: "technical",
      })
    ).status,
    200,
  );
  assert.equal((await call("detail", args)).body.history.length, 2);
  await change("archive");
  assert.equal((await call("status", {}, s)).body, null);
  const newId = (await create()).body.id;
  assert.notEqual(sid, newId);
  assert.equal(
    (await call("read", { sid: newId })).body.rows[0].pre,
    undefined,
  );
  assert.deepEqual(await t.store.get("state/" + id), old);
});
