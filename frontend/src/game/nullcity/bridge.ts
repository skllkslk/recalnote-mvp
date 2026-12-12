// Contract between the React shell and the Phaser game. Keep this file free of Phaser imports.

export type GameRecord = { id: string; title: string; tracks?: string[]; version: number }

/** Callbacks the game uses to reach back into the React app. */
export type NullCityHost = { openRecord: (id: string) => void }

/** Keys used on the Phaser game registry to push React state into the running scene. */
export const REGISTRY = { host: "host", records: "records", paused: "paused" } as const
