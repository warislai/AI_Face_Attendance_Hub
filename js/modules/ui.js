export class DashboardUI {
  constructor(storage) {
    this.storage = storage;
    this.chart = null;
  }

  init() {
    this.updateDate();
    this.refresh();
  }

  updateDate() {
    document.querySelector("#current-date").textContent =
      new Intl.DateTimeFormat("en", { weekday: "short", month: "short", day: "numeric" }).format(new Date());
  }

  refresh() {
    const data = this.storage.read();
    const today = new Date().toISOString().slice(0, 10);
    const todayEntries = data.attendance.filter((entry) => entry.date === today);
    document.querySelector("#registered-count").textContent = data.people.length;
    document.querySelector("#present-count").textContent = todayEntries.length;
    document.querySelector("#unknown-count").textContent = data.unknowns || 0;
    document.querySelector("#attendance-rate").textContent =
      `${data.people.length ? Math.round(todayEntries.length / data.people.length * 100) : 0}% attendance`;
    this.renderAttendance(todayEntries);
    this.renderPeople(data.people);
  }

  renderAttendance(entries) {
    const table = document.querySelector("#attendance-table");
    const empty = document.querySelector("#attendance-empty");
    table.innerHTML = entries.slice(0, 8).map((entry) => {
      const initial = entry.name.slice(0, 1).toUpperCase();
      const time = new Date(entry.time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      return `<tr>
        <td><div class="person-cell"><span class="person-cell-avatar">${this.escape(initial)}</span><strong>${this.escape(entry.name)}</strong></div></td>
        <td>${time}</td><td><span class="status-badge">${entry.matchPercent ? `${entry.matchPercent}% Match` : "Present"}</span></td>
      </tr>`;
    }).join("");
    empty.classList.toggle("hidden", entries.length > 0);
  }

  renderPeople(people) {
    const grid = document.querySelector("#people-grid");
    grid.innerHTML = people.length ? people.map((person) => `
      <article class="person-card">
        <span class="person-cell-avatar">${this.escape(person.name.slice(0, 1).toUpperCase())}</span>
        <div><strong>${this.escape(person.name)}</strong><span>Registered</span></div>
      </article>`).join("") : `<div class="empty-state" style="position:relative;min-height:100px"><strong>No people registered</strong></div>`;
  }

  setGesture(count) {
    document.querySelector("#finger-count").textContent = count === 0 ? "0" : String(count);
    document.querySelector("#gesture-label").textContent = count === 0 ? "No hand" : `${count}-finger gesture`;
  }

  setCameraStatus(active, text) {
    const stage = document.querySelector("#camera-stage");
    const status = document.querySelector("#camera-status");
    stage.classList.toggle("active", active);
    status.innerHTML = `<i></i><span>${this.escape(text)}</span>`;
  }

  showToast(message) {
    const toast = document.createElement("div");
    toast.className = "toast";
    toast.textContent = message;
    document.querySelector("#toast-stack").appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
  }

  initChart() {
    if (!window.Chart) return;
    const canvas = document.querySelector("#activity-chart");
    this.chart = new window.Chart(canvas, {
      type: "line",
      data: {
        labels: ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"],
        datasets: [{ data: [0,0,0,0,0,0,0], borderColor: "#5d70e8", backgroundColor: "rgba(93,112,232,.08)", fill: true, tension: .35, borderWidth: 2, pointRadius: 3 }]
      },
      options: { maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { grid: { display:false } }, y: { beginAtZero:true, grid: { color:"#edf1f5" }, ticks:{precision:0} } } }
    });
  }

  recordActivity(count) {
    if (!this.chart) return;
    const index = (new Date().getDay() + 6) % 7;
    this.chart.data.datasets[0].data[index] = count;
    this.chart.update("none");
  }

  escape(value) {
    return String(value).replace(/[&<>"']/g, (char) => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#039;" }[char]));
  }

  exportCSV(entries) {
    const rows = [["Name","Date","Time"], ...entries.map((entry) => [entry.name, entry.date, new Date(entry.time).toISOString()])];
    const csv = rows.map((row) => row.map((value) => `"${String(value).replace(/"/g,'""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `attendance-${new Date().toISOString().slice(0,10)}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
  }
}
