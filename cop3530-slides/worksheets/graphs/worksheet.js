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
const formatOrder = vertices => [...vertices].join(" → ") || "None yet";
const pairs = queue => list(queue.map(([d, v]) => "(" + d + ", " + v + ")"));
const choice = (label, options, key, hint, success) => ({ label, options, key, hint, success });
const typed = (label, key, hint, kind = "vertices", success = "Correct.") => ({ label, key, hint, kind, success });
const stackHint = "Remove the rightmost entry. Keep the remaining entries, then append each newly pushed neighbor in A–Z order.";

function bfsSteps() {
  const queue = [];
  const discovered = new Set();
  const visitOrder = [];
  function queueState(label) {
    return [
      [label, list(queue)],
      ["Discovered (enqueue order)", formatOrder(discovered)],
      ["BFS visit order", formatOrder(visitOrder)]
    ];
  }
  function enqueue(vertex) {
    discovered.add(vertex);
    queue.push(vertex);
  }
  const startState = queueState("Queue before (front on left)");
  enqueue("A");
  const steps = [{
    title: "Enqueue A", prompt: "Start with an empty queue. Enqueue A and mark it discovered. A waits for its first visit at the front of the queue.",
    given: startState, after: queueState("Queue after"),
    fields: [typed("What does the queue look like after you enqueue A?", queue.join(""),
      "Only the starting vertex joins the queue in this step.", "vertices",
      "Correct. The queue is [A]. A is discovered. You will visit it when you dequeue it.")]
  }];

  while (queue.length) {
    const beforeDequeue = queueState("Queue before (front on left)");
    const current = queue.shift();
    visitOrder.push(current);
    steps.push({
      title: "Dequeue the front vertex",
      prompt: "The queue is nonempty, so begin the next loop iteration. Dequeue the front vertex and record it in the visit order. Then check its neighbors.",
      given: beforeDequeue, after: queueState("Queue after"),
      fields: [
        typed("Which vertex do you dequeue?", current, "Read the leftmost vertex in the queue."),
        typed("What is the queue immediately after the dequeue? Enter [] if it is empty.", queue.join(""),
          "Remove only the front vertex. Keep the other vertices in order.", "vertices",
          "Correct. The queue is " + list(queue) + ". Add " + current + " to the visit order. Now check its neighbors.")
      ]
    });
    for (const neighbor of neighbors[current]) {
      const beforeCheck = queueState("Queue before (front on left)");
      const isNew = !discovered.has(neighbor);
      const enqueueLabel = "Enqueue " + neighbor;
      const skipLabel = "Skip " + neighbor;
      const skipHint = queue.includes(neighbor)
        ? neighbor + " was discovered earlier and is still in the queue. Enqueue it only once."
        : neighbor + " was already discovered and visited. A visited vertex stays marked discovered.";
      const decision = choice("What should you do with " + neighbor + "?", [enqueueLabel, skipLabel], isNew ? enqueueLabel : skipLabel,
        isNew ? "Look for " + neighbor + " in the discovered list. What should happen when you find a new vertex?" : skipHint,
        isNew ? "Correct. Mark " + neighbor + " discovered and enqueue it." : "Correct. " + neighbor + " was discovered earlier.");
      if (isNew) enqueue(neighbor);
      const after = list(queue);
      steps.push({
        title: "Check " + neighbor + " while processing " + current,
        prompt: "Check the neighbors of " + current + " in alphabetical order (" + neighbors[current].join(", ") + ").",
        given: beforeCheck, after: queueState("Queue after"),
        fields: [decision, typed("What does the queue look like after checking " + neighbor + "? Enter [] if it is empty.", queue.join(""),
          isNew ? "Keep the waiting vertices in order. Add the newly discovered vertex at the back." :
            "Skipping an already discovered vertex leaves the queue as it was.", "vertices",
          "Correct. The queue is " + after + ".")]
      });
    }
  }
  steps.push({
    title: "Check the loop condition", prompt: "You have checked the final neighbor. Look at the queue before starting another iteration.",
    given: queueState("Final queue"),
    fields: [
      choice("What happens next?", ["Dequeue another vertex", "End the traversal"], "End the traversal",
        "The loop can begin another iteration only if a vertex is waiting in the queue.", "Correct. The queue is empty and the traversal ends."),
      choice("Which vertex came off the queue first?", ["G", "D"], "G",
        "Read the BFS visit order from left to right. Each entry is a vertex that came off the front.", "Correct. G joined when processing A, before B discovered D.")
    ]
  });
  return steps;
}

