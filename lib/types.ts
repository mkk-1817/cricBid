export type GameStatus = "lobby" | "live" | "ended"

export type RosterItem = {
  playerId: string
  name: string
  price: number // in Crores (Cr)
}

export type Participant = {
  id: string
  name: string
  teamName: string
  budgetLeft: number // in Crores (Cr)
  roster: RosterItem[]
}

export type Player = {
  id: string
  name: string
  role?: string
  basePrice: number // in Crores (Cr)
  status: "available" | "sold" | "unsold"
  soldTo?: string // participantId
  soldPrice?: number // in Cr
}

export type ActivityEvent = {
  at: string // ISO date
  type:
    | "game_created"
    | "player_joined"
    | "auction_started"
    | "players_added"
    | "player_nominated"
    | "bid_placed"
    | "player_sold"
    | "player_unsold"
    | "auction_ended"
    | "timer_expired"
  message: string
}

export type CurrentAuction = {
  playerId: string
  startPrice: number
  highestBid: number
  highestBidderId?: string
  expiresAt: number // epoch ms, 30s timer
}

export type Game = {
  _id?: unknown
  code: string
  createdAt: string
  hostId: string
  status: GameStatus
  maxParticipants: number
  budgetCap: number // in Cr
  maxRoster: number // players per team
  participants: Participant[]
  players: Player[]
  current?: CurrentAuction | null
  activity: ActivityEvent[]
}
