import { auth } from "@/lib/auth";
import { credential, json } from "@/lib/mobile";
import { revokeStaffToken } from "@/lib/staff-auth";

export async function POST(request: Request) {
  const key = credential(request);
  if (key?.staff) await revokeStaffToken(key.staff);
  else if (key?.headers) await auth.api.signOut({ headers: key.headers });
  else return json({ error: "ပြန်ဝင်ပေးပါ။" }, 401);
  return json({ ok: true });
}
