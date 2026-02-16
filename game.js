// ==================== CONSTANTS ====================
const BOARD_SIZE = 10;
const PLAYER_WHITE = 'white';
const PLAYER_BLACK = 'black';
const PIECE_NORMAL = 'normal';
const PIECE_KING = 'king';
const AI_DEPTH = 4;

// ==================== GAME STATE ====================
class GameState {
    constructor() {
        this.board = this.initializeBoard();
        this.currentPlayer = PLAYER_WHITE;
        this.selectedPiece = null;
        this.possibleMoves = [];
        this.mandatoryCaptures = [];
        this.whitePieces = 20;
        this.blackPieces = 20;
        this.whiteCaptured = 0;
        this.blackCaptured = 0;
        this.moveHistory = [];
        this.gameOver = false;
        this.winner = null;
    }

    initializeBoard() {
        const board = Array(BOARD_SIZE).fill(null).map(() => Array(BOARD_SIZE).fill(null));
        
        // Place white pieces (bottom 4 rows, only on dark squares)
        for (let row = 0; row < 4; row++) {
            for (let col = 0; col < BOARD_SIZE; col++) {
                if ((row + col) % 2 === 1) {
                    board[row][col] = { player: PLAYER_WHITE, type: PIECE_NORMAL };
                }
            }
        }
        
        // Place black pieces (top 4 rows, only on dark squares)
        for (let row = 6; row < BOARD_SIZE; row++) {
            for (let col = 0; col < BOARD_SIZE; col++) {
                if ((row + col) % 2 === 1) {
                    board[row][col] = { player: PLAYER_BLACK, type: PIECE_NORMAL };
                }
            }
        }
        
        return board;
    }

    getPiece(row, col) {
        if (row < 0 || row >= BOARD_SIZE || col < 0 || col >= BOARD_SIZE) {
            return null;
        }
        return this.board[row][col];
    }

    setPiece(row, col, piece) {
        this.board[row][col] = piece;
    }

    isValidPosition(row, col) {
        return row >= 0 && row < BOARD_SIZE && col >= 0 && col < BOARD_SIZE;
    }

    switchPlayer() {
        this.currentPlayer = this.currentPlayer === PLAYER_WHITE ? PLAYER_BLACK : PLAYER_WHITE;
    }

    clone() {
        const cloned = new GameState();
        cloned.board = this.board.map(row => row.map(cell => cell ? { ...cell } : null));
        cloned.currentPlayer = this.currentPlayer;
        cloned.whitePieces = this.whitePieces;
        cloned.blackPieces = this.blackPieces;
        cloned.whiteCaptured = this.whiteCaptured;
        cloned.blackCaptured = this.blackCaptured;
        cloned.gameOver = this.gameOver;
        cloned.winner = this.winner;
        return cloned;
    }
}

// ==================== MOVE LOGIC ====================
class MoveCalculator {
    static getSimpleMoves(gameState, row, col) {
        const piece = gameState.getPiece(row, col);
        if (!piece) return [];

        const moves = [];
        const directions = this.getDirections(piece);

        for (const [dr, dc] of directions) {
            if (piece.type === PIECE_KING) {
                // Kings can move multiple squares
                let distance = 1;
                while (true) {
                    const newRow = row + dr * distance;
                    const newCol = col + dc * distance;
                    
                    if (!gameState.isValidPosition(newRow, newCol)) break;
                    
                    const targetPiece = gameState.getPiece(newRow, newCol);
                    if (targetPiece) break;
                    
                    moves.push({ row: newRow, col: newCol, captures: [] });
                    distance++;
                }
            } else {
                // Normal pieces move one square
                const newRow = row + dr;
                const newCol = col + dc;
                
                if (gameState.isValidPosition(newRow, newCol) && !gameState.getPiece(newRow, newCol)) {
                    moves.push({ row: newRow, col: newCol, captures: [] });
                }
            }
        }

        return moves;
    }

