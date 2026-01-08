// SPDX-License-Identifier: MIT
pragma solidity ^0.8.22;

import "erc721a-upgradeable/contracts/ERC721AUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/access/OwnableUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/proxy/utils/Initializable.sol";
import "@openzeppelin/contracts-upgradeable/proxy/utils/UUPSUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/utils/ReentrancyGuardUpgradeable.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";

contract FathomNFT is Initializable, ERC721AUpgradeable, OwnableUpgradeable, UUPSUpgradeable, ReentrancyGuardUpgradeable {
    IERC20 public paymentToken;
    uint256 public mintPrice;
    uint256 public maxSupply;
    address public treasury;
    string private baseTokenURI;

    // Burn address
    address public constant BURN_ADDRESS = 0x000000000000000000000000000000000000dEaD;

    // Events
    event Minted(address indexed minter, uint256 quantity, uint256 totalCost);
    event BaseURIUpdated(string newBaseURI);
    event MintPriceUpdated(uint256 newPrice);
    event TreasuryUpdated(address newTreasury);

    /// @custom:oz-upgrades-unsafe-allow constructor
    constructor() {
        _disableInitializers();
    }

    function initialize(
        address _paymentToken,
        uint256 _mintPrice,
        uint256 _maxSupply,
        address _treasury,
        string memory _initBaseURI
    ) public initializerERC721A initializer {
        __ERC721A_init("Fathom Collective", "FTHM_NFT");
        __Ownable_init(msg.sender);
        __UUPSUpgradeable_init();
        __ReentrancyGuard_init();

        paymentToken = IERC20(_paymentToken);
        mintPrice = _mintPrice;
        maxSupply = _maxSupply;
        treasury = _treasury;
        baseTokenURI = _initBaseURI;
    }

    function mint(uint256 quantity) external nonReentrant {
        require(quantity > 0, "Quantity must be greater than 0");
        require(totalSupply() + quantity <= maxSupply, "Sold out");

        uint256 totalCost = mintPrice * quantity;
        uint256 burnAmount = totalCost / 2; // 50% Burn
        uint256 treasuryAmount = totalCost - burnAmount; // 50% Treasury

        // Transfer tokens from user to contract first
        require(paymentToken.transferFrom(msg.sender, address(this), totalCost), "Transfer failed");

        // Execute Split
        require(paymentToken.transfer(BURN_ADDRESS, burnAmount), "Burn transfer failed");
        require(paymentToken.transfer(treasury, treasuryAmount), "Treasury transfer failed");

        // Mint NFTs
        _mint(msg.sender, quantity);

        emit Minted(msg.sender, quantity, totalCost);
    }

    /// @notice Free mint for testnet only - costs only gas
    /// @dev Owner should disable this on mainnet by setting mintPrice > 0
    function freeMint(uint256 quantity) external nonReentrant {
        require(quantity > 0 && quantity <= 5, "Quantity must be 1-5");
        require(totalSupply() + quantity <= maxSupply, "Sold out");

        // Mint NFTs (no payment required)
        _mint(msg.sender, quantity);

        emit Minted(msg.sender, quantity, 0);
    }

    function setPaymentToken(address _paymentToken) external onlyOwner {
        paymentToken = IERC20(_paymentToken);
    }

    function setMintPrice(uint256 _mintPrice) external onlyOwner {
        mintPrice = _mintPrice;
        emit MintPriceUpdated(_mintPrice);
    }

    function setTreasury(address _treasury) external onlyOwner {
        require(_treasury != address(0), "Invalid address");
        treasury = _treasury;
        emit TreasuryUpdated(_treasury);
    }

    function setBaseURI(string memory newBaseURI) external onlyOwner {
        baseTokenURI = newBaseURI;
        emit BaseURIUpdated(newBaseURI);
    }

    function withdrawTokens(address _token) external onlyOwner {
        IERC20 token = IERC20(_token);
        uint256 balance = token.balanceOf(address(this));
        require(token.transfer(msg.sender, balance), "Transfer failed");
    }

    function _baseURI() internal view virtual override returns (string memory) {
        return baseTokenURI;
    }

    function tokenURI(uint256 tokenId) public view virtual override returns (string memory) {
        if (!_exists(tokenId)) revert URIQueryForNonexistentToken();

        // For single-image collections, return the same metadata URI for all tokens
        // BASE_URI should point directly to metadata.json (e.g., "ipfs://QmCID/metadata.json")
        string memory baseURI = _baseURI();
        return bytes(baseURI).length != 0 ? baseURI : "";
    }

    function _authorizeUpgrade(address newImplementation) internal override onlyOwner {}
}
