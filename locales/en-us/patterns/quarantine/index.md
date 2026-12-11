---
title: Quarantine
slug: quarantine
category: cloud
kind: pattern
summary: Hold third-party artifacts such as packages, container images, and OS images in an isolated area until an automated process verifies them and marks them safe to use.
aliases:
  - Artifact Quarantine
  - Dependency Quarantine
tags:
  - security
  - supply-chain
  - devops
  - governance
related:
  - gatekeeper
  - defense-in-depth
  - deployment-pipeline
  - policy-as-code
  - sandbox
  - build-once-deploy-many
  - zero-trust-architecture
---

# Quarantine

## Summary

The Quarantine pattern treats every artifact that comes from outside your team as untrusted until proven otherwise. New packages, container images, infrastructure modules, and vendor images land in an isolated store, pass a defined set of automated checks, and only then are published to a trusted store that builds and deployments are allowed to use. Anything that fails stays locked away.

## Also known as

Artifact quarantine and dependency quarantine. Repository products often call the enforcement point a repository firewall.

## Intent

Ensure that third-party software enters your workload only after it has been verified against explicit, organization-approved criteria, and make it impossible to consume an artifact that has not passed.

## Problem

A platform team runs a few hundred services. Developers add npm packages, pull base images from public container registries, and copy Terraform modules from community repositories whenever they need them. Builds fetch dependencies straight from the public internet.

One Monday a popular package that a logging library depends on publishes a new patch version. The maintainer's account was compromised, and the new version contains a post-install script that reads environment variables and sends them to a remote server. Because the services pin only major versions, every build that runs that day pulls the new patch. The CI runners hold deployment credentials in their environment. By the time someone notices the advisory, dozens of builds have executed the script.

Nothing in the team's own code was wrong. The weakness was the path by which outside code reached their systems: there was no checkpoint between "someone published this" and "our build executed it." Real incidents of this shape, such as typosquatted packages, hijacked maintainer accounts, and dependency confusion attacks, are collectively known as [supply chain attacks](https://en.wikipedia.org/wiki/Supply_chain_attack). Scanning the finished application later finds some problems, but by then the malicious code has already run on your build infrastructure.

## Context and forces

- **Third-party software is unavoidable.** Modern applications are mostly open-source dependencies, public base images, and vendor components.
- **Public sources are not under your control.** Packages can be replaced, yanked, typosquatted, or published from a stolen account.
- **Developers need speed.** A process that takes a week to approve a patch release will be bypassed.
- **Checks depend on the artifact type.** Verifying an OS image is different from verifying a Python wheel or a Helm chart.
- **Trust decays.** An artifact that was clean yesterday can have a critical vulnerability disclosed tomorrow.
- **Enforcement must be technical.** A policy that says "only use approved packages" is ignored unless builds physically cannot reach unapproved ones.
- **Central versus local ownership.** A central team can standardize the process, but each workload may have extra requirements.

## Solution

Split artifact storage into two zones and put an automated verification process between them.

1. **Request.** A consumer (a developer, a pipeline, or a dependency bot) asks for an artifact by source and exact version or digest. Nothing is usable yet.
2. **Ingest.** The quarantine process checks that the request is authorized, fetches the artifact from the external source, and stores it in an untrusted store that builds cannot read.
3. **Verify.** A series of checks runs against the artifact. Typical checks include integrity (the hash matches what the source published), provenance (a valid signature or attestation from the expected publisher), known vulnerabilities, malware detection, license compatibility, and type-specific rules such as "no install scripts" or "image runs as non-root."
4. **Decide and publish.** If every required check passes, the artifact is copied unchanged into a trusted store, annotated with a verification report. The report records what was checked, the results, and an expiry date after which the verdict is no longer valid. If any check fails, the artifact stays in quarantine and the requester is told why.
5. **Signal.** The process emits an event so that consumers and dashboards know the artifact is available or rejected.

Consumers are configured to resolve dependencies only from the trusted store. Network and identity controls make the untrusted store and the public internet unreachable from build agents.

The quarantine never modifies the artifact. It decides, it does not repair. Fixing a vulnerable dependency means requesting a newer version and putting that through quarantine too.

