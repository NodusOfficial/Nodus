import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("Supabase sign-in redirects to a dedicated PKCE callback", async () => {
  const access = await readFile(new URL("../access.js", import.meta.url), "utf8");
  const callback = await readFile(new URL("../auth-callback.js", import.meta.url), "utf8");
  const html = await readFile(new URL("../auth-callback.html", import.meta.url), "utf8");
  const redirects = await readFile(new URL("../_redirects", import.meta.url), "utf8");
  const build = await readFile(new URL("../scripts/build-worker.mjs", import.meta.url), "utf8");
  assert.match(access, /emailRedirectTo:new URL\("\/auth\/callback",location\.origin\)/);
  assert.match(callback, /exchangeCodeForSession\(code/);
  assert.match(callback, /verifyOtp\(/);
  assert.match(callback, /getSession\(/);
  assert.match(callback, /We could not establish your session/);
  assert.match(callback, /location\.replace\("\/daily-briefings"\)/);
  assert.match(html, /id="callback-status"/);
  assert.match(html, /id="callback-retry"/);
  assert.match(redirects, /\/auth\/callback \/auth-callback\.html 200/);
  assert.match(build, /"auth-callback\.html","auth-callback\.js"/);
  assert.match(build, /"\/auth\/callback":"auth-callback\.html"/);
});
