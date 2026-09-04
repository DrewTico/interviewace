"use client";

import { useState, useRef, useEffect } from "react";

type Message = {
  role: "user" | "assistant";
  content: string;
};

type InterviewType = "behavioral" | "technical" | "company";

const INTERVIEW_TYPES: Array<{
  id: InterviewType;
  name: string;
  description: string;
  detail: string;
}> = [
  {
    id: "behavioral",
    name: "Behavioral",
    description: "Situational questions using the STAR method.",
    detail: "Teamwork, conflict, leadership, ownership stories.",
  },
  {
    id: "technical",
    name: "Technical",
    description: "Fundamentals of software engineering.",
    detail: "Data structures, algorithms, system design, code quality.",
  },
  {
    id: "company",
    name: "Company Fit",
    description: "Culture, motivation, and why-us questions.",
    detail: "Values alignment, career goals, project reflection.",
  },
];

export default function Home() {
  const [interviewType, setInterviewType] = useState<InterviewType | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [userInput, setUserInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [sessionSummary, setSessionSummary] = useState<string | null>(null);
  const [generatingSummary, setGeneratingSummary] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  // Auto-focus textarea after assistant response
  useEffect(() => {
    if (!loading && interviewType && messages.length > 0) {
      textareaRef.current?.focus();
    }
  }, [loading, interviewType, messages.length]);

  const startSession = async (type: InterviewType) => {
    setInterviewType(type);
    setMessages([]);
    setError(null);
    setLoading(true);

    const initialMessage: Message = {
      role: "user",
      content: `Please start a ${type} interview. Ask me your first question.`,
    };

    try {
      const res = await fetch("/api/interview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          interviewType: type,
          messages: [initialMessage],
        }),
      });

      const data = await res.json();

            if (!res.ok) {
        // Rate limit hit - reset to landing with clear message
        if (res.status === 429) {
          const resetHours = data.resetAt
            ? Math.max(1, Math.round((new Date(data.resetAt).getTime() - Date.now()) / (1000 * 60 * 60)))
            : null;
          setError(
            resetHours
              ? `You've used your 5 practice sessions for today. Come back in about ${resetHours} hour${resetHours === 1 ? "" : "s"}.`
              : "You've used your 5 practice sessions for today. Come back tomorrow."
          );
        } else {
          setError(data.error || "Something went wrong. Try again.");
        }
        setInterviewType(null);
        setLoading(false);
        return;
      }

      setMessages([initialMessage, { role: "assistant", content: data.response }]);
      setRemaining(data.remaining);
    } catch {
      setError("Could not reach the server. Check your connection and try again.");
      setInterviewType(null);
    } finally {
      setLoading(false);
    }
  };

  const sendAnswer = async () => {
    if (!userInput.trim() || !interviewType || loading) return;

    const newMessages: Message[] = [
      ...messages,
      { role: "user", content: userInput.trim() },
    ];

    setMessages(newMessages);
    setUserInput("");
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/interview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          interviewType,
          messages: newMessages,
        }),
      });

      const data = await res.json();

          if (!res.ok) {
        if (res.status === 429) {
          const resetHours = data.resetAt
            ? Math.max(1, Math.round((new Date(data.resetAt).getTime() - Date.now()) / (1000 * 60 * 60)))
            : null;
          setError(
            resetHours
              ? `You've used your 5 practice sessions for today. Come back in about ${resetHours} hour${resetHours === 1 ? "" : "s"}.`
              : "You've used your 5 practice sessions for today. Come back tomorrow."
          );
          // Reset to landing since they can't continue
          setInterviewType(null);
        } else {
          setError(data.error || "Something went wrong. Try again.");
        }
        setLoading(false);
        return;
      }
      setMessages([...newMessages, { role: "assistant", content: data.response }]);
      setRemaining(data.remaining);
    } catch {
      setError("Could not reach the server. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

    const endSession = async () => {
    // If they haven't actually done any exchanges, just reset
    if (messages.length < 3) {
      setInterviewType(null);
      setMessages([]);
      setUserInput("");
      setError(null);
      return;
    }

    // Request a summary from Claude
    setGeneratingSummary(true);
    setError(null);

    try {
      const summaryRequest: Message = {
        role: "user",
        content: "The session is over. Please provide your closing summary now using the format specified.",
      };

      const res = await fetch("/api/interview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          interviewType,
          messages: [...messages, summaryRequest],
          mode: "summary",
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        // If summary fails, just reset silently
        setInterviewType(null);
        setMessages([]);
        setUserInput("");
        setGeneratingSummary(false);
        return;
      }

      setSessionSummary(data.response);
      setRemaining(data.remaining);
    } catch {
      // If summary fails, just reset silently
      setInterviewType(null);
      setMessages([]);
      setUserInput("");
    } finally {
      setGeneratingSummary(false);
    }
  };

  const resetToLanding = () => {
    setInterviewType(null);
    setMessages([]);
    setUserInput("");
    setError(null);
    setSessionSummary(null);
  };
  // SUMMARY VIEW - shown after session ends with real exchanges
  if (sessionSummary) {
    // Convert markdown-style **bold** to actual bold
    const formatSummary = (text: string) => {
      const parts = text.split(/(\*\*[^*]+\*\*)/g);
      return parts.map((part, i) => {
        if (part.startsWith("**") && part.endsWith("**")) {
          return (
            <strong key={i} className="font-semibold text-[color:var(--ink)]">
              {part.slice(2, -2)}
            </strong>
          );
        }
        return <span key={i}>{part}</span>;
      });
    };

    return (
      <div className="min-h-screen flex flex-col">
        <header className="border-b border-[color:var(--border)]">
          <div className="max-w-5xl mx-auto px-6 py-5 flex items-center justify-between">
            <span className="text-[15px] font-semibold tracking-tight">
              InterviewAce
            </span>
            <span className="text-[13px] text-[color:var(--muted)]">
              Session complete
            </span>
          </div>
        </header>

        <main className="flex-1">
          <section className="max-w-2xl mx-auto px-6 pt-16 pb-12">
            <h1 className="text-[32px] leading-tight font-semibold tracking-tight">
              Session complete.
            </h1>
            <p className="mt-3 text-[15px] text-[color:var(--muted)]">
              Here is your coach&apos;s reflection on the practice.
            </p>
          </section>

          <section className="max-w-2xl mx-auto px-6 pb-12">
            <div className="bg-[color:var(--paper)] border border-[color:var(--border)] rounded-lg p-8">
              <div className="text-[15px] leading-relaxed text-[color:var(--muted)] whitespace-pre-wrap">
                {formatSummary(sessionSummary)}
              </div>
            </div>
          </section>

          <section className="max-w-2xl mx-auto px-6 pb-24">
            <h2 className="text-[15px] font-semibold text-[color:var(--muted)] mb-4">
              Try another session type
            </h2>
            <div className="space-y-3">
              {INTERVIEW_TYPES.filter((t) => t.id !== interviewType).map((type) => (
                <button
                  key={type.id}
                  onClick={() => {
                    setSessionSummary(null);
                    startSession(type.id);
                  }}
                  className="group w-full text-left bg-[color:var(--paper)] border border-[color:var(--border)] rounded-lg px-6 py-4 hover:border-[color:var(--accent)] transition-colors"
                >
                  <div className="flex items-baseline justify-between">
                    <div className="flex-1">
                      <div className="text-[15px] font-semibold text-[color:var(--ink)]">
                        {type.name}
                      </div>
                      <div className="mt-0.5 text-[13px] text-[color:var(--muted)]">
                        {type.description}
                      </div>
                    </div>
                    <div className="text-[color:var(--muted)] group-hover:text-[color:var(--accent)] transition-colors">
                      Start
                    </div>
                  </div>
                </button>
              ))}
              <button
                onClick={resetToLanding}
                className="w-full text-center py-3 text-[14px] text-[color:var(--muted)] hover:text-[color:var(--ink)] transition-colors"
              >
                Back to home
              </button>
            </div>
          </section>
        </main>
      </div>
    );
  }
  // LANDING VIEW
  if (!interviewType) {
    return (
      <div className="min-h-screen flex flex-col">
        <header className="border-b border-[color:var(--border)]">
          <div className="max-w-5xl mx-auto px-6 py-5 flex items-center justify-between">
            <span className="text-[15px] font-semibold tracking-tight">
              InterviewAce
            </span>
            <span className="text-[13px] text-[color:var(--muted)]">
              AI interview coach
            </span>
          </div>
        </header>

        <main className="flex-1">
          {/* HERO */}
          <section className="max-w-3xl mx-auto px-6 pt-20 pb-24">
            <h1 className="text-[42px] leading-[1.1] font-semibold tracking-tight md:text-[56px]">
              Practice the interview
              <br />
              before you take it.
            </h1>
            <p className="mt-6 text-[17px] leading-relaxed text-[color:var(--muted)] max-w-xl">
              Realistic behavioral, technical, and company-fit questions from an AI
              coach. Answer, get structured feedback, and go into your real
              interview prepared.
            </p>
            {error && (
              <div className="mt-8 border border-[color:var(--alert)]/20 bg-[color:var(--alert)]/5 text-[color:var(--alert)] px-4 py-3 rounded-md text-[14px]">
                {error}
              </div>
            )}
          </section>

          {/* INTERVIEW TYPES */}
          <section className="max-w-3xl mx-auto px-6 pb-24">
            <h2 className="text-[15px] font-semibold text-[color:var(--muted)] mb-6">
              Choose a session
            </h2>
            <div className="space-y-3">
              {INTERVIEW_TYPES.map((type) => (
                <button
                  key={type.id}
                  onClick={() => startSession(type.id)}
                  disabled={loading}
                  className="group w-full text-left bg-[color:var(--paper)] border border-[color:var(--border)] rounded-lg px-6 py-5 hover:border-[color:var(--accent)] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <div className="flex items-baseline justify-between gap-4">
                    <div className="flex-1">
                      <div className="text-[17px] font-semibold text-[color:var(--ink)]">
                        {type.name}
                      </div>
                      <div className="mt-1 text-[14px] text-[color:var(--muted)]">
                        {type.description}
                      </div>
                      <div className="mt-2 text-[13px] text-[color:var(--muted)]/80">
                        {type.detail}
                      </div>
                    </div>
                    <div className="text-[color:var(--muted)] group-hover:text-[color:var(--accent)] transition-colors">
                      Start
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </section>

          {/* HOW IT WORKS */}
          <section className="max-w-3xl mx-auto px-6 pb-24">
            <h2 className="text-[15px] font-semibold text-[color:var(--muted)] mb-8">
              How a session works
            </h2>
            <div className="space-y-8">
              <div>
                <div className="text-[15px] font-semibold text-[color:var(--ink)]">
                  You pick a session type
                </div>
                <div className="mt-1 text-[14px] text-[color:var(--muted)] leading-relaxed">
                  Behavioral, technical, or company-fit. Each uses a different
                  interviewer mindset and question style.
                </div>
              </div>
              <div>
                <div className="text-[15px] font-semibold text-[color:var(--ink)]">
                  The coach asks one question at a time
                </div>
                <div className="mt-1 text-[14px] text-[color:var(--muted)] leading-relaxed">
                  Answer in your own words. Take your time. This is practice, not a
                  timed test.
                </div>
              </div>
              <div>
                <div className="text-[15px] font-semibold text-[color:var(--ink)]">
                  You get structured feedback
                </div>
                <div className="mt-1 text-[14px] text-[color:var(--muted)] leading-relaxed">
                  What worked, what to improve, and a framework to structure it
                  better next time.
                </div>
              </div>
            </div>
          </section>
        </main>

        <footer className="border-t border-[color:var(--border)]">
          <div className="max-w-5xl mx-auto px-6 py-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-2 text-[13px] text-[color:var(--muted)]">
            <div>Built with Next.js and Claude.</div>
            <div>Sessions are rate-limited to keep the service open to everyone.</div>
          </div>
        </footer>
      </div>
    );
  }

  // INTERVIEW VIEW
  const currentType = INTERVIEW_TYPES.find((t) => t.id === interviewType)!;
  const displayMessages = messages.slice(1); // Hide the initial system-triggering message

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-[color:var(--border)] bg-[color:var(--paper)]">
        <div className="max-w-3xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-baseline gap-3">
            <span className="text-[15px] font-semibold tracking-tight">
              InterviewAce
            </span>
            <span className="text-[13px] text-[color:var(--muted)]">
              {currentType.name} session
            </span>
          </div>
          <div className="flex items-center gap-4">
            {remaining !== null && (
              <span className="text-[13px] text-[color:var(--muted)]">
                {remaining} left today
              </span>
            )}
            <button
              onClick={endSession}
              disabled={generatingSummary}
              className="text-[13px] text-[color:var(--muted)] hover:text-[color:var(--ink)] transition-colors disabled:opacity-50"
            >
              {generatingSummary ? "Wrapping up..." : "End session"}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 overflow-y-auto">
        <div className="max-w-3xl mx-auto px-6 py-8">
          <div className="space-y-6">
            {displayMessages.map((msg, i) => (
              <div key={i}>
                <div className="text-[12px] font-semibold text-[color:var(--muted)] mb-2">
                  {msg.role === "user" ? "You" : "Coach"}
                </div>
                <div
                  className={`text-[15px] leading-relaxed whitespace-pre-wrap ${
                    msg.role === "user"
                      ? "text-[color:var(--ink)]"
                      : "text-[color:var(--ink)]"
                  }`}
                >
                  {msg.content}
                </div>
              </div>
            ))}
            {loading && (
              <div>
                <div className="text-[12px] font-semibold text-[color:var(--muted)] mb-2">
                  Coach
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 bg-[color:var(--muted)] rounded-full animate-pulse [animation-delay:0ms]"></span>
                  <span className="w-1.5 h-1.5 bg-[color:var(--muted)] rounded-full animate-pulse [animation-delay:150ms]"></span>
                  <span className="w-1.5 h-1.5 bg-[color:var(--muted)] rounded-full animate-pulse [animation-delay:300ms]"></span>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
        </div>
      </main>

      {error && (
        <div className="border-t border-[color:var(--alert)]/20 bg-[color:var(--alert)]/5">
          <div className="max-w-3xl mx-auto px-6 py-3 text-[14px] text-[color:var(--alert)]">
            {error}
          </div>
        </div>
      )}

      <div className="border-t border-[color:var(--border)] bg-[color:var(--paper)]">
        <div className="max-w-3xl mx-auto px-6 py-4">
          <div className="flex items-end gap-3">
            <textarea
              ref={textareaRef}
              value={userInput}
              onChange={(e) => setUserInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  sendAnswer();
                }
              }}
              placeholder="Type your answer..."
              disabled={loading}
              rows={3}
              className="flex-1 bg-[color:var(--paper)] border border-[color:var(--border)] rounded-md px-4 py-3 text-[15px] leading-relaxed resize-none focus:outline-none focus:border-[color:var(--accent)] disabled:opacity-50"
            />
            <button
              onClick={sendAnswer}
              disabled={loading || !userInput.trim()}
              className="px-5 py-3 bg-[color:var(--accent)] hover:bg-[color:var(--accent-hover)] text-white text-[14px] font-medium rounded-md transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Send
            </button>
          </div>
          <p className="mt-2 text-[12px] text-[color:var(--muted)]">
            Enter to send. Shift + Enter for a new line.
          </p>
        </div>
      </div>
    </div>
  );
}