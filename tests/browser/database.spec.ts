import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { encode } from "next-auth/jwt";
import { db } from "../../lib/db";
import { jobs, judgeReady } from "../../lib/queue";
import { publicFiles } from "../../lib/files";
import { mkdtemp, mkdir, writeFile, rename, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

test("비공개 케이스 보존 및 반복 import의 멱등성", async () => {
  const url = new URL(process.env.DATABASE_URL!);
  expect(url.hostname).toBe("127.0.0.1");
  expect(url.pathname).toMatch(/_test$/);
  const root = await mkdtemp(join(tmpdir(), "teamtree-import-"));
  const number = 980000 + Math.floor(Math.random() * 9999),
    slug = "import-" + randomUUID();
  const pub = join(root, "problems", String(number)),
    priv = join(root, "private-problems", String(number), "tests");
  const { samples, statementMd, ...meta } = (await publicFiles())[0];
  const run = (privateRoot?: string) =>
    promisify(execFile)(
      process.execPath,
      [resolve("node_modules/tsx/dist/cli.mjs"), resolve("scripts/import.ts")],
      {
        cwd: root,
        env: { ...process.env, TEAMTREE_PRIVATE_ROOT: privateRoot },
      },
    );
  const read = () =>
    db.problem.findUniqueOrThrow({
      where: { slug },
      include: { cases: { orderBy: { id: "asc" } } },
    });
  try {
    await mkdir(join(pub, "samples"), { recursive: true });
    await mkdir(priv, { recursive: true });
    await writeFile(
      join(pub, "metadata.json"),
      JSON.stringify({ ...meta, number, slug }),
    );
    await writeFile(join(pub, "problem.md"), statementMd);
    await writeFile(join(pub, "samples", "01.in"), samples[0].input);
    await writeFile(join(pub, "samples", "01.out"), samples[0].expectedOutput);
    await writeFile(join(priv, "01.in"), randomUUID());
    await writeFile(join(priv, "01.out"), randomUUID());
    await run();
    const first = await read();
    expect(first.isPublished).toBe(false);
    expect(first.cases.length).toBe(2);
    await run();
    expect(await read()).toEqual(first);
    await rename(join(root, "private-problems"), join(root, "unmounted"));
    await expect(run(join(root, "private-problems"))).rejects.toThrow();
    await run(join(root, "unmounted"));
    expect(await read()).toEqual(first);
    await writeFile(
      join(root, "unmounted", String(number), "tests", "01.in"),
      samples[0].input,
    );
    await expect(run(join(root, "unmounted"))).rejects.toThrow();
    expect(await read()).toEqual(first);
    await run();
    expect(await read()).toEqual(first);
    await writeFile(join(pub, "problem.md"), statementMd + "\n\n본문 수정");
    await run();
    const changed = await read();
    expect(changed.revision).not.toBe(first.revision);
    expect(changed.cases.find((c) => !c.isSample)?.expectedOutput).toBe(
      first.cases.find((c) => !c.isSample)?.expectedOutput,
    );
  } finally {
    await db.problem.deleteMany({ where: { slug } });
    await rm(root, { recursive: true });
  }
});

test("DB, 서명된 테스트 세션, BullMQ worker와 모의 Judge 계약", async ({
  request,
  page,
  baseURL,
}) => {
  test.setTimeout(90000);
  const url = new URL(process.env.DATABASE_URL ?? "");
  expect(url.pathname).toMatch(/_test$/);
  expect(url.hostname).toBe("127.0.0.1");
  expect(process.env.JUDGE_URL).toBe("https://judge.invalid");
  expect(new URL(baseURL!).hostname).toBe("127.0.0.1");
  const redis = new URL(process.env.REDIS_URL!);
  expect(redis.hostname).toBe("127.0.0.1");
  expect(redis.pathname).toBe("/15");
  const run = randomUUID(),
    hidden = randomUUID(),
    slug = "fixture-" + run;
  const data = (await publicFiles())[0];
  const { samples, ...meta } = data;
  const owner = await db.user.create({
    data: { githubId: "owner-" + run, handle: "테스트", displayName: "테스트" },
  });
  const admin = await db.user.create({
    data: {
      githubId: process.env.ADMIN_GITHUB_IDS!,
      handle: "관리",
      displayName: "관리",
    },
  });
  const problem = await db.problem.create({
    data: {
      ...meta,
      number: 990000 + Math.floor(Math.random() * 9999),
      slug,
      revision: run,
      cases: {
        create: [
          { ...samples[0], isSample: true },
          { order: 1, isSample: false, input: hidden, expectedOutput: hidden },
        ],
      },
    },
  });
  async function headers(sub: string) {
    const salt = "authjs.session-token";
    const token = await encode({
      secret: process.env.AUTH_SECRET!,
      salt,
      token: { sub, name: "테스트" },
    });
    return { cookie: salt + "=" + token };
  }
  const h = await headers(owner.id),
    a = await headers(admin.id);
  const target = "/api/admin/problems/" + slug;
  const child = spawn(
    process.execPath,
    [
      "--import",
      "./tests/judge-fixture.mjs",
      "--import",
      "tsx",
      "worker/index.ts",
    ],
    { stdio: "inherit", windowsHide: true },
  );
  const stopped = once(child, "exit");
  try {
    expect((await request.get("/api/problems/" + slug)).status()).toBe(404);
    expect(
      (
        await request.patch(target, { headers: h, data: { isPublished: true } })
      ).status(),
    ).toBe(403);
    expect(
      (
        await request.patch(target, { headers: a, data: { isPublished: true } })
      ).status(),
    ).toBe(200);
    const exposed = await (await request.get("/api/problems/" + slug)).text();
    expect(exposed).not.toContain(hidden);
    await expect.poll(judgeReady, { timeout: 20000 }).toBe(true);
    const body = {
      problemSlug: slug,
      language: "PYTHON",
      sourceCode: "contract fixture",
    };
    expect(
      (
        await request.post("/api/submissions", {
          headers: h,
          data: { ...body, verdict: "AC" },
        })
      ).status(),
    ).toBe(400);
    const responses = await Promise.all(
      [1, 2].map(() =>
        request.post("/api/submissions", { headers: h, data: body }),
      ),
    );
    expect(responses.map((r) => r.status()).sort()).toEqual([202, 409]);
    const { id } = await responses.find((r) => r.status() === 202)!.json();
    const foreign = await db.user.create({
      data: { githubId: "other-" + run, handle: "other", displayName: "other" },
    });
    try {
      expect(
        (
          await request.get("/api/submissions/" + id, {
            headers: await headers(foreign.id),
          })
        ).status(),
      ).toBe(404);
    } finally {
      await db.user.delete({ where: { id: foreign.id } });
    }
    const cookie = h.cookie.slice(h.cookie.indexOf("=") + 1);
    await page
      .context()
      .addCookies([
        { name: "authjs.session-token", value: cookie, url: baseURL! },
      ]);
    await page.goto("/submissions/" + id);
    await expect(page.getByText("AC · 정답")).toBeVisible({ timeout: 15000 });
    const history = await (
      await request.get("/api/me/submissions", { headers: h })
    ).text();
    expect(history).toContain(id);
    expect(history).not.toContain(hidden);
    expect(history).not.toContain(body.sourceCode);
    const sample = await request.post("/api/sample-runs", {
      headers: h,
      data: body,
    });
    expect(sample.status()).toBe(202);
    const sampleId = (await sample.json()).id;
    await expect
      .poll(
        async () =>
          (await db.submission.findUnique({ where: { id: sampleId } }))
            ?.verdict,
        { timeout: 10000 },
      )
      .toBe("WA");
    const resumed = await db.submission.create({
      data: {
        userId: owner.id,
        problemId: problem.id,
        revision: "previous-revision",
        status: "RUNNING",
        language: "JAVA",
        sourceCode: "contract fixture",
      },
    });
    await expect
      .poll(
        async () =>
          (await db.submission.findUnique({ where: { id: resumed.id } }))
            ?.verdict,
        { timeout: 20000 },
      )
      .toBe("SYSTEM_ERROR");
    await db.submission.createMany({
      data: Array.from({ length: 3 }, () => ({
        userId: owner.id,
        problemId: problem.id,
        revision: run,
        language: "C" as const,
        status: "FINISHED" as const,
        sourceCode: "quota fixture",
      })),
    });
    expect(
      (
        await request.post("/api/submissions", { headers: h, data: body })
      ).status(),
    ).toBe(429);
  } finally {
    child.kill();
    await stopped;
    await jobs().close();
    await db.submission.deleteMany({ where: { problemId: problem.id } });
    await db.problem.delete({ where: { id: problem.id } });
    await db.user.deleteMany({ where: { id: { in: [owner.id, admin.id] } } });
    await db.$disconnect();
  }
});