The participants are:

- **Consumer**: requests artifacts and uses only trusted ones.
- **External source**: a public registry, vendor download site, or community repository.
- **Untrusted store**: an isolated holding area for fetched but unverified artifacts.
- **Verification pipeline**: the configurable set of checks, often defined with [Policy as Code](../policy-as-code/).
- **Trusted store**: the internal registry or feed that builds and deployments consume from.
- **Verification report**: the signed or stored evidence of each decision, with an expiry.

## Structure

```mermaid
flowchart LR
    Dev[Consumer] -->|1. request name@version| Intake[Quarantine intake]
    Intake -->|2. fetch| Public[(Public registry)]
    Intake -->|store| Untrusted[(Untrusted store)]
    Untrusted --> Checks{3. Verification checks}
    Checks -->|pass| Trusted[(Trusted registry)]
    Checks -->|fail| Rejected[Rejected, reason recorded]
    Trusted -->|5. event: available| Dev
    Build[Build agents] -->|resolve only| Trusted
    Build -.-x|blocked by network policy| Public
```

The consumer asks for a specific artifact. The intake fetches it into the untrusted store. Checks run there, where nothing can execute it as part of a build. Passing artifacts are copied, byte for byte, into the trusted registry with their report; failing ones are recorded with the reason. Build agents can reach only the trusted registry, which is the piece that turns a policy into an enforced control.

## Example

This TypeScript service handles quarantine requests for npm packages. Each check is a small function returning a verdict, so different artifact types can plug in different check lists. The registry and scanners are interfaces, since in practice they are external products.

```typescript
type Verdict = { check: string; passed: boolean; severity: "blocking" | "advisory"; detail: string };

interface ArtifactRef { ecosystem: "npm"; name: string; version: string }

interface FetchedArtifact {
  ref: ArtifactRef;
  tarball: Uint8Array;
  sha512: string;            // computed locally, base64
  publishedIntegrity: string; // what the registry metadata claims
  manifest: { scripts?: Record<string, string>; license?: string };
  attestation?: { issuer: string; subject: string };
}

interface VerificationReport {
  ref: ArtifactRef;
  sha512: string;
  verdicts: Verdict[];
  trusted: boolean;
  verifiedAt: string;
  expiresAt: string;
}

type Check = (artifact: FetchedArtifact) => Promise<Verdict>;

interface QuarantineDeps {
  fetchFromUpstream(ref: ArtifactRef): Promise<FetchedArtifact>;
  saveUntrusted(artifact: FetchedArtifact): Promise<void>;
  publishTrusted(artifact: FetchedArtifact, report: VerificationReport): Promise<void>;
  recordRejection(report: VerificationReport): Promise<void>;
  emit(event: { type: "ArtifactTrusted" | "ArtifactRejected"; report: VerificationReport }): Promise<void>;
  now(): Date;
}

export class PackageQuarantine {
  constructor(
    private readonly deps: QuarantineDeps,
    private readonly checks: Check[],
    private readonly validityDays = 30,
  ) {}

  async process(ref: ArtifactRef): Promise<VerificationReport> {
    if (!/^\d+\.\d+\.\d+(-[\w.]+)?$/.test(ref.version)) {
      throw new Error(`Exact versions only; got "${ref.version}"`);
    }
    const artifact = await this.deps.fetchFromUpstream(ref);
    await this.deps.saveUntrusted(artifact);

    // Run every check so the report is complete, even after a failure.
    const verdicts = await Promise.all(
      this.checks.map((check) =>
        check(artifact).catch((error: unknown): Verdict => ({
          check: check.name || "unknown",
          passed: false, // a check that crashes is a failure, never a pass
          severity: "blocking",
          detail: `check errored: ${String(error)}`,
        })),
      ),
    );

    const now = this.deps.now();
    const report: VerificationReport = {
      ref,
      sha512: artifact.sha512,
      verdicts,
      trusted: verdicts.every((v) => v.passed || v.severity === "advisory"),
      verifiedAt: now.toISOString(),
      expiresAt: new Date(now.getTime() + this.validityDays * 86_400_000).toISOString(),
    };

    if (report.trusted) {
      await this.deps.publishTrusted(artifact, report);
      await this.deps.emit({ type: "ArtifactTrusted", report });
    } else {
      await this.deps.recordRejection(report);
      await this.deps.emit({ type: "ArtifactRejected", report });
    }
    return report;
  }
}
```

