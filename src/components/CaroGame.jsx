import React, { useState, useEffect } from 'react';

export default function CaroGame({ onClose }) {
  const SIZE = 15;
  const [board, setBoard] = useState(() => Array(SIZE).fill(null).map(() => Array(SIZE).fill(null)));
  const [turn, setTurn] = useState('X'); // X: Người chơi, O: Bot Máy
  const [winner, setWinner] = useState(null);
  const [winningLine, setWinningLine] = useState([]);

  const checkWin = (b, r, c, player) => {
    const directions = [
      [[0, 1], [0, -1]],   // Ngang
      [[1, 0], [-1, 0]],   // Dọc
      [[1, 1], [-1, -1]],  // Chéo chính
      [[1, -1], [-1, 1]]   // Chéo phụ
    ];

    for (const [d1, d2] of directions) {
      let count = 1;
      let line = [[r, c]];

      for (const [dr, dc] of [d1, d2]) {
        let nr = r + dr;
        let nc = c + dc;
        while (nr >= 0 && nr < SIZE && nc >= 0 && nc < SIZE && b[nr][nc] === player) {
          count++;
          line.push([nr, nc]);
          nr += dr;
          nc += dc;
        }
      }

      if (count >= 5) {
        return line;
      }
    }
    return null;
  };

  const handleCellClick = (r, c) => {
    if (board[r][c] || winner || turn !== 'X') return;

    const newBoard = board.map(row => [...row]);
    newBoard[r][c] = 'X';
    setBoard(newBoard);

    const winLine = checkWin(newBoard, r, c, 'X');
    if (winLine) {
      setWinner('X');
      setWinningLine(winLine);
      return;
    }

    setTurn('O');

    // Bot AI suy nghĩ và đánh nước cờ
    setTimeout(() => {
      botMove(newBoard);
    }, 450);
  };

  const botMove = (currentBoard) => {
    // 1. Kiểm tra xem Bot có nước thắng ngay không
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        if (!currentBoard[r][c]) {
          currentBoard[r][c] = 'O';
          if (checkWin(currentBoard, r, c, 'O')) {
            setBoard(currentBoard);
            setWinner('O');
            return;
          }
          currentBoard[r][c] = null;
        }
      }
    }

    // 2. Chặn nước thắng của người chơi
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        if (!currentBoard[r][c]) {
          currentBoard[r][c] = 'X';
          if (checkWin(currentBoard, r, c, 'X')) {
            currentBoard[r][c] = 'O';
            setBoard(currentBoard);
            setTurn('X');
            return;
          }
          currentBoard[r][c] = null;
        }
      }
    }

    // 3. Đánh vào ô lân cận
    const emptyCells = [];
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        if (!currentBoard[r][c]) {
          // Xem có ô nào cạnh quân cờ đã đánh không
          let hasNeighbor = false;
          for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
              const nr = r + dr, nc = c + dc;
              if (nr >= 0 && nr < SIZE && nc >= 0 && nc < SIZE && currentBoard[nr][nc]) {
                hasNeighbor = true;
                break;
              }
            }
          }
          if (hasNeighbor) emptyCells.push([r, c]);
        }
      }
    }

    const choice = emptyCells.length > 0 
      ? emptyCells[Math.floor(Math.random() * emptyCells.length)]
      : [Math.floor(SIZE / 2), Math.floor(SIZE / 2)];

    currentBoard[choice[0]][choice[1]] = 'O';
    setBoard(currentBoard);

    const winLine = checkWin(currentBoard, choice[0], choice[1], 'O');
    if (winLine) {
      setWinner('O');
      setWinningLine(winLine);
    } else {
      setTurn('X');
    }
  };

  const handleReset = () => {
    setBoard(Array(SIZE).fill(null).map(() => Array(SIZE).fill(null)));
    setTurn('X');
    setWinner(null);
    setWinningLine([]);
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-between bg-[#0a101d] text-white font-sans select-none overflow-hidden">
      {/* Top Header */}
      <div className="px-6 py-3 flex items-center justify-between border-b border-indigo-500/20 bg-slate-900/90 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <button 
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center font-bold text-xs transition">
            ✕
          </button>
          <div>
            <h2 className="font-black text-sm text-indigo-400 flex items-center gap-1.5">
              <span>⭕</span> CỜ CARO 5 QUÂN TRÍ TUỆ (CARO GOMOKU AI)
            </h2>
            <div className="text-[11px] text-slate-400">Bạn là quân [X xanh] • Bot Máy là quân [O đỏ]</div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs px-3 py-1 rounded-xl bg-indigo-950/80 border border-indigo-500/30 font-bold text-indigo-300">
            {winner ? `Chiến Thắng: Quân ${winner}` : turn === 'X' ? 'Đến lượt Bạn (X)' : 'Bot đang suy nghĩ... (O)'}
          </span>
          <button 
            onClick={handleReset}
            className="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs transition">
            Chơi Ván Mới
          </button>
        </div>
      </div>

      {/* Bàn Cờ Caro 15x15 */}
      <div className="flex-1 flex items-center justify-center p-2 overflow-auto">
        <div className="p-3 rounded-2xl bg-slate-900/90 border border-indigo-500/30 shadow-2xl">
          <div className="grid grid-cols-15 gap-[2px] bg-slate-800 p-1 rounded-xl" style={{ gridTemplateColumns: 'repeat(15, minmax(0, 1fr))' }}>
            {board.map((row, r) => 
              row.map((cell, c) => {
                const isWinning = winningLine.some(([wr, wc]) => wr === r && wc === c);
                return (
                  <button
                    key={`${r}-${c}`}
                    onClick={() => handleCellClick(r, c)}
                    className={`w-7 h-7 sm:w-8 sm:h-8 rounded-md flex items-center justify-center font-black text-xs sm:text-sm transition-all ${
                      cell === 'X' ? 'text-cyan-400 bg-cyan-950/50' : cell === 'O' ? 'text-rose-400 bg-rose-950/50' : 'bg-slate-900 hover:bg-slate-800'
                    } ${isWinning ? 'ring-2 ring-yellow-400 bg-yellow-500/30 animate-pulse' : ''}`}>
                    {cell}
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

