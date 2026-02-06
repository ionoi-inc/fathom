const { expect } = require("chai");
const { ethers, upgrades } = require("hardhat");
const { time } = require("@nomicfoundation/hardhat-network-helpers");

describe("FathomStaking", function () {
    let staking;
    let token; // FATHOM token
    let wethToken; // WETH token (mock)
    let owner;
    let user1;
    let user2;
    let treasury;
    const BURN_ADDRESS = "0x000000000000000000000000000000000000dEaD";

    const STAKE_AMOUNT = ethers.parseEther("1000");
    const FEE_AMOUNT = ethers.parseEther("100");

    const LOCK_1_DAY = 1 * 24 * 60 * 60;
    const LOCK_3_DAYS = 3 * 24 * 60 * 60;
    const LOCK_7_DAYS = 7 * 24 * 60 * 60;
    const LOCK_14_DAYS = 14 * 24 * 60 * 60;
    const LOCK_30_DAYS = 30 * 24 * 60 * 60;

    beforeEach(async function () {
        [owner, user1, user2, treasury] = await ethers.getSigners();

        // Deploy Mock FATHOM Token
        const MockToken = await ethers.getContractFactory("MockToken");
        token = await MockToken.deploy();
        await token.waitForDeployment();

        // Deploy Mock WETH Token (for fee rewards)
        wethToken = await MockToken.deploy();
        await wethToken.waitForDeployment();

        // Deploy Staking Proxy with mock WETH address
        const FathomStaking = await ethers.getContractFactory("FathomStaking");
        staking = await upgrades.deployProxy(
            FathomStaking,
            [await token.getAddress(), treasury.address, await wethToken.getAddress()],
            { initializer: "initialize", kind: "uups" }
        );
        await staking.waitForDeployment();

        // Transfer FATHOM tokens to users for staking
        await token.mint(user1.address, ethers.parseEther("10000"));
        await token.mint(user2.address, ethers.parseEther("10000"));

        // Approve staking contract for FATHOM
        await token.connect(user1).approve(await staking.getAddress(), ethers.MaxUint256);
        await token.connect(user2).approve(await staking.getAddress(), ethers.MaxUint256);
    });

    describe("Initialization", function () {
        it("Should set the correct token and treasury", async function () {
            expect(await staking.fathomToken()).to.equal(await token.getAddress());
            expect(await staking.treasury()).to.equal(treasury.address);
        });
    });

    describe("Staking", function () {
        it("Should stake 1 day with 1.0x multiplier", async function () {
            await staking.connect(user1).stake(STAKE_AMOUNT, LOCK_1_DAY);
            const stake = await staking.userStakes(user1.address, 0);
            expect(stake.amount).to.equal(STAKE_AMOUNT);
            expect(stake.multiplier).to.equal(100n);
            expect(stake.weightedAmount).to.equal(STAKE_AMOUNT);
        });

        it("Should stake 3 days with 1.1x multiplier", async function () {
            await staking.connect(user1).stake(STAKE_AMOUNT, LOCK_3_DAYS);
            const stake = await staking.userStakes(user1.address, 0);
            expect(stake.multiplier).to.equal(110n);
            expect(stake.weightedAmount).to.equal((STAKE_AMOUNT * 110n) / 100n);
        });

        it("Should stake 7 days with 1.3x multiplier", async function () {
            await staking.connect(user1).stake(STAKE_AMOUNT, LOCK_7_DAYS);
            const stake = await staking.userStakes(user1.address, 0);
            expect(stake.multiplier).to.equal(130n);
            expect(stake.weightedAmount).to.equal((STAKE_AMOUNT * 130n) / 100n);
        });

        it("Should stake 14 days with 1.6x multiplier", async function () {
            await staking.connect(user1).stake(STAKE_AMOUNT, LOCK_14_DAYS);
            const stake = await staking.userStakes(user1.address, 0);
            expect(stake.multiplier).to.equal(160n);
            expect(stake.weightedAmount).to.equal((STAKE_AMOUNT * 160n) / 100n);
        });

        it("Should stake 30 days with 2.0x multiplier", async function () {
            await staking.connect(user1).stake(STAKE_AMOUNT, LOCK_30_DAYS);
            const stake = await staking.userStakes(user1.address, 0);
            expect(stake.multiplier).to.equal(200n);
            expect(stake.weightedAmount).to.equal(STAKE_AMOUNT * 2n);
        });

        it("Should fail with invalid lock period", async function () {
            await expect(staking.connect(user1).stake(STAKE_AMOUNT, 123)).to.be.revertedWith("Invalid lock period");
        });

        it("Should enforce minimum stake amount", async function () {
            const minAmount = await staking.MIN_STAKE_AMOUNT();
            const belowMin = minAmount - 1n;
            await expect(staking.connect(user1).stake(belowMin, LOCK_7_DAYS)).to.be.revertedWith("Amount below minimum");
        });
    });

    describe("Fee Distribution", function () {
        let contractWETH;

        beforeEach(async function () {
            await staking.connect(user1).stake(STAKE_AMOUNT, LOCK_30_DAYS); // 2000 weighted
            await staking.connect(user2).stake(STAKE_AMOUNT, LOCK_1_DAY);  // 1000 weighted
            // Total weighted = 3000

            // Get the WETH contract address from staking contract
            const wethAddress = await staking.wethToken();
            contractWETH = await ethers.getContractAt("MockToken", wethAddress);

            // Mint WETH to owner for distribution
            await contractWETH.mint(owner.address, FEE_AMOUNT);
            await contractWETH.approve(await staking.getAddress(), FEE_AMOUNT);
        });

        it("Should revert when calling deprecated distributeFees", async function () {
            await expect(staking.distributeFees(FEE_AMOUNT)).to.be.revertedWith("Use distributeFeesWETH - fees are in WETH, not FATHOM");
        });

        it("Should distribute WETH fees correctly", async function () {
            const initialTreasuryBalance = await contractWETH.balanceOf(treasury.address);
            const initialBurnBalance = await contractWETH.balanceOf(BURN_ADDRESS);

            await staking.distributeFeesWETH(FEE_AMOUNT);

            // Note: Contract defaults to 60% stakers, 25% treasury, 15% burn
            // In production, percentages are updated dynamically based on MCAP tier (7.5%/15%/33%)
            const toStakers = (FEE_AMOUNT * 6000n) / 10000n;
            const toTreasury = (FEE_AMOUNT * 2500n) / 10000n;
            const toBurn = FEE_AMOUNT - toStakers - toTreasury;

            expect(await contractWETH.balanceOf(treasury.address)).to.equal(initialTreasuryBalance + toTreasury);
            expect(await contractWETH.balanceOf(BURN_ADDRESS)).to.equal(initialBurnBalance + toBurn);
            expect(await staking.unclaimedFees()).to.equal(toStakers);
        });

        it("Should update feePerWeightedStake correctly with WETH", async function () {
            await staking.distributeFeesWETH(FEE_AMOUNT);

            const toStakers = (FEE_AMOUNT * 6000n) / 10000n;
            const totalWeighted = STAKE_AMOUNT * 2n + STAKE_AMOUNT; // 2000e18 + 1000e18
            const expectedFeePerUnit = (toStakers * ethers.parseUnits("1", 18)) / totalWeighted;

            expect(await staking.feePerWeightedStake()).to.equal(expectedFeePerUnit);
        });

        it("Should fail distribution with zero stakers", async function () {
            // Deploy new staking contract with no stakers
            const FathomStaking = await ethers.getContractFactory("FathomStaking");
            const newStaking = await upgrades.deployProxy(
                FathomStaking,
                [await token.getAddress(), treasury.address, await wethToken.getAddress()],
                { initializer: "initialize", kind: "uups" }
            );
            await newStaking.waitForDeployment();

            const newWethAddress = await newStaking.wethToken();
            const newContractWETH = await ethers.getContractAt("MockToken", newWethAddress);
            await newContractWETH.mint(owner.address, FEE_AMOUNT);
            await newContractWETH.approve(await newStaking.getAddress(), FEE_AMOUNT);

            await expect(newStaking.distributeFeesWETH(FEE_AMOUNT)).to.be.revertedWith("No stakers");
        });
    });

    describe("Claiming & Unstaking", function () {
        let contractWETH;

        beforeEach(async function () {
            await staking.connect(user1).stake(STAKE_AMOUNT, LOCK_30_DAYS); // 2000 weighted

            // Get WETH contract for checking balances
            const wethAddress = await staking.wethToken();
            contractWETH = await ethers.getContractAt("MockToken", wethAddress);
        });

        it("Should calculate pending WETH fees correctly", async function () {
            // Mint and approve WETH for distribution
            await contractWETH.mint(owner.address, FEE_AMOUNT);
            await contractWETH.approve(await staking.getAddress(), FEE_AMOUNT);
            await staking.distributeFeesWETH(FEE_AMOUNT); // 60 WETH to stakers

            const pending = await staking.pendingFees(user1.address, 0);
            expect(pending).to.equal(ethers.parseEther("60"));
        });

        it("Should claim WETH fees correctly", async function () {
            // Mint and approve WETH for distribution
            await contractWETH.mint(owner.address, FEE_AMOUNT);
            await contractWETH.approve(await staking.getAddress(), FEE_AMOUNT);
            await staking.distributeFeesWETH(FEE_AMOUNT);

            const initialWETHBalance = await contractWETH.balanceOf(user1.address);
            await staking.connect(user1).claimFees(0);

            expect(await contractWETH.balanceOf(user1.address)).to.equal(initialWETHBalance + ethers.parseEther("60"));
            expect(await staking.pendingFees(user1.address, 0)).to.equal(0n);
        });

        it("Should claim all WETH fees", async function () {
            await staking.connect(user1).stake(STAKE_AMOUNT, LOCK_7_DAYS); // Add another stake

            // Mint and approve WETH for distribution
            await contractWETH.mint(owner.address, FEE_AMOUNT);
            await contractWETH.approve(await staking.getAddress(), FEE_AMOUNT);
            await staking.distributeFeesWETH(FEE_AMOUNT); // 60 WETH total stakers

            // User1 has 2000 weighted + 1300 weighted = 3300 weighted
            // Total weighted = 3300
            // User1 should get 100% of staker fees (60 WETH)

            const initialWETHBalance = await contractWETH.balanceOf(user1.address);
            await staking.connect(user1).claimAllFees();

            // Use closeTo to account for minor rounding differences in weighted fee distribution
            const finalWETHBalance = await contractWETH.balanceOf(user1.address);
            const expectedTotalClaim = ethers.parseEther("60");
            const actualClaimed = finalWETHBalance - initialWETHBalance;

            // Convert to Number for closeTo check (safe for WETH amounts here)
            expect(Number(actualClaimed)).to.be.closeTo(Number(expectedTotalClaim), Number(ethers.parseUnits("0.0001", 18)));
        });

        it("Should enforce lock periods", async function () {
            await expect(staking.connect(user1).unstake(0)).to.be.revertedWith("Still locked");

            await time.increase(LOCK_30_DAYS + 1);
            await staking.connect(user1).unstake(0);

            expect(await staking.totalStaked(user1.address)).to.equal(0n);
        });
    });

    describe("Admin Functions", function () {
        it("Should update fee distribution", async function () {
            await staking.updateFeeDistribution(5000, 3000, 2000); // 50/30/20
            expect(await staking.stakerFeePercent()).to.equal(5000n);
            expect(await staking.treasuryFeePercent()).to.equal(3000n);
            expect(await staking.burnFeePercent()).to.equal(2000n);
        });

        it("Should fail if fee sum is not 100%", async function () {
            await expect(staking.updateFeeDistribution(5000, 3000, 1000)).to.be.revertedWith("Must sum to 100%");
        });

        it("Should update treasury and emit event", async function () {
            await expect(staking.setTreasury(user2.address))
                .to.emit(staking, "TreasuryUpdated")
                .withArgs(treasury.address, user2.address);
            expect(await staking.treasury()).to.equal(user2.address);
        });
    });
});