    static getCaptureMoves(gameState, row, col, capturedSoFar = []) {
        const piece = gameState.getPiece(row, col);
        if (!piece) return [];

        const captureMoves = [];
        const allDirections = [[-1, -1], [-1, 1], [1, -1], [1, 1]];

        for (const [dr, dc] of allDirections) {
            if (piece.type === PIECE_KING) {
                // Kings can capture from distance
                let distance = 1;
                let enemyFound = false;
                let enemyRow, enemyCol;

                while (true) {
                    const checkRow = row + dr * distance;
                    const checkCol = col + dc * distance;
                    
                    if (!gameState.isValidPosition(checkRow, checkCol)) break;
                    
                    const checkPiece = gameState.getPiece(checkRow, checkCol);
                    
                    if (checkPiece) {
                        if (!enemyFound && checkPiece.player !== piece.player) {
                            const captureKey = `${checkRow},${checkCol}`;
                            if (!capturedSoFar.includes(captureKey)) {
                                enemyFound = true;
                                enemyRow = checkRow;
                                enemyCol = checkCol;
                                distance++;
                                continue;
                            }
                        }
                        break;
                    }
                    
                    if (enemyFound) {
                        const landRow = checkRow;
                        const landCol = checkCol;
                        const newCaptured = [...capturedSoFar, `${enemyRow},${enemyCol}`];
                        
                        // Simulate the capture
                        const tempState = gameState.clone();
                        tempState.setPiece(row, col, null);
                        tempState.setPiece(enemyRow, enemyCol, null);
                        tempState.setPiece(landRow, landCol, piece);
                        
                        // Check for additional captures
                        const furtherCaptures = this.getCaptureMoves(tempState, landRow, landCol, newCaptured);
                        
                        if (furtherCaptures.length > 0) {
                            captureMoves.push(...furtherCaptures);
                        } else {
                            captureMoves.push({
                                row: landRow,
                                col: landCol,
                                captures: newCaptured
                            });
                        }
                    }
                    
                    distance++;
                }
            } else {
                // Normal pieces capture one square away
                const enemyRow = row + dr;
                const enemyCol = col + dc;
                const landRow = row + dr * 2;
                const landCol = col + dc * 2;
                
                if (!gameState.isValidPosition(landRow, landCol)) continue;
                
                const enemyPiece = gameState.getPiece(enemyRow, enemyCol);
                const landPiece = gameState.getPiece(landRow, landCol);
                
                if (enemyPiece && enemyPiece.player !== piece.player && !landPiece) {
                    const captureKey = `${enemyRow},${enemyCol}`;
                    if (!capturedSoFar.includes(captureKey)) {
                        const newCaptured = [...capturedSoFar, captureKey];
                        
                        // Simulate the capture
                        const tempState = gameState.clone();
                        tempState.setPiece(row, col, null);
                        tempState.setPiece(enemyRow, enemyCol, null);
                        const movedPiece = { ...piece };
                        
                        // Check for promotion
                        if (movedPiece.player === PLAYER_WHITE && landRow === BOARD_SIZE - 1) {
                            movedPiece.type = PIECE_KING;
                        } else if (movedPiece.player === PLAYER_BLACK && landRow === 0) {
                            movedPiece.type = PIECE_KING;
                        }
                        
                        tempState.setPiece(landRow, landCol, movedPiece);
                        
                        // Check for additional captures
                        const furtherCaptures = this.getCaptureMoves(tempState, landRow, landCol, newCaptured);
                        
                        if (furtherCaptures.length > 0) {
                            captureMoves.push(...furtherCaptures);
                        } else {
                            captureMoves.push({
                                row: landRow,
                                col: landCol,
                                captures: newCaptured
                            });
                        }
                    }
                }
            }
        }

        return captureMoves;
    }

    static getDirections(piece) {
        if (piece.type === PIECE_KING) {
            return [[-1, -1], [-1, 1], [1, -1], [1, 1]];
        }
        
        if (piece.player === PLAYER_WHITE) {
            return [[1, -1], [1, 1]]; // Move down
        } else {
            return [[-1, -1], [-1, 1]]; // Move up
        }
    }

    static getAllCaptureMoves(gameState, player) {
        const captures = [];
        
        for (let row = 0; row < BOARD_SIZE; row++) {
            for (let col = 0; col < BOARD_SIZE; col++) {
                const piece = gameState.getPiece(row, col);
                if (piece && piece.player === player) {
                    const pieceMoves = this.getCaptureMoves(gameState, row, col);
                    if (pieceMoves.length > 0) {
                        captures.push({ row, col, moves: pieceMoves });
                    }
                }
            }
        }
        
        return captures;
    }

