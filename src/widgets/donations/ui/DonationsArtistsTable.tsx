import {useEffect, useMemo, useState} from "react"
import type {Abi} from "viem"
import {proxyPublicClient} from "@/shared/lib/rpcClient"
import {isConfiguredAddress} from "@/shared/lib/constants"
import {BalanceLabel} from "@/shared/ui/balance-label"
import {Table, TableBody, TableCell, TableHead, TableHeader, TableRow,} from "@/shared/ui/table"
import {useArtistNames} from "@/entities/artist"
import {ExternalLink} from "lucide-react"
import {donateConfig} from "@/shared/config"
import {Spinner} from "@/shared/ui/spinner"
import type {ArtistStats, DonationsArtistsTableProps} from "@types"

export function DonationsArtistsTable({
  donations,
  contractAddress,
}: DonationsArtistsTableProps) {
  // Use the same-origin RPC proxy: the Web3Auth-injected public client can
  // point at a host that is unreachable from the browser.
  const publicClient = proxyPublicClient
  const [artistClaimStatus, setArtistClaimStatus] = useState<Record<string, boolean>>({})
  const [isLoadingClaimStatus, setIsLoadingClaimStatus] = useState(false)
  
  // Memoize artist stats to prevent unnecessary recalculations
  const artistStats = useMemo(() => {
    return donations.reduce(
      (acc: Record<string, ArtistStats>, donation) => {
        if (!acc[donation.artistId]) {
          acc[donation.artistId] = {
            artistId: donation.artistId,
            totalDonated: 0n,
            totalArtistReward: 0n,
            totalPlatformFee: 0n,
            transactionCount: 0,
          }
        }
        acc[donation.artistId].totalDonated += donation.donatedAmount
        acc[donation.artistId].totalArtistReward += donation.artistReward
        acc[donation.artistId].totalPlatformFee += donation.platformFee
        acc[donation.artistId].transactionCount += 1
        return acc
      },
      {} as Record<string, ArtistStats>
    )
  }, [donations])

  const artistStatsArray = useMemo(() => Object.values(artistStats) as ArtistStats[], [artistStats])
  const artistIds = useMemo(() => artistStatsArray.map((stat: ArtistStats) => stat.artistId), [artistStatsArray])
  const {artistNames, isLoading: isLoadingNames} = useArtistNames(artistIds)

  // Memoize artistIds string for dependency array
  const artistIdsKey = useMemo(() => artistIds.join(","), [artistIds])

  // Fetch claim status for all artists
  useEffect(() => {
    let cancelled = false
    const fetchClaimStatus = async () => {
      if (!publicClient || !isConfiguredAddress(contractAddress) || artistIds.length === 0) {
        return
      }

      setIsLoadingClaimStatus(true)
      try {
        const claimStatusPromises = artistIds.map((artistId) =>
          publicClient.readContract({
            address: contractAddress,
            abi: donateConfig.abi as Abi,
            functionName: "getArtistInfo",
            args: [artistId],
          })
        )

        const results = await Promise.all(claimStatusPromises)
        if (cancelled) {return}
        const statusMap: Record<string, boolean> = {}

        artistIds.forEach((artistId, index) => {
          const [, isClaimed] = results[index] as [bigint, boolean]
          statusMap[artistId] = isClaimed
        })

        setArtistClaimStatus(statusMap)
      } catch (error) {
        if (!cancelled) {
          console.error("Error fetching artist claim status:", error)
        }
      } finally {
        if (!cancelled) {
          setIsLoadingClaimStatus(false)
        }
      }
    }

    fetchClaimStatus()
    return () => {cancelled = true}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [publicClient, contractAddress, artistIdsKey])

  if (artistStatsArray.length === 0) {
    return null
  }

  return (
    <div className="rounded-lg border border-border/40 bg-muted/10 p-4">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Artist Name</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Transactions</TableHead>
            <TableHead>Donated</TableHead>
            <TableHead>Artist Reward</TableHead>
            <TableHead>Platform Fee</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {artistStatsArray.map((stat: ArtistStats) => {
            const artistInfo = artistNames[stat.artistId]
            return (
              <TableRow key={stat.artistId}>
                <TableCell>
                  {isLoadingNames ? (
                    <div className="flex items-center gap-1.5">
                      <Spinner size="sm" />
                    </div>
                  ) : artistInfo ? (
                    <a
                      href={artistInfo.external_urls?.spotify || `https://open.spotify.com/artist/${stat.artistId}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-sm font-medium text-foreground hover:text-primary hover:underline">
                      {artistInfo.name}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  ) : (
                    <span className="text-xs text-muted-foreground">—</span>
                  )}
                </TableCell>
                <TableCell>
                  {isLoadingClaimStatus ? (
                    <div className="flex items-center gap-1.5">
                      <Spinner size="sm" />
                    </div>
                  ) : (
                    <span
                      className={
                        artistClaimStatus[stat.artistId]
                          ? "rounded-full bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-emerald-500"
                          : "rounded-full bg-amber-500/15 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-amber-600"
                      }>
                      {artistClaimStatus[stat.artistId] ? "Claimed" : "Available"}
                    </span>
                  )}
                </TableCell>
                <TableCell>
                  <span className="text-sm text-muted-foreground">
                    {stat.transactionCount}
                  </span>
                </TableCell>
                <TableCell>
                  <BalanceLabel
                    balance={stat.totalDonated}
                    showSymbol={true}
                    size="small"/>
                </TableCell>
                <TableCell>
                  <BalanceLabel
                    balance={stat.totalArtistReward}
                    showSymbol={true}
                    size="small"/>
                </TableCell>
                <TableCell>
                  <BalanceLabel
                    balance={stat.totalPlatformFee}
                    showSymbol={true}
                    size="small"/>
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </div>
  )
}
