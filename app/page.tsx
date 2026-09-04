"use client";

import { useState } from "react";

type Message = {
  role: "user" | "assistant";
  content: string;
};

type InterviewType = "behavioral" | "technical" | "company";

export default function Home() {
  const [interviewType, setInterviewType] = useState<InterviewType | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [userInput, setUserInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [remaining, setRemaining] = useState<number | null>(null);

  const startSession = async (type: InterviewType) => {
    setInterviewType(type);
    setMessages([]);
    setError(null);
    setLoading(true);

    // Get the first question from Claude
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
        setError(data.error || "Something went wrong.");
        setLoading(false);
        return;
      }

      setMessages([
        initialMessage,
        { role: "assistant", content: data.response },
      ]);
      setRemaining(data.remaining);
    } catch (err) {
      setError("Failed to connect. Try again.");
    } finally {
      setLoading(false);
    }
  };

  const sendAnswer = async () => {
    if (!userInput.trim() || !interviewType) return;

    const newMessages: Message[] = [
      ...messages,
      { role: "user", content: userInput },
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
        setError(data.error || "Something went wrong.");
        setLoading(false);
        return;
      }

      setMessages([
        ...newMessages,
        { role: "assistant", content: data.response },
      ]);
      setRemaining(data.remaining);
    } catch (err) {
      setError("Failed to connect. Try again.");
    } finally {
      setLoading(false);
    }
  };

  const resetSession = () => {
    setInterviewType(null);
    setMessages([]);
    setUserInput("");
    setError(null);
  };

  return (
    <main className="min-h-screen bg-gray-50 py-10 px-4">
      <div className="max-w-3xl mx-auto">
        <header className="mb-8 text-center">
          <h1 className="text-4xl font-bold text-gray-900 mb-2">InterviewAce</h1>
          <p className="text-gray-600">AI-powered interview prep</p>
          {remaining !== null && (
            <p className="text-sm text-gray-500 mt-2">
              Sessions remaining today: {remaining}
            </p>
          )}
        </header>

        {!interviewType && (
          <div className="bg-white rounded-lg shadow p-8">
            <h2 className="text-xl font-semibold mb-4">Choose your interview type</h2>
            <div className="space-y-3">
              <button
                onClick={() => startSession("behavioral")}
                disabled={loading}
                className="w-full py-4 px-6 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 text-left"
              >
                <div className="font-semibold">Behavioral</div>
                <div className="text-sm text-blue-100">STAR method, teamwork, leadership scenarios</div>
              </button>
              <button
                onClick={() => startSession("technical")}
                disabled={loading}
                className="w-full py-4 px-6 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 text-left"
              >
                <div className="font-semibold">Technical</div>
                <div className="text-sm text-green-100">Data structures, algorithms, system design</div>
              </button>
              <button
                onClick={() => startSession("company")}
                disabled={loading}
                className="w-full py-4 px-6 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50 text-left"
              >
                <div className="font-semibold">Company Fit</div>
                <div className="text-sm text-purple-100">Culture, motivation, values</div>
              </button>
            </div>
          </div>
        )}

        {interviewType && (
          <div className="bg-white rounded-lg shadow">
            <div className="p-4 border-b flex items-center justify-between">
              <div className="text-sm text-gray-600">
                <span className="font-semibold capitalize">{interviewType}</span> Interview
              </div>
              <button
                onClick={resetSession}
                className="text-sm text-gray-500 hover:text-gray-700"
              >
                End Session
              </button>
            </div>

            <div className="p-6 space-y-4 max-h-[500px] overflow-y-auto">
              {messages.slice(1).map((msg, i) => (
                <div
                  key={i}
                  className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[80%] rounded-lg px-4 py-3 ${
                      msg.role === "user"
                        ? "bg-blue-600 text-white"
                        : "bg-gray-100 text-gray-900"
                    }`}
                  >
                    <p className="whitespace-pre-wrap">{msg.content}</p>
                  </div>
                </div>
              ))}
              {loading && (
                <div className="flex justify-start">
                  <div className="bg-gray-100 rounded-lg px-4 py-3 text-gray-500">
                    Thinking...
                  </div>
                </div>
              )}
            </div>

            {error && (
              <div className="px-6 py-3 bg-red-50 border-t border-red-200 text-red-700 text-sm">
                {error}
              </div>
            )}

            <div className="p-4 border-t">
              <div className="flex gap-2">
                <textarea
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
                  className="flex-1 border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none disabled:bg-gray-100"
                />
                <button
                  onClick={sendAnswer}
                  disabled={loading || !userInput.trim()}
                  className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
                >
                  Send
                </button>
              </div>
              <p className="text-xs text-gray-500 mt-2">Press Enter to send, Shift+Enter for new line</p>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}