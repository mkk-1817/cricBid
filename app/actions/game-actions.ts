"use server"

import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { getGamesCollection } from "@/lib/db"
import type { Game, Player } from "@/lib/types"
import { SEED_PLAYERS_200 } from "@/lib/players-200"

const BUDGET_CAP = 80.0
const MAX_PARTICIPANTS = 8
const MAX_ROSTER = 15
const BID_INCREMENT = 0.25
const BID_SECONDS = 30

function generateCode(): string {
  return Math.floor(100000 + Math.random() * 900000).toString()
}

function nowISO() {
  return new Date().toISOString()
}

function inMs(sec: number) {
  return Date.now() + sec * 1000
}

async function getOrCreatePid() {
  const c = await cookies()
  let pid = c.get("pid")?.value
  if (!pid) {
    pid = crypto.randomUUID()
    c.set("pid", pid, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 365 })
  }
  return pid
}

function trim(str: string) {
  return str?.toString().trim()
}

export async function createGame(formData: FormData) {
  const name = trim(String(formData.get("name") || ""))
  const teamName = trim(String(formData.get("teamName") || "")) // kept for form parity, but not used for host

  if (!name) {
    throw new Error("Please enter your name.")
  }

  const pid = await getOrCreatePid()
  const games = await getGamesCollection()

  // Host is NOT a participant. They only conduct.
  const base: Omit<Game, "_id"> = {
    code: generateCode(),
    createdAt: nowISO(),
    hostId: pid,
    status: "lobby",
    maxParticipants: MAX_PARTICIPANTS,
    budgetCap: BUDGET_CAP,
    maxRoster: MAX_ROSTER,
    participants: [],
    players: [],
    current: null,
    activity: [{ at: nowISO(), type: "game_created", message: `Game created. Host: ${name}` }],
  }

  for (let i = 0; i < 5; i++) {
    try {
      base.code = i === 0 ? base.code : generateCode()
      await games.insertOne(base)
      redirect(`/game/${base.code}`)
    } catch (err: any) {
      if (String(err?.code) === "11000") continue
      throw err
    }
  }
  throw new Error("Unable to create a unique game. Please try again.")
}

export async function joinGame(formData: FormData) {
  const code = trim(String(formData.get("code") || ""))
  const name = trim(String(formData.get("name") || ""))
  const teamName = trim(String(formData.get("teamName") || ""))

  if (!code || code.length !== 6 || !/^\d{6}$/.test(code)) {
    throw new Error("Please enter a valid 6-digit game code.")
  }
  const pid = await getOrCreatePid()
  const games = await getGamesCollection()
  const game = (await games.findOne({ code })) as Game | null
  if (!game) throw new Error("Game not found.")
  if (game.participants.some((p) => p.id === pid)) redirect(`/game/${code}`)
  if (!name || !teamName) throw new Error("Please enter your name and a team name.")
  if (game.status === "ended") throw new Error("This game has ended.")
  if (game.hostId === pid) throw new Error("Host cannot join as a participant. You may spectate and conduct the game.")

  const joined = await games.updateOne(
    {
      code,
      status: { $in: ["lobby", "live"] },
      "participants.id": { $ne: pid },
      $expr: { $lt: [{ $size: { $ifNull: ["$participants", []] } }, { $ifNull: ["$maxParticipants", MAX_PARTICIPANTS] }] },
    },
    {
      $push: {
        participants: {
          id: pid,
          name,
          teamName,
          budgetLeft: game.budgetCap,
          roster: [],
        },
        activity: {
          at: nowISO(),
          type: "player_joined",
          message: `${name} joined as ${teamName}`,
        },
      },
    },
  )

  if (!joined.modifiedCount) {
    const latest = (await games.findOne({ code })) as Game | null
    if (latest?.participants.some((p) => p.id === pid)) redirect(`/game/${code}`)
    if (!latest) throw new Error("Game not found.")
    if (latest.status === "ended") throw new Error("This game has ended.")
    throw new Error(`This room is full (max ${latest.maxParticipants} teams) or no longer accepting players.`)
  }

  redirect(`/game/${code}`)
}

