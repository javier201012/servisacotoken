import { useEffect, useMemo, useState } from 'react'
import { ConnectButton } from '@rainbow-me/rainbowkit'
import {
  useAccount,
  useBalance,
  useChainId,
  usePublicClient,
  useReadContract,
  useSignMessage,
  useSwitchChain,
  useWalletClient,
} from 'wagmi'
import { formatUnits, parseUnits } from 'viem'
import './App.css'

const TOKEN_ADDRESS = '0x1dD3D8428FCAcA186EB220B9Bac3E98a7EBBE6bC'
const PANCAKESWAP_V2_ROUTER = '0x10ED43C718714eb63d5aA57B78B54704E256024E'
const WBNB_ADDRESS = '0xbb4cdb9cbd36b01bd1cbaebf2de08d9173bc095c'
const USDT_BSC_ADDRESS = '0x55d398326f99059fF775485246999027B3197955'
const BNB_CHAIN_ID = 56
const CONNECTION_STORAGE_KEY = 'servisaco.connection'
const LOGIN_STORAGE_KEY = 'servisaco.login'
const MAX_UINT256 = 2n ** 256n - 1n
const BNB_GAS_RESERVE_WEI = parseUnits('0.002', 18)

const routerAbi = [
  {
    type: 'function',
    name: 'getAmountsOut',
    stateMutability: 'view',
    inputs: [
      { name: 'amountIn', type: 'uint256' },
      { name: 'path', type: 'address[]' },
    ],
    outputs: [{ name: 'amounts', type: 'uint256[]' }],
  },
  {
    type: 'function',
    name: 'swapExactETHForTokens',
    stateMutability: 'payable',
    inputs: [
      { name: 'amountOutMin', type: 'uint256' },
      { name: 'path', type: 'address[]' },
      { name: 'to', type: 'address' },
      { name: 'deadline', type: 'uint256' },
    ],
    outputs: [{ name: 'amounts', type: 'uint256[]' }],
  },
  {
    type: 'function',
    name: 'swapExactTokensForTokens',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'amountIn', type: 'uint256' },
      { name: 'amountOutMin', type: 'uint256' },
      { name: 'path', type: 'address[]' },
      { name: 'to', type: 'address' },
      { name: 'deadline', type: 'uint256' },
    ],
    outputs: [{ name: 'amounts', type: 'uint256[]' }],
  },
]

const erc20Abi = [
  {
    type: 'function',
    name: 'symbol',
    stateMutability: 'view',
    inputs: [],
    outputs: [{ name: '', type: 'string' }],
  },
  {
    type: 'function',
    name: 'decimals',
    stateMutability: 'view',
    inputs: [],
    outputs: [{ name: '', type: 'uint8' }],
  },
  {
    type: 'function',
    name: 'allowance',
    stateMutability: 'view',
    inputs: [
      { name: 'owner', type: 'address' },
      { name: 'spender', type: 'address' },
    ],
    outputs: [{ name: '', type: 'uint256' }],
  },
  {
    type: 'function',
    name: 'balanceOf',
    stateMutability: 'view',
    inputs: [{ name: 'account', type: 'address' }],
    outputs: [{ name: '', type: 'uint256' }],
  },
  {
    type: 'function',
    name: 'approve',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'spender', type: 'address' },
      { name: 'value', type: 'uint256' },
    ],
    outputs: [{ name: '', type: 'bool' }],
  },
]

