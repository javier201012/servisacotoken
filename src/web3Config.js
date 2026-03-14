import { getDefaultConfig } from '@rainbow-me/rainbowkit'
import { bsc } from 'wagmi/chains'

const projectId = import.meta.env.VITE_WALLETCONNECT_PROJECT_ID

if (!projectId) {
  console.warn('VITE_WALLETCONNECT_PROJECT_ID is not configured. WalletConnect/Rainbow may fail.')
}

export const wagmiConfig = getDefaultConfig({
  appName: 'Servisaco Swap',
  projectId: projectId || 'MISSING_PROJECT_ID',
  chains: [bsc],
  ssr: false,
})
