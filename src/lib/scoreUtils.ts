import { Mistake } from "@/types";

export function getWordMistakes(correct: string, typed: string): Mistake[] {
  const correctWords = correct.trim().split(/\s+/);
  const typedWords = typed.trim().split(/\s+/);
  const n = correctWords.length;
  const m = typedWords.length;
  const mistakes: Mistake[] = [];

  if (n === 0) return mistakes;
  if (m === 0) {
    const wordsToConsider = Math.min(n, 1);
    for (let i = 0; i < wordsToConsider; i++) {
      mistakes.push({ expected: correctWords[i], actual: "", position: i });
    }
    return mistakes;
  }

  type Dir = "match" | "sub" | "del" | "ins";
  const dp: number[][] = Array.from({ length: n + 1 }, () => Array(m + 1).fill(-Infinity));
  const prev: Dir[][] = Array.from({ length: n + 1 }, () => Array(m + 1).fill("ins" as Dir));

  dp[0][0] = 0;
  for (let i = 1; i <= n; i++) {
    dp[i][0] = dp[i-1][0] - 1;
    prev[i][0] = "del";
  }
  for (let j = 1; j <= m; j++) {
    dp[0][j] = dp[0][j-1] - 0.5;
    prev[0][j] = "ins";
  }

  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const isMatch = correctWords[i - 1] === typedWords[j - 1];
      const matchScore = isMatch ? 2 : -2;
      const diag = dp[i - 1][j - 1] + matchScore;
      const del = dp[i - 1][j] - 1;
      const ins = dp[i][j - 1] - 0.5;

      dp[i][j] = Math.max(diag, del, ins);

      if (diag === dp[i][j]) {
        prev[i][j] = isMatch ? "match" : "sub";
      } else if (del === dp[i][j]) {
        prev[i][j] = "del";
      } else {
        prev[i][j] = "ins";
      }
    }
  }

  let i = n;
  let j = m;
  const operations: Array<{type: Dir, correctPos: number, typedPos: number}> = [];

  while (i > 0 || j > 0) {
    if (j === 0) {
      operations.push({type: "del", correctPos: i - 1, typedPos: -1});
      i--;
      continue;
    }
    if (i === 0) {
      operations.push({type: "ins", correctPos: -1, typedPos: j - 1});
      j--;
      continue;
    }

    const p = prev[i][j];
    operations.push({
      type: p, 
      correctPos: p === "ins" ? -1 : i - 1, 
      typedPos: p === "del" ? -1 : j - 1
    });

    if (p === "match" || p === "sub") {
      i--;
      j--;
    } else if (p === "del") {
      i--;
    } else {
      j--;
    }
  }

  operations.reverse();

  const maxRelevantPosition = Math.min(n, m + operations.filter(op => op.type === "del").length);
  
  for (const op of operations) {
    if (op.type === "sub") {
      if (op.correctPos < maxRelevantPosition) {
        mistakes.push({
          expected: correctWords[op.correctPos],
          actual: typedWords[op.typedPos],
          position: op.correctPos
        });
      }
    } else if (op.type === "del") {
      if (op.correctPos < maxRelevantPosition) {
        mistakes.push({
          expected: correctWords[op.correctPos],
          actual: "",
          position: op.correctPos
        });
      }
    }
  }

  return mistakes;
}

function getWordBoundaries(text: string): Array<{start: number, end: number, word: string}> {
  const boundaries: Array<{start: number, end: number, word: string}> = [];
  let position = 0;
  const parts = text.split(/(\s+)/);
  for (const part of parts) {
    if (part.length > 0) {
      boundaries.push({
        start: position,
        end: position + part.length,
        word: part
      });
    }
    position += part.length;
  }
  return boundaries;
}

