"use strict";

const neighbors = {
  A: ["B", "C", "G"], B: ["A", "D"], C: ["A", "D"], D: ["B", "C", "F"],
  E: ["G"], F: ["D"], G: ["A", "E"]
};
const weighted = {
  A: [["B", 3], ["C", 3]], B: [["D", 6], ["E", 5]], C: [["B", 2]],
  D: [["E", 4]], E: [["F", 2]], F: []
};
const list = values => "[" + values.join(", ") + "]";
const setLabel = values => "{" + [...values].sort().join(", ") + "}";
const pairs = queue => list(queue.map(([d, v]) => "(" + d + ", " + v + ")"));
const choice = (label, options, key, hint, success) => ({ label, options, key, hint, success });
const typed = (label, key, hint, kind = "vertices", success = "Correct.") => ({ label, key, hint, kind, success });
const queueHint = "Remove the front vertex. Keep the waiting vertices in order, then append each newly seen neighbor.";
const stackHint = "Remove the rightmost entry. Keep the remaining entries, then append each newly pushed neighbor in A–Z order.";

function traversal(depthFirst) {
  const structure = depthFirst ? "Stack" : "Queue";
  const visitedName = depthFirst ? "Visited" : "Seen";
  const seen = new Set(depthFirst ? [] : ["A"]);
  const pending = ["A"];
  const order = [];
  const steps = [];
  let popCount = 0;
  while (pending.length) {
    popCount++;
    const before = [...pending];
    const oldSet = setLabel(seen);
    const vertex = depthFirst ? pending.pop() : pending.shift();
    const skip = depthFirst && seen.has(vertex);
    const pushed = [];
    if (!skip) {
      order.push(vertex);
      seen.add(vertex);
      for (const v of neighbors[vertex]) {
        if (seen.has(v)) continue;
        pending.push(v);
        pushed.push(v);
        if (!depthFirst) seen.add(v);
      }
    }
    if (popCount < 3) continue;
    const fields = [
      typed(depthFirst ? "Which vertex pops from the top?" : "Which vertex comes off the front?", vertex,
        depthFirst ? "The top is the rightmost entry in the starting stack." : "Look at the leftmost entry in the starting queue.")
    ];
    if (depthFirst) fields.push(choice("What happens to this vertex?", ["Visit", "Skip"], skip ? "Skip" : "Visit",
      "Check whether the popped vertex is in the visited set from before this step.", skip ? "Correct. Its first pop already visited it." : "Correct. This is its first visit."));
    fields.push(
      typed("Which neighbors get pushed?", pushed.join(""), skip ? "A skipped pop never pushes a neighbor." :
        depthFirst ? "Scan the neighbors alphabetically. Push every unvisited neighbor, even if a copy is waiting on the stack." :
        "Check the neighbors against the seen set. Only unseen neighbors join the queue."),
      typed(structure + " after this step", pending.join(""), depthFirst ? stackHint : queueHint),
      typed(visitedName + " so far", [...seen].sort().join(""),
        depthFirst ? "Keep the earlier visits and add the popped vertex if this is its first visit." :
        "Keep the vertices already seen and include neighbors as soon as they are pushed.", "set")
    );
    steps.push({ title: structure + " pop " + popCount, prompt: "Use the graph and the state shown below. Enter a dash or [] for an empty answer.",
      given: [[structure + " before", list(before)], [visitedName + " before", oldSet]], fields });
  }
  const bfsStart = {
    title: "Read the queue", prompt: "Start with A in the queue. Remove A, then mark B, C, and G seen and add them to the back in that order.",
    given: [["Queue after removing A", "[B, C, G]"], ["Seen after removing A", "{A, B, C, G}"]],
    fields: [
      choice("Now remove B. When B checks its neighbor A, what should it do?", ["Skip A", "Push A again"], "Skip A",
        "Find A in the seen set. A second push would make A wait for another turn.", "Correct. A was marked seen when it first joined the queue."),
      typed("After B checks A and D, what is the queue from front to back?", "CGD", value => {
        const letters = normalize(value, "vertices") || "";
        if (letters.includes("B")) return "B came off the front at the start of this step. Which vertices stayed in line?";
        if (letters.includes("A")) return "B checks A, but A is already seen. Only newly discovered vertices join the queue.";
        if (letters.includes("D") && !letters.endsWith("D")) return "C and G were waiting before D was discovered. Which end of the queue does D join?";
        return queueHint;
      }, "vertices", "Correct. C and G kept their places, and D joined at the back.")
    ]
  };
  const dfsStart = {
    title: "Read the stack", prompt: "Start with A on the stack. Pop A, mark it visited, then push B, C, and G in that order.",
    given: [["Stack after popping A", "[B, C, G]"], ["Visited after popping A", "{A}"]],
    fields: [
      choice("Which vertex comes off next?", ["B", "C", "G"], "G", "The stack top is on the right. Which vertex was pushed last?", "Correct. G was the last vertex pushed."),
      typed("Stack after visiting that vertex and pushing its unvisited neighbors", "BCE", stackHint, "vertices", "Correct. B and C stay on the stack, and E joins at the top.")
    ]
  };
  const review = { title: "Check your trace", prompt: "Think back through the traversal from A.",
    given: [], fields: depthFirst ? [
      typed("Visit order from A", order.join(""), "Record a vertex only on its first pop. Leave out the skipped pop."),
      choice("Just before you pop D, B is waiting on the stack. Has B been visited?", ["Yes", "No"], "No", "A push puts B on the stack. Which operation actually marks a vertex visited?", "Correct. B is still waiting for its first pop."),
      choice("What happens on the second pop of B?", ["Visit B", "Skip B"], "Skip B", "Check what the first pop of B did to the visited set.", "Correct. The second pop finds B in the visited set.")
    ] : [
      typed("Discovery order from A", order.join(""), "Start with A and record each vertex when it first enters the queue."),
      typed("On which pop is D first marked seen? Count the pop of A as 1.", "2", "Start with the pop of A. Which vertex do you remove next, and which neighbor does it discover?", "number"),
      choice("When C checks its neighbor D, what should it do?", ["Skip D", "Push D again"], "Skip D", "Look back at the neighbors B checked. Was D already marked seen?", "Correct. B already discovered D."),
      choice("Which comes out of the queue first?", ["G", "D"], "G", "Which vertex was already in the queue when B discovered the other?", "Correct. G is one edge from A and was queued before D.")
    ]
  };
  return [depthFirst ? dfsStart : bfsStart, ...steps, review];
}

