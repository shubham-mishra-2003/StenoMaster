// scoreUtils.ts
import { Mistake } from "@/types";

// Interface for character alignment results
interface CharAlignment {
  origChar: string;
  typedChar: string;
  status: "correct" | "wrong" | "missing" | "extra";
}

// Interface for Levenshtein distance result
interface LevenshteinResult {
  distance: number;
  alignment: CharAlignment[];
}

// Calculate Levenshtein distance and character alignment for two strings
function calculateLevenshteinDistance(
  original: string,
  typed: string,
): LevenshteinResult {
  const n = original.length;
  const m = typed.length;
  const dp: number[][] = Array.from({ length: n + 1 }, () => Array(m + 1).fill(0));
  const prev: ("match" | "sub" | "del" | "ins")[][] = Array.from(
    { length: n + 1 },
    () => Array(m + 1).fill("ins"),
  );

  // Initialize first row and column
  for (let i = 0; i <= n; i++) {
    dp[i][0] = i;
    prev[i][0] = "del";
  }
  for (let j = 0; j <= m; j++) {
    dp[0][j] = j;
    prev[0][j] = "ins";
  }

  // Fill the DP table
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const isMatch = original[i - 1] === typed[j - 1];
      const matchOrSubCost = isMatch ? 0 : 1;

      const diag = dp[i - 1][j - 1] + matchOrSubCost;
      const del = dp[i - 1][j] + 1;
      const ins = dp[i][j - 1] + 1;

      dp[i][j] = Math.min(diag, del, ins);

      if (dp[i][j] === diag) {
        prev[i][j] = isMatch ? "match" : "sub";
      } else if (dp[i][j] === del) {
        prev[i][j] = "del";
      } else {
        prev[i][j] = "ins";
      }
    }
  }

  // Backtrack to build alignment
  const alignment: CharAlignment[] = [];
  let i = n;
  let j = m;

  while (i > 0 || j > 0) {
    if (i === 0) {
      alignment.push({
        origChar: "",
        typedChar: typed[j - 1],
        status: "extra",
      });
      j--;
    } else if (j === 0) {
      alignment.push({
        origChar: original[i - 1],
        typedChar: "",
        status: "missing",
      });
      i--;
    } else {
      const operation = prev[i][j];
      if (operation === "match" || operation === "sub") {
        alignment.push({
          origChar: original[i - 1],
          typedChar: typed[j - 1],
          status: operation === "match" ? "correct" : "wrong",
        });
        i--;
        j--;
      } else if (operation === "del") {
        alignment.push({
          origChar: original[i - 1],
          typedChar: "",
          status: "missing",
        });
        i--;
      } else {
        alignment.push({
          origChar: "",
          typedChar: typed[j - 1],
          status: "extra",
        });
        j--;
      }
    }
  }

  return { distance: dp[n][m], alignment: alignment.reverse() };
}

// Get word boundaries for a given text
function getWordBoundaries(text: string): Array<{ start: number; end: number; word: string }> {
  const boundaries: Array<{ start: number; end: number; word: string }> = [];
  const words = text.split(/(\s+)/);
  let position = 0;

  for (const word of words) {
    if (word.trim()) {
      boundaries.push({
        start: position,
        end: position + word.length,
        word: word.trim(),
      });
    }
    position += word.length;
  }

  return boundaries;
}

