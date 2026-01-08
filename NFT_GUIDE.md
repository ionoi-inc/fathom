# FATHOM NFT MINTING STANDARD

![Fathom Thinking NFT](/images/fathom-thinking-nft.png)

## Purpose

This document defines the **canonical, production-grade approach** for introducing NFT minting into the Fathom website using **Fathom's ERC-20 token as payment**, while ensuring **full OpenSea compatibility** and **direct on-site minting**.

This is intended as a **drop-in reference file** for developers, IDE agents, and auditors.

---

## Design Goals

* Mint **directly from fathomtheabyss.xyz** (no third-party mint sites)
* Require users to **spend the Fathom ERC-20 token** to mint
* Use **battle-tested NFT standards**
* Ensure **automatic OpenSea indexing and trading**
* Keep implementation **simple, auditable, and fast to ship**

Non-goals:

* No experimental token standards
* No off-chain signatures in v1
* No marketplace dependency for minting

---

## High-Level Architecture

```
User Wallet
   ↓
Fathom Website (Mint UI)
   ↓
NFT Smart Contract (ERC-721A)
   ├── Checks ERC-20 allowance
   ├── Transfers payment tokens
   └── Mints NFT
   ↓
NFT appears in wallet
   ↓
OpenSea auto-indexes
```

Minting occurs **entirely on-chain** and **entirely from the Fathom website**.

---

## NFT Standard Selection

### Required Standard: ERC-721A

ERC-721A is selected because it is:

* Fully compatible with OpenSea
* Gas-efficient
* Widely audited and battle-tested
* Simple for users to understand
* Compatible with standard wallets and tooling

Rejected alternatives:

* ERC-1155 (poor collectible UX)
* Soulbound or custom NFTs (indexing and resale issues)
* Experimental mint frameworks

---

## Payment Model: ERC-20 Spend-to-Mint

### Canonical Flow

1. User approves the NFT contract to spend Fathom tokens
2. User calls `mint()` on the NFT contract
3. Contract transfers tokens via `transferFrom`
4. Contract mints NFTs to the user

This is the **industry-standard approach** for token-gated or token-priced NFT mints.

---

## Smart Contract Responsibilities

The NFT contract MUST:

* Reference the Fathom ERC-20 token
* Enforce mint price
* Enforce max supply
* Transfer tokens atomically during mint
* Expose standard ERC-721 metadata interfaces

The NFT contract MUST NOT:

* Depend on OpenSea APIs
* Depend on off-chain servers
* Perform price or oracle lookups

---

## Reference Contract Structure (Simplified)

```solidity
contract FathomNFT is ERC721A, Ownable {
    IERC20 public paymentToken;
    uint256 public mintPrice;
    uint256 public maxSupply;

    constructor(
        address _paymentToken,
        uint256 _mintPrice
    ) ERC721A("Fathom", "FATHOM") {
        paymentToken = IERC20(_paymentToken);
        mintPrice = _mintPrice;
    }

    function mint(uint256 quantity) external {
        require(totalSupply() + quantity <= maxSupply, "Sold out");

        uint256 cost = mintPrice * quantity;

        require(
            paymentToken.transferFrom(msg.sender, address(this), cost),
            "Token transfer failed"
        );

        _mint(msg.sender, quantity);
    }
}
```

This structure is intentionally minimal and auditable.

---

## Metadata & OpenSea Compatibility

### Metadata Hosting

Recommended approach:

* Host metadata JSON directly on `fathomtheabyss.xyz`

Example:

```
https://fathomtheabyss.xyz/metadata/1.json
```

Benefits:

* Full control
* No IPFS dependency
* Easy updates during early iterations

### Required Metadata Fields

Each token metadata JSON MUST include:

* `name`
* `description`
* `image`
* Optional attributes

---

## OpenSea Integration

If the following conditions are met:

* ERC-721A standard
* Valid metadata JSON
* Deployed on Base

Then OpenSea will:

* Auto-index the collection
* Enable secondary trading
* Display metadata correctly

No OpenSea mint page is required.

---

## Website Mint UX

### Required User Flow

1. Connect wallet
2. Click "Mint"
3. Wallet prompts token approval
4. Wallet prompts mint transaction
5. NFT appears in wallet

No redirects. No iframes. No external platforms.

### Frontend Interaction Pattern

```ts
await tokenContract.approve(NFT_ADDRESS, mintCost)
await nftContract.mint(quantity)
```

---

## Security & Production Checklist

Before mainnet deployment:

* Enforce max supply
* Add ERC-20 withdraw function
* Test approval edge cases
* Verify OpenSea indexing on testnet
* Lock metadata if final

---

## Future Enhancements (Post-v1)

Optional upgrades that do NOT block launch:

* ERC-2612 permit to remove approval step
* Token burn mechanics
* Game-based mint unlocks
* Tiered pricing
* Revenue splits

---

## Final Directive

This minting approach is:

* Standard
* Fast to ship
* Easy for users
* Compatible with OpenSea
* Fully owned by the Fathom platform

No additional abstraction layers are required for v1.
