/**
 * NLU Command Parser (Phase 2)
 * LLM 기반 의도 분류: "질문(RAG)" vs "퀴즈 생성" vs "챕터 요약"
 */
import { ChatOpenAI } from "@langchain/openai";

export type CommandIntent = "question" | "quiz" | "summary" | "out_of_scope";

export interface ParsedCommand {
  intent: CommandIntent;
  query: string;
  quizCount?: number;
  chapterNumber?: number;
}

const CLASSIFY_PROMPT = `You are an intent classifier for a Bitcoin study app.
Classify the user input into one of four intents:

1. "quiz" — The user wants to generate quiz questions or practice problems.
2. "summary" — The user wants a chapter summary (e.g. "5장 요약", "챕터 3 요약해줘").
3. "out_of_scope" — The user is asking about something NOT related to Bitcoin technical concepts (e.g. price prediction, other altcoins like Ethereum/Solana, weather, life advice, or non-technical chatter).
4. "question" — The user is asking about Bitcoin-specific technical concepts, mechanisms, or searching for technical information from the book "Mastering Bitcoin".

Respond ONLY with a JSON object (no markdown, no explanation):
{"intent": "quiz" | "summary" | "out_of_scope" | "question", "chapterNumber": number | null, "quizCount": number | null}

- chapterNumber: Extract if the user mentions a specific chapter (1-14). Required for "quiz" and "summary". null if not specified.
- quizCount: For "quiz" only. Number of questions requested. null if not specified (default 5). Ignored for "summary" and "question".

Examples:
- "챕터 4 퀴즈 5개 생성해줘" → {"intent":"quiz","chapterNumber":4,"quizCount":5}
- "5장 요약해줘" → {"intent":"summary","chapterNumber":5,"quizCount":null}
- "비트코인 가격 언제 올라?" → {"intent":"out_of_scope","chapterNumber":null,"quizCount":null}
- "이더리움 스테이킹 설명해줘" → {"intent":"out_of_scope","chapterNumber":null,"quizCount":null}
- "오늘 점심 메뉴 추천해줘" → {"intent":"out_of_scope","chapterNumber":null,"quizCount":null}
- "What is Taproot?" → {"intent":"question","chapterNumber":null,"quizCount":null}
- "비트코인 마이닝이 뭐야?" → {"intent":"question","chapterNumber":null,"quizCount":null}`;

let llm: ChatOpenAI | null = null;

function getLLM(): ChatOpenAI {
  if (!llm) {
    llm = new ChatOpenAI({
      model: "gpt-4o-mini",
      temperature: 0,
      maxTokens: 100,
    });
  }
  return llm;
}

export async function parseUserCommand(input: string): Promise<ParsedCommand> {
  const trimmed = input.trim();
  if (!trimmed) {
    return { intent: "question", query: "" };
  }

  try {
    const model = getLLM();
    const response = await model.invoke([
      { role: "system", content: CLASSIFY_PROMPT },
      { role: "user", content: trimmed },
    ]);

    const text = typeof response.content === "string"
      ? response.content
      : String(response.content);

    const parsed = JSON.parse(text);

    const intent: CommandIntent =
      parsed.intent === "quiz"
        ? "quiz"
        : parsed.intent === "summary"
          ? "summary"
          : parsed.intent === "out_of_scope"
            ? "out_of_scope"
            : "question";
    return {
      intent,
      query: trimmed,
      quizCount: parsed.quizCount ?? 5,
      chapterNumber: parsed.chapterNumber ?? undefined,
    };
  } catch {
    // LLM 실패 시 기본적으로 question으로 처리
    return { intent: "question", query: trimmed };
  }
}
