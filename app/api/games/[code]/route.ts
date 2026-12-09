import { NextResponse } from "next/server"
import { getGamesCollection } from "@/lib/db"
import type { Game } from "@/lib/types"

async function autoFinalizeIfExpired(game: Game) {
  if (!game.current || typeof game.current.expiresAt !== "number") return false
  const now = Date.now()
  if (now < game.current.expiresAt) return false

  const games = await getGamesCollection()
  const current = game.current
  const finalizeFilter = {
    code: game.code,
    status: "live",
    "current.playerId": current.playerId,
    "current.highestBid": current.highestBid,
    "current.expiresAt": { $lte: now },
    "players.id": current.playerId,
  }
  const player = (game.players || []).find((p) => p.id === current.playerId)
  if (!player) {
    const result = await games.updateOne(
      { code: game.code, status: "live", "current.playerId": current.playerId, "current.expiresAt": { $lte: now } },
      {
        $set: { current: null },
        $push: { activity: { at: new Date().toISOString(), type: "timer_expired", message: "Timer expired." } },
      },
    )
    return result.modifiedCount > 0
  }

  const bidderId = current.highestBidderId
  if (!bidderId) {
    const result = await games.updateOne(
      { ...finalizeFilter, "current.highestBidderId": null },
      {
        $set: { current: null, "players.$.status": "unsold" },
        $push: {
          activity: {
            at: new Date().toISOString(),
            type: "player_unsold",
            message: `${player.name} went unsold (timer).`,
          },
        },
      },
    )
    return result.modifiedCount > 0
  }

  // Validate winner budget and roster capacity at the moment of finalize
  const fresh = (await games.findOne({ code: game.code })) as Game | null
  if (!fresh) return false
  const winner = fresh.participants.find((p) => p.id === bidderId)
  const price = Number(current.highestBid.toFixed(2))
  const maxRoster = fresh.maxRoster || 15
  if (!winner || winner.budgetLeft + 1e-9 < price || winner.roster.length >= maxRoster) {
    const result = await games.updateOne(
      { ...finalizeFilter, "current.highestBidderId": bidderId },
      {
        $set: { current: null, "players.$.status": "unsold" },
        $push: {
          activity: {
            at: new Date().toISOString(),
            type: "player_unsold",
            message: `${player.name} unsold (timer validation failed).`,
          },
        },
      },
    )
    return result.modifiedCount > 0
  }

  const result = await games.updateOne(
    {
      ...finalizeFilter,
      "current.highestBidderId": bidderId,
      participants: { $elemMatch: { id: bidderId, budgetLeft: { $gte: price }, [`roster.${maxRoster - 1}`]: { $exists: false } } },
    },
    {
      $set: {
        current: null,
        "players.$.status": "sold",
        "players.$.soldTo": bidderId,
        "players.$.soldPrice": price,
      },
      $inc: { "participants.$[w].budgetLeft": -price },
      $push: {
        "participants.$[w].roster": { playerId: player.id, name: player.name, price },
        activity: {
          at: new Date().toISOString(),
          type: "player_sold",
          message: `${player.name} auto-sold for ${price.toFixed(2)} Cr.`,
        },
      },
    },
    { arrayFilters: [{ "w.id": bidderId }] },
  )
  return result.modifiedCount > 0
}

export async function GET(_: Request, { params }: { params: { code: string } }) {
  const code = params.code
  const games = await getGamesCollection()
  let game = (await games.findOne({ code })) as Game | null
  if (!game) {
    return NextResponse.json({ error: "Not found" }, { status: 404 })
  }

  // Auto finalize if 30s timer expired
  const changed = await autoFinalizeIfExpired(game)
  if (changed) {
    game = (await games.findOne({ code })) as Game | null
    if (!game) {
      return NextResponse.json({ error: "Not found" }, { status: 404 })
    }
  }

  const { _id, ...rest } = game as any
  return NextResponse.json({ ...rest })
}
