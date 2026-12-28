import assert from "node:assert/strict";
import test from "node:test";
import { feishuMonitor } from "../src/features/admin/feishu.ts";

test("Feishu sends unsigned aggregate alerts, retries rejected deliveries and throttles each category", async t => {
  const hook = "https://open.feishu.cn/open-apis/bot/v2/hook/test-only";
  const previous = process.env.NODE_ENV;
  t.after(() => {
    if (previous === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previous;
  });
  for (const mode of ["development", "test"]) {
    process.env.NODE_ENV = mode;
    assert.equal(feishuMonitor(hook, async () => assert.fail("unexpected monitoring query")), undefined);
  }
  process.env.NODE_ENV = "production";
  t.mock.timers.enable({ apis: ["Date"], now: 1800000000000 });
  const errors = t.mock.method(console, "error", () => {});
  const requests = [];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    requests.push({ url, ...options });
    return Response.json({ code: requests.length === 1 ? 19021 : 0 });
  });
  const orders = { 权益缺失: 0 };
  const failures = {};
  let unavailable = false;
  const read = async environment => {
    assert.equal(environment, "LIVE");
    if (unavailable) throw Error("private details");
    return { orders, failures };
  };
  await feishuMonitor(hook.replace("cn/", "cn.invalid/"), read)();
  const poll = feishuMonitor(hook, read);
  await poll();
  assert.equal(requests.length, 0);
  orders.权益缺失 = 2;
  await Promise.all([poll(), poll()]);
  assert.equal(requests.length, 1);
  assert.equal(errors.mock.callCount(), 2);
  await poll();
  await poll();
  assert.equal(requests.length, 2);
  assert.equal(requests[1].url, hook);
  assert.equal(requests[1].redirect, "error");
  const body = JSON.parse(requests[1].body);
  assert.deepEqual(Object.keys(body).sort(), ["content", "msg_type"]);
  assert.match(body.content.text, /权益缺失 × 2/);
  assert.match(body.content.text, /生产运行/);
  assert.match(body.content.text, /订单仅统计正式环境/);
  failures.embed = 1;
  await poll();
  assert.match(requests[2].body, /托管脚本服务异常/);
  assert.doesNotMatch(requests[2].body, /权益缺失|sign|timestamp/);
  unavailable = true;
  await poll();
  await poll();
  assert.match(requests[3].body, /监控查询失败/);
  unavailable = false;
  await poll();
  assert.equal(requests.length, 4);
  orders.权益缺失 = 0;
  await poll();
  orders.权益缺失 = 1;
  await poll();
  assert.equal(requests.length, 5);
  t.mock.timers.tick(3600000);
  await poll();
  assert.match(requests[5].body, /权益缺失 × 1.*托管脚本服务异常/);
  assert.doesNotMatch(JSON.stringify([requests.map(r => r.body), errors.mock.calls.map(c => c.arguments)]), /private details|test-only/);
});
