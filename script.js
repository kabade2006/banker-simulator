// BANKERSIM — shared JavaScript for all separate pages

const STORAGE_KEY = "bankersim-latest-result";

const exampleData = {
  allocation: [
    [0, 1, 0],
    [2, 0, 0],
    [3, 0, 2],
    [2, 1, 1],
    [0, 0, 2]
  ],

  maximum: [
    [7, 5, 3],
    [3, 2, 2],
    [9, 0, 2],
    [2, 2, 2],
    [4, 3, 3]
  ],

  available: [3, 3, 2]
};

const $ = id => document.getElementById(id);

const processCountInput = $("processCount");
const resourceCountInput = $("resourceCount");

// CREATE EDITABLE MATRIX TABLES

function createMatrixTable(table, matrix, name) {
  if (!table || !matrix.length) return;

  let html = "<thead><tr><th>Process</th>";

  for (let j = 0; j < matrix[0].length; j++) {
    html += `<th>R${j}</th>`;
  }

  html += "</tr></thead><tbody>";

  matrix.forEach((row, i) => {
    html += `<tr><td>P${i}</td>`;

    row.forEach((value, j) => {
      html += `
        <td>
          <input
            class="matrix-input"
            type="number"
            min="0"
            step="1"
            value="${value}"
            data-matrix="${name}"
            data-row="${i}"
            data-col="${j}"
            aria-label="${name} P${i} R${j}"
          >
        </td>
      `;
    });

    html += "</tr>";
  });

  table.innerHTML = html + "</tbody>";
}

// CREATE AVAILABLE VECTOR

function createAvailableTable(values) {
  const table = $("availableTable");

  if (!table) return;

  let html = "<thead><tr><th>Resource</th>";

  values.forEach((_, i) => {
    html += `<th>R${i}</th>`;
  });

  html += "</tr></thead><tbody><tr><td>Available</td>";

  values.forEach((value, i) => {
    html += `
      <td>
        <input
          class="matrix-input vector-input"
          type="number"
          min="0"
          step="1"
          value="${value}"
          data-available="${i}"
          aria-label="Available R${i}"
        >
      </td>
    `;
  });

  table.innerHTML = html + "</tr></tbody>";
}

// BUILD ALL TABLES

function buildTables(allocation, maximum, available) {
  createMatrixTable(
    $("allocationTable"),
    allocation,
    "allocation"
  );

  createMatrixTable(
    $("maximumTable"),
    maximum,
    "maximum"
  );

  createAvailableTable(available);
}

// READ MATRIX VALUES

function readMatrix(name, processCount, resourceCount) {
  const matrix = [];

  for (let i = 0; i < processCount; i++) {
    const row = [];

    for (let j = 0; j < resourceCount; j++) {
      const input = document.querySelector(
        `[data-matrix="${name}"][data-row="${i}"][data-col="${j}"]`
      );

      if (!input || input.value.trim() === "") {
        throw new Error("Please fill in all matrix values.");
      }

      const value = Number(input.value);

      if (!Number.isSafeInteger(value) || value < 0) {
        throw new Error("Enter only non-negative whole numbers.");
      }

      row.push(value);
    }

    matrix.push(row);
  }

  return matrix;
}

// READ AVAILABLE VALUES

function readAvailable(resourceCount) {
  const available = [];

  for (let j = 0; j < resourceCount; j++) {
    const input = document.querySelector(
      `[data-available="${j}"]`
    );

    if (!input || input.value.trim() === "") {
      throw new Error("Please fill in all Available values.");
    }

    const value = Number(input.value);

    if (!Number.isSafeInteger(value) || value < 0) {
      throw new Error(
        "Available values must be non-negative whole numbers."
      );
    }

    available.push(value);
  }

  return available;
}

// VALIDATE INPUTS

function getInputData() {
  const processCount = Number(processCountInput.value);
  const resourceCount = Number(resourceCountInput.value);

  if (
    !Number.isInteger(processCount) ||
    processCount < 1 ||
    processCount > 10
  ) {
    throw new Error("Enter between 1 and 10 processes.");
  }

  if (
    !Number.isInteger(resourceCount) ||
    resourceCount < 1 ||
    resourceCount > 8
  ) {
    throw new Error("Enter between 1 and 8 resource types.");
  }

  const allocation = readMatrix(
    "allocation",
    processCount,
    resourceCount
  );

  const maximum = readMatrix(
    "maximum",
    processCount,
    resourceCount
  );

  const available = readAvailable(resourceCount);

  // Maximum must be greater than or equal to Allocation

  for (let i = 0; i < processCount; i++) {
    for (let j = 0; j < resourceCount; j++) {
      if (maximum[i][j] < allocation[i][j]) {
        throw new Error(
          `Maximum cannot be less than Allocation for P${i}, R${j}.`
        );
      }
    }
  }

  return {
    processCount,
    resourceCount,
    allocation,
    maximum,
    available
  };
}

// CALCULATE NEED MATRIX
// Need = Maximum - Allocation

function calculateNeed(maximum, allocation) {
  return maximum.map((row, i) =>
    row.map((value, j) => value - allocation[i][j])
  );
}

