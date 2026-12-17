"use server";

import { refreshShop as refresh } from "@/lib/session";
import { db } from "@/lib/db";
import { requireShop } from "@/lib/session";
import { cancelTransferIn, fail, receiveTransferIn, sendTransferIn, type ReceiveInput, type SendInput, type TransferResult } from "@/lib/transfers";

/* Server actions for /app/transfers; the work itself is in lib/transfers.ts. */

/** Take the stock off this shop and put it "on the way" to another of the owner's shops. */
export async function sendTransfer(input: SendInput): Promise<TransferResult> {
  const { shop, actor } = await requireShop({ perm: "inventory" });
  try {
    const id = await db.transaction((tx) => sendTransferIn(tx, shop, actor, input));
    refresh();
    return { ok: true, id };
  } catch (e) {
    return fail(e, "sendTransfer");
  }
}

/** Add what arrived to this shop. */
export async function receiveTransfer(input: ReceiveInput): Promise<TransferResult> {
  const { shop, actor } = await requireShop({ perm: "inventory" });
  try {
    await db.transaction((tx) => receiveTransferIn(tx, shop, actor, input));
    refresh();
    return { ok: true, id: input.id };
  } catch (e) {
    return fail(e, "receiveTransfer");
  }
}

/** The sender takes a transfer back while it is on the way; the stock returns. */
export async function cancelTransfer(id: string): Promise<TransferResult> {
  const { shop, actor } = await requireShop({ perm: "inventory" });
  try {
    await db.transaction((tx) => cancelTransferIn(tx, shop, actor, id));
    refresh();
    return { ok: true, id };
  } catch (e) {
    return fail(e, "cancelTransfer");
  }
}
