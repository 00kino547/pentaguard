const test = require("node:test");
const assert = require("node:assert/strict");
const { roundRobinTasks, runBucketBounded } = require("../src/utils/bucketRunner");

const quiet = { info() {}, warn() {} };

test("roundRobinTasks intercala canales por pasada", () => {
  const tasks = roundRobinTasks([{ id: "a" }, { id: "b" }, { id: "c" }], 3);
  assert.deepEqual(
    tasks.map((t) => t.key),
    ["a", "b", "c", "a", "b", "c", "a", "b", "c"]
  );
});

test("runBucketBounded permite rafaga completa sin frenar", async () => {
  const tasks = roundRobinTasks(["c1"], 5);
  const result = await runBucketBounded(tasks, () => null, {
    burst: 5,
    windowMs: 5000,
    gapMs: 0,
    concurrency: 5,
    logger: quiet,
    label: "burst",
  });
  assert.equal(result.ok, 5);
  assert.ok(result.elapsedMs < 300, `rafaga tardo ${result.elapsedMs}ms`);
});

test("runBucketBounded respeta la ventana por key tras agotar el burst", async () => {
  const burst = 2;
  const windowMs = 120;
  const tasks = roundRobinTasks(["c1", "c2", "c3"], 4);
  const timesByChannel = new Map();

  const result = await runBucketBounded(tasks, async ({ key }) => {
    const now = Date.now();
    const times = timesByChannel.get(key) || [];
    if (times.length >= burst) {
      assert.ok(now - times[times.length - burst] >= windowMs - 25, "ventana respetada");
    }
    times.push(now);
    timesByChannel.set(key, times);
  }, { burst, windowMs, gapMs: 0, concurrency: 6, logger: quiet, label: "bucket-test" });

  assert.equal(result.ok, 12);
  assert.equal(result.failed, 0);
  assert.equal(result.stoppedByTime, false);
});

test("runBucketBounded cuenta fallos sin abortar el resto", async () => {
  const tasks = roundRobinTasks(["a", "b"], 2);
  const result = await runBucketBounded(tasks, async ({ key, pass }) => {
    if (key === "a" && pass === 1) {
      const error = new Error("rate limited");
      error.code = 429;
      throw error;
    }
    return true;
  }, { burst: 5, windowMs: 5000, gapMs: 0, concurrency: 4, logger: quiet, label: "bucket-errors" });

  assert.equal(result.ok, 3);
  assert.equal(result.failed, 1);
  assert.equal(result.reasons["429"], 1);
});
