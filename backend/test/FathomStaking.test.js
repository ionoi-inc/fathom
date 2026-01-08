const { expect } = require("chai");
const { ethers, upgrades } = require("hardhat");
const { time } = require("@nomicfoundation/hardhat-network-helpers");

describe("FathomStaking", function () {
    let fathomToken;
    let staking;
    let owner;
    let treasury;
    let user1;
    let user2;
    let user3;

    const parseEther = ethers.parseEther;
    const ZERO_ADDRESS = ethers.ZeroAddress;

    // Lock periods
    const LOCK_7_DAYS = 7 * 24 * 60 * 60;
    const LOCK_30_DAYS = 30 * 24 * 60 * 60;
    const LOCK_90_DAYS = 90 * 24 * 60 * 60;

    // Multipliers
    const MULTIPLIER_7_DAYS = 100;   // 1x
    const MULTIPLIER_30_DAYS = 150;  // 1.5x
    const MULTIPLIER_90_DAYS = 200;  // 2x

    beforeEach(async function () {
        [owner, treasury, user1, user2, user3] = await ethers.getSigners();

        // Deploy mock FATHOM token
        const MockERC20 = await ethers.getContractFactory("MockERC20");
        fathomToken = await MockERC20.deploy("FATHOM", "FTHM", parseEther("100000000")); // 100M supply
        await fathomToken.waitForDeployment();

        // Deploy FathomStaking as upgradeable proxy
        const FathomStaking = await ethers.getContractFactory("FathomStaking");
        staking = await upgrades.deployProxy(
            FathomStaking,
            [await fathomToken.getAddress(), treasury.address],
            { initializer: 'initialize', kind: 'uups' }
        );
        await staking.waitForDeployment();

        // Distribute tokens to test users
        await fathomToken.transfer(user1.address, parseEther("100000"));
        await fathomToken.transfer(user2.address, parseEther("100000"));
        await fathomToken.transfer(user3.address, parseEther("100000"));

        // Approve staking contract
        await fathomToken.connect(user1).approve(await staking.getAddress(), parseEther("100000"));
        await fathomToken.connect(user2).approve(await staking.getAddress(), parseEther("100000"));
        await fathomToken.connect(user3).approve(await staking.getAddress(), parseEther("100000"));
    });

    describe("Deployment", function () {
        it("Should set the correct FATHOM token address", async function () {
            expect(await staking.fathomToken()).to.equal(await fathomToken.getAddress());
        });

        it("Should set the correct treasury address", async function () {
            expect(await staking.treasury()).to.equal(treasury.address);
        });

        it("Should set correct fee percentages", async function () {
            expect(await staking.stakerFeePercent()).to.equal(6000); // 60%
            expect(await staking.treasuryFeePercent()).to.equal(2500); // 25%
            expect(await staking.burnFeePercent()).to.equal(1500); // 15%
        });

        it("Should start with zero total weighted stake", async function () {
            expect(await staking.totalWeightedStake()).to.equal(0);
        });

        it("Should set owner correctly", async function () {
            expect(await staking.owner()).to.equal(owner.address);
        });
    });

    describe("Staking with 7-day lock", function () {
        const STAKE_AMOUNT = parseEther("10000");

        it("Should allow staking with 7-day lock period", async function () {
            await expect(staking.connect(user1).stake(STAKE_AMOUNT, LOCK_7_DAYS))
                .to.emit(staking, "Staked")
                .withArgs(user1.address, STAKE_AMOUNT, LOCK_7_DAYS, MULTIPLIER_7_DAYS);
        });

        it("Should calculate correct weighted amount for 7-day lock (1x multiplier)", async function () {
            await staking.connect(user1).stake(STAKE_AMOUNT, LOCK_7_DAYS);

            const stakes = await staking.getUserStakes(user1.address);
            expect(stakes.length).to.equal(1);
            expect(stakes[0].amount).to.equal(STAKE_AMOUNT);
            expect(stakes[0].weightedAmount).to.equal(STAKE_AMOUNT); // 1x multiplier
        });

        it("Should update total weighted stake correctly", async function () {
            await staking.connect(user1).stake(STAKE_AMOUNT, LOCK_7_DAYS);
            expect(await staking.totalWeightedStake()).to.equal(STAKE_AMOUNT);
        });

        it("Should transfer tokens from user to contract", async function () {
            const balanceBefore = await fathomToken.balanceOf(user1.address);
            await staking.connect(user1).stake(STAKE_AMOUNT, LOCK_7_DAYS);
            const balanceAfter = await fathomToken.balanceOf(user1.address);

            expect(balanceBefore - balanceAfter).to.equal(STAKE_AMOUNT);
        });

        it("Should set correct unlock time", async function () {
            const tx = await staking.connect(user1).stake(STAKE_AMOUNT, LOCK_7_DAYS);
            const block = await ethers.provider.getBlock(tx.blockNumber);
            const expectedUnlock = BigInt(block.timestamp) + BigInt(LOCK_7_DAYS);

            const stakes = await staking.getUserStakes(user1.address);
            expect(stakes[0].unlockTime).to.equal(expectedUnlock);
        });
    });

    describe("Staking with 30-day lock", function () {
        const STAKE_AMOUNT = parseEther("10000");

        it("Should allow staking with 30-day lock period", async function () {
            await expect(staking.connect(user1).stake(STAKE_AMOUNT, LOCK_30_DAYS))
                .to.emit(staking, "Staked")
                .withArgs(user1.address, STAKE_AMOUNT, LOCK_30_DAYS, MULTIPLIER_30_DAYS);
        });

        it("Should calculate correct weighted amount for 30-day lock (1.5x multiplier)", async function () {
            await staking.connect(user1).stake(STAKE_AMOUNT, LOCK_30_DAYS);

            const stakes = await staking.getUserStakes(user1.address);
            const expectedWeighted = (STAKE_AMOUNT * BigInt(MULTIPLIER_30_DAYS)) / 100n;
            expect(stakes[0].weightedAmount).to.equal(expectedWeighted);
        });

        it("Should update total weighted stake correctly", async function () {
            await staking.connect(user1).stake(STAKE_AMOUNT, LOCK_30_DAYS);
            const expectedWeighted = (STAKE_AMOUNT * BigInt(MULTIPLIER_30_DAYS)) / 100n;
            expect(await staking.totalWeightedStake()).to.equal(expectedWeighted);
        });
    });

    describe("Staking with 90-day lock", function () {
        const STAKE_AMOUNT = parseEther("10000");

        it("Should allow staking with 90-day lock period", async function () {
            await expect(staking.connect(user1).stake(STAKE_AMOUNT, LOCK_90_DAYS))
                .to.emit(staking, "Staked")
                .withArgs(user1.address, STAKE_AMOUNT, LOCK_90_DAYS, MULTIPLIER_90_DAYS);
        });

        it("Should calculate correct weighted amount for 90-day lock (2x multiplier)", async function () {
            await staking.connect(user1).stake(STAKE_AMOUNT, LOCK_90_DAYS);

            const stakes = await staking.getUserStakes(user1.address);
            const expectedWeighted = (STAKE_AMOUNT * BigInt(MULTIPLIER_90_DAYS)) / 100n;
            expect(stakes[0].weightedAmount).to.equal(expectedWeighted);
        });

        it("Should update total weighted stake correctly", async function () {
            await staking.connect(user1).stake(STAKE_AMOUNT, LOCK_90_DAYS);
            const expectedWeighted = (STAKE_AMOUNT * BigInt(MULTIPLIER_90_DAYS)) / 100n;
            expect(await staking.totalWeightedStake()).to.equal(expectedWeighted);
        });
    });

    describe("Multiple stakes per user", function () {
        it("Should allow user to create multiple stakes", async function () {
            await staking.connect(user1).stake(parseEther("5000"), LOCK_7_DAYS);
            await staking.connect(user1).stake(parseEther("10000"), LOCK_30_DAYS);
            await staking.connect(user1).stake(parseEther("15000"), LOCK_90_DAYS);

            const stakes = await staking.getUserStakes(user1.address);
            expect(stakes.length).to.equal(3);
        });

        it("Should track each stake independently", async function () {
            await staking.connect(user1).stake(parseEther("5000"), LOCK_7_DAYS);
            await staking.connect(user1).stake(parseEther("10000"), LOCK_90_DAYS);

            const stakes = await staking.getUserStakes(user1.address);
            expect(stakes[0].amount).to.equal(parseEther("5000"));
            expect(stakes[0].multiplier).to.equal(MULTIPLIER_7_DAYS);
            expect(stakes[1].amount).to.equal(parseEther("10000"));
            expect(stakes[1].multiplier).to.equal(MULTIPLIER_90_DAYS);
        });

        it("Should sum all weighted stakes for total", async function () {
            await staking.connect(user1).stake(parseEther("10000"), LOCK_7_DAYS);   // 10K * 1 = 10K
            await staking.connect(user1).stake(parseEther("10000"), LOCK_30_DAYS);  // 10K * 1.5 = 15K
            await staking.connect(user1).stake(parseEther("10000"), LOCK_90_DAYS);  // 10K * 2 = 20K

            const expected = parseEther("10000") +
                           (parseEther("10000") * 150n / 100n) +
                           (parseEther("10000") * 200n / 100n);

            expect(await staking.totalWeightedStake()).to.equal(expected);
        });
    });

    describe("Input validation", function () {
        it("Should reject zero amount", async function () {
            await expect(
                staking.connect(user1).stake(0, LOCK_7_DAYS)
            ).to.be.revertedWith("Amount must be > 0");
        });

        it("Should reject invalid lock period", async function () {
            await expect(
                staking.connect(user1).stake(parseEther("1000"), 1 * 24 * 60 * 60) // 1 day
            ).to.be.revertedWith("Invalid lock period");
        });

        it("Should reject invalid lock period (14 days)", async function () {
            await expect(
                staking.connect(user1).stake(parseEther("1000"), 14 * 24 * 60 * 60)
            ).to.be.revertedWith("Invalid lock period");
        });
    });

    describe("Unstaking", function () {
        const STAKE_AMOUNT = parseEther("10000");

        it("Should reject unstaking before lock period ends", async function () {
            await staking.connect(user1).stake(STAKE_AMOUNT, LOCK_7_DAYS);

            await expect(
                staking.connect(user1).unstake(0)
            ).to.be.revertedWith("Still locked");
        });

        it("Should allow unstaking after lock period ends", async function () {
            await staking.connect(user1).stake(STAKE_AMOUNT, LOCK_7_DAYS);

            // Fast forward 7 days
            await time.increase(LOCK_7_DAYS + 1);

            await expect(staking.connect(user1).unstake(0))
                .to.emit(staking, "Unstaked")
                .withArgs(user1.address, STAKE_AMOUNT);
        });

        it("Should return staked tokens to user", async function () {
            const balanceBefore = await fathomToken.balanceOf(user1.address);
            await staking.connect(user1).stake(STAKE_AMOUNT, LOCK_7_DAYS);
            await time.increase(LOCK_7_DAYS + 1);
            await staking.connect(user1).unstake(0);
            const balanceAfter = await fathomToken.balanceOf(user1.address);

            expect(balanceAfter).to.equal(balanceBefore);
        });

        it("Should reduce total weighted stake", async function () {
            await staking.connect(user1).stake(STAKE_AMOUNT, LOCK_7_DAYS);
            expect(await staking.totalWeightedStake()).to.equal(STAKE_AMOUNT);

            await time.increase(LOCK_7_DAYS + 1);
            await staking.connect(user1).unstake(0);

            expect(await staking.totalWeightedStake()).to.equal(0);
        });

        it("Should mark stake as removed (amount = 0)", async function () {
            await staking.connect(user1).stake(STAKE_AMOUNT, LOCK_7_DAYS);
            await time.increase(LOCK_7_DAYS + 1);
            await staking.connect(user1).unstake(0);

            const stakes = await staking.getUserStakes(user1.address);
            expect(stakes[0].amount).to.equal(0);
        });

        it("Should reject unstaking already unstaked position", async function () {
            await staking.connect(user1).stake(STAKE_AMOUNT, LOCK_7_DAYS);
            await time.increase(LOCK_7_DAYS + 1);
            await staking.connect(user1).unstake(0);

            await expect(
                staking.connect(user1).unstake(0)
            ).to.be.revertedWith("Already unstaked");
        });

        it("Should reject invalid stake index", async function () {
            await staking.connect(user1).stake(STAKE_AMOUNT, LOCK_7_DAYS);

            await expect(
                staking.connect(user1).unstake(5)
            ).to.be.revertedWith("Invalid stake index");
        });
    });

    describe("Fee distribution", function () {
        const STAKE_AMOUNT = parseEther("10000");
        const FEE_AMOUNT = parseEther("1000");

        beforeEach(async function () {
            // Set up initial stakes
            await staking.connect(user1).stake(STAKE_AMOUNT, LOCK_7_DAYS);   // 10K weighted
            await staking.connect(user2).stake(STAKE_AMOUNT, LOCK_30_DAYS);  // 15K weighted
            await staking.connect(user3).stake(STAKE_AMOUNT, LOCK_90_DAYS);  // 20K weighted
            // Total weighted: 45K

            // Owner approves staking contract to distribute fees
            await fathomToken.approve(await staking.getAddress(), parseEther("100000"));
        });

        it("Should distribute fees correctly to stakers, treasury, and burn", async function () {
            const treasuryBalanceBefore = await fathomToken.balanceOf(treasury.address);

            await expect(staking.distributeFees(FEE_AMOUNT))
                .to.emit(staking, "FeesDistributed")
                .withArgs(FEE_AMOUNT, anyValue, anyValue, anyValue);

            const treasuryBalanceAfter = await fathomToken.balanceOf(treasury.address);
            const treasuryReceived = treasuryBalanceAfter - treasuryBalanceBefore;

            // 25% to treasury
            expect(treasuryReceived).to.equal(FEE_AMOUNT * 25n / 100n);
        });

        it("Should update feePerWeightedStake correctly", async function () {
            const totalWeighted = await staking.totalWeightedStake();
            const toStakers = FEE_AMOUNT * 60n / 100n; // 60%

            await staking.distributeFees(FEE_AMOUNT);

            const feePerWeighted = await staking.feePerWeightedStake();
            const expected = (toStakers * parseEther("1")) / totalWeighted;

            expect(feePerWeighted).to.equal(expected);
        });

        it("Should allow users to claim pending rewards", async function () {
            await staking.distributeFees(FEE_AMOUNT);

            const balanceBefore = await fathomToken.balanceOf(user1.address);
            await staking.connect(user1).claimFees(0);
            const balanceAfter = await fathomToken.balanceOf(user1.address);

            const claimed = balanceAfter - balanceBefore;
            expect(claimed).to.be.gt(0);
        });

        it("Should calculate rewards proportional to weighted stake", async function () {
            await staking.distributeFees(FEE_AMOUNT);

            // User1: 10K weighted, User2: 15K weighted, User3: 20K weighted
            // Total: 45K weighted
            // To stakers: 600 FTHM (60% of 1000)

            const pending1 = await staking.pendingFees(user1.address, 0);
            const pending2 = await staking.pendingFees(user2.address, 0);
            const pending3 = await staking.pendingFees(user3.address, 0);

            // User1 should get ~133 FTHM (10K/45K * 600)
            // User2 should get ~200 FTHM (15K/45K * 600)
            // User3 should get ~267 FTHM (20K/45K * 600)

            const toStakers = FEE_AMOUNT * 60n / 100n;
            const totalWeighted = parseEther("45000");

            const expected1 = (parseEther("10000") * toStakers) / totalWeighted;
            const expected2 = ((parseEther("10000") * 150n / 100n) * toStakers) / totalWeighted;
            const expected3 = ((parseEther("10000") * 200n / 100n) * toStakers) / totalWeighted;

            expect(pending1).to.be.closeTo(expected1, parseEther("0.01"));
            expect(pending2).to.be.closeTo(expected2, parseEther("0.01"));
            expect(pending3).to.be.closeTo(expected3, parseEther("0.01"));
        });

        it("Should not allow claiming twice for same fees", async function () {
            await staking.distributeFees(FEE_AMOUNT);
            await staking.connect(user1).claimFees(0);

            const balanceBefore = await fathomToken.balanceOf(user1.address);
            await staking.connect(user1).claimFees(0);
            const balanceAfter = await fathomToken.balanceOf(user1.address);

            expect(balanceAfter - balanceBefore).to.equal(0);
        });

        it("Should accumulate fees from multiple distributions", async function () {
            await staking.distributeFees(FEE_AMOUNT);
            await staking.distributeFees(FEE_AMOUNT);

            const pending = await staking.pendingFees(user1.address, 0);
            const toStakers = (FEE_AMOUNT * 60n / 100n) * 2n; // Two distributions
            const totalWeighted = parseEther("45000");
            const expected = (parseEther("10000") * toStakers) / totalWeighted;

            expect(pending).to.be.closeTo(expected, parseEther("0.01"));
        });

        it("Should allow claiming all fees at once", async function () {
            // User1 has 3 stakes
            await staking.connect(user1).stake(parseEther("5000"), LOCK_7_DAYS);
            await staking.connect(user1).stake(parseEther("5000"), LOCK_30_DAYS);

            await staking.distributeFees(FEE_AMOUNT);

            const balanceBefore = await fathomToken.balanceOf(user1.address);
            await staking.connect(user1).claimAllFees();
            const balanceAfter = await fathomToken.balanceOf(user1.address);

            expect(balanceAfter - balanceBefore).to.be.gt(0);
        });

        it("Should reject fee distribution with zero stakers", async function () {
            // Deploy fresh staking contract with no stakes
            const FathomStaking = await ethers.getContractFactory("FathomStaking");
            const emptyStaking = await upgrades.deployProxy(
                FathomStaking,
                [await fathomToken.getAddress(), treasury.address],
                { initializer: 'initialize', kind: 'uups' }
            );

            await fathomToken.approve(await emptyStaking.getAddress(), FEE_AMOUNT);

            await expect(
                emptyStaking.distributeFees(FEE_AMOUNT)
            ).to.be.revertedWith("No stakers");
        });

        it("Should only allow owner to distribute fees", async function () {
            await expect(
                staking.connect(user1).distributeFees(FEE_AMOUNT)
            ).to.be.revertedWithCustomError(staking, "OwnableUnauthorizedAccount");
        });
    });

    describe("Voting power", function () {
        it("Should return correct voting power for single stake", async function () {
            await staking.connect(user1).stake(parseEther("10000"), LOCK_90_DAYS);

            const votingPower = await staking.getVotingPower(user1.address);
            const expected = (parseEther("10000") * 200n) / 100n; // 2x multiplier

            expect(votingPower).to.equal(expected);
        });

        it("Should sum voting power from multiple stakes", async function () {
            await staking.connect(user1).stake(parseEther("10000"), LOCK_7_DAYS);   // 10K
            await staking.connect(user1).stake(parseEther("10000"), LOCK_30_DAYS);  // 15K
            await staking.connect(user1).stake(parseEther("10000"), LOCK_90_DAYS);  // 20K

            const votingPower = await staking.getVotingPower(user1.address);
            const expected = parseEther("10000") +
                           (parseEther("10000") * 150n / 100n) +
                           (parseEther("10000") * 200n / 100n);

            expect(votingPower).to.equal(expected);
        });

        it("Should return zero for unstaked positions", async function () {
            await staking.connect(user1).stake(parseEther("10000"), LOCK_7_DAYS);
            await time.increase(LOCK_7_DAYS + 1);
            await staking.connect(user1).unstake(0);

            const votingPower = await staking.getVotingPower(user1.address);
            expect(votingPower).to.equal(0);
        });

        it("Should return zero for user with no stakes", async function () {
            const votingPower = await staking.getVotingPower(user1.address);
            expect(votingPower).to.equal(0);
        });
    });

    describe("Parameter updates", function () {
        it("Should allow owner to update fee split", async function () {
            await staking.updateFeeDistribution(7000, 2000, 1000); // 70%, 20%, 10%

            expect(await staking.stakerFeePercent()).to.equal(7000);
            expect(await staking.treasuryFeePercent()).to.equal(2000);
            expect(await staking.burnFeePercent()).to.equal(1000);
        });

        it("Should reject fee split not summing to 100%", async function () {
            await expect(
                staking.updateFeeDistribution(5000, 3000, 1000) // 50% + 30% + 10% = 90%
            ).to.be.revertedWith("Must sum to 100%");
        });

        it("Should reject non-owner updating fees", async function () {
            await expect(
                staking.connect(user1).updateFeeDistribution(7000, 2000, 1000)
            ).to.be.revertedWithCustomError(staking, "OwnableUnauthorizedAccount");
        });

        it("Should allow owner to update treasury address", async function () {
            const newTreasury = user3.address;
            await staking.updateTreasury(newTreasury);

            expect(await staking.treasury()).to.equal(newTreasury);
        });

        it("Should reject zero address for treasury", async function () {
            await expect(
                staking.updateTreasury(ZERO_ADDRESS)
            ).to.be.revertedWith("Invalid treasury");
        });
    });

    describe("Edge cases", function () {
        it("Should handle very small stake amounts", async function () {
            const tinyAmount = parseEther("0.000001");
            await staking.connect(user1).stake(tinyAmount, LOCK_7_DAYS);

            const stakes = await staking.getUserStakes(user1.address);
            expect(stakes[0].amount).to.equal(tinyAmount);
        });

        it("Should handle maximum stake amount", async function () {
            const maxAmount = parseEther("1000000"); // 1M FTHM
            await fathomToken.transfer(user1.address, maxAmount);
            await fathomToken.connect(user1).approve(await staking.getAddress(), maxAmount);

            await staking.connect(user1).stake(maxAmount, LOCK_90_DAYS);

            const stakes = await staking.getUserStakes(user1.address);
            expect(stakes[0].amount).to.equal(maxAmount);
        });

        it("Should handle fee distribution with only one staker", async function () {
            await staking.connect(user1).stake(parseEther("10000"), LOCK_7_DAYS);
            await fathomToken.approve(await staking.getAddress(), parseEther("1000"));

            await staking.distributeFees(parseEther("1000"));

            const pending = await staking.pendingFees(user1.address, 0);
            const expected = parseEther("1000") * 60n / 100n; // Gets all staker fees

            expect(pending).to.equal(expected);
        });

        it("Should handle unstaking with pending fees", async function () {
            await staking.connect(user1).stake(parseEther("10000"), LOCK_7_DAYS);
            await fathomToken.approve(await staking.getAddress(), parseEther("1000"));
            await staking.distributeFees(parseEther("1000"));

            await time.increase(LOCK_7_DAYS + 1);

            // Fees should still be claimable after unstaking
            const pendingBefore = await staking.pendingFees(user1.address, 0);
            await staking.connect(user1).unstake(0);
            const pendingAfter = await staking.pendingFees(user1.address, 0);

            expect(pendingAfter).to.equal(pendingBefore); // Fees not auto-claimed
        });
    });

    describe("Upgradeability", function () {
        it("Should be upgradeable by owner", async function () {
            const FathomStakingV2 = await ethers.getContractFactory("FathomStaking");
            const upgraded = await upgrades.upgradeProxy(await staking.getAddress(), FathomStakingV2);

            expect(await upgraded.getAddress()).to.equal(await staking.getAddress());
        });

        it("Should preserve state after upgrade", async function () {
            await staking.connect(user1).stake(parseEther("10000"), LOCK_7_DAYS);

            const FathomStakingV2 = await ethers.getContractFactory("FathomStaking");
            const upgraded = await upgrades.upgradeProxy(await staking.getAddress(), FathomStakingV2);

            const stakes = await upgraded.getUserStakes(user1.address);
            expect(stakes[0].amount).to.equal(parseEther("10000"));
        });
    });
});

// Helper to match any value in event assertions
const anyValue = require("@nomicfoundation/hardhat-chai-matchers/withArgs");
