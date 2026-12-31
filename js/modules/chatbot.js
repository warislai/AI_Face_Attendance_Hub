export class Chatbot {
  constructor(storage) {
    this.storage = storage;
  }

  handle(message) {
    const text = message.toLowerCase();
    const data = this.storage.read();
    const today = new Date().toISOString().slice(0, 10);
    const present = data.attendance.filter((entry) => entry.date === today).length;
    if (text.includes("present") || text.includes("attendance") || text.includes("today")) {
      return `${present} of ${data.people.length} registered people are marked present today.`;
    }
    if (text.includes("register") || text.includes("add person")) {
      return "Open Camera Recognition, then choose Register Person and enter the person's name.";
    }
    if (text.includes("unknown")) {
      return `The system has recorded ${data.unknowns || 0} unknown-face detections.`;
    }
    if (text.includes("status") || text.includes("system")) {
      return "The dashboard is running locally. Camera and recognition availability depend on browser permissions and model loading.";
    }
    if (text.includes("export")) {
      return "Use Export CSV in the Attendance Log panel to download today's entries.";
    }
    return "I can report today's attendance, unknown faces, registration steps, system status, or CSV export.";
  }
}
