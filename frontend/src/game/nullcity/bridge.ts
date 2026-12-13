// Contract between the React shell and the Phaser game. Keep this file free of Phaser imports.

export type GameRecord = {
  id: string
  title: string
  tracks?: string[]
  version: number
  contentMarkdown: string
  createdAt: string
  projectId?: string
}

/** What the memory scene draws for an active dive. React owns the session; this is its read-only mirror. */
export type DiveView = {
  topic: string
  startedAt: number
  shards: { id: string; title: string; restored: boolean }[]
}

/** Callbacks the game uses to reach back into the React app. */
export type NullCityHost = {
  openRecord: (id: string) => void
  /** The player chose a topic terminal and confirmed the shards. React starts the session. */
  beginDive: (topic: string, shardIds: string[]) => void
  /** The player interacted with shard `index` inside the memory. */
  interactShard: (index: number) => void
  /** Leave the memory and go back to the city (abort, or finished). */
  leaveDive: () => void
  /** The player walked into the bar; React hides the page chrome. */
  enterBar: () => void
  /** The player sat down at the counter: open the interview with the bartender. */
  openInterview: () => void
  /** The player left the bar for the street. */
  leaveBar: () => void
  /** The player walked into the clinic; React hides the page chrome. */
  enterClinic: () => void
  /** The player sat down at the doctor's desk: open the consultation. */
  openClinic: () => void
  /** The player left the clinic for the street. */
  leaveClinic: () => void
  /** The player walked into the cinema; React hides the page chrome. */
  enterCinema: () => void
  /** The player went up to MC Cheonra: open the knowledge graph. */
  openGraph: () => void
  /** The player left the cinema for the street. */
  leaveCinema: () => void
  /** MC Cheonra sent the player to the knowledge graph page. */
  openKnowledgeMap: () => void
}

/** Keys used on the Phaser game registry to push React state into the running scenes. */
export const REGISTRY = { host: "host", records: "records", restored: "restored", paused: "paused", dive: "dive", cityReturnX: "cityReturnX", cityReturnY: "cityReturnY" } as const
