"use client";

import { useState, useEffect } from "react";
import { useBrainSocket } from "./useBrainSocket";

export type ThoughtType = "ANALYSIS" | "DECISION" | "EXECUTION" | "IDLE" | "USER" | "FATHOM";
export type WalletActionType = "BURN_FEES" | "BUY_BACK" | "ADD_LIQUIDITY" | "EXECUTION" | "ACTION";

export interface BrainThought {
  id: string;
  timestamp: number;
  type: ThoughtType;
  message: string;
  confidence: number;
  metadata?: Record<string, any>;
}

export interface WalletAction {
  id: string;
  timestamp: number;
  type: WalletActionType;
  // Specific action sub-type like 'QUOTE_READY'
  action?: string;
  amount: number;
  tokenSymbol: string;
  txHash: string;
  status: "PENDING" | "CONFIRMED" | "FAILED";
  metadata?: Record<string, any>;
}

export const useBrainData = () => {
  const { isConnected, realtimeEvents } = useBrainSocket();

  // Keep legacy simulation state for "Life" but override logs with real data if available
  const [thoughts, setThoughts] = useState<BrainThought[]>([]);
  const [actions, setActions] = useState<WalletAction[]>([]);
  const [isBurning, setIsBurning] = useState(false);

  useEffect(() => {
    if (isConnected && realtimeEvents.length > 0) {
      // Parse realtime events into thoughts/actions structure
      const latest = realtimeEvents[0];

      // Handle ACTION events
      if (latest.type === 'ACTION') {
        const newAction: WalletAction = {
          id: `act-${Date.now()}-${Math.random()}`,
          timestamp: latest.timestamp,
          type: "ACTION",
          action: latest.action, // e.g. 'QUOTE_READY'
          amount: 0,
          tokenSymbol: "SOL",
          txHash: "---",
          status: "PENDING",
          metadata: latest.metadata
        };

        // Log actions as thoughts too for visibility in terminal
        const newThought: BrainThought = {
          id: `th-${Date.now()}-${Math.random()}`,
          timestamp: latest.timestamp,
          type: "EXECUTION",
          message: `${latest.action}: ${latest.details || ''}`,
          confidence: 1.0
        };
        setThoughts(prev => [newThought, ...prev].slice(0, 20));

        setIsBurning(true);
        setTimeout(() => setIsBurning(false), 500);
      }

      // Handle FATHOM_SIGNAL (Live Feed)
      if (latest.type === 'FATHOM_SIGNAL') {
        const signal = latest.signal;
        const newThought: BrainThought = {
          id: `fathom-${Date.now()}-${Math.random()}`,
          timestamp: latest.timestamp,
          type: "FATHOM",
          message: `DOT CONNECTED: ${signal.from.slice(0, 6)}... -> ${signal.to ? signal.to.slice(0, 6) : 'Unknown'} (${parseFloat(signal.value).toFixed(4)} ETH)`,
          confidence: 1.0,
          metadata: signal
        };
        setThoughts(prev => [newThought, ...prev].slice(0, 50));
      }

      // Handle SYSTEM/THOUGHT/ANALYSIS/EXECUTION events
      const validTypes = ['SYSTEM', 'THOUGHT', 'ANALYSIS', 'EXECUTION', 'DECISION', 'USER'];
      if (validTypes.includes(latest.type)) {
        const effectiveType: ThoughtType = (latest.type === 'SYSTEM' || latest.type === 'THOUGHT')
          ? "ANALYSIS"
          : (latest.type as ThoughtType); // Safe cast as we validated against known types roughly via logic

        const newThought: BrainThought = {
          id: `th-${Date.now()}-${Math.random()}`,
          timestamp: latest.timestamp,
          type: effectiveType,
          message: latest.message || latest.details || "Processing...",
          confidence: 0.9
        };
        setThoughts(prev => [newThought, ...prev].slice(0, 50));
      }
    }
  }, [realtimeEvents, isConnected]);

  // Fallback Simulation (Only if NOT connected)
  useEffect(() => {
    if (isConnected) return;

    const interval = setInterval(() => {
      // Heartbeat or random thought could go here
    }, 5000);

    return () => clearInterval(interval);
  }, [isConnected]);

  const addThought = (thought: BrainThought) => {
    setThoughts(prev => [thought, ...prev].slice(0, 50));
  };

  return { thoughts, actions, isBurning, isConnected, addThought };
};