export async function seed200Players(code: string) {
  const pid = await getOrCreatePid()
  const games = await getGamesCollection()
  const game = (await games.findOne({ code })) as Game | null
  if (!game) throw new Error("Game not found.")
  if (game.hostId !== pid) throw new Error("Only the host can add players.")
  if (game.status !== "lobby") throw new Error("You can only add players in the lobby.")

  const existingNames = new Set((game.players || []).map((p) => p.name.toLowerCase()))
  const toAdd: Player[] = SEED_PLAYERS_200.filter((p) => !existingNames.has(p.name.toLowerCase())).map((p) => ({
    id: crypto.randomUUID(),
    name: p.name,
    role: p.role,
    basePrice: p.basePrice,
    status: "available",
  }))

  if (!toAdd.length) throw new Error("Seed players already added.")

  await games.updateOne(
    { code },
    {
      $push: {
        players: { $each: toAdd },
        activity: {
          at: nowISO(),
          type: "players_added",
          message: `${toAdd.length} players added.`,
        },
      },
    },
  )
}

export async function addDefaultPlayers(code: string) {
  // kept for convenience — still available alongside 200 seed.
  const pid = await getOrCreatePid()
  const games = await getGamesCollection()
  const game = (await games.findOne({ code })) as Game | null
  if (!game) throw new Error("Game not found.")
  if (game.hostId !== pid) throw new Error("Only the host can add players.")
  if (game.status !== "lobby") throw new Error("You can only add players in the lobby.")

  const defaults: Player[] = [
    { id: crypto.randomUUID(), name: "Virat Kohli", role: "Batter", basePrice: 2, status: "available" },
    { id: crypto.randomUUID(), name: "Rohit Sharma", role: "Batter", basePrice: 2, status: "available" },
    { id: crypto.randomUUID(), name: "Jasprit Bumrah", role: "Bowler", basePrice: 2, status: "available" },
  ]

  const existingNames = new Set((game.players || []).map((p) => p.name.toLowerCase()))
  const toAdd = defaults.filter((p) => !existingNames.has(p.name.toLowerCase()))
  if (!toAdd.length) throw new Error("Default players already added.")

  await games.updateOne(
    { code },
    {
      $push: {
        players: { $each: toAdd },
        activity: { at: nowISO(), type: "players_added", message: "Default players added." },
      },
    },
  )
}

export async function startAuction(code: string) {
  const pid = await getOrCreatePid()
  const games = await getGamesCollection()
  const game = (await games.findOne({ code })) as Game | null
  if (!game) throw new Error("Game not found.")
  if (game.hostId !== pid) throw new Error("Only the host can start the auction.")
  if (!game.players?.length) throw new Error("Add players before starting the auction.")
  if (!game.participants?.length) throw new Error("At least one team must join before the auction can start.")
  if (game.status !== "lobby") throw new Error("Auction already started.")

  await games.updateOne(
    { code, status: "lobby", players: { $exists: true, $ne: [] }, participants: { $exists: true, $ne: [] } },
    {
      $set: { status: "live" },
      $push: { activity: { at: nowISO(), type: "auction_started", message: "Auction started." } },
    },
  )
}

export async function addPlayersFromText(code: string, text: string) {
  const pid = await getOrCreatePid()
  const games = await getGamesCollection()
  const game = (await games.findOne({ code })) as Game | null
  if (!game) throw new Error("Game not found.")
  if (game.hostId !== pid) throw new Error("Only the host can add players.")
  if (game.status !== "lobby") throw new Error("You can only add players in the lobby.")

  const lines = text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)

  const parsed: Player[] = []
  for (const line of lines) {
    // Format: Name,Role,BasePrice
    const [name, role, baseStr] = line.split(",").map((s) => s.trim())
    if (!name) continue
    const basePrice = Number(baseStr ?? 1)
    if (Number.isNaN(basePrice) || basePrice <= 0) continue
    parsed.push({ id: crypto.randomUUID(), name, role: (role || "Player") as any, basePrice, status: "available" })
  }
  if (!parsed.length) throw new Error("No valid players parsed. Use format: Name,Role,BasePrice")

  const gamesColl = await getGamesCollection()
  const existingNames = new Set((game.players || []).map((p) => p.name.toLowerCase()))
  const toAdd = parsed.filter((p) => !existingNames.has(p.name.toLowerCase()))
  if (!toAdd.length) throw new Error("All provided players already exist.")

  await gamesColl.updateOne(
    { code },
    {
      $push: {
        players: { $each: toAdd },
        activity: { at: nowISO(), type: "players_added", message: `${toAdd.length} players added.` },
      },
    },
  )
}

