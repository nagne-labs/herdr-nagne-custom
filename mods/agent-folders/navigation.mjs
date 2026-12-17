// The list's order: what the panel published, then agents it does not show yet
// (workers under a parent, new agents) in model order.
function listOrder(published, agents) {
  const available = new Set(agents.map(a => a.address));
  return [...new Set([...published.filter(a => available.has(a)), ...available])];
}

function offlineTest(machines) {
  const offline = new Set(machines.filter(m => m.name && m.layout === "unavailable").map(m => m.name));
  return (address) => {
    const slash = address.indexOf("/");
    return slash > 0 && offline.has(address.slice(0, slash));
  };
}

// The listed agent the person is on: the focused terminal or its closest listed
// parent. A plain pane click can leave the last shown agent in focus.agent, so
// the actual focused terminal wins in Supervisor.
function currentAgent(agents, focus, terminals) {
  const available = new Set(agents.map(a => a.address));
  const parents = new Map(terminals.map(t => [t.address, t.parent]));
  function listed(address) {
    const seen = new Set();
    while (address && !seen.has(address)) {
      if (available.has(address)) return address;
      seen.add(address);
      address = parents.get(address);
    }
    return null;
  }
  return listed(focus?.terminal) ?? listed(focus?.agent);
}

// Keep the full position of a disconnected agent. Filtering the list before
// locating it would jump to the first or last row instead of its neighbour.
export function cycleAgent(command, published, agents, focus, terminals, machines) {
  if (command !== "next" && command !== "prev") return null;
  const order = listOrder(published, agents);
  const offline = offlineTest(machines);
  const current = currentAgent(agents, focus, terminals);
  const step = command === "next" ? 1 : -1;
  let i = current ? order.indexOf(current) : (step === 1 ? -1 : 0);
  for (let count = 0; count < order.length; count++) {
    i = (i + step + order.length) % order.length;
    const target = order[i];
    if (offline(target)) continue;
    return target;
  }
  return null;
}

// The agents that want the person, most urgent first: every one that needs you,
// then every finished one not looked at yet, each in the list's order.
const URGENCY = ["blocked", "done"];

// The next agent that wants the person, on any reachable machine. From one of
// them it moves on to the next, so repeated presses visit each in turn. Null
// when none waits, or when the only one is the agent already shown.
export function nextAttention(published, agents, focus, terminals, machines) {
  const status = new Map(agents.map(a => [a.address, a.status]));
  const offline = offlineTest(machines);
  const order = listOrder(published, agents).filter(a => !offline(a));
  const urgent = URGENCY.flatMap(s => order.filter(a => status.get(a) === s));
  if (!urgent.length) return null;
  const current = currentAgent(agents, focus, terminals);
  const target = urgent[(urgent.indexOf(current) + 1) % urgent.length];
  return target === current ? null : target;
}