function App() {
  const { address, isConnected, connector } = useAccount()
  const chainId = useChainId()
  const publicClient = usePublicClient({ chainId: BNB_CHAIN_ID })
  const { data: walletClient } = useWalletClient()
  const { switchChainAsync, isPending: switchingChain } = useSwitchChain()
  const { signMessageAsync, isPending: signingLogin } = useSignMessage()
  const { data: bnbBalance } = useBalance({
    address,
    chainId: BNB_CHAIN_ID,
    query: { enabled: Boolean(address) },
  })
  const { data: usdtBalance } = useReadContract({
    address: USDT_BSC_ADDRESS,
    abi: erc20Abi,
    functionName: 'balanceOf',
    args: address ? [address] : undefined,
    chainId: BNB_CHAIN_ID,
    query: { enabled: Boolean(address) },
  })

  const [inputAsset, setInputAsset] = useState('BNB')
  const [inputAmount, setInputAmount] = useState('0.01')
  const [slippage, setSlippage] = useState('3')
  const [quote, setQuote] = useState(null)
  const [tokenMeta, setTokenMeta] = useState({ symbol: 'SERVISACOTOKEN', decimals: 18 })
  const [usdtMeta, setUsdtMeta] = useState({ symbol: 'USDT', decimals: 18 })
  const [connectionInfo, setConnectionInfo] = useState(null)
  const [loginInfo, setLoginInfo] = useState(null)
  const [status, setStatus] = useState('')
  const [isSwapping, setIsSwapping] = useState(false)

  useEffect(() => {
    const savedConnection = localStorage.getItem(CONNECTION_STORAGE_KEY)
    const savedLogin = localStorage.getItem(LOGIN_STORAGE_KEY)

    if (savedConnection) {
      setConnectionInfo(JSON.parse(savedConnection))
    }

    if (savedLogin) {
      setLoginInfo(JSON.parse(savedLogin))
    }
  }, [])

  useEffect(() => {
    if (!isConnected || !address) {
      localStorage.removeItem(CONNECTION_STORAGE_KEY)
      setConnectionInfo(null)
      return
    }

    const connectionPayload = {
      address,
      chainId,
      connector: connector?.name || 'Unknown',
      connectedAt: new Date().toISOString(),
    }

    localStorage.setItem(CONNECTION_STORAGE_KEY, JSON.stringify(connectionPayload))
    setConnectionInfo(connectionPayload)
  }, [address, chainId, connector, isConnected])

  useEffect(() => {
    if (!publicClient) {
      return
    }

    let mounted = true

    const loadTokenMeta = async () => {
      try {
        const [symbol, decimals, usdtSymbol, usdtDecimals] = await Promise.all([
          publicClient.readContract({
            address: TOKEN_ADDRESS,
            abi: erc20Abi,
            functionName: 'symbol',
          }),
          publicClient.readContract({
            address: TOKEN_ADDRESS,
            abi: erc20Abi,
            functionName: 'decimals',
          }),
          publicClient.readContract({
            address: USDT_BSC_ADDRESS,
            abi: erc20Abi,
            functionName: 'symbol',
          }),
          publicClient.readContract({
            address: USDT_BSC_ADDRESS,
            abi: erc20Abi,
            functionName: 'decimals',
          }),
        ])

        if (mounted) {
          setTokenMeta({ symbol: symbol || 'SERVISACOTOKEN', decimals: Number(decimals) || 18 })
          setUsdtMeta({ symbol: usdtSymbol || 'USDT', decimals: Number(usdtDecimals) || 18 })
        }
      } catch {
        if (mounted) {
          setTokenMeta({ symbol: 'SERVISACOTOKEN', decimals: 18 })
          setUsdtMeta({ symbol: 'USDT', decimals: 18 })
        }
      }
    }

    loadTokenMeta()

    return () => {
      mounted = false
    }
  }, [publicClient])

  const canSwap = useMemo(() => {
    return (
      isConnected &&
      chainId === BNB_CHAIN_ID &&
      Number(inputAmount) > 0 &&
      Number(slippage) > 0 &&
      Number(slippage) <= 20
    )
  }, [chainId, inputAmount, isConnected, slippage])

  const isAuthenticated = useMemo(() => {
    if (!isConnected || !address || !loginInfo?.signature || !loginInfo?.address) {
      return false
    }

    return loginInfo.address.toLowerCase() === address.toLowerCase()
  }, [address, isConnected, loginInfo])

  useEffect(() => {
    if (!isConnected || !address || !loginInfo?.address) {
      return
    }

    if (loginInfo.address.toLowerCase() !== address.toLowerCase()) {
      localStorage.removeItem(LOGIN_STORAGE_KEY)
      setLoginInfo(null)
    }
  }, [address, isConnected, loginInfo])

  const selectedAsset = useMemo(() => {
    if (inputAsset === 'USDT') {
      return {
        key: 'USDT',
        symbol: usdtMeta.symbol,
        decimals: usdtMeta.decimals,
        isNative: false,
      }
    }

    return {
      key: 'BNB',
      symbol: 'BNB',
      decimals: 18,
      isNative: true,
    }
  }, [inputAsset, usdtMeta.decimals, usdtMeta.symbol])

  const getPrimarySwapPath = () => {
    if (selectedAsset.key === 'USDT') {
      return [USDT_BSC_ADDRESS, TOKEN_ADDRESS]
    }

    return [WBNB_ADDRESS, TOKEN_ADDRESS]
  }

  const getFallbackSwapPath = () => {
    if (selectedAsset.key === 'USDT') {
      return [USDT_BSC_ADDRESS, WBNB_ADDRESS, TOKEN_ADDRESS]
    }

    return [WBNB_ADDRESS, USDT_BSC_ADDRESS, TOKEN_ADDRESS]
  }

  const getQuoteFromPaths = async (amountIn) => {
    const paths = [getPrimarySwapPath(), getFallbackSwapPath()]

    for (const path of paths) {
      try {
        const amountsOut = await publicClient.readContract({
          address: PANCAKESWAP_V2_ROUTER,
          abi: routerAbi,
          functionName: 'getAmountsOut',
          args: [amountIn, path],
        })

        const finalAmountOut = amountsOut[amountsOut.length - 1]
        return { path, amountOut: finalAmountOut }
      } catch {
        // Try next path if liquidity or pair is unavailable.
      }
    }

    throw new Error('No quote route found')
  }

  const buildLoginMessage = () => {
    return [
      'Servisaco Swap Login',
      `Address: ${address}`,
      `Chain ID: ${chainId}`,
      `Time: ${new Date().toISOString()}`,
      'I authorize this wallet to access Servisaco Swap.',
    ].join('\n')
  }

  const handleLogin = async () => {
    try {
      if (!isConnected || !address) {
        setStatus('Conecta tu wallet antes de iniciar sesion.')
        return
      }

      const message = buildLoginMessage()
      const signature = await signMessageAsync({ message })
      const payload = {
        address,
        chainId,
        message,
        signature,
        loginAt: new Date().toISOString(),
      }

      localStorage.setItem(LOGIN_STORAGE_KEY, JSON.stringify(payload))
      setLoginInfo(payload)
      setStatus('Sesion iniciada con firma de wallet. Datos guardados localmente.')
    } catch (error) {
      setStatus(error?.shortMessage || error?.message || 'No fue posible firmar el login.')
    }
  }

  const selectedAssetBalance = useMemo(() => {
    if (selectedAsset.isNative) {
      return bnbBalance?.value || 0n
    }

    return usdtBalance || 0n
  }, [bnbBalance?.value, selectedAsset.isNative, usdtBalance])

  const selectedAssetBalanceFormatted = useMemo(() => {
    return formatUnits(selectedAssetBalance, selectedAsset.decimals)
  }, [selectedAsset.decimals, selectedAssetBalance])

  const amountForInput = (amountRaw) => {
    const formatted = formatUnits(amountRaw, selectedAsset.decimals)
    if (!formatted.includes('.')) {
      return formatted
    }

    const [integerPart, decimalPart] = formatted.split('.')
    const compactDecimals = decimalPart.slice(0, 6).replace(/0+$/, '')
    return compactDecimals ? `${integerPart}.${compactDecimals}` : integerPart
  }

  const setAmountByPercent = (percent) => {
    if (selectedAssetBalance <= 0n) {
      setInputAmount('0')
      return
    }

    const amount = (selectedAssetBalance * BigInt(percent)) / 100n
    setInputAmount(amountForInput(amount))
  }

  const setMaxAmount = () => {
    if (selectedAssetBalance <= 0n) {
      setInputAmount('0')
      return
    }

    if (selectedAsset.isNative) {
      const spendable = selectedAssetBalance > BNB_GAS_RESERVE_WEI ? selectedAssetBalance - BNB_GAS_RESERVE_WEI : 0n
      setInputAmount(amountForInput(spendable))
      return
    }

    setInputAmount(amountForInput(selectedAssetBalance))
  }

  const fetchQuote = async () => {
    try {
      if (!isConnected || !isAuthenticated || !publicClient || Number(inputAmount) <= 0) {
        setQuote(null)
        return
      }

      const amountIn = parseUnits(inputAmount, selectedAsset.decimals)
      const quoteResult = await getQuoteFromPaths(amountIn)

      setQuote({
        amountIn,
        path: quoteResult.path,
        amountOut: quoteResult.amountOut,
      })
    } catch {
      setQuote(null)
      setStatus('No se pudo obtener cotizacion. Verifica liquidez del token en PancakeSwap V2.')
    }
  }

  useEffect(() => {
    fetchQuote()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inputAmount, isAuthenticated, isConnected, publicClient, selectedAsset])

  const ensureBnbChain = async () => {
    if (chainId === BNB_CHAIN_ID) {
      return true
    }

    try {
      await switchChainAsync({ chainId: BNB_CHAIN_ID })
      return true
    } catch (error) {
      setStatus(error?.shortMessage || error?.message || 'No fue posible cambiar a BNB Chain.')
      return false
    }
  }

  const handleSwap = async () => {
    setStatus('')
    setIsSwapping(true)

    try {
      if (!publicClient || !walletClient || !address) {
        setStatus('Conecta tu wallet para ejecutar el swap.')
        return
      }

      const onBnbChain = await ensureBnbChain()
      if (!onBnbChain) {
        return
      }

      const amountIn = parseUnits(inputAmount, selectedAsset.decimals)
      const quoteResult = await getQuoteFromPaths(amountIn)
      const path = quoteResult.path

      const expectedOut = quoteResult.amountOut
      const slippageBasisPoints = BigInt(Math.floor(Number(slippage) * 100))
      const amountOutMin = expectedOut - (expectedOut * slippageBasisPoints) / 10000n
      const deadline = BigInt(Math.floor(Date.now() / 1000) + 60 * 20)

      let txHash

      if (selectedAsset.isNative) {
        txHash = await walletClient.writeContract({
          account: address,
          address: PANCAKESWAP_V2_ROUTER,
          abi: routerAbi,
          functionName: 'swapExactETHForTokens',
          args: [amountOutMin, path, address, deadline],
          value: amountIn,
        })
      } else {
        const allowance = await publicClient.readContract({
          address: USDT_BSC_ADDRESS,
          abi: erc20Abi,
          functionName: 'allowance',
          args: [address, PANCAKESWAP_V2_ROUTER],
        })

        if (allowance < amountIn) {
          setStatus('Aprobando USDT para PancakeSwap...')
          const approveHash = await walletClient.writeContract({
            account: address,
            address: USDT_BSC_ADDRESS,
            abi: erc20Abi,
            functionName: 'approve',
            args: [PANCAKESWAP_V2_ROUTER, MAX_UINT256],
          })

          await publicClient.waitForTransactionReceipt({ hash: approveHash })
        }

        txHash = await walletClient.writeContract({
          account: address,
          address: PANCAKESWAP_V2_ROUTER,
          abi: routerAbi,
          functionName: 'swapExactTokensForTokens',
          args: [amountIn, amountOutMin, path, address, deadline],
        })
      }

      setStatus(`Transaccion enviada: ${txHash}. Esperando confirmacion...`)

      await publicClient.waitForTransactionReceipt({ hash: txHash })
      setStatus(`Swap completado con exito. Hash: ${txHash}`)
      await fetchQuote()
    } catch (error) {
      setStatus(error?.shortMessage || error?.message || 'No se pudo completar el swap.')
    } finally {
      setIsSwapping(false)
    }
  }

  if (!isConnected || !isAuthenticated) {
    return (
      <div className="auth-shell">
        <div className="auth-card">
          <p className="eyebrow">Servisaco DeFi</p>
          <h1>Iniciar sesion</h1>
          <p className="subtitle">Conecta tu wallet y firma para entrar al swap.</p>
          <ConnectButton />
          <button type="button" onClick={handleLogin} disabled={!isConnected || signingLogin}>
            {signingLogin ? 'Firmando...' : 'Iniciar sesion con firma'}
          </button>
          {status ? <p className="status">{status}</p> : null}
        </div>
      </div>
    )
  }

  return (
    <div className="app-shell">
      <header className="hero">
        <p className="eyebrow">Servisaco DeFi</p>
        <h1>Compra {tokenMeta.symbol} con tu wallet Rainbow</h1>
        <p className="subtitle">Wallet conectada. Ya puedes cotizar y hacer swap en BNB Chain.</p>
      </header>

      <section className="panel">
        <div className="panel-head">
          <h2>Conexion</h2>
          <ConnectButton />
        </div>

        <div className="meta-grid">
          <div>
            <strong>Token objetivo</strong>
            <p>{TOKEN_ADDRESS}</p>
          </div>
          <div>
            <strong>Red requerida</strong>
            <p>BNB Chain</p>
          </div>
          <div>
            <strong>Moneda de entrada</strong>
            <p>{selectedAsset.symbol}</p>
          </div>
          <div>
            <strong>Wallet actual</strong>
            <p>{connectionInfo?.address || 'Sin conexion'}</p>
          </div>
          <div>
            <strong>Sesion firmada</strong>
            <p>{loginInfo?.loginAt ? new Date(loginInfo.loginAt).toLocaleString() : 'No iniciada'}</p>
          </div>
        </div>
      </section>

      <section className="panel">
        <h2>
          Swap {selectedAsset.symbol} → {tokenMeta.symbol}
        </h2>

        <label htmlFor="asset">Moneda para pagar</label>
        <select id="asset" value={inputAsset} onChange={(event) => setInputAsset(event.target.value)}>
          <option value="BNB">BNB</option>
          <option value="USDT">{usdtMeta.symbol}</option>
        </select>

        <label htmlFor="inputAmount">{selectedAsset.symbol} a invertir</label>
        <input
          id="inputAmount"
          type="number"
          step="0.0001"
          min="0"
          value={inputAmount}
          onChange={(event) => setInputAmount(event.target.value)}
        />
        <div className="quick-amounts">
          <span className="balance-label">Balance: {Number(selectedAssetBalanceFormatted).toLocaleString()} {selectedAsset.symbol}</span>
          <div className="quick-buttons">
            <button type="button" className="ghost" onClick={() => setAmountByPercent(25)}>
              25%
            </button>
            <button type="button" className="ghost" onClick={() => setAmountByPercent(50)}>
              50%
            </button>
            <button type="button" className="ghost" onClick={setMaxAmount}>
              MAX
            </button>
          </div>
        </div>

        <label htmlFor="slippage">Slippage (%)</label>
        <input
          id="slippage"
          type="number"
          step="0.1"
          min="0.1"
          max="20"
          value={slippage}
          onChange={(event) => setSlippage(event.target.value)}
        />

        <div className="quote-box">
          <span>Cotizacion aproximada</span>
          <strong>
            {quote
              ? `${Number(formatUnits(quote.amountOut, tokenMeta.decimals)).toLocaleString()} ${tokenMeta.symbol}`
              : 'Sin cotizacion'}
          </strong>
        </div>

        <button type="button" onClick={handleSwap} disabled={!canSwap || isSwapping || switchingChain}>
          {isSwapping ? 'Ejecutando swap...' : `Comprar ${tokenMeta.symbol}`}
        </button>
      </section>

      {status ? <p className="status">{status}</p> : null}
    </div>
  )
}

export default App
