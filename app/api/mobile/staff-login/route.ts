import { body, json } from "@/lib/mobile";
import { createStaffSession } from "@/lib/staff-auth";

export async function POST(request: Request) {
  const data = await body(request);
  if (typeof data?.email !== "string" || data.email.length > 320 || typeof data.pin !== "string") {
    return json({ error: "Email နဲ့ PIN ထည့်ပါ။" }, 400);
  }
  const result = await createStaffSession(data.email, data.pin);
  if (!result.ok) return json({ error: result.error, wait: result.wait }, result.wait ? 429 : 401);
  return json({ token: result.token, shopName: result.shopName });
}
