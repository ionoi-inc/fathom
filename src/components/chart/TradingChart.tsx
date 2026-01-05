"use client";

import { createChart, ColorType, IChartApi, ISeriesApi, Time, CandlestickSeries } from 'lightweight-charts';
import React, { useEffect, useRef, useState } from 'react';

interface ChartProps {
    data?: {
        time: number;
        open: number;
        high: number;
        low: number;
        close: number;
    }[];
    colors?: {
        backgroundColor?: string;
        lineColor?: string;
        textColor?: string;
        areaTopColor?: string;
        areaBottomColor?: string;
    };
}

export const TradingChart: React.FC<ChartProps> = (props) => {
    const {
        data = [], // Default to empty if no data stream yet
        colors: {
            backgroundColor = 'transparent',
            lineColor = '#2962FF',
            textColor = '#D9D9D9',
            areaTopColor = '#2962FF',
            areaBottomColor = 'rgba(41, 98, 255, 0.28)',
        } = {},
    } = props;

    const chartContainerRef = useRef<HTMLDivElement>(null);
    const chartRef = useRef<any>(null);
    const seriesRef = useRef<ISeriesApi<"Candlestick"> | null>(null);

    useEffect(() => {
        if (!chartContainerRef.current) return;

        const handleResize = () => {
            chartRef.current?.applyOptions({ width: chartContainerRef.current?.clientWidth || 0 });
        };

        const chart = createChart(chartContainerRef.current, {
            layout: {
                background: { type: ColorType.Solid, color: 'transparent' },
                textColor: '#666',
            },
            width: chartContainerRef.current.clientWidth,
            height: chartContainerRef.current.clientHeight,
            grid: {
                vertLines: { color: 'rgba(255, 255, 255, 0.02)' }, // Ultra subtle
                horzLines: { color: 'rgba(255, 255, 255, 0.02)' },
            },
            crosshair: {
                mode: 1, // Magnet
                vertLine: { color: 'rgba(0, 240, 255, 0.3)', style: 3, labelBackgroundColor: '#00f0ff' },
                horzLine: { color: 'rgba(0, 240, 255, 0.3)', style: 3, labelBackgroundColor: '#00f0ff' },
            },
            timeScale: {
                borderColor: 'rgba(255, 255, 255, 0.05)',
                timeVisible: true,
            },
            rightPriceScale: {
                borderColor: 'rgba(255, 255, 255, 0.05)',
            }
        });

        chartRef.current = chart;

        const newSeries = chart.addSeries(CandlestickSeries, {
            upColor: '#00f0ff', // Electric Blue
            downColor: '#ff3333', // Neon Red
            borderVisible: false,
            wickUpColor: '#00f0ff',
            wickDownColor: '#ff3333'
        });
        seriesRef.current = newSeries;

        // Initial Data Load (or Empty state)
        // Convert timestamp to Time type for lightweight-charts
        if (data.length > 0) {
            newSeries.setData(data.map(d => ({ ...d, time: d.time as Time })));
        }

        window.addEventListener('resize', handleResize);

        return () => {
            window.removeEventListener('resize', handleResize);
            chart.remove();
        };
    }, [backgroundColor, lineColor, textColor, areaTopColor, areaBottomColor]);

    // Initial Data Fetch (Fathom Token on Base)
    useEffect(() => {
        if (!seriesRef.current || data.length > 0) return; // Skip if we have prop data

        const fetchFathomData = async () => {
            try {
                // Fathom Token Address
                const FATHOM_ADDRESS = '0x945320509683cfc75190684a8d258e8711353b07';

                // 1. Get Top Pool for Token (GeckoTerminal)
                const poolsUrl = `https://api.geckoterminal.com/api/v2/networks/base/tokens/${FATHOM_ADDRESS}/pools?page=1`;
                const poolsRes = await fetch(poolsUrl);
                const poolsJson = await poolsRes.json();

                const topPool = poolsJson.data?.[0];
                if (!topPool) {
                    console.warn("[TradingChart] No pool found on GeckoTerminal");
                    return;
                }

                const poolAddress = topPool.attributes.address;

                // 2. Get OHLCV Data (Hourly)
                const ohlcvUrl = `https://api.geckoterminal.com/api/v2/networks/base/pools/${poolAddress}/ohlcv/hour?limit=24`;
                const ohlcvRes = await fetch(ohlcvUrl);
                const ohlcvJson = await ohlcvRes.json();

                const ohlcvList = ohlcvJson.data?.attributes?.ohlcv_list; // [time, open, high, low, close, vol]

                if (ohlcvList && Array.isArray(ohlcvList)) {
                    // GeckoTerminal returns [timestamp, open, high, low, close, volume]
                    // We need to reverse it because lightweight-charts expects ascending time
                    const formattedData = ohlcvList.map((item: number[]) => ({
                        time: item[0] as Time,
                        open: item[1],
                        high: item[2],
                        low: item[3],
                        close: item[4]
                    })).sort((a: any, b: any) => (a.time as number) - (b.time as number));

                    seriesRef.current?.setData(formattedData);
                }
            } catch (e) {
                console.warn("[TradingChart] Failed to fetch Fathom data", e);
            }
        };

        fetchFathomData();

        // Refresh every 60 seconds
        const interval = setInterval(fetchFathomData, 60000);
        return () => clearInterval(interval);
    }, [data.length]);

    // Update data when props change
    useEffect(() => {
        if (seriesRef.current && data.length > 0) {
            seriesRef.current.setData(data.map(d => ({ ...d, time: d.time as Time })));
        }
    }, [data]);

    return (
        <div className="relative w-full h-full bg-transparent">
            <div ref={chartContainerRef} className="w-full h-full" />
            {data.length === 0 && (
                <div className="absolute top-4 right-4 flex items-center gap-2 pointer-events-none">
                    <div className="w-2 h-2 rounded-full bg-electric-blue animate-pulse" />
                    <p className="text-electric-blue font-mono text-xs">FATHOM/USD (24H)</p>
                </div>
            )}
        </div>
    );
};
