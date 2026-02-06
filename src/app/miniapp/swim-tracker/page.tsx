'use client';

import { SwipeableTabNavigator } from '@/components/miniapp/SwipeableTabNavigator';
import { NotificationPrompt } from '@/components/miniapp/NotificationPrompt';
import { SwimTrackerSettings } from '@/components/miniapp/swim/SwimTrackerSettings';
import { SwimPositionDashboard } from '@/components/miniapp/swim/SwimPositionDashboard';
import { SwimActivityFeed } from '@/components/miniapp/swim/SwimActivityFeed';
import { useState } from 'react';

export default function SwimTrackerPage() {
    const [activeTab, setActiveTab] = useState('settings');

    const mainTabs = [
        { id: 'settings', label: 'Settings' },
        { id: 'positions', label: 'Positions' },
        { id: 'activity', label: 'Activity' },
    ];

    return (
        <SwipeableTabNavigator
            tabs={mainTabs}
            activeTab={activeTab}
            onTabChange={setActiveTab}
            variant="integrated"
        >
            <div className="px-4">
                <NotificationPrompt />
                {activeTab === 'settings' && <SwimTrackerSettings />}
                {activeTab === 'positions' && <SwimPositionDashboard />}
                {activeTab === 'activity' && <SwimActivityFeed />}
            </div>
        </SwipeableTabNavigator>
    );
}