    static getAllSimpleMoves(gameState, player) {
        const moves = [];
        
        for (let row = 0; row < BOARD_SIZE; row++) {
            for (let col = 0; col < BOARD_SIZE; col++) {
                const piece = gameState.getPiece(row, col);
                if (piece && piece.player === player) {
                    const pieceMoves = this.getSimpleMoves(gameState, row, col);
                    if (pieceMoves.length > 0) {
                        moves.push({ row, col, moves: pieceMoves });
                    }
                }
            }
        }
        
        return moves;
    }

    static getMaxCaptures(captures) {
        if (captures.length === 0) return [];
        
        let maxLength = 0;
        captures.forEach(capture => {
            capture.moves.forEach(move => {
                if (move.captures.length > maxLength) {
                    maxLength = move.captures.length;
                }
            });
        });
        
        const maxCaptures = [];
        captures.forEach(capture => {
            const maxMoves = capture.moves.filter(move => move.captures.length === maxLength);
            if (maxMoves.length > 0) {
                maxCaptures.push({ row: capture.row, col: capture.col, moves: maxMoves });
            }
        });
        
        return maxCaptures;
    }
}

// ==================== AI LOGIC ====================
class AI {
    static evaluateBoard(gameState) {
        let score = 0;
        
        for (let row = 0; row < BOARD_SIZE; row++) {
            for (let col = 0; col < BOARD_SIZE; col++) {
                const piece = gameState.getPiece(row, col);
                if (!piece) continue;
                
                let pieceValue = piece.type === PIECE_KING ? 30 : 10;
                
                // Position bonus
                const centerDistance = Math.abs(row - 4.5) + Math.abs(col - 4.5);
                const positionBonus = (9 - centerDistance) * 0.5;
                
                // Advancement bonus for normal pieces
                let advancementBonus = 0;
                if (piece.type === PIECE_NORMAL) {
                    if (piece.player === PLAYER_BLACK) {
                        advancementBonus = (BOARD_SIZE - 1 - row) * 0.3;
                    } else {
                        advancementBonus = row * 0.3;
                    }
                }
                
                const totalValue = pieceValue + positionBonus + advancementBonus;
                
                if (piece.player === PLAYER_BLACK) {
                    score += totalValue;
                } else {
                    score -= totalValue;
                }
            }
        }
        
        return score;
    }

    static minimax(gameState, depth, alpha, beta, maximizingPlayer) {
        if (depth === 0 || gameState.gameOver) {
            return { score: this.evaluateBoard(gameState), move: null };
        }

        const player = maximizingPlayer ? PLAYER_BLACK : PLAYER_WHITE;
        const captures = MoveCalculator.getAllCaptureMoves(gameState, player);
        const hasMandatoryCaptures = captures.length > 0;
        
        let allMoves = [];
        
        if (hasMandatoryCaptures) {
            const maxCaptures = MoveCalculator.getMaxCaptures(captures);
            maxCaptures.forEach(capture => {
                capture.moves.forEach(move => {
                    allMoves.push({
                        fromRow: capture.row,
                        fromCol: capture.col,
                        toRow: move.row,
                        toCol: move.col,
                        captures: move.captures
                    });
                });
            });
        } else {
            const simpleMoves = MoveCalculator.getAllSimpleMoves(gameState, player);
            simpleMoves.forEach(pieceMove => {
                pieceMove.moves.forEach(move => {
                    allMoves.push({
                        fromRow: pieceMove.row,
                        fromCol: pieceMove.col,
                        toRow: move.row,
                        toCol: move.col,
                        captures: []
                    });
                });
            });
        }

        if (allMoves.length === 0) {
            return { score: maximizingPlayer ? -10000 : 10000, move: null };
        }

        if (maximizingPlayer) {
            let maxEval = -Infinity;
            let bestMove = null;
            
            for (const move of allMoves) {
                const newState = this.applyMove(gameState, move);
                const evaluation = this.minimax(newState, depth - 1, alpha, beta, false);
                
                if (evaluation.score > maxEval) {
                    maxEval = evaluation.score;
                    bestMove = move;
                }
                
                alpha = Math.max(alpha, evaluation.score);
                if (beta <= alpha) break;
            }
            
            return { score: maxEval, move: bestMove };
        } else {
            let minEval = Infinity;
            let bestMove = null;
            
            for (const move of allMoves) {
                const newState = this.applyMove(gameState, move);
                const evaluation = this.minimax(newState, depth - 1, alpha, beta, true);
                
                if (evaluation.score < minEval) {
                    minEval = evaluation.score;
                    bestMove = move;
                }
                
                beta = Math.min(beta, evaluation.score);
                if (beta <= alpha) break;
            }
            
            return { score: minEval, move: bestMove };
        }
    }