function dijkstraSteps() {
  const distance = { A: 0, B: Infinity, C: Infinity, D: Infinity, E: Infinity, F: Infinity };
  const predecessor = {};
  const queue = [[0, "A"]];
  const display = n => n === Infinity ? "∞" : String(n);
  const steps = [{
    title: "Break a tie", prompt: "Start with distance 0 at A and infinity elsewhere. Pop (0, A). The edges from A to B and C each cost 3, so both vertices get distance 3 and predecessor A.",
    given: [["Queue after popping (0, A)", "[(3, B), (3, C)]"]],
    fields: [choice("Which vertex pops next?", ["B", "C"], "B", "The distances tie. Compare the vertex letters to decide which pair comes first.", "Correct. B precedes C alphabetically.")]
  }];
  let popCount = 0;
  while (queue.length) {
    popCount++;
    const before = pairs(queue);
    const oldDistances = Object.entries(distance).map(([v,d]) => v + " " + display(d)).join(" · ");
    const [d, u] = queue.shift();
    const fields = [typed("Which (distance, vertex) pair pops?", pairs([[d,u]]), "Find the pair with the smallest distance. Break ties by vertex letter.", "pairs")];
    for (const [v, w] of weighted[u]) {
      const candidate = d + w;
      const previous = distance[v];
      const improve = candidate < previous;
      fields.push(
        typed(u + " → " + v + " · candidate distance", String(candidate), "Add the popped distance to this edge’s weight.", "number"),
        typed(u + " → " + v + " · old best at " + v, display(previous), "Read the distance at the destination before this edge is checked.", "number"),
        choice("Decision for " + u + " → " + v, ["Update", "Keep"], improve ? "Update" : "Keep",
          "Compare the candidate with the destination’s old best. Update only for a strictly smaller distance.",
          improve ? "Correct. Update the distance and predecessor, then push the new pair." : "Correct. The existing distance stays and no pair is pushed.")
      );
      if (improve) {
        distance[v] = candidate;
        predecessor[v] = u;
        queue.push([candidate, v]);
      }
    }
    queue.sort((a,b) => a[0] - b[0] || a[1].localeCompare(b[1]));
    fields.push(typed("Queue after this step, next pop first", pairs(queue),
      "Remove the popped pair. Add one pair per successful update. Put the smallest distance first.", "pairs"));
    if (popCount > 1) steps.push({ title: "Priority queue pop " + popCount,
      prompt: weighted[u].length ? "Check each outgoing edge, then record the updated queue." : "This vertex has no outgoing edges. Pop it and record what remains.",
      given: [["Queue before", before], ["Distances before", oldDistances]], fields });
  }
  steps.push({ title: "Check the shortest paths", prompt: "Give the final distance and predecessor for each destination, in the vertex order below.",
    given: [["Destinations", "B, C, D, E, F"], ["Source", "A · distance 0 · no predecessor"]],
    fields: [
      choice("After checking C → B, which distance does B keep?", ["3", "5"], "3", "Compare A → B with A → C → B.", "Correct. The direct path costs less."),
      typed("Final distances to B, C, D, E, F", Object.values(distance).slice(1).join(","), "Follow the least-cost path from A to each destination. Include every edge weight along the path.", "numbers"),
      typed("Predecessors of B, C, D, E, F", Object.keys(weighted).slice(1).map(v => predecessor[v]).join(""), "For each destination, enter the vertex immediately before it on its shortest path.")
    ]
  });
  return steps;
}

