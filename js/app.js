const config = window.APP_CONFIG || { MATCH_THRESHOLD: 0.58 };
const STORAGE_KEY = "ai_face_attendance_hub";

const video = document.querySelector("#video");
const faceCanvas = document.querySelector("#face-overlay");
const handCanvas = document.querySelector("#hand-overlay");
const placeholder = document.querySelector("#camera-placeholder");

let stream = null;
let recognitionTimer = null;
let handTimer = null;
let modelsReady = false;
let handReady = false;
let chart = null;
let recognitionEvents = [];
let lastAttendance = {};
let faceFrameBusy = false;
let handFrameBusy = false;
let lastUnknownEventAt = 0;

function readData() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || { people: [], attendance: [], unknowns: 0 };
  } catch {
    return { people: [], attendance: [], unknowns: 0 };
  }
}

function writeData(data) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

function toast(message) {
  const element = document.querySelector("#toast");
  element.textContent = message;
  element.hidden = false;
  clearTimeout(toast.timeout);
  toast.timeout = setTimeout(() => { element.hidden = true; }, 2800);
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
  })[char]);
}

function refreshDashboard() {
  const data = readData();
  const today = todayKey();
  const presentIds = new Set(data.attendance.filter((entry) => entry.date === today).map((entry) => entry.personId));
  document.querySelector("#total-students").textContent = data.people.length;
  document.querySelector("#present-count").textContent = presentIds.size;
  document.querySelector("#absent-count").textContent = Math.max(0, data.people.length - presentIds.size);
  renderStudents(data.people, presentIds);
  updateChart(data.people, presentIds);
}

function renderStudents(people, presentIds) {
  const table = document.querySelector("#students-table");
  const data = readData();
  const today = todayKey();
  table.innerHTML = people.map((person) => {
    const present = presentIds.has(person.id);
    const latestAttendance = data.attendance
      .filter((entry) => entry.personId === person.id && entry.date === today)
      .sort((a, b) => new Date(b.time) - new Date(a.time))[0];
    const lastSeen = latestAttendance?.time || person.lastSeen;
    return `<tr>
      <td><img class="photo-thumb" src="${person.photo || ""}" alt=""></td>
      <td><strong>${escapeHtml(person.name)}</strong></td>
      <td>${escapeHtml(person.roll || "-")}</td>
      <td>${escapeHtml(person.className || "-")}</td>
      <td><span class="${present ? "status-present" : "status-absent"}">${present ? "Present" : "Absent"}</span></td>
      <td>${lastSeen ? new Date(lastSeen).toLocaleTimeString([], {hour:"2-digit", minute:"2-digit"}) : "-"}</td>
      <td><div class="table-actions">
        <button class="mini-action attendance-action ${present ? "present" : "absent"}" data-toggle="${person.id}" title="${present ? "Mark Absent" : "Mark Present"}">${present ? "P" : "A"}</button>
        <button class="mini-action delete" data-delete="${person.id}" title="Delete Student">X</button>
      </div></td>
    </tr>`;
  }).join("");
  table.querySelectorAll("[data-toggle]").forEach((button) => button.addEventListener("click", () => toggleAttendance(button.dataset.toggle)));
  table.querySelectorAll("[data-delete]").forEach((button) => button.addEventListener("click", () => deleteStudent(button.dataset.delete)));
}

function updateChart(people, presentIds) {
  if (!window.Chart) return;
  const present = presentIds.size;
  const absent = Math.max(0, people.length - present);
  const labels = people.map((person) => person.name);
  const values = people.map((person) => presentIds.has(person.id) ? 1 : 0);
  if (!chart) {
    chart = new window.Chart(document.querySelector("#attendance-chart"), {
      type: "bar",
      data: {
        labels: labels.length ? labels : ["No Students"],
        datasets: [{ label: "Present / Absent", data: labels.length ? values : [0], backgroundColor: labels.length ? values.map((value) => value ? "#12b981" : "#ef4f70") : ["#dde3ea"], borderRadius: 5 }]
      },
      options: {
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          y: { min: 0, max: 1, ticks: { stepSize: 1, callback: (value) => value ? "Present" : "Absent" }, grid: { color: "#edf0f4" } },
          x: { grid: { display: false } }
        }
      }
    });
  } else {
    chart.data.labels = labels.length ? labels : ["No Students"];
    chart.data.datasets[0].data = labels.length ? values : [0];
    chart.data.datasets[0].backgroundColor = labels.length ? values.map((value) => value ? "#12b981" : "#ef4f70") : ["#dde3ea"];
    chart.update();
  }
  document.querySelector("#present-count").textContent = present;
  document.querySelector("#absent-count").textContent = absent;
}

