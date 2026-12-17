import assert from "node:assert/strict";
import { cycleAgent, nextAttention } from "../mods/agent-folders/navigation.mjs";

const rows = ["t1", "lab/t2", "t3", "t4"];
const agents = rows.map(address => ({ address }));
const offline = [{ name: "lab", layout: "unavailable" }];
const move = (command, terminal, machines = offline, order = rows) =>
  cycleAgent(command, order, agents, { terminal }, [], machines);

// If the current machine drops, both directions keep the old position.
assert.equal(move("next", "lab/t2"), "t3");
assert.equal(move("prev", "lab/t2"), "t1");
assert.equal(move("next", "t1"), "t3");
assert.equal(move("prev", "t3"), "t1");
assert.equal(move("next", "t4"), "t1");
assert.equal(move("prev", "t1"), "t4");
for (const layout of ["loading", "ready"]) {
  assert.equal(move("next", "t1", [{ name: "lab", layout }]), "lab/t2");
}
assert.equal(move("next", "t1", [{ name: null, layout: "unavailable" }]), "lab/t2");
assert.equal(move("prev", "lab/t2", [{ name: null, layout: "unavailable" }]), "t1");
assert.equal(move("next", null), "t1");
assert.equal(move("prev", null), "t4");
assert.equal(move("unknown", "t1"), null);
assert.equal(cycleAgent("next", rows, [], null, [], []), null);
assert.equal(cycleAgent("prev", rows, [agents[1]], null, [], offline), null);
assert.equal(cycleAgent("prev", rows, [agents[0]], null, [], offline), "t1");

// A regrouped list keeps folder/pin order. Drop stale entries, append new
// ones in model order and never mutate the order used by numeric selection.
const grouped = Object.freeze(["t3", "gone", "t1", "t1", "lab/t2"]);
assert.equal(move("next", "t3", offline, grouped), "t1");
assert.equal(move("next", "t1", offline, grouped), "t4");
assert.equal(move("prev", "t3", offline, grouped), "t4");
const children = [
  { address: "child", parent: "t3" }, { address: "nested", parent: "child" },
  { address: "a", parent: "b" }, { address: "b", parent: "a" },
];
const next = (terminal, agent) => cycleAgent("next", rows, agents, { terminal, agent }, children, offline);
assert.equal(next("nested", "t1"), "t4");
assert.equal(next("shell", "nested"), "t4");
assert.equal(next("t4", "t1"), "t1");
assert.equal(next("a", null), "t1");
assert.equal(cycleAgent("prev", rows, [...agents, { address: "child" }], { terminal: "child" }, children, offline), "t4");
// Jump to the agent that wants you: needs-you first, then done, each in list
// order, skipping unavailable machines, cycling from one of them to the next.
const states = [
  { address: "t1", status: "working" }, { address: "lab/t2", status: "blocked" },
  { address: "t3", status: "done" }, { address: "t4", status: "blocked" },
  { address: "t5", status: "idle" },
];
const jump = (terminal, machines = [], order = states.map(a => a.address), list = states, terms = []) =>
  nextAttention(order, list, terminal ? { terminal } : null, terms, machines);
assert.equal(jump(null), "lab/t2");
assert.equal(jump("t1"), "lab/t2");
assert.equal(jump("lab/t2"), "t4");
assert.equal(jump("t4"), "t3");
assert.equal(jump("t3"), "lab/t2");
assert.equal(jump("t5"), "lab/t2");
// The list's own order decides among equals, not the model's.
assert.equal(jump("t1", [], ["t4", "t3", "t1", "lab/t2"]), "t4");
assert.equal(jump("t4", [], ["t4", "t3", "t1", "lab/t2"]), "lab/t2");
// An unavailable machine's agent is skipped; a loading one is not.
assert.equal(jump("t1", offline), "t4");
assert.equal(jump("t3", offline), "t4");
assert.equal(jump("t1", [{ name: "lab", layout: "loading" }]), "lab/t2");
// A worker of a waiting agent counts as being on that agent.
assert.equal(jump("worker", [], undefined, states, [{ address: "worker", parent: "t4" }]), "t3");
// Nothing waits, or only the agent already shown: stay put.
const calm = states.map(a => ({ ...a, status: a.status === "idle" ? "idle" : "working" }));
assert.equal(jump("t1", [], undefined, calm), null);
assert.equal(jump(null, [], undefined, calm), null);
const one = states.map(a => ({ ...a, status: a.address === "t4" ? "blocked" : "working" }));
assert.equal(jump("t4", [], undefined, one), null);
assert.equal(jump("t1", [], undefined, one), "t4");
assert.equal(jump("t1", offline, undefined, states.map(a => ({ ...a, status: a.address === "lab/t2" ? "blocked" : "idle" }))), null);
console.log("Agent navigation, needs-you jump, reconnect, ordering, parent and all-offline cases OK");
