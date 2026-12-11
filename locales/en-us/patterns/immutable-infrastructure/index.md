---
title: Immutable Infrastructure
slug: immutable-infrastructure
category: devops
kind: pattern
summary: Never change a running server; build a new, tested image for every change and replace the old servers with servers started from it.
aliases:
  - Immutable Server
  - Immutable Deployment
tags:
  - devops
  - deployment
  - cloud
  - reliability
related:
  - infrastructure-as-code
  - phoenix-server
  - build-once-deploy-many
  - blue-green-deployment
  - rolling-deployment
  - snowflake-server
  - immutable-object
  - gitops
---

# Immutable Infrastructure

## Summary

With immutable infrastructure, a server is never modified after it starts. Every change, whether a new application version, an operating system patch, or a configuration tweak, produces a new machine image that is tested and then rolled out by starting fresh servers and destroying the old ones. A running server's contents are exactly what its image says, for its whole life.

## Also known as

Immutable Server, the name Kief Morris used on martinfowler.com in 2013 (crediting Ben Butler-Cole with coining it). Also immutable deployment, and in container settings simply "rebuild the image, redeploy the pod".

## Intent

Remove configuration drift and untested in-place change by making the server image the unit of change, so that what runs in production is exactly what was built and tested.

## Problem

A payments team runs twenty virtual machines behind a load balancer. Deployments use a configuration management tool that connects to each machine, upgrades packages, copies the new application build, and restarts the service. Most days that works.

Then one Tuesday, the package mirror times out halfway through the run. Twelve machines have the new OpenSSL library, eight have the old one. Three of the twelve failed to restart the service because a dependency's post-install script prompted for input. The tool reports partial success. For the next hour, the fleet is a mix of versions that no test environment ever ran, and customers see intermittent TLS handshake errors that only happen on certain hosts.

Even on good days, every machine is subtly different. Each one has run a different sequence of updates, has a different set of leftover files in `/tmp`, and has a log directory of a different size. An engineer once fixed a disk-full incident by deleting files on two hosts and tuning a kernel parameter on one. None of that is in the configuration code. Over months, the fleet drifts toward a set of [Snowflake Servers](../snowflake-server/), and in-place updates become riskier precisely because nobody knows the starting state they are being applied to.

## Context and forces

- **In-place change starts from an unknown state.** An update script is tested against a clean machine, then run against one with months of history.
- **Partial failure is the hard case.** An update that fails halfway leaves a machine in a state that is neither old nor new.
- **Provisioning is cheap and fast.** On cloud platforms and container orchestrators, starting a new instance takes seconds to minutes.
- **Rollback should be trivial.** Undoing an in-place change means running another in-place change; undoing a replacement means pointing at the previous image.
- **Some things must persist.** Databases, uploaded files, and logs outlive any one server.
- **Debugging habits resist.** Engineers are used to logging in and fixing things live, and an outage at 3 a.m. makes that tempting.

## Solution

Treat the server image as a build artifact. When anything about a server needs to change, change its definition, build a new image from scratch, test that image, and deploy it by starting new instances and retiring old ones. Running servers receive no package upgrades, no configuration pushes, and no hand edits. If something is wrong, you fix the definition and roll out another image.

This forces a clean separation of what a server *is* from what it *holds*. Anything that must survive replacement (application data, user uploads, logs, metrics) goes to external services: managed databases, object storage, log aggregation. Anything that differs by environment is injected at start time through [Externalized Configuration](../externalized-configuration/), so the same image runs everywhere, as [Build Once, Deploy Many](../build-once-deploy-many/) requires. The server itself becomes disposable.

The participants are:

- **Image definition**: code that describes how to build the image (a Packer template, a Dockerfile, an image builder recipe), kept in version control.
- **Image builder**: produces a versioned, uniquely identified image (a machine image ID or a container image digest).
- **Image registry**: stores images and their test results, so deployment can refuse anything untested.
- **Fleet manager**: an autoscaling group, a managed instance group, or a container orchestrator that starts instances from a given image.
- **Rollout controller**: starts new instances, waits for health, shifts traffic, and terminates old instances.
- **External state stores**: databases, object storage, and log pipelines that outlive instances.

## Structure

```mermaid
flowchart LR
    Def[Image definition in Git] --> Build[Image builder]
    Build --> Img[Image v42]
    Img --> Test[Automated tests]
    Test -->|passed| Reg[(Image registry)]
    Reg --> Roll[Rollout controller]
    Roll -->|start| New[Instances from v42]
    Roll -->|drain and terminate| Old[Instances from v41]
    LB[Load balancer] --> New
    New --> Data[(External data stores)]
    Old --> Data
```

