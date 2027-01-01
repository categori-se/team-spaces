// @ts-check

import assert from "node:assert/strict";
import test from "node:test";
import {JSDOM} from "jsdom";

const dom = new JSDOM("<!doctype html><html><body></body></html>", {
  pretendToBeVisual: true,
  url: "http://127.0.0.1:3000/app/project?id=project-one"
});

Object.assign(globalThis, {
  window: dom.window,
  document: dom.window.document,
  Node: dom.window.Node,
  Element: dom.window.Element,
  location: dom.window.location,
  history: dom.window.history,
  requestAnimationFrame: dom.window.requestAnimationFrame.bind(dom.window)
});

const {
  MAX_BULK_WORK_ITEM_SELECTION,
  projectPlanningViews,
  workItemTable,
  workPackageDetails
} = await import("../src/components/ui.js");

const project = {id: "project-one", name: "Launch"};
const longTitle = "Verify the entire customer migration and delivery checklist before the production release window opens";
const longPeriod = "Launch preparation and customer migration delivery window, January through March 2027";
const longAssignee = "Alexandra Montgomery — Customer delivery and implementation";
const longCustomValue = "All customer records and release evidence remain available for inspection";

function task(overrides = {}) {
  return {
    id: "task-one", projectId: project.id, projectName: project.name, title: longTitle,
    type: "task", status: "in-progress", priority: "high", periodName: longPeriod,
    assigneeId: "member-one", assigneeName: longAssignee, dueDate: "2027-03-01",
    effortPoints: 3, version: 2, customFields: {"release-note": longCustomValue}, ...overrides
  };
}

function clientWithPatch(patch = async (projectId, id, body) => ({projectId, id, ...body, version: body.version + 1})) {
  return {workItems: {patch}, savedViews: {create: async (payload) => payload}};
}

function change(select, value) {
  assert.ok(select);
  select.value = value;
  select.dispatchEvent(new window.Event("change", {bubbles: true}));
}

function renderProject(items, client = clientWithPatch()) {
  const view = projectPlanningViews(project, items, client);
  document.body.replaceChildren(view);
  return view;
}

function bulkForm(view) {
  const form = view.querySelector("form.bulk-work-editor");
  assert.ok(form);
  return form;
}

test("scoped task tables preserve full title and metadata without repeated project or time actions", () => {
  const item = task({id: "task/one", projectId: "project one"});
  const frame = workItemTable([item], {projectId: item.projectId});
  document.body.replaceChildren(frame);
  assert.ok(frame.classList.contains("work-table-frame"));
  assert.ok(frame.querySelector("table.work-table"));
  const title = frame.querySelector("a.work-table__title");
  assert.ok(title);
  assert.equal(title.textContent, longTitle);
  assert.equal(title.getAttribute("title"), longTitle);
  assert.equal(title.getAttribute("href"), "/app/project?id=project%20one#task%2Fone");
  assert.equal(frame.querySelector(".work-table__project"), null);
  assert.equal(frame.querySelector(".mini-links"), null);
  assert.equal(frame.querySelector("a[href^='/app/time']"), null);
  for (const [column, value] of [["period", longPeriod], ["assignee", longAssignee]]) {
    const metadata = frame.querySelector(`td[data-column='${column}'] .work-table__value`);
    assert.ok(metadata);
    assert.equal(metadata.textContent, value);
    assert.equal(metadata.getAttribute("title"), value);
  }
  const details = workPackageDetails([item]);
  assert.ok(details.textContent.includes(longPeriod));
  assert.ok(details.textContent.includes(longTitle));
  const recordTime = [...details.querySelectorAll("a")].find((link) => link.textContent === "Record time");
  assert.equal(recordTime?.getAttribute("href"), "/app/time?projectId=project%20one");
});

