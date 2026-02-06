'use client';

import { SwipeableTabNavigator } from '@/components/miniapp/SwipeableTabNavigator';
import { FaucetView } from '@/components/miniapp/FaucetView';
import { MintView } from '@/components/miniapp/MintView';
import { NotificationPrompt } from '@/components/miniapp/NotificationPrompt';
import { TokenView } from '@/components/miniapp/TokenView';
import { AchievementView } from '@/components/miniapp/AchievementView';
import { OGsView } from '@/components/miniapp/OGsView';
import { RevenueStatusView } from '@/components/miniapp/RevenueStatusView';
import { StakingView } from '@/components/miniapp/StakingView';
import { useState } from 'react';

export default function MiniAppMintPage() {
    const [activeTab, setActiveTab] = useState('mint');

    // Main focus tabs
    const mainTabs = [
        { id: 'mint', label: 'Mint' },
        { id: 'staking', label: 'Staking' },
    ];

    // Additional tabs in "More" dropdown
    const moreTabs = [
        { id: 'faucet', label: 'Faucet' },
        { id: 'quests', label: 'Quests' },
        { id: 'ogs', label: 'OGs' },
        { id: 'token', label: '$FATHOM' },
        { id: 'revenue', label: 'Revenue' },
    ];

    // All tabs combined for content rendering
    const allTabs = [...mainTabs, ...moreTabs];

    // Navigate to Quests tab (called from locked Abyss Pioneer NFT)
    const handleNavigateToQuests = () => {
        setActiveTab('quests');
    };

    return (
        <SwipeableTabNavigator
            tabs={mainTabs}
            moreTabs={moreTabs}
            activeTab={activeTab}
            onTabChange={setActiveTab}
            variant="integrated"
        >
            <div className="px-4">
                <NotificationPrompt />
                {activeTab === 'mint' && <MintView onNavigateToQuests={handleNavigateToQuests} />}
                {activeTab === 'staking' && <StakingView />}
                {activeTab === 'faucet' && <FaucetView />}
                {activeTab === 'quests' && <AchievementView />}
                {activeTab === 'ogs' && <OGsView />}
                {activeTab === 'token' && <TokenView />}
                {activeTab === 'revenue' && <RevenueStatusView />}
            </div>
        </SwipeableTabNavigator>
    );
}