A change to the image definition triggers a build. The resulting image is tested and recorded in the registry. The rollout controller launches instances from the new image, waits until they pass health checks, moves traffic to them, then drains and terminates instances from the old image. Data lives outside the instances, so neither generation owns it. Rolling back means running the same rollout with the previous image ID.

## Example

The infrastructure itself (image builds, autoscaling groups) is configured with tools such as Packer and an [Infrastructure as Code](../infrastructure-as-code/) definition. The TypeScript below is the rollout controller that a deployment job runs. It refuses untested images, replaces a fleet without modifying any running instance, and rolls back by simply not completing the switch.

```typescript
export interface ImageRecord {
  imageId: string;          // for example "ami-0a1b2c3d" or "sha256:..."
  sourceCommit: string;
  builtAt: Date;
  testsPassed: boolean;
}

export interface InstanceGroup {
  groupId: string;
  imageId: string;
  instanceIds: string[];
}

export interface ImageRegistry {
  find(imageId: string): Promise<ImageRecord | undefined>;
}

export interface Fleet {
  current(service: string): Promise<InstanceGroup | undefined>;
  launchGroup(service: string, imageId: string, size: number): Promise<InstanceGroup>;
  waitUntilHealthy(group: InstanceGroup, timeoutMs: number): Promise<boolean>;
  routeTraffic(service: string, groupId: string): Promise<void>;
  drainAndTerminate(group: InstanceGroup): Promise<void>;
}

export class UntestedImageError extends Error {
  constructor(imageId: string) {
    super(`Image ${imageId} has no passing test record; refusing to deploy`);
    this.name = "UntestedImageError";
  }
}

export type RolloutResult =
  | { outcome: "replaced"; previousImageId?: string; newGroupId: string }
  | { outcome: "unchanged"; reason: string }
  | { outcome: "aborted"; reason: string };

export async function rollOut(
  service: string,
  imageId: string,
  size: number,
  deps: { registry: ImageRegistry; fleet: Fleet; log: (msg: string) => void },
): Promise<RolloutResult> {
  const { registry, fleet, log } = deps;

  const image = await registry.find(imageId);
  if (!image?.testsPassed) throw new UntestedImageError(imageId);

  const old = await fleet.current(service);
  if (old?.imageId === imageId) return { outcome: "unchanged", reason: "already running this image" };

  // Never touch the old instances: build a complete new generation beside them.
  const next = await fleet.launchGroup(service, imageId, size);
  log(`${service}: launched ${next.instanceIds.length} instances from ${imageId}`);

  const healthy = await fleet.waitUntilHealthy(next, 10 * 60_000);
  if (!healthy) {
    // The old generation is still serving; discarding the new one is the rollback.
    await fleet.drainAndTerminate(next);
    return { outcome: "aborted", reason: `${imageId} failed health checks` };
  }

  await fleet.routeTraffic(service, next.groupId);
  log(`${service}: traffic now on ${next.groupId}`);

  if (old) await fleet.drainAndTerminate(old);
  return { outcome: "replaced", previousImageId: old?.imageId, newGroupId: next.groupId };
}
```

A security patch uses exactly the same path as a feature release. The pipeline rebuilds the image with the patched base, runs the tests, and calls the controller:

```typescript
const result = await rollOut("payments-api", "ami-0f3e9c1d2b7a64e58", 20, {
  registry: imageRegistry,
  fleet: autoscalingFleet,
  log: (msg) => console.info(msg),
});

if (result.outcome === "aborted") {
  await notifyOnCall(`payments-api rollout aborted: ${result.reason}`);
  process.exitCode = 1;
}

declare const imageRegistry: ImageRegistry;
declare const autoscalingFleet: Fleet;
declare function notifyOnCall(message: string): Promise<void>;
```

Notice what is absent: there is no "update package" or "copy file" step anywhere. The only verbs are launch, route, and terminate.

## When to use

- Your platform can start new instances quickly from images: cloud virtual machines, containers, or serverless functions.
- You run fleets of interchangeable, stateless application servers behind a load balancer.
- You have suffered from partial deployments, version skew between hosts, or unexplained differences between servers.
- You want rollback to be fast and boring: redeploy the previous image.
- Security requires a clear inventory of exactly what software runs where.

## When to not use

