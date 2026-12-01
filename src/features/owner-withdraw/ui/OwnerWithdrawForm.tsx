import {useEffect, useRef} from "react"
import {useReadContract, useWaitForTransactionReceipt, useWriteContract} from "wagmi"
import {donateConfig} from "@/shared/config"
import {BalanceLabel} from "@/shared/ui/balance-label"
import {TxNotification} from "@/shared/ui/tx-notification"
import type {Abi} from "viem"
import {Button} from "@/shared/ui/button"
import {Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle} from "@/shared/ui/card"
import type {OwnerWithdrawFormProps} from "@types"
import {useQueryClient} from "@tanstack/react-query"
import {useWeb3AuthContext} from "@/entities/contract"
import {CURRENCY_SYMBOL, formatPasBalance} from "@/shared/config"

export function OwnerWithdrawForm({
  contractAddress,
  ownerAddress,
  platformFeeBalance,
  onSuccess,
}: OwnerWithdrawFormProps & {onSuccess?: () => void}) {
  const queryClient = useQueryClient()
  const {address} = useWeb3AuthContext()
  const withdrewAfterSettle = useRef(false)

  // Fees can sit in pendingWithdrawals if the withdraw step is rejected after
  // a successful settle; keep them visible so the owner can retry.
  const {data: pendingData, refetch: refetchPending} = useReadContract({
    address: contractAddress,
    abi: donateConfig.abi as Abi,
    functionName: 'pendingWithdrawals',
    args: address ? [address] : undefined,
    query: {enabled: !!address},
  })
  const pendingBalance = typeof pendingData === 'bigint' ? pendingData : 0n
  const availableBalance = platformFeeBalance + pendingBalance

  const {
    data: settleHash,
    writeContract: writeSettle,
    isPending: isSettling,
    error: settleWriteError,
  } = useWriteContract()

  const {
    isLoading: isSettleConfirming,
    isSuccess: isSettleConfirmed,
    error: settleConfirmError,
  } = useWaitForTransactionReceipt({hash: settleHash})

  const {
    data: withdrawHash,
    writeContract: writeWithdraw,
    isPending: isWithdrawing,
    error: withdrawWriteError,
  } = useWriteContract()

  const {
    isLoading: isWithdrawConfirming,
    isSuccess: isConfirmed,
    error: withdrawConfirmError,
  } = useWaitForTransactionReceipt({hash: withdrawHash})

  const writeError = settleWriteError || withdrawWriteError || settleConfirmError || withdrawConfirmError
  const hash = withdrawHash ?? settleHash
  const isBusy = isSettling || isSettleConfirming || isWithdrawing || isWithdrawConfirming

  useEffect(() => {
    if (isConfirmed && address) {
      void refetchPending()
      queryClient.invalidateQueries({
        queryKey: ['readContract', {
          functionName: 'getPlatformFeeBalance',
        }],
      })
      queryClient.invalidateQueries({
        queryKey: ['balance', {address}],
      })
      onSuccess?.()
    }
  }, [isConfirmed, address, queryClient, onSuccess, refetchPending])

  useEffect(() => {
    if (isSettleConfirmed) {
      void refetchPending()
    }
  }, [isSettleConfirmed, refetchPending])

  useEffect(() => {
    if (!isSettleConfirmed || withdrewAfterSettle.current) {
      return
    }
    withdrewAfterSettle.current = true
    writeWithdraw({
      address: contractAddress,
      abi: donateConfig.abi as Abi,
      functionName: "withdraw",
      args: [ownerAddress],
    })
  }, [isSettleConfirmed, contractAddress, ownerAddress, writeWithdraw])

  const settleThenWithdraw = () => {
    if (isBusy) {return}
    if ((platformFeeBalance === 0n || isSettleConfirmed) && pendingBalance > 0n) {
      writeWithdraw({
        address: contractAddress,
        abi: donateConfig.abi as Abi,
        functionName: "withdraw",
        args: [ownerAddress],
      })
      return
    }
    withdrewAfterSettle.current = false
    writeSettle({
      address: contractAddress,
      abi: donateConfig.abi as Abi,
      functionName: "settlePlatformFees",
    })
  }

  return (
    <Card className="space-y-4">
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-xl">
          Platform Fee Withdrawal
        </CardTitle>
        <CardDescription>1% fee from all donations</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-1">
          <span className="text-sm font-medium text-muted-foreground">
            Available Balance
          </span>
          <BalanceLabel
            balance={availableBalance}
            showSymbol={true}
            size="medium"/>
        </div>
        <div className="space-y-1">
          <span className="text-sm font-medium text-muted-foreground">
            Recipient Address (Owner)
          </span>
          <div className="rounded-md bg-muted/30 px-2 py-1 text-sm font-mono">
            {ownerAddress}
          </div>
        </div>
      </CardContent>
      <CardFooter className="flex flex-col gap-4">
        {!isBusy && !isConfirmed && (
          <Button
            onClick={settleThenWithdraw}
            disabled={isBusy || availableBalance === 0n}
            className="w-full sm:w-auto">
            Withdraw {formatPasBalance(availableBalance)} {CURRENCY_SYMBOL}
          </Button>
        )}
        <TxNotification
          hash={hash}
          isProcessing={isBusy}
          isSuccess={isConfirmed}
          isError={!!writeError}
          error={writeError?.message}
          title="Withdrawal Status"
          successMessage="✅ Platform fees withdrawn!"
          processingMessage="Please wait, Processing withdrawal..."
          errorMessage="❌ Withdrawal failed"
          autoHideSuccess={false}/>
      </CardFooter>
    </Card>
  )
}
