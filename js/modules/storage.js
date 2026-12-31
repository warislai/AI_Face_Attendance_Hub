export class AttendanceStorage {
  constructor(key) {
    this.key = key;
  }

  read() {
    try {
      return JSON.parse(localStorage.getItem(this.key)) || { people: [], attendance: [], unknowns: 0 };
    } catch {
      return { people: [], attendance: [], unknowns: 0 };
    }
  }

  write(data) {
    localStorage.setItem(this.key, JSON.stringify(data));
  }

  addPerson(name, descriptor) {
    const data = this.read();
    const person = {
      id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
      name: name.trim(),
      descriptor: Array.from(descriptor),
      registeredAt: new Date().toISOString()
    };
    data.people.push(person);
    this.write(data);
    return person;
  }

  removePerson(id) {
    const data = this.read();
    data.people = data.people.filter((person) => person.id !== id);
    this.write(data);
  }

  markAttendance(person, matchPercent = null) {
    const data = this.read();
    const today = new Date().toISOString().slice(0, 10);
    const existing = data.attendance.find((entry) => entry.personId === person.id && entry.date === today);
    if (existing) return null;
    const entry = {
      personId: person.id,
      name: person.name,
      date: today,
      time: new Date().toISOString(),
      matchPercent
    };
    data.attendance.unshift(entry);
    this.write(data);
    return entry;
  }

  incrementUnknown() {
    const data = this.read();
    data.unknowns = (data.unknowns || 0) + 1;
    this.write(data);
  }

  clear() {
    localStorage.removeItem(this.key);
  }
}
