"use server";

import { signInStaff, signOutStaff, type StaffSignIn } from "@/lib/staff-auth";

export async function staffSignIn(email: string, pin: string): Promise<StaffSignIn> {
  return signInStaff(email, pin);
}

export async function staffSignOut() {
  await signOutStaff();
}
