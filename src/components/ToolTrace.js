import {
  CheckCircle2,
  CircleAlert,
  LoaderCircle,
  ChevronRight,
} from "lucide-react";

export async function readChat(response, onEvent) {
  if (!response.headers.get("content-type")?.includes("application/x-ndjson"))
    return response.json();
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) throw Error("Chat stream interrupted");
      buffer += value;
      const lines = buffer.split("\n");
      buffer = lines.pop();
      for (const line of lines) {
        if (!line.trim()) continue;
        const event = JSON.parse(line);
        if (event.type === "answer") return event.answer;
        if (event.type === "error") throw Error("Chat unavailable");
        onEvent(event);
      }
    }
  } finally {
    reader.releaseLock();
  }
}

export function ToolTrace({ logs, phase, open }) {
  if (!logs?.length && !phase) return null;
  return (
    <div className="trace">
      {logs.map((log, i) => {
        const Icon = log.pending
          ? LoaderCircle
          : log.ok
            ? CheckCircle2
            : CircleAlert;
        const count = log.output?.products?.length;
        const status = log.pending
          ? "Running"
          : !log.ok
            ? "Rejected"
            : count != null
              ? count + " result" + (count === 1 ? "" : "s")
              : "Done";
        return (
          <button
            key={i}
            onClick={() => open(log)}
            className={
              log.pending ? "pending" : log.ok ? "success" : "rejected"
            }
            title="View sanitized input and output"
          >
            <Icon />
            <code>{log.tool}</code>
            <small className="trace-origin">{log.origin}</small>
            <small>
              {status}
              {!log.pending && " · " + log.ms + " ms"}
            </small>
            <ChevronRight />
          </button>
        );
      })}
      {phase && (
        <div role="status" className="row">
          <LoaderCircle />
          {phase}
        </div>
      )}
    </div>
  );
}
