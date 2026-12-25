import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { appendFile } from "node:fs/promises";
import { setTimeout as delay } from "node:timers/promises";

const app = "nimamoradirad";
const {
  LIARA_API_TOKEN: token,
  GITHUB_SHA: sha,
  GITHUB_TOKEN: githubToken,
} = process.env;
assert(
  token && githubToken && /^[a-f0-9]{40}$/.test(sha),
  "Missing deployment credentials or commit SHA",
);
// The upload from a GitHub runner to Liara sometimes stops without an error
// and the CLI then waits for ever. Two limits turn that into a failure with
// a readable message after a few minutes instead of the job timeout:
// - the CLI may not stay silent for longer than `stallSeconds`;
// - one CLI run may not take longer than `deployLimitSeconds` in total.
// A healthy deployment prints build and release progress the whole time and
// finishes in two to three minutes.
const seconds = (name, fallback) => {
  const value = Number(process.env[name] ?? fallback);
  assert(
    Number.isFinite(value) && value >= 30,
    `${name} must be a number of seconds, at least 30`,
  );
  return value;
};
const stallSeconds = seconds("LIARA_STALL_SECONDS", 240);
const deployLimitSeconds = seconds("LIARA_DEPLOY_LIMIT_SECONDS", 720);

const terminalStates = new Set([
  "READY",
  "FAILED",
  "TIMEDOUT",
  "CANCELED",
  "UNHEALTHY",
]);

async function api(path, method = "GET") {
  // Only retry reads: repeating a release-creation request can start two releases.
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(`https://api.liara.ir/${path}`, {
        method,
        headers: { Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(20000),
      });
      if (!response.ok)
        throw new Error(`Liara ${method} ${path}: HTTP ${response.status}`);
      const text = await response.text();
      return text ? JSON.parse(text) : null;
    } catch (error) {
      if (method !== "GET" || attempt === 3) throw error;
      await delay(5000);
    }
  }
}

async function isLatestCommit() {
  const response = await fetch(
    `https://api.github.com/repos/${process.env.GITHUB_REPOSITORY}/git/ref/heads/main`,
    {
      headers: {
        Authorization: `Bearer ${githubToken}`,
        Accept: "application/vnd.github+json",
      },
      signal: AbortSignal.timeout(20000),
    },
  );
  assert(response.ok, `Cannot verify main: HTTP ${response.status}`);
  return (await response.json()).object.sha === sha;
}

async function waitForIdle() {
  for (let attempt = 0; attempt < 60; attempt++) {
    const data = await api(`v1/projects/${app}/releases?count=20&page=1`);
    const active = data.releases.filter(
      (release) => !terminalStates.has(release.state),
    );
    if (!active.length) return data;
    console.log(
      `Waiting for Liara: ${active.map((release) => `${release.tag} ${release.state}`).join(", ")}`,
    );
    await delay(10000);
  }
  throw new Error(
    "Liara still has an active release; refusing to start an overlapping deployment",
  );
}

/**
 * Runs the Liara CLI and stops it when it stalls. Resolves with the exit
 * code, the tail of the output and, if the run was stopped, the reason.
 */
function runLiaraCli(args) {
  return new Promise((resolve, reject) => {
    const child = spawn("liara", args, { stdio: ["ignore", "pipe", "pipe"] });
    let output = "";
    let stalled = null;
    const stop = (reason) => {
      if (stalled) return;
      stalled = reason;
      console.error(`Stopping the Liara CLI: it ${reason}.`);
      child.kill("SIGTERM");
      // A CLI that is stuck in a socket may ignore SIGTERM.
      setTimeout(() => child.kill("SIGKILL"), 10000).unref();
    };
    const quiet = setTimeout(
      () => stop(`printed nothing for ${stallSeconds} seconds`),
      stallSeconds * 1000,
    );
    const limit = setTimeout(
      () => stop(`ran for more than ${deployLimitSeconds} seconds`),
      deployLimitSeconds * 1000,
    );
    for (const stream of [child.stdout, child.stderr]) {
      stream.on("data", (chunk) => {
        quiet.refresh();
        process.stdout.write(chunk);
        output = (output + chunk.toString()).slice(-64000);
      });
    }
    const settle = (finish) => (value) => {
      clearTimeout(quiet);
      clearTimeout(limit);
      finish(value);
    };
    child.once("error", settle(reject));
    child.once(
      "exit",
      settle((exitCode) => {
        // A helper process of a stopped CLI can keep the pipes open, which
        // would keep this script alive after it has reported the failure.
        if (stalled) for (const stream of [child.stdout, child.stderr]) stream.destroy();
        resolve({ exitCode, output, stalled });
      }),
    );
  });
}

/** The commit that an origin serves right now, or null when it cannot say. */
async function liveSha(origin) {
  try {
    const response = await fetch(new URL("/api/health", origin), {
      signal: AbortSignal.timeout(15000),
      headers: { "Cache-Control": "no-cache" },
    });
    return response.ok ? (await response.json()).sha : null;
  } catch {
    return null;
  }
}

