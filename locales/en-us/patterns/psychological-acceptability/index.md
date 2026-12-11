---
title: Psychological Acceptability
slug: psychological-acceptability
category: security
kind: pattern
summary: Design security mechanisms so that the secure path is the easy, natural one and matches how people already think about what they want to protect.
aliases:
  - Usable security
  - Ease of safe use
tags:
  - saltzer-schroeder
  - usability
  - human-factors
  - ux
related:
  - secure-by-default
  - fail-safe-defaults
  - multi-factor-authentication
  - single-sign-on
  - economy-of-mechanism
  - principle-of-least-privilege
  - separation-of-privilege
---

# Psychological Acceptability

## Summary

Psychological acceptability says that a protection mechanism only works if people use it correctly, routinely, and without heroic effort. Design the interface so that the secure choice is the easy one, express controls in the terms people already think in, and spend friction only where the risk justifies it. A mechanism that users route around provides no protection at all, however strong it looks on paper.

## Also known as

Usable security, ease of safe use. The research field that grew out of this principle is called [usable security](https://en.wikipedia.org/wiki/Usable_security).

## Intent

Make the protection mechanism fit the people who use it, so that correct use is the path of least resistance and mistakes caused by confusion or fatigue become rare.

## Problem

Saltzer and Schroeder stated the principle in 1975: "It is essential that the human interface be designed for ease of use, so that users routinely and automatically apply the protection mechanisms correctly." They added a second, often forgotten point: "to the extent that the user's mental image of his protection goals matches the mechanisms he must use, mistakes will be minimized."

Consider a document-sharing feature in a company's internal wiki. The engineers exposed the real access-control model directly: a dialog with a principal field and checkboxes for `read`, `write`, `comment`, `share`, and `inherit`, plus a separate "public link" toggle on another tab. A product manager wants to let three colleagues comment on a quarterly forecast. They are not sure whether `comment` implies `read`, so they tick everything. To be safe from a "can't open it" email on a Friday night, they also flip on the public link. The forecast is now editable and re-shareable by anyone who sees the link, which ends up pasted into a vendor's support ticket.

Nobody in this story was careless in the usual sense. The mechanism asked people to translate "let these three people comment" into a specification language that did not match their goal, and the cost of getting it slightly wrong in the restrictive direction (an annoyed colleague) felt bigger than the cost of getting it wrong in the permissive direction (an invisible exposure). Saltzer and Schroeder predicted exactly this: "If he must translate his image of his protection needs into a radically different specification language, he will make errors."

## Context and forces

- **People have goals other than security.** They want to finish their work. Security that blocks work gets bypassed: passwords on sticky notes, shared accounts, disabled warnings.
- **Users act on mental models, not on mechanisms.** People think in terms of "my team", "this document", and "for a week", not in principals, permission bits, and inheritance.
- **Friction is a budget.** Every prompt, warning, and confirmation spends attention. Spend it everywhere and it runs out, which is [alarm fatigue](https://en.wikipedia.org/wiki/Alarm_fatigue) applied to software.
- **Errors are asymmetric in perception.** A too-restrictive setting causes a visible complaint today; a too-permissive one causes an invisible risk that may never surface.
- **Expert controls still matter.** Administrators need precise, auditable settings. Hiding them entirely makes the system less safe for the people who run it.
- **Strength and usability can align.** Passkeys are both stronger and easier than passwords; the trade-off is not always a trade.

## Solution

Treat the human as part of the protection system and design for them. Four moves do most of the work.

1. **Model intents, not mechanisms.** Offer choices in the user's vocabulary ("people in Acme can view") and translate them into the underlying access-control entries in code that you can review and test.
2. **Make the secure path the default and the shortest.** The fewest clicks should lead to a safe result. Riskier options exist, but they take deliberate action. This overlaps with [Secure by Default](../secure-by-default/), which is about the shipped configuration; psychological acceptability is about every interaction after that.
3. **Show consequences in plain language before they happen.** A one-sentence preview ("Anyone with the link can edit this until you turn it off") catches more errors than any number of checkboxes.
4. **Scale friction to risk.** No prompt for low-risk actions, a confirmation for moderate ones, and a deliberate step (retyping a name, a fresh second factor) for actions that are dangerous and hard to undo.

The participants are:

- **User**: a person with a goal and a mental model of what they want to protect.
- **Intent model**: the vocabulary the interface offers, chosen to match the user's mental model.
- **Translator**: code that maps an intent to the precise mechanism (access-control entries, token scopes, firewall rules).
- **Consequence preview**: a plain-language description generated from the same intent, so what users read is what the system does.
- **Friction policy**: decides how much confirmation an action needs from its risk.

## Structure

```mermaid
flowchart LR
    U[User goal] --> I[Intent model]
    I --> P[Consequence preview]
    I --> F[Friction policy]
    F -->|none, confirm, or retype| C[Commit]
    P --> U
    C --> T[Translator]
    T --> A[(Access-control entries)]
```

The user expresses a goal through the intent model. The system shows a preview derived from that intent and asks for confirmation in proportion to risk. Only then does the translator produce the low-level access-control entries. Because the preview and the translation come from the same intent object, the sentence the user reads cannot drift from what the system enforces.

## Example

This sharing service replaces the permission-bit dialog with intents. The preview sentence, the friction level, and the access-control list are all derived from one value.

```typescript
type Audience =
  | { kind: "people"; emails: readonly string[] }
  | { kind: "organization"; domain: string }
  | { kind: "anyone-with-link" };

type Access = "view" | "comment" | "edit";
type Sensitivity = "public" | "internal" | "confidential";

export interface ShareIntent {
  documentId: string;
  documentTitle: string;
  audience: Audience;
  access: Access;
  expiresInDays: number | null;
}

type Permission = "read" | "comment" | "write";

interface AclEntry {
  principal: string;
  permissions: readonly Permission[];
  expiresAt: Date | null;
}

const PERMISSIONS: Record<Access, readonly Permission[]> = {
  view: ["read"],
  comment: ["read", "comment"],
  edit: ["read", "comment", "write"],
};

const ACCESS_VERB: Record<Access, string> = { view: "view", comment: "view and comment on", edit: "edit" };

export function toAcl(intent: ShareIntent, now: Date): AclEntry[] {
  const expiresAt = intent.expiresInDays === null ? null : new Date(now.getTime() + intent.expiresInDays * 86_400_000);
  const permissions = PERMISSIONS[intent.access]; // never grants "share": re-sharing is an owner decision
  switch (intent.audience.kind) {
    case "people":
      return intent.audience.emails.map((email) => ({ principal: `user:${email.toLowerCase()}`, permissions, expiresAt }));
    case "organization":
      return [{ principal: `domain:${intent.audience.domain}`, permissions, expiresAt }];
    case "anyone-with-link":
      return [{ principal: "link:bearer", permissions, expiresAt }];
  }
}

export function describe(intent: ShareIntent, now: Date): string {
  const who =
    intent.audience.kind === "people"
      ? intent.audience.emails.length === 1
        ? intent.audience.emails[0]
        : `${intent.audience.emails.length} people you named`
      : intent.audience.kind === "organization"
        ? `Anyone signed in with an @${intent.audience.domain} account`
        : "Anyone who has the link, including people outside your company,";
  const until =
    intent.expiresInDays === null
      ? "until you turn it off"
      : `until ${new Date(now.getTime() + intent.expiresInDays * 86_400_000).toDateString()}`;
  return `${who} can ${ACCESS_VERB[intent.access]} "${intent.documentTitle}" ${until}.`;
}

export type Friction =
  | { kind: "none" }
  | { kind: "confirm"; message: string }
  | { kind: "retype-title"; message: string };

export function frictionFor(intent: ShareIntent, sensitivity: Sensitivity): Friction {
  const external = intent.audience.kind === "anyone-with-link";
  if (sensitivity === "confidential" && external) {
    return { kind: "retype-title", message: "This document is confidential. Type its title to share it outside the company." };
  }
  if (external && (intent.access === "edit" || intent.expiresInDays === null)) {
    return { kind: "confirm", message: "Anyone with this link will have access. Share anyway?" };
  }
  return { kind: "none" }; // sharing with named colleagues needs no ceremony
}
```

The service uses those helpers to preview first and commit second. The confirmation check runs on the server, so a client cannot skip it.

```typescript
interface DocumentStore {
  sensitivityOf(documentId: string): Promise<Sensitivity>;
  replaceAcl(documentId: string, entries: AclEntry[]): Promise<void>;
}

declare const documents: DocumentStore;

export async function previewShare(intent: ShareIntent) {
  const now = new Date();
  const sensitivity = await documents.sensitivityOf(intent.documentId);
  return { sentence: describe(intent, now), friction: frictionFor(intent, sensitivity) };
}

export async function commitShare(intent: ShareIntent, confirmation: { confirmed: boolean; typedTitle?: string }): Promise<void> {
  const friction = frictionFor(intent, await documents.sensitivityOf(intent.documentId));
  if (friction.kind === "confirm" && !confirmation.confirmed) throw new Error("Confirmation required.");
  if (friction.kind === "retype-title" && confirmation.typedTitle?.trim() !== intent.documentTitle) {
    throw new Error("The title you typed does not match.");
  }
  await documents.replaceAcl(intent.documentId, toAcl(intent, new Date()));
}

// The dialog opens with the safe, common choice already selected.
export function defaultIntent(documentId: string, documentTitle: string, colleagues: string[]): ShareIntent {
  return { documentId, documentTitle, audience: { kind: "people", emails: colleagues }, access: "comment", expiresInDays: null };
}
```

With this design, the product manager picks three names and "can comment", sees "3 people you named can view and comment on "Q3 forecast" until you turn it off.", and clicks share with no prompt at all. Only the rare, risky combination (a confidential document opened to anyone with the link) costs real effort, and that effort is the kind that makes people stop and read.

## When to use

- Any security control that ordinary users configure or interact with: sharing, permissions, authentication, privacy settings, warnings.
- Administrative consoles where operators set policies under time pressure.
- Developer-facing security APIs, where the "user" is a programmer choosing between a safe and an unsafe function.
- Places where you see workarounds: shared passwords, disabled checks, blanket "allow all" rules. They are evidence that the mechanism is not acceptable to its users.

## When to not use

- As a reason to remove controls that protect third parties. Making a dangerous action convenient for one user can be unacceptable to everyone else.
- Where regulation or safety requires a specific, deliberate procedure, such as a signed change request. Make the procedure clear, but do not hide it.
- As a reason to simplify away precision that expert administrators need. Offer an advanced view for them instead.
- When "usability" is a cover for skipping a control entirely. The principle asks for usable protection, not for less protection.

## Trade-offs

| Pros | Cons |
| --- | --- |
| People use the mechanism correctly instead of bypassing it | Intent models hide detail that some users want |
| Fewer configuration mistakes and over-broad grants | Translating intents to mechanisms is more code to test |
| Warnings stay meaningful because they are rare | Requires user research, not only engineering |
| Plain-language previews catch errors before they ship | Simplified vocabulary can mislead if the translation is wrong |
| Often improves security and productivity at once | Proportional friction needs a reliable notion of risk |

The central tension is between control and comprehension. A mechanism that exposes every knob is precise and expressive, and users will misconfigure it. A mechanism that offers a few intent-level choices is easy to use correctly, and cannot express every policy. Resolve it by making the common, safe intents effortless, keeping an expert path for the rare cases, and generating both the user's preview and the enforced policy from the same source so they cannot disagree.

## Implementation notes

- **Test with real users.** Whitten and Tygar's study of PGP 5.0 found that most participants could not correctly sign and encrypt a message within 90 minutes, even though the interface looked good by the usual standards. You will not find these failures by reading your own code.
- **Prefer mechanisms that remove decisions.** Passkeys, [Single Sign-On](../single-sign-on/), and automatic certificate renewal remove whole classes of user error rather than asking users to avoid them.
- **Retire policies that train bad habits.** Forced periodic password changes and complex composition rules push people toward predictable patterns; NIST SP 800-63B advises against both.
- **Make warnings specific and actionable.** "This link gives anyone outside Acme edit access" works better than "Are you sure?".
- **Count prompts.** Track how often each confirmation appears and how often users accept it. A prompt that is accepted 99.9% of the time is probably noise.
- **Apply it to developers too.** Name unsafe APIs so they look unsafe, and make the safe API the shorter one, as in [Fail-Safe Defaults](../fail-safe-defaults/) and [Secure by Default](../secure-by-default/).

## Known uses

- Passkeys, built on the FIDO2 and WebAuthn standards and supported by the major operating system vendors, replace passwords with a device unlock gesture that also resists phishing.
- Let's Encrypt and the ACME protocol made obtaining and renewing TLS certificates automatic, which removed a manual, error-prone chore and helped make HTTPS the norm.
- Google Chrome's team redesigned its certificate warnings after measuring how users responded, reporting substantial improvements in how often users heeded them (Felt and others, CHI 2015).
- Many code hosting platforms require you to type a repository's name before deleting it, which is proportional friction for an irreversible action.
- NIST SP 800-63B moved password guidance away from composition rules and periodic changes, citing usability research.

## Related patterns

- [Secure by Default](../secure-by-default/): makes the initial configuration safe; psychological acceptability keeps every later interaction safe and easy.
- [Fail-Safe Defaults](../fail-safe-defaults/): denies access unless it is granted, so a confused user's omission is safe.
- [Multi-Factor Authentication](../multi-factor-authentication/): stronger authentication whose adoption depends heavily on how pleasant it is to use.
- [Single Sign-On](../single-sign-on/): reduces password fatigue, a classic psychological acceptability failure.
- [Economy of Mechanism](../economy-of-mechanism/): a simpler mechanism is easier for users to understand as well as for reviewers to check.
- [Principle of Least Privilege](../principle-of-least-privilege/): intent-based sharing makes narrow grants as easy as broad ones.
- [Separation of Privilege](../separation-of-privilege/): approval flows must be easy to use carefully, or they decay into rubber stamps.

## References and further reading

- Jerome H. Saltzer and Michael D. Schroeder, "The Protection of Information in Computer Systems", *Proceedings of the IEEE*, vol. 63, no. 9, 1975. <https://www.cs.virginia.edu/~evans/cs551/saltzer/>
- Alma Whitten and J. D. Tygar, "Why Johnny Can't Encrypt: A Usability Evaluation of PGP 5.0", 8th USENIX Security Symposium, 1999. <https://www.usenix.org/conference/8th-usenix-security-symposium/why-johnny-cant-encrypt-usability-evaluation-pgp-50>
- Anne Adams and Martina Angela Sasse, "Users Are Not the Enemy", *Communications of the ACM*, vol. 42, no. 12, 1999.
- Cormac Herley, "So Long, and No Thanks for the Externalities: The Rational Rejection of Security Advice by Users", New Security Paradigms Workshop, 2009.
- Lorrie Faith Cranor and Simson Garfinkel (editors), *Security and Usability: Designing Secure Systems That People Can Use*, O'Reilly, 2005.
- Adrienne Porter Felt and others, "Improving SSL Warnings: Comprehension and Adherence", ACM CHI Conference on Human Factors in Computing Systems, 2015.
- NIST, *Digital Identity Guidelines: Authentication and Authenticator Management*, Special Publication 800-63B. <https://pages.nist.gov/800-63-4/sp800-63b.html>
- Wikipedia, "Usable security". <https://en.wikipedia.org/wiki/Usable_security>
- Wikipedia, "Saltzer and Schroeder's design principles". <https://en.wikipedia.org/wiki/Saltzer_and_Schroeder%27s_design_principles>
