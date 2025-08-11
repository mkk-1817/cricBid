"use client"

import type React from "react"

import { useTransition } from "react"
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

  function onCreateSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    startTransition(async () => {
      try {
        await createGame(form)
      } catch (err: any) {
        toast({ title: "Error", description: err?.message || "Failed to create game", variant: "destructive" })
      }
    })
  }

  function onJoinSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    startTransition(async () => {
      try {
        await joinGame(form)
      } catch (err: any) {
        toast({ title: "Error", description: err?.message || "Failed to join game", variant: "destructive" })
      }
    })
  }

  return (
    <main className="min-h-[calc(100vh-4rem)] flex items-center justify-center p-4">
      <Card className="w-full max-w-3xl">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl">Cricket Auction</CardTitle>
          <CardDescription>
            Create or join a room with a 6-digit code. Up to 8 teams participate. Budget: 80 Cr per team. Roster cap:
            15.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="create" className="w-full">
            <TabsList className="grid grid-cols-2">
              <TabsTrigger value="create">Create Game (Host)</TabsTrigger>
              <TabsTrigger value="join">Join Game (Participant)</TabsTrigger>
            </TabsList>
            <TabsContent value="create">
              <form onSubmit={onCreateSubmit} className="grid gap-4 pt-4">
                <div className="grid gap-2">
                  <Label htmlFor="name">Your Name</Label>
                  <Input id="name" name="name" placeholder="e.g., Khaleef" required />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="teamName">Team Name (optional)</Label>
                  <Input id="teamName" name="teamName" placeholder="For display in activity log" />
                </div>
                <Button type="submit" disabled={isPending} className="w-full">
                  {isPending ? "Creating..." : "Create Game"}
                </Button>
              </form>
            </TabsContent>
            <TabsContent value="join">
              <form onSubmit={onJoinSubmit} className="grid gap-4 pt-4">
                <div className="grid gap-2">
                  <Label htmlFor="code">Game Code</Label>
                  <Input
                    id="code"
                    name="code"
                    inputMode="numeric"
                    pattern="\d{6}"
                    placeholder="6-digit code"
                    required
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="name-j">Your Name</Label>
                  <Input id="name-j" name="name" placeholder="e.g., Arjun" required />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="teamName-j">Team Name</Label>
                  <Input id="teamName-j" name="teamName" placeholder="e.g., Mumbai Indians" required />
                </div>
                <Button type="submit" disabled={isPending} className="w-full">
                  {isPending ? "Joining..." : "Join Game"}
                </Button>
              </form>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </main>
  )
}