async function loadModels() {
  try {
    await window.faceapi.nets.tinyFaceDetector.loadFromUri("./models/face-api");
    await window.faceapi.nets.faceLandmark68Net.loadFromUri("./models/face-api");
    await window.faceapi.nets.faceRecognitionNet.loadFromUri("./models/face-api");
    modelsReady = true;
    document.querySelector("#vision-status").textContent = "Face 128D + Hand Live";
  } catch (error) {
    document.querySelector("#vision-status").textContent = "Face Models Error";
    toast("Face recognition models could not be loaded.");
  }
  await loadHandModel();
}

async function loadHandModel() {
  try {
    if (!window.Hands) throw new Error("Hands library unavailable");
    window.handsTracker = new window.Hands({
      locateFile: (file) => `./models/mediapipe/hands/${file}`
    });
    window.handsTracker.setOptions({
      maxNumHands: 2,
      modelComplexity: 1,
      minDetectionConfidence: 0.65,
      minTrackingConfidence: 0.65
    });
    window.handsTracker.onResults(drawHands);
    handReady = true;
  } catch (error) {
    handReady = false;
  }
}

async function startCamera() {
  if (stream) return;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } },
      audio: false
    });
    video.srcObject = stream;
    await video.play();
    placeholder.classList.add("hidden");
    document.querySelector("#camera-status").textContent = "Live";
    document.querySelector("#camera-status").style.background = "#168e70";
    document.querySelector("#camera-status").style.color = "#fff";
    recognitionTimer = setInterval(runRecognition, 950);
    handTimer = setInterval(runHandTracking, 120);
  } catch (error) {
    document.querySelector("#camera-status").textContent = "Offline";
    toast(error.message || "Camera permission was not granted.");
  }
}

function stopCamera() {
  clearInterval(recognitionTimer);
  clearInterval(handTimer);
  if (stream) stream.getTracks().forEach((track) => track.stop());
  stream = null;
  placeholder.classList.remove("hidden");
  document.querySelector("#camera-status").textContent = "Standby";
  document.querySelector("#camera-status").style.background = "";
  document.querySelector("#camera-status").style.color = "";
  clearCanvas(faceCanvas);
  clearCanvas(handCanvas);
}

function clearCanvas(canvas) {
  if (!canvas) return;
  const context = canvas.getContext("2d");
  context.clearRect(0, 0, canvas.width, canvas.height);
}

async function runRecognition() {
  if (!modelsReady || !stream || video.readyState < 2 || faceFrameBusy) return;
  faceFrameBusy = true;
  try {
    const detections = await window.faceapi
      .detectAllFaces(video, new window.faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.5 }))
      .withFaceLandmarks()
      .withFaceDescriptors();
    drawFaceDetections(detections);
  } catch (error) {
    console.error(error);
  } finally {
    faceFrameBusy = false;
  }
}

