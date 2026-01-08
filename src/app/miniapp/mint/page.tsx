'use client';

import { SwipeableTabNavigator } from '@/components/miniapp/SwipeableTabNavigator';
import { FaucetView } from '@/components/miniapp/FaucetView';
import { MintView } from '@/components/miniapp/MintView';
import { useState } from 'react';

export default function MiniAppMintPage() {
    const [activeTab, setActiveTab] = useState('mint');

    const tabs = [
        { id: 'mint', label: 'Mint' },
        { id: 'faucet', label: 'Faucet' },
    ];

    return (
        <SwipeableTabNavigator
            tabs={tabs}
            activeTab={activeTab}
            onTabChange={setActiveTab}
            variant="integrated"
        >
            <div className="px-4">
                {activeTab === 'mint' && <MintView />}
                {activeTab === 'faucet' && <FaucetView />}
            </div>
        </SwipeableTabNavigator>
    );
}
