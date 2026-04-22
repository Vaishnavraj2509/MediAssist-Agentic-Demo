export function formatTimeRange(startTime, endTime) {
  if (!startTime || !endTime) {
    return "Calculating...";
  }

  return `${formatTime(startTime)} - ${formatTime(endTime)}`;
}

export function formatTime(value) {
  if (!value) {
    return "--:--";
  }

  return new Date(value).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
}

export function formatDate(value) {
  if (!value) {
    return "Today";
  }

  return new Date(value).toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

export function formatCountdown(startTime) {
  if (!startTime) {
    return { mins: "00", secs: "00 sec", totalMinutes: 0 };
  }

  const diffMs = new Date(startTime).getTime() - Date.now();
  const totalSeconds = Math.max(0, Math.floor(diffMs / 1000));

  return {
    mins: String(Math.floor(totalSeconds / 60)).padStart(2, "0"),
    secs: `${String(totalSeconds % 60).padStart(2, "0")} sec`,
    totalMinutes: Math.max(0, Math.floor(totalSeconds / 60)),
  };
}
