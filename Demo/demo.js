"use strict";

function captureChromeNavigation() {
  const nav = performance.getEntriesByType("navigation")[0];
  if (!nav || !nav.loadEventEnd) throw new Error("Wait for the page to finish loading.");
  const elapsed = (start, end) => Math.round(end - start);
  return JSON.stringify({
    version: 1,
    navigationType: nav.type,
    firstByte: elapsed(nav.startTime, nav.responseStart),
    responseDownload: elapsed(nav.responseStart, nav.responseEnd),
    domInteractive: elapsed(nav.startTime, nav.domInteractive),
    documentLoad: elapsed(nav.startTime, nav.loadEventEnd),
  }, null, 2);
}

const metrics = [
  ["firstByte", "First byte from navigation start"],
  ["responseDownload", "Document response download"],
  ["domInteractive", "DOM interactive"],
  ["documentLoad", "Load event finished"],
];
const navTypes = ["navigate", "reload", "back_forward", "prerender"];
const baselineInput = document.querySelector("#baseline");
const candidateInput = document.querySelector("#candidate");
const notice = document.querySelector("#notice");
const table = document.querySelector("#result");
const rows = table.querySelector("tbody");

document.querySelector("#collector").textContent = "copy((" + captureChromeNavigation.toString() + ")())";

function snapshot(input) {
  const label = input.labels[0].firstChild.textContent.trim();
  let value;
  try {
    value = JSON.parse(input.value);
  } catch {
    throw new Error(label + " must contain valid JSON.");
  }
  const fieldsValid = value && metrics.every(([key]) => Number.isSafeInteger(value[key]) && value[key] >= 0);
  if (!fieldsValid || value.version !== 1 || !navTypes.includes(value.navigationType)) {
    throw new Error(label + " must be produced by the timing capture snippet.");
  }
  return value;
}

function addMetric(label, baseline, candidate) {
  const row = rows.insertRow();
  const head = document.createElement("th");
  head.scope = "row";
  head.textContent = label;
  row.append(head);
  const change = candidate - baseline;
  for (const value of [baseline, candidate, change > 0 ? "+" + change : change]) {
    row.insertCell().textContent = value;
  }
}

function compare(event) {
  event.preventDefault();
  table.hidden = true;
  rows.replaceChildren();
  try {
    const baseline = snapshot(baselineInput);
    const candidate = snapshot(candidateInput);
    for (const [key, label] of metrics) addMetric(label, baseline[key], candidate[key]);
    notice.textContent = baseline.navigationType === candidate.navigationType
      ? "Positive changes indicate a longer duration in the candidate."
      : "Navigation type differs. Capture both runs using the same navigation method for a fair comparison.";
    table.hidden = false;
  } catch (error) {
    notice.textContent = error.message;
  }
}

document.querySelector("#comparison").addEventListener("submit", compare);
document.querySelector("#example").addEventListener("click", () => {
  const sample = {version:1,navigationType:"navigate",firstByte:220,responseDownload:46,domInteractive:530,documentLoad:715};
  baselineInput.value = JSON.stringify(sample,null,2);
  candidateInput.value = JSON.stringify({...sample,firstByte:282,responseDownload:39,domInteractive:675,documentLoad:906},null,2);
  document.querySelector("#comparison").requestSubmit();
});