// Get word-level mistakes using Levenshtein distance
export function getWordMistakes(correct: string, typed: string): Mistake[] {
  const correctWords = correct.trim().split(/\s+/);
  const typedWords = typed.trim().split(/\s+/);
  const n = correctWords.length;
  const m = typedWords.length;
  const mistakes: Mistake[] = [];

  if (n === 0) return mistakes;
  if (m === 0) {
    for (let i = 0; i < Math.min(n, 1); i++) {
      mistakes.push({ expected: correctWords[i], actual: "", position: i });
    }
    return mistakes;
  }

  // Dynamic programming for word alignment
  const dp: number[][] = Array.from({ length: n + 1 }, () => Array(m + 1).fill(Infinity));
  const prev: ("match" | "sub" | "del" | "ins")[][] = Array.from(
    { length: n + 1 },
    () => Array(m + 1).fill("ins"),
  );

  dp[0][0] = 0;
  for (let i = 1; i <= n; i++) {
    dp[i][0] = i;
    prev[i][0] = "del";
  }
  for (let j = 1; j <= m; j++) {
    dp[0][j] = j * 0.5;
    prev[0][j] = "ins";
  }

  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const isMatch = correctWords[i - 1] === typedWords[j - 1];
      const matchScore = isMatch ? 0 : 1;

      const diag = dp[i - 1][j - 1] + matchScore;
      const del = dp[i - 1][j] + 1;
      const ins = dp[i][j - 1] + 0.5;

      dp[i][j] = Math.min(diag, del, ins);

      if (dp[i][j] === diag) {
        prev[i][j] = isMatch ? "match" : "sub";
      } else if (dp[i][j] === del) {
        prev[i][j] = "del";
      } else {
        prev[i][j] = "ins";
      }
    }
  }

  // Backtrack to find word-level mistakes
  let i = n;
  let j = m;
  const operations: Array<{ type: "match" | "sub" | "del" | "ins"; correctPos: number; typedPos: number }> = [];

  while (i > 0 || j > 0) {
    if (j === 0) {
      operations.push({ type: "del", correctPos: i - 1, typedPos: -1 });
      i--;
      continue;
    }
    if (i === 0) {
      operations.push({ type: "ins", correctPos: -1, typedPos: j - 1 });
      j--;
      continue;
    }

    const p = prev[i][j];
    operations.push({
      type: p,
      correctPos: p === "ins" ? -1 : i - 1,
      typedPos: p === "del" ? -1 : j - 1,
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

  // Collect mistakes
  const maxRelevantPosition = Math.min(n, m + operations.filter((op) => op.type === "del").length);

  for (const op of operations) {
    if (op.type === "sub" && op.correctPos < maxRelevantPosition) {
      mistakes.push({
        expected: correctWords[op.correctPos],
        actual: typedWords[op.typedPos],
        position: op.correctPos,
      });
    } else if (op.type === "del" && op.correctPos < maxRelevantPosition) {
      mistakes.push({
        expected: correctWords[op.correctPos],
        actual: "",
        position: op.correctPos,
      });
    }
  }

  return mistakes;
}

// Get character-level status array with word alignment
export function getStatusArray(
  original: string,
  typed: string,
): ("correct" | "wrong" | "pending" | "extra")[] {
  const n = original.length;
  const m = typed.length;
  const statusArray: ("correct" | "wrong" | "pending" | "extra")[] = new Array(n).fill("pending");

  if (n === 0) return [];
  if (m === 0) return statusArray;

  const originalWords = getWordBoundaries(original);
  const typedWords = getWordBoundaries(typed);
  const correctWordList = original.trim().split(/\s+/);
  const typedWordList = typed.trim().split(/\s+/);

  // Word-level alignment
  const dp: number[][] = Array.from({ length: correctWordList.length + 1 }, () =>
    Array(typedWordList.length + 1).fill(Infinity),
  );
  const prev: ("match" | "sub" | "del" | "ins")[][] = Array.from(
    { length: correctWordList.length + 1 },
    () => Array(typedWordList.length + 1).fill("ins"),
  );

  dp[0][0] = 0;
  for (let i = 1; i <= correctWordList.length; i++) {
    dp[i][0] = i;
    prev[i][0] = "del";
  }
  for (let j = 1; j <= typedWordList.length; j++) {
    dp[0][j] = j * 0.5;
    prev[0][j] = "ins";
  }

  for (let i = 1; i <= correctWordList.length; i++) {
    for (let j = 1; j <= typedWordList.length; j++) {
      const isMatch = correctWordList[i - 1] === typedWordList[j - 1];
      const matchScore = isMatch ? 0 : 1;

      const diag = dp[i - 1][j - 1] + matchScore;
      const del = dp[i - 1][j] + 1;
      const ins = dp[i][j - 1] + 0.5;

      dp[i][j] = Math.min(diag, del, ins);

      if (dp[i][j] === diag) {
        prev[i][j] = isMatch ? "match" : "sub";
      } else if (dp[i][j] === del) {
        prev[i][j] = "del";
      } else {
        prev[i][j] = "ins";
      }
    }
  }

  // Backtrack for word alignment
  const wordAlignment: Array<{ originalIndex: number; typedIndex: number; type: "match" | "sub" | "del" | "ins" }> = [];
  let i = correctWordList.length;
  let j = typedWordList.length;

  while (i > 0 || j > 0) {
    if (j === 0) {
      wordAlignment.push({ originalIndex: i - 1, typedIndex: -1, type: "del" });
      i--;
      continue;
    }
    if (i === 0) {
      wordAlignment.push({ originalIndex: -1, typedIndex: j - 1, type: "ins" });
      j--;
      continue;
    }

    const p = prev[i][j];
    wordAlignment.push({
      originalIndex: p === "ins" ? -1 : i - 1,
      typedIndex: p === "del" ? -1 : j - 1,
      type: p,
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

  let currentTypedLength = 0;

  for (const alignment of wordAlignment) {
    if (alignment.originalIndex >= 0 && alignment.originalIndex < originalWords.length) {
      const originalWord = originalWords[alignment.originalIndex];

      if (alignment.type === "match") {
        for (let charIdx = originalWord.start; charIdx < originalWord.end && charIdx < n; charIdx++) {
          statusArray[charIdx] = "correct";
        }
        if (alignment.typedIndex >= 0) {
          currentTypedLength = Math.max(currentTypedLength, typedWords[alignment.typedIndex].end);
        }
      } else if (alignment.type === "sub") {
        if (alignment.typedIndex >= 0 && alignment.typedIndex < typedWords.length) {
          const typedWord = typedWords[alignment.typedIndex];
          const originalWordText = correctWordList[alignment.originalIndex];
          const typedWordText = typedWordList[alignment.typedIndex];

          const { alignment: charAlignment } = calculateLevenshteinDistance(originalWordText, typedWordText);

          let charOffset = 0;
          for (const charAlign of charAlignment) {
            const origCharIdx = originalWord.start + charOffset;
            if (origCharIdx >= originalWord.end || origCharIdx >= n) break;

            if (charAlign.status === "correct") {
              statusArray[origCharIdx] = "correct";
            } else if (charAlign.status === "wrong" || charAlign.status === "missing") {
              statusArray[origCharIdx] = "wrong";
            }
            // Note: "extra" characters are not mapped to original text positions
            if (charAlign.status !== "extra") {
              charOffset++;
            }
          }

          currentTypedLength = Math.max(currentTypedLength, typedWord.end);
        } else {
          for (let charIdx = originalWord.start; charIdx < originalWord.end && charIdx < n; charIdx++) {
            statusArray[charIdx] = "wrong";
          }
        }
      } else if (alignment.type === "del") {
        if (currentTypedLength >= originalWord.end) {
          for (let charIdx = originalWord.start; charIdx < originalWord.end && charIdx < n; charIdx++) {
            statusArray[charIdx] = "wrong";
          }
        } else {
          for (let charIdx = originalWord.start; charIdx < originalWord.end && charIdx < n; charIdx++) {
            statusArray[charIdx] = "pending";
          }
        }
      }
    } else if (alignment.type === "ins" && alignment.typedIndex >= 0) {
      currentTypedLength = Math.max(currentTypedLength, typedWords[alignment.typedIndex].end);
    }
  }

  return statusArray;
}

// Calculate word-level accuracy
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

// Calculate character-level accuracy
export function calculateAccuracyChar(correct: string, typed: string): number {
  if (!typed.trim()) return 0;

  const statusArray = getStatusArray(correct, typed);
  const processedChars = statusArray.filter((status) => status !== "pending");

  if (processedChars.length === 0) return 0;

  const correctChars = processedChars.filter((status) => status === "correct").length;
  return Math.round((correctChars / processedChars.length) * 100);
}

// Calculate progress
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

// Calculate gross WPM
export function calculateWPM(typedText: string, timeElapsed: number): number {
  if (timeElapsed <= 0 || !typedText.trim()) return 0;

  const characters = typedText.length;
  const words = characters / 5;
  const minutes = timeElapsed / 60;

  return Math.round(words / minutes);
}

// Calculate net WPM
export function calculateNetWPM(typedText: string, correctText: string, timeElapsed: number): number {
  if (timeElapsed <= 0 || !typedText.trim()) return 0;

  const grossWPM = calculateWPM(typedText, timeElapsed);
  const mistakes = getWordMistakes(correctText, typedText);
  const minutes = timeElapsed / 60;

  const errorPenalty = mistakes.length / minutes;
  return Math.max(0, Math.round(grossWPM - errorPenalty));
}