const host = document.querySelector("#hero-grid");
if (host) {
  const days = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
  const quiet = {
    mon: [21, 22, 23],
    tue: [21, 22, 23],
    wed: [21, 22, 23],
    thu: [21, 22, 23],
    fri: [21, 22, 23],
    sat: [23],
    sun: [23],
  };
  const corner = document.createElement("div");
  host.append(corner);
  for (const day of days) {
    const label = document.createElement("div");
    label.className = "week-day";
    label.textContent = day;
    host.append(label);
  }
  const now = new Date();
  const today = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"][now.getDay()];
  for (let hour = 0; hour < 24; hour += 1) {
    const label = document.createElement("div");
    label.className = "week-hour";
    label.textContent = String(hour).padStart(2, "0");
    host.append(label);
    for (const day of days) {
      const cell = document.createElement("div");
      cell.className = "week-cell";
      if (quiet[day].includes(hour) || hour < 7) cell.classList.add("blocked");
      if (day === today && hour === now.getHours()) cell.classList.add("now");
      host.append(cell);
    }
  }
}