const sections = {
  bfs: { name: "Breadth-first search", rules: ["Remove from the front on the left. Push at the back.", "Scan neighbors in A–Z order. Mark a vertex seen when you push it."], steps: traversal(false) },
  dfs: { name: "Depth-first search", rules: ["Pop from the top on the right. Skip a vertex already visited.", "Mark visited on the first pop. Push unvisited neighbors in A–Z order."], steps: traversal(true) },
  dijkstra: { name: "Dijkstra", rules: ["Pop the smallest distance first. Break ties in A–Z order.", "Add the edge weight to the popped distance. Update only when the candidate improves the old best."], steps: dijkstraSteps() }
};

function normalize(raw, kind) {
  const value = String(raw).trim().toUpperCase();
  if (!value) return null;
  if (kind === "number") {
    if (["INF", "INFINITY", "∞"].includes(value)) return "∞";
    return /^\d+$/.test(value) ? String(Number(value)) : null;
  }
  if (kind === "numbers") {
    const parts = value.replace(/^\[|\]$/g, "").trim().split(/[\s,]+/);
    return parts.every(part => /^\d+$/.test(part)) ? parts.map(Number).join(",") : null;
  }
  if (["-", "—", "–", "[]", "{}", "EMPTY", "NONE"].includes(value.replace(/\s/g, ""))) return "";
  if (kind === "pairs") {
    // Retain token boundaries so distances such as 10 remain a single value.
    const clean = value.replace(/[()[\],]/g, " ").trim();
    if (!/^\d+\s+[A-F](?:\s+\d+\s+[A-F])*$/.test(clean.replace(/\s+/g, " "))) return null;
    return clean.split(/\s+/).join(" ");
  }
  const letters = value.replace(/[\s,\[\]{}]/g, "");
  if (!/^[A-G]+$/.test(letters)) return null;
  return kind === "set" ? [...letters].sort().join("") : letters;
}

