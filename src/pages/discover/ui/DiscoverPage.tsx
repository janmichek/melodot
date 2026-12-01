import {useState} from "react"
import {DiscoveryRecorder} from "@/features/discover"
import {DiscoveryCard} from "@/features/discover"
import {DiscoveryResult} from "@types"
import {Button} from "@/shared/ui/button"
import {usePageMeta} from "@/shared/lib/seo"

export function Discover() {
  usePageMeta({
    title: "Discover & tip artists — Donalyze",
    description: "Record a song, identify it, and tip the artist directly on Polkadot.",
    path: "/",
  })
  const [discoveryData, setDiscoveryData] = useState<DiscoveryResult | null>(null)

  return (
    <div className="flex min-h-full w-full items-center justify-center py-6">
      {!discoveryData ? (
        <div className="flex w-full max-w-xl flex-col items-center gap-5">
          <div className="space-y-2 text-center">
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              Hear it. Tip it. On-chain.
            </h1>
            <p className="text-sm text-muted-foreground">
              Record a few seconds of the song playing around you. Donalyze finds the artist
              and sends your tip straight to them.
            </p>
          </div>
          <DiscoveryRecorder onDiscoveryComplete={setDiscoveryData} />
          <p
            className="text-center text-xs text-muted-foreground"
            data-testid="record-hint">
            Tap the record button and keep the song playing.
          </p>
        </div>
      ) : (
        <div className="w-full max-w-4xl space-y-4">
          <Button
            onClick={() => setDiscoveryData(null)}
            variant="ghost"
            size="sm"
            className="mb-4">
            ← Discover again
          </Button>
          <DiscoveryCard
            discovery={discoveryData}
            onDiscoverAgain={() => setDiscoveryData(null)}/>
        </div>
      )}
    </div>
  )
}
