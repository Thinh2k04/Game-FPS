// ========================== TIẾN LÊN MIỀN NAM ENGINE & BOT AI ==========================
// Card representation: value (3..15: 3..A=14, 2=15), suit (0: Bích, 1: Chuồn, 2: Rô, 3: Cơ)
// rank order: 3 < 4 < 5 < 6 < 7 < 8 < 9 < 10 < J < Q < K < A < 2
// suit order: Bích (0) < Chuồn (1) < Rô (2) < Cơ (3)

export function createDeck() {
  const suits = ['♠', '♣', '♦', '♥'];
  const rankNames = ['3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A', '2'];
  const deck = [];
  let id = 0;
  for (let val = 3; val <= 15; val++) {
    for (let suit = 0; suit < 4; suit++) {
      deck.push({
        id: id++,
        val,
        suit,
        name: rankNames[val - 3] + suits[suit],
        rankName: rankNames[val - 3],
        suitSymbol: suits[suit],
        isRed: suit === 2 || suit === 3
      });
    }
  }
  return shuffle(deck);
}

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Compare two single cards: returns > 0 if a > b
export function compareCards(a, b) {
  if (a.val !== b.val) return a.val - b.val;
  return a.suit - b.suit;
}

// Sort hand ascending
export function sortHand(cards) {
  return [...cards].sort(compareCards);
}

// Validate play combination:
// Types: 'single', 'pair', 'triple', 'quad', 'series' (sảnh 3+ lá)
export function getCombination(cards) {
  if (!cards || cards.length === 0) return null;
  const sorted = sortHand(cards);
  const n = sorted.length;

  // Single card
  if (n === 1) {
    return { type: 'single', highest: sorted[0], cards: sorted };
  }

  // Pair (Đôi)
  if (n === 2) {
    if (sorted[0].val === sorted[1].val) {
      return { type: 'pair', highest: sorted[1], cards: sorted };
    }
    return null;
  }

  // Triple (Sám cô)
  if (n === 3) {
    if (sorted[0].val === sorted[1].val && sorted[1].val === sorted[2].val) {
      return { type: 'triple', highest: sorted[2], cards: sorted };
    }
  }

  // Quad (Tứ quý)
  if (n === 4) {
    if (sorted[0].val === sorted[1].val && sorted[1].val === sorted[2].val && sorted[2].val === sorted[3].val) {
      return { type: 'quad', highest: sorted[3], cards: sorted };
    }
  }

  // Straight / Series (Sảnh liên tiếp >= 3 lá, không được chứa lá 2)
  if (n >= 3) {
    let isStraight = true;
    for (let i = 0; i < n - 1; i++) {
      if (sorted[i].val === 15 || sorted[i + 1].val === 15) {
        isStraight = false;
        break; // 2 cannot be in straight
      }
      if (sorted[i + 1].val !== sorted[i].val + 1) {
        isStraight = false;
        break;
      }
    }
    if (isStraight) {
      return { type: 'series', length: n, highest: sorted[n - 1], cards: sorted };
    }
  }

  return null;
}

// Check if playedCards beats lastCards
export function canBeat(playedCards, lastCards) {
  const cur = getCombination(playedCards);
  if (!cur) return false;

  // Nếu là lượt đánh đầu tiên của vòng
  if (!lastCards || lastCards.length === 0) return true;

  const prev = getCombination(lastCards);
  if (!prev) return true;

  // Tứ quý chặt 2 (Heo)
  if (prev.type === 'single' && prev.highest.val === 15 && cur.type === 'quad') {
    return true;
  }
  // Tứ quý chặt đôi 2
  if (prev.type === 'pair' && prev.highest.val === 15 && cur.type === 'quad') {
    return true;
  }
  // Tứ quý đè tứ quý lớn hơn
  if (prev.type === 'quad' && cur.type === 'quad') {
    return compareCards(cur.highest, prev.highest) > 0;
  }

  // Cùng loại kết hợp
  if (cur.type !== prev.type) return false;

  if (cur.type === 'series') {
    if (cur.length !== prev.length) return false;
    return compareCards(cur.highest, prev.highest) > 0;
  }

  return compareCards(cur.highest, prev.highest) > 0;
}

// ========================== THUẬT TOÁN BOT ĐÁNH BÀI THÔNG MINH ==========================
export function findBotPlay(botCards, lastCards) {
  const sorted = sortHand(botCards);
  if (sorted.length === 0) return null;

  // 1. Nếu mở vòng mới (bàn bài trống): Bot đánh con nhỏ nhất hoặc đôi nhỏ nhất
  if (!lastCards || lastCards.length === 0) {
    // Tìm đôi nhỏ nhất không phải heo
    for (let i = 0; i < sorted.length - 1; i++) {
      if (sorted[i].val === sorted[i + 1].val && sorted[i].val < 15) {
        return [sorted[i], sorted[i + 1]];
      }
    }
    // Không có đôi thì đánh lá rác nhỏ nhất
    return [sorted[0]];
  }

  const prev = getCombination(lastCards);
  if (!prev) return [sorted[0]];

  // 2. Chặn bài đơn
  if (prev.type === 'single') {
    for (const card of sorted) {
      if (compareCards(card, prev.highest) > 0) {
        return [card];
      }
    }
    // Nếu đối phương đánh Heo mà Bot có Tứ quý thì chặt
    const quad = findAnyQuad(sorted);
    if (prev.highest.val === 15 && quad) return quad;
  }

  // 3. Chặn đôi
  if (prev.type === 'pair') {
    for (let i = 0; i < sorted.length - 1; i++) {
      if (sorted[i].val === sorted[i + 1].val) {
        const pair = [sorted[i], sorted[i + 1]];
        if (canBeat(pair, lastCards)) {
          return pair;
        }
      }
    }
    // Chặt đôi Heo bằng Tứ quý
    const quad = findAnyQuad(sorted);
    if (prev.highest.val === 15 && quad) return quad;
  }

  // 4. Chặn Sám cô
  if (prev.type === 'triple') {
    for (let i = 0; i < sorted.length - 2; i++) {
      if (sorted[i].val === sorted[i + 1].val && sorted[i + 1].val === sorted[i + 2].val) {
        const triple = [sorted[i], sorted[i + 1], sorted[i + 2]];
        if (canBeat(triple, lastCards)) {
          return triple;
        }
      }
    }
  }

  // 5. Chặn Sảnh liên tiếp
  if (prev.type === 'series') {
    const targetLen = prev.length;
    // Tìm sảnh cùng độ dài
    for (let i = 0; i <= sorted.length - targetLen; i++) {
      const sub = sorted.slice(i, i + targetLen);
      if (canBeat(sub, lastCards)) {
        return sub;
      }
    }
  }

  // 6. Không có bài hợp lệ đè được -> Bỏ lượt
  return null;
}

function findAnyQuad(sorted) {
  for (let i = 0; i < sorted.length - 3; i++) {
    if (sorted[i].val === sorted[i + 1].val && sorted[i + 1].val === sorted[i + 2].val && sorted[i + 2].val === sorted[i + 3].val) {
      return [sorted[i], sorted[i + 1], sorted[i + 2], sorted[i + 3]];
    }
  }
  return null;
}
