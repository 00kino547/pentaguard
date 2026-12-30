const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const help = require("../commands/prefix_bad/help");
const { ui } = require("../src/utils/strings");

const ROOT = path.join(__dirname, "..");

function commandNames(dir) {
  return fs
    .readdirSync(path.join(ROOT, dir))
    .filter((file) => file.endsWith(".js") && file !== "_shared.js")
    .map((file) => path.basename(file, ".js"));
}

test("ñ:help lista todos los comandos internos y regla de permisos", () => {
  const text = help.buildHelpText("ñ:");
  for (const name of commandNames("commands/prefix_bad")) {
    assert.ok(text.includes(`ñ:${name}`), `falta ${name} en ñ:help`);
  }
  assert.match(text, /Solo off requiere owner/);
  assert.ok(ui.internalHelpFooter.includes("Solo off requiere owner"));
});

test("bad_help lista todos los slash internos y regla de permisos", () => {
  const text = help.buildHelpText("ñ:");
  for (const name of commandNames("commands/slash_bad")) {
    assert.ok(text.includes(`/${name}`), `falta /${name} en bad_help`);
  }
  assert.match(text, /Solo off requiere owner/);
});

function fakeCtx({ dmError = null } = {}) {
  const deleted = [];
  let dm = null;
  let confirmation = null;
  const invocation = {
    id: "m1",
    delete: async () => {
      deleted.push("m1");
    },
  };
  const confirmationMsg = {
    id: "m2",
    delete: async () => {
      deleted.push("m2");
    },
  };
  return {
    deleted,
    get dm() { return dm; },
    get confirmation() { return confirmation; },
    config: { prefixBad: "ñ:" },
    message: {
      id: "m1",
      delete: invocation.delete,
      author: {
        id: "u1",
        send: async (payload) => {
          if (dmError) throw dmError;
          dm = typeof payload === "string" ? payload : (payload && payload.content) || "";
          return { id: "dm1" };
        },
      },
    },
    logger: { warn() {} },
    reply: async (payload) => {
      if (typeof payload === "string") confirmation = payload;
      else if (payload && Array.isArray(payload.embeds) && payload.embeds[0]) {
        const data = typeof payload.embeds[0].toJSON === "function" ? payload.embeds[0].toJSON() : payload.embeds[0];
        confirmation = data.description || "";
      } else confirmation = payload && payload.content;
      return confirmationMsg;
    },
  };
}

test("ñ:help confirma MD y borra invocacion + confirmacion tras 1.5s", async () => {
  const ctx = fakeCtx();
  await help.execute(ctx);
  assert.match(ctx.dm, /Comandos internos/);
  assert.equal(ctx.confirmation, "Help enviado a MD.");
  await new Promise((resolve) => setTimeout(resolve, 1700));
  assert.deepEqual(ctx.deleted, ["m1", "m2"]);
});

test("ñ:help avisa error de servidores mutuos y tambien borra ambos", async () => {
  const error = new Error("Cannot send messages to this user");
  error.code = 50007;
  const ctx = fakeCtx({ dmError: error });
  await help.execute(ctx);
  assert.match(ctx.confirmation, /sin servidores mutuos/i);
  await new Promise((resolve) => setTimeout(resolve, 1700));
  assert.deepEqual(ctx.deleted, ["m1", "m2"]);
});
