export type PlayerSeed = { name: string; role: "Batter" | "Bowler" | "All-Rounder" | "WK-Batter"; basePrice: number }

// Some well-known names (sample), then fill up to 200 with generated domestic players.
// Base price values are in Crores.
const STARS: PlayerSeed[] = [
  { name: "Virat Kohli", role: "Batter", basePrice: 2 },
  { name: "Rohit Sharma", role: "Batter", basePrice: 2 },
  { name: "Jasprit Bumrah", role: "Bowler", basePrice: 2 },
  { name: "Hardik Pandya", role: "All-Rounder", basePrice: 1.5 },
  { name: "Ravindra Jadeja", role: "All-Rounder", basePrice: 1.5 },
  { name: "Rishabh Pant", role: "WK-Batter", basePrice: 1.5 },
  { name: "KL Rahul", role: "WK-Batter", basePrice: 1.25 },
  { name: "Suryakumar Yadav", role: "Batter", basePrice: 1.5 },
  { name: "Shubman Gill", role: "Batter", basePrice: 1.25 },
  { name: "Ishan Kishan", role: "WK-Batter", basePrice: 1.0 },
  { name: "Mohammed Shami", role: "Bowler", basePrice: 1.25 },
  { name: "Yuzvendra Chahal", role: "Bowler", basePrice: 1.0 },
  { name: "Kuldeep Yadav", role: "Bowler", basePrice: 1.0 },
  { name: "Bhuvneshwar Kumar", role: "Bowler", basePrice: 1.0 },
  { name: "Axar Patel", role: "All-Rounder", basePrice: 1.0 },
  { name: "Sanju Samson", role: "WK-Batter", basePrice: 1.0 },
  { name: "Shreyas Iyer", role: "Batter", basePrice: 1.25 },
  { name: "Ruturaj Gaikwad", role: "Batter", basePrice: 0.75 },
  { name: "Prithvi Shaw", role: "Batter", basePrice: 0.75 },
  { name: "Washington Sundar", role: "All-Rounder", basePrice: 0.75 },
  { name: "Deepak Chahar", role: "Bowler", basePrice: 0.75 },
  { name: "Shardul Thakur", role: "All-Rounder", basePrice: 0.75 },
  { name: "Arshdeep Singh", role: "Bowler", basePrice: 0.75 },
  { name: "T Natarajan", role: "Bowler", basePrice: 0.75 },
  { name: "Rahul Tripathi", role: "Batter", basePrice: 0.75 },
  { name: "Devdutt Padikkal", role: "Batter", basePrice: 0.75 },
  { name: "Rinku Singh", role: "Batter", basePrice: 0.75 },
  { name: "Tilak Varma", role: "Batter", basePrice: 0.75 },
  { name: "Umran Malik", role: "Bowler", basePrice: 0.75 },
  { name: "Avesh Khan", role: "Bowler", basePrice: 0.75 },
  { name: "Ishan Porel", role: "Bowler", basePrice: 0.5 },
  { name: "Mayank Agarwal", role: "Batter", basePrice: 0.75 },
  { name: "Manish Pandey", role: "Batter", basePrice: 0.5 },
  { name: "Dinesh Karthik", role: "WK-Batter", basePrice: 0.5 },
  { name: "Sunil Narine", role: "All-Rounder", basePrice: 1.5 },
  { name: "Andre Russell", role: "All-Rounder", basePrice: 2.0 },
  { name: "Kieron Pollard", role: "All-Rounder", basePrice: 1.5 },
  { name: "Rashid Khan", role: "Bowler", basePrice: 2.0 },
  { name: "David Warner", role: "Batter", basePrice: 1.5 },
  { name: "Kane Williamson", role: "Batter", basePrice: 1.5 },
  { name: "Ben Stokes", role: "All-Rounder", basePrice: 2.0 },
  { name: "Joe Root", role: "Batter", basePrice: 1.25 },
  { name: "Jos Buttler", role: "WK-Batter", basePrice: 1.5 },
  { name: "Jofra Archer", role: "Bowler", basePrice: 1.5 },
  { name: "Mitchell Starc", role: "Bowler", basePrice: 1.75 },
  { name: "Pat Cummins", role: "Bowler", basePrice: 1.75 },
  { name: "Glenn Maxwell", role: "All-Rounder", basePrice: 1.5 },
  { name: "Steve Smith", role: "Batter", basePrice: 1.25 },
  { name: "Trent Boult", role: "Bowler", basePrice: 1.25 },
  { name: "Tim Southee", role: "Bowler", basePrice: 1.0 },
  { name: "Quinton de Kock", role: "WK-Batter", basePrice: 1.25 },
  { name: "Faf du Plessis", role: "Batter", basePrice: 1.25 },
  { name: "AB de Villiers", role: "Batter", basePrice: 1.5 },
  { name: "Shaheen Afridi", role: "Bowler", basePrice: 1.5 },
  { name: "Babar Azam", role: "Batter", basePrice: 1.5 },
  { name: "Shakib Al Hasan", role: "All-Rounder", basePrice: 1.25 },
  { name: "Mushfiqur Rahim", role: "WK-Batter", basePrice: 0.75 },
  { name: "Tamim Iqbal", role: "Batter", basePrice: 0.75 },
  { name: "Wanindu Hasaranga", role: "All-Rounder", basePrice: 1.25 },
  { name: "Matheesha Pathirana", role: "Bowler", basePrice: 0.75 },
  { name: "Rahmanullah Gurbaz", role: "WK-Batter", basePrice: 0.75 },
]

function generateDomestic(count: number): PlayerSeed[] {
  const roles: PlayerSeed["role"][] = ["Batter", "Bowler", "All-Rounder", "WK-Batter"]
  const prices = [0.25, 0.5, 0.75, 1.0, 1.25]
  const res: PlayerSeed[] = []
  for (let i = 1; i <= count; i++) {
    const role = roles[i % roles.length]
    const basePrice = prices[i % prices.length]
    res.push({ name: `Domestic Player ${i}`, role, basePrice })
  }
  return res
}

export const SEED_PLAYERS_200: PlayerSeed[] = [...STARS, ...generateDomestic(200 - STARS.length)]
