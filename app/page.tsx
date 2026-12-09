"use client"

import type React from "react"
import { useTransition } from "react"
import { ArrowUpRight, CircleDot, Gavel, Shield, Sparkles, Trophy, Users } from "lucide-react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Label } from "@/components/ui/label"
import { useToast } from "@/hooks/use-toast"
import { createGame, joinGame } from "./actions/game-actions"

export default function HomePage() {
  const [isPending, startTransition] = useTransition()
  const { toast } = useToast()

  function onSubmit(e: React.FormEvent<HTMLFormElement>, action: typeof createGame | typeof joinGame) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    startTransition(async () => {
      try {
        await action(form)
      } catch (err: any) {
        toast({ title: "Couldn't open the room", description: err?.message || "Please try again.", variant: "destructive" })
      }
    })
  }

  return (
    <main className="landing-shell">
      <div className="landing-noise" aria-hidden="true" />
      <nav className="site-nav">
        <a className="brand" href="/" aria-label="CricBid home"><span className="brand-mark"><Gavel size={19} /></span><span>cric<span className="brand-accent">bid</span></span></a>
        <div className="nav-live"><span className="live-dot" /> BUILT FOR GAME NIGHT</div>
      </nav>

      <section className="hero-grid">
        <div className="hero-copy">
          <div className="eyebrow"><Sparkles size={14} /> YOUR LEAGUE. YOUR AUCTION.</div>
          <h1>Pick your squad.<br /><span>Own the season.</span></h1>
          <p className="hero-description">Bring your cricket crew together for a live player auction. Set your strategy, back your picks, and build a team worth cheering for.</p>
          <div className="hero-proof">
            <div className="proof-item"><Users size={17} /><span>Up to <b>8 teams</b></span></div>
            <span className="proof-divider" />
            <div className="proof-item"><Trophy size={17} /><span><b>₹80 Cr</b> budget each</span></div>
            <span className="proof-divider" />
            <div className="proof-item"><Shield size={17} /><span><b>15 player</b> squads</span></div>
          </div>
          <div className="hero-note"><CircleDot size={15} /> One host runs the room. Everyone else fights for the picks.</div>
        </div>

        <Card className="entry-card">
          <CardHeader className="entry-heading">
            <div className="entry-icon"><Gavel size={20} /></div>
            <div><CardTitle>Get in the game</CardTitle><CardDescription>Start a new auction or jump into your room.</CardDescription></div>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="create" className="w-full">
              <TabsList className="entry-tabs grid grid-cols-2">
                <TabsTrigger value="create">Host a room</TabsTrigger>
                <TabsTrigger value="join">Join a room</TabsTrigger>
              </TabsList>
              <TabsContent value="create">
                <form onSubmit={(e) => onSubmit(e, createGame)} className="entry-form">
                  <div className="form-intro"><h2>Call the auction.</h2><p>You’ll run the room and bring the player pool.</p></div>
                  <div className="field"><Label htmlFor="name">Your name</Label><Input id="name" name="name" placeholder="e.g. Khaleef" autoComplete="name" required /></div>
                  <div className="field"><Label htmlFor="teamName">Your team <span className="optional">OPTIONAL</span></Label><Input id="teamName" name="teamName" placeholder="e.g. The Boundary Breakers" /></div>
                  <Button type="submit" disabled={isPending} className="cta-button">{isPending ? "Opening your room…" : <>Create auction room <ArrowUpRight size={17} /></>}</Button>
                  <p className="form-footnote">You’ll get a room link to share with your players.</p>
                </form>
              </TabsContent>
              <TabsContent value="join">
                <form onSubmit={(e) => onSubmit(e, joinGame)} className="entry-form">
                  <div className="form-intro"><h2>Make your move.</h2><p>Enter the room code and claim your team. Returning on this browser? We’ll reopen your existing team.</p></div>
                  <div className="field"><Label htmlFor="code">Six-digit room code</Label><Input id="code" name="code" className="code-input" inputMode="numeric" pattern="\d{6}" maxLength={6} placeholder="000 000" required /></div>
                  <div className="field"><Label htmlFor="name-j">Your name <span className="optional">NEW TEAM ONLY</span></Label><Input id="name-j" name="name" placeholder="e.g. Arjun" autoComplete="name" /></div>
                  <div className="field"><Label htmlFor="teamName-j">Team name <span className="optional">NEW TEAM ONLY</span></Label><Input id="teamName-j" name="teamName" placeholder="e.g. Mumbai Mavericks" /></div>
                  <Button type="submit" disabled={isPending} className="cta-button">{isPending ? "Joining the room…" : <>Join the auction <ArrowUpRight size={17} /></>}</Button>
                </form>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </section>

      <section className="how-section">
        <div className="section-label">THE PLAYBOOK</div>
        <div className="steps-grid">
          <article className="step-card"><span className="step-number">01</span><h3>Set the stage</h3><p>Host a room and add the players your league wants to bid on.</p></article>
          <article className="step-card"><span className="step-number">02</span><h3>Build your squad</h3><p>Invite up to seven teams and make every crore count.</p></article>
          <article className="step-card"><span className="step-number">03</span><h3>Back your picks</h3><p>Bid live, watch the clock, and take home your dream XI.</p></article>
        </div>
      </section>
      <footer className="site-footer"><a className="brand footer-brand" href="/"><span className="brand-mark"><Gavel size={15} /></span><span>cric<span className="brand-accent">bid</span></span></a><span>Made for the love of the game.</span><span>₹80 Cr purse · 15-player roster</span></footer>
    </main>
  )
}