test("project links remain available for unknown table context and rows from another project", () => {
  const own = task();
  const other = task({id: "task-two", projectId: "other-project", projectName: "Another launch"});
  const unknownName = task({id: "task-three", projectId: "unknown-project", projectName: undefined});
  const unscoped = workItemTable([own]);
  const projectLink = unscoped.querySelector("a.work-table__project");
  assert.equal(projectLink?.textContent, project.name);
  assert.equal(projectLink?.getAttribute("href"), "/app/project?id=project-one");
  assert.equal(projectLink?.closest(".mini-links"), null);
  const scoped = workItemTable([own, other, unknownName], {projectId: project.id});
  const rows = [...scoped.querySelectorAll("tbody tr")];
  assert.equal(rows[0].querySelector(".work-table__project"), null);
  assert.equal(rows[1].querySelector("a.work-table__project")?.textContent, "Another launch");
  assert.equal(rows[1].querySelector("a.work-table__project")?.getAttribute("href"), "/app/project?id=other-project");
  assert.ok(rows[2].querySelector("a.work-table__project")?.textContent);
  assert.equal(rows[2].querySelector("a.work-table__project")?.getAttribute("href"), "/app/project?id=unknown-project");
});

test("configured columns retain native header and cell order, full custom values, and one project label", () => {
  const columns = ["period", "task", "custom:release-note", "project", "due"];
  const frame = workItemTable([task()], {
    selectedIds: new Set(), onSelectionChange: () => {}, capabilities: {work: {tableColumns: columns}}
  });
  for (const selector of ["colgroup col", "thead th", "tbody tr:first-child td"]) {
    assert.deepEqual([...frame.querySelectorAll(selector)].map((node) => node.getAttribute("data-column")), ["select", ...columns]);
  }
  for (const heading of frame.querySelectorAll("thead th")) assert.equal(heading.getAttribute("scope"), "col");
  assert.equal(frame.querySelector("td[data-column='task'] .work-table__project"), null);
  assert.equal(frame.querySelector("td[data-column='project']")?.textContent, project.name);
  const customValue = frame.querySelector("td[data-column='custom:release-note'] .work-table__value");
  assert.equal(customValue?.textContent, longCustomValue);
  assert.equal(customValue?.getAttribute("title"), longCustomValue);
  assert.equal(frame.querySelector("input[aria-label='Select visible tasks']")?.getAttribute("type"), "checkbox");
});

test("project planning passes project context and expands bulk controls only while tasks are selected", () => {
  const view = renderProject([task()]);
  let form = bulkForm(view);
  assert.equal(view.querySelector(".work-table__project"), null);
  assert.equal(view.querySelector(".work-table__title")?.textContent, longTitle);
  assert.equal(view.querySelector("td[data-column='period'] .work-table__value")?.textContent, longPeriod);
  assert.equal(form.getAttribute("data-has-selection"), "false");
  assert.equal(form.querySelector(".bulk-work-editor__summary strong")?.textContent, "0 selected");
  for (const selector of [".bulk-work-editor__field", ".bulk-work-editor__value", ".bulk-work-editor__actions"]) {
    assert.ok(form.querySelector(selector), `bulk control ${selector} remains available to expand`);
  }
  const result = form.querySelector(".bulk-work-editor__result");
  assert.equal(result?.getAttribute("role"), "status");
  assert.equal(result?.getAttribute("aria-live"), "polite");
  assert.equal(form.querySelector("button[type='submit']")?.disabled, true);
  view.querySelector("tbody input.work-select__checkbox").click();
  assert.equal(form.getAttribute("data-has-selection"), "true");
  assert.equal(form.querySelector(".bulk-work-editor__summary strong")?.textContent, "1 selected");
  change(form.querySelector("select[name='bulkField']"), "priority");
  change(form.querySelector("select[name='bulkValue']"), "low");
  assert.equal(form.querySelector("button[type='submit']")?.disabled, false);
  [...form.querySelectorAll("button")].find((button) => button.textContent === "Clear selection").click();
  form = bulkForm(view);
  assert.equal(form.getAttribute("data-has-selection"), "false");
  assert.equal(form.querySelector(".bulk-work-editor__summary strong")?.textContent, "0 selected");
  assert.equal(view.querySelector("tbody input.work-select__checkbox")?.checked, false);
  assert.equal(form.querySelector("button[type='submit']")?.disabled, true);
});

