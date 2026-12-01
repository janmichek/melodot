import {CHAIN_NAMESPACES, WEB3AUTH_NETWORK} from "@web3auth/modal"
import {type Web3AuthContextConfig} from "@web3auth/modal/react"
import {POLKADOT_HUB_CHAIN_ID_HEX, polkadotTestnet} from "@/wagmi-config"

// Web3Auth client ID: Set VITE_WEB3AUTH_CLIENT_ID in .env or uses default test key
// Get your own key from https://dashboard.web3auth.io
const clientId =
  import.meta.env.VITE_WEB3AUTH_CLIENT_ID

const web3AuthContextConfig = {
  web3AuthOptions: {
    clientId,
    web3AuthNetwork: WEB3AUTH_NETWORK.SAPPHIRE_DEVNET,
    defaultChainId: POLKADOT_HUB_CHAIN_ID_HEX,
    chains: [
      {
        chainNamespace: CHAIN_NAMESPACES.EIP155,
        chainId: POLKADOT_HUB_CHAIN_ID_HEX,
        rpcTarget: polkadotTestnet.rpcUrls.default.http[0],
        displayName: polkadotTestnet.name,
        blockExplorerUrl: polkadotTestnet.blockExplorers.default.url,
        ticker: polkadotTestnet.nativeCurrency.symbol,
        tickerName: polkadotTestnet.nativeCurrency.name,
        decimals: polkadotTestnet.nativeCurrency.decimals,
        isTestnet: true,
      },
    ],
  },
} as Web3AuthContextConfig

export default web3AuthContextConfig