    static applyMove(gameState, move) {
        const newState = gameState.clone();
        const piece = newState.getPiece(move.fromRow, move.fromCol);
        
        newState.setPiece(move.fromRow, move.fromCol, null);
        
        // Remove captured pieces
        move.captures.forEach(captureKey => {
            const [row, col] = captureKey.split(',').map(Number);
            newState.setPiece(row, col, null);
        });
        
        // Check for promotion
        const movedPiece = { ...piece };
        if (movedPiece.type === PIECE_NORMAL) {
            if (movedPiece.player === PLAYER_WHITE && move.toRow === BOARD_SIZE - 1) {
                movedPiece.type = PIECE_KING;
            } else if (movedPiece.player === PLAYER_BLACK && move.toRow === 0) {
                movedPiece.type = PIECE_KING;
            }
        }
        
        newState.setPiece(move.toRow, move.toCol, movedPiece);
        newState.switchPlayer();
        
        return newState;
    }

    static getBestMove(gameState) {
        const result = this.minimax(gameState, AI_DEPTH, -Infinity, Infinity, true);
        return result.move;
    }
}

// ==================== GAME CONTROLLER ====================
class Game {
    constructor() {
        this.state = new GameState();
        this.boardElement = document.getElementById('board');
        this.initializeUI();
        this.renderBoard();
        this.updateUI();
    }

    initializeUI() {
        document.getElementById('new-game-btn').addEventListener('click', () => this.newGame());
        document.getElementById('modal-new-game-btn').addEventListener('click', () => this.newGame());
        document.getElementById('hint-btn').addEventListener('click', () => this.showHint());
    }

    newGame() {
        this.state = new GameState();
        document.getElementById('game-over-modal').classList.add('hidden');
        this.renderBoard();
        this.updateUI();
    }

    renderBoard() {
        this.boardElement.innerHTML = '';
        
        for (let row = 0; row < BOARD_SIZE; row++) {
            for (let col = 0; col < BOARD_SIZE; col++) {
                const cell = document.createElement('div');
                cell.className = 'cell';
                cell.classList.add((row + col) % 2 === 0 ? 'light' : 'dark');
                cell.dataset.row = row;
                cell.dataset.col = col;
                
                const piece = this.state.getPiece(row, col);
                if (piece) {
                    const pieceElement = document.createElement('div');
                    pieceElement.className = `piece ${piece.player}`;
                    if (piece.type === PIECE_KING) {
                        pieceElement.classList.add('king');
                    }
                    cell.appendChild(pieceElement);
                }
                
                cell.addEventListener('click', () => this.handleCellClick(row, col));
                this.boardElement.appendChild(cell);
            }
        }
    }

    handleCellClick(row, col) {
        if (this.state.gameOver || this.state.currentPlayer !== PLAYER_WHITE) return;

        const piece = this.state.getPiece(row, col);
        
        // Check if clicking on a possible move
        const possibleMove = this.state.possibleMoves.find(m => m.row === row && m.col === col);
        if (possibleMove && this.state.selectedPiece) {
            this.executeMove(this.state.selectedPiece.row, this.state.selectedPiece.col, row, col, possibleMove.captures);
            return;
        }
        
        // Select a piece
        if (piece && piece.player === PLAYER_WHITE) {
            this.selectPiece(row, col);
        } else {
            this.deselectPiece();
        }
    }

