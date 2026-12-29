// Shrinks the output of successful bash calls with Hypa. omp's own shell
// minimizer runs first; what it already shortened stays as it is. The rules live
// in ~/.local/bin/hypa-compress-output, which Claude Code uses too. The profiles
// link to this file.
import { spawn } from "node:child_process";
import { homedir } from "node:os";
import { join } from "node:path";
import type { ExtensionAPI } from "@oh-my-pi/pi-coding-agent";

const SCRIPT = join(homedir(), ".local/bin/hypa-compress-output");
const MIN_CHARS = 2000;

function compress(command: string, text: string): Promise<string> {
  const { promise, resolve } = Promise.withResolvers<string>();
  const child = spawn(SCRIPT, ["text", command], { stdio: ["pipe", "pipe", "ignore"], timeout: 10_000 });
  const chunks: Buffer[] = [];
  child.on("error", () => resolve(""));
  child.on("close", code => resolve(code === 0 ? Buffer.concat(chunks).toString() : ""));
  child.stdout.on("data", chunk => chunks.push(chunk));
  child.stdin.on("error", () => {});
  child.stdin.end(text);
  return promise;
}

export default function (pi: ExtensionAPI) {
  pi.on("tool_result", async event => {
    // Eval cells parse the output of the calls they make: leave those exact.
    if (event.toolName !== "bash" || event.isError || event.parentToolCallId) return;
    const details = event.details as { meta?: { minimized?: unknown; truncation?: unknown } } | undefined;
    if (details?.meta?.minimized || details?.meta?.truncation) return;
    const command = event.input.command;
    const [part] = event.content;
    if (typeof command !== "string" || event.content.length !== 1 || part.type !== "text") return;
    if (part.text.length < MIN_CHARS) return;
    const text = await compress(command, part.text);
    if (text) return { content: [{ ...part, text }] };
  });
}
