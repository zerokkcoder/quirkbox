export function timeZoneLabel(date = new Date()) {
  const part = (timeZoneName: "long" | "longOffset") =>
    new Intl.DateTimeFormat("zh-CN", { timeZoneName }).formatToParts(date)
      .find(item => item.type === "timeZoneName")?.value;
  const offset = part("longOffset")?.replace("GMT", "UTC");
  return [part("long"), offset].filter(Boolean).join(" · ");
}