    selectPiece(row, col) {
        this.state.selectedPiece = { row, col };
        
        // Calculate possible moves
        const captures = MoveCalculator.getCaptureMoves(this.state, row, col);
        
        if (this.state.mandatoryCaptures.length > 0) {
            // Check if this piece has mandatory captures
            const hasMandatoryCapture = this.state.mandatoryCaptures.some(
                mc => mc.row === row && mc.col === col
            );
            
            if (hasMandatoryCapture) {
                const maxCaptures = MoveCalculator.getMaxCaptures([{ row, col, moves: captures }]);
                this.state.possibleMoves = maxCaptures.length > 0 ? maxCaptures[0].moves : [];
            } else {
                this.state.possibleMoves = [];
            }
        } else if (captures.length > 0) {
            this.state.possibleMoves = captures;
        } else {
            this.state.possibleMoves = MoveCalculator.getSimpleMoves(this.state, row, col);
        }
        
        this.renderBoard();
        this.highlightSelection();
    }

    deselectPiece() {
        this.state.selectedPiece = null;
        this.state.possibleMoves = [];
        this.renderBoard();
    }

    highlightSelection() {
        if (!this.state.selectedPiece) return;
        
        const { row, col } = this.state.selectedPiece;
        const cell = this.boardElement.children[row * BOARD_SIZE + col];
        cell.classList.add('selected');
        
        this.state.possibleMoves.forEach(move => {
            const targetCell = this.boardElement.children[move.row * BOARD_SIZE + move.col];
            if (move.captures.length > 0) {
                targetCell.classList.add('possible-capture');
            } else {
                targetCell.classList.add('possible-move');
            }
        });
    }

    async executeMove(fromRow, fromCol, toRow, toCol, captures) {
        const piece = this.state.getPiece(fromRow, fromCol);
        
        // Animate the move
        const fromCell = this.boardElement.children[fromRow * BOARD_SIZE + fromCol];
        const toCell = this.boardElement.children[toRow * BOARD_SIZE + toCol];
        const pieceElement = fromCell.querySelector('.piece');
        
        if (pieceElement) {
            pieceElement.classList.add(captures.length > 0 ? 'capturing' : 'animating');
        }
        
        await this.sleep(captures.length > 0 ? 600 : 500);
        
        // Execute the move
        this.state.setPiece(fromRow, fromCol, null);
        
        // Remove captured pieces
        captures.forEach(captureKey => {
            const [captureRow, captureCol] = captureKey.split(',').map(Number);
            const capturedPiece = this.state.getPiece(captureRow, captureCol);
            if (capturedPiece) {
                if (capturedPiece.player === PLAYER_WHITE) {
                    this.state.whitePieces--;
                    this.state.blackCaptured++;
                } else {
                    this.state.blackPieces--;
                    this.state.whiteCaptured++;
                }
            }
            this.state.setPiece(captureRow, captureCol, null);
        });
        
        // Check for promotion
        const movedPiece = { ...piece };
        if (movedPiece.type === PIECE_NORMAL) {
            if (movedPiece.player === PLAYER_WHITE && toRow === BOARD_SIZE - 1) {
                movedPiece.type = PIECE_KING;
            } else if (movedPiece.player === PLAYER_BLACK && toRow === 0) {
                movedPiece.type = PIECE_KING;
            }
        }
        
        this.state.setPiece(toRow, toCol, movedPiece);
        
        // Add to history
        const moveNotation = `${piece.player === PLAYER_WHITE ? '⚪' : '⚫'} ${fromRow},${fromCol} → ${toRow},${toCol}${captures.length > 0 ? ' (×' + captures.length + ')' : ''}`;
        this.state.moveHistory.push(moveNotation);
        
        this.state.selectedPiece = null;
        this.state.possibleMoves = [];
        
        this.renderBoard();
        this.updateUI();
        
        // Check for game over
        if (this.checkGameOver()) {
            this.endGame();
            return;
        }
        
        // Switch player
        this.state.switchPlayer();
        this.updateMandatoryCaptures();
        this.updateUI();
        
        // AI turn
        if (this.state.currentPlayer === PLAYER_BLACK) {
            await this.aiTurn();
        }
    }

