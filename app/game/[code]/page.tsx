"use client"

import { useEffect, useMemo, useRef, useState, useTransition } from "react"
import { useParams } from "next/navigation"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import { Users, Wallet, Gavel, Trophy, Info, Timer, Swords } from "lucide-react"
import { useToast } from "@/hooks/use-toast"
import type { Game, Player, Participant } from "@/lib/types"
import { formatCr, parseCr } from "@/lib/format"
import {
  addPlayersFromText,
  endAuction,
  nominatePlayer,
  placeBid,
  seed200Players,
  startAuction,
} from "@/app/actions/game-actions"

type Me = { pid: string } | null

const BID_SECONDS = 30
const MAX_ROSTER = 15

// Cricket color palette
const palette = ["#4ba879", "#c29a51", "#6092aa", "#bc755a", "#a66d81", "#7b9b68", "#7884b1", "#b1844e"]

// --- Header ---
function CricBidHeader() {
  return (
    <header className="room-topbar">
      <div className="room-topbar-inner"><a href="/" className="brand"><span className="brand-mark"><Gavel size={18} /></span><span>cric<span className="brand-accent">bid</span></span></a><span className="nav-live"><span className="live-dot" /> LIVE AUCTION ROOM</span></div>
    </header>
  )
}

// --- Round Table UI for Participants ---
function RoundTable({ participants, nominatedId, onBid, myParticipant }: {
  participants: Participant[]
  nominatedId?: string
  onBid: () => void
  myParticipant?: Participant
}) {
  const radius = 180
  const center = 220
  const nominatedIndex = participants.findIndex(p => p.id === nominatedId)
  return (
    <div className="relative w-[440px] h-[440px] mx-auto my-8">
      {/* Players around the table */}
      {participants.map((p, i) => {
        const angle = (2 * Math.PI * i) / participants.length
        const x = center + radius * Math.cos(angle) - 50
        const y = center + radius * Math.sin(angle) - 30
        return (
          <div
            key={p.id}
            className="absolute flex flex-col items-center"
            style={{
              left: x,
              top: y,
              width: 100,
              zIndex: 1,
            }}
          >
            <div
              className="rounded-full shadow-lg px-4 py-2 font-semibold border-4"
              style={{
                background: palette[i % palette.length],
                color: "#fff",
                borderColor: nominatedIndex === i ? "#FFD600" : "#fff",
                fontSize: nominatedIndex === i ? "1.2rem" : "1rem",
                boxShadow: nominatedIndex === i ? "0 0 16px #FFD600" : undefined,
                transition: "all 0.2s",
              }}
            >
              {p.teamName}
            </div>
            <span className="text-xs mt-1" style={{ color: palette[i % palette.length] }}>{p.name}</span>
          </div>
        )
      })}
      {/* Nominated player in the center */}
      {nominatedIndex !== -1 && (
        <div className="absolute left-[170px] top-[170px] w-[100px] h-[100px] flex flex-col items-center justify-center rounded-full bg-[#FFD600] shadow-2xl border-4 border-[#1B5E20] z-10">
          <span className="font-bold text-[#1B5E20] text-lg">{participants[nominatedIndex]?.teamName}</span>
          <span className="text-xs text-[#0288D1]">{participants[nominatedIndex]?.name}</span>
          <Button
            className="mt-2 bg-[#0288D1] hover:bg-[#1565C0] text-white px-3 py-1 text-xs"
            onClick={onBid}
            disabled={!myParticipant}
            style={{ borderRadius: 20 }}
          >
            Place Bid
          </Button>
        </div>
      )}
    </div>
  )
}

