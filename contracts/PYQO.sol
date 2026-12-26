// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts@5.4.0/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts@5.4.0/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts@5.4.0/utils/ReentrancyGuard.sol";

/// @notice PYQO hackathon testnet MVP. Each wallet controls its own USDC balance.
contract PYQO is ReentrancyGuard {
    using SafeERC20 for IERC20;

    IERC20 public immutable usdc;
    uint256 public constant MAX_PAYMENTS = 20;
    uint256 public constant MAX_APPROVAL_LIFETIME = 1 days;
    uint256 public totalLiabilities;

    enum OrderKind { Shopping, InvestmentDemo, QRPayment }
    enum OrderStatus { None, Approved, Executed, Cancelled }

    struct KeyPolicy {
        address agent;
        uint256 maxPerOrder;
        uint256 maxPerDay;
        uint256 revision;
        bool paused;
    }

    struct DailyUsage {
        uint256 day;
        uint256 spent;
    }

    struct Order {
        bytes32 paymentHash;
        uint256 total;
        uint256 deadline;
        uint256 policyRevision;
        OrderKind kind;
        OrderStatus status;
    }

    mapping(address => uint256) public balances;
    mapping(address => KeyPolicy) public keys;
    mapping(address => DailyUsage) public dailyUsage;
    mapping(address => mapping(address => bool)) public allowedMerchants;
    mapping(address => mapping(bytes32 => Order)) public orders;

    event Deposited(address indexed user, uint256 amount);
    event Withdrawn(address indexed user, uint256 amount);
    event KeyConfigured(address indexed user, address indexed agent,
        uint256 maxPerOrder, uint256 maxPerDay, uint256 revision);
    event KeyPaused(address indexed user, bool paused, uint256 revision);
    event KeyRevoked(address indexed user, uint256 revision);
    event MerchantUpdated(address indexed user, address indexed merchant,
        bool allowed, uint256 revision);
    event OrderApproved(address indexed user, bytes32 indexed orderId,
        OrderKind kind, bytes32 paymentHash, uint256 total, uint256 deadline);
    event OrderCancelled(address indexed user, bytes32 indexed orderId);
    event PaymentSent(address indexed user, bytes32 indexed orderId,
        address indexed recipient, uint256 amount);
    event OrderExecuted(address indexed user, bytes32 indexed orderId,
        address indexed executor, OrderKind kind, uint256 total);

    constructor(address usdcAddress) {
        require(usdcAddress.code.length > 0, "Invalid token contract");
        usdc = IERC20(usdcAddress);
    }

    // ----- User wallet -----

    /// @param amount USDC base units (1 USDC = 1_000_000).
    function deposit(uint256 amount) external nonReentrant {
        require(amount > 0, "Zero amount");
        uint256 beforeBalance = usdc.balanceOf(address(this));
        usdc.safeTransferFrom(msg.sender, address(this), amount);
        require(usdc.balanceOf(address(this)) - beforeBalance == amount,
            "Unexpected token amount");
        balances[msg.sender] += amount;
        totalLiabilities += amount;
        emit Deposited(msg.sender, amount);
    }

    /// @notice Withdraw only your own escrowed USDC, even if your key is paused.
    function withdraw(uint256 amount) external nonReentrant {
        require(amount > 0, "Zero amount");
        _debit(msg.sender, amount);
        usdc.safeTransfer(msg.sender, amount);
        emit Withdrawn(msg.sender, amount);
    }

    // ----- PYQO Key -----

    /// @notice Configure one agent and caps; preserves the existing pause state.
    /// Changing any setting invalidates previously approved, unexecuted orders.
    function configureKey(address agent, uint256 maxPerOrder, uint256 maxPerDay)
        external
    {
        require(agent != address(0) && agent != address(this)
            && agent != msg.sender, "Invalid agent");
        require(maxPerOrder > 0 && maxPerDay >= maxPerOrder, "Invalid limits");
        KeyPolicy storage key = keys[msg.sender];
        key.agent = agent;
        key.maxPerOrder = maxPerOrder;
        key.maxPerDay = maxPerDay;
        key.revision += 1;
        emit KeyConfigured(msg.sender, agent, maxPerOrder, maxPerDay, key.revision);
    }

    function setMerchantAllowed(address merchant, bool allowed) external {
        require(merchant != address(0) && merchant != address(this), "Invalid merchant");
        if (allowedMerchants[msg.sender][merchant] == allowed) return;
        allowedMerchants[msg.sender][merchant] = allowed;
        KeyPolicy storage key = keys[msg.sender];
        key.revision += 1;
        emit MerchantUpdated(msg.sender, merchant, allowed, key.revision);
    }

    function setPaused(bool paused) external {
        KeyPolicy storage key = keys[msg.sender];
        if (!paused) require(key.agent != address(0), "Configure agent first");
        if (key.paused == paused) return;
        key.paused = paused;
        key.revision += 1;
        emit KeyPaused(msg.sender, paused, key.revision);
    }

    function revokeKey() external {
        KeyPolicy storage key = keys[msg.sender];
        key.agent = address(0);
        key.paused = true;
        key.revision += 1;
        emit KeyRevoked(msg.sender, key.revision);
    }

    function remainingDailyLimit(address user) public view returns (uint256) {
        KeyPolicy storage key = keys[user];
        if (key.paused || key.agent == address(0)) return 0;
        uint256 spent = _spentToday(user);
        return spent >= key.maxPerDay ? 0 : key.maxPerDay - spent;
    }

    // ----- Agent-assisted orders -----

    /// @notice The wallet owner approves exact recipients and amounts on-chain.
    /// Approval does not reserve funds. An order ID is single-use per owner.
    function approveOrder(
        bytes32 orderId,
        OrderKind kind,
        address[] calldata recipients,
        uint256[] calldata amounts,
        uint256 deadline
    ) external {
        _checkNewOrder(msg.sender, orderId);
        require(deadline > block.timestamp
            && deadline <= block.timestamp + MAX_APPROVAL_LIFETIME, "Invalid deadline");
        uint256 total = _validatePayments(recipients, amounts);
        _checkKey(msg.sender, recipients, total);
        bytes32 digest = keccak256(abi.encode(recipients, amounts));
        orders[msg.sender][orderId] = Order({
            paymentHash: digest,
            total: total,
            deadline: deadline,
            policyRevision: keys[msg.sender].revision,
            kind: kind,
            status: OrderStatus.Approved
        });
        emit OrderApproved(msg.sender, orderId, kind, digest, total, deadline);
    }

    function cancelOrder(bytes32 orderId) external {
        Order storage order = orders[msg.sender][orderId];
        require(order.status == OrderStatus.Approved, "Not approved");
        order.status = OrderStatus.Cancelled;
        emit OrderCancelled(msg.sender, orderId);
    }

    /// @notice The assigned agent OR the wallet owner can execute an exact approval.
    /// Every transfer succeeds or the entire batch reverts.
    function executeOrder(
        address user,
        bytes32 orderId,
        address[] calldata recipients,
        uint256[] calldata amounts
    ) external nonReentrant {
        KeyPolicy storage key = keys[user];
        require(msg.sender == user || msg.sender == key.agent, "Unauthorized");
        Order storage order = orders[user][orderId];
        require(order.status == OrderStatus.Approved, "Not approved");
        require(block.timestamp <= order.deadline, "Order expired");
        require(order.policyRevision == key.revision, "Policy changed");
        require(keccak256(abi.encode(recipients, amounts)) == order.paymentHash,
            "Payment mismatch");
        _checkKey(user, recipients, order.total);
        order.status = OrderStatus.Executed;
        _recordSpend(user, order.total);
        _debit(user, order.total);
        _sendPayments(user, orderId, recipients, amounts);
        emit OrderExecuted(user, orderId, msg.sender, order.kind, order.total);
    }

    // ----- Manual QR / direct payments -----

    /// @notice Owner-only payments from their own balance, with no agent authority.
    /// Manual payments deliberately bypass agent caps, allowlist and pause.
    function payDirect(
        bytes32 orderId,
        OrderKind kind,
        address[] calldata recipients,
        uint256[] calldata amounts
    ) external nonReentrant {
        _checkNewOrder(msg.sender, orderId);
        uint256 total = _validatePayments(recipients, amounts);
        orders[msg.sender][orderId] = Order({
            paymentHash: keccak256(abi.encode(recipients, amounts)),
            total: total,
            deadline: 0,
            policyRevision: 0,
            kind: kind,
            status: OrderStatus.Executed
        });
        _debit(msg.sender, total);
        _sendPayments(msg.sender, orderId, recipients, amounts);
        emit OrderExecuted(msg.sender, orderId, msg.sender, kind, total);
    }

    // ----- Internal helpers -----

    function _checkNewOrder(address user, bytes32 orderId) private view {
        require(orderId != bytes32(0), "Invalid order ID");
        require(orders[user][orderId].status == OrderStatus.None, "Order ID used");
    }

    function _validatePayments(address[] calldata recipients, uint256[] calldata amounts)
        private view returns (uint256 total)
    {
        require(recipients.length > 0 && recipients.length <= MAX_PAYMENTS
            && recipients.length == amounts.length, "Invalid payment batch");
        for (uint256 i = 0; i < recipients.length; ++i) {
            require(recipients[i] != address(0) && recipients[i] != address(this),
                "Invalid recipient");
            require(amounts[i] > 0, "Zero payment");
            total += amounts[i];
        }
    }

    function _checkKey(address user, address[] calldata recipients, uint256 total)
        private view
    {
        KeyPolicy storage key = keys[user];
        require(key.agent != address(0) && !key.paused, "Key disabled");
        require(total <= key.maxPerOrder, "Order limit exceeded");
        require(total <= remainingDailyLimit(user), "Daily limit exceeded");
        require(total <= balances[user], "Insufficient balance");
        for (uint256 i = 0; i < recipients.length; ++i) {
            require(allowedMerchants[user][recipients[i]], "Merchant not allowed");
        }
    }

    function _spentToday(address user) private view returns (uint256) {
        DailyUsage storage usage = dailyUsage[user];
        return usage.day == block.timestamp / 1 days ? usage.spent : 0;
    }

    function _recordSpend(address user, uint256 amount) private {
        uint256 day = block.timestamp / 1 days;
        DailyUsage storage usage = dailyUsage[user];
        if (usage.day != day) {
            usage.day = day;
            usage.spent = 0;
        }
        usage.spent += amount;
    }

    function _debit(address user, uint256 amount) private {
        require(balances[user] >= amount, "Insufficient balance");
        balances[user] -= amount;
        totalLiabilities -= amount;
    }

    function _sendPayments(address user, bytes32 orderId,
        address[] calldata recipients, uint256[] calldata amounts) private
    {
        for (uint256 i = 0; i < recipients.length; ++i) {
            usdc.safeTransfer(recipients[i], amounts[i]);
            emit PaymentSent(user, orderId, recipients[i], amounts[i]);
        }
    }
}
