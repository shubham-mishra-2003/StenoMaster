import { Assignment, Score } from "@/types";
import React from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "./ui/dialog";
import { useTheme } from "@/hooks/ThemeProvider";
import { sampleTexts } from "@/app/dashboard/student/test/sample-texts";
import { getWordMistakes } from "@/lib/scoreUtils";

interface StudentScoreDetailsProps {
  assignments: Assignment[];
  score: Score;
  isOpen: boolean;
  onClose: () => void;
}

const WordDisplay = ({
  expected,
  typed,
  type,
}: {
  expected?: string;
  typed?: string;
  type: "match" | "sub" | "del" | "ins";
}) => {
  const { colorScheme } = useTheme();

  if (type === "del") {
    return (
      <span
        className={`${
          colorScheme === "dark" ? "text-gray-400" : "text-gray-500"
        }`}
      >
        {expected}
      </span>
    );
  }

  if (type === "ins") {
    return (
      <span
        className={`${
          colorScheme === "dark" ? "text-yellow-400" : "text-yellow-600"
        } italic`}
      >
        {typed}
      </span>
    );
  }

  if (type === "sub") {
    return (
      <div className="relative inline-block">
        <span
          className={`font-semibold italic absolute -top-5 left-0 ${
            colorScheme === "dark" ? "text-green-400" : "text-green-600"
          }`}
        >
          {expected}
        </span>
        <span
          className={`line-through ${
            colorScheme === "dark" ? "text-red-400" : "text-red-600"
          }`}
        >
          {typed}
        </span>
      </div>
    );
  }

  // type === "match"
  return (
    <span
      className={colorScheme === "dark" ? "text-green-400" : "text-green-600"}
    >
      {typed}
    </span>
  );
};

const StudentScoreDetails = ({
  assignments,
  score,
  isOpen,
  onClose,
}: StudentScoreDetailsProps) => {
  const { colorScheme } = useTheme();

  const isTypingTest = score.assignmentId.startsWith("typing-test-text-");

  let correctText = "";
  let assignmentTitle = "Unknown Assignment";

  if (isTypingTest) {
    const index = parseInt(
      score.assignmentId.replace("typing-test-text-", ""),
      10
    );
    correctText = sampleTexts[index] || "";
    assignmentTitle = `Typing Test #${index + 1}`;
  } else {
    const assignment = assignments.find((a) => a.id === score.assignmentId);
    correctText = assignment?.correctText || "";
    assignmentTitle = assignment ? assignment.title : "Unknown Assignment";
  }

  // Get word alignment using getWordMistakes
  const correctWords = correctText.trim().split(/\s+/);
  const typedWords = score.typedText.trim().split(/\s+/);
  const mistakes = getWordMistakes(correctText, score.typedText);

  // Reconstruct word alignment
  const dp: number[][] = Array.from(
    { length: correctWords.length + 1 },
    () => Array(typedWords.length + 1).fill(Infinity)
  );
  const prev: ("match" | "sub" | "del" | "ins")[][] = Array.from(
    { length: correctWords.length + 1 },
    () => Array(typedWords.length + 1).fill("ins")
  );

  dp[0][0] = 0;
  for (let i = 1; i <= correctWords.length; i++) {
    dp[i][0] = i;
    prev[i][0] = "del";
  }
  for (let j = 1; j <= typedWords.length; j++) {
    dp[0][j] = j * 0.5;
    prev[0][j] = "ins";
  }

  for (let i = 1; i <= correctWords.length; i++) {
    for (let j = 1; j <= typedWords.length; j++) {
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

  // Backtrack to get full alignment
  const wordAlignment: Array<{
    type: "match" | "sub" | "del" | "ins";
    correctPos: number;
    typedPos: number;
  }> = [];
  let i = correctWords.length;
  let j = typedWords.length;

  while (i > 0 || j > 0) {
    if (j === 0) {
      wordAlignment.push({ type: "del", correctPos: i - 1, typedPos: -1 });
      i--;
      continue;
    }
    if (i === 0) {
      wordAlignment.push({ type: "ins", correctPos: -1, typedPos: j - 1 });
      j--;
      continue;
    }

    const p = prev[i][j];
    wordAlignment.push({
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

  wordAlignment.reverse();

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="h-[80%] flex flex-col w-full max-w-3xl overflow-hidden">
        <DialogHeader>
          <DialogTitle className="text-center text-sm sm:text-lg lg:text-xl font-bold gradient-text">
            {assignmentTitle}
          </DialogTitle>
          <div
            className={`flex font-bold gap-2 items-center justify-center text-[12px] sm:text-sm w-full lg:text-base ${
              colorScheme === "dark" ? "text-dark-muted" : "text-light-muted"
            }`}
          >
            <p>
              Completed at - {new Date(score.completedAt).toLocaleDateString()}
            </p>
            |<p>Accuracy - {score.accuracy}%</p>|<p>WPM - {score.wpm} WPM</p>
          </div>
        </DialogHeader>
        <div className="flex gap-2 flex-wrap font-bold h-full overflow-auto italic pt-6">
          {wordAlignment.map((alignment, index) => (
            <WordDisplay
              key={index}
              expected={
                alignment.correctPos >= 0
                  ? correctWords[alignment.correctPos]
                  : undefined
              }
              typed={
                alignment.typedPos >= 0 ? typedWords[alignment.typedPos] : undefined
              }
              type={alignment.type}
            />
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default StudentScoreDetails;