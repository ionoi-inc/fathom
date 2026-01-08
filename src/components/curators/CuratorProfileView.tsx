import { CuratorProfile } from "@/hooks/useCurators";
import CuratorStatsWidget from "./CuratorStatsWidget";
import CuratorSignalsFeed from "./CuratorSignalsFeed";

interface CuratorProfileViewProps {
    curator: CuratorProfile;
}

export default function CuratorProfileView({ curator }: CuratorProfileViewProps) {
    return (
        <div className="space-y-6">
            <CuratorStatsWidget curator={curator} />

            <div className="bg-void-black border border-white/10 p-6">
                <h3 className="text-sm font-bold text-gray-400 mb-4 flex items-center justify-between">
                    <span>Recent Activity</span>
                    <span className="text-[10px] text-gray-600 bg-gray-900 px-2 py-0.5 rounded">LAST 30 DAYS</span>
                </h3>

                <CuratorSignalsFeed wallet={curator.wallet} />
            </div>

            <div className="bg-void-black border border-white/10 p-6">
                <h3 className="text-sm font-bold text-gray-400 mb-4">Curator Analysis</h3>
                <div className="space-y-4 text-xs">
                    <div className="p-3 bg-blue-500/5 border-l-2 border-blue-500">
                        <h4 className="font-bold text-blue-400 mb-1">Trading Style</h4>
                        <p className="text-gray-400 leading-relaxed">
                            This curator focuses on high-momentum breakouts with tight stop losses.
                            Prefers Base ecosystem tokens.
                        </p>
                    </div>

                    <div className="p-3 bg-purple-500/5 border-l-2 border-purple-500">
                        <h4 className="font-bold text-purple-400 mb-1">Risk Profile</h4>
                        <p className="text-gray-400 leading-relaxed">
                            Moderate risk. Average hold time is 48 hours. Consistently takes profit at 20-30%.
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}
