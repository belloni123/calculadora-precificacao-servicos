import { NextResponse } from "next/server";
import { requireActiveApiUser } from "@/lib/api";
import { db } from "@/lib/db";

export async function PATCH() {
  const { user, response } = await requireActiveApiUser();
  if (response) return response;

  await db.user.update({
    where: { id: user!.id },
    data: { tutorialPromptSeenAt: new Date() }
  });

  return NextResponse.json({ ok: true });
}
