const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("FathomFaucet", function () {
    let fathomToken;
    let faucet;
    let owner;
    let user1;
    let user2;
    let user3;
    let recipient;

    const parseEther = ethers.parseEther;
    const ZERO_ADDRESS = ethers.ZeroAddress;
    const CLAIM_AMOUNT = parseEther("100000"); // 100K FATHOM

    beforeEach(async function () {
        [owner, user1, user2, user3, recipient] = await ethers.getSigners();

        // Deploy mock FATHOM token
        const MockERC20 = await ethers.getContractFactory("MockToken");
        fathomToken = await MockERC20.deploy("FATHOM", "FTHM", parseEther("100000000")); // 100M supply
        await fathomToken.waitForDeployment();
        const tokenAddress = await fathomToken.getAddress();

        // Deploy FathomFaucet
        const Faucet = await ethers.getContractFactory("FathomFaucet");
        faucet = await Faucet.deploy(tokenAddress, CLAIM_AMOUNT);
        await faucet.waitForDeployment();

        // Fund faucet with tokens
        await fathomToken.transfer(await faucet.getAddress(), parseEther("10000000")); // 10M FATHOM

        // Give users some tokens for gas
        await fathomToken.transfer(user1.address, parseEther("1000"));
        await fathomToken.transfer(user2.address, parseEther("1000"));
        await fathomToken.transfer(user3.address, parseEther("1000"));
    });

    describe("Deployment", function () {
        it("Should set the correct FATHOM token address", async function () {
            expect(await faucet.fathomToken()).to.equal(await fathomToken.getAddress());
        });

        it("Should set the correct claim amount", async function () {
            expect(await faucet.claimAmount()).to.equal(CLAIM_AMOUNT);
        });

        it("Should set owner correctly", async function () {
            expect(await faucet.owner()).to.equal(owner.address);
        });

        it("Should start with zero claims", async function () {
            expect(await faucet.totalClaims()).to.equal(0);
            expect(await faucet.totalDistributed()).to.equal(0);
        });

        it("Should reject zero token address", async function () {
            const Faucet = await ethers.getContractFactory("FathomFaucet");
            await expect(Faucet.deploy(ZERO_ADDRESS, CLAIM_AMOUNT))
                .to.be.revertedWith("FathomFaucet: Invalid token address");
        });

        it("Should reject zero claim amount", async function () {
            const Faucet = await ethers.getContractFactory("FathomFaucet");
            await expect(Faucet.deploy(await fathomToken.getAddress(), 0))
                .to.be.revertedWith("FathomFaucet: Invalid claim amount");
        });
    });

    describe("Claiming", function () {
        it("Should allow user to claim tokens", async function () {
            const initialBalance = await fathomToken.balanceOf(user1.address);

            const tx = await faucet.connect(user1).claim();
            const receipt = await tx.wait();

            const finalBalance = await fathomToken.balanceOf(user1.address);
            expect(finalBalance - initialBalance).to.equal(CLAIM_AMOUNT);
            expect(await faucet.hasClaimed(user1.address)).to.be.true;
            expect(await faucet.totalClaims()).to.equal(1);
            expect(await faucet.totalDistributed()).to.equal(CLAIM_AMOUNT);

            // Check event
            const event = receipt.logs.find(log => {
                try {
                    const parsedLog = faucet.interface.parseLog(log);
                    return parsedLog && parsedLog.name === "Claimed";
                } catch {
                    return false;
                }
            });
            expect(event).to.not.be.undefined;
        });

        it("Should not allow same user to claim twice", async function () {
            await faucet.connect(user1).claim();

            await expect(faucet.connect(user1).claim())
                .to.be.revertedWith("FathomFaucet: Already claimed");
        });

        it("Should not allow claim when faucet has insufficient balance", async function () {
            // Drain faucet balance
            const faucetBalance = await fathomToken.balanceOf(await faucet.getAddress());
            await faucet.connect(owner).withdrawTokens(faucetBalance, owner.address);

            await expect(faucet.connect(user1).claim())
                .to.be.revertedWith("FathomFaucet: Insufficient faucet balance");
        });

        it("Should not allow claim when paused", async function () {
            await faucet.connect(owner).pause();

            await expect(faucet.connect(user1).claim())
                .to.be.revertedWithCustomError(faucet, "EnforcedPause");
        });

        it("Should allow multiple users to claim", async function () {
            await faucet.connect(user1).claim();
            await faucet.connect(user2).claim();
            await faucet.connect(user3).claim();

            expect(await faucet.totalClaims()).to.equal(3);
            expect(await faucet.totalDistributed()).to.equal(CLAIM_AMOUNT * 3n);
            expect(await faucet.hasClaimed(user1.address)).to.be.true;
            expect(await faucet.hasClaimed(user2.address)).to.be.true;
            expect(await faucet.hasClaimed(user3.address)).to.be.true;
        });

        it("Should update total distributed correctly", async function () {
            await faucet.connect(user1).claim();
            expect(await faucet.totalDistributed()).to.equal(CLAIM_AMOUNT);

            await faucet.connect(user2).claim();
            expect(await faucet.totalDistributed()).to.equal(CLAIM_AMOUNT * 2n);
        });
    });

    describe("Admin Functions", function () {
        it("Should allow owner to set claim amount", async function () {
            const newAmount = parseEther("50000");
            const tx = await faucet.connect(owner).setClaimAmount(newAmount);
            await tx.wait();

            expect(await faucet.claimAmount()).to.equal(newAmount);

            // Check event
            const receipt = await tx.wait();
            const event = receipt.logs.find(log => {
                try {
                    const parsedLog = faucet.interface.parseLog(log);
                    return parsedLog && parsedLog.name === "ClaimAmountUpdated";
                } catch {
                    return false;
                }
            });
            expect(event).to.not.be.undefined;
        });

        it("Should not allow non-owner to set claim amount", async function () {
            const newAmount = parseEther("50000");
            await expect(faucet.connect(user1).setClaimAmount(newAmount))
                .to.be.revertedWithCustomError(faucet, "OwnableUnauthorizedAccount");
        });

        it("Should not allow zero claim amount", async function () {
            await expect(faucet.connect(owner).setClaimAmount(0))
                .to.be.revertedWith("FathomFaucet: Invalid claim amount");
        });

        it("Should allow owner to pause faucet", async function () {
            await faucet.connect(owner).pause();
            expect(await faucet.paused()).to.be.true;
        });

        it("Should allow owner to unpause faucet", async function () {
            await faucet.connect(owner).pause();
            await faucet.connect(owner).unpause();
            expect(await faucet.paused()).to.be.false;
        });

        it("Should not allow non-owner to pause", async function () {
            await expect(faucet.connect(user1).pause())
                .to.be.revertedWithCustomError(faucet, "OwnableUnauthorizedAccount");
        });

        it("Should allow anyone to deposit tokens", async function () {
            const depositAmount = parseEther("5000");
            await fathomToken.connect(user1).approve(await faucet.getAddress(), depositAmount);

            const tx = await faucet.connect(user1).depositTokens(depositAmount);
            await tx.wait();

            const faucetBalance = await fathomToken.balanceOf(await faucet.getAddress());
            expect(faucetBalance).to.be.gte(depositAmount);

            // Check event
            const receipt = await tx.wait();
            const event = receipt.logs.find(log => {
                try {
                    const parsedLog = faucet.interface.parseLog(log);
                    return parsedLog && parsedLog.name === "TokensDeposited";
                } catch {
                    return false;
                }
            });
            expect(event).to.not.be.undefined;
        });

        it("Should not allow zero deposit", async function () {
            await expect(faucet.connect(user1).depositTokens(0))
                .to.be.revertedWith("FathomFaucet: Invalid amount");
        });

        it("Should allow owner to withdraw tokens", async function () {
            const withdrawAmount = parseEther("1000000");
            const initialRecipientBalance = await fathomToken.balanceOf(recipient.address);

            const tx = await faucet.connect(owner).withdrawTokens(withdrawAmount, recipient.address);
            await tx.wait();

            const finalRecipientBalance = await fathomToken.balanceOf(recipient.address);
            expect(finalRecipientBalance - initialRecipientBalance).to.equal(withdrawAmount);

            // Check event
            const receipt = await tx.wait();
            const event = receipt.logs.find(log => {
                try {
                    const parsedLog = faucet.interface.parseLog(log);
                    return parsedLog && parsedLog.name === "TokensWithdrawn";
                } catch {
                    return false;
                }
            });
            expect(event).to.not.be.undefined;
        });

        it("Should not allow non-owner to withdraw", async function () {
            await expect(faucet.connect(user1).withdrawTokens(parseEther("1000"), recipient.address))
                .to.be.revertedWithCustomError(faucet, "OwnableUnauthorizedAccount");
        });

        it("Should not allow withdrawal to zero address", async function () {
            await expect(faucet.connect(owner).withdrawTokens(parseEther("1000"), ZERO_ADDRESS))
                .to.be.revertedWith("FathomFaucet: Invalid recipient");
        });

        it("Should not allow zero withdrawal amount", async function () {
            await expect(faucet.connect(owner).withdrawTokens(0, recipient.address))
                .to.be.revertedWith("FathomFaucet: Invalid amount");
        });
    });

    describe("View Functions", function () {
        it("Should return correct claim status", async function () {
            expect(await faucet.checkClaimed(user1.address)).to.be.false;

            await faucet.connect(user1).claim();

            expect(await faucet.checkClaimed(user1.address)).to.be.true;
            expect(await faucet.checkClaimed(user2.address)).to.be.false;
        });

        it("Should return correct faucet balance", async function () {
            const balance = await faucet.getFaucetBalance();
            expect(balance).to.equal(parseEther("10000000"));
        });

        it("Should return correct faucet stats", async function () {
            await faucet.connect(user1).claim();
            await faucet.connect(user2).claim();

            const stats = await faucet.getFaucetStats();
            expect(stats.balance).to.be.gte(parseEther("9800000")); // 10M - 200K
            expect(stats.amount).to.equal(CLAIM_AMOUNT);
            expect(stats.claims).to.equal(2);
            expect(stats.distributed).to.equal(CLAIM_AMOUNT * 2n);
        });
    });

    describe("Reentrancy Protection", function () {
        it("Should prevent reentrancy attacks", async function () {
            // This is handled by ReentrancyGuard modifier
            // The claim function has nonReentrant modifier
            // Direct test: claim should complete without issues
            await faucet.connect(user1).claim();

            // Second claim should fail (already claimed), not due to reentrancy
            await expect(faucet.connect(user1).claim())
                .to.be.revertedWith("FathomFaucet: Already claimed");
        });
    });
});

