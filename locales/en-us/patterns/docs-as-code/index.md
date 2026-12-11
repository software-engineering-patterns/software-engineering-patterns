---
title: Docs as Code
slug: docs-as-code
category: devops
kind: pattern
summary: Write, review, test, version, and publish documentation with the same tools and workflow you use for code, usually plain-text files in the repository built by the CI pipeline.
aliases:
  - Docs Like Code
  - Documentation as Code
tags:
  - documentation
  - continuous-integration
  - developer-experience
  - version-control
related:
  - continuous-integration
  - deployment-pipeline
  - architecture-decision-record
  - code-review
  - infrastructure-as-code
  - runbook
  - inner-source
  - policy-as-code
---

# Docs as Code

## Summary

Docs as Code treats documentation as a first-class part of the codebase. Docs live as plain-text files, usually [Markdown](https://en.wikipedia.org/wiki/Markdown) or a similar [lightweight markup language](https://en.wikipedia.org/wiki/Lightweight_markup_language), in version control next to the code they describe. They change in the same pull requests, pass the same reviews, are checked by automated tests in continuous integration, and are published by a pipeline, typically through a [static site generator](https://en.wikipedia.org/wiki/Static_site_generator).

## Also known as

Docs Like Code (the title of Anne Gentle's book on the approach), Documentation as Code.

## Intent

Keep documentation accurate and current by putting it where developers already work, giving it the same safety nets as code (review, history, automated checks, repeatable builds), and making a docs change as cheap as a code change.

## Problem

A team builds a payments API. Its reference docs live in a wiki, its architecture notes in a shared drive, and its on-call procedures in a separate knowledge base. A developer renames the `amount` field to `amountMinor` and changes its unit from dollars to cents. The code change is reviewed, tested, and shipped in an hour. The wiki page is updated three weeks later, after a partner integrates against the old docs and charges a customer one hundred times too much.

Looking closer, the documentation was never part of the change. The reviewer could not see it in the pull request. Nothing failed when the docs and the code disagreed. The wiki had no history tied to releases, so nobody could tell which version of the API a page described. Editing the wiki meant a different login, a different editor, and no preview of how a code sample would render. Developers, reasonably, did the part that was checked and put the rest on a list.

[Software documentation](https://en.wikipedia.org/wiki/Software_documentation) rots when it lives outside the feedback loops that keep code healthy. The problem is not that developers do not care; it is that the workflow makes docs optional and invisible.

## Context and forces

- **Docs and code drift.** Every code change risks making some page wrong, and the further the docs are from the code, the less likely anyone notices.
- **Developers live in their editor and repository.** A separate tool adds friction, and friction means docs get skipped.
- **Review catches errors.** Peer review is the best quality gate most teams have, but only for what appears in the diff.
- **Versions matter.** Users of version 2 and version 3 of a product need different docs, which a single live wiki handles badly.
- **Writers are not always developers.** Technical writers, support staff, and product managers contribute too, and Git can be a barrier for them.
- **Some docs need rich layout or non-technical editing.** Marketing pages and legal text may fit other tools better.

## Solution

Apply the software delivery toolchain to documentation:

- **Plain text in version control.** Write docs in Markdown, reStructuredText, or AsciiDoc, stored in the same repository as the code (or in a dedicated docs repository with the same workflow).
- **Change docs with code.** A pull request that changes behavior also changes the docs, and the review covers both. Some teams make missing docs a review blocker or part of the [Definition of Done](../definition-of-done/).
- **Automated checks in CI.** [Continuous Integration](../continuous-integration/) builds the site and runs tests: broken links, invalid front matter, spelling and style linting, code samples that compile, and generated reference docs that match the API schema.
- **Generated where possible.** API references come from OpenAPI documents, type definitions, or doc comments, so the source of truth is the code itself.
- **Automated publishing.** A [Deployment Pipeline](../deployment-pipeline/) builds the static site and publishes it on merge, with preview builds for each pull request and versioned output for each release.
- **Shared ownership.** Developers, writers, and reviewers all contribute through the same workflow, with a CODEOWNERS file or similar routing reviews to the right people.

The participants are:

- **Source files**: the docs in plain text, with metadata in front matter.
- **Repository and review process**: where changes are proposed, discussed, and approved.
- **Doc tests**: linters and checks that fail the build on errors.
- **Site generator**: turns source into HTML, PDF, or other outputs.
- **Publishing pipeline**: deploys previews and releases.
- **Contributors and owners**: write and review, with owners accountable for each area.

## Structure

```mermaid
flowchart LR
    Dev[Developer or writer] --> PR[Pull request: code and docs]
    PR --> CI[CI: build, link check, style lint, sample tests]
    CI --> Preview[Preview site]
    Preview --> Review[Review by code and docs owners]
    Review --> Merge[Merge to main]
    Merge --> Build[Static site build]
    Build --> Publish[Published, versioned docs]
```

A contributor changes code and docs together in one pull request. CI builds the docs, runs the checks, and deploys a preview so reviewers can read the rendered page, not only the diff. Reviewers approve both halves together. On merge, the pipeline builds and publishes the site; on release, it publishes a versioned copy. The loop is exactly the one the team already uses for code, which is the point.

## Example

The heart of Docs as Code in practice is a set of checks that make docs fail the build the way code does. This TypeScript script runs in CI on Node.js. It walks the `docs` directory, validates front matter (every page needs an owner and a review date), checks that relative links resolve to real files, and flags pages that have not been reviewed in a long time. It exits non-zero so the pull request cannot merge with broken docs.

```typescript
import { readFile, readdir, access } from "node:fs/promises";
import path from "node:path";

interface DocProblem {
  file: string;
  line?: number;
  message: string;
  severity: "error" | "warning";
}

interface FrontMatter {
  title?: string;
  owner?: string;
  lastReviewed?: string;
}

const STALE_AFTER_DAYS = 180;

async function* markdownFiles(dir: string): AsyncGenerator<string> {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* markdownFiles(full);
    else if (entry.name.endsWith(".md")) yield full;
  }
}

function parseFrontMatter(text: string): FrontMatter | undefined {
  const match = text.match(/^---\n([\s\S]*?)\n---\n/);
  if (!match) return undefined;
  const fields: FrontMatter = {};
  for (const line of match[1].split("\n")) {
    const [key, ...rest] = line.split(":");
    const value = rest.join(":").trim();
    if (key === "title" || key === "owner" || key === "lastReviewed") fields[key] = value;
  }
  return fields;
}

async function exists(file: string): Promise<boolean> {
  try {
    await access(file);
    return true;
  } catch {
    return false;
  }
}

export async function checkDocs(root: string, today = new Date()): Promise<DocProblem[]> {
  const problems: DocProblem[] = [];

  for await (const file of markdownFiles(root)) {
    const text = await readFile(file, "utf8");
    const fm = parseFrontMatter(text);

    if (!fm) {
      problems.push({ file, message: "Missing front matter.", severity: "error" });
    } else {
      if (!fm.title) problems.push({ file, message: "Missing title.", severity: "error" });
      if (!fm.owner) problems.push({ file, message: "Missing owner (team responsible for this page).", severity: "error" });
      const reviewed = fm.lastReviewed ? new Date(fm.lastReviewed) : undefined;
      if (!reviewed || Number.isNaN(reviewed.getTime())) {
        problems.push({ file, message: "lastReviewed must be an ISO date.", severity: "error" });
      } else {
        const ageDays = (today.getTime() - reviewed.getTime()) / 86_400_000;
        if (ageDays > STALE_AFTER_DAYS) {
          problems.push({ file, message: `Not reviewed for ${Math.floor(ageDays)} days.`, severity: "warning" });
        }
      }
    }

    const lines = text.split("\n");
    let inFence = false;
    for (const [index, line] of lines.entries()) {
      if (line.trimStart().startsWith("`".repeat(3))) inFence = !inFence;
      if (inFence) continue;
      for (const m of line.matchAll(/\]\((?!https?:|mailto:|#)([^)#\s]+)(#[^)]*)?\)/g)) {
        const target = path.resolve(path.dirname(file), m[1]);
        const candidates = [target, path.join(target, "index.md"), `${target}.md`];
        const found = (await Promise.all(candidates.map(exists))).some(Boolean);
        if (!found) problems.push({ file, line: index + 1, message: `Broken link: ${m[1]}`, severity: "error" });
      }
    }
  }
  return problems;
}

// Usage in CI, for example: npx tsx scripts/check-docs.ts
const problems = await checkDocs("docs");
for (const p of problems) {
  const where = p.line ? `${p.file}:${p.line}` : p.file;
  console.log(`${p.severity.toUpperCase()} ${where} ${p.message}`);
}
const errors = problems.filter((p) => p.severity === "error").length;
console.log(`${problems.length} problems, ${errors} errors`);
if (errors > 0) {
  throw new Error("Documentation checks failed.");
}
```

A real setup adds more checks to the same job: a prose linter such as Vale for style guide rules, a step that compiles every fenced TypeScript sample against the current library, and a diff between the published API reference and the OpenAPI document generated from the code. Each check turns a class of silent doc rot into a red build that someone has to fix before merging.

## When to use

- Developer-facing documentation: API references, SDK guides, READMEs, tutorials, and how-to guides for a product built by engineers.
- Operational docs that must match the system, such as a [Runbook](../runbook/) for each service, kept next to the service's code.
- Design records like an [Architecture Decision Record](../architecture-decision-record/), which benefit from history and review.
- Products with multiple supported versions, where docs must be published per release.
- Open-source and [Inner Source](../inner-source/) projects, where contributors already use pull requests.

## When to not use

- Content mostly maintained by people who do not use Git and cannot reasonably learn it, such as a sales team's playbooks; a wiki or CMS (content management system) will get more contributions.
- Highly visual or layout-heavy documents, such as marketing pages or print brochures, where plain text fights the medium.
- Rapid, informal team notes and meeting minutes, where review and CI add friction with no matching benefit.
- Organizations unwilling to fund the toolchain; a docs pipeline with failing, ignored checks is worse than a simple wiki.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Docs change in the same pull request as the code, so they drift less. | Git, Markdown, and pull requests are a barrier for non-developer contributors. |
| Review, history, blame, and rollback come for free from version control. | Building and maintaining the site generator and CI checks is real engineering work. |
| Automated checks catch broken links, bad samples, and style issues before readers do. | Plain text limits layout, embedded media, and real-time collaborative editing. |
| Versioned publishing matches docs to releases. | Checks can become noisy, and noisy checks get disabled. |
| Developers write more docs when the workflow is familiar. | Putting docs in the repo does not by itself make them well written or well organized. |

The central tension is between rigor and accessibility. The more you make docs behave like code, the more reliable they become for developers and the more intimidating they become for everyone else. Teams resolve it in different ways: web-based editors that open pull requests behind the scenes, technical writers who own structure and style while developers own accuracy, or a split where developer docs follow Docs as Code and other content stays in a CMS. Remember also that the pattern fixes workflow, not writing: structure frameworks such as Diátaxis and a clear style guide are still needed.

## Implementation notes

- **Docs as Code versus Infrastructure as Code and Policy as Code.** [Infrastructure as Code](../infrastructure-as-code/) and [Policy as Code](../policy-as-code/) make machine-executed definitions versionable and testable. Docs as Code applies the same workflow to text written for humans; the files are not executed, but the pipeline around them is.
- **Docs as Code versus Architecture Decision Records.** An ADR is a specific kind of document; Docs as Code is the workflow that ADRs, runbooks, and guides can all share.
- **Put ownership in the files.** An `owner` field or a CODEOWNERS entry routes reviews and gives stale pages a clear person to ask.
- **Preview every pull request.** Reviewers catch far more on the rendered page than in a Markdown diff.
- **Start with a few checks.** Link checking and build success are cheap and high value. Add style linting gradually, as warnings first, so the team does not learn to ignore red builds.
- **Generate references from source.** Hand-written API references drift; generated ones cannot, as long as the generator runs in CI.
- **Lower the contribution barrier.** An "Edit this page" link that opens the file in the hosting platform's web editor makes small fixes easy for anyone.
- **Test code samples.** Extract fenced samples and compile or run them; samples are where readers copy from, so they are where errors hurt most.

## Known uses

- Google's internal documentation system, g3doc, keeps Markdown docs next to source code; *Software Engineering at Google* describes the approach in its documentation chapter.
- The Kubernetes documentation is Markdown in a public GitHub repository, built with the Hugo static site generator and reviewed through pull requests.
- GitLab's product documentation lives in the GitLab repository and is changed alongside features.
- Read the Docs builds and hosts versioned documentation from repositories using Sphinx or MkDocs for many open-source projects.
- The Write the Docs community promotes the approach and maintains a guide to it.

## Related patterns

- [Continuous Integration](../continuous-integration/): runs the doc checks on every change.
- [Deployment Pipeline](../deployment-pipeline/): builds, previews, and publishes the docs site.
- [Code Review](../code-review/): reviews docs and code together in one pull request.
- [Architecture Decision Record](../architecture-decision-record/): a document type that fits naturally in a Docs as Code workflow.
- [Runbook](../runbook/): operational docs that benefit most from living next to the service.
- [Infrastructure as Code](../infrastructure-as-code/): the same "put it in version control and test it" idea applied to infrastructure.
- [Policy as Code](../policy-as-code/): the same idea applied to rules and compliance checks.
- [Inner Source](../inner-source/): open contribution across teams, which Docs as Code makes easy for documentation.

## References and further reading

- Anne Gentle, *Docs Like Code*, Just Write Click, 2017. <https://www.docslikecode.com/>
- Write the Docs, "Docs as Code". <https://www.writethedocs.org/guide/docs-as-code/>
- Jared Bhatti, Zachary Sarah Corleissen, Jen Lambourne, David Nunez, and Heidi Waterhouse, *Docs for Developers: An Engineer's Field Guide to Technical Writing*, Apress, 2021. <https://link.springer.com/book/10.1007/978-1-4842-7217-6>
- Titus Winters, Tom Manshreck, and Hyrum Wright, *Software Engineering at Google: Lessons Learned from Programming Over Time*, O'Reilly, 2020, chapter 10, "Documentation". <https://abseil.io/resources/swe-book/html/ch10.html>
- Andrew Etter, *Modern Technical Writing: An Introduction to Software Documentation*, self-published, 2016.
- Daniele Procida, "Diátaxis: a systematic approach to technical documentation authoring". <https://diataxis.fr/>
- Google, "Google developer documentation style guide". <https://developers.google.com/style>
- Michael Nygard, "Documenting Architecture Decisions", Cognitect blog, 2011. <https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions>
- Vale, a prose linter for documentation style. <https://vale.sh/>
