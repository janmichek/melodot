import {useWeb3Auth, useWeb3AuthConnect, useWeb3AuthDisconnect} from "@web3auth/modal/react"
import {useAccount} from "wagmi"
import {donateConfig} from "@/generated"
import {polkadotTestnet} from "@/wagmi-config"

export function useWeb3AuthContext() {
  const {
    connect,
    isConnected,
    loading: connecting,
  } = useWeb3AuthConnect()
  const {
    disconnect,
    loading: disconnecting,
  } = useWeb3AuthDisconnect()

  const {isInitialized, isInitializing, initError} = useWeb3Auth()
  const {address} = useAccount()

  // "connected" sessions never report status "ready", so polling for that
  // left the sidebar on a spinner until the 30s timeout.
  const providerReady = (isInitialized && !isInitializing) || initError != null

  const contractAddress = donateConfig.address[polkadotTestnet.id]

  return {
    isConnected,
    address,
    connect,
    disconnect,
    connecting,
    disconnecting,
    providerReady,
    contractAddress,
  }
}