// BANKER'S SAFETY ALGORITHM

function runBankersAlgorithm(data) {
  const {
    processCount,
    allocation,
    maximum,
    available
  } = data;

  const need = calculateNeed(maximum, allocation);

  // Work = Available

  const work = [...available];

  // Initially all processes are unfinished

  const finish = Array(processCount).fill(false);

  const safeSequence = [];
  const trace = [];

  let progress = true;

  while (
    safeSequence.length < processCount &&
    progress
  ) {
    progress = false;

    for (let i = 0; i < processCount; i++) {

      if (finish[i]) {
        continue;
      }

      // Check whether Need[i] <= Work

      const canExecute = need[i].every(
        (value, j) => value <= work[j]
      );

      if (canExecute) {

        const workBefore = [...work];

        // Release allocated resources

        for (let j = 0; j < work.length; j++) {
          work[j] += allocation[i][j];
        }

        const workAfter = [...work];

        finish[i] = true;

        safeSequence.push(i);

        trace.push({
          step: trace.length + 1,
          process: i,
          workBefore,
          need: [...need[i]],
          released: [...allocation[i]],
          workAfter
        });

        progress = true;
      }
    }
  }

  const isSafe = finish.every(value => value === true);

  return {
    isSafe,
    need,
    safeSequence,
    trace,
    unfinished: finish
      .map((done, i) => done ? null : i)
      .filter(i => i !== null)
  };
}

// CREATE REPORT

function createReport(data, result) {
  let report = "BANKERSIM - SAFETY ANALYSIS REPORT\n";
  report += "====================================\n\n";

  report += "Number of Processes: " + data.processCount + "\n";
  report += "Number of Resources: " + data.resourceCount + "\n\n";

  report += "ALLOCATION MATRIX\n";

  data.allocation.forEach((row, i) => {
    report += `P${i}: ${row.join("  ")}\n`;
  });

  report += "\nMAXIMUM MATRIX\n";

  data.maximum.forEach((row, i) => {
    report += `P${i}: ${row.join("  ")}\n`;
  });

  report += "\nAVAILABLE VECTOR\n";
  report += data.available.join("  ") + "\n";

  report += "\nNEED MATRIX\n";

  result.need.forEach((row, i) => {
    report += `P${i}: ${row.join("  ")}\n`;
  });

  report += "\nSYSTEM STATUS: ";
  report += result.isSafe ? "SAFE\n" : "UNSAFE\n";

  report += "\nSAFE SEQUENCE: ";

  report += result.safeSequence.length
    ? result.safeSequence.map(i => "P" + i).join(" -> ")
    : "No process completed";

  if (!result.isSafe) {
    report += "\nUnfinished Processes: ";
    report += result.unfinished.map(i => "P" + i).join(", ");
  }

  report += "\n\nEXECUTION TRACE\n";

  result.trace.forEach(item => {
    report += `Step ${item.step}: P${item.process}\n`;
    report += `Work Before: ${item.workBefore.join(", ")}\n`;
    report += `Need: ${item.need.join(", ")}\n`;
    report += `Allocation Released: ${item.released.join(", ")}\n`;
    report += `Work After: ${item.workAfter.join(", ")}\n\n`;
  });

  return report;
}

// CLEAR PREVIOUS RESULT

function clearStoredResult() {
  localStorage.removeItem(STORAGE_KEY);
}

// SHOW MESSAGE

function showMessage(message, success = false) {
  const element = $("inputMessage");

  if (!element) return;

  element.textContent = message;

  element.style.color = success
    ? "var(--safe)"
    : "var(--unsafe)";
}

// SIMULATOR PAGE

function initSimulator() {
  if (!processCountInput || !resourceCountInput) {
    return;
  }

  buildTables(
    exampleData.allocation,
    exampleData.maximum,
    exampleData.available
  );

  // UPDATE TABLE DIMENSIONS

  $("updateDimensions").addEventListener("click", () => {
    try {
      const processCount = Number(processCountInput.value);
      const resourceCount = Number(resourceCountInput.value);

      if (
        !Number.isInteger(processCount) ||
        processCount < 1 ||
        processCount > 10
      ) {
        throw new Error("Processes must be between 1 and 10.");
      }

      if (
        !Number.isInteger(resourceCount) ||
        resourceCount < 1 ||
        resourceCount > 8
      ) {
        throw new Error("Resources must be between 1 and 8.");
      }

      const allocation = Array.from(
        { length: processCount },
        () => Array(resourceCount).fill(0)
      );

      const maximum = Array.from(
        { length: processCount },
        () => Array(resourceCount).fill(0)
      );

      const available = Array(resourceCount).fill(0);

      buildTables(allocation, maximum, available);

      clearStoredResult();

      showMessage(
        "Tables updated. Enter your resource values.",
        true
      );

    } catch (error) {
      showMessage(error.message);
    }
  });

  // LOAD EXAMPLE

  $("exampleButton").addEventListener("click", () => {
    processCountInput.value = exampleData.allocation.length;
    resourceCountInput.value = exampleData.available.length;

    buildTables(
      exampleData.allocation,
      exampleData.maximum,
      exampleData.available
    );

    clearStoredResult();

    showMessage(
      "Example loaded. Click Run Safety Algorithm to check the result.",
      true
    );
  });

  // RESET

  $("resetButton").addEventListener("click", () => {
    processCountInput.value = exampleData.allocation.length;
    resourceCountInput.value = exampleData.available.length;

    buildTables(
      exampleData.allocation,
      exampleData.maximum,
      exampleData.available
    );

    clearStoredResult();

    showMessage(
      "Values reset to the default example.",
      true
    );
  });

  // RUN ALGORITHM

  $("runButton").addEventListener("click", () => {
    try {
      const data = getInputData();

      const result = runBankersAlgorithm(data);

      const payload = {
        data,
        result,
        report: createReport(data, result)
      };

      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(payload)
      );

      showMessage(
        "Analysis complete. Open Results or Execution Trace from the navigation.",
        true
      );

    } catch (error) {
      showMessage(error.message);
    }
  });
}