export async function nominatePlayer(code: string, playerId: string, startPrice?: number) {
  const pid = await getOrCreatePid()
  const games = await getGamesCollection()
  const game = (await games.findOne({ code })) as Game | null
  if (!game) throw new Error("Game not found.")
  if (game.status !== "live") throw new Error("Auction is not live.")
  if (game.hostId !== pid) throw new Error("Only the host can nominate a player.")
  if (game.current) throw new Error("A player is already under auction.")

  const player = (game.players || []).find((p) => p.id === playerId)
  if (!player) throw new Error("Player not found.")
  if (player.status !== "available") throw new Error("Player is not available.")

  const start = typeof startPrice === "number" && startPrice > 0 ? startPrice : player.basePrice

  const nominated = await games.updateOne(
    { code, "players": { $elemMatch: { id: playerId, status: "available" } }, status: "live", current: null },
    {
      $set: {
        current: {
          playerId,
          startPrice: start,
          highestBid: start,
          highestBidderId: undefined,
          expiresAt: inMs(BID_SECONDS),
        },
      },
      $push: {
        activity: { at: nowISO(), type: "player_nominated", message: `${player.name} nominated at ${start} Cr` },
      },
    },
  )
  if (!nominated.modifiedCount) throw new Error("That player is no longer available or another player is already under auction.")
}

export async function placeBid(code: string, bidAmount: number) {
  const pid = await getOrCreatePid()
  const games = await getGamesCollection()
  const game = (await games.findOne({ code })) as Game | null
  if (!game) throw new Error("Game not found.")
  if (game.status !== "live") throw new Error("Auction is not live.")
  if (!game.current) throw new Error("No player is currently under auction.")
  if (!Number.isFinite(bidAmount) || bidAmount <= 0) throw new Error("Enter a valid bid amount.")
  if (game.current.expiresAt <= Date.now()) throw new Error("The bidding timer has ended. The sale is being finalized.")

  const me = game.participants.find((p) => p.id === pid)
  if (!me) throw new Error("You are not a participant in this game.")
  if (me.roster.length >= (game.maxRoster || MAX_ROSTER)) {
    throw new Error(`Roster is full (max ${game.maxRoster || MAX_ROSTER}).`)
  }

  const player = game.players.find((p) => p.id === game.current!.playerId)
  if (!player) throw new Error("Player not found.")

  // Determine minimum valid bid:
  const hasBid = !!game.current.highestBidderId
  const minRequired = hasBid ? Number((game.current.highestBid + BID_INCREMENT).toFixed(2)) : game.current.startPrice
  if (bidAmount < minRequired - 1e-9) {
    throw new Error(`Bid must be at least ${minRequired.toFixed(2)} Cr.`)
  }
  // Enforce increments only after first bid
  if (hasBid) {
    const diff = (bidAmount - game.current.highestBid) / BID_INCREMENT
    if (Math.abs(Math.round(diff) - diff) > 1e-9) {
      throw new Error(`Minimum increment is ${BID_INCREMENT} Cr.`)
    }
  }

  if (bidAmount > me.budgetLeft + 1e-9) {
    throw new Error("Insufficient budget for this bid.")
  }

  const now = Date.now()
  const current = game.current
  const currentBidder = current.highestBidderId
  const filter: Record<string, any> = {
    code,
    status: "live",
    "current.playerId": current.playerId,
    "current.highestBid": current.highestBid,
    "current.expiresAt": { $gt: now },
    participants: { $elemMatch: { id: pid, budgetLeft: { $gte: bidAmount }, [`roster.${(game.maxRoster || MAX_ROSTER) - 1}`]: { $exists: false } } },
  }
  if (currentBidder) filter["current.highestBidderId"] = currentBidder
  else filter["current.highestBidderId"] = null
  const result = await games.updateOne(
    filter,
    {
      $set: {
        "current.highestBid": Number(bidAmount.toFixed(2)),
        "current.highestBidderId": pid,
        "current.expiresAt": now + BID_SECONDS * 1000,
      },
      $push: {
        activity: {
          at: nowISO(),
          type: "bid_placed",
          message: `${me.teamName} bids ${bidAmount.toFixed(2)} Cr for ${player.name}`,
        },
      },
    },
  )
  if (!result.modifiedCount) throw new Error("The bid changed or the timer ended. Refresh and try again.")
}

