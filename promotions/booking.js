const booking = document.querySelector("#book");
const hours = document.querySelector("#hours");
const shorts = document.querySelector("#shorts");
const hoursRow = document.querySelector("#hours-row");
const shortsRow = document.querySelector("#shorts-row");
const date = document.querySelector("#date");
const rate = document.querySelector("#rate");
const total = document.querySelector("#total");
const review = document.querySelector("#review");
const brief = document.querySelector("#brief");
const copyStatus = document.querySelector("#copy-status");
const sendBooking = document.querySelector("#send-booking");
const manualContact = document.querySelector("#manual-contact");
let bookingSending = false;

const itzIranPricing = {
  currency: "USD",
  streamHourly: 75,
  discountedHourly: 65,
  discountOverHours: 10,
  shortVideo: 165
};
const money = new Intl.NumberFormat("en-US", { style: "currency", currency: itzIranPricing.currency });
const timezone = "Europe/Belgrade";
const calendarDate = new Intl.DateTimeFormat("en-GB", {
  timeZone: timezone,
  year: "numeric",
  month: "numeric",
  day: "numeric"
});
const parts = Object.fromEntries(calendarDate.formatToParts(new Date()).map(({ type, value }) => [type, value]));
const today = new Date(Number(parts.year), Number(parts.month) - 1, Number(parts.day));
const firstMonth = new Date(today.getFullYear(), today.getMonth(), 1);
let month = firstMonth;
const monthFormat = new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" });
const dayFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "full" });
const days = document.querySelector("#calendar-days");
const selection = document.querySelector("#date-selection");
const clearDate = document.querySelector("#clear-date");
const previousMonth = document.querySelector("#previous-month");
const nextMonth = document.querySelector("#next-month");
document.querySelector("#timezone").textContent = "Dates and times are shown in Serbia time (Europe/Belgrade).";

function dateKey(value) {
  return [
    value.getFullYear(),
    String(value.getMonth() + 1).padStart(2, "0"),
    String(value.getDate()).padStart(2, "0")
  ].join("-");
}

function selectDate(value) {
  date.value = value ? dateKey(value) : "";
  selection.textContent = value ? dayFormat.format(value) : "Flexible date";
  clearDate.hidden = !value;
  for (const button of days.querySelectorAll("button")) {
    button.setAttribute("aria-pressed", String(button.dataset.date === date.value));
  }
}

function showMonth() {
  const year = month.getFullYear();
  const monthIndex = month.getMonth();
  document.querySelector("#calendar-month").textContent = monthFormat.format(month);
  previousMonth.disabled = month <= firstMonth;
  const positions = [];
  const offset = (month.getDay() + 6) % 7;
  for (let index = 0; index < offset; index++) positions.push(document.createElement("span"));
  const monthLength = new Date(year, monthIndex + 1, 0).getDate();
  for (let day = 1; day <= monthLength; day++) {
    const value = new Date(year, monthIndex, day);
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = day;
    button.dataset.date = dateKey(value);
    button.disabled = value < today;
    button.setAttribute("aria-label", dayFormat.format(value));
    button.setAttribute("aria-pressed", String(button.dataset.date === date.value));
    button.addEventListener("click", () => selectDate(value));
    positions.push(button);
  }
  days.replaceChildren(...positions);
}

function changeMonth(offset) {
  month = new Date(month.getFullYear(), month.getMonth() + offset, 1);
  showMonth();
}

previousMonth.addEventListener("click", () => changeMonth(-1));
nextMonth.addEventListener("click", () => changeMonth(1));
clearDate.addEventListener("click", () => {
  selectDate(null);
  days.querySelector("button:not(:disabled)")?.focus();
});
showMonth();


function updateEstimate() {
  const isStream = booking.elements.format.value === "stream";
  hoursRow.hidden = hours.disabled = !isStream;
  shortsRow.hidden = shorts.disabled = isStream;

  const quantity = isStream ? hours : shorts;
  const count = quantity.valueAsNumber;
  const discounted = isStream && count > itzIranPricing.discountOverHours;
  const unitPrice = isStream
    ? (discounted ? itzIranPricing.discountedHourly : itzIranPricing.streamHourly)
    : itzIranPricing.shortVideo;
  const unit = isStream ? "hour" : "video";
  const estimate = unitPrice * count;
  const valid = quantity.validity.valid && Number.isFinite(estimate);
  rate.textContent = `${money.format(unitPrice)} per ${unit}`;
  total.value = valid ? money.format(estimate) : "—";
  return { valid, format: isStream ? "Sponsored stream" : "Short video", count, unit, unitPrice, estimate };
}

booking.addEventListener("input", updateEstimate);

booking.addEventListener("submit", (event) => {
  event.preventDefault();
  const fields = new FormData(booking);
  const text = (name) => String(fields.get(name) || "").trim();
  const quote = updateEstimate();
  if (!quote.valid || bookingSending) return;
  for (const name of ["discord", "project", "notes"]) {
    if (text(name)) continue;
    const field = booking.elements[name];
    field.setCustomValidity("Enter a value.");
    field.reportValidity();
    field.addEventListener("input", () => field.setCustomValidity(""), { once: true });
    return;
  }

  const countLabel = quote.count === 1 ? quote.unit : `${quote.unit}s`;
  const details = [
    `Format: ${quote.format}`,
    `Quantity: ${quote.count} ${countLabel}`,
    `Rate: ${money.format(quote.unitPrice)} USD per ${quote.unit}`,
    `Estimate: ${money.format(quote.estimate)} USD`,
    "The customer covers all applicable fees.",
    `Preferred date: ${text("date") || "Flexible"}`,
    `Preferred time: ${text("time") ? `${text("time")} Serbia time (${timezone})` : "Flexible"}`,
    `Server or project: ${text("project")}`,
    text("server") && `Server IP or website: ${text("server")}`,
    `Discord: ${text("discord")}`
  ];
  brief.value = ["Promotion request for ItzIran", "", ...details.filter(Boolean), "", "Campaign details", text("notes")].join("\n");
  copyStatus.textContent = "";
  sendBooking.disabled = false;
  manualContact.hidden = true;
  review.showModal();
});

sendBooking.addEventListener("click", async () => {
  if (bookingSending) return;
  bookingSending = true;
  sendBooking.disabled = true;
  copyStatus.textContent = "Sending…";
  try {
    const response = await fetch("/api/itziran/bookings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ brief: brief.value }),
      signal: AbortSignal.timeout(12000)
    });
    if (!response.ok) throw new Error("Request delivery failed");
    copyStatus.textContent = "Booking request sent. ItzIran can reply to the Discord username you provided.";
  } catch {
    copyStatus.textContent = "Couldn’t send this automatically. You can copy the brief and send it on Discord.";
    manualContact.hidden = false;
    sendBooking.disabled = false;
  } finally {
    bookingSending = false;
  }
});


document.querySelector("#copy-brief").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(brief.value);
    copyStatus.textContent = "Brief copied.";
  } catch {
    brief.focus();
    brief.select();
    copyStatus.textContent = "Press Ctrl+C or Command+C to copy the selected brief.";
  }
});

updateEstimate();
