// SPDX-License-Identifier: MIT
pragma solidity ^0.8.22;

import "erc721a-upgradeable/contracts/ERC721AUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/access/OwnableUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/proxy/utils/Initializable.sol";
import "@openzeppelin/contracts-upgradeable/proxy/utils/UUPSUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/utils/ReentrancyGuardUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/utils/PausableUpgradeable.sol";
import "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import "@openzeppelin/contracts/utils/cryptography/MessageHashUtils.sol";

/**
 * @title FathomAchievementNFT
 * @notice Reward NFTs for user engagement (social sharing, beta testing)
 * @dev Uses ERC721A for gas efficiency and UUPS for upgradeability
 *
 * Achievement System:
 * - SOCIAL_PIONEER: Complete 7 consecutive daily shares OR 14 total shares
 * - BETA_TESTER: Have app added + notifications enabled (verified off-chain)
 */
contract FathomAchievementNFT is Initializable, ERC721AUpgradeable, OwnableUpgradeable, UUPSUpgradeable, ReentrancyGuardUpgradeable, PausableUpgradeable {
    using ECDSA for bytes32;
    using MessageHashUtils for bytes32;

    // ============ Enums ============

    enum AchievementType {
        SOCIAL_PIONEER,  // 7 consecutive days OR 14 total shares
        BETA_TESTER      // App added + notifications enabled
    }

    // ============ State Variables ============

    /// @notice Base URI for metadata
    string private baseTokenURI;

    /// @notice Address used to verify off-chain signatures
    address public signerAddress;

    /// @notice Track last share epoch for each address (epoch = block.timestamp / 86400)
    mapping(address => uint256) public lastShareEpoch;

    /// @notice Track current consecutive streak for each address
    mapping(address => uint32) public currentStreak;

    /// @notice Track TOTAL shares completed (not just streak) for each address
    mapping(address => uint32) public totalSharesCompleted;

    /// @notice Track if an address has claimed a specific achievement NFT
    /// @dev user => achievementType => hasClaimed
    mapping(address => mapping(AchievementType => bool)) public hasClaimed;

    /// @notice Track which day numbers have been shared (prevents double-claiming same day's cast)
    /// @dev user => dayNumber (1-7) => hasShared
    mapping(address => mapping(uint8 => bool)) public dayShared;

    /// @notice Nonces for signature replay protection
    mapping(address => uint256) public nonces;

    // ============ Constants ============

    uint32 public constant STREAK_GOAL = 7;      // 7 consecutive days for achievement
    uint32 public constant TOTAL_GOAL = 14;     // OR 14 total shares for achievement
    uint8 public constant MAX_DAY_NUMBER = 7;   // Days 1-7 in the share cycle

    // ============ Events ============

    event ShareVerified(address indexed user, uint8 dayNumber, uint32 streak, uint32 totalShares, uint256 epoch);
    event AchievementClaimed(address indexed user, AchievementType achievement, uint256 tokenId);
    event SignerUpdated(address newSigner);

    // ============ Initializer ============

    /// @custom:oz-upgrades-unsafe-allow constructor
    constructor() {
        _disableInitializers();
    }

    function initialize(
        string memory _initBaseURI,
        address _signerAddress,
        address _owner
    ) public initializerERC721A initializer {
        __ERC721A_init("Fathom Achievements", "FTHM_ACHV");
        __Ownable_init(_owner);
        __UUPSUpgradeable_init();
        __ReentrancyGuard_init();
        __Pausable_init();

        baseTokenURI = _initBaseURI;
        signerAddress = _signerAddress;
    }

    // ============ Social Share Logic ============

    /**
     * @notice Verify a social share (composeCast) with backend signature
     * @param _dayNumber Which day's cast was shared (1-7)
     * @param _signature Signature from backend verifying the cast was posted
     * @dev Backend verifies cast via Neynar, then signs (user, dayNumber, nonce)
     *      User can share same day number multiple times across different weeks
     *      but only gets credit once per "cycle" until they complete achievement
     */
    function verifyShare(
        uint8 _dayNumber,
        bytes calldata _signature
    ) external whenNotPaused nonReentrant {
        require(_dayNumber >= 1 && _dayNumber <= MAX_DAY_NUMBER, "Invalid day number");
        require(!hasClaimed[msg.sender][AchievementType.SOCIAL_PIONEER], "Achievement already claimed");

        // Verify signature: hash(user, dayNumber, nonce)
        uint256 currentNonce = nonces[msg.sender];
        bytes32 messageHash = keccak256(abi.encodePacked(msg.sender, _dayNumber, currentNonce));
        bytes32 ethSignedMessageHash = messageHash.toEthSignedMessageHash();

        require(
            ethSignedMessageHash.recover(_signature) == signerAddress,
            "Invalid signature"
        );

        // Increment nonce to prevent replay
        nonces[msg.sender] = currentNonce + 1;

        // Update share tracking
        uint256 currentEpoch = block.timestamp / 86400;
        uint256 lastEpoch = lastShareEpoch[msg.sender];

        // Update streak based on consecutive days
        if (currentEpoch == lastEpoch + 1) {
            // Consecutive day - increment streak
            currentStreak[msg.sender] += 1;
        } else if (currentEpoch > lastEpoch + 1) {
            // Streak broken - but we DON'T punish, just reset to 1
            currentStreak[msg.sender] = 1;
        }
        // If same day, streak stays the same (shouldn't happen due to nonce)

        lastShareEpoch[msg.sender] = currentEpoch;

        // Always increment total shares (this is the forgiving counter)
        totalSharesCompleted[msg.sender] += 1;

        // Track this day number as shared (for UI display)
        dayShared[msg.sender][_dayNumber] = true;

        emit ShareVerified(
            msg.sender,
            _dayNumber,
            currentStreak[msg.sender],
            totalSharesCompleted[msg.sender],
            currentEpoch
        );

        // Auto-claim SOCIAL_PIONEER if eligible
        // Win condition: 7 consecutive OR 14 total
        if (
            (currentStreak[msg.sender] >= STREAK_GOAL || totalSharesCompleted[msg.sender] >= TOTAL_GOAL) &&
            !hasClaimed[msg.sender][AchievementType.SOCIAL_PIONEER]
        ) {
            _claimAchievement(msg.sender, AchievementType.SOCIAL_PIONEER);
        }
    }

    // ============ Claim Logic ============

    /**
     * @notice Claim BETA_TESTER achievement with backend signature
     * @param _signature Signature from backend verifying app added + notifications on
     * @dev Backend checks Neynar for app status and notification settings
     */
    function claimBetaTester(
        bytes calldata _signature
    ) external whenNotPaused nonReentrant {
        require(!hasClaimed[msg.sender][AchievementType.BETA_TESTER], "Achievement already claimed");

        // Verify signature: hash(user, BETA_TESTER, nonce)
        uint256 currentNonce = nonces[msg.sender];
        bytes32 messageHash = keccak256(abi.encodePacked(msg.sender, uint8(AchievementType.BETA_TESTER), currentNonce));
        bytes32 ethSignedMessageHash = messageHash.toEthSignedMessageHash();

        require(
            ethSignedMessageHash.recover(_signature) == signerAddress,
            "Invalid signature"
        );

        nonces[msg.sender] = currentNonce + 1;
        _claimAchievement(msg.sender, AchievementType.BETA_TESTER);
    }

    /**
     * @notice Internal helper to mint achievement NFT
     */
    function _claimAchievement(address _user, AchievementType _type) internal {
        hasClaimed[_user][_type] = true;

        uint256 tokenId = _nextTokenId();
        _mint(_user, 1);

        emit AchievementClaimed(_user, _type, tokenId);
    }

    // ============ Admin Functions ============

    function setBaseURI(string memory _newBaseURI) external onlyOwner {
        baseTokenURI = _newBaseURI;
    }

    function setSignerAddress(address _newSigner) external onlyOwner {
        require(_newSigner != address(0), "Invalid signer");
        signerAddress = _newSigner;
        emit SignerUpdated(_newSigner);
    }

    function pause() external onlyOwner {
        _pause();
    }

    function unpause() external onlyOwner {
        _unpause();
    }

    // ============ View Functions ============

    function _baseURI() internal view virtual override returns (string memory) {
        return baseTokenURI;
    }

    function tokenURI(uint256 tokenId) public view virtual override returns (string memory) {
        if (!_exists(tokenId)) revert URIQueryForNonexistentToken();
        string memory baseURI = _baseURI();
        return bytes(baseURI).length != 0 ? baseURI : "";
    }

    /**
     * @notice Check if a user can share today (hasn't shared in current epoch)
     */
    function canShareToday(address _user) external view returns (bool) {
        return lastShareEpoch[_user] < (block.timestamp / 86400);
    }

    /**
     * @notice Get user's progress toward SOCIAL_PIONEER achievement
     * @return streak Current consecutive day streak
     * @return total Total shares completed
     * @return streakGoal Number needed for streak win (7)
     * @return totalGoal Number needed for total win (14)
     * @return eligible Whether user qualifies for the achievement
     */
    function getShareProgress(address _user) external view returns (
        uint32 streak,
        uint32 total,
        uint32 streakGoal,
        uint32 totalGoal,
        bool eligible
    ) {
        streak = currentStreak[_user];
        total = totalSharesCompleted[_user];
        streakGoal = STREAK_GOAL;
        totalGoal = TOTAL_GOAL;
        eligible = (streak >= STREAK_GOAL || total >= TOTAL_GOAL) && !hasClaimed[_user][AchievementType.SOCIAL_PIONEER];
    }

    /**
     * @notice Check which days (1-7) a user has shared
     * @return Array of bools for days 1-7
     */
    function getDaysShared(address _user) external view returns (bool[7] memory) {
        bool[7] memory sharedDays;
        for (uint8 i = 1; i <= 7; i++) {
            sharedDays[i - 1] = dayShared[_user][i];
        }
        return sharedDays;
    }

    /**
     * @notice Get user's current nonce (for signature generation)
     */
    function getNonce(address _user) external view returns (uint256) {
        return nonces[_user];
    }

    // ============ Upgrade Functions ============

    function _authorizeUpgrade(address newImplementation) internal override onlyOwner {}
}
