type Finding = {
  scope: string;
  path: string;
  rule: string;
  line: number;
  commit?: string;
  blob?: string;
};

export function findingKey(finding: Finding): string;
export function validateBaseline(value: unknown, now?: Date): Set<string>;
export function validateReport(value: unknown, status: number, stderr: string): unknown[];
