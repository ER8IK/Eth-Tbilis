// SPDX-License-Identifier: BUSL-1.1
pragma solidity ^0.8.20;

import {GluedToolsERC20} from "../lib/glue-expansions-pack/contracts/base/GluedToolsERC20.sol";

contract SimpleGlueSwap is GluedToolsERC20 {
    address public immutable OUR_TOKEN;
    address public treasury;
    uint256 public constant TREASURY_FEE = 5e16; // 5% в казну
    uint256 public constant GLUE_FEE = 1e16; // 1% в Glue
    
    mapping(address => bool) public allowedTokens;
    
    event Swapped(
        address indexed user,
        address tokenIn,
        uint256 amountIn,
        uint256 amountOut
    );
    
    event TreasuryUpdated(address newTreasury);
    
    constructor(address _ourToken, address _treasury) {
        OUR_TOKEN = _ourToken;
        treasury = _treasury;
        
        // Разрешаем популярные тестовые токены (обнови адреса)
        allowedTokens[0x7b79995e5f793A07Bc00c21412e50Ecae098E7f9]; // Sepolia WETH
        allowedTokens[0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238]; // Sepolia USDC
        allowedTokens[0x94a9D9AC8a22534E3FaCa9F4e7F2E2cf85d5E4C8]; // Sepolia USDT
    }
    
    function addAllowedToken(address token) external onlyOwner {
        allowedTokens[token] = true;
    }
    
    function removeAllowedToken(address token) external onlyOwner {
        allowedTokens[token] = false;
    }
    
    function setTreasury(address _treasury) external onlyOwner {
        treasury = _treasury;
        emit TreasuryUpdated(_treasury);
    }
    
    /**
     * @dev Получить курс обмена
     * @param tokenIn Токен для обмена
     * @param amountIn Количество токена
     * @return amountOut Сколько получит пользователь
     */
    function getQuote(address tokenIn, uint256 amountIn) 
        public 
        view 
        returns (uint256 amountOut) 
    {
        require(allowedTokens[tokenIn], "Token not allowed");
        
        // Базовая логика: 1:1 с учетом комиссий
        uint256 amountAfterFees = _calculateAfterFees(amountIn);
        
        // Конвертируем с учетом разницы decimals
        amountOut = _adjustDecimals(amountAfterFees, tokenIn, OUR_TOKEN);
        
        // Проверяем, что хватает ликвидности
        uint256 ourBalance = _balanceOfAsset(OUR_TOKEN, address(this));
        require(ourBalance >= amountOut, "Not enough liquidity");
        
        return amountOut;
    }
    
    /**
     * @dev Основная функция обмена
     * @param tokenIn Токен для обмена
     * @param amountIn Количество токена
     * @return amountOut Сколько получил пользователь
     */
    function swap(address tokenIn, uint256 amountIn) 
        external 
        nnrtnt 
        returns (uint256 amountOut) 
    {
        require(allowedTokens[tokenIn], "Token not allowed");
        require(amountIn > 0, "Amount must be > 0");
        
        // Инициализируем Glue для обоих токенов
        _tryInitializeGlue(tokenIn);
        _tryInitializeGlue(OUR_TOKEN);
        
        // Получаем токены от пользователя
        uint256 received = _transferFromAsset(
            tokenIn,
            msg.sender,
            address(this),
            amountIn
        );
        
        require(received > 0, "No tokens received");
        
        // Вычисляем выходное количество
        uint256 amountAfterFees = _calculateAfterFees(received);
        amountOut = _adjustDecimals(amountAfterFees, tokenIn, OUR_TOKEN);
        
        // Проверяем ликвидность
        uint256 ourBalance = _balanceOfAsset(OUR_TOKEN, address(this));
        require(ourBalance >= amountOut, "Not enough liquidity");
        
        // Распределяем комиссии
        _distributeFees(tokenIn, received);
        
        // Отправляем наш токен пользователю
        _transferAsset(
            OUR_TOKEN,
            msg.sender,
            amountOut
        );
        
        emit Swapped(msg.sender, tokenIn, received, amountOut);
        
        return amountOut;
    }
    
    /**
     * @dev Добавить ликвидность (только владелец)
     * @param amount Количество OUR_TOKEN для добавления
     */
    function addLiquidity(uint256 amount) external onlyOwner {
        _transferFromAsset(
            OUR_TOKEN,
            msg.sender,
            address(this),
            amount
        );
    }
    
    /**
     * @dev Убрать ликвидность (только владелец)
     * @param amount Количество OUR_TOKEN для вывода
     */
    function removeLiquidity(uint256 amount) external onlyOwner {
        require(
            _balanceOfAsset(OUR_TOKEN, address(this)) >= amount,
            "Not enough balance"
        );
        
        _transferAsset(
            OUR_TOKEN,
            msg.sender,
            amount
        );
    }
    
    /**
     * @dev Вывести комиссии из казны
     * @param token Токен для вывода
     */
    function withdrawFees(address token) external onlyOwner {
        uint256 balance = _balanceOfAsset(token, address(this));
        
        if (balance > 0) {
            _transferAsset(
                token,
                treasury,
                balance
            );
        }
    }
    
    /**
     * @dev Посмотреть балансы
     * @param tokens Массив токенов для проверки
     */
    function getBalances(address[] calldata tokens) 
        external 
        view 
        returns (uint256[] memory balances) 
    {
        balances = new uint256[](tokens.length);
        
        for (uint256 i = 0; i < tokens.length; i++) {
            balances[i] = _balanceOfAsset(tokens[i], address(this));
        }
    }
    
    // Внутренние функции
    
    function _calculateAfterFees(uint256 amount) 
        internal 
        pure 
        returns (uint256) 
    {
        // Вычитаем общую комиссию (6%)
        uint256 totalFee = _md512(amount, TREASURY_FEE + GLUE_FEE, PRECISION);
        return amount - totalFee;
    }
    
    function _distributeFees(address tokenIn, uint256 amount) internal {
        // Комиссия в казну (5%)
        uint256 treasuryFee = _md512(amount, TREASURY_FEE, PRECISION);
        
        if (treasuryFee > 0) {
            // Оставляем в контракте (выведем позже через withdrawFees)
            // Или сразу отправляем в казну:
            // _transferAsset(tokenIn, treasury, treasuryFee, new uint256[](0), true);
        }
        
        // Комиссия в Glue (1%)
        uint256 glueFee = _md512(amount, GLUE_FEE, PRECISION);
        
        if (glueFee > 0) {
            // Находим или создаем Glue для токена
            address glue = _tryInitializeGlue(tokenIn);
            
            if (glue != address(0)) {
                // Отправляем комиссию в Glue как коллатерал
                _transferAsset(
                    tokenIn,
                    glue,
                    glueFee
                );
                
                // Теперь у токена есть больше коллатерала!
                // Держатели могут сжечь токены и получить свою долю
            }
        }
    }
    
    // Модификатор onlyOwner
    modifier onlyOwner() {
        require(msg.sender == treasury, "Only treasury");
        _;
    }
}