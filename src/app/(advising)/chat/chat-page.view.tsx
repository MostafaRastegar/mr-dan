import type { RefObject } from "react";
import { Button, Empty, Input } from "antd";
import { IconMessage } from "@tabler/icons-react";
import type { ChatMessage } from "./chat-page.vm";
import type { SearchResult } from "@/modules/rag/domain/models";

interface ChatPageViewProps {
  messages: ChatMessage[];
  input: string;
  setInput: (value: string) => void;
  streaming: boolean;
  sendMessage: (e: React.FormEvent) => void;
  stopStream: () => void;
  regenerate: () => void;
  msgEndRef: RefObject<HTMLDivElement | null>;
}

export function ChatPageView(props: ChatPageViewProps): React.ReactNode {
  const {
    messages,
    input,
    setInput,
    streaming,
    sendMessage,
    stopStream,
    regenerate,
    msgEndRef,
  } = props;

  return (
    <div className="flex flex-col gap-4">
      <header>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-ink">
          <span
            className="flex size-9 items-center justify-center rounded-xl bg-brand-50 text-brand-700"
            aria-hidden="true"
          >
            <IconMessage size={20} stroke={1.8} />
          </span>
          مشاور هوشمند
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          پاسخ بر اساس اسناد آپلودشده
        </p>
      </header>

      <section className="flex h-[62dvh] flex-col overflow-hidden rounded-2xl border border-hairline bg-white">
        <div
          className="flex-1 overflow-y-auto bg-cream p-4"
          role="log"
          aria-live="polite"
        >
          {messages.length === 0 && (
            <div className="flex h-full items-center justify-center">
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description="پیام خود را بنویسید تا مشاوره شروع شود."
              />
            </div>
          )}
          {messages.map((m) => (
            <div
              key={m.id}
              className={`mb-3 flex ${
                m.role === "user" ? "justify-start" : "justify-end"
              }`}
            >
              <div
                className={`max-w-[85%] break-words rounded-2xl px-4 py-2.5 text-sm leading-6 ${
                  m.role === "user"
                    ? "bg-brand-600 text-white"
                    : "border border-hairline bg-white text-ink"
                }`}
              >
                <div className="whitespace-pre-wrap">{m.content}</div>
                {m.sources && m.sources.length > 0 && (
                  <div className="mt-3 border-t border-hairline pt-2">
                    <div className="mb-1 text-xs font-semibold text-brand-700">
                      منابع:
                    </div>
                    <ul className="list-disc space-y-1 pl-4 text-xs text-slate-600">
                      {m.sources.slice(0, 3).map((s: SearchResult, i: number) => (
                        <li key={i}>
                          {String(
                            s.chunk.metadata["original_filename"] ??
                              s.chunk.metadata["source"],
                          )} — {s.chunk.text.slice(0, 100)}…
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          ))}
          {streaming && (
            <div className="flex items-center gap-2">
              <span
                className="size-2.5 animate-pulse rounded-full bg-brand-600 motion-reduce:animate-none"
                aria-hidden="true"
              />
              <span className="text-sm text-slate-500">
                پاسخ در حال دریافت…
              </span>
            </div>
          )}
          <div ref={msgEndRef} />
        </div>

        <form onSubmit={sendMessage} className="border-t border-hairline bg-white p-3">
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="پرسش خود را بنویسید…"
              aria-label="پرسش شما"
              disabled={streaming}
              className="min-w-0 flex-1"
            />
            <div className="flex gap-2">
              <Button
                type="primary"
                htmlType="submit"
                disabled={streaming || !input.trim()}
                className="flex-1 px-4 sm:flex-none"
              >
                ارسال
              </Button>
              {streaming ? (
                <Button danger onClick={stopStream} className="px-4">
                  توقف
                </Button>
              ) : messages.length > 0 ? (
                <Button onClick={regenerate} className="px-4">
                  بازسازی
                </Button>
              ) : null}
            </div>
          </div>
        </form>
      </section>
    </div>
  );
}
