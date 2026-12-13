export function formatMoney(value: string): string {
  const [whole, fraction = "00"] = value.split(".");
  if (!/^\d+$/.test(whole) || !/^\d{1,2}$/.test(fraction)) return value;
  const grouped = new Intl.NumberFormat("en-IN").format(BigInt(whole));
  return `₹${grouped}.${fraction.padEnd(2, "0")}`;
}
export function multiplyMoney(value: string, quantity: number): string {
  if (!Number.isSafeInteger(quantity) || quantity < 0 || !/^\d+(\.\d{1,2})?$/.test(value))
    throw new Error("Invalid price or quantity");
  const [whole, fraction = ""] = value.split(".");
  const cents = (BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"))) * BigInt(quantity);
  return `${cents / 100n}.${String(cents % 100n).padStart(2, "0")}`;
}
export function formatDate(value: string): string {
  return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" }).format(
    new Date(value),
  );
}
export function toLocalInput(value: string): string {
  const date = new Date(value);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}
