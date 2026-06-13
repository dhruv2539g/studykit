const storageKey = "studykit-v1";

const defaultState = {
  theme: "light",
  courses: [
    { subject: "Mathematics", credits: 4, grade: 9 },
    { subject: "Computer Science", credits: 4, grade: 9 },
    { subject: "Physics", credits: 3, grade: 8 }
  ],
  values: {},
  notes: ""
};

let state = loadState();

const $ = (selector) => document.querySelector(selector);

function loadState() {
  try {
    return { ...defaultState, ...JSON.parse(localStorage.getItem(storageKey) || "{}") };
  } catch {
    return { ...defaultState };
  }
}

function saveState() {
  localStorage.setItem(storageKey, JSON.stringify(state));
}

function numberValue(id, fallback = 0) {
  const value = parseFloat($(id).value);
  return Number.isFinite(value) ? value : fallback;
}

function setSavedValue(id, value) {
  state.values[id] = value;
  saveState();
}

function hydrateInputs() {
  Object.entries(state.values || {}).forEach(([id, value]) => {
    const input = document.getElementById(id);
    if (input) input.value = value;
  });
  $("#notesBox").value = state.notes || "";
}

function applyTheme() {
  document.documentElement.dataset.theme = state.theme === "dark" ? "dark" : "light";
}

function renderCourses() {
  const rows = $("#courseRows");
  rows.innerHTML = "";
  state.courses.forEach((course, index) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><input aria-label="Subject ${index + 1}" value="${escapeHtml(course.subject)}" data-field="subject" data-index="${index}"></td>
      <td><input aria-label="Credits ${index + 1}" type="number" min="0" step="0.5" value="${course.credits}" data-field="credits" data-index="${index}"></td>
      <td><input aria-label="Grade point ${index + 1}" type="number" min="0" max="10" step="0.1" value="${course.grade}" data-field="grade" data-index="${index}"></td>
      <td><button class="icon-button remove-row" type="button" aria-label="Remove subject ${index + 1}" title="Remove subject" data-remove="${index}">×</button></td>
    `;
    rows.appendChild(tr);
  });
  calculateGpa();
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function calculateGpa() {
  const totals = state.courses.reduce((acc, course) => {
    const credits = parseFloat(course.credits) || 0;
    const grade = parseFloat(course.grade) || 0;
    acc.credits += credits;
    acc.points += credits * grade;
    return acc;
  }, { credits: 0, points: 0 });
  const gpa = totals.credits ? totals.points / totals.credits : 0;
  $("#totalCredits").textContent = totals.credits.toFixed(totals.credits % 1 ? 1 : 0);
  $("#gpaResult").textContent = gpa.toFixed(2);
  $("#currentGpa").value = gpa ? gpa.toFixed(2) : ($("#currentGpa").value || "");
  state.values.currentGpa = $("#currentGpa").value;
  saveState();
  calculateCgpa();
}

function calculateCgpa() {
  const previous = numberValue("#previousCgpa");
  const semesters = numberValue("#semesterCount");
  const current = numberValue("#currentGpa");
  const cgpa = semesters > 0 ? ((previous * semesters) + current) / (semesters + 1) : current;
  const safeCgpa = Math.max(0, Math.min(10, cgpa || 0));
  $("#cgpaResult").textContent = safeCgpa.toFixed(2);
  $("#savedCgpa").textContent = safeCgpa.toFixed(2);
}

function calculateAttendance() {
  const attended = numberValue("#classesAttended");
  const total = numberValue("#totalClasses");
  const required = numberValue("#requiredAttendance", 75);
  const percentage = total ? (attended / total) * 100 : 0;
  const clamped = Math.max(0, Math.min(100, percentage));
  $("#attendanceResult").textContent = `${clamped.toFixed(1)}%`;
  $("#attendanceBar").style.width = `${clamped}%`;

  let advice = "Enter your classes to see the status.";
  let tone = "";
  if (total > 0 && percentage >= required) {
    const canMiss = Math.floor((attended - (required / 100) * total) / (required / 100));
    advice = canMiss > 0 ? `You can miss about ${canMiss} more class(es) and stay near ${required}%.` : `You are just above the ${required}% line.`;
    tone = "good";
  } else if (total > 0) {
    const needed = Math.ceil(((required / 100) * total - attended) / (1 - required / 100));
    advice = `Attend the next ${Math.max(needed, 0)} class(es) to reach ${required}%.`;
    tone = "danger";
  }
  $("#attendanceAdvice").textContent = advice;
  $("#attendanceAdvice").className = tone;
}

function calculatePredictor() {
  const internal = numberValue("#internalMarks");
  const target = numberValue("#targetMarks");
  const weight = numberValue("#finalWeight", 60);
  const needed = Math.max(0, target - internal);
  const examMax = weight;
  const label = needed > examMax ? `${needed.toFixed(1)} / ${examMax}` : needed.toFixed(1);
  $("#neededMarks").textContent = label;
  if (!target) {
    $("#predictorAdvice").textContent = "Set a target to see what you need.";
    $("#predictorAdvice").className = "";
  } else if (needed <= examMax) {
    $("#predictorAdvice").textContent = "This target is reachable if the final exam is scored out of the weight shown.";
    $("#predictorAdvice").className = "good";
  } else {
    $("#predictorAdvice").textContent = "This target is above the available final-exam marks.";
    $("#predictorAdvice").className = "danger";
  }
}

function calculatePercentage() {
  const cgpa = numberValue("#convertCgpa");
  const multiplier = numberValue("#multiplier", 9.5);
  $("#percentageResult").textContent = `${Math.min(cgpa * multiplier, 100).toFixed(2)}%`;
}

function bindEvents() {
  $("#themeToggle").addEventListener("click", () => {
    state.theme = state.theme === "dark" ? "light" : "dark";
    saveState();
    applyTheme();
  });

  $("#resetAll").addEventListener("click", () => {
    localStorage.removeItem(storageKey);
    state = { ...defaultState };
    hydrateInputs();
    renderCourses();
    runAllCalculations();
    applyTheme();
  });

  $("#addCourse").addEventListener("click", () => {
    state.courses.push({ subject: "New subject", credits: 3, grade: 8 });
    saveState();
    renderCourses();
  });

  $("#courseRows").addEventListener("input", (event) => {
    const target = event.target;
    const index = Number(target.dataset.index);
    const field = target.dataset.field;
    if (!Number.isInteger(index) || !field) return;
    state.courses[index][field] = field === "subject" ? target.value : parseFloat(target.value) || 0;
    saveState();
    calculateGpa();
  });

  $("#courseRows").addEventListener("click", (event) => {
    const removeIndex = event.target.dataset.remove;
    if (removeIndex === undefined) return;
    state.courses.splice(Number(removeIndex), 1);
    if (!state.courses.length) state.courses.push({ subject: "New subject", credits: 3, grade: 8 });
    saveState();
    renderCourses();
  });

  document.querySelectorAll("input, select").forEach((input) => {
    input.addEventListener("input", () => {
      setSavedValue(input.id, input.value);
      runAllCalculations();
    });
  });

  $("#notesBox").addEventListener("input", () => {
    state.notes = $("#notesBox").value;
    saveState();
  });
}

function runAllCalculations() {
  calculateCgpa();
  calculateAttendance();
  calculatePredictor();
  calculatePercentage();
}

applyTheme();
hydrateInputs();
renderCourses();
bindEvents();
runAllCalculations();
