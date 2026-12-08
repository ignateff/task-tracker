import { execFileSync } from "node:child_process";

function git(args, options = {}) {
  return execFileSync("git", args, { encoding: "utf8", ...options }).trim();
}

function resolveCommit(ref) {
  return git(["rev-parse", "--verify", "--end-of-options", `${ref}^{commit}`], {
    stdio: ["ignore", "pipe", "ignore"],
  });
}

const head = resolveCommit(process.env.CHECK_COMMIT_HEAD || "HEAD");
let base = process.env.CHECK_COMMIT_BASE;
if (base && !/^0+$/.test(base)) {
  try {
    base = resolveCommit(base);
  } catch (error) {
    if (process.env.GITHUB_EVENT_NAME !== "push") throw error;
    base = undefined;
  }
} else {
  base = undefined;
}

if (!base) {
  try {
    const main = resolveCommit("origin/main");
    const common = git(["merge-base", main, head]);
    if (common !== head) base = common;
  } catch {
    // A local starter or a new push can have no remote baseline.
  }
}

const commits = git(base ? ["rev-list", `${base}..${head}`] : ["rev-list", head]);
for (const commit of commits.split("\n").filter(Boolean)) {
  const message = git(["show", "-s", "--format=%B", commit]);
  execFileSync("commitlint", ["--strict"], {
    input: message + "\n",
    stdio: ["pipe", "inherit", "inherit"],
  });
}
