function isFusionTaskCommit(message) {
  const header = /^([A-Z][A-Z0-9]*-\d+): \S/.exec(message);
  if (!header) return false;

  const trailers = message
    .trimEnd()
    .split(/\r?\n\r?\n+/)
    .slice(1)
    .flatMap((block) => block.split(/\r?\n/));
  return (
    trailers.includes(`Fusion-Task-Id: ${header[1]}`) &&
    trailers.includes("Co-authored-by: Fusion <noreply@runfusion.ai>")
  );
}

export default {
  extends: ["@commitlint/config-conventional"],
  ignores: [isFusionTaskCommit],
  // Enforce the existing format, not additional line-length or casing standards.
  rules: {
    "body-max-line-length": [0],
    "footer-max-line-length": [0],
    "header-max-length": [0],
    "subject-case": [0],
  },
};
