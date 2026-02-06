export default function PrivacyPage() {
    return (
        <div className="container mx-auto px-4 py-8 max-w-4xl text-white">
            <h1 className="text-4xl font-bold mb-6 text-electric-blue">Privacy Policy</h1>

            <div className="space-y-8 text-gray-300 leading-relaxed">
                <section>
                    <p className="text-sm text-gray-400 mb-6">
                        Last Updated: {new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}
                    </p>

                    <h2 className="text-2xl font-semibold mb-4 text-white">1. Introduction</h2>
                    <p className="mb-4">
                        This Privacy Policy describes how ionoi LLC ("we," "us," or "our") collects, uses, and protects information when
                        you use Fathom ("the Service" or "our platform"). We are committed to protecting your privacy while providing
                        a transparent and secure experience.
                    </p>
                    <p className="mb-4">
                        By using the Service, you agree to the collection and use of information in accordance with this Privacy Policy.
                    </p>
                </section>

                <section>
                    <h2 className="text-2xl font-semibold mb-4 text-white">2. Information We Collect</h2>

                    <h3 className="text-xl font-semibold mb-3 text-white mt-6">2.1 Information You Provide</h3>
                    <p className="mb-4">
                        When you interact with the Service, you may voluntarily provide information including:
                    </p>
                    <ul className="list-disc pl-6 mb-4 space-y-2">
                        <li>Wallet addresses and public keys</li>
                        <li>Transaction preferences and settings</li>
                        <li>Communication preferences</li>
                        <li>Feedback, questions, or support requests</li>
                    </ul>

                    <h3 className="text-xl font-semibold mb-3 text-white mt-6">2.2 Automatically Collected Information</h3>
                    <p className="mb-4">
                        When you use the Service, we automatically collect certain information, including:
                    </p>
                    <ul className="list-disc pl-6 mb-4 space-y-2">
                        <li>On-chain transaction data (publicly available on the blockchain)</li>
                        <li>IP addresses and device information</li>
                        <li>Browser type and version</li>
                        <li>Usage patterns and interactions with the Service</li>
                        <li>Log data and error reports</li>
                        <li>Referral sources and navigation paths</li>
                    </ul>

                    <h3 className="text-xl font-semibold mb-3 text-white mt-6">2.3 Blockchain Data</h3>
                    <p className="mb-4">
                        Since Fathom operates on blockchain networks, certain information is inherently public and immutable. This includes:
                    </p>
                    <ul className="list-disc pl-6 mb-4 space-y-2">
                        <li>Wallet addresses and transaction history</li>
                        <li>Smart contract interactions</li>
                        <li>Token balances and holdings</li>
                        <li>Governance participation records</li>
                    </ul>
                    <p className="mb-4">
                        This blockchain data is publicly accessible to anyone and cannot be deleted or modified by us.
                    </p>
                </section>

                <section>
                    <h2 className="text-2xl font-semibold mb-4 text-white">3. How We Use Information</h2>
                    <p className="mb-4">
                        We use the information we collect for the following purposes:
                    </p>
                    <ul className="list-disc pl-6 mb-4 space-y-2">
                        <li>To provide, maintain, and improve the Service</li>
                        <li>To process transactions and facilitate protocol operations</li>
                        <li>To communicate with you about the Service, updates, or important notices</li>
                        <li>To detect, prevent, and address technical issues or security threats</li>
                        <li>To comply with legal obligations and enforce our Terms of Service</li>
                        <li>To analyze usage patterns and optimize user experience</li>
                        <li>To provide customer support and respond to inquiries</li>
                        <li>To facilitate governance participation and voting</li>
                    </ul>
                </section>

                <section>
                    <h2 className="text-2xl font-semibold mb-4 text-white">4. Information Sharing and Disclosure</h2>
                    <p className="mb-4">
                        We do not sell your personal information. We may share information in the following circumstances:
                    </p>

                    <h3 className="text-xl font-semibold mb-3 text-white mt-6">4.1 Public Blockchain Data</h3>
                    <p className="mb-4">
                        Information recorded on public blockchains is accessible to anyone. This includes transaction data, wallet addresses,
                        and smart contract interactions. We cannot control or restrict access to this public information.
                    </p>

                    <h3 className="text-xl font-semibold mb-3 text-white mt-6">4.2 Service Providers</h3>
                    <p className="mb-4">
                        We may share information with third-party service providers who perform services on our behalf, including:
                    </p>
                    <ul className="list-disc pl-6 mb-4 space-y-2">
                        <li>Blockchain infrastructure providers (RPC nodes, indexers)</li>
                        <li>Analytics and monitoring services</li>
                        <li>Cloud hosting and storage providers</li>
                        <li>Security and fraud prevention services</li>
                    </ul>
                    <p className="mb-4">
                        These service providers are contractually obligated to protect your information and use it only for the purposes
                        we specify.
                    </p>

                    <h3 className="text-xl font-semibold mb-3 text-white mt-6">4.3 Legal Requirements</h3>
                    <p className="mb-4">
                        We may disclose information if required by law, regulation, legal process, or government request. We may also
                        disclose information to protect our rights, privacy, safety, or property, or that of our users or others.
                    </p>

                    <h3 className="text-xl font-semibold mb-3 text-white mt-6">4.4 Business Transfers</h3>
                    <p className="mb-4">
                        In the event of a merger, acquisition, reorganization, or sale of assets, information may be transferred as part
                        of that transaction, subject to the same privacy protections.
                    </p>
                </section>

                <section>
                    <h2 className="text-2xl font-semibold mb-4 text-white">5. Data Security</h2>
                    <p className="mb-4">
                        We implement reasonable technical and organizational measures to protect information from unauthorized access,
                        alteration, disclosure, or destruction. However, no method of transmission over the internet or electronic storage
                        is 100% secure.
                    </p>
                    <p className="mb-4">
                        <strong className="text-white">Important:</strong> You are responsible for maintaining the security of your wallet
                        private keys and seed phrases. We do not have access to your private keys and cannot recover them if lost.
                    </p>
                </section>

                <section>
                    <h2 className="text-2xl font-semibold mb-4 text-white">6. Your Rights and Choices</h2>

                    <h3 className="text-xl font-semibold mb-3 text-white mt-6">6.1 Access and Correction</h3>
                    <p className="mb-4">
                        You have the right to access and correct personal information we hold about you. However, note that blockchain
                        data is immutable and cannot be altered or deleted.
                    </p>

                    <h3 className="text-xl font-semibold mb-3 text-white mt-6">6.2 Deletion</h3>
                    <p className="mb-4">
                        You may request deletion of certain information we hold, subject to legal and operational requirements.
                        Information stored on public blockchains cannot be deleted.
                    </p>

                    <h3 className="text-xl font-semibold mb-3 text-white mt-6">6.3 Opt-Out</h3>
                    <p className="mb-4">
                        You may opt out of certain communications, such as marketing emails, by following the unsubscribe instructions
                        provided in such communications.
                    </p>

                    <h3 className="text-xl font-semibold mb-3 text-white mt-6">6.4 California Privacy Rights</h3>
                    <p className="mb-4">
                        If you are a California resident, you have additional rights under the California Consumer Privacy Act (CCPA),
                        including the right to know what personal information is collected, the right to delete personal information,
                        and the right to opt-out of the sale of personal information (note: we do not sell personal information).
                    </p>

                    <h3 className="text-xl font-semibold mb-3 text-white mt-6">6.5 European Privacy Rights</h3>
                    <p className="mb-4">
                        If you are located in the European Economic Area (EEA), you have rights under the General Data Protection
                        Regulation (GDPR), including the right to access, rectify, erase, restrict processing, data portability, and
                        object to processing. Please contact us to exercise these rights.
                    </p>
                </section>

                <section>
                    <h2 className="text-2xl font-semibold mb-4 text-white">7. Cookies and Tracking Technologies</h2>
                    <p className="mb-4">
                        We may use cookies, web beacons, and similar tracking technologies to collect information about your interactions
                        with the Service. These technologies help us:
                    </p>
                    <ul className="list-disc pl-6 mb-4 space-y-2">
                        <li>Remember your preferences and settings</li>
                        <li>Analyze usage patterns and improve the Service</li>
                        <li>Provide personalized experiences</li>
                        <li>Ensure security and prevent fraud</li>
                    </ul>
                    <p className="mb-4">
                        You can control cookies through your browser settings. However, disabling cookies may limit your ability to use
                        certain features of the Service.
                    </p>
                </section>

                <section>
                    <h2 className="text-2xl font-semibold mb-4 text-white">8. Third-Party Links and Services</h2>
                    <p className="mb-4">
                        The Service may contain links to third-party websites, applications, or services. We are not responsible for the
                        privacy practices of these third parties. We encourage you to review the privacy policies of any third-party
                        services you access.
                    </p>
                    <p className="mb-4">
                        The Service may integrate with or rely on third-party blockchain infrastructure, RPC providers, and other services.
                        Your interactions with these third-party services are subject to their respective privacy policies.
                    </p>
                </section>

                <section>
                    <h2 className="text-2xl font-semibold mb-4 text-white">9. Children's Privacy</h2>
                    <p className="mb-4">
                        The Service is not intended for individuals under the age of 18. We do not knowingly collect personal information
                        from children. If you believe we have inadvertently collected information from a child, please contact us
                        immediately.
                    </p>
                </section>

                <section>
                    <h2 className="text-2xl font-semibold mb-4 text-white">10. International Data Transfers</h2>
                    <p className="mb-4">
                        The Service operates on global blockchain networks and may process information in jurisdictions outside your
                        country of residence. By using the Service, you consent to the transfer of information to countries that may have
                        different data protection laws than your country.
                    </p>
                </section>

                <section>
                    <h2 className="text-2xl font-semibold mb-4 text-white">11. Data Retention</h2>
                    <p className="mb-4">
                        We retain information for as long as necessary to provide the Service, comply with legal obligations, resolve
                        disputes, and enforce our agreements. Some information may be retained for longer periods as required by law or
                        for legitimate business purposes.
                    </p>
                    <p className="mb-4">
                        As noted, blockchain data is immutable and permanent. Information recorded on public blockchains cannot be deleted
                        or modified.
                    </p>
                </section>

                <section>
                    <h2 className="text-2xl font-semibold mb-4 text-white">12. Changes to This Privacy Policy</h2>
                    <p className="mb-4">
                        We may update this Privacy Policy from time to time. We will notify you of material changes by updating the
                        "Last Updated" date at the top of this page and, where appropriate, providing additional notice through the Service.
                    </p>
                    <p className="mb-4">
                        Your continued use of the Service after such changes constitutes acceptance of the updated Privacy Policy. We
                        encourage you to review this Privacy Policy periodically.
                    </p>
                </section>

                <section>
                    <h2 className="text-2xl font-semibold mb-4 text-white">13. Contact Us</h2>
                    <p className="mb-4">
                        If you have questions, concerns, or requests regarding this Privacy Policy or our privacy practices, please contact
                        us through our official channels. ionoi LLC operates the Fathom platform and can be reached through the contact
                        methods provided on our website.
                    </p>
                    <p className="mb-4">
                        For requests related to your privacy rights (access, deletion, etc.), please clearly indicate your request and
                        provide sufficient information to verify your identity.
                    </p>
                </section>

                <section className="pt-6 border-t border-gray-700">
                    <p className="text-sm text-gray-400">
                        <strong className="text-white">Owner and Operator:</strong> ionoi LLC, a Pennsylvania limited liability company.
                    </p>
                    <p className="text-sm text-gray-400 mt-2">
                        This Privacy Policy is effective as of the date listed above and applies to all users of the Fathom platform.
                    </p>
                </section>
            </div>
        </div>
    );
}
