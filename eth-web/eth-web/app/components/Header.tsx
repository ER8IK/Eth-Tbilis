// app/components/Header.tsx
'use client';

import React, { FC } from "react";
import { ConnectButton } from '@rainbow-me/rainbowkit';
import Link from "next/link";

interface HeaderProps {}

const Header: FC<HeaderProps> = () => {
  return (
    <header className="fixed top-0 w-full z-50 bg-gray-400/95 backdrop-blur-sm text-white shadow-md">
      <div className="max-w-7xl mx-auto flex justify-between items-center px-6 py-2">
        {/* Logo + Name */}
        <div className="flex items-center space-x-3">
          <img
            src="/logo_ETHTibilisi_bagliore.png"
            alt="Glue Swap logo"
            width={60}
            height={60}
            className="w-14 h-14 object-contain"
          />

          <Link
            href="#home"
            className="text-xl sm:text-3xl font-bold text-gray-200"
          >
            🔥 Glue Swap
          </Link>
        </div>

        {/* RainbowKit ConnectButton in gray style */}
        <div>
          <ConnectButton.Custom>
            {({ account, openConnectModal, openAccountModal, mounted }) => (
              <button
                onClick={() => {
                  if (!mounted) return;
                  if (!account) openConnectModal();
                  else openAccountModal();
                }}
                className="px-4 py-2 bg-gray-700 hover:bg-gray-600 text-white font-medium rounded-lg transition-all duration-200"
              >
                {account ? `${account.displayName}` : "Connect Wallet"}
              </button>
            )}
          </ConnectButton.Custom>
        </div>
      </div>
    </header>
  );
};

export default Header;