function stalledUploadError(reason) {
  return new Error(
    `The upload to Liara stalled: the Liara CLI ${reason}, Liara has no release for this run and the live site still serves the previous commit. ` +
      `Nothing was deployed. The tested bundle is saved as the workflow artifact "liara-runtime-${sha}-${process.env.GITHUB_RUN_ATTEMPT || 1}": ` +
      "re-run this job, or download the artifact and run the same `liara deploy` command from a machine that can reach Liara.",
  );
}

async function verifyLive() {
  for (const origin of [
    "https://nimamoradirad.liara.run",
    process.env.NEXT_PUBLIC_SITE_URL || "https://nimamoradirad.com",
  ]) {
    const exitCode = await new Promise((resolve, reject) => {
      const child = spawn(
        process.execPath,
        ["deploy/verify.mjs", origin, sha, "6"],
        { stdio: "inherit" },
      );
      child.once("error", reject);
      child.once("exit", resolve);
    });
    if (exitCode !== 0) return false;
  }
  return true;
}

async function main() {
  const { project } = await api(`v1/projects/${app}`);
  if (!project.zeroDowntime) {
    const { plans } = await api("v1/me");
    const supportsZeroDowntime =
      plans.projectBundlePlans[project.planID]?.[project.bundlePlanID]
        ?.zeroDowntime;
    if (supportsZeroDowntime === false) {
      console.warn(
        "::warning::This Liara plan does not support zero downtime. Deployment may briefly restart the app. No billing changes were made.",
      );
    } else {
      await api(`v1/projects/${project._id}/zero-downtime/enable`, "POST");
      assert(
        (await api(`v1/projects/${app}`)).project.zeroDowntime,
        "Could not enable zero-downtime deployment",
      );
      console.log("Enabled Liara zero-downtime deployment");
    }
  }

  for (let attempt = 1; attempt <= 3; attempt++) {
    await waitForIdle();
    if (!(await isLatestCommit())) {
      console.log(
        "A newer main commit is queued; skipping this obsolete deployment",
      );
      await appendFile(process.env.GITHUB_OUTPUT, "deployed=false\n");
      return;
    }
    const message = `GitHub ${sha} run ${process.env.GITHUB_RUN_ID} attempt ${attempt}`;
    const {
      exitCode,
      output: cliOutput,
      stalled,
    } = await runLiaraCli([
      "deploy",
      "--path=build/liara",
      "--app=nimamoradirad",
      "--platform=docker",
      "--port=3000",
      "--build-location=germany",
      `--api-token=${token}`,
      `--message=${message}`,
      "--no-app-logs",
    ]);
    // The CLI may lose its connection after Liara accepted the upload. Settle
    // that release before retrying, so an older attempt cannot deploy later.
    const data = await waitForIdle();
    const release = data.releases.find(
      (release) => release.message === message,
    );
    if (release?.state === "READY" && release._id === data.currentRelease) {
      console.log(
        `Liara ${release.tag} is current and READY (CLI exit ${exitCode})`,
      );
      await appendFile(
        process.env.GITHUB_OUTPUT,
        `deployed=true\nrelease=${release.tag}\n`,
      );
      return;
    }
    // A stalled upload that Liara never accepted cannot become a release.
    // Retrying it would only stall again, so fail now with the reason.
    if (
      stalled &&
      !release &&
      (await liveSha("https://nimamoradirad.liara.run")) !== sha
    ) {
      throw stalledUploadError(stalled);
    }
    // Liara's CLI can finish successfully while its release list omits the
    // supplied message. The exact live build is stronger evidence in that case.
    if (await verifyLive()) {
      const current = data.releases.find(
        (candidate) => candidate._id === data.currentRelease,
      );
      console.log(
        `Verified live commit and assets on both domains (CLI exit ${exitCode})`,
      );
      await appendFile(
        process.env.GITHUB_OUTPUT,
        `deployed=true\nrelease=${current?.tag || "verified-live"}\n`,
      );
      return;
    }
    console.error(
      `Attempt ${attempt}: CLI ${stalled ? `stopped (${stalled})` : `exit ${exitCode}`}, release ${release?.state || "not found"}, live verification failed`,
    );
    if (!release && /CODE\s+(?:400|401|403|404|428)\b/.test(cliOutput)) {
      throw new Error(
        "Liara rejected the deployment configuration or credentials; retrying the same upload would not fix it",
      );
    }
    if (attempt < 3) await delay(attempt * 20000);
  }
  throw new Error(
    "Liara did not activate the expected release after three attempts",
  );
}

main().catch((error) => {
  // The annotation puts the reason on the summary page of the workflow run.
  console.error(`::error title=Deployment to Liara failed::${error.message}`);
  process.exitCode = 1;
});
