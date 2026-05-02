import { exec as nodeExec, spawn } from "node:child_process";
import { promisify } from "node:util";

const execAsync = promisify(nodeExec);

export interface ExecResult {
  stdout: string;
  stderr: string;
  exitCode: number;
}

/**
 * Run a shell command and return stdout/stderr/exitCode.
 * Does NOT throw on non-zero exit — caller decides what to do.
 * Pass `env` to inject environment variables (e.g. PRIVATE_KEY from MCP config).
 */
export async function runCommand(
  command: string,
  cwd?: string,
  timeoutMs = 120_000,
  env?: Record<string, string>,
): Promise<ExecResult> {
  try {
    const { stdout, stderr } = await execAsync(command, {
      cwd,
      timeout: timeoutMs,
      maxBuffer: 10 * 1024 * 1024, // 10 MB
      env: env ?? (process.env as Record<string, string>),
    });
    return { stdout: stdout.trim(), stderr: stderr.trim(), exitCode: 0 };
  } catch (err: unknown) {
    const error = err as { stdout?: string; stderr?: string; code?: number };
    return {
      stdout: (error.stdout ?? "").trim(),
      stderr: (error.stderr ?? String(err)).trim(),
      exitCode: error.code ?? 1,
    };
  }
}

/**
 * Run a command with streaming output (for long-running processes like `hardhat test`).
 * Collects all output and returns when process exits.
 */
export async function runCommandStreaming(
  command: string,
  args: string[],
  cwd?: string,
  timeoutMs = 180_000,
  env?: Record<string, string>,
): Promise<ExecResult> {
  return new Promise((resolve) => {
    const proc = spawn(command, args, {
      cwd,
      shell: true,
      stdio: ["ignore", "pipe", "pipe"],
      env: env ?? process.env,
    });

    let stdout = "";
    let stderr = "";

    proc.stdout?.on("data", (d: Buffer) => { stdout += d.toString(); });
    proc.stderr?.on("data", (d: Buffer) => { stderr += d.toString(); });

    const timer = setTimeout(() => {
      proc.kill("SIGTERM");
      resolve({ stdout: stdout.trim(), stderr: "Process timed out after " + timeoutMs + "ms", exitCode: 124 });
    }, timeoutMs);

    proc.on("close", (code) => {
      clearTimeout(timer);
      resolve({ stdout: stdout.trim(), stderr: stderr.trim(), exitCode: code ?? 0 });
    });
  });
}

/**
 * Check whether a CLI tool is available on PATH.
 */
export async function isAvailable(tool: string): Promise<boolean> {
  const result = await runCommand(`${tool} --version`);
  return result.exitCode === 0;
}