export default function GamePage() {
  const { code } = useParams<{ code: string }>()
  const [game, setGame] = useState<Game | null>(null)
  const [me, setMe] = useState<Me>(null)
  const [loading, setLoading] = useState(true)
  const [isPending, startTransition] = useTransition()
  const { toast } = useToast()
  const [bidInput, setBidInput] = useState("")
  const pollRef = useRef<number | null>(null)
  const [now, setNow] = useState(Date.now())

  async function fetchMe() {
    try {
      const res = await fetch("/api/me", { cache: "no-store" })
      if (!res.ok) return
      const data = (await res.json()) as { pid: string }
      setMe(data)
    } catch {}
  }

  async function fetchGame() {
    try {
      const res = await fetch(`/api/games/${code}?t=${Date.now()}`, { cache: "no-store" })
      if (!res.ok) {
        setGame(null)
        return
      }
      const data = (await res.json()) as Game
      setGame(data)
    } catch (e) {
      // ignore transient errors
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchMe()
    fetchGame()
    pollRef.current = window.setInterval(() => {
      fetchGame()
      setNow(Date.now())
    }, 1000)
    const raf = window.setInterval(() => setNow(Date.now()), 250) // smooth timer
    return () => {
      if (pollRef.current) window.clearInterval(pollRef.current)
      window.clearInterval(raf)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code])

  const isHost = useMemo(() => {
    if (!game || !me) return false
    return game.hostId === me.pid
  }, [game, me])

  const myParticipant = useMemo<Participant | undefined>(() => {
    if (!game || !me) return undefined
    return game.participants.find((p) => p.id === me.pid)
  }, [game, me])

  function onError(err: any, fallback = "Something went wrong") {
    toast({ title: "Error", description: err?.message || fallback, variant: "destructive" })
  }

  function onSuccess(msg: string) {
    toast({ title: "Success", description: msg })
  }

  const currentPlayer: Player | undefined = useMemo(() => {
    if (!game?.current) return undefined
    return game.players.find((p) => p.id === game.current!.playerId)
  }, [game])

  const timeLeftMs = useMemo(() => {
    if (!game?.current?.expiresAt) return 0
    return Math.max(0, game.current.expiresAt - now)
  }, [game, now])
  const timeLeftSec = Math.ceil(timeLeftMs / 1000)
  const ringPercent = Math.min(100, Math.max(0, (timeLeftMs / (BID_SECONDS * 1000)) * 100))

  function HostControls() {
    if (!game) return null

    return (
      <div className="flex flex-wrap gap-2">
        {game.status === "lobby" ? (
          <>
            <Button
              variant="secondary"
              disabled={isPending}
              onClick={() =>
                startTransition(async () => {
                  try {
                    await seed200Players(String(code))
                    onSuccess("Added 200 players")
                    fetchGame()
                  } catch (e: any) {
                    onError(e, "Failed to add 200 players")
                  }
                })
              }
            >
              Seed 200 Players
            </Button>
            <AddPlayersDialog
              code={String(code)}
              afterAdd={() => {
                onSuccess("Players added")
                fetchGame()
              }}
              onError={onError}
            />
            <Button
              disabled={isPending || !game.players.length || !game.participants.length}
              onClick={() =>
                startTransition(async () => {
                  try {
                    await startAuction(String(code))
                    onSuccess("Auction started")
                    fetchGame()
                  } catch (e: any) {
                    onError(e, "Failed to start auction")
                  }
                })
              }
            >
              Start Auction
            </Button>
          </>
        ) : null}
        {game.status === "live" ? (
          <>
            <Button
              variant="outline"
              disabled={isPending || Boolean(game.current)}
              onClick={() =>
                startTransition(async () => {
                  try {
                    await endAuction(String(code))
                    onSuccess("Auction ended")
                    fetchGame()
                  } catch (e: any) {
                    onError(e, "Failed to end auction")
                  }
                })
              }
            >
              End Auction
            </Button>
          </>
        ) : null}
      </div>
    )
  }

  function NominateButton({ p }: { p: Player }) {
    if (!isHost || !game) return null
    const disabled = game.current != null || p.status !== "available" || game.status !== "live"
    return (
      <Button
        size="sm"
        variant="secondary"
        disabled={disabled || isPending}
        onClick={() =>
          startTransition(async () => {
            try {
              await nominatePlayer(String(code), p.id, p.basePrice)
              onSuccess(`Nominated ${p.name}`)
              setBidInput(String(p.basePrice.toFixed(2)))
              fetchGame()
            } catch (e: any) {
              onError(e)
            }
          })
        }
      >
        Nominate
      </Button>
    )
  }

  function CountdownRing() {
    return (
      <div className="relative w-28 h-28">
        <div
          className="absolute inset-0 rounded-full"
          style={{
            background: `conic-gradient(rgb(250 204 21) ${ringPercent}%, rgb(31 41 55) ${ringPercent}% 100%)`,
          }}
          aria-hidden="true"
        />
        <div className="absolute inset-2 rounded-full bg-gray-900 flex items-center justify-center">
          <div className="text-2xl font-bold tabular-nums text-white">{timeLeftSec}s</div>
        </div>
      </div>
    )
  }

  function BiddingPanel() {
    if (!game) return null
    if (game.status === "ended") {
      return (
        <Card className="overflow-hidden">
          <div className="room-hero-band p-4 text-white"><div className="flex items-center gap-2 text-lg font-semibold"><Trophy className="h-5 w-5" />Auction complete</div><div className="text-sm opacity-80">The final sales and team rosters are available below.</div></div>
          <CardContent className="p-4"><div className="room-muted text-sm">This room is read-only.</div></CardContent>
        </Card>
      )
    }
    if (game.status === "lobby") {
      return (
        <Card className="overflow-hidden">
          <div className="room-hero-band p-4 text-white">
            <div className="flex items-center gap-2 text-lg font-semibold">
              <Gavel className="w-5 h-5" />
              Auction Lobby
            </div>
            <div className="text-sm opacity-90">Waiting for the host to start the auction.</div>
          </div>
          <CardContent className="p-4"></CardContent>
        </Card>
      )
    }

    // --- Host: Only see participants list and controls, not bidding UI ---
    if (isHost) {
      return (
        <Card className="overflow-hidden">
          <div className="room-hero-band p-4 text-white">
            <div className="flex items-center gap-2 text-lg font-semibold">
              <Users className="w-5 h-5" />
              Participants List
            </div>
            <div className="text-sm opacity-90">You are the host. You can only seed/add players and monitor the game.</div>
          </div>
          <CardContent className="p-4">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Team</TableHead>
                  <TableHead>Owner</TableHead>
                  <TableHead className="text-right">Budget Left</TableHead>
                  <TableHead className="text-right">Players</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {game.participants.map((p, i) => (
                  <TableRow
                    key={p.id}
                    className={p.id === me?.pid ? "room-highlight-row" : ""}
                    style={{
                      color: p.id === me?.pid ? "#fff" : undefined,
                      transition: "background 0.2s"
                    }}
                  >
                    <TableCell className="font-medium">{p.teamName}</TableCell>
                    <TableCell>{p.name}</TableCell>
                    <TableCell className="text-right">
                      <span className="inline-flex items-center gap-1">
                        <Wallet className="w-4 h-4" />
                        {formatCr(p.budgetLeft)}
                      </span>
                    </TableCell>
                    <TableCell className="text-right">{p.roster.length}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )
    }

    // --- Participant: See round table and bidding UI ---
    return (
      <Card className="overflow-hidden">
        <div className="room-hero-band p-4 text-white">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-lg font-semibold">
              <Gavel className="w-5 h-5" />
              Live Auction
            </div>
            <div className="flex items-center gap-1 text-sm">
              <Timer className="w-4 h-4" />
              30s per player
            </div>
          </div>
        </div>
        <CardContent className="p-4 md:p-6 grid gap-4">
          {/* Round Table UI */}
          <RoundTable
            participants={game.participants}
            nominatedId={game.current?.highestBidderId}
            onBid={() => {
              // Focus bid input or scroll to bid panel
              document.getElementById("bid")?.focus()
            }}
            myParticipant={myParticipant}
          />

          {currentPlayer && game.current ? (
            <div className="grid grid-cols-1 md:grid-cols-[auto_1fr] gap-4 md:gap-6 items-center">
              <CountdownRing />
              <div className="grid gap-2">
                <div className="flex items-center gap-2">
                  <div className="text-xl font-semibold">{currentPlayer.name}</div>
                  <Badge variant="outline">{currentPlayer.role || "Player"}</Badge>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <Badge variant="secondary">Base: {formatCr(game.current.startPrice)}</Badge>
                  <Badge>Highest: {formatCr(game.current.highestBid)}</Badge>
                  <Badge variant="outline">
                    {game.current.highestBidderId
                      ? `By: ${game.participants.find((p) => p.id === game.current!.highestBidderId)?.teamName || "—"}`
                      : "No bids yet"}
                  </Badge>
                </div>
              </div>
            </div>
          ) : (
            <div className="text-sm text-muted-foreground">
              No player is currently under auction. Host can nominate.
            </div>
          )}

          <Separator />

          <div className="grid md:grid-cols-[1fr_auto] gap-3">
            <div className="grid gap-2">
              <Label htmlFor="bid">Your Bid (Cr)</Label>
              <Input
                id="bid"
                inputMode="decimal"
                placeholder={
                  game?.current
                    ? Number(
                        game.current.highestBidderId ? game.current.highestBid + 0.25 : game.current.startPrice,
                      ).toFixed(2)
                    : "0.00"
                }
                value={bidInput}
                onChange={(e) => setBidInput(e.target.value)}
                disabled={!myParticipant || !game?.current || timeLeftMs <= 0}
              />
              <div className="flex flex-wrap gap-2">
                {[0.25, 0.5, 1].map((inc) => (
                  <Button
                    key={inc}
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      if (!game?.current) return
                      const base =
                        game.current.highestBidderId != null
                          ? Number((game.current.highestBid + inc).toFixed(2))
                          : Number((game.current.startPrice + (inc - 0.25 >= 0 ? inc - 0.25 : 0)).toFixed(2))
                      setBidInput(base.toFixed(2))
                    }}
                    disabled={!myParticipant || !game?.current || timeLeftMs <= 0}
                  >
                    +{inc} Cr
                  </Button>
                ))}
              </div>
              {myParticipant ? (
                <div className="text-xs text-muted-foreground flex items-center gap-4">
                  <span className="inline-flex items-center gap-1">
                    <Wallet className="w-4 h-4" />
                    Budget: {formatCr(myParticipant.budgetLeft)}
                  </span>
                  <span>Slots left: {Math.max(0, (game?.maxRoster || MAX_ROSTER) - myParticipant.roster.length)}</span>
                </div>
              ) : isHost ? (
                <div className="text-xs text-muted-foreground">You are the host and cannot bid.</div>
              ) : null}
            </div>
            <div className="flex items-end">
              <Button
                className="w-full md:w-auto"
                disabled={
                  !myParticipant ||
                  !game?.current ||
                  timeLeftMs <= 0 ||
                  isPending ||
                  myParticipant.roster.length >= (game?.maxRoster || MAX_ROSTER)
                }
                onClick={() =>
                  startTransition(async () => {
                    try {
                      if (!game?.current) return
                      // Determine minimum allowed
                      const hasBid = !!game.current.highestBidderId
                      const minRequired = hasBid
                        ? Number((game.current.highestBid + 0.25).toFixed(2))
                        : game.current.startPrice
                      const amt = parseCr(bidInput) ?? minRequired
                      await placeBid(String(code), amt)
                      onSuccess("Bid placed")
                      setBidInput((amt + 0.25).toFixed(2))
                      fetchGame()
                    } catch (e: any) {
                      onError(e, "Failed to place bid")
                    }
                  })
                }
              >
                Place Bid
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    )
  }

  if (loading) {
    return (
      <main className="room-shell p-4 max-w-6xl mx-auto">
        <div className="text-sm text-muted-foreground">Loading game...</div>
      </main>
    )
  }

  if (!game) {
    return (
      <main className="room-shell min-h-screen p-4 grid place-items-center">
        <Card className="w-full max-w-md">
          <CardHeader><CardTitle>Room unavailable</CardTitle><CardDescription>This room code may be incorrect or the room may have been removed.</CardDescription></CardHeader>
          <CardContent><Button asChild><a href="/">Return to CricBid</a></Button></CardContent>
        </Card>
      </main>
    )
  }

  return (
    <main className="room-shell">
      <CricBidHeader />
      <div className="room-main grid gap-4">
        <header className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold flex items-center gap-2">
              Room #{game.code}
              <Badge variant={game.status === "live" ? "default" : game.status === "ended" ? "destructive" : "secondary"}>
                {game.status.toUpperCase()}
              </Badge>
            </h1>
            <p className="text-sm text-muted-foreground">
              Share the code. Up to 8 teams. Budget cap 80 Cr. Roster cap {game.maxRoster}.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {isHost ? <Badge variant="outline">You are the Host</Badge> : <Badge variant="outline">Participant</Badge>}
            <Button
              variant="outline"
              onClick={() => {
                navigator.clipboard.writeText(window.location.href)
                toast({ title: "Copied", description: "Shareable link copied to clipboard." })
              }}
            >
              Copy Link
            </Button>
          </div>
        </header>

        {game.status === "lobby" ? (
          <Card className="room-readiness">
            <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="font-semibold">{isHost ? "Get your auction ready" : "You’re in the auction lobby"}</div>
                <div className="room-muted text-sm">{game.players.length} players loaded · {game.participants.length}/{game.maxParticipants} teams joined</div>
              </div>
              <div className="flex flex-wrap gap-2 text-xs">
                <Badge variant={game.players.length ? "default" : "secondary"}>{game.players.length ? "Player pool ready" : "Add a player pool"}</Badge>
                <Badge variant={game.participants.length ? "default" : "secondary"}>{game.participants.length ? "Team joined" : "Waiting for teams"}</Badge>
                {isHost && <Badge variant={game.players.length && game.participants.length ? "default" : "outline"}>{game.players.length && game.participants.length ? "Ready to start" : "Complete both steps to start"}</Badge>}
              </div>
            </CardContent>
          </Card>
        ) : null}
        {game.status === "ended" ? (
          <Card className="room-ended-banner"><CardContent className="grid gap-4 p-4 sm:grid-cols-[1fr_auto] sm:items-center"><div><div className="font-semibold">Auction complete</div><div className="room-muted text-sm">Review the final sales and each team roster below. This room is read-only.</div></div><div className="flex gap-5"><div><div className="text-lg font-semibold">{game.players.filter((p) => p.status === "sold").length}</div><div className="room-muted text-xs">Sold</div></div><div><div className="text-lg font-semibold">{game.players.filter((p) => p.status === "unsold").length}</div><div className="room-muted text-xs">Unsold</div></div><div><div className="text-lg font-semibold">{formatCr(game.players.reduce((sum, p) => sum + (p.soldPrice || 0), 0))}</div><div className="room-muted text-xs">Total spent</div></div></div></CardContent></Card>
        ) : null}

        <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <Card className="lg:col-span-2">
            <CardHeader className="flex flex-row items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5" />
                <CardTitle>Participants</CardTitle>
              </div>
              <HostControls />
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Team</TableHead>
                    <TableHead>Owner</TableHead>
                    <TableHead className="text-right">Budget Left</TableHead>
                    <TableHead className="text-right">Players</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {game.participants.map((p, i) => (
                    <TableRow
                      key={p.id}
                    className={p.id === me?.pid ? "room-highlight-row" : ""}
                      style={{
                        color: p.id === me?.pid ? "#fff" : undefined,
                        transition: "background 0.2s"
                      }}
                    >
                      <TableCell className="font-medium">{p.teamName}</TableCell>
                      <TableCell>{p.name}</TableCell>
                      <TableCell className="text-right">
                        <span className="inline-flex items-center gap-1">
                          <Wallet className="w-4 h-4" />
                          {formatCr(p.budgetLeft)}
                        </span>
                      </TableCell>
                      <TableCell className="text-right">{p.roster.length}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div className="flex items-center gap-2">
                <Trophy className="w-5 h-5" />
                <CardTitle>Your Roster</CardTitle>
              </div>
              <CardDescription>{myParticipant ? "Your team purchases" : "Join to start bidding"}</CardDescription>
            </CardHeader>
            <CardContent>
              <ScrollArea className="max-h-[260px] pr-3">
                <div className="grid gap-2 text-sm">
                  {myParticipant?.roster.length ? (
                    myParticipant.roster.map((r) => (
                      <div key={r.playerId} className="flex items-center justify-between">
                        <span>{r.name}</span>
                        <span className="font-medium">{formatCr(r.price)}</span>
                      </div>
                    ))
                  ) : (
                    <div className="text-muted-foreground text-sm">No players yet.</div>
                  )}
                </div>
              </ScrollArea>
            </CardContent>
          </Card>
        </section>

        <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2">
            <BiddingPanel />
          </div>

          <Card className="min-h-[305px]">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Info className="w-5 h-5" />
                Players
              </CardTitle>
              <CardDescription>Nominate when live.</CardDescription>
            </CardHeader>
            <CardContent>
              <ScrollArea className="max-h-[360px] pr-3">
                <div className="grid gap-2">
                  {game.players.filter((p) => p.status === "available").length === 0 ? <div className="text-sm text-muted-foreground">No available players.</div> : null}
                  {game.players
                    .filter((p) => p.status === "available")
                    .map((p) => (
                      <div key={p.id} className="room-player-row flex items-center justify-between gap-2 border rounded-md p-2">
                        <div className="space-y-0.5">
                          <div className="font-medium leading-tight">{p.name}</div>
                          <div className="text-xs text-muted-foreground">
                            {(p.role || "Player") + " • Base " + formatCr(p.basePrice)}
                          </div>
                        </div>
                        <NominateButton p={p} />
                      </div>
                    ))}
                </div>
              </ScrollArea>
              <Separator className="my-4" />
              <div className="mb-2 text-sm font-medium">Sold players · {game.players.filter((p) => p.status === "sold").length}</div>
              <ScrollArea className="max-h-[150px] pr-3">
                <div className="grid gap-2 text-sm">
                  {game.players.filter((p) => p.status === "sold").length === 0 ? <div className="text-sm text-muted-foreground">Sales will appear here as lots close.</div> : null}
                  {game.players.filter((p) => p.status === "sold").map((p) => (
                    <div key={p.id} className="flex items-center justify-between gap-2">
                      <span className="truncate">{p.name}</span>
                      <span className="room-muted truncate text-xs">{game.participants.find((t) => t.id === p.soldTo)?.teamName || "Team"}</span>
                      <span className="font-medium">{formatCr(p.soldPrice || 0)}</span>
                    </div>
                  ))}
                </div>
              </ScrollArea>
              <Separator className="my-4" />
              <div className="mb-2 text-sm font-medium">Unsold players ({game.players.filter((p) => p.status === "unsold").length})</div>
              <ScrollArea className="max-h-[100px] pr-3">
                <div className="grid gap-2 text-sm">
                  {game.players.filter((p) => p.status === "unsold").length === 0 ? <div className="text-sm text-muted-foreground">No unsold players.</div> : null}
                  {game.players.filter((p) => p.status === "unsold").map((p) => <div key={p.id} className="flex items-center justify-between"><span>{p.name}</span><span className="room-muted text-xs">Unsold</span></div>)}
                </div>
              </ScrollArea>
            </CardContent>
          </Card>
        </section>

        <section className="grid grid-cols-1 gap-4">
          <Card>
            <CardHeader className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Swords className="w-5 h-5" />
                <CardTitle>Teams & Rosters</CardTitle>
              </div>
              <CardDescription>Host can monitor all teams</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {game.participants.map((t, i) => (
                  <div key={t.id} className="room-team-card border rounded-lg p-3 shadow">
                    <div className="flex items-center justify-between">
                      <div className="font-semibold">{t.teamName}</div>
                      <div className="text-xs text-muted-foreground">{formatCr(t.budgetLeft)}</div>
                    </div>
                    <div className="text-xs text-muted-foreground">Owner: {t.name}</div>
                    <Separator className="my-2" />
                    <div className="text-sm space-y-1 max-h-48 overflow-y-auto pr-2">
                      {t.roster.length ? (
                        t.roster.map((r) => (
                          <div key={r.playerId} className="flex items-center justify-between">
                            <span>{r.name}</span>
                            <span className="font-medium">{formatCr(r.price)}</span>
                          </div>
                        ))
                      ) : (
                        <div className="text-muted-foreground text-xs">No players yet</div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </section>
      </div>
    </main>
  )
}

function AddPlayersDialog({
  code,
  afterAdd,
  onError,
}: {
  code: string
  afterAdd: () => void
  onError: (e: any, fallback?: string) => void
}) {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState("")
  const [isPending, startTransition] = useTransition()

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">Add Players (CSV)</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add Players</DialogTitle>
        </DialogHeader>
        <div className="grid gap-2">
          <Label htmlFor="players">One per line: Name,Role,BasePrice (Cr)</Label>
          <Textarea
            id="players"
            placeholder={"e.g.\nShubman Gill,Batter,1.5\nIshan Kishan,WK-Batter,1.0"}
            rows={8}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button
              onClick={() =>
                startTransition(async () => {
                  try {
                    await addPlayersFromText(code, text)
                    setOpen(false)
                    setText("")
                    afterAdd()
                  } catch (e: any) {
                    onError(e, "Failed to add players")
                  }
                })
              }
              disabled={isPending || !text.trim()}
            >
              Add
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
