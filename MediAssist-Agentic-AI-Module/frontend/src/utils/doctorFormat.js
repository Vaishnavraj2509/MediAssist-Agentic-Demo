export function formatDoctorPersonName(firstName, lastName, fallback = "Patient") {
  const fullName = `${firstName || ""} ${lastName || ""}`.trim();
  return fullName || fallback;
}

export function formatDoctorAppointmentTime(value) {
  if (!value) return "-";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "-"
    : date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}

export function formatDoctorAge(age) {
  return age == null ? "-" : `${age}y`;
}
