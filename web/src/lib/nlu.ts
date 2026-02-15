/**
 * NLU Command Parser (Phase 2)
 * 사용자 입력을 "질문(RAG)" vs "퀴즈 생성" 명령으로 구분.
 */

export type CommandIntent = "question" | "quiz";

export interface ParsedCommand {
  intent: CommandIntent;
  /** 질문일 때: 원문. 퀴즈일 때: 챕터/주제 추출용 키워드 */
  query: string;
  /** 퀴즈일 때: 요청 개수 (기본 5) */
  quizCount?: number;
  /** 퀴즈일 때: 챕터 번호 (있으면 해당 챕터만) */
  chapterNumber?: number;
}

const QUIZ_PATTERNS = [
  /퀴즈\s*(\d+)\s*개?/i,
  /quiz\s*(\d+)/i,
  /(\d+)\s*개\s*퀴즈/i,
  /챕터\s*(\d+)\s*퀴즈/i,
  /chapter\s*(\d+)\s*quiz/i,
  /퀴즈\s*생성/i,
  /generate\s*quiz/i,
  /문제\s*(\d+)\s*개?/i,
];

/**
 * 입력 문자열을 파싱해 intent와 파라미터를 반환합니다.
 */
export function parseUserCommand(input: string): ParsedCommand {
  const trimmed = input.trim();
  if (!trimmed) {
    return { intent: "question", query: "" };
  }

  const lower = trimmed.toLowerCase();
  let quizCount = 5;
  let chapterNumber: number | undefined;

  for (const pattern of QUIZ_PATTERNS) {
    const match = trimmed.match(pattern);
    if (match) {
      const num = match[1] ? parseInt(match[1], 10) : 5;
      if (!Number.isNaN(num)) {
        if (pattern.source.includes("챕터") || pattern.source.includes("chapter")) {
          chapterNumber = num;
        } else {
          quizCount = Math.min(Math.max(num, 1), 20);
        }
      }
      return {
        intent: "quiz",
        query: trimmed,
        quizCount,
        chapterNumber,
      };
    }
  }

  return { intent: "question", query: trimmed };
}
