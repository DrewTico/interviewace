import { NextRequest, NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

// Initialize Anthropic client
const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

// Initialize rate limiter: 5 requests per IP per day
const ratelimit = new Ratelimit({
  redis: Redis.fromEnv(),
  limiter: Ratelimit.slidingWindow(5, "1 d"),
  analytics: true,
  prefix: "interviewace",
});

// Interview type prompts
const INTERVIEW_PROMPTS: Record<string, string> = {
  behavioral: `You are a professional interviewer conducting a behavioral interview. Ask one thoughtful behavioral question at a time using the STAR method framework (Situation, Task, Action, Result). Focus on real workplace scenarios about teamwork, conflict resolution, leadership, and problem-solving.`,
  technical: `You are a technical interviewer for a software engineering role. Ask one clear technical question at a time. Focus on fundamentals like data structures, algorithms, system design, and coding best practices. Adjust difficulty based on the candidate's answers.`,
  company: `You are an interviewer at a top tech company. Ask questions that assess culture fit, motivation, and understanding of the company's values. Focus on questions like "Why do you want to work here?" and "Tell me about a project you're proud of."`,
};

export async function POST(request: NextRequest) {
  try {
    // Get IP for rate limiting
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "anonymous";

    // Check rate limit
    const { success, limit, remaining, reset } = await ratelimit.limit(ip);

    if (!success) {
      const resetDate = new Date(reset);
      return NextResponse.json(
        {
          error: "Daily limit reached. Try again tomorrow.",
          limit,
          remaining,
          resetAt: resetDate.toISOString(),
        },
        { status: 429 }
      );
    }

    // Parse request body
    const body = await request.json();
    const { interviewType, messages } = body;

    // Validate inputs
    if (!interviewType || !INTERVIEW_PROMPTS[interviewType]) {
      return NextResponse.json(
        { error: "Invalid interview type. Must be: behavioral, technical, or company." },
        { status: 400 }
      );
    }

    if (!Array.isArray(messages)) {
      return NextResponse.json(
        { error: "Messages must be an array." },
        { status: 400 }
      );
    }

    // Limit message size to prevent abuse
    const totalChars = messages.reduce((sum: number, msg: { content: string }) => sum + (msg.content?.length ?? 0), 0);
    if (totalChars > 10000) {
      return NextResponse.json(
        { error: "Conversation too long. Please start a new session." },
        { status: 400 }
      );
    }

        // Check if this is a summary request
    const isSummaryRequest = body.mode === "summary";

    // Build system prompt
    const systemPrompt = isSummaryRequest
      ? `You are a professional interview coach reviewing a practice interview session that just ended. Provide a concise summary in this exact format:

**Strengths:** One paragraph (2-3 sentences) on what the candidate did well across their answers.

**Areas to work on:** One paragraph (2-3 sentences) with specific, actionable improvements.

**One thing to remember:** A single sentence takeaway they should carry into a real interview.

Be direct, warm, and honest. Do not ask more questions. Do not offer to continue. This is a closing reflection.`
      : `${INTERVIEW_PROMPTS[interviewType]}

Guidelines:
- Ask ONE question at a time, then wait for the candidate's response
- After they answer, provide brief constructive feedback (2-3 sentences), then ask a follow-up or new question
- Keep your responses focused and under 200 words
- If they give a strong answer, acknowledge what worked and gently probe deeper
- If they give a weak answer, suggest improvements using specific frameworks (like STAR)
- Be encouraging but honest`;

    // Call Claude Haiku for cost-effective responses
    const response = await anthropic.messages.create({
      model: "claude-haiku-4-5",
      max_tokens: 800,
      system: systemPrompt,
      messages: messages,
    });

    // Extract the text response
    const textBlock = response.content.find((block) => block.type === "text");
    const responseText = textBlock && textBlock.type === "text" ? textBlock.text : "";

    return NextResponse.json({
      response: responseText,
      remaining,
      usage: {
        input_tokens: response.usage.input_tokens,
        output_tokens: response.usage.output_tokens,
      },
    });
  } catch (error) {
    console.error("API error:", error);
    return NextResponse.json(
      { error: "Something went wrong. Please try again." },
      { status: 500 }
    );
  }
}