function drawFaceDetections(detections) {
  const data = readData();
  const width = faceCanvas.clientWidth;
  const height = faceCanvas.clientHeight;
  faceCanvas.width = width;
  faceCanvas.height = height;
  window.faceapi.matchDimensions(faceCanvas, { width, height });
  const context = faceCanvas.getContext("2d");
  context.clearRect(0, 0, width, height);

  detections.forEach((detection, faceIndex) => {
    const resized = window.faceapi.resizeResults(detection, { width, height });
    const box = resized.detection.box;
    context.fillStyle = "#12b981";
    context.font = "800 14px Manrope";
    context.fillText(`Face ${faceIndex + 1}`, box.x + 8, Math.max(18, box.y - 34));
  });

  const faceHud = `Face Detected (${detections.length})`;
  context.font = "800 24px Manrope";
  context.fillStyle = "#12b981";
  context.fillRect(12, 12, context.measureText(faceHud).width + 24, 44);
  context.fillStyle = "#ffffff";
  context.fillText(faceHud, 24, 43);

  detections.forEach((detection) => {
    const resized = window.faceapi.resizeResults(detection, { width, height });
    const box = resized.detection.box;
    let match = null;
    let matchDistance = Infinity;
    data.people.forEach((person) => {
      if (!person.descriptor) return;
      const distance = window.faceapi.euclideanDistance(detection.descriptor, new Float32Array(person.descriptor));
      if (distance < matchDistance) {
        matchDistance = distance;
        match = person;
      }
    });
    const recognized = matchDistance <= (config.MATCH_THRESHOLD || 0.58);
    const confidence = recognized ? Math.max(35, Math.round((1 - matchDistance / (config.MATCH_THRESHOLD || 0.58)) * 100)) : 0;
    const label = recognized ? `${match.name} (${confidence}%) • Present` : "Unknown";
    const color = recognized ? "#10b981" : "#ef476a";

    context.strokeStyle = color;
    context.lineWidth = 3;
    context.strokeRect(box.x, box.y, box.width, box.height);
    context.fillStyle = color;
    context.fillRect(box.x, box.y - 28, context.measureText(label).width + 18, 28);
    context.fillStyle = "#ffffff";
    context.font = "800 14px Manrope";
    context.fillText(label, box.x + 9, box.y - 9);

    if (recognized) markPresent(match, confidence);
    else {
      const now = Date.now();
      if (now - lastUnknownEventAt > 6000) {
        lastUnknownEventAt = now;
        addRecognitionEvent("Unknown", "Unknown face detected", "unknown");
      }
    }
  });
}

function markPresent(person, confidence) {
  const now = Date.now();
  if (now - (lastAttendance[person.id] || 0) < 5000) return;
  lastAttendance[person.id] = now;
  const data = readData();
  const today = todayKey();
  const existing = data.attendance.find((entry) => entry.personId === person.id && entry.date === today);
  if (!existing) {
    data.attendance.push({ personId: person.id, name: person.name, date: today, time: new Date().toISOString(), matchPercent: confidence });
  }
  person.lastSeen = new Date().toISOString();
  writeData(data);
  addRecognitionEvent(person.name, `${person.roll || "-"} • 128D Match • ${confidence}%`, "present");
  refreshDashboard();
}

function addRecognitionEvent(name, detail, type) {
  const stamp = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  const duplicate = recognitionEvents[0];
  if (duplicate && duplicate.name === name && Date.now() - duplicate.timestamp < 4000) return;
  recognitionEvents.unshift({ name, detail, type, timestamp: Date.now(), stamp });
  recognitionEvents = recognitionEvents.slice(0, 30);
  document.querySelector("#event-count").textContent = `${recognitionEvents.length} events`;
  document.querySelector("#recognition-log").innerHTML = recognitionEvents.map((event) =>
    `<div class="log-entry ${event.type}">
      <strong>${escapeHtml(event.name)}</strong>
      ${event.detail.includes("128D") ? `<span class="id">${escapeHtml(event.detail)}</span>` : ""}
      <span>${event.stamp}${event.detail.includes("128D") ? "" : " • " + escapeHtml(event.detail)}</span>
    </div>`
  ).join("");
}

async function runHandTracking() {
  if (!handReady || !stream || video.readyState < 2 || handFrameBusy) return;
  handFrameBusy = true;
  try { await window.handsTracker.send({ image: video }); } catch (error) {}
  finally { handFrameBusy = false; }
}