// DISPLAY NEED MATRIX

function renderNeed(need) {
  const table = $("needTable");

  if (!table) return;

  let html = "<thead><tr><th>Process</th>";

  for (let j = 0; j < need[0].length; j++) {
    html += `<th>R${j}</th>`;
  }

  html += "</tr></thead><tbody>";

  need.forEach((row, i) => {
    html += `<tr><td>P${i}</td>`;

    row.forEach(value => {
      html += `<td>${value}</td>`;
    });

    html += "</tr>";
  });

  table.innerHTML = html + "</tbody>";
}

// DISPLAY RESULTS PAGE

function renderResults() {
  const card = $("resultCard");

  if (!card) return;

  const saved = localStorage.getItem(STORAGE_KEY);

  if (!saved) return;

  const { result } = JSON.parse(saved);

  card.className = "result-card " +
    (result.isSafe ? "safe" : "unsafe");

  $("resultStatus").textContent = result.isSafe
    ? "SAFE STATE"
    : "UNSAFE STATE";

  $("resultDescription").textContent = result.isSafe
    ? "The system is in a safe state. All processes can complete in the generated safe sequence."
    : "The system could not find a complete safe sequence. Unfinished processes: " +
      result.unfinished.map(i => "P" + i).join(", ");

  renderNeed(result.need);

  const sequence = $("safeSequence");

  let html = result.safeSequence.map((process, index) => {
    return `
      <span class="sequence-item">P${process}</span>
      ${
        index < result.safeSequence.length - 1
          ? '<span class="sequence-arrow">→</span>'
          : ""
      }
    `;
  }).join("");

  if (result.safeSequence.length === 0) {
    html = `
      <span class="muted">
        No process could complete with the current Available resources.
      </span>
    `;
  }

  if (!result.isSafe && result.safeSequence.length) {
    html += '<span class="muted">(Incomplete sequence)</span>';
  }

  sequence.innerHTML = html;
}

// DISPLAY EXECUTION TRACE

function renderTrace() {
  const table = $("traceTable");

  if (!table) return;

  const saved = localStorage.getItem(STORAGE_KEY);

  if (!saved) return;

  const { result } = JSON.parse(saved);

  let html = `
    <thead>
      <tr>
        <th>Step</th>
        <th>Process</th>
        <th>Work Before</th>
        <th>Need</th>
        <th>Allocation Released</th>
        <th>Work After</th>
      </tr>
    </thead>
    <tbody>
  `;

  if (result.trace.length === 0) {
    html += `
      <tr>
        <td colspan="6" class="empty-cell">
          No process could execute.
        </td>
      </tr>
    `;
  }

  result.trace.forEach(item => {
    html += `
      <tr>
        <td>${item.step}</td>
        <td>P${item.process}</td>
        <td>${item.workBefore.join(", ")}</td>
        <td>${item.need.join(", ")}</td>
        <td>${item.released.join(", ")}</td>
        <td>${item.workAfter.join(", ")}</td>
      </tr>
    `;
  });

  table.innerHTML = html + "</tbody>";

  // DOWNLOAD REPORT

  $("downloadButton").addEventListener("click", () => {
    const current = JSON.parse(
      localStorage.getItem(STORAGE_KEY)
    );

    const blob = new Blob(
      [current.report],
      { type: "text/plain" }
    );

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = url;
    link.download = "BankerSim-Report.txt";

    document.body.appendChild(link);

    link.click();

    link.remove();

    URL.revokeObjectURL(url);
  });
}

// INITIAL WEBSITE LOAD

document.addEventListener("DOMContentLoaded", () => {

  // Highlight current navigation page

  document.querySelectorAll(".nav-links a").forEach(link => {
    const current =
      location.pathname.split("/").pop() || "index.html";

    if (link.getAttribute("href") === current) {
      link.classList.add("active");
    }
  });

  initSimulator();

  renderResults();

  renderTrace();

  const traceMessage = $("traceMessage");

  if (
    traceMessage &&
    !localStorage.getItem(STORAGE_KEY)
  ) {
    traceMessage.textContent =
      "No saved simulation yet. Run the algorithm on the Simulator page first.";
  }
});