function dfsSteps() {
  const visited = new Set();
  const pending = ["A"];
  function stackState(label) {
    return [[label, list(pending)], ["DFS visit order", formatOrder(visited)]];
  }
  const steps = [{
    title: "Read the stack", prompt: "Start with A on the stack. Pop A, mark it visited, then push B, C, and G in that order. They are waiting on the stack.",
    fields: [
      choice("Which vertex comes off next?", ["B", "C", "G"], "G", "The stack top is on the right. Which vertex was pushed last?", "Correct. G was the last vertex pushed."),
      typed("Stack after visiting that vertex and pushing its unvisited neighbors", "BCE", stackHint, "vertices", "Correct. B and C stay on the stack, and E joins at the top.")
    ]
  }];
  let popCount = 0;
  while (pending.length) {
    popCount++;
    const before = stackState("Stack before");
    const vertex = pending.pop();
    const skip = visited.has(vertex);
    const pushed = [];
    if (!skip) {
      visited.add(vertex);
      for (const v of neighbors[vertex]) {
        if (visited.has(v)) continue;
        pending.push(v);
        pushed.push(v);
      }
    }
    if (popCount === 1) steps[0].given = stackState("Stack before");
    if (popCount === 2) steps[0].after = stackState("Stack after");
    if (popCount < 3) continue;
    steps.push({
      title: "Stack pop " + popCount, prompt: "Use the graph and the state shown below. Enter a dash or [] for an empty answer.",
      given: before, after: stackState("Stack after"),
      fields: [
        typed("Which vertex pops from the top?", vertex, "The top is the rightmost entry in the starting stack."),
        choice("What happens to this vertex?", ["Visit", "Skip"], skip ? "Skip" : "Visit",
          "Check whether the popped vertex already appears in the DFS visit order.", skip ? "Correct. Its first pop already visited it." : "Correct. This is its first visit."),
        typed("Which neighbors get pushed?", pushed.join(""), skip ? "A skipped pop never pushes a neighbor." :
          "Scan the neighbors alphabetically. Push every unvisited neighbor, even if a copy is waiting on the stack."),
        typed("Stack after this step", pending.join(""), stackHint),
        typed("Which vertices have been visited after this pop? List them in any order.", [...visited].sort().join(""), "Keep the earlier visits and add the popped vertex if this is its first visit.", "set")
      ]
    });
  }
  steps.push({ title: "Check your trace", prompt: "Use the completed DFS visit order below.", given: stackState("Final stack"), fields: [
    choice("Does pushing B onto the stack immediately add it to the DFS visit order?", ["Yes", "No"], "No", "A push puts B on the stack. Which operation actually marks a vertex visited?", "Correct. B is still waiting for its first pop."),
    choice("What happens on the second pop of B?", ["Visit B", "Skip B"], "Skip B", "Check whether B already appears in the DFS visit order.", "Correct. B appears once because its second pop is skipped.")
  ] });
  return steps;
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
  bfs: {
    name: "Breadth-first search", revision: 3,
    rules: [
      "Mark the starting vertex as discovered and enqueue it.",
      "While the queue is nonempty, dequeue the front vertex. Visit it by recording it in the visit order, then check its neighbors.",
      "For each undiscovered neighbor, mark it discovered and enqueue it at the back. Skip any neighbor already discovered.",
      "A FIFO queue visits vertices in the same order they were discovered, one layer at a time.",
      "Stop when the queue is empty. Every vertex reachable from the start has now been visited."
    ],
    steps: bfsSteps()
  },
  dfs: { name: "Depth-first search", revision: 2, rules: ["This stack implementation adds a vertex to the DFS visit order on its first pop.", "Pop from the right. Skip a vertex already in the traversal order. Otherwise, visit it and push its unvisited neighbors in A–Z order."], steps: dfsSteps() },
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
function displayState(entries) {
  el("given").replaceChildren(...entries.map(([label, value]) => {
    const pair = element("div");
    pair.append(element("dt", label), element("dd", value));
    return pair;
  }));
}
function updateActions() {
  const ready = currentCorrect() && pageState().checked[index];
  displayState(ready && page.after ? page.after : page.given);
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
    if (sectionId === "bfs" || sectionId === "dfs") displayState(section.steps[total - 1].given);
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
  const revision = section.revision || 1;
  // Only the final review fields changed between these versions.
  if (saved && Array.isArray(saved.answers) &&
      ((sectionId === "bfs" && saved.revision === 2) || (sectionId === "dfs" && (saved.revision || 1) === 1))) {
    const last = section.steps.length - 1;
    const old = saved.answers[last];
    if (Array.isArray(old)) saved.answers[last] = sectionId === "bfs" ? [old[0], old[3]] : old.slice(1);
    saved.revision = revision;
  }
  if (!saved || (saved.revision || 1) !== revision || !Number.isInteger(saved.index) || saved.index < 0 || saved.index > section.steps.length ||
      !Array.isArray(saved.answers) || !Array.isArray(saved.checked)) {
    memory[sectionId] = { revision, index: 0, answers: [], checked: [] };
  }
  const directed = sectionId === "dijkstra";
  const edgeText = directed ? "A to B (3), A to C (3), B to D (6), B to E (5), C to B (2), D to E (4), E to F (2)." :
    "A–B, A–C, A–G, B–D, C–D, D–F, E–G.";
  const graphType = directed ? "Directed graph with edge weights" : "Undirected graph";
  el("graph").src = "../../../_static/images/cop3530/graph/" + (directed ? "dijkstra" : "bfs") + "_practice.png";
  el("graph").alt = graphType + ". " + edgeText;
  el("graph-type").textContent = sectionId === "bfs" ? "Undirected graph. For this exercise, check neighbors in A–Z order. A different neighbor order can change the order within a layer." : graphType;
  el("rules-title").textContent = sectionId === "bfs" ? "General BFS rules" : "Trace rules";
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
