---
title: GitOps
slug: gitops
category: devops
kind: pattern
summary: Keep the declarative desired state of a system in Git and let software agents continuously pull it and reconcile the running system to match.
aliases:
  - Operations by Pull Request
tags:
  - devops
  - deployment
  - kubernetes
  - automation
related:
  - infrastructure-as-code
  - policy-as-code
  - immutable-infrastructure
  - build-once-deploy-many
  - deployment-pipeline
  - continuous-deployment
  - audit-trail
  - trunk-based-development
---

# GitOps

## Summary

GitOps is an operating model in which a Git repository holds the complete, declarative desired state of a system, and agents running inside the target environment continuously pull that state and reconcile the live system toward it. You change production by merging a commit, and you roll back by reverting one. Any difference between Git and reality is detected and, by default, corrected.

## Also known as

Operations by pull request, the phrase Weaveworks used when introducing the term in 2017. Tools sometimes describe the mechanism as "pull-based deployment" or "continuous reconciliation".

## Intent

Make Git the single source of truth for what should be running, make every change reviewable and revertible, and keep the running system converged on that truth automatically, without granting deployment pipelines direct write access to production.

## Problem

A platform team operates a dozen [Kubernetes](https://en.wikipedia.org/wiki/Kubernetes) clusters. Application teams deploy through a CI pipeline that runs `kubectl apply` at the end of each build. The pipeline therefore holds administrator credentials for every cluster, stored in the CI system. An engineer debugging an incident scaled a deployment down by hand and forgot to scale it back up. Another patched a ConfigMap directly to test a fix. A third ran a pipeline from a feature branch "just to try it" against staging.

A week later, nobody can say with confidence what is running in production or why. The pipeline logs show what was applied, but not what has changed since. Comparing the manifests in the repository with the cluster shows dozens of differences, some intentional and some accidental. When a cluster has to be rebuilt after a failed upgrade, the team realizes the repository is not a reliable description of it.

There are two problems tangled together. The source of truth is ambiguous, because the repository, the pipeline history, and the cluster all disagree. And deployment is push-based, so nothing notices when the system drifts after the push.

## Context and forces

- **Declarative platforms invite a declarative workflow.** Orchestrators such as Kubernetes already reconcile resources toward a declared spec; the declarations just need an authoritative home.
- **Git already provides review, history, and authorship.** Pull requests, signed commits, and branch protection are mature tools for controlling change.
- **Credentials in CI are a large attack surface.** A pipeline that can push to every cluster is a pipeline that, if compromised, can destroy every cluster.
- **Drift happens.** Humans and other tools change live systems; a one-time push never notices.
- **Rollback must be quick and obvious.** In an incident, people need one well-understood way to go back.
- **Not everything belongs in Git.** Secrets, generated values, and runtime data need separate handling.

## Solution

Describe the whole desired state declaratively and store it in Git. Run an agent (often called an operator or controller) inside or next to each target environment. The agent pulls the desired state from Git, observes the actual state, computes the difference, and applies changes until actual matches desired. It repeats this on every new commit and on a timer, so manual changes are reverted or at least reported.

The OpenGitOps project, under the Cloud Native Computing Foundation, condenses this into four principles: the desired state is **declarative**; it is **versioned and immutable**, with complete history; it is **pulled automatically** by software agents; and it is **continuously reconciled**, with agents observing actual state and applying the desired state.

The CI pipeline's role shrinks. It builds and tests artifacts, then proposes a change to the configuration repository, typically by updating an image digest. Merging that change is the deployment. The pipeline never touches the cluster.

The participants are:

- **Configuration repository**: Git repository holding manifests, Helm values, Kustomize overlays, or other declarations, usually one directory per environment.
- **Reconciliation agent**: runs in the environment, pulls desired state, diffs, applies, and reports status. Argo CD and Flux are common examples.
- **Target system**: the cluster or platform that exposes current state and accepts declarative updates.
- **CI pipeline**: builds and publishes artifacts and opens pull requests to update the configuration repository.
- **Reviewers and policies**: humans and automated checks, such as [Policy as Code](../policy-as-code/), that approve changes before merge.

## Structure

```mermaid
flowchart LR
    Dev[Engineer] -->|pull request| Config[(Config repo in Git)]
    CI[CI pipeline] -->|PR: bump image digest| Config
    CI --> Registry[(Artifact registry)]
    subgraph Cluster[Target environment]
        Agent[Reconciliation agent] -->|apply diff| Live[Running resources]
        Live -->|actual state| Agent
    end
    Agent -->|pull desired state| Config
    Live -->|pull images| Registry
    Agent -->|sync status| Config
```

Notice the direction of the arrows into the cluster: nothing outside pushes in. The agent pulls from Git and the runtime pulls images from the registry. CI writes only to Git and the registry. That inversion is the security argument for GitOps: the credentials to change production live inside production, held by an agent whose only instruction is "match this commit".

## Example

The following TypeScript is a deliberately small reconciliation agent, to show the mechanism that tools like Argo CD and Flux implement at much greater depth. It runs on an interval, resolves the latest commit on the environment's branch, compares desired and live resources by content hash, applies differences, prunes resources that were removed from Git, and reports drift.

```typescript
import { createHash } from "node:crypto";

export interface Resource {
  kind: string;
  name: string;
  spec: Record<string, unknown>;
}

export interface DesiredStateSource {
  headCommit(branch: string): Promise<string>;
  resourcesAt(commit: string, path: string): Promise<Resource[]>;
}

export interface Cluster {
  list(managedBy: string): Promise<Resource[]>;
  apply(resource: Resource, managedBy: string): Promise<void>;
  remove(resource: Resource): Promise<void>;
}

export interface SyncReport {
  commit: string;
  applied: string[];
  pruned: string[];
  driftCorrected: string[];
  inSync: boolean;
}

const keyOf = (r: Resource) => `${r.kind}/${r.name}`;

// Stable hash: sort keys so field order in YAML does not count as drift.
function digest(spec: unknown): string {
  const canonical = JSON.stringify(spec, (_k, v) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b)))
      : v,
  );
  return createHash("sha256").update(canonical).digest("hex");
}

export class Reconciler {
  private lastSyncedCommit?: string;

  constructor(
    private readonly source: DesiredStateSource,
    private readonly cluster: Cluster,
    private readonly opts: { branch: string; path: string; appName: string; prune: boolean },
  ) {}

  async reconcile(): Promise<SyncReport> {
    const commit = await this.source.headCommit(this.opts.branch);
    const desired = new Map((await this.source.resourcesAt(commit, this.opts.path)).map((r) => [keyOf(r), r]));
    const live = new Map((await this.cluster.list(this.opts.appName)).map((r) => [keyOf(r), r]));

    const applied: string[] = [];
    const driftCorrected: string[] = [];
    for (const [key, want] of desired) {
      const have = live.get(key);
      if (have && digest(have.spec) === digest(want.spec)) continue;
      await this.cluster.apply(want, this.opts.appName);
      // A difference with no new commit means someone changed the live system.
      (have && commit === this.lastSyncedCommit ? driftCorrected : applied).push(key);
    }

    const pruned: string[] = [];
    if (this.opts.prune) {
      for (const [key, have] of live) {
        if (!desired.has(key)) {
          await this.cluster.remove(have);
          pruned.push(key);
        }
      }
    }

    this.lastSyncedCommit = commit;
    return { commit, applied, pruned, driftCorrected, inSync: true };
  }
}
```

The agent runs inside the cluster with credentials scoped to its own namespace. CI never sees them.

```typescript
const reconciler = new Reconciler(gitSource, inClusterApi, {
  branch: "main",
  path: "environments/production/checkout",
  appName: "checkout",
  prune: true,
});

async function loop(): Promise<never> {
  for (;;) {
    try {
      const report = await reconciler.reconcile();
      if (report.driftCorrected.length > 0) {
        await alert(`checkout: reverted manual changes to ${report.driftCorrected.join(", ")}`);
      }
      console.info(JSON.stringify({ event: "gitops.sync", ...report }));
    } catch (error) {
      console.error(JSON.stringify({ event: "gitops.sync_failed", error: String(error) }));
    }
    await new Promise((resolve) => setTimeout(resolve, 60_000));
  }
}

void loop();

declare const gitSource: DesiredStateSource;
declare const inClusterApi: Cluster;
declare function alert(message: string): Promise<void>;
```

A release now looks like this: CI builds `checkout` and pushes the image, then opens a pull request changing `environments/staging/checkout/deployment.yaml` to the new image digest. After review and merge, the staging agent applies it within a minute. Promoting to production is a second pull request that copies the same digest into the production directory. A rollback is `git revert`.

## When to use

- Your platform accepts declarative configuration and reports current state, as Kubernetes and most cloud control planes do.
- You want a single, reviewable, revertible record of what runs in each environment.
- You manage many clusters or environments and need them to converge without per-target pipelines.
- You want to remove production credentials from CI systems.
- Drift from manual changes has caused incidents and you want it detected and corrected automatically.

## When to not use

- When the target system is imperative only, with no way to read current state or apply declaratively; you will end up writing a fragile translation layer.
- For changes that must be computed at runtime or that change constantly (autoscaler replica counts, generated passwords). Exclude those fields from reconciliation or manage them elsewhere.
- For database schema migrations and other ordered, one-way operations. Reconciliation loops assume idempotent, convergent changes; migrations need a sequenced tool, often with [Expand and Contract](../expand-and-contract/).
- When your team cannot yet keep Git healthy: long-lived branches, unreviewed merges, and secrets in history undermine the whole model.
- For a single small service on one host, where the agent and repository layout cost more than they save.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Git history is a complete, attributable record of every change | Desired state in Git is only as good as the review process around it |
| Rollback is `git revert` | Secrets need extra machinery (sealed or external secrets) |
| Drift is detected and corrected continuously | Automatic correction can fight legitimate emergency changes |
| CI no longer needs production credentials | Repository structure across many environments gets complex |
| The same mechanism manages any number of clusters | Feedback is asynchronous; "merged" is not the same as "healthy" |

The central tension is between control and immediacy. GitOps insists that every change goes through Git, which gives you review, history, and convergence, but slows the engineer who wants to change one value right now during an incident. Most teams handle it by allowing a documented break-glass path: pause reconciliation for one application, make the emergency change, then commit it to Git and resume. If the break-glass path becomes routine, you are back to an ambiguous source of truth.

## Implementation notes

- **Separate application code from configuration.** A dedicated configuration repository, or a clearly separated directory, keeps deployment history readable and lets you grant different permissions.
- **Pin by digest.** Reference container images by immutable digest, not a mutable tag like `latest`, so the commit fully determines what runs. This pairs naturally with [Build Once, Deploy Many](../build-once-deploy-many/).
- **Promote by pull request.** Model environments as directories or overlays and promote by copying a version from one to the next. Avoid long-lived per-environment branches, which drift apart; [Trunk-Based Development](../trunk-based-development/) applies to configuration too.
- **Handle secrets separately.** Store encrypted secrets in Git or reference an external store; see [Secrets Management](../secrets-management/).
- **Report health, not just sync.** A resource can match Git and still be crash-looping. Good agents report both sync status and health.
- **Ignore fields that others own.** Autoscalers, admission webhooks, and controllers write fields too; configure the agent to ignore those, or it will flap.
- **Verify before merge.** Run schema validation, policy checks, and a rendered diff in pull requests, because merge is deploy.
- **Know where GitOps sits.** [Infrastructure as Code](../infrastructure-as-code/) is the broader idea of defining infrastructure in code; GitOps is one operating model for it, defined by Git as source of truth and pull-based continuous reconciliation. A pipeline that runs `terraform apply` on merge is IaC with a Git workflow, but without continuous reconciliation it does not meet the OpenGitOps principles.

## Known uses

- Argo CD, a CNCF graduated project, reconciles Kubernetes applications from Git and shows sync and health status.
- Flux, also a CNCF graduated project, provides GitOps controllers for Kubernetes and originated at Weaveworks.
- Weaveworks coined the term in 2017, describing how it operated its own Kubernetes-based service.
- Kubernetes controllers themselves follow the same observe, diff, act loop at the level of single resources.

## Related patterns

- [Infrastructure as Code](../infrastructure-as-code/): the foundation; GitOps adds Git as the authority and pull-based continuous reconciliation.
- [Policy as Code](../policy-as-code/): automated checks on pull requests and admission controls that keep bad changes out of Git and out of the cluster.
- [Immutable Infrastructure](../immutable-infrastructure/): GitOps declares which immutable artifact should run; the platform replaces, not edits.
- [Build Once, Deploy Many](../build-once-deploy-many/): promotion by pull request moves one artifact digest through environments.
- [Deployment Pipeline](../deployment-pipeline/): in GitOps the pipeline ends at a commit instead of a deploy command.
- [Continuous Deployment](../continuous-deployment/): GitOps is one way to automate the last step.
- [Audit Trail](../audit-trail/): Git history provides one for operational changes.

## References and further reading

- OpenGitOps, "GitOps Principles v1.0.0", Cloud Native Computing Foundation. <https://opengitops.dev/>
- Alexis Richardson, "GitOps: Operations by Pull Request", Weaveworks blog, 2017. The post that introduced the term.
- Billy Yuen, Alexander Matyushentsev, Todd Ekenstam, and Jesse Suen, *GitOps and Kubernetes: Continuous Deployment with Argo CD, Jenkins X, and Flux*, Manning, 2021. <https://www.manning.com/books/gitops-and-kubernetes>
- Argo CD documentation. <https://argo-cd.readthedocs.io/en/stable/>
- Flux documentation. <https://fluxcd.io/>
- Kubernetes documentation, "Controllers". <https://kubernetes.io/docs/concepts/architecture/controller/>
- Kief Morris, *Infrastructure as Code: Dynamic Systems for the Cloud Age*, 2nd edition, O'Reilly Media, 2020.
- Wikipedia, "GitOps". <https://en.wikipedia.org/wiki/GitOps>
