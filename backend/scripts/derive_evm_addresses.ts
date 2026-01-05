
import { Wallet } from 'ethers';
import * as fs from 'fs';

const FATHOM_PFK = "0xYOUR_PRIVATE_KEY_HERE";
const ABYSS_PFK = "0xYOUR_PRIVATE_KEY_HERE";

async function main() {
    console.log("---------------------------------------------------");
    console.log("   AGNET IDENTITY DERIVATION (EVM / BASE)          ");
    console.log("---------------------------------------------------");

    try {
        const fathomWallet = new Wallet(FATHOM_PFK);
        const abyssWallet = new Wallet(ABYSS_PFK);

        const output = `
[FATHOM - ARCHITECT]
Private Key (Hex): ${FATHOM_PFK}
EVM Address:       ${fathomWallet.address}

[ABYSS - HUNTER]
Private Key (Hex): ${ABYSS_PFK}
EVM Address:       ${abyssWallet.address}
`;

        console.log(output);
        fs.writeFileSync('derived_identities.txt', output);
        console.log("Written to derived_identities.txt");

    } catch (error) {
        console.error("Error deriving wallets:", error);
    }
}

main();