The checks themselves are ordinary functions. These four cover integrity, provenance, install-time code execution, and known vulnerabilities:

```typescript
declare const vulnerabilityDb: { lookup(ref: ArtifactRef): Promise<{ id: string; cvss: number }[]> };

const integrityMatches: Check = async function integrityMatches(a) {
  const ok = a.publishedIntegrity === `sha512-${a.sha512}`;
  return { check: "integrity", passed: ok, severity: "blocking", detail: ok ? "hash matches" : "hash mismatch" };
};

const hasProvenance: Check = async function hasProvenance(a) {
  const ok = a.attestation !== undefined && a.attestation.issuer.startsWith("https://");
  return { check: "provenance", passed: ok, severity: "advisory", detail: ok ? `attested by ${a.attestation!.issuer}` : "no attestation" };
};

const noInstallScripts: Check = async function noInstallScripts(a) {
  const risky = ["preinstall", "install", "postinstall"].filter((s) => a.manifest.scripts?.[s]);
  return { check: "install-scripts", passed: risky.length === 0, severity: "blocking", detail: risky.join(", ") || "none" };
};

const noCriticalVulns: Check = async function noCriticalVulns(a) {
  const critical = (await vulnerabilityDb.lookup(a.ref)).filter((v) => v.cvss >= 9);
  return { check: "vulnerabilities", passed: critical.length === 0, severity: "blocking", detail: critical.map((v) => v.id).join(", ") || "no critical findings" };
};

declare const deps: QuarantineDeps;
const quarantine = new PackageQuarantine(deps, [integrityMatches, hasProvenance, noInstallScripts, noCriticalVulns]);

const report = await quarantine.process({ ecosystem: "npm", name: "date-fns", version: "3.6.0" });
console.log(report.trusted ? "available in internal registry" : report.verdicts.filter((v) => !v.passed));
```

On the consuming side, the build's package manager points at the trusted registry only, and a pipeline step re-checks that every resolved artifact has a report that has not expired. That second check handles the "trust decays" force: an artifact approved 40 days ago must be re-verified before the next release uses it.

## When to use

- Your workload consumes artifacts built outside your team: open-source packages, public container images, community infrastructure modules, or vendor OS images and installers.
- A compromised dependency would have serious consequences, such as access to production credentials, customer data, or regulated systems.
- You must demonstrate to auditors or customers which third-party components were approved, by whom, and on what evidence.
- Many teams consume the same external sources and would benefit from one shared, standardized verification process.
- You already run an internal artifact registry or mirror and can make it the only reachable source.

## When to not use

- For artifacts your own pipeline builds from your own source. Those need signing and promotion through a [Deployment Pipeline](../deployment-pipeline/), where [Build Once, Deploy Many](../build-once-deploy-many/) keeps the tested bytes identical, not quarantine.
- For validating untrusted requests or data at runtime. That is the job of a [Gatekeeper](../gatekeeper/) or input validation, not an artifact process.
- When the team has no agreed validation rules. A quarantine with vague criteria either approves everything or blocks everything.
- For throwaway prototypes with no secrets and no production path, where the overhead outweighs the risk.
- As a replacement for continuous scanning. Passing quarantine is a point-in-time verdict, not a permanent guarantee.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Untrusted code never reaches builds or production unchecked | Adds latency between "a new version exists" and "we can use it" |
| Creates an auditable record of every third-party artifact | Requires running and securing two stores and a verification pipeline |
| Centralizes supply chain checks instead of repeating them per team | False positives block developers and invite workarounds |
| Enforced by network and identity controls, not by goodwill | Urgent security patches must also wait for quarantine unless there is a fast path |
| Expiring reports force periodic re-evaluation | Checks only find known problems; novel malware may pass |