const el = id => document.getElementById(id);
function element(tag, text) {
  const item = document.createElement(tag);
  if (text !== undefined) item.textContent = text;
  return item;
}
const memory = {};
let sectionId;
let page;
let index;
let responses;
const stashKey = "cop3530.graphs.v1";
try { Object.assign(memory, JSON.parse(sessionStorage.getItem(stashKey)) || {}); } catch {}
function save() {
  try { sessionStorage.setItem(stashKey, JSON.stringify(memory)); } catch {}
}
function pageState() { return memory[sectionId]; }
function fieldCorrect(field, value) {
  if (field.options) return value === field.key;
  const actual = normalize(value || "", field.kind);
  const expected = field.key === "" ? "" : normalize(field.key, field.kind);
  return actual !== null && actual === expected;
}
function currentCorrect() {
  return page.fields.every((field,i) => fieldCorrect(field, responses[i]));
}
function checkField(i) {
  const field = page.fields[i];
  const value = responses[i] || "";
  const ok = fieldCorrect(field, value);
  const note = el("note-" + i);
  note.dataset.correct = String(ok);
  const hint = typeof field.hint === "function" ? field.hint(value) : field.hint;
  note.textContent = ok ? field.success : value.trim() ? "Hint: " + hint : "Enter an answer to check this field.";
  for (const control of el("group-" + i).querySelectorAll("input")) control.setAttribute("aria-invalid", String(!ok));
  return ok;
}
function updateActions() {
  const ready = currentCorrect() && pageState().checked[index];
  el("check").hidden = ready;
  el("next").hidden = !ready;
  el("next").textContent = index === sections[sectionId].steps.length - 1 ? "Finish section" : "Next step";
  el("previous").hidden = index === 0;
}
function inputChange(i, value, selected) {
  responses[i] = value;
  pageState().checked[index] = false;
  el("progress").value = pageState().checked.filter(Boolean).length;
  el("result").textContent = "";
  if (selected) checkField(i);
  else {
    el("note-" + i).textContent = "";
    el("input-" + i).removeAttribute("aria-invalid");
  }
  updateActions();
  save();
}
function renderField(field, i) {
  const group = element("fieldset");
  group.id = "group-" + i;
  const id = "input-" + i;
  const noteId = "note-" + i;
  if (field.options) {
    group.append(element("legend", field.label));
    const controls = element("div");
    controls.className = "choices";
    for (const option of field.options) {
      const label = element("label");
      label.className = "choice";
      const radio = element("input");
      radio.type = "radio";
      radio.name = id;
      radio.value = option;
      radio.checked = responses[i] === option;
      radio.setAttribute("aria-describedby", noteId);
      radio.addEventListener("change", () => inputChange(i, option, true));
      label.append(radio, document.createTextNode(option));
      controls.append(label);
    }
    group.append(controls);
  } else {
    const label = element("label", field.label);
    label.htmlFor = id;
    label.className = "field-label";
    const input = element("input");
    input.type = "text";
    input.id = id;
    input.maxLength = 120;
    input.spellcheck = false;
    input.autocomplete = "off";
    input.setAttribute("aria-describedby", noteId);
    input.value = responses[i] || "";
    if (field.kind === "pairs") input.placeholder = "Example: (2, A), (5, B) or []";
    input.addEventListener("input", () => inputChange(i, input.value, false));
    group.append(label, input);
  }
  const note = element("p");
  note.id = noteId;
  note.className = "note";
  note.setAttribute("aria-live", "polite");
  group.append(note);
  return group;
}
function showStep(focus = false) {
  const state = pageState();
  const section = sections[sectionId];
  const total = section.steps.length;
  index = state.index;
  const done = index === total;
  el("section-label").textContent = section.name;
  el("step-count").textContent = done ? total + " of " + total + " complete" : "Step " + (index + 1) + " of " + total;
  el("progress").max = total;
  el("progress").value = state.checked.filter(Boolean).length;
  el("result").textContent = "";
  el("given").replaceChildren();
  el("fields").replaceChildren();
  if (done) {
    el("step-title").textContent = "Trace complete";
    el("prompt").textContent = "You completed the " + section.name + " trace. Review your steps or choose another algorithm above.";
    el("check").hidden = true;
    el("next").hidden = true;
    el("previous").hidden = false;
  } else {
    page = section.steps[index];
    responses = state.answers[index] ||= [];
    el("step-title").textContent = page.title;
    el("prompt").textContent = page.prompt;
    for (const [label, value] of page.given) {
      const pair = element("div");
      pair.append(element("dt", label), element("dd", value));
      el("given").append(pair);
    }
    page.fields.forEach((f,i) => el("fields").append(renderField(f, i)));
    if (state.checked[index]) page.fields.forEach((_,i) => checkField(i));
    updateActions();
  }
  if (focus) el("step-title").focus();
  save();
}
function loadSection(focus = false) {
  const hash = location.hash.slice(1);
  sectionId = Object.hasOwn(sections, hash) ? hash : "bfs";
  const section = sections[sectionId];
  const saved = memory[sectionId];
  if (!saved || !Number.isInteger(saved.index) || saved.index < 0 || saved.index > section.steps.length ||
      !Array.isArray(saved.answers) || !Array.isArray(saved.checked)) {
    memory[sectionId] = { index: 0, answers: [], checked: [] };
  }
  const directed = sectionId === "dijkstra";
  const edgeText = directed ? "A to B (3), A to C (3), B to D (6), B to E (5), C to B (2), D to E (4), E to F (2)." :
    "A–B, A–C, A–G, B–D, C–D, D–F, E–G.";
  const graphType = directed ? "Directed graph with edge weights" : "Undirected graph";
  el("graph").src = "../../../_static/images/cop3530/graph/" + (directed ? "dijkstra" : "bfs") + "_practice.png";
  el("graph").alt = graphType + ". " + edgeText;
  el("graph-type").textContent = graphType;
  el("edges").textContent = edgeText;
  el("rules").replaceChildren(...section.rules.map(rule => element("li", rule)));
  for (const link of document.querySelectorAll("nav a")) {
    if (link.hash === "#" + sectionId) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  showStep(focus);
}
el("practice-form").addEventListener("submit", e => {
  e.preventDefault();
  if (index === sections[sectionId].steps.length) return;
  if (!el("next").hidden) { el("next").click(); return; }
  const checks = page.fields.map((_, i) => checkField(i));
  const correct = checks.filter(Boolean).length;
  pageState().checked[index] = correct === checks.length;
  el("result").textContent = correct === checks.length ? "Step complete." : correct + " of " + checks.length + " correct. Use the hints and try again.";
  updateActions();
  el("progress").value = pageState().checked.filter(Boolean).length;
  if (correct === checks.length) el("next").focus();
  else el("group-" + checks.indexOf(false)).querySelector("input").focus();
  save();
});
el("next").addEventListener("click", () => { if (currentCorrect()) { pageState().index++; showStep(true); } });
el("previous").addEventListener("click", () => { if (index > 0) { pageState().index--; showStep(true); } });
window.addEventListener("hashchange", () => loadSection(true));
document.querySelector(".skip").addEventListener("click", e => { e.preventDefault(); el("step-title").focus(); });
loadSection();
