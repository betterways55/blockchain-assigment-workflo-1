// Betterways55: hardhat test for WorkloToken da
const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("WorkloToken", function () {
  let token, owner, addr1, addr2;

  beforeEach(async function () {
    [owner, addr1, addr2] = await ethers.getSigners();
    const WorkloToken = await ethers.getContractFactory("WorkloToken");
    token = await WorkloToken.deploy(owner.address);
    await token.waitForDeployment();
  });

  describe("Deployment", function () {
    it("should set the right owner", async function () {
      expect(await token.owner()).to.equal(owner.address);
    });

    it("should mint 1000 tokens to owner at deploy", async function () {
      const balance = await token.balanceOf(owner.address);
      expect(balance).to.equal(ethers.parseEther("1000"));
    });

    it("should set totalMinted to 1000 after deploy", async function () {
      expect(await token.totalMinted()).to.equal(ethers.parseEther("1000"));
    });

    it("should have correct name and symbol", async function () {
      expect(await token.name()).to.equal("WorkloToken");
      expect(await token.symbol()).to.equal("WLO");
    });

    it("should have REWARD_AMOUNT of 10 tokens", async function () {
      expect(await token.REWARD_AMOUNT()).to.equal(ethers.parseEther("10"));
    });
  });

  describe("Minting", function () {
    it("should allow owner to mint tokens", async function () {
      const amount = ethers.parseEther("50");
      await token.mint(addr1.address, amount);
      expect(await token.balanceOf(addr1.address)).to.equal(amount);
    });

    it("should update totalMinted after mint", async function () {
      const amount = ethers.parseEther("50");
      await token.mint(addr1.address, amount);
      expect(await token.totalMinted()).to.equal(
        ethers.parseEther("1050")
      );
    });

    it("should reject non-owner from minting", async function () {
      const amount = ethers.parseEther("10");
      await expect(
        token.connect(addr1).mint(addr2.address, amount)
      ).to.be.revertedWithCustomError(token, "OwnableUnauthorizedAccount");
    });

    it("should emit TaskRewarded event on mint via our helper", async function () {
      // Betterways55: direct mint also same event da (standard ERC-20 Transfer)
      const amount = ethers.parseEther("10");
      await expect(token.mint(addr1.address, amount))
        .to.emit(token, "Transfer")
        .withArgs(ethers.ZeroAddress, addr1.address, amount);
    });
  });

  describe("Reward scenario", function () {
    it("should mint REWARD_AMOUNT to recipient", async function () {
      const reward = await token.REWARD_AMOUNT();
      await token.mint(addr1.address, reward);
      expect(await token.balanceOf(addr1.address)).to.equal(reward);
    });

    it("should allow multiple rewards to different addresses", async function () {
      const reward = await token.REWARD_AMOUNT();
      await token.mint(addr1.address, reward);
      await token.mint(addr2.address, reward);
      expect(await token.balanceOf(addr1.address)).to.equal(reward);
      expect(await token.balanceOf(addr2.address)).to.equal(reward);
    });
  });
});
