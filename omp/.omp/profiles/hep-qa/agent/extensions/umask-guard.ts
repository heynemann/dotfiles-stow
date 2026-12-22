// omp's bash tool keeps one shell per session, so a bare `umask 077` outlives
// its command and every later `git pull` or `git worktree add` writes files
// that containers cannot read. Block it and point at a subshell.
import type { ExtensionAPI } from "@oh-my-pi/pi-coding-agent"

const REASON =
  "A bare umask persists in this session's shell, so later git checkouts create files that " +
  "containers and other users cannot read. Scope it to a subshell: " +
  "(umask 077; <commands that write the secret>), or f=$(umask 077; mktemp)."

const COMMAND_START = /(?:^|[;&|\n{!]|\b(?:then|do|else|elif|if|while|until|builtin|command))[ \t]*$/
const UMASK = /^umask((?:[ \t]+[^\s;&|()<>]+)+)/

// A mask that removes group or other read/execute; variables restore a saved
// mask and are allowed.
function restricts(args: string): boolean {
  return args
    .trim()
    .split(/[ \t]+/)
    .map((arg) => arg.replace(/["']/g, ""))
    .some((arg) =>
      /^[0-7]+$/.test(arg) ? (Number.parseInt(arg, 8) & 0o055) !== 0 : /^[ugoa]*[=+-][rwx]*(,|$)/.test(arg) && !/^-[pS]+$/.test(arg),
    )
}

/** Whether command changes the calling shell's own umask to a restrictive one. */
export function leaksUmask(command: string): boolean {
  // Open constructs, innermost last: ( and ` run in a subshell, " only quotes.
  const open: string[] = []
  const heredocs: { word: string; tabs: boolean }[] = []

  for (let i = 0; i < command.length; i++) {
    const char = command[i]
    const quoted = open.at(-1) === '"'

    if (char === "\\") {
      i++
    } else if (char === '"') {
      if (quoted) open.pop()
      else open.push('"')
    } else if (char === "'" && !quoted) {
      const ansi = command[i - 1] === "$"
      for (i++; i < command.length && command[i] !== "'"; i++) if (ansi && command[i] === "\\") i++
    } else if (char === "`") {
      const start = open.lastIndexOf("`")
      if (start >= 0) open.length = start
      else open.push("`")
    } else if (char === "(" && (!quoted || command[i - 1] === "$")) {
      open.push("(")
    } else if (char === ")" && open.at(-1) === "(") {
      open.pop()
    } else if (quoted) {
      // Any other character in a double-quoted string is text.
    } else if (char === "#" && (i === 0 || /[\s;&|(]/.test(command[i - 1]))) {
      const end = command.indexOf("\n", i)
      if (end < 0) break
      i = end - 1
    } else if (command.startsWith("<<<", i)) {
      i += 2
    } else if (command.startsWith("<<", i)) {
      const doc = /^<<(-?)[ \t]*(?:'([^']+)'|"([^"]+)"|\\?([\w.-]+))/.exec(command.slice(i))
      if (doc) {
        heredocs.push({ word: doc[2] ?? doc[3] ?? doc[4], tabs: doc[1] === "-" })
        i += doc[0].length - 1
      }
    } else if (char === "\n") {
      for (const { word, tabs } of heredocs.splice(0)) {
        for (let done = false; !done && i < command.length; ) {
          const end = command.indexOf("\n", i + 1)
          const line = command.slice(i + 1, end < 0 ? undefined : end)
          done = (tabs ? line.replace(/^\t+/, "") : line) === word
          i = end < 0 ? command.length : end
        }
      }
    } else if (char === "u" && open.length === 0) {
      const match = UMASK.exec(command.slice(i))
      if (match && COMMAND_START.test(command.slice(0, i)) && restricts(match[1])) return true
    }
  }

  return false
}

export default function (pi: ExtensionAPI) {
  pi.on("tool_call", async (event) => {
    if (event.toolName !== "bash") return
    const { command, name, pty } = event.input as { command?: unknown; name?: unknown; pty?: unknown }
    // A named service or pty command runs in a shell process of its own.
    if (typeof command !== "string" || name || pty) return
    if (leaksUmask(command)) return { block: true, reason: REASON }
  })
}
