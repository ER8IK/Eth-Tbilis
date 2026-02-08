// app/components/Swap.tsx
'use client';

import { useState, useEffect } from 'react';
import { useAccount, useBalance, useReadContract, useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import { parseUnits, formatUnits } from 'viem';
import { SimpleGlueSwapABI } from '../abi/SimpleGlueSwap';

// Replace these addresses with real ones after deployment
const SWAP_CONTRACT_ADDRESS = '0x38776C43EE662fcDb8E5D9CFB7EdB8F7E5A63aC7'; // Replace with your SimpleGlueSwap contract address
const OUR_TOKEN_ADDRESS = '0xef264bafe4E4DCB6FbD3581eaac5265Cf36c4329'; // Your token address

// Popular Sepolia test tokens
const ALLOWED_TOKENS = [
  { 
    address: '0x7b79995e5f793A07Bc00c21412e50Ecae098E7f9', 
    name: 'WETH', 
    decimals: 18, 
    img: 'https://cryptologos.cc/logos/ethereum-eth-logo.png' 
  },
  { 
    address: '0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238', 
    name: 'USDC', 
    decimals: 6, 
    img: 'https://cryptologos.cc/logos/usd-coin-usdc-logo.png' 
  },
  { 
    address: '0x94a9D9AC8a22534E3FaCa9F4e7F2E2cf85d5E4C8', 
    name: 'USDT', 
    decimals: 6, 
    img: 'https://cryptologos.cc/logos/tether-usdt-logo.png' 
  },
];

export default function Swap() {
  const { address, isConnected } = useAccount();
  const [tokenIn, setTokenIn] = useState(ALLOWED_TOKENS[0]);
  const [amountIn, setAmountIn] = useState('');
  const [amountOut, setAmountOut] = useState('');
  const [error, setError] = useState('');

  // User balance for selected token
  const { data: tokenBalance } = useBalance({
    address,
    token: tokenIn.address as `0x${string}`,
  });

  // User balance for our token
  const { data: ourTokenBalance } = useBalance({
    address,
    token: OUR_TOKEN_ADDRESS as `0x${string}`,
  });

  // Contract balance for our token (liquidity)
  const { data: contractOurTokenBalance } = useBalance({
    address: SWAP_CONTRACT_ADDRESS as `0x${string}`,
    token: OUR_TOKEN_ADDRESS as `0x${string}`,
  });

  // Get swap quote
  const { data: quote, isLoading: isQuoteLoading, error: quoteError } = useReadContract({
    address: SWAP_CONTRACT_ADDRESS as `0x${string}`,
    abi: SimpleGlueSwapABI,
    functionName: 'getQuote',
    args: [
      tokenIn.address as `0x${string}`, 
      parseUnits(amountIn || '0', tokenIn.decimals)
    ],
    query: { 
      enabled: amountIn !== '' && parseFloat(amountIn) > 0,
      retry: 2,
    },
  });

  // Send swap transaction
  const { 
    data: hash, 
    writeContract: swap, 
    isPending: isSwapLoading,
    error: swapError 
  } = useWriteContract();

  // Wait for transaction confirmation
  const { isLoading: isConfirming, isSuccess: isConfirmed } = useWaitForTransactionReceipt({
    hash,
  });

  // Update amountOut when quote changes
  useEffect(() => {
    if (quote) {
      // Assume our token has 18 decimals
      setAmountOut(formatUnits(quote as bigint, 18));
    } else {
      setAmountOut('');
    }
  }, [quote]);

  // Handle errors
  useEffect(() => {
    if (quoteError) {
      setError(quoteError.message.includes('Token not allowed') 
        ? 'This token is not allowed for swapping'
        : quoteError.message.includes('Not enough liquidity')
        ? 'Not enough liquidity'
        : 'Error calculating quote');
    } else if (swapError) {
      setError(swapError.message);
    } else {
      setError('');
    }
  }, [quoteError, swapError]);

  const handleAmountChange = (value: string) => {
    // Validate input as a number
    if (value === '' || /^\d*\.?\d*$/.test(value)) {
      setAmountIn(value);
    }
  };

  const handleMax = () => {
    if (tokenBalance) {
      setAmountIn(formatUnits(tokenBalance.value, tokenIn.decimals));
    }
  };

  const handleSwap = () => {
    if (!amountIn || parseFloat(amountIn) <= 0) {
      setError('Enter an amount to swap');
      return;
    }

    if (!swap) {
      setError('Contract is not ready for transaction');
      return;
    }

    try {
      swap({
        address: SWAP_CONTRACT_ADDRESS as `0x${string}`,
        abi: SimpleGlueSwapABI,
        functionName: 'swap',
        args: [
          tokenIn.address as `0x${string}`, 
          parseUnits(amountIn, tokenIn.decimals)
        ],
      });
    } catch (err: any) {
      setError(err.message || 'Error sending transaction');
    }
  };

  // Format numbers for display
  const formatBalance = (balance: any, decimals: number) => {
    if (!balance) return '0';
    const value = parseFloat(formatUnits(balance.value, decimals));
    if (value < 0.000001) return '0';
    if (value < 0.01) return value.toFixed(6);
    if (value < 1) return value.toFixed(4);
    if (value < 1000) return value.toFixed(2);
    return value.toLocaleString('en-US', { maximumFractionDigits: 2 });
  };

  return (
    <div className="max-w-md mx-auto mt-10 p-6 bg-gradient-to-br from-gray-900 to-gray-800 rounded-2xl shadow-2xl border border-gray-700">
      <div className="flex items-center justify-center mb-6">
        <div className="w-8 h-8 bg-gradient-to-r from-blue-500 to-purple-500 rounded-full mr-3"></div>
        <h1 className="text-2xl font-bold text-white">Glue Swap</h1>
      </div>

      {!isConnected ? (
        <div className="text-center p-6 bg-gradient-to-r from-yellow-900/30 to-orange-900/30 rounded-xl border border-yellow-700/50">
          <p className="text-yellow-300 font-medium mb-3">🔗 Connect Wallet</p>
          <p className="text-gray-400 text-sm">Connect MetaMask to start swapping</p>
        </div>
      ) : (
        <>
          {/* Token selection */}
          <div className="mb-5">
            <label className="block text-sm font-medium mb-2 text-gray-300">
              From:
            </label>
            <div className="flex items-center justify-between p-3 bg-gray-800 rounded-xl border border-gray-700 hover:border-gray-600 transition-colors">
              <div className="flex items-center">
                <img 
                  src={tokenIn.img} 
                  alt={tokenIn.name} 
                  className="w-8 h-8 rounded-full mr-3"
                  onError={(e) => {
                    e.currentTarget.src = `https://via.placeholder.com/32/718096/ffffff?text=${tokenIn.name[0]}`;
                  }}
                />
                <div>
                  <select
                    className="bg-transparent text-white font-medium focus:outline-none cursor-pointer"
                    value={tokenIn.address}
                    onChange={(e) => {
                      const token = ALLOWED_TOKENS.find(t => t.address === e.target.value);
                      if (token) {
                        setTokenIn(token);
                        setAmountIn('');
                      }
                    }}
                  >
                    {ALLOWED_TOKENS.map((token) => (
                      <option key={token.address} value={token.address} className="bg-gray-900">
                        {token.name}
                      </option>
                    ))}
                  </select>
                  <p className="text-xs text-gray-500">Sepolia Testnet</p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-sm text-gray-400">Balance</p>
                <p className="text-white font-medium">
                  {tokenBalance ? formatBalance(tokenBalance, tokenIn.decimals) : '0'} {tokenIn.name}
                </p>
              </div>
            </div>
          </div>

          {/* Amount input */}
          <div className="mb-5">
            <div className="flex justify-between items-center mb-2">
              <label className="block text-sm font-medium text-gray-300">Amount:</label>
              <button
                type="button"
                onClick={handleMax}
                className="text-sm bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white px-3 py-1 rounded-lg transition-all"
              >
                MAX
              </button>
            </div>
            <div className="relative">
              <input
                type="text"
                inputMode="decimal"
                pattern="^[0-9]*[.,]?[0-9]*$"
                value={amountIn}
                onChange={(e) => handleAmountChange(e.target.value)}
                className="w-full p-4 bg-gray-800 border border-gray-700 rounded-xl text-white text-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder="0.0"
              />
              <div className="absolute right-4 top-1/2 transform -translate-y-1/2">
                <span className="text-gray-400">{tokenIn.name}</span>
              </div>
            </div>
          </div>

          {/* Down arrow */}
          <div className="flex justify-center mb-5">
            <div className="w-10 h-10 bg-gradient-to-r from-blue-600 to-purple-600 rounded-full flex items-center justify-center">
              <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 14l-7 7m0 0l-7-7m7 7V3" />
              </svg>
            </div>
          </div>

          {/* Receiving token */}
          <div className="mb-6 p-4 bg-gradient-to-r from-gray-800 to-gray-900 rounded-xl border border-gray-700">
            <div className="flex justify-between items-center mb-2">
              <span className="text-gray-300">You will receive:</span>
              <div className="flex items-center">
                <div className="w-6 h-6 bg-gradient-to-r from-green-500 to-emerald-500 rounded-full mr-2"></div>
                <span className="font-bold text-white text-xl">
                  {isQuoteLoading ? '...' : amountOut || '0'} GST
                </span>
              </div>
            </div>
            <div className="text-sm text-gray-500">
              <div className="flex justify-between">
                <span>Your balance:</span>
                <span>{ourTokenBalance ? formatBalance(ourTokenBalance, 18) : '0'} GST</span>
              </div>
              <div className="flex justify-between mt-1">
                <span>Available for swap:</span>
                <span>{contractOurTokenBalance ? formatBalance(contractOurTokenBalance, 18) : '0'} GST</span>
              </div>
            </div>
          </div>

          {/* Swap button */}
          <button
            onClick={handleSwap}
            disabled={isSwapLoading || isConfirming || !amountIn || parseFloat(amountIn) <= 0}
            className="w-full p-4 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 disabled:from-gray-700 disabled:to-gray-800 text-white font-bold rounded-xl transition-all duration-200 disabled:cursor-not-allowed shadow-lg"
          >
            {isSwapLoading || isConfirming ? (
              <div className="flex items-center justify-center">
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin mr-2"></div>
                Processing...
              </div>
            ) : isConfirmed ? (
              <div className="flex items-center justify-center">
                <svg className="w-5 h-5 text-green-400 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
                Success!
              </div>
            ) : (
              'Swap'
            )}
          </button>

          {/* Errors */}
          {error && (
            <div className="mt-4 p-3 bg-red-900/30 border border-red-700 rounded-lg">
              <p className="text-red-300 text-sm flex items-center">
                <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                {error}
              </p>
            </div>
          )}

          {/* Fees info */}
          <div className="mt-5 p-4 bg-gray-800/50 rounded-xl border border-gray-700">
            <h3 className="text-sm font-medium text-gray-300 mb-2">Fees Information</h3>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span>Treasury fee:</span>
                <span className="text-yellow-400">5%</span>
              </div>
              <div className="flex justify-between">
                <span>Glue fee:</span>
                <span className="text-blue-400">1%</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-gray-700">
                <span>Total fee:</span>
                <span className="text-white font-medium">6%</span>
              </div>
              <p className="text-xs text-gray-500 mt-3">
                💡 1% of the fee goes to Glue Protocol to back the token with real assets
              </p>
            </div>
          </div>

          {/* Transaction status */}
          {hash && (
            <div className="mt-4 p-3 bg-green-900/30 border border-green-700 rounded-lg">
              <p className="text-green-300 text-sm flex items-center">
                <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                Transaction sent!
              </p>
              <a 
                href={`https://sepolia.etherscan.io/tx/${hash}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-400 text-xs mt-1 hover:text-blue-300 inline-block"
              >
                View on Etherscan →
              </a>
            </div>
          )}
        </>
      )}
    </div>
  );
}
