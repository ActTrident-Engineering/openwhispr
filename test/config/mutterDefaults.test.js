const test = require("node:test");
const assert = require("node:assert/strict");

function memoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => data.set(key, String(value)),
    data,
  };
}

test("a fresh Mutter profile starts on bring-your-own-key Groq with recordings kept forever", async () => {
  const { applyMutterFirstRunDefaults } = await import("../../src/config/mutterDefaults.ts");
  const storage = memoryStorage();
  assert.equal(applyMutterFirstRunDefaults(storage), true);
  assert.equal(storage.getItem("cloudTranscriptionMode"), "byok");
  assert.equal(storage.getItem("cloudTranscriptionProvider"), "groq");
  assert.equal(storage.getItem("transcriptionMode"), "providers");
  assert.equal(storage.getItem("cleanupMode"), "providers");
  assert.equal(storage.getItem("cleanupProvider"), "groq");
  assert.equal(storage.getItem("audioRetentionDays"), "36500");
  assert.equal(storage.getItem("theme"), "dark");
});

test("first-run defaults never replace a stored choice and run once", async () => {
  const { applyMutterFirstRunDefaults } = await import("../../src/config/mutterDefaults.ts");
  const storage = memoryStorage({ cloudTranscriptionProvider: "sarvam", audioRetentionDays: "0" });
  applyMutterFirstRunDefaults(storage);
  assert.equal(storage.getItem("cloudTranscriptionProvider"), "sarvam");
  assert.equal(storage.getItem("audioRetentionDays"), "0");

  storage.setItem("theme", "light");
  storage.data.delete("cleanupProvider");
  assert.equal(applyMutterFirstRunDefaults(storage), false);
  assert.equal(storage.getItem("theme"), "light");
  assert.equal(storage.getItem("cleanupProvider"), null);
});