- For stateful single-instance systems, such as a self-managed database primary, where replacement means a data migration or failover each time. Apply immutability to the stateless tier and manage the stateful tier with care.
- When images take hours to build and test and you need many urgent fixes a day; fix the pipeline first, or the pressure to patch in place will win.
- On physical hardware with slow provisioning, where replacing a machine takes days. Use [Configuration Synchronization](https://martinfowler.com/bliki/ConfigurationSynchronization.html) there and rebuild periodically instead.
- When the application keeps important state on local disk and cannot yet externalize it.

## Trade-offs

| Pros | Cons |
| --- | --- |
| No drift: every instance matches its image exactly | Every change, however small, needs a full image build and rollout |
| Partial failures leave the old generation serving | Requires externalizing all state, logs, and configuration |
| Rollback is redeploying the previous image | Image storage and build pipelines cost time and money |
| Images are tested artifacts, so production runs what was tested | Live debugging is harder; you cannot simply log in and fix |
| Clear inventory and provenance of what runs where | Long-lived connections and caches are lost on each replacement |

The central tension is between the speed of a direct fix and the safety of a tested replacement. Editing a config file on a running server takes a minute; building, testing, and rolling out an image might take twenty. Immutable infrastructure bets that the twenty-minute path is worth it every time, because it removes an entire class of "works on this host but not that one" failures. The bet pays off only if the image pipeline is fast and reliable. If it is slow, people will find ways to patch in place, and you will have the costs of both approaches and the benefits of neither.

## Implementation notes

- **Lock the door.** Disable or audit interactive login on production instances. Allow break-glass access for diagnosis, and treat any instance someone logged into as tainted: replace it afterward.
- **Make images fast to build.** Layer them: a base image with the operating system and hardening, rebuilt weekly; an application image on top, rebuilt on every commit.
- **Inject configuration at start.** Environment variables, a configuration service, or mounted files keep one image valid for every environment.
- **Choose a rollout strategy.** The example swaps whole groups, which is a [Blue-Green Deployment](../blue-green-deployment/). Replacing instances in batches is a [Rolling Deployment](../rolling-deployment/). Both fit immutable infrastructure.
- **Ship logs off the box.** If a log only exists on an instance, it disappears with the instance.
- **Keep old images for a while.** Retain enough previous images to roll back, and garbage-collect the rest.
- **Do not confuse it with Phoenix Server.** [Phoenix Server](../phoenix-server/) rebuilds servers on a schedule to wipe out drift; immutable infrastructure forbids the drift in the first place. They work well together: immutable servers that are also recycled regularly pick up base-image patches without waiting for an application release.
- **Code-level cousin.** [Immutable Object](../immutable-object/) applies the same idea to values in a program: replace, do not mutate.

## Known uses

- Docker containers deployed on Kubernetes follow this model by default: a change to a pod's image creates new pods and terminates old ones.
- Netflix built Amazon Machine Images for each application release and deployed them as new autoscaling groups, an approach later embodied in its Spinnaker delivery platform.
- HashiCorp Packer builds machine images for many clouds from a single template.
- AWS EC2 Auto Scaling instance refresh replaces instances in a group with ones launched from an updated launch template.
- Container-optimized operating systems such as Bottlerocket and Flatcar Container Linux ship as read-only, image-based systems updated by replacing the whole image.

## Related patterns

- [Infrastructure as Code](../infrastructure-as-code/): defines the images and fleets; immutability decides they are replaced, not edited.
- [Phoenix Server](../phoenix-server/): periodic rebuilding; complementary to, and weaker than, never mutating at all.
- [Build Once, Deploy Many](../build-once-deploy-many/): the same artifact-promotion discipline applied to the application build.
- [Blue-Green Deployment](../blue-green-deployment/) and [Rolling Deployment](../rolling-deployment/): rollout strategies for swapping one generation for the next.
- [Snowflake Server](../snowflake-server/): the anti-pattern this prevents.
- [GitOps](../gitops/): a common way to declare which image version should run.
- [Immutable Object](../immutable-object/): the same principle at the level of program values.

## References and further reading

- Kief Morris, "ImmutableServer", martinfowler.com, 2013. <https://martinfowler.com/bliki/ImmutableServer.html>
- Martin Fowler, "PhoenixServer", martinfowler.com, 2012. <https://martinfowler.com/bliki/PhoenixServer.html>
- Martin Fowler, "ConfigurationSynchronization", martinfowler.com, 2012. <https://martinfowler.com/bliki/ConfigurationSynchronization.html>
- Kief Morris, *Infrastructure as Code: Dynamic Systems for the Cloud Age*, 2nd edition, O'Reilly Media, 2020.
- Chad Fowler, "Trash Your Servers and Burn Your Code: Immutable Infrastructure and Disposable Components", blog post, 2013. An early, widely cited argument for the approach.
- Jez Humble and David Farley, *Continuous Delivery*, Addison-Wesley, 2010. <https://martinfowler.com/books/continuousDelivery.html>
- HashiCorp, Packer documentation. <https://developer.hashicorp.com/packer/docs>
- AWS, "Use an instance refresh to update instances in an Auto Scaling group", Amazon EC2 Auto Scaling User Guide. <https://docs.aws.amazon.com/autoscaling/ec2/userguide/asg-instance-refresh.html>