    async aiTurn() {
        document.getElementById('ai-thinking').classList.remove('hidden');
        await this.sleep(500);
        
        const bestMove = AI.getBestMove(this.state);
        
        if (bestMove) {
            await this.executeMove(bestMove.fromRow, bestMove.fromCol, bestMove.toRow, bestMove.toCol, bestMove.captures);
        }
        
        document.getElementById('ai-thinking').classList.add('hidden');
    }

    updateMandatoryCaptures() {
        const captures = MoveCalculator.getAllCaptureMoves(this.state, this.state.currentPlayer);
        this.state.mandatoryCaptures = MoveCalculator.getMaxCaptures(captures);
        
        if (this.state.mandatoryCaptures.length > 0) {
            document.getElementById('mandatory-capture').classList.remove('hidden');
        } else {
            document.getElementById('mandatory-capture').classList.add('hidden');
        }
    }

    checkGameOver() {
        if (this.state.whitePieces === 0 || this.state.blackPieces === 0) {
            this.state.gameOver = true;
            this.state.winner = this.state.whitePieces === 0 ? PLAYER_BLACK : PLAYER_WHITE;
            return true;
        }
        
        // Check if current player has any moves
        const captures = MoveCalculator.getAllCaptureMoves(this.state, this.state.currentPlayer);
        const simpleMoves = MoveCalculator.getAllSimpleMoves(this.state, this.state.currentPlayer);
        
        if (captures.length === 0 && simpleMoves.length === 0) {
            this.state.gameOver = true;
            this.state.winner = this.state.currentPlayer === PLAYER_WHITE ? PLAYER_BLACK : PLAYER_WHITE;
            return true;
        }
        
        return false;
    }

    endGame() {
        const modal = document.getElementById('game-over-modal');
        const title = document.getElementById('game-over-title');
        const message = document.getElementById('game-over-message');
        
        if (this.state.winner === PLAYER_WHITE) {
            title.textContent = '🎉 Victoire !';
            message.textContent = 'Félicitations ! Vous avez battu l\'IA !';
        } else {
            title.textContent = '😔 Défaite';
            message.textContent = 'L\'IA a gagné cette partie. Réessayez !';
        }
        
        document.getElementById('final-human-captures').textContent = this.state.whiteCaptured;
        document.getElementById('final-ai-captures').textContent = this.state.blackCaptured;
        
        modal.classList.remove('hidden');
    }

    updateUI() {
        document.getElementById('human-pieces').textContent = this.state.whitePieces;
        document.getElementById('ai-pieces').textContent = this.state.blackPieces;
        document.getElementById('human-captures').textContent = this.state.whiteCaptured;
        document.getElementById('ai-captures').textContent = this.state.blackCaptured;
        
        const statusText = this.state.currentPlayer === PLAYER_WHITE 
            ? 'Votre tour - Pions blancs' 
            : 'Tour de l\'IA - Pions noirs';
        document.getElementById('game-status').textContent = statusText;
        
        // Update move history
        const historyElement = document.getElementById('move-history');
        historyElement.innerHTML = '';
        this.state.moveHistory.slice(-10).reverse().forEach(move => {
            const p = document.createElement('p');
            p.textContent = move;
            historyElement.appendChild(p);
        });
    }

    showHint() {
        if (this.state.currentPlayer !== PLAYER_WHITE || this.state.gameOver) return;
        
        const captures = MoveCalculator.getAllCaptureMoves(this.state, PLAYER_WHITE);
        
        if (captures.length > 0) {
            const maxCaptures = MoveCalculator.getMaxCaptures(captures);
            const hint = maxCaptures[0];
            alert(`💡 Indice: Essayez de déplacer le pion en position (${hint.row}, ${hint.col}). Vous pouvez capturer ${hint.moves[0].captures.length} pièce(s) !`);
        } else {
            const simpleMoves = MoveCalculator.getAllSimpleMoves(this.state, PLAYER_WHITE);
            if (simpleMoves.length > 0) {
                const hint = simpleMoves[0];
                alert(`💡 Indice: Essayez de déplacer le pion en position (${hint.row}, ${hint.col}).`);
            }
        }
    }

    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}

// ==================== INITIALIZE GAME ====================
let game;
window.addEventListener('DOMContentLoaded', () => {
    game = new Game();
});

// Made with Bob
