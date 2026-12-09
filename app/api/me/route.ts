import { NextResponse } from "next/server"
import { cookies } from "next/headers"

export async function GET() {
  const c = await cookies()
  let pid = c.get("pid")?.value
  if (!pid) {
    pid = crypto.randomUUID()
    c.set("pid", pid, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 365 })
  }
  return NextResponse.json({ pid })
}
