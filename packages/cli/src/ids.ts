/** Accepts a bare id, a deployment hostname or a full URL: `site--abc123.example.com`. */
export function deploymentIdFrom(input: string): string | null {
  let host = input.trim();
  try {
    if (host.includes("://")) host = new URL(host).hostname;
  } catch {
    return null;
  }
  const label = host.split(".")[0] ?? "";
  const id = label.includes("--") ? label.slice(label.lastIndexOf("--") + 2) : label;
  return /^[a-z0-9]{6,32}$/.test(id) ? id : null;
}