// Character-level alignment for individual tokens (words or spaces)
function alignWordCharacters(originalToken: string, typedToken: string): Array<{origChar: string, typedChar: string, status: "correct" | "wrong" | "missing" | "extra"}> {
  const n = originalToken.length;
  const m = typedToken.length;
  const alignment: Array<{origChar: string, typedChar: string, status: "correct" | "wrong" | "missing" | "extra"}> = [];
  
  if (m === 0) {
    for (let i = 0; i < n; i++) {
      alignment.push({origChar: originalToken[i], typedChar: "", status: "missing"});
    }
    return alignment;
  }

  // Use dynamic programming for character alignment within token
  type Dir = "match" | "sub" | "del" | "ins";
  const dp: number[][] = Array.from({ length: n + 1 }, () => Array(m + 1).fill(-Infinity));
  const prev: Dir[][] = Array.from({ length: n + 1 }, () => Array(m + 1).fill("ins" as Dir));

  dp[0][0] = 0;
  for (let i = 1; i <= n; i++) {
    dp[i][0] = dp[i-1][0] - 1;
    prev[i][0] = "del";
  }
  for (let j = 1; j <= m; j++) {
    dp[0][j] = dp[0][j-1] - 1;
    prev[0][j] = "ins";
  }

  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const isMatch = originalToken[i - 1] === typedToken[j - 1];
      const matchScore = isMatch ? 2 : -1;
      const diag = dp[i - 1][j - 1] + matchScore;
      const del = dp[i - 1][j] - 1;
      const ins = dp[i][j - 1] - 1;

      dp[i][j] = Math.max(diag, del, ins);

      if (diag === dp[i][j]) {
        prev[i][j] = isMatch ? "match" : "sub";
      } else if (del === dp[i][j]) {
        prev[i][j] = "del";
      } else {
        prev[i][j] = "ins";
      }
    }
  }

  // Backtrack
  let i = n;
  let j = m;
  const operations: Array<{type: Dir, origPos: number, typedPos: number}> = [];

  while (i > 0 || j > 0) {
    if (j === 0) {
      operations.push({type: "del", origPos: i - 1, typedPos: -1});
      i--;
      continue;
    }
    if (i === 0) {
      operations.push({type: "ins", origPos: -1, typedPos: j - 1});
      j--;
      continue;
    }

    const p = prev[i][j];
    operations.push({
      type: p,
      origPos: p === "ins" ? -1 : i - 1,
      typedPos: p === "del" ? -1 : j - 1
    });

    if (p === "match" || p === "sub") {
      i--;
      j--;
    } else if (p === "del") {
      i--;
    } else {
      j--;
    }
  }

  operations.reverse();

  for (const op of operations) {
    if (op.type === "match") {
      alignment.push({
        origChar: originalToken[op.origPos],
        typedChar: typedToken[op.typedPos],
        status: "correct"
      });
    } else if (op.type === "sub") {
      alignment.push({
        origChar: originalToken[op.origPos],
        typedChar: typedToken[op.typedPos],
        status: "wrong"
      });
    } else if (op.type === "del") {
      alignment.push({
        origChar: originalToken[op.origPos],
        typedChar: "",
        status: "missing"
      });
    }
    // Skip insertions as they don't map to original characters
  }

  return alignment;
}

export function getStatusArray(
  original: string,
  typed: string,
): ("correct" | "wrong" | "pending")[] {
  const n = original.length;
  const m = typed.length;
  
  if (n === 0) return [];
  if (m === 0) return new Array(n).fill("pending");

  const statusArray: ("correct" | "wrong" | "pending")[] = new Array(n).fill("pending");
  
  // Get token boundaries including spaces
  const originalTokens = getWordBoundaries(original);
  const typedTokens = getWordBoundaries(typed);
  
  // Token lists for alignment
  const correctTokenList = originalTokens.map(b => b.word);
  const typedTokenList = typedTokens.map(b => b.word);
  
  // Word/token alignment using DP
  type Dir = "match" | "sub" | "del" | "ins";
  const numOrigTokens = correctTokenList.length;
  const numTypedTokens = typedTokenList.length;
  const dp: number[][] = Array.from({ length: numOrigTokens + 1 }, () => 
    Array(numTypedTokens + 1).fill(-Infinity));
  const prev: Dir[][] = Array.from({ length: numOrigTokens + 1 }, () => 
    Array(numTypedTokens + 1).fill("ins" as Dir));

  dp[0][0] = 0;
  for (let i = 1; i <= numOrigTokens; i++) {
    dp[i][0] = dp[i-1][0] - 1;
    prev[i][0] = "del";
  }
  for (let j = 1; j <= numTypedTokens; j++) {
    dp[0][j] = dp[0][j-1] - 0.5;
    prev[0][j] = "ins";
  }

  for (let i = 1; i <= numOrigTokens; i++) {
    for (let j = 1; j <= numTypedTokens; j++) {
      const isMatch = correctTokenList[i - 1] === typedTokenList[j - 1];
      const matchScore = isMatch ? 2 : -2;
      const diag = dp[i - 1][j - 1] + matchScore;
      const del = dp[i - 1][j] - 1;
      const ins = dp[i][j - 1] - 0.5;

      dp[i][j] = Math.max(diag, del, ins);

      if (diag === dp[i][j]) {
        prev[i][j] = isMatch ? "match" : "sub";
      } else if (del === dp[i][j]) {
        prev[i][j] = "del";
      } else {
        prev[i][j] = "ins";
      }
    }
  }

  // Backtrack token alignment
  const wordAlignment: Array<{originalIndex: number, typedIndex: number, type: Dir}> = [];
  let i = numOrigTokens;
  let j = numTypedTokens;

  while (i > 0 || j > 0) {
    if (j === 0) {
      wordAlignment.push({originalIndex: i - 1, typedIndex: -1, type: "del"});
      i--;
      continue;
    }
    if (i === 0) {
      wordAlignment.push({originalIndex: -1, typedIndex: j - 1, type: "ins"});
      j--;
      continue;
    }

    const p = prev[i][j];
    wordAlignment.push({
      originalIndex: p === "ins" ? -1 : i - 1,
      typedIndex: p === "del" ? -1 : j - 1,
      type: p
    });

    if (p === "match" || p === "sub") {
      i--;
      j--;
    } else if (p === "del") {
      i--;
    } else {
      j--;
    }
  }

  wordAlignment.reverse();

  // Compute max aligned original token index
  let maxAlignedIndex = -1;
  for (const alignment of wordAlignment) {
    if (alignment.type === "match" || alignment.type === "sub") {
      maxAlignedIndex = Math.max(maxAlignedIndex, alignment.originalIndex);
    }
  }

  // Apply token alignment with character-level precision
  for (const alignment of wordAlignment) {
    if (alignment.originalIndex >= 0 && alignment.originalIndex < originalTokens.length) {
      const originalToken = originalTokens[alignment.originalIndex];
      
      if (alignment.type === "match") {
        // Exact token match - mark all characters as correct
        for (let charIdx = originalToken.start; charIdx < originalToken.end && charIdx < n; charIdx++) {
          statusArray[charIdx] = "correct";
        }
      } else if (alignment.type === "sub") {
        // Token substitution - use character-level alignment
        if (alignment.typedIndex >= 0 && alignment.typedIndex < typedTokens.length) {
          const typedToken = typedTokens[alignment.typedIndex];
          const originalTokenText = correctTokenList[alignment.originalIndex];
          const typedTokenText = typedTokenList[alignment.typedIndex];
          
          const charAlignment = alignWordCharacters(originalTokenText, typedTokenText);
          
          let charOffset = 0;
          for (const charAlign of charAlignment) {
            const origCharIdx = originalToken.start + charOffset;
            if (origCharIdx >= originalToken.end || origCharIdx >= n) break;
            
            if (charAlign.status === "correct") {
              statusArray[origCharIdx] = "correct";
            } else if (charAlign.status === "wrong" || charAlign.status === "missing") {
              statusArray[origCharIdx] = "wrong";
            }
            charOffset++;
          }
        } else {
          // No corresponding typed token
          for (let charIdx = originalToken.start; charIdx < originalToken.end && charIdx < n; charIdx++) {
            statusArray[charIdx] = "wrong";
          }
        }
      } else if (alignment.type === "del") {
        // Token deletion - mark as wrong only if within aligned portion
        if (alignment.originalIndex <= maxAlignedIndex) {
          for (let charIdx = originalToken.start; charIdx < originalToken.end && charIdx < n; charIdx++) {
            statusArray[charIdx] = "wrong";
          }
        }
        // Else leave as pending
      }
    }
    // Insertions advance nothing for original
  }

  return statusArray;
}

