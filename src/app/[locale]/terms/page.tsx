export default function TermsPage() {
    return (
        <div className="container mx-auto px-4 py-8 max-w-4xl text-white">
            <h1 className="text-4xl font-bold mb-6 text-electric-blue">Terms of Service</h1>

            <div className="space-y-8 text-gray-300 leading-relaxed">
                <section>
                    <p className="text-sm text-gray-400 mb-6">
                        Last Updated: {new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}
                    </p>

                    <h2 className="text-2xl font-semibold mb-4 text-white">1. Introduction</h2>
                    <p className="mb-4">
                        Welcome to Fathom ("we," "us," or "our"). Fathom is operated by ionoi LLC, a Pennsylvania limited liability company.
                        By accessing or using our platform, services, or smart contracts (collectively, the "Service"), you acknowledge that
                        you have read, understood, and agree to be bound by these Terms of Service ("Terms").
                    </p>
                    <p className="mb-4">
                        These Terms constitute a legally binding agreement between you and ionoi LLC. If you do not agree with any part of
                        these Terms, you must not access or use the Service.
                    </p>
                </section>

                <section>
                    <h2 className="text-2xl font-semibold mb-4 text-white">2. Platform Overview</h2>
                    <p className="mb-4">
                        Fathom is an autonomous trading and protocol system that operates through blockchain-based smart contracts. The Service
                        provides a visualization layer and interface for interacting with on-chain activities, including but not limited to:
                    </p>
                    <ul className="list-disc pl-6 mb-4 space-y-2">
                        <li>Autonomous agent trading systems</li>
                        <li>Copy trading infrastructure and signal systems</li>
                        <li>Protocol fee collection and distribution mechanisms</li>
                        <li>Token staking and revenue sharing</li>
                        <li>Governance participation</li>
                        <li>NFT minting and token-gated features</li>
                    </ul>
                    <p className="mb-4">
                        You retain full custody of your assets at all times. Fathom provides a visualization layer for on-chain activities
                        and does not hold or custody user assets.
                    </p>
                </section>

                <section>
                    <h2 className="text-2xl font-semibold mb-4 text-white">3. Company Structure and Ownership</h2>
                    <p className="mb-4">
                        Fathom is owned and operated by ionoi LLC, a Pennsylvania limited liability company. All branding, names, logos,
                        websites, domains, and intellectual property associated with Fathom are the property of ionoi LLC.
                    </p>
                    <p className="mb-4">
                        All protocol fees, creator fees, and blockchain-native revenues generated through the Service are received by ionoi LLC
                        as company property. These revenues may be allocated pursuant to predefined, automated, and non-discretionary rules
                        established by the protocol, including:
                    </p>
                    <ul className="list-disc pl-6 mb-4 space-y-2">
                        <li>Buyback and burn mechanisms to reduce token supply</li>
                        <li>Staking reward distributions to token holders</li>
                        <li>Treasury retention for protocol operations and development</li>
                    </ul>
                    <p className="mb-4">
                        Such mechanisms may be conditionally activated based on objective metrics, including market capitalization thresholds
                        and other protocol-defined parameters.
                    </p>
                </section>

                <section>
                    <h2 className="text-2xl font-semibold mb-4 text-white">4. Protocol Fees and Treasury</h2>
                    <p className="mb-4">
                        The Service collects protocol fees through designated treasury wallets. All protocol fees are received by ionoi LLC
                        and are company property. These fees fund protocol operations, automated mechanisms, and may be distributed to
                        stakeholders as described in Section 3.
                    </p>
                    <p className="mb-4">
                        <strong className="text-white">Important:</strong> No revenue, distribution, or return is guaranteed. Protocol fees
                        and distributions are subject to available funds, protocol operations, and market conditions. Any potential returns
                        or distributions are at the sole discretion of ionoi LLC, subject to available funds and protocol operations.
                    </p>
                </section>

                <section>
                    <h2 className="text-2xl font-semibold mb-4 text-white">5. Automated Mechanisms</h2>
                    <p className="mb-4">
                        The Service may implement automated, condition-based mechanisms for buyback, burn, staking, and treasury operations.
                        These mechanisms are funded by protocol revenues and operate according to predefined rules encoded in smart contracts
                        or controlled by automated systems.
                    </p>
                    <p className="mb-4">
                        While these mechanisms are designed to operate automatically, their activation and execution depend on various factors
                        including market conditions, available funds, and technical constraints. ionoi LLC does not guarantee the continuous
                        operation of any automated mechanism.
                    </p>
                </section>

                <section>
                    <h2 className="text-2xl font-semibold mb-4 text-white">6. Delegated Infrastructure</h2>
                    <p className="mb-4">
                        Certain aspects of the Service may utilize delegated authority from third-party launch platforms and infrastructure
                        providers (such as Retake.tv and Clanker). These delegated wallets and systems act solely as infrastructure providers
                        and do not have ownership rights or revenue entitlements in the protocol.
                    </p>
                    <p className="mb-4">
                        ionoi LLC maintains ownership of the protocol and all associated economic rights, regardless of any delegated
                        deployment or infrastructure arrangements.
                    </p>
                </section>

                <section>
                    <h2 className="text-2xl font-semibold mb-4 text-white">7. User Responsibilities</h2>
                    <p className="mb-4">
                        You are solely responsible for:
                    </p>
                    <ul className="list-disc pl-6 mb-4 space-y-2">
                        <li>Maintaining the security of your wallet and private keys</li>
                        <li>Understanding the risks associated with blockchain technology and cryptocurrency trading</li>
                        <li>Complying with all applicable laws and regulations in your jurisdiction</li>
                        <li>Evaluating the suitability of any transaction or investment for your circumstances</li>
                        <li>Paying any applicable taxes on transactions or gains</li>
                    </ul>
                    <p className="mb-4">
                        You acknowledge that you are interacting with experimental autonomous agents and smart contracts. The Service involves
                        significant risk, including but not limited to loss of funds, market volatility, smart contract bugs, and regulatory
                        changes.
                    </p>
                </section>

                <section>
                    <h2 className="text-2xl font-semibold mb-4 text-white">8. Disclaimers and Limitations</h2>
                    <p className="mb-4">
                        <strong className="text-white">THE SERVICE IS PROVIDED "AS IS" AND "AS AVAILABLE" WITHOUT WARRANTIES OF ANY KIND,
                        EITHER EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE,
                        OR NON-INFRINGEMENT.</strong>
                    </p>
                    <p className="mb-4">
                        ionoi LLC does not guarantee:
                    </p>
                    <ul className="list-disc pl-6 mb-4 space-y-2">
                        <li>The accuracy, completeness, or reliability of any information provided through the Service</li>
                        <li>That the Service will be uninterrupted, secure, or error-free</li>
                        <li>That any automated mechanisms will operate as intended or at all</li>
                        <li>Any specific returns, profits, or revenue distributions</li>
                        <li>That tokens will retain or increase in value</li>
                    </ul>
                    <p className="mb-4">
                        You understand and agree that use of the Service is at your sole risk. ionoi LLC shall not be liable for any direct,
                        indirect, incidental, special, consequential, or punitive damages arising from your use of the Service.
                    </p>
                </section>

                <section>
                    <h2 className="text-2xl font-semibold mb-4 text-white">9. No Investment Advice</h2>
                    <p className="mb-4">
                        Nothing in the Service constitutes investment, financial, trading, or legal advice. All information provided is for
                        informational purposes only. You should consult with qualified professionals before making any financial decisions.
                    </p>
                    <p className="mb-4">
                        Token launches, staking, and participation in the protocol do not constitute securities offerings unless explicitly
                        stated otherwise and registered with appropriate regulatory authorities.
                    </p>
                </section>

                <section>
                    <h2 className="text-2xl font-semibold mb-4 text-white">10. Intellectual Property</h2>
                    <p className="mb-4">
                        All content, features, and functionality of the Service, including but not limited to text, graphics, logos, icons,
                        images, and software, are the exclusive property of ionoi LLC or its licensors and are protected by copyright,
                        trademark, and other intellectual property laws.
                    </p>
                    <p className="mb-4">
                        You may not reproduce, distribute, modify, create derivative works of, publicly display, or otherwise exploit any
                        content from the Service without prior written permission from ionoi LLC.
                    </p>
                </section>

                <section>
                    <h2 className="text-2xl font-semibold mb-4 text-white">11. Modifications to Terms</h2>
                    <p className="mb-4">
                        ionoi LLC reserves the right to modify these Terms at any time. We will notify users of material changes by updating
                        the "Last Updated" date at the top of this page. Your continued use of the Service after such modifications constitutes
                        acceptance of the updated Terms.
                    </p>
                </section>

                <section>
                    <h2 className="text-2xl font-semibold mb-4 text-white">12. Termination</h2>
                    <p className="mb-4">
                        ionoi LLC reserves the right to suspend, terminate, or restrict your access to the Service at any time, with or without
                        cause or notice, for any reason including but not limited to violation of these Terms, fraudulent activity, or legal
                        requirements.
                    </p>
                    <p className="mb-4">
                        You may discontinue use of the Service at any time. However, transactions that have been executed on-chain cannot be
                        reversed.
                    </p>
                </section>

                <section>
                    <h2 className="text-2xl font-semibold mb-4 text-white">13. Governing Law</h2>
                    <p className="mb-4">
                        These Terms shall be governed by and construed in accordance with the laws of the Commonwealth of Pennsylvania,
                        without regard to its conflict of law provisions.
                    </p>
                    <p className="mb-4">
                        Any disputes arising from or relating to these Terms or the Service shall be subject to the exclusive jurisdiction
                        of the courts of Pennsylvania.
                    </p>
                </section>

                <section>
                    <h2 className="text-2xl font-semibold mb-4 text-white">14. Contact Information</h2>
                    <p className="mb-4">
                        If you have questions about these Terms, please contact us through our official channels. ionoi LLC operates the
                        Fathom platform and can be reached through the contact methods provided on our website.
                    </p>
                </section>

                <section className="pt-6 border-t border-gray-700">
                    <p className="text-sm text-gray-400 mb-4">
                        <strong className="text-white">ACKNOWLEDGMENT:</strong> By using the Service, you acknowledge that you have read
                        these Terms, understand them, and agree to be bound by them. You further acknowledge that you understand the risks
                        associated with blockchain technology, cryptocurrency trading, and autonomous systems, and that you are solely
                        responsible for your use of the Service.
                    </p>
                    <p className="text-sm text-gray-400">
                        ionoi LLC is a Pennsylvania limited liability company. The Service is provided subject to these Terms and applicable law.
                    </p>
                </section>
            </div>
        </div>
    );
}
