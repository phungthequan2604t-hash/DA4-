// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

interface IERC20Minimal {
    function transferFrom(address from, address to, uint256 amount) external returns (bool);
    function transfer(address to, uint256 amount) external returns (bool);
}

/**
 * @title DA4TutorPayment
 * @notice Hop dong thanh toan cho he thong TutorBooking DA4.
 * Chi luu ma don hang, dia chi vi, token va so tien. Khong luu thong tin ca nhan nhay cam.
 */
contract DA4TutorPayment {
    struct OrderRecord {
        string orderId;
        address payer;
        address token;
        uint256 amount;
        uint256 paidAt;
        bool paid;
        bool refunded;
    }

    address public owner;
    address public treasury;
    mapping(address => bool) public supportedTokens;
    mapping(bytes32 => OrderRecord) private _orders;

    event TokenSupportUpdated(address indexed token, bool supported);
    event TreasuryUpdated(address indexed oldTreasury, address indexed newTreasury);
    event OrderPaid(
        bytes32 indexed orderKey,
        string orderId,
        address indexed payer,
        address indexed token,
        uint256 amount,
        uint256 timestamp
    );
    event OrderRefunded(
        bytes32 indexed orderKey,
        string orderId,
        address indexed recipient,
        address indexed token,
        uint256 amount,
        uint256 timestamp
    );

    modifier onlyOwner() {
        require(msg.sender == owner, "Only owner");
        _;
    }

    constructor(address _treasury, address _initialToken) {
        require(_treasury != address(0), "Invalid treasury");
        owner = msg.sender;
        treasury = _treasury;
        if (_initialToken != address(0)) {
            supportedTokens[_initialToken] = true;
            emit TokenSupportUpdated(_initialToken, true);
        }
    }

    function setSupportedToken(address token, bool supported) external onlyOwner {
        require(token != address(0), "Invalid token");
        supportedTokens[token] = supported;
        emit TokenSupportUpdated(token, supported);
    }

    function setTreasury(address newTreasury) external onlyOwner {
        require(newTreasury != address(0), "Invalid treasury");
        address old = treasury;
        treasury = newTreasury;
        emit TreasuryUpdated(old, newTreasury);
    }

    function getOrderKey(string calldata orderId) public pure returns (bytes32) {
        return keccak256(bytes(orderId));
    }

    function getOrder(string calldata orderId)
        external
        view
        returns (
            address payer,
            address token,
            uint256 amount,
            uint256 paidAt,
            bool paid,
            bool refunded
        )
    {
        OrderRecord storage rec = _orders[keccak256(bytes(orderId))];
        return (rec.payer, rec.token, rec.amount, rec.paidAt, rec.paid, rec.refunded);
    }

    function payOrder(string calldata orderId, address token, uint256 amount) external {
        require(bytes(orderId).length > 0, "Order ID required");
        require(supportedTokens[token], "Unsupported token");
        require(amount > 0, "Amount must be positive");

        bytes32 key = keccak256(bytes(orderId));
        OrderRecord storage rec = _orders[key];
        require(!rec.paid, "Order already paid");

        rec.orderId = orderId;
        rec.payer = msg.sender;
        rec.token = token;
        rec.amount = amount;
        rec.paidAt = block.timestamp;
        rec.paid = true;
        rec.refunded = false;

        bool ok = IERC20Minimal(token).transferFrom(msg.sender, treasury, amount);
        require(ok, "Token transfer failed");

        emit OrderPaid(key, orderId, msg.sender, token, amount, block.timestamp);
    }

    function recordRefund(string calldata orderId) external onlyOwner {
        bytes32 key = keccak256(bytes(orderId));
        OrderRecord storage rec = _orders[key];
        require(rec.paid, "Order not paid");
        require(!rec.refunded, "Order already refunded");
        rec.refunded = true;
        emit OrderRefunded(key, orderId, rec.payer, rec.token, rec.amount, block.timestamp);
    }
}
