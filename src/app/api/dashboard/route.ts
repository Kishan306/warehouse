import { NextResponse } from "next/server";
import { handleError, requireUser } from "@/lib/guards";
import { getDashboard } from "@/services/dashboard";

export async function GET() {
  try {
    await requireUser();
    return NextResponse.json(await getDashboard());
  } catch (error) {
    return handleError(error);
  }
}
