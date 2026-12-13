import type Phaser from "phaser"

const cache = new Map<string, string>()

/** A head-and-shoulders portrait of a character texture as a data URL, enlarged without smoothing. */
export function npcPortrait(game: Phaser.Game | null, key: string): string | undefined {
  if (!game || !game.textures.exists(key)) return undefined
  const cached = cache.get(key)
  if (cached) return cached
  try {
    const source = game.textures.get(key).getSourceImage() as CanvasImageSource & { width: number; height: number }
    const crop = 40, scale = 3
    const canvas = document.createElement("canvas")
    canvas.width = source.width * scale
    canvas.height = crop * scale
    const context = canvas.getContext("2d")
    if (!context) return undefined
    context.imageSmoothingEnabled = false
    context.drawImage(source, 0, 0, source.width, crop, 0, 0, canvas.width, canvas.height)
    const url = canvas.toDataURL("image/png")
    cache.set(key, url)
    return url
  } catch { return undefined }
}

/** An NPC's speech: their portrait in a frame beside the speech bubble. */
export function NpcSay({ portrait, name, children, role }: { portrait?: string; name: string; children: React.ReactNode; role?: "status" }) {
  return <div className="npc-say">
    {portrait && <figure className="npc-portrait"><img src={portrait} alt={name} width={144} height={120} /><figcaption>{name}</figcaption></figure>}
    <p className="boss-bubble" role={role}>{children}</p>
  </div>
}