function drawHands(results) {
  const width = handCanvas.clientWidth;
  const height = handCanvas.clientHeight;
  handCanvas.width = width;
  handCanvas.height = height;
  const context = handCanvas.getContext("2d");
  context.clearRect(0, 0, width, height);
  let fingerCount = 0;
  const handHud = `Hand Detected (${results.multiHandLandmarks?.length || 0})`;
  context.font = "800 24px Manrope";
  context.fillStyle = "#4f46e5";
  context.fillRect(12, 58, context.measureText(handHud).width + 24, 44);
  context.fillStyle = "#ffffff";
  context.fillText(handHud, 24, 89);

  if (!results.multiHandLandmarks) return;

  results.multiHandLandmarks.forEach((landmarks, handIndex) => {
    const handedness = results.multiHandedness?.[handIndex]?.label || "Hand";
    let handFingerCount = 0;
    context.save();
    context.strokeStyle = "#4f46e5";
    context.fillStyle = "#f4b41a";
    context.lineWidth = 3;
    const pairs = [[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17]];
    pairs.forEach(([a,b]) => {
      context.beginPath();
      context.moveTo((1 - landmarks[a].x) * width, landmarks[a].y * height);
      context.lineTo((1 - landmarks[b].x) * width, landmarks[b].y * height);
      context.stroke();
    });
    landmarks.forEach((point) => {
      context.beginPath();
      context.arc((1 - point.x) * width, point.y * height, 4, 0, Math.PI * 2);
      context.fill();
    });

    const fingerTips = [4, 8, 12, 16, 20];
    const fingerNames = ["Thumb", "Index", "Middle", "Ring", "Pinky"];
    context.fillStyle = "#f4b41a";
    context.font = "800 11px Manrope";
    fingerTips.forEach((tipIndex, fingerIndex) => {
      const point = landmarks[tipIndex];
      context.fillText(`${fingerIndex + 1} ${fingerNames[fingerIndex]}`, (1 - point.x) * width + 7, point.y * height - 7);
    });
    context.restore();

    [[8,6],[12,10],[16,14],[20,18]].forEach(([tip,pip]) => {
      if (landmarks[tip].y < landmarks[pip].y - 0.02) handFingerCount++;
    });

    if (handedness === "Right") {
      if (landmarks[4].x < landmarks[3].x - 0.02) handFingerCount++;
    } else if (handedness === "Left") {
      if (landmarks[4].x > landmarks[3].x + 0.02) handFingerCount++;
    }

    fingerCount += handFingerCount;
    const wrist = landmarks[0];
    const labelX = (1 - wrist.x) * width;
    const labelY = Math.max(160, wrist.y * height + 38);
    context.fillStyle = "#12b981";
    context.font = "800 17px Manrope";
    context.fillText(`${handedness} Hand Finger Detection (${handFingerCount})`, labelX - 110, labelY);
  });
}

async function saveStudent() {
  const name = document.querySelector("#student-name").value.trim();
  const roll = document.querySelector("#student-roll").value.trim();
  const className = document.querySelector("#student-class").value.trim();
  const file = document.querySelector("#student-photo").files[0];
  if (!name) return toast("Enter the student name.");
  if (!roll) return toast("Enter the roll number.");
  if (!file) return toast("Choose a clear face photo.");
  if (!modelsReady) return toast("Face models are still loading.");

  try {
    const imageUrl = URL.createObjectURL(file);
    const image = await new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("Could not read photo."));
      img.src = imageUrl;
    });
    const result = await window.faceapi
      .detectSingleFace(image, new window.faceapi.TinyFaceDetectorOptions({ inputSize: 416, scoreThreshold: 0.5 }))
      .withFaceLandmarks()
      .withFaceDescriptor();
    if (!result) throw new Error("No clear face found in the photo.");
    const photo = await resizePhoto(file);
    URL.revokeObjectURL(imageUrl);
    const data = readData();
    data.people.push({
      id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
      name, roll, className, descriptor: Array.from(result.descriptor),
      photo, registeredAt: new Date().toISOString(), lastSeen: null
    });
    writeData(data);
    document.querySelector("#student-name").value = "";
    document.querySelector("#student-roll").value = "";
    document.querySelector("#student-class").value = "";
    document.querySelector("#student-photo").value = "";
    refreshDashboard();
    toast(`${name} registered successfully.`);
  } catch (error) {
    toast(error.message);
  }
}