export async function finalizeSale(code: string) {
  const pid = await getOrCreatePid()
  const games = await getGamesCollection()
  const game = (await games.findOne({ code })) as Game | null
  if (!game) throw new Error("Game not found.")
  if (game.hostId !== pid) throw new Error("Only the host can finalize the sale.")
  if (!game.current) throw new Error("No player under auction.")
  if (game.status !== "live") throw new Error("Auction is not live.")
  if (game.current.expiresAt > Date.now()) throw new Error("Bidding is still open. The player will be sold when the timer ends.")

  const current = game.current
  const player = game.players.find((p) => p.id === current.playerId)
  if (!player) throw new Error("Player not found.")
  const finalizeFilter = {
    code,
    status: "live",
    "current.playerId": current.playerId,
    "current.highestBid": current.highestBid,
    "current.expiresAt": { $lte: Date.now() },
    "players.id": player.id,
  }

  const bidderId = current.highestBidderId
  if (!bidderId) {
    // Mark unsold
    await games.updateOne(
      { ...finalizeFilter, "current.highestBidderId": null },
      {
        $set: {
          current: null,
          "players.$.status": "unsold",
        },
        $push: { activity: { at: nowISO(), type: "player_unsold", message: `${player.name} went unsold.` } },
      },
    )
    return
  }

  const price = Number(current.highestBid.toFixed(2))
  const winner = game.participants.find((p) => p.id === bidderId)
  if (!winner) throw new Error("Winning participant not found.")
  if (winner.roster.length >= (game.maxRoster || MAX_ROSTER)) {
    // if roster full, mark unsold
    await games.updateOne(
      { ...finalizeFilter, "current.highestBidderId": bidderId },
      {
        $set: { current: null, "players.$.status": "unsold" },
        $push: {
          activity: { at: nowISO(), type: "player_unsold", message: `${player.name} unsold (winner roster full).` },
        },
      },
    )
    return
  }
  if (winner.budgetLeft + 1e-9 < price) {
    await games.updateOne(
      { ...finalizeFilter, "current.highestBidderId": bidderId },
      {
        $set: { current: null, "players.$.status": "unsold" },
        $push: {
          activity: { at: nowISO(), type: "player_unsold", message: `${player.name} unsold (insufficient funds).` },
        },
      },
    )
    return
  }

  await games.updateOne(
    {
      ...finalizeFilter,
      "current.highestBidderId": bidderId,
      participants: { $elemMatch: { id: bidderId, budgetLeft: { $gte: price }, [`roster.${(game.maxRoster || MAX_ROSTER) - 1}`]: { $exists: false } } },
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
          at: nowISO(),
          type: "player_sold",
          message: `${player.name} sold to ${winner.teamName} for ${price.toFixed(2)} Cr.`,
        },
      },
    },
    {
      arrayFilters: [{ "w.id": bidderId }],
    },
  )
}

export async function endAuction(code: string) {
  const pid = await getOrCreatePid()
  const games = await getGamesCollection()
  const game = (await games.findOne({ code })) as Game | null
  if (!game) throw new Error("Game not found.")
  if (game.hostId !== pid) throw new Error("Only the host can end the auction.")
  if (game.status === "ended") return
  if (game.current) throw new Error("Let the current player finish before ending the auction.")

  await games.updateOne(
    { code, status: "live", current: null },
    {
      $set: { status: "ended", current: null },
      $push: { activity: { at: nowISO(), type: "auction_ended", message: "Auction ended." } },
    },
  )
}
