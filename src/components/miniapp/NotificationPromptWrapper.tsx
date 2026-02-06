'use client';

import { useFarcasterMiniApp } from '@/components/FarcasterMiniAppProvider';
import { useState, useEffect } from 'react';

/**
 * Component to encourage users to add the miniapp and enable notifications
 * Uses Neynar's managed notification service (webhook URL in manifest)
 * Shows both "Add App" and "Enable Notifications" buttons
 * Friendly and dismissible with X button
 */
export function NotificationPrompt() {
  const { isMiniApp, fid, username } = useFarcasterMiniApp();
  const [isAdding, setIsAdding] = useState(false);
  const [showPrompt, setShowPrompt] = useState(false);
  const [isChecking, setIsChecking] = useState(true);

  // Check if notifications are enabled and if user dismissed
  useEffect(() => {
    if (typeof window === 'undefined' || !isMiniApp || !fid) {
      setIsChecking(false);
      return;
    }

    // Check if explicitly dismissed
    const dismissed = localStorage.getItem(`fathom-miniapp-dismissed-${fid}`);
    if (dismissed) {
      setShowPrompt(false);
      setIsChecking(false);
      return;
    }

    // Check if we know notifications are enabled (set when user successfully adds/enables)
    const notificationsEnabled = localStorage.getItem(`fathom-miniapp-notifications-enabled-${fid}`);
    if (notificationsEnabled === 'true') {
      // We know notifications are enabled, hide the prompt
      setShowPrompt(false);
      setIsChecking(false);
      return;
    }

    // We don't know if notifications are enabled, show the prompt
    // (Note: We can't check without calling addMiniApp which shows a modal,
    // so we only know if they've enabled through our buttons)
    setShowPrompt(true);
    setIsChecking(false);
  }, [isMiniApp, fid]);

  // Don't show while checking status
  if (isChecking) {
    return null;
  }

  // Only show in miniapp and if we have a user and prompt should be visible
  if (!isMiniApp || !fid || !showPrompt) {
    return null;
  }

  const handleAddMiniApp = async () => {
    try {
      setIsAdding(true);

      // Use Farcaster SDK directly (works without @neynar/react)
      const { sdk } = await import('@farcaster/miniapp-sdk');
      const result = await sdk.actions.addMiniApp();

      console.log('[NotificationPrompt] User added miniapp - Neynar will handle notification token via webhook');

      // Check if notifications are enabled
      if (result?.notificationDetails) {
        // Notifications are enabled!
        if (typeof window !== 'undefined' && fid) {
          localStorage.setItem(`fathom-miniapp-notifications-enabled-${fid}`, 'true');
        }
        // Hide the prompt since notifications are enabled
        setShowPrompt(false);
      } else {
        // App added but notifications might not be enabled
        // Keep prompt visible so they can enable notifications
      }

      // Mark as prompted
      if (typeof window !== 'undefined' && fid) {
        localStorage.setItem(`fathom-miniapp-prompted-${fid}`, 'true');
        localStorage.setItem(`fathom-miniapp-prompted-time-${fid}`, Date.now().toString());
      }
    } catch (error) {
      console.error('[NotificationPrompt] Failed to add miniapp:', error);
    } finally {
      setIsAdding(false);
    }
  };

  const handleEnableNotifications = async () => {
    try {
      setIsAdding(true);

      // Try calling addMiniApp - if app is already added, it may prompt to enable notifications
      const { sdk } = await import('@farcaster/miniapp-sdk');
      const result = await sdk.actions.addMiniApp();

      // Check if notifications are now enabled
      if (result?.notificationDetails) {
        // Notifications are enabled!
        if (typeof window !== 'undefined' && fid) {
          localStorage.setItem(`fathom-miniapp-notifications-enabled-${fid}`, 'true');
        }
        // Hide the prompt since notifications are enabled
        setShowPrompt(false);
        console.log('[NotificationPrompt] Notifications enabled!');
      } else {
        console.log('[NotificationPrompt] App already added, notifications may need to be enabled in settings');
      }

      // Mark as prompted
      if (typeof window !== 'undefined' && fid) {
        localStorage.setItem(`fathom-miniapp-prompted-${fid}`, 'true');
        localStorage.setItem(`fathom-miniapp-prompted-time-${fid}`, Date.now().toString());
      }
    } catch (error) {
      console.error('[NotificationPrompt] Failed to enable notifications:', error);
    } finally {
      setIsAdding(false);
    }
  };

  const handleDismiss = () => {
    if (typeof window !== 'undefined' && fid) {
      localStorage.setItem(`fathom-miniapp-dismissed-${fid}`, 'true');
    }
    setShowPrompt(false);
  };

  return (
    <div className="mb-4 p-4 bg-gradient-to-r from-electric-blue/10 to-purple-500/10 border border-electric-blue/30 rounded-lg relative">
      {/* X button to dismiss */}
      <button
        onClick={handleDismiss}
        className="absolute top-2 right-2 p-1 text-gray-400 hover:text-gray-200 transition-colors rounded-full hover:bg-gray-800/50"
        aria-label="Dismiss notification prompt"
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>

      <div className="flex items-start gap-3 pr-6">
        <div className="flex-shrink-0">
          <svg className="w-5 h-5 text-electric-blue mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
          </svg>
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-sm font-bold text-electric-blue mb-1">
            🔔 Stay in the Loop!
          </div>
          <p className="text-xs text-gray-300 mb-3">
            Get notified about new mints, faucet updates, and exclusive drops!
          </p>
          <div className="flex gap-2 flex-wrap">
            <button
              onClick={handleAddMiniApp}
              disabled={isAdding}
              className="px-3 py-1.5 bg-electric-blue hover:bg-electric-blue/80 text-black text-xs font-bold rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isAdding ? '...' : '✨ Add App'}
            </button>
            <button
              onClick={handleEnableNotifications}
              disabled={isAdding}
              className="px-3 py-1.5 bg-purple-500 hover:bg-purple-500/80 text-white text-xs font-bold rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isAdding ? '...' : '🔔 Enable'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
