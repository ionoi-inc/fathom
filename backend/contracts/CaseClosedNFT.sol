// SPDX-License-Identifier: MIT
pragma solidity ^0.8.22;

import "erc721a-upgradeable/contracts/ERC721AUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/access/OwnableUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/proxy/utils/Initializable.sol";
import "@openzeppelin/contracts-upgradeable/proxy/utils/UUPSUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/utils/ReentrancyGuardUpgradeable.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";

/**
 * @title Case Closed! NFT
 * @notice A reward NFT for Fathom token holders.
 */
contract CaseClosedNFT is Initializable, ERC721AUpgradeable, OwnableUpgradeable, UUPSUpgradeable, ReentrancyGuardUpgradeable {
    IERC20 public fathomToken;
    uint256 public maxSupply;
    string private baseTokenURI;
    
    // User -> claimed status
    mapping(address => bool) public hasClaimed;

    // Events
    event Claimed(address indexed user, uint256 tokenId);
    event BaseURIUpdated(string newBaseURI);

    /// @custom:oz-upgrades-unsafe-allow constructor
    constructor() {
        _disableInitializers();
    }

    function initialize(
        address _fathomToken,
        uint256 _maxSupply,
        string memory _initBaseURI
    ) public initializerERC721A initializer {
        __ERC721A_init("Case Closed!", "CLOSED");
        __Ownable_init(msg.sender);
        __UUPSUpgradeable_init();
        __ReentrancyGuard_init();

        fathomToken = IERC20(_fathomToken);
        maxSupply = _maxSupply;
        baseTokenURI = _initBaseURI;
    }

    /**
     * @notice Claim a "Case Closed!" NFT if you hold $Fathom
     */
    function claim() external nonReentrant {
        require(!hasClaimed[msg.sender], "Already claimed");
        require(fathomToken.balanceOf(msg.sender) > 0, "Must hold $Fathom to claim");
        require(totalSupply() + 1 <= maxSupply, "Sold out");

        hasClaimed[msg.sender] = true;
        _mint(msg.sender, 1);

        emit Claimed(msg.sender, totalSupply() - 1);
    }

    function setBaseURI(string memory newBaseURI) external onlyOwner {
        baseTokenURI = newBaseURI;
        emit BaseURIUpdated(newBaseURI);
    }

    function _baseURI() internal view virtual override returns (string memory) {
        return baseTokenURI;
    }

    function tokenURI(uint256 tokenId) public view virtual override returns (string memory) {
        if (!_exists(tokenId)) revert URIQueryForNonexistentToken();
        string memory baseURI = _baseURI();
        return bytes(baseURI).length != 0 ? baseURI : "";
    }

    function _authorizeUpgrade(address newImplementation) internal override onlyOwner {}
}
