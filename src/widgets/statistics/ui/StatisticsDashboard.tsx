import {useMemo} from "react"
import {useReadContract} from "wagmi"
import type {Abi} from "viem"
import {useQuery} from "@tanstack/react-query"
import {useWeb3AuthContext} from "@/entities/contract"
import {fetchDonationMadeLogs} from "@/entities/donation"
import {proxyPublicClient} from "@/shared/lib/rpcClient"
import {isConfiguredAddress} from "@/shared/lib/constants"
import {BalanceLabel} from "@/shared/ui/balance-label"
import {Card, CardContent, CardDescription, CardHeader, CardTitle} from "@/shared/ui/card"
import {
  donateConfig,
  formatAddress,
  passetHub,
} from "@/shared/config"

const statCardClass = "h-full border-0 bg-neutral-100 dark:bg-neutral-800/60"
const statTitleClass =
  "text-xs font-semibold uppercase tracking-wide text-muted-foreground"

export function StatisticsDashboard() {
  const {contractAddress} = useWeb3AuthContext()

  const {data: totalBalance, isLoading: isLoadingTotalBalance} = useReadContract({
    address: contractAddress as `0x${string}`,
    abi: donateConfig.abi as Abi,
    functionName: "totalBalance",
  })

  const {data: artistsCount, isLoading: isLoadingArtistsCount} = useReadContract({
    address: contractAddress as `0x${string}`,
    abi: donateConfig.abi as Abi,
    functionName: "getArtistsCount",
  })

  const {data: platformFeeInfo, isLoading: isLoadingFeeInfo} = useReadContract({
    address: contractAddress as `0x${string}`,
    abi: donateConfig.abi as Abi,
    functionName: "getPlatformFeeInfo",
  })

  const {data: donationLogs, isLoading: isLoadingLogs} = useQuery({
    queryKey: ["donationLogs", contractAddress],
    queryFn: async () => {
      if (!isConfiguredAddress(contractAddress)) {return []}
      return fetchDonationMadeLogs(proxyPublicClient, contractAddress, {
        windowBlocks: 100_000n,
        chunkBlocks: 5_000n,
        expectedChainId: passetHub.id,
      })
    },
    enabled: isConfiguredAddress(contractAddress),
    staleTime: 60_000,
    refetchInterval: 120_000,
  })

  const donationTotals = useMemo(() => {
    let donated = 0n
    let platformFees = 0n
    for (const log of donationLogs ?? []) {
      donated += log.args.donatedAmount ?? 0n
      platformFees += log.args.platformFee ?? 0n
    }
    return {donated, platformFees}
  }, [donationLogs])

  const donationCount = donationLogs?.length ?? 0
  const uniqueDonors = useMemo(
    () => new Set((donationLogs ?? []).map((log) => log.args.donor).filter(Boolean)).size,
    [donationLogs],
  )
  const averageDonation = donationCount > 0 ? donationTotals.donated / BigInt(donationCount) : 0n

  const feeTuple = platformFeeInfo as readonly [`0x${string}`, number | bigint] | undefined
  const feeRecipient = feeTuple?.[0]
  const feeBps = feeTuple?.[1] !== undefined ? Number(feeTuple[1]) : undefined
  const feePercent = feeBps !== undefined ? (feeBps / 100).toLocaleString(undefined, {maximumFractionDigits: 2}) : "—"

  const explorerUrl = passetHub.blockExplorers.default.url

  const stats = [
    {
      key: "total-donated",
      title: "Total Donated",
      description: "Donation volume in the recent scan window.",
      node: (
        <BalanceLabel
          balance={donationTotals.donated}
          showSymbol
          isLoading={isLoadingLogs}
          size="large"
          className="bg-transparent p-0"/>
      ),
    },
    {
      key: "contract-balance",
      title: "Contract Balance",
      description: "Funds held by the contract, including unsettled fees.",
      node: (
        <BalanceLabel
          balance={(totalBalance as bigint) ?? 0n}
          showSymbol
          isLoading={isLoadingTotalBalance}
          size="large"
          className="bg-transparent p-0"/>
      ),
    },
    {
      key: "artists-count",
      title: "Artists",
      description: "Unique artists with at least one donation.",
      node: (
        <p className="text-2xl font-semibold text-foreground">
          {isLoadingArtistsCount ? "—" : Number((artistsCount as bigint) ?? 0n)}
        </p>
      ),
    },
    {
      key: "total-donations",
      title: "Total Donations",
      description: "Donation transactions in the recent scan window.",
      node: (
        <p className="text-2xl font-semibold text-foreground">
          {isLoadingLogs ? "—" : donationCount}
        </p>
      ),
    },
    {
      key: "donors",
      title: "Donors",
      description: "Unique wallets that donated in the window.",
      node: (
        <p className="text-2xl font-semibold text-foreground">
          {isLoadingLogs ? "—" : uniqueDonors}
        </p>
      ),
    },
    {
      key: "avg-donation",
      title: "Avg Donation",
      description: "Average amount per donation in the window.",
      node: (
        <BalanceLabel
          balance={averageDonation}
          showSymbol
          isLoading={isLoadingLogs}
          size="large"
          className="bg-transparent p-0"/>
      ),
    },
    {
      key: "platform-fees",
      title: "Platform Fee Collected",
      description: `Fees accrued at ${isLoadingFeeInfo ? "—" : `${feePercent}%`} in the window.`,
      node: (
        <BalanceLabel
          balance={donationTotals.platformFees}
          showSymbol
          isLoading={isLoadingLogs}
          size="large"
          className="bg-transparent p-0"/>
      ),
    },
    {
      key: "owner-address",
      title: "Owner",
      description: "Creator and platform fee recipient.",
      node: isLoadingFeeInfo || !feeRecipient ? (
        <span className="text-muted-foreground">—</span>
      ) : (
        <a
          href={`${explorerUrl}/address/${feeRecipient}`}
          target="_blank"
          rel="noopener noreferrer"
          className="block truncate rounded-md bg-muted/30 px-3 py-2 font-mono text-sm text-primary hover:underline">
          {formatAddress(feeRecipient, 10, 8)}
        </a>
      ),
    },
    {
      key: "contract-address",
      title: "Contract Address",
      description: "Address of the deployed Donate contract.",
      node: contractAddress ? (
        <a
          href={`${explorerUrl}/address/${contractAddress}`}
          target="_blank"
          rel="noopener noreferrer"
          className="block truncate rounded-md bg-muted/30 px-3 py-2 font-mono text-sm text-primary hover:underline">
          {formatAddress(contractAddress, 10, 8)}
        </a>
      ) : (
        <span className="text-muted-foreground">—</span>
      ),
    },
    {
      key: "network",
      title: "Network",
      description: `${passetHub.name} · PAS · testnet`,
      node: (
        <p className="text-lg font-semibold text-foreground">
          420420417
        </p>
      ),
    },
    {
      key: "scan-window",
      title: "Scan Window",
      description: "Rolling block window for event totals.",
      node: (
        <p className="text-lg font-semibold text-foreground">
          100,000 blocks
        </p>
      ),
    },
    {
      key: "explorer",
      title: "Explorer",
      description: "Verify transactions and contract state.",
      node: (
        <a
          href={explorerUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-sm font-medium text-primary hover:underline">
          Blockscout
        </a>
      ),
    },
  ]

  return (
    <div
      className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
      data-testid="statistics-dashboard">
      {stats.map((stat) => (
        <Card key={stat.key} className={statCardClass}>
          <CardHeader className="pb-2">
            <CardTitle className={statTitleClass}>
              {stat.title}
            </CardTitle>
            <CardDescription>
              {stat.description}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {stat.node}
          </CardContent>
        </Card>
      ))}
    </div>
  )
}