function resizePhoto(file) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      const image = new Image();
      image.onload = () => {
        const canvas = document.createElement("canvas");
        const scale = Math.min(1, 160 / Math.max(image.width, image.height));
        canvas.width = Math.round(image.width * scale);
        canvas.height = Math.round(image.height * scale);
        canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.82));
      };
      image.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function deleteStudent(id) {
  const data = readData();
  data.people = data.people.filter((person) => person.id !== id);
  data.attendance = data.attendance.filter((entry) => entry.personId !== id);
  writeData(data);
  refreshDashboard();
  toast("Student removed.");
}

function toggleAttendance(id) {
  const data = readData();
  const today = todayKey();
  const existingIndex = data.attendance.findIndex((entry) => entry.personId === id && entry.date === today);
  if (existingIndex >= 0) {
    data.attendance.splice(existingIndex, 1);
  } else {
    const person = data.people.find((item) => item.id === id);
    if (person) {
      data.attendance.push({
        personId: id,
        name: person.name,
        date: today,
        time: new Date().toISOString(),
        matchPercent: null
      });
      person.lastSeen = new Date().toISOString();
    }
  }
  writeData(data);
  refreshDashboard();
  toast(existingIndex >= 0 ? "Student marked absent." : "Student marked present.");
}

document.querySelector("#start-camera").addEventListener("click", startCamera);
document.querySelector("#stop-camera").addEventListener("click", stopCamera);
document.querySelector("#save-student").addEventListener("click", saveStudent);
document.querySelector("#reset-today").addEventListener("click", () => {
  const data = readData();
  data.attendance = data.attendance.filter((entry) => entry.date !== todayKey());
  data.people.forEach((person) => { person.lastSeen = null; });
  writeData(data);
  recognitionEvents = [];
  document.querySelector("#recognition-log").innerHTML = "";
  document.querySelector("#event-count").textContent = "0 events";
  refreshDashboard();
  toast("Today's attendance reset.");
});
document.querySelector("#clear-all").addEventListener("click", () => {
  localStorage.removeItem(STORAGE_KEY);
  recognitionEvents = [];
  document.querySelector("#recognition-log").innerHTML = "";
  document.querySelector("#event-count").textContent = "0 events";
  refreshDashboard();
  toast("All registered data cleared.");
});
document.querySelector("#chat-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const input = document.querySelector("#chat-input");
  const message = input.value.trim();
  if (!message) return;
  const messages = document.querySelector("#chat-messages");
  messages.insertAdjacentHTML("beforeend", `<div class="chat-message user">${escapeHtml(message)}</div>`);
  const data = readData();
  const today = todayKey();
  const present = new Set(data.attendance.filter((entry) => entry.date === today).map((entry) => entry.personId)).size;
  let response;
  const lower = message.toLowerCase();
  if (lower.includes("present")) response = `${present} student(s) are present today.`;
  else if (lower.includes("absent")) response = `${Math.max(0, data.people.length - present)} student(s) are absent today.`;
  else if (lower.includes("total") || lower.includes("count")) response = `There are ${data.people.length} registered students.`;
  else if (lower.includes("attendance") || lower.includes("rate")) response = data.people.length ? `Attendance rate is ${Math.round(present / data.people.length * 100)}%.` : "Attendance rate is 0%.";
  else if (lower.includes("camera")) response = stream ? "The live camera is active." : "The camera is currently offline.";
  else response = "I can tell you the present count, absent count, total students, attendance rate, or camera status.";
  messages.insertAdjacentHTML("beforeend", `<div class="chat-message bot">${escapeHtml(response)}</div>`);
  input.value = "";
  messages.scrollTop = messages.scrollHeight;
});

refreshDashboard();
loadModels();
