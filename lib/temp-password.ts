import "server-only";
import { randomInt } from "node:crypto";

/** Readable temporary password: no 0/O/1/l/I lookalikes. */
export function tempPassword(length = 10) {
  const chars = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < length; i++) out += chars[randomInt(chars.length)];
  return out;
}