export function calculateAccuracyWord(typed: string, correct: string): number {
  if (!typed.trim()) return 0;
  
  const correctWords = correct.trim().split(/\s+/);
  const typedWords = typed.trim().split(/\s+/);
  
  if (correctWords.length === 0) return 100;
  if (typedWords.length === 0) return 0;

  const mistakes = getWordMistakes(correct, typed);
  const wordsConsidered = Math.max(typedWords.length, mistakes.length);
  const errorCount = mistakes.length;
  const correctCount = Math.max(0, wordsConsidered - errorCount);

  return Math.max(0, Math.round((correctCount / wordsConsidered) * 100));
}

export function calculateAccuracyChar(correct: string, typed: string): number {
  if (!typed.trim()) return 0;
  
  const statusArray = getStatusArray(correct, typed);
  const processedChars = statusArray.filter(status => status !== "pending");
  
  if (processedChars.length === 0) return 0;
  
  const correctChars = processedChars.filter(status => status === "correct").length;
  return Math.round((correctChars / processedChars.length) * 100);
}

export function calculateProgress(typed: string, correct: string): number {
  if (!correct.length) return 0;
  if (!typed.trim()) return 0;

  const correctWords = correct.trim().split(/\s+/);
  const typedWords = typed.trim().split(/\s+/);
  
  const wordProgress = (typedWords.length / correctWords.length) * 100;
  const charProgress = (typed.length / correct.length) * 100;
  const combinedProgress = Math.min(wordProgress, charProgress);
  
  return Math.min(100, Math.round(combinedProgress));
}

export function calculateWPM(typedText: string, timeElapsed: number): number {
  if (timeElapsed <= 0 || !typedText.trim()) return 0;
  
  const characters = typedText.length;
  const words = characters / 5;
  const minutes = timeElapsed / 60;
  
  return Math.round(words / minutes);
}

export function calculateNetWPM(typedText: string, correctText: string, timeElapsed: number): number {
  if (timeElapsed <= 0 || !typedText.trim()) return 0;
  
  const grossWPM = calculateWPM(typedText, timeElapsed);
  const mistakes = getWordMistakes(correctText, typedText);
  const minutes = timeElapsed / 60;
  
  const errorPenalty = mistakes.length / minutes;
  const netWPM = grossWPM - errorPenalty;
  
  return Math.max(0, Math.round(netWPM));
}