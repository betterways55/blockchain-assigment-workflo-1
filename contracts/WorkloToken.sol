// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

// Betterways55: this is the worklo task reward token da
contract WorkloToken is ERC20, Ownable {
    // Betterways55: one completed task gets 10 WLO reward da
    uint256 public constant REWARD_AMOUNT = 10 * 10 ** 18;

    // Betterways55: keep track of total supply bro
    uint256 public totalMinted;

    event TaskRewarded(address indexed to, uint256 amount, string taskId);

    constructor(
        address initialOwner
    ) ERC20("WorkloToken", "WLO") Ownable(initialOwner) {
        // Betterways55: mint 1000 tokens right at deploy time itself
        _mint(initialOwner, 1000 * 10 ** 18);
        totalMinted = 1000 * 10 ** 18;
    }

    // Betterways55: only owner can call this da
    function mint(address to, uint256 amount) external onlyOwner {
        _mint(to, amount);
        totalMinted += amount;
    }
}
