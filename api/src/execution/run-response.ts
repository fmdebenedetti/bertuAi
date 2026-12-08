import type { Run } from "@bertuai/domain";

export interface RunResponse {
  id: string;
  url: string;
  status: string;
  screenshot: string | null;
}

export function toRunResponse(run: Run): RunResponse {
  return {
    id: run.id.value,
    url: run.url.value,
    status: run.status,
    screenshot: run.screenshot
      ? Buffer.from(run.screenshot.bytes).toString("base64")
      : null,
  };
}