The central tension is between safety and developer flow. Every check you add lowers the risk of a malicious or vulnerable artifact, and every check also adds delay and another way for a legitimate request to be rejected. If quarantine is slow or opaque, developers will vendor code by hand or find another path to the internet, and you end up less safe than before. Keep it fast and self-service: automated checks, minutes not days, clear rejection reasons, and an expedited path for critical security fixes that still runs the blocking checks.

## Implementation notes

- **Request exact versions or digests.** Quarantining "latest" is meaningless; the artifact a tag points to can change after approval.
- **Never execute during verification unless sandboxed.** Some checks, such as dynamic malware analysis, need to run the artifact. Do that in a disposable, network-restricted [Sandbox](../sandbox/), never on shared build agents.
- **Fail closed.** A check that crashes or times out is a failure. An artifact with an incomplete report is not trusted.
- **Make bypass hard.** Block build agents' direct internet access, and use identity controls so only the quarantine process can write to the trusted store. This is where [Defense in Depth](../defense-in-depth/) and [Zero Trust Architecture](../zero-trust-architecture/) meet the pattern.
- **Re-scan trusted artifacts.** New vulnerabilities are disclosed daily. Re-run checks on stored artifacts and revoke trust when a blocking finding appears.
- **Separate it from flaky-test quarantine.** Teams also "quarantine" unreliable tests by moving them out of the main suite. That practice shares the name, not the purpose.
- **Consider buying it.** Repository firewall products and curated open-source catalogs implement much of this. Weigh their cost against running your own process.
- **Test with known-bad samples.** Keep a small set of deliberately failing artifacts (wrong hash, install scripts, known critical vulnerability) and run them through quarantine regularly to prove the checks still block.

## Known uses

- Microsoft's Azure Architecture Center documents the pattern for container images, packages, infrastructure-as-code modules, and OS images.
- The Secure Supply Chain Consumption Framework (S2C2F), now maintained under the Open Source Security Foundation (OpenSSF), recommends ingesting open-source dependencies through internal mirrors and scanning them before use.
- Sonatype's repository firewall product can quarantine open-source components that violate policy before they reach a repository manager.
- Email security products quarantine suspicious messages for review before delivery, an older application of the same idea.

## Related patterns

- [Gatekeeper](../gatekeeper/): validates and sanitizes runtime requests at the edge; Quarantine validates software artifacts before they enter the build.
- [Defense in Depth](../defense-in-depth/): Quarantine is one layer, followed by continuous scanning and runtime controls.
- [Deployment Pipeline](../deployment-pipeline/): consumes only trusted artifacts and adds its own checks before release.
- [Policy as Code](../policy-as-code/): expresses the verification rules so they are versioned, reviewed, and testable.
- [Sandbox](../sandbox/): the isolated environment for checks that must execute an artifact.
- [Build Once, Deploy Many](../build-once-deploy-many/): the internal counterpart, keeping your own artifacts unchanged from build to production.
- [Zero Trust Architecture](../zero-trust-architecture/): the broader stance of never trusting an input because of where it came from.

## References and further reading

- Microsoft, "Quarantine pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/quarantine>
- Microsoft, "Gatekeeper pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/gatekeeper>
- OpenSSF, "Secure Supply Chain Consumption Framework (S2C2F)". <https://github.com/ossf/s2c2f>
- OpenSSF, "SLSA: Supply-chain Levels for Software Artifacts". <https://slsa.dev/>
- National Institute of Standards and Technology, *Cybersecurity Supply Chain Risk Management Practices for Systems and Organizations*, NIST Special Publication 800-161 Revision 1, 2022.
- National Institute of Standards and Technology, *Secure Software Development Framework (SSDF) Version 1.1*, NIST Special Publication 800-218, 2022.
- Marc Ohm, Henrik Plate, Arnold Sykosch, and Michael Meier, "Backstabber's Knife Collection: A Review of Open Source Software Supply Chain Attacks", DIMVA 2020, Springer, 2020.
- Wikipedia, "Supply chain attack". <https://en.wikipedia.org/wiki/Supply_chain_attack>
