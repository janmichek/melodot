import {useEffect, useMemo, useState} from "react"
import {useAccount, useReadContract, useWaitForTransactionReceipt, useWriteContract} from "wagmi"
import {donateConfig} from "@/shared/config"
import type {Abi} from "viem"
import {Check, Copy, ExternalLink, X} from "lucide-react"
import {Card, CardContent, CardDescription, CardHeader, CardTitle} from "@/shared/ui/card"
import {Input} from "@/shared/ui/input"
import {Button} from "@/shared/ui/button"
import {ArtistPayoutForm} from "./ArtistPayoutForm"
import {ArtistCard} from "./ArtistCard"
import {Spinner} from "@/shared/ui/spinner"
import {Stepper} from "@/shared/ui/stepper"
import {TxNotification} from "@/shared/ui/tx-notification"
import {EXPLORER_BASE_URL} from "@/shared/config"
import {getErrorMessage} from "@/shared/lib/utils"
import type {ArtistData, ClaimCardProps, Step, VerifyResponse} from "@types"

function parseArtistIdFromUrl(url: string): string | null {
  const trimmed = url.trim()
  if (/^[a-zA-Z0-9]{22}$/.test(trimmed)) {
    return trimmed
  }
  const match = trimmed.match(/artist\/([a-zA-Z0-9]{22})(?:[/?#]|$)/)
  return match?.[1] || null
}

function isArtistInfoTuple(data: unknown): data is [bigint, boolean] {
  return Array.isArray(data) &&
         data.length === 2 &&
         typeof data[0] === 'bigint' &&
         typeof data[1] === 'boolean'
}

export function ClaimCard({contractAddress}: ClaimCardProps) {
  // Artist identification
  const [artistUrl, setArtistUrl] = useState('')
  const [artistData, setArtistData] = useState<ArtistData | null>(null)
  const [isLoadingArtist, setIsLoadingArtist] = useState(false)
  
  // Claim state
  const [isVerifying, setIsVerifying] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isCodeCopied, setIsCodeCopied] = useState(false)
  const [txHash, setTxHash] = useState<string | undefined>()
  const [challenge, setChallenge] = useState<{code: string; token: string; expiresAt: number} | null>(null)
  const [isLoadingChallenge, setIsLoadingChallenge] = useState(false)
  const [challengeError, setChallengeError] = useState<string | null>(null)

  // Parse artist ID from URL
  const parsedArtistId = useMemo(() => parseArtistIdFromUrl(artistUrl), [artistUrl])

  // Wagmi hooks
  const {address} = useAccount()
  const {writeContract, isPending: isClaimPending, error: claimWriteError} = useWriteContract()
  const {isLoading: isConfirming, isSuccess: isConfirmed, error: confirmError} = useWaitForTransactionReceipt({
    hash: txHash as `0x${string}` | undefined,
    query: {refetchInterval: (query) => query.state.status === 'pending' ? 2000 : false},
  })

  // Fetch artist data and reset state when artist ID changes
  useEffect(() => {
    if (!parsedArtistId) {
      setArtistData(null)
      return
    }

    let cancelled = false
    setError(null)
    setIsLoadingArtist(true)
    
    fetch(`/api/artist?artistUrl=${encodeURIComponent(artistUrl.trim())}`)
      .then(res => res.ok ? res.json() : Promise.reject('Failed to fetch artist'))
      .then((data) => {
        if (!cancelled) {setArtistData(data)}
      })
      .catch(err => {
        if (!cancelled) {
          console.error('Error fetching artist:', err)
          setArtistData(null)
        }
      })
      .finally(() => {
        if (!cancelled) {setIsLoadingArtist(false)}
      })

    return () => {cancelled = true}
  }, [parsedArtistId, artistUrl])

  // Issue a one-time challenge bound to this artist and claimant. The server
  // secret never ships in the frontend bundle.
  useEffect(() => {
    if (!parsedArtistId || !address) {
      setChallenge(null)
      return
    }

    let cancelled = false
    setIsLoadingChallenge(true)
    setChallengeError(null)

    fetch(`/api/verify?artistId=${encodeURIComponent(parsedArtistId)}&claimant=${encodeURIComponent(address)}`)
      .then(async (res) => {
        const data = await res.json() as VerifyResponse | {error: string}
        if (!res.ok || !('challenge' in data) || !data.challenge || !data.token || data.expiresAt === undefined) {
          throw new Error('error' in data ? data.error : 'Failed to issue a verification challenge')
        }
        return {code: data.challenge, token: data.token, expiresAt: data.expiresAt}
      })
      .then((value) => {
        if (!cancelled) {setChallenge(value)}
      })
      .catch((err) => {
        if (!cancelled) {setChallengeError(err instanceof Error ? err.message : 'Verification is unavailable')}
      })
      .finally(() => {
        if (!cancelled) {setIsLoadingChallenge(false)}
      })

    return () => {cancelled = true}
  }, [parsedArtistId, address])

  // Auto-hide copy confirmation
  useEffect(() => {
    if (!isCodeCopied) {return}
    const timer = setTimeout(() => setIsCodeCopied(false), 2000)
    return () => clearTimeout(timer)
  }, [isCodeCopied])

  // Read artist info from contract
  const {data: artistInfoData, refetch} = useReadContract({
    address: contractAddress,
    abi: donateConfig.abi as Abi,
    functionName: 'getArtistInfo',
    args: parsedArtistId ? [parsedArtistId] : undefined,
    query: {
      enabled: !!contractAddress && !!parsedArtistId,
      refetchInterval: (query) => {
        if (query.state?.data) {
          const [, isClaimed] = query.state.data as [bigint, boolean]
          return isClaimed ? false : 2000
        }
        return false
      },
    },
  })

  // Parse contract data with type safety
  const artistBalance = isArtistInfoTuple(artistInfoData) ? artistInfoData[0] : null
  const isArtistClaimed = isArtistInfoTuple(artistInfoData) ? artistInfoData[1] : false
  const isProcessing = isVerifying || isClaimPending || isConfirming

  // Handlers
  const handleCopyCode = async () => {
    if (!challenge) {
      setError('Request a verification challenge first.')
      return
    }
    try {
      await navigator.clipboard.writeText(challenge.code)
      setIsCodeCopied(true)
    } catch (err) {
      console.error('Failed to copy:', err)
    }
  }

  const handleReset = () => {
    setArtistUrl('')
    setArtistData(null)
    setError(null)
    setTxHash(undefined)
    setChallenge(null)
    setChallengeError(null)
  }

  const handleVerify = async (): Promise<{signature: `0x${string}`; deadline: number} | null> => {
    if (!parsedArtistId) {return null}
    if (!address) {
      setError('Connect your wallet before claiming.')
      return null
    }
    if (!challenge) {
      setError('Request a verification challenge before claiming.')
      return null
    }
    if (challenge.expiresAt < Date.now()) {
      setError('The verification challenge expired. Refresh it and update your bio.')
      return null
    }

    setError(null)
    setIsVerifying(true)

    try {
      const res = await fetch(
        `/api/verify?artistId=${encodeURIComponent(parsedArtistId)}&claimant=${encodeURIComponent(address)}&token=${encodeURIComponent(challenge.token)}`,
      )
      const data = await res.json() as VerifyResponse | {error: string}

      if (!res.ok || !('verified' in data) || !data.verified) {
        setError('error' in data ? data.error : `Add ${challenge.code} to your Spotify bio and try again`)
        return null
      }
      if (!data.signature || data.deadline === undefined) {
        setError('The verification service did not return a claim authorisation.')
        return null
      }

      return {signature: data.signature, deadline: data.deadline}
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed')
      return null
    } finally {
      setIsVerifying(false)
    }
  }

  const handleClaim = async () => {
    if (!parsedArtistId || !contractAddress) {
      setError('Valid Spotify artist URL is required')
      return
    }

    setError(null)
    setTxHash(undefined)

    try {
      // Verify artist identity and obtain the EIP-712 authorisation before claiming.
      const authorisation = await handleVerify()
      if (!authorisation) {return}

      writeContract({
        address: contractAddress,
        abi: donateConfig.abi as Abi,
        functionName: 'claimArtist',
        args: [parsedArtistId, BigInt(authorisation.deadline), authorisation.signature],
      }, {
        onSuccess: (hash) => setTxHash(hash),
        onError: (err) => setError(getErrorMessage(err, 'Failed to claim artist')),
      })
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to claim artist'))
      setIsVerifying(false)
    }
  }

  // Refetch artist info after successful claim
  useEffect(() => {
    if (!isConfirmed) {return}
    const timer = setTimeout(() => void refetch(), 500)
    return () => clearTimeout(timer)
  }, [isConfirmed, refetch])

  // Build steps for UI
  const hasValidUrl = !!parsedArtistId
  const hasBalance = artistBalance !== null && artistBalance > 0n
  
  const steps: Step[] = [
    {
      number: 1,
      title: "Identify",
      description: "Enter your Spotify artist profile URL to get started",
      status: hasValidUrl ? "completed" : "active",
      content: !hasValidUrl ? (
        <Input
          type="text"
          placeholder="https://open.spotify.com/artist/..."
          value={artistUrl}
          onChange={(e) => setArtistUrl(e.target.value)}/>
      ) : (
        <div className="relative">
          {!isArtistClaimed && (
            <button
              onClick={handleReset}
              className="absolute -top-2 -right-2 z-10 rounded-full bg-muted p-1.5 hover:bg-muted/80 transition-colors border border-border"
              title="Reset">
              <X className="h-4 w-4 text-muted-foreground" />
            </button>
          )}
          {artistBalance === null ? (
            <div className="rounded-lg border border-border/40 bg-muted/10 p-4">
              <div className="flex items-center justify-center gap-2">
                <Spinner size="sm"/>
                <span className="text-sm text-muted-foreground">Loading...</span>
              </div>
            </div>
          ) : hasBalance && artistBalance !== null ? (
            <ArtistCard
              artistBalance={artistBalance}
              isArtistClaimed={isArtistClaimed}
              contractAddress={contractAddress}
              artistData={artistData}
              isLoadingArtist={isLoadingArtist}/>
          ) : (
            <div className="rounded-lg border border-border/40 bg-muted/10 p-4 text-center text-sm text-muted-foreground">
              Not found
            </div>
          )}
        </div>
      ),
    },
    {
      number: 2,
      title: "Claim",
      description: "Click Claim to verify your identity and claim ownership of your artist donations",
      status: !hasValidUrl ? "disabled" : isArtistClaimed ? "completed" : "active",
      content: hasValidUrl && !isArtistClaimed ? (
        <div className="space-y-4">
          {!isProcessing && (
            <>
              <div className="rounded-lg border border-border/40 bg-muted/10 p-4 space-y-3">
                <h4 className="text-sm font-semibold text-foreground">Verification Instructions</h4>
                <ol className="space-y-2 text-sm text-muted-foreground list-decimal list-inside">
                  <li>
                    Copy this one-time challenge:{' '}
                    {isLoadingChallenge ? (
                      <span className="inline-flex items-center gap-2 text-muted-foreground">
                        <Spinner size="sm" /> Issuing challenge…
                      </span>
                    ) : challenge ? (
                      <code className="px-2 py-1 rounded bg-background border border-border font-mono text-foreground">
                        {challenge.code}
                      </code>
                    ) : (
                      <span className="text-destructive">{challengeError || 'Challenge unavailable'}</span>
                    )}
                    {' '}
                    <button
                      onClick={handleCopyCode}
                      className="inline-flex items-center gap-1 px-2 py-1 text-xs rounded border border-border hover:bg-muted transition-colors">
                      {isCodeCopied ? <><Check className="h-3 w-3" />Copied</> : <><Copy className="h-3 w-3" />Copy</>}
                    </button>
                  </li>
                  <li>
                    Go to your{' '}
                    <a
                      href={`https://artists.spotify.com/c/artist/${parsedArtistId}/profile/about`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary hover:underline inline-flex items-center gap-1">
                      Spotify artist profile
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </li>
                  <li>Paste the challenge into your artist bio's about section</li>
                  <li>Come back and click 'Claim' below</li>
                </ol>
              </div>
              
              <Button onClick={handleClaim} className="w-full">
                Claim
              </Button>
            </>
          )}

          <TxNotification
            hash={txHash}
            isLoading={isClaimPending}
            isSuccess={isConfirmed}
            isError={!!(claimWriteError?.message || confirmError?.message || error)}
            isProcessing={isProcessing}
            error={claimWriteError?.message || confirmError?.message || error || undefined}
            title="Claim Status"
            successMessage="Successfully claimed! You can now payout your balance."
            pendingMessage="Waiting for confirmation..."
            errorMessage="Claim failed"
            processingMessage={
              isVerifying ? 'Verifying your artist bio...' :
              isClaimPending ? 'Sending transaction...' :
              isConfirming ? 'Confirming...' : 'Processing...'
            }
            blockExplorerBaseUrl={EXPLORER_BASE_URL}
            autoHideSuccess={false}/>
        </div>
      ) : isArtistClaimed ? (
        <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-4">
          <div className="flex items-center gap-2">
            <Check className="h-5 w-5 text-emerald-500"/>
            <span className="text-sm font-semibold text-emerald-600 dark:text-emerald-400">
              Successfully claimed! You can now payout your balance.
            </span>
          </div>
        </div>
      ) : undefined,
    },
    {
      number: 3,
      title: "Payout",
      description: "Send your claimed reward to a wallet address",
      status: !hasValidUrl || !isArtistClaimed ? "disabled" : "active",
      content: hasValidUrl && isArtistClaimed && contractAddress && artistBalance !== null ? (
        <ArtistPayoutForm
          contractAddress={contractAddress}
          artistId={parsedArtistId || ""}
          artistBalance={artistBalance}
          onPayoutSuccess={() => void refetch()}/>
      ) : undefined,
    },
  ]

  return (
    <Card>
      <CardHeader>
        <CardTitle>Claim guide</CardTitle>
        <CardDescription>
          Follow these steps to verify your identity and claim your donations
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <Stepper steps={steps} isProcessing={isVerifying} processingStepNumber={2}/>
      </CardContent>
    </Card>
  )
}