test("select all stays bounded at 25 and clear resets selection after the planning view rerenders", () => {
  const items = Array.from({length: MAX_BULK_WORK_ITEM_SELECTION + 1}, (_, index) => task({id: `task-${index}`, title: `Task ${index}`}));
  const view = renderProject(items);
  const header = view.querySelector("thead input.work-select__checkbox");
  header.click();
  assert.equal(view.querySelectorAll("tbody input.work-select__checkbox:checked").length, 25);
  assert.equal(view.querySelectorAll("tbody input.work-select__checkbox:disabled").length, 1);
  assert.equal(header.indeterminate, true);
  const form = bulkForm(view);
  assert.equal(form.getAttribute("data-has-selection"), "true");
  assert.match(form.querySelector(".bulk-work-editor__result")?.textContent ?? "", /limited to 25 tasks/);
  [...form.querySelectorAll("button")].find((button) => button.textContent === "Clear selection").click();
  assert.equal(view.querySelectorAll("tbody input.work-select__checkbox:checked").length, 0);
  assert.equal(view.querySelectorAll("tbody input.work-select__checkbox:disabled").length, 0);
  assert.equal(bulkForm(view).getAttribute("data-has-selection"), "false");
});

test("filtering drops hidden selections and returns the bulk editor to its compact state", () => {
  const view = renderProject([task({id: "first", title: "First task"}), task({id: "second", title: "Second task"})]);
  view.querySelector("tbody input.work-select__checkbox").click();
  const search = view.querySelector("input[name='search']");
  search.value = "Second";
  search.dispatchEvent(new window.Event("input", {bubbles: true}));
  assert.equal(view.querySelectorAll(".work-table tbody tr").length, 1);
  assert.equal(view.querySelector(".work-table__title")?.textContent, "Second task");
  assert.equal(view.querySelectorAll("tbody input.work-select__checkbox:checked").length, 0);
  assert.equal(bulkForm(view).getAttribute("data-has-selection"), "false");
  assert.equal(bulkForm(view).querySelector(".bulk-work-editor__summary strong")?.textContent, "0 selected");
});

test("partial bulk failures preserve failed selection and live error details after the table rerenders", async () => {
  const calls = [];
  const items = [task({id: "success", title: "Successful task", version: 3}), task({id: "failure", title: "Failed task", version: 7})];
  const client = clientWithPatch(async (projectId, id, body) => {
    calls.push({projectId, id, body});
    if (id === "failure") throw new Error("Version conflict");
    return {id, projectId, ...body, version: body.version + 1};
  });
  const view = renderProject(items, client);
  view.querySelector("thead input.work-select__checkbox").click();
  let form = bulkForm(view);
  change(form.querySelector("select[name='bulkField']"), "priority");
  change(form.querySelector("select[name='bulkValue']"), "low");
  form.dispatchEvent(new window.Event("submit", {bubbles: true, cancelable: true}));
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.deepEqual(calls, [
    {projectId: project.id, id: "success", body: {priority: "low", version: 3}},
    {projectId: project.id, id: "failure", body: {priority: "low", version: 7}}
  ]);
  form = bulkForm(view);
  assert.equal(form.getAttribute("data-has-selection"), "true");
  assert.equal(form.querySelector(".bulk-work-editor__summary strong")?.textContent, "1 selected");
  assert.equal(view.querySelector("input[aria-label='Select Successful task']")?.checked, false);
  assert.equal(view.querySelector("input[aria-label='Select Failed task']")?.checked, true);
  const result = form.querySelector(".bulk-work-editor__result");
  assert.equal(result?.getAttribute("role"), "status");
  assert.equal(result?.getAttribute("aria-live"), "polite");
  assert.match(result?.textContent ?? "", /Updated 1; 1 failed and remain selected/);
  assert.match(result?.textContent ?? "", /Failed task: Version conflict/);
});
