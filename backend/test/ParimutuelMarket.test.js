const { expect } = require("chai");
const { ethers, upgrades } = require("hardhat");
const { parseEther, formatEther } = require("ethers");
const { time } = require("@nomicfoundation/hardhat-network-helpers");

describe("ParimutuelMarket", function () {
    let market;
    let fathomToken;
    let fathomNFT;
    let owner;
    let user1;
    let user2;
    let user3;
    let treasury;

    const PLATFORM_FEE = 300; // 3%
    const ONE_DAY = 86400;
    const MIN_BET = parseEther("1000"); // 1K FTHM minimum bet

    beforeEach(async function () {
        [owner, user1, user2, user3, treasury] = await ethers.getSigners();

        // Deploy mock FATHOM token
        const Token = await ethers.getContractFactory("MockToken");
        fathomToken = await Token.deploy("Fathom", "FTHM", parseEther("1000000000"));
        await fathomToken.waitForDeployment();

        // Deploy mock NFT
        const NFT = await ethers.getContractFactory("contracts/FathomNFT.sol:FathomNFT");
        fathomNFT = await upgrades.deployProxy(
            NFT,
            [
                await fathomToken.getAddress(),
                parseEther("1000"),
                1000,
                treasury.address,
                "ipfs://test"
            ],
            { initializer: 'initialize', kind: 'uups' }
        );
        await fathomNFT.waitForDeployment();

        // Deploy ParimutuelMarket
        const Market = await ethers.getContractFactory("ParimutuelMarket");
        market = await upgrades.deployProxy(
            Market,
            [
                await fathomToken.getAddress(),
                await fathomNFT.getAddress(),
                treasury.address,
                PLATFORM_FEE
            ],
            { initializer: 'initialize', kind: 'uups' }
        );
        await market.waitForDeployment();

        // Distribute tokens to users
        await fathomToken.transfer(user1.address, parseEther("1000000"));
        await fathomToken.transfer(user2.address, parseEther("1000000"));
        await fathomToken.transfer(user3.address, parseEther("1000000"));

        // Mint NFTs to users (free mint for testing)
        await fathomNFT.connect(user1).freeMint(1);
        await fathomNFT.connect(user2).freeMint(1);
        await fathomNFT.connect(user3).freeMint(1);
    });

    describe("Deployment", function () {
        it("Should set the correct configuration", async function () {
            expect(await market.fathomToken()).to.equal(await fathomToken.getAddress());
            expect(await market.fathomNFT()).to.equal(await fathomNFT.getAddress());
            expect(await market.treasury()).to.equal(treasury.address);
            expect(await market.platformFeeRate()).to.equal(PLATFORM_FEE);
        });

        it("Should start with 0 markets", async function () {
            expect(await market.marketCount()).to.equal(0);
        });
    });

    describe("Market Creation", function () {
        it("Should allow owner to create market", async function () {
            const question = "Will BTC hit $100k?";
            const description = "By end of year";
            const duration = ONE_DAY;

            await expect(market.createMarket(question, description, duration))
                .to.emit(market, "MarketCreated")
                .withArgs(0, question, await time.latest() + duration + 1, owner.address);

            const marketData = await market.getMarket(0);
            expect(marketData.question).to.equal(question);
            expect(marketData.description).to.equal(description);
            expect(marketData.yesPool).to.equal(0);
            expect(marketData.noPool).to.equal(0);
            expect(marketData.resolved).to.be.false;
        });

        it("Should reject non-owner market creation", async function () {
            await expect(
                market.connect(user1).createMarket("Test?", "Test", ONE_DAY)
            ).to.be.reverted;
        });

        it("Should reject invalid question lengths", async function () {
            await expect(
                market.createMarket("", "Description", ONE_DAY)
            ).to.be.revertedWith("Invalid question length");

            const longQuestion = "a".repeat(300);
            await expect(
                market.createMarket(longQuestion, "Description", ONE_DAY)
            ).to.be.revertedWith("Invalid question length");
        });

        it("Should reject invalid durations", async function () {
            await expect(
                market.createMarket("Test?", "Test", 1800) // 30 min < 1 hour minimum
            ).to.be.revertedWith("Invalid duration");
        });
    });

    describe("Betting", function () {
        let marketId;

        beforeEach(async function () {
            await market.createMarket("Will ETH hit $5k?", "By EOY", ONE_DAY);
            marketId = 0;

            // Approve tokens for betting
            await fathomToken.connect(user1).approve(await market.getAddress(), parseEther("1000000"));
            await fathomToken.connect(user2).approve(await market.getAddress(), parseEther("1000000"));
            await fathomToken.connect(user3).approve(await market.getAddress(), parseEther("1000000"));
        });

        it("Should allow NFT holders to place bets", async function () {
            const betAmount = parseEther("10000");

            await expect(market.connect(user1).placeBet(marketId, true, betAmount))
                .to.emit(market, "BetPlaced")
                .withArgs(marketId, user1.address, true, betAmount, betAmount, 0);

            const marketData = await market.getMarket(marketId);
            expect(marketData.yesPool).to.equal(betAmount);
            expect(marketData.noPool).to.equal(0);
        });

        it("Should reject bets from non-NFT holders", async function () {
            const [, , , , nonHolder] = await ethers.getSigners();
            await fathomToken.transfer(nonHolder.address, parseEther("10000"));
            await fathomToken.connect(nonHolder).approve(await market.getAddress(), parseEther("10000"));

            await expect(
                market.connect(nonHolder).placeBet(marketId, true, MIN_BET)
            ).to.be.revertedWith("Must hold Fathom NFT");
        });

        it("Should reject bets below minimum (1K FTHM)", async function () {
            const tooSmall = parseEther("999"); // Just below 1K minimum

            await expect(
                market.connect(user1).placeBet(marketId, true, tooSmall)
            ).to.be.revertedWith("Bet too small");
        });

        it("Should accept bets at exactly minimum (1K FTHM)", async function () {
            await expect(market.connect(user1).placeBet(marketId, true, MIN_BET))
                .to.emit(market, "BetPlaced");

            const marketData = await market.getMarket(marketId);
            expect(marketData.yesPool).to.equal(MIN_BET);
        });

        it("Should track YES and NO pools separately", async function () {
            await market.connect(user1).placeBet(marketId, true, parseEther("6000"));
            await market.connect(user2).placeBet(marketId, false, parseEther("4000"));

            const marketData = await market.getMarket(marketId);
            expect(marketData.yesPool).to.equal(parseEther("6000"));
            expect(marketData.noPool).to.equal(parseEther("4000"));
        });

        it("Should enforce max bet limits", async function () {
            const maxBet = await market.maxBetPerUser();
            const exceedsMax = maxBet + parseEther("1");

            await expect(
                market.connect(user1).placeBet(marketId, true, exceedsMax)
            ).to.be.revertedWith("Exceeds max bet");
        });

        it("Should auto-pause on extreme imbalance (95:5)", async function () {
            // Create imbalanced pool
            await market.connect(user1).placeBet(marketId, true, parseEther("950000"));
            await market.connect(user2).placeBet(marketId, false, parseEther("40000")); // 96% YES

            const marketData = await market.getMarket(marketId);
            expect(marketData.paused).to.be.true;
        });

        it("Should calculate odds correctly", async function () {
            await market.connect(user1).placeBet(marketId, true, parseEther("60000"));
            await market.connect(user2).placeBet(marketId, false, parseEther("40000"));

            const [yesOdds, noOdds, yesPercent, noPercent] = await market.getCurrentOdds(marketId);

            expect(yesPercent).to.equal(60); // 60% in YES pool
            expect(noPercent).to.equal(40); // 40% in NO pool

            // Odds should be inverse of percentage
            // YES odds = 100,000 / 60,000 = 1.67x (167%)
            expect(yesOdds).to.be.closeTo(167, 1);
            expect(noOdds).to.be.closeTo(250, 1); // 100,000 / 40,000 = 2.5x
        });
    });

    describe("Resolution", function () {
        let marketId;

        beforeEach(async function () {
            await market.createMarket("Test Market", "Test", ONE_DAY);
            marketId = 0;

            await fathomToken.connect(user1).approve(await market.getAddress(), parseEther("1000000"));
            await fathomToken.connect(user2).approve(await market.getAddress(), parseEther("1000000"));

            // Create 60:40 split (YES:NO)
            await market.connect(user1).placeBet(marketId, true, parseEther("60000"));
            await market.connect(user2).placeBet(marketId, false, parseEther("40000"));

            // Fast forward past end time
            await time.increase(ONE_DAY + 1);
        });

        it("Should allow owner to resolve market", async function () {
            await expect(market.resolveMarket(marketId, true))
                .to.emit(market, "MarketResolved")
                .withArgs(marketId, true, parseEther("60000"), parseEther("40000"));

            const marketData = await market.getMarket(marketId);
            expect(marketData.resolved).to.be.true;
            expect(marketData.outcome).to.be.true;
        });

        it("Should reject resolution before end time", async function () {
            await market.createMarket("Future Market", "Test", ONE_DAY * 7);
            await expect(
                market.resolveMarket(1, true)
            ).to.be.revertedWith("Market still active");
        });

        it("Should distribute fees on resolution (50% burn, 50% treasury)", async function () {
            const treasuryBalanceBefore = await fathomToken.balanceOf(treasury.address);
            const burnAddressBalanceBefore = await fathomToken.balanceOf("0x000000000000000000000000000000000000dEaD");

            // YES wins, NO loses (40,000 FTHM)
            await market.resolveMarket(marketId, true);

            const treasuryBalanceAfter = await fathomToken.balanceOf(treasury.address);
            const burnAddressBalanceAfter = await fathomToken.balanceOf("0x000000000000000000000000000000000000dEaD");

            // Fee = 3% of 40,000 = 1,200 FTHM
            // Burn = 600 FTHM, Treasury = 600 FTHM
            const expectedFee = parseEther("40000") * BigInt(PLATFORM_FEE) / BigInt(10000);
            const expectedBurn = expectedFee / BigInt(2);
            const expectedTreasury = expectedFee - expectedBurn;

            expect(burnAddressBalanceAfter - burnAddressBalanceBefore).to.equal(expectedBurn);
            expect(treasuryBalanceAfter - treasuryBalanceBefore).to.equal(expectedTreasury);
        });
    });

    describe("Claiming Winnings", function () {
        let marketId;

        beforeEach(async function () {
            await market.createMarket("Test Market", "Test", ONE_DAY);
            marketId = 0;

            await fathomToken.connect(user1).approve(await market.getAddress(), parseEther("1000000"));
            await fathomToken.connect(user2).approve(await market.getAddress(), parseEther("1000000"));
            await fathomToken.connect(user3).approve(await market.getAddress(), parseEther("1000000"));

            // User1: 30k YES
            // User2: 30k YES
            // User3: 40k NO
            await market.connect(user1).placeBet(marketId, true, parseEther("30000"));
            await market.connect(user2).placeBet(marketId, true, parseEther("30000"));
            await market.connect(user3).placeBet(marketId, false, parseEther("40000"));

            await time.increase(ONE_DAY + 1);
        });

        it("Should allow winners to claim payouts", async function () {
            await market.resolveMarket(marketId, true); // YES wins

            const user1BalanceBefore = await fathomToken.balanceOf(user1.address);

            await expect(market.connect(user1).claimWinnings(marketId))
                .to.emit(market, "WinningsClaimed");

            const user1BalanceAfter = await fathomToken.balanceOf(user1.address);
            const payout = user1BalanceAfter - user1BalanceBefore;

            // User1 bet 30k out of 60k total YES
            // User1 gets 50% of total payout
            // Total payout = 60k (original) + 40k (NO pool) - 3% fee on NO pool
            // Fee = 40k * 0.03 = 1.2k
            // Distributed = 60k + 38.8k = 98.8k
            // User1 share = 98.8k * (30k/60k) = 49.4k
            expect(payout).to.be.closeTo(parseEther("49400"), parseEther("100"));
        });

        it("Should prevent losers from claiming", async function () {
            await market.resolveMarket(marketId, true); // YES wins, NO loses

            await expect(
                market.connect(user3).claimWinnings(marketId)
            ).to.be.revertedWith("No winning bet");
        });

        it("Should prevent double claiming", async function () {
            await market.resolveMarket(marketId, true);

            await market.connect(user1).claimWinnings(marketId);

            await expect(
                market.connect(user1).claimWinnings(marketId)
            ).to.be.revertedWith("Already claimed");
        });

        it("Should reject claims before resolution", async function () {
            await expect(
                market.connect(user1).claimWinnings(marketId)
            ).to.be.revertedWith("Not resolved yet");
        });
    });

    describe("View Functions", function () {
        let marketId;

        beforeEach(async function () {
            await market.createMarket("Test Market", "Test", ONE_DAY);
            marketId = 0;

            await fathomToken.connect(user1).approve(await market.getAddress(), parseEther("1000000"));

            await market.connect(user1).placeBet(marketId, true, parseEther("60000"));
        });

        it("Should return user positions", async function () {
            const [yesBet, noBet, potentialPayout] = await market.getUserPosition(marketId, user1.address);

            expect(yesBet).to.equal(parseEther("60000"));
            expect(noBet).to.equal(0);
            expect(potentialPayout).to.equal(parseEther("60000")); // No losers yet, so 1:1
        });

        it("Should return active markets with pagination", async function () {
            await market.createMarket("Market 2", "Test", ONE_DAY);
            await market.createMarket("Market 3", "Test", ONE_DAY);

            // Get all markets (offset 0, limit 10)
            const activeMarkets = await market.getActiveMarkets(0, 10);
            expect(activeMarkets.length).to.equal(3);

            // Test pagination - first 2
            const firstTwo = await market.getActiveMarkets(0, 2);
            expect(firstTwo.length).to.equal(2);

            // Test offset
            const lastOne = await market.getActiveMarkets(2, 10);
            expect(lastOne.length).to.equal(1);
        });

        it("Should return active market count", async function () {
            await market.createMarket("Market 2", "Test", ONE_DAY);

            const count = await market.getActiveMarketCount();
            expect(count).to.equal(2);
        });
    });

    describe("Admin Functions", function () {
        it("Should allow owner to pause/unpause markets", async function () {
            await market.createMarket("Test Market", "Test", ONE_DAY);

            await market.setPaused(0, true);
            let marketData = await market.getMarket(0);
            expect(marketData.paused).to.be.true;

            await market.setPaused(0, false);
            marketData = await market.getMarket(0);
            expect(marketData.paused).to.be.false;
        });

        it("Should allow owner to update parameters", async function () {
            const newMaxBet = parseEther("5000000");
            const newMinMarket = parseEther("500");
            const newFee = 200; // 2%
            const newMaxMarkets = 200;

            await market.updateParameters(newMaxBet, newMinMarket, newFee, newMaxMarkets);

            expect(await market.maxBetPerUser()).to.equal(newMaxBet);
            expect(await market.minMarketSize()).to.equal(newMinMarket);
            expect(await market.platformFeeRate()).to.equal(newFee);
            expect(await market.maxMarkets()).to.equal(newMaxMarkets);
        });

        it("Should reject fee > 5%", async function () {
            await expect(
                market.updateParameters(parseEther("10000000"), parseEther("1000"), 600, 100) // 6%
            ).to.be.revertedWith("Fee too high");
        });
    });

    describe("Market Cancellation", function () {
        let marketId;

        beforeEach(async function () {
            await market.createMarket("Test Market", "Test", ONE_DAY);
            marketId = 0;

            await fathomToken.connect(user1).approve(await market.getAddress(), parseEther("1000000"));
            await fathomToken.connect(user2).approve(await market.getAddress(), parseEther("1000000"));

            await market.connect(user1).placeBet(marketId, true, parseEther("10000"));
            await market.connect(user2).placeBet(marketId, false, parseEther("5000"));
        });

        it("Should allow owner to cancel market", async function () {
            await expect(market.cancelMarket(marketId))
                .to.emit(market, "MarketCancelled")
                .withArgs(marketId);

            const marketData = await market.getMarket(marketId);
            expect(marketData.cancelled).to.be.true;
        });

        it("Should allow users to claim refunds", async function () {
            const user1BalanceBefore = await fathomToken.balanceOf(user1.address);

            await market.cancelMarket(marketId);
            await market.connect(user1).claimRefund(marketId);

            const user1BalanceAfter = await fathomToken.balanceOf(user1.address);
            expect(user1BalanceAfter - user1BalanceBefore).to.equal(parseEther("10000"));
        });
    });
});
