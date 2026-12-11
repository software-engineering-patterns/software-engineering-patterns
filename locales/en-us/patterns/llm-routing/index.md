---
title: LLM Routing
slug: llm-routing
category: ai-and-ml
kind: pattern
summary: Classify each input first, then send it to the prompt, tool set, or model best suited to that kind of input.
aliases:
  - Routing Workflow
  - Model Routing
  - Intent Routing
tags:
  - llm
  - workflows
  - classification
  - cost-optimization
related:
  - prompt-chaining
  - content-based-router
  - strategy
  - cascade
  - augmented-llm
  - orchestrator-workers
  - structured-output
  - fallback
---

# LLM Routing

## Summary

LLM routing puts a classification step in front of your model calls. A router (a small model, an embedding classifier, or plain rules) decides what kind of input it is looking at, and the input is then handled by a downstream path specialized for that kind: its own prompt, its own tools, or a cheaper or stronger model. Separating "what is this?" from "how do I handle it?" lets each path be tuned without degrading the others.

## Also known as

Routing Workflow, Model Routing (when the paths differ mainly by model), Intent Routing (in conversational systems).

## Intent

Handle a mixed stream of inputs well by recognizing distinct categories up front and dispatching each to a handler optimized for it, so that improving one category never quietly breaks another and expensive capacity is spent only where it is needed.

## Problem

A software company's support inbox receives about 8,000 messages a day. Roughly half are password and login problems, a quarter are billing questions, some are bug reports, and a few are legal or security matters that must reach a human within the hour.

The team starts with one prompt for everything, running on their most capable model. It works, but it costs a lot, since a password reset reply does not need a frontier model. Worse, every improvement collides with something else. Adding detailed refund rules for billing makes the model start offering refunds to people reporting bugs. Adding "ask for reproduction steps" for bugs makes it ask a locked-out user for steps to reproduce. The prompt becomes a sprawling list of "if the user is asking about X, then..." clauses, and the model follows some of them some of the time.

The categories are real and distinct, and each wants different instructions, tools, and model quality. One prompt cannot serve them all well.

## Context and forces

- **Inputs fall into distinct categories.** Each category has different instructions, knowledge, and tools.
- **Instructions interfere.** Optimizing a shared prompt for one category degrades performance on others.
- **Capability costs money.** Strong models are slower and pricier; many inputs are easy enough for a small model.
- **Classification can be wrong.** A misrouted input gets a confident answer to the wrong question.
- **Some categories are high risk.** Security reports or legal threats must never be handled automatically, even if the classifier is unsure.
- **Routing adds a hop.** The classifier's latency and cost sit in front of every request.

## Solution

Split the work into a router and a set of routes.

The participants are:

- **Router**: classifies the input into one of a fixed set of categories. It can be an LLM call constrained by [Structured Output](../structured-output/), a traditional [statistical classifier](https://en.wikipedia.org/wiki/Statistical_classification) trained on labeled examples, an embedding similarity lookup, or simple rules. It should return a confidence or reason along with the label.
- **Routes**: downstream handlers, one per category. Each is typically an [Augmented LLM](../augmented-llm/) with its own system prompt, tools, retrieval index, and model choice, or a [Prompt Chaining](../prompt-chaining/) workflow, or a non-LLM path such as a human queue.
- **Policy**: the rules that turn a classification into a decision, including confidence thresholds, a default route for unknown inputs, and overrides that force certain categories to humans.

There are two common flavors. **Task routing** sends different kinds of request to different prompts and tools (billing versus technical support). **Model routing** sends easy requests to a small, fast model and hard requests to a large one; research such as RouteLLM and FrugalGPT shows this can cut costs substantially while keeping quality close to always using the strongest model.

LLM routing is a specialization of the messaging [Content-Based Router](../content-based-router/): the routing decision depends on the message content. The difference is that the content is natural language, so the router is itself probabilistic and needs thresholds, fallbacks, and evaluation like any other model. It also resembles [Strategy](../strategy/), with the twist that a model, not the caller, picks the strategy. Do not confuse it with [Cascade](../cascade/), which tries a cheap model first and escalates only if its answer is not good enough; a router decides before any handler runs.

## Structure

```mermaid
flowchart LR
    In[Support message] --> R{Router}
    R -- account_access --> A[Account route: small model + reset tool]
    R -- billing --> B[Billing route: large model + invoices tool]
    R -- bug_report --> C[Bug route: chain that files a ticket]
    R -- security_or_legal --> H[Human queue]
    R -- low confidence --> D[General route: large model]
    A --> Out[Reply]
    B --> Out
    C --> Out
    D --> Out
```

The router reads the message and returns a category, a confidence, and a one-line reason. The policy applies overrides first (security and legal always go to people), then the confidence threshold, then dispatches to the matching route. Each route owns its prompt and tools and never sees instructions written for the others.

## Example

The router uses a small model with a strict JSON reply. Routes are registered in a map keyed by category, so adding a category is a compile-time-checked change.

```typescript
interface ModelClient {
  complete(req: { model: string; system: string; prompt: string; json?: boolean }): Promise<string>;
}

const CATEGORIES = ["account_access", "billing", "bug_report", "security_or_legal", "other"] as const;
type Category = (typeof CATEGORIES)[number];

interface Classification { category: Category; confidence: number; reason: string }

interface SupportMessage { id: string; customerId: string; subject: string; body: string }
type RouteResult = { kind: "reply"; text: string } | { kind: "escalated"; queue: string };
type Route = (message: SupportMessage) => Promise<RouteResult>;

const ROUTER_SYSTEM = [
  "Classify the support message into exactly one category:",
  "account_access: login, password, two-factor, locked accounts.",
  "billing: invoices, charges, refunds, plan changes.",
  "bug_report: the product behaves incorrectly.",
  "security_or_legal: vulnerabilities, data breaches, legal threats, law enforcement.",
  "other: anything else.",
  'Reply with JSON: {"category": string, "confidence": number between 0 and 1, "reason": string}.',
].join("\n");

export class SupportRouter {
  constructor(
    private readonly model: ModelClient,
    private readonly routes: Record<Category, Route>,
    private readonly fallback: Route,
    private readonly minConfidence = 0.7,
    private readonly onRouted: (id: string, c: Classification, routed: string) => void = () => {},
  ) {}

  async classify(message: SupportMessage): Promise<Classification> {
    const raw = await this.model.complete({
      model: "small-fast",
      system: ROUTER_SYSTEM,
      prompt: `Subject: ${message.subject}\n\n${message.body.slice(0, 4000)}`,
      json: true,
    });
    try {
      const parsed = JSON.parse(raw) as Partial<Classification>;
      const category = CATEGORIES.find((c) => c === parsed.category) ?? "other";
      const confidence = typeof parsed.confidence === "number" ? Math.min(1, Math.max(0, parsed.confidence)) : 0;
      return { category, confidence, reason: String(parsed.reason ?? "") };
    } catch {
      return { category: "other", confidence: 0, reason: "unparseable router output" };
    }
  }

  async handle(message: SupportMessage): Promise<RouteResult> {
    // Cheap keyword override runs before the model: some risks are not worth a probabilistic call.
    if (/\b(breach|subpoena|vulnerability|lawsuit)\b/i.test(message.body)) {
      this.onRouted(message.id, { category: "security_or_legal", confidence: 1, reason: "keyword" }, "security_or_legal");
      return this.routes.security_or_legal(message);
    }

    const c = await this.classify(message);
    const routed = c.category === "security_or_legal" || c.confidence >= this.minConfidence ? c.category : "fallback";
    this.onRouted(message.id, c, routed);
    return routed === "fallback" ? this.fallback(message) : this.routes[c.category](message);
  }
}
```

Wiring the routes. Each route is free to use a different model, prompt, and tool set.

```typescript
declare const model: ModelClient;
declare function lookupInvoices(customerId: string): Promise<string>;
declare function fileBugTicket(message: SupportMessage, summary: string): Promise<string>;
declare function enqueueForHumans(queue: string, message: SupportMessage): Promise<void>;
declare const metrics: { increment(name: string, tags: Record<string, string>): void };

const reply = (text: string): RouteResult => ({ kind: "reply", text });

const routes: Record<Category, Route> = {
  account_access: async (m) => reply(await model.complete({
    model: "small-fast",
    system: "You help users regain account access. Link to the reset page; never ask for passwords.",
    prompt: m.body,
  })),
  billing: async (m) => reply(await model.complete({
    model: "large-careful",
    system: "You answer billing questions using only the invoice data provided. Refunds over $100 need approval; say so.",
    prompt: `Invoices:\n${await lookupInvoices(m.customerId)}\n\nMessage:\n${m.body}`,
  })),
  bug_report: async (m) => {
    const summary = await model.complete({ model: "small-fast", system: "Summarize this bug report in three lines.", prompt: m.body });
    const ticket = await fileBugTicket(m, summary);
    return reply(`Thanks for the report. We filed it as ${ticket} and will update you there.`);
  },
  security_or_legal: async (m) => {
    await enqueueForHumans("security-legal", m);
    return { kind: "escalated", queue: "security-legal" };
  },
  other: async (m) => reply(await model.complete({ model: "large-careful", system: "You are a helpful support agent.", prompt: m.body })),
};

const router = new SupportRouter(model, routes, routes.other, 0.7, (id, c, routed) =>
  metrics.increment("support.routed", { category: c.category, routed }),
);

const result = await router.handle({
  id: "msg_501",
  customerId: "cust_77",
  subject: "Charged twice",
  body: "My card was charged twice for the Pro plan this month.",
});
console.log(result);
```

Using `Record<Category, Route>` means the compiler refuses to build if a category lacks a route. The router metric, tagged with both the predicted category and the route actually taken, is what you will watch to tune the threshold.

## When to use

- Inputs fall into categories that need clearly different instructions, tools, or knowledge.
- A single prompt has accumulated conditional instructions that interfere with each other.
- Many requests are easy and a smaller model could handle them, so routing would cut cost and latency.
- Some categories must bypass automation entirely, and you need a reliable gate to divert them.
- Classification can be done accurately, either by a model or by a conventional classifier trained on your historical data.

## When to not use

- All inputs need the same handling. A router adds a hop and a failure mode for no benefit.
- The categories overlap so much that the router cannot reliably tell them apart; you will spend your time debugging misroutes.
- A single input needs several handlers at once (a message that is both a billing question and a bug report). Use [Orchestrator-Workers](../orchestrator-workers/) or [Sectioning and Voting](../sectioning-and-voting/) to cover multiple aspects.
- You cannot judge difficulty before trying. A [Cascade](../cascade/) that escalates on low-quality output may fit better than predicting difficulty up front.
- The volume is low enough that always using the strongest model costs less than building and maintaining the router.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Each route has a focused prompt, so tuning one does not break the others | Misclassification sends inputs to a confidently wrong handler |
| Cheap inputs go to cheap models, often a large cost saving | Adds a classification call (latency and cost) to every request |
| High-risk categories can be forced to humans | More prompts, models, and routes to version and evaluate |
| Clear category labels improve analytics and reporting | Category boundaries drift as products and users change |
| Routes can be developed and owned by different teams | Requests that span categories fit poorly |

The central tension is between specialization and misrouting. More, finer routes give each handler a sharper prompt, but more boundaries mean more places for the classifier to get it wrong, and a wrong route often produces a polished, irrelevant answer that is harder to spot than a generic one. Keep the category set small, measure the router's [precision and recall](https://en.wikipedia.org/wiki/Precision_and_recall) per category on labeled data, and give uncertain inputs a capable general route rather than a best guess.

## Implementation notes

- **Always have a default.** Unknown and low-confidence inputs need a safe, general handler. Pair it with a [Fallback](../fallback/) for router failures and timeouts.
- **Do not trust self-reported confidence blindly.** Model-reported confidence is poorly calibrated. Calibrate the threshold against labeled data, or use log probabilities or a trained classifier when you can.
- **Overrides before the model.** Cheap deterministic rules for high-risk cases are more dependable than any classifier.
- **Log category, confidence, and route.** Sample misroutes weekly and add them to the router's evaluation set.
- **Consider non-LLM routers.** An embedding nearest-neighbor or a fine-tuned small classifier is often faster, cheaper, and more stable than prompting a model, once you have labeled data.
- **Let routes hand back.** A route that discovers it got the wrong kind of input should be able to return "not mine" and trigger the fallback rather than improvising.

## Known uses

- Anthropic's "Building effective agents" describes routing for customer service queries (general questions, refunds, technical support) and for sending easy questions to smaller models and hard ones to more capable models.
- RouteLLM, from LMSYS and collaborators, is an open-source framework that trains routers between a strong and a weak model using preference data.
- FrugalGPT studied LLM cascades and related strategies for cutting cost while matching the quality of the strongest single model.
- Several model gateways and API aggregators offer automatic model selection that routes each prompt to a model based on predicted difficulty or cost.

## Related patterns

- [Content-Based Router](../content-based-router/): the messaging pattern this specializes; LLM routing replaces rules with a probabilistic classifier.
- [Strategy](../strategy/): each route is a strategy; the router chooses one at run time.
- [Cascade](../cascade/): tries cheap first and escalates after the fact, where routing decides before.
- [Prompt Chaining](../prompt-chaining/): routing is often the first step of a chain, and each route may itself be a chain.
- [Augmented LLM](../augmented-llm/): the usual building block for each route.
- [Orchestrator-Workers](../orchestrator-workers/): when an input needs several handlers rather than one.
- [Structured Output](../structured-output/): keeps the router's reply parseable and its labels within the allowed set.
- [Fallback](../fallback/): the default route for uncertain or failed classification.

## References and further reading

- Erik Schluntz and Barry Zhang, "Building effective agents", Anthropic Engineering, December 2024. <https://www.anthropic.com/engineering/building-effective-agents>
- Anthropic, claude-cookbooks repository on GitHub, "patterns/agents" directory, which includes a routing example. <https://github.com/anthropics/claude-cookbooks/tree/main/patterns/agents>
- Isaac Ong et al., "RouteLLM: Learning to Route LLMs with Preference Data", 2024. <https://arxiv.org/abs/2406.18665>
- Lingjiao Chen, Matei Zaharia, and James Zou, "FrugalGPT: How to Use Large Language Models While Reducing Cost and Improving Performance", 2023. <https://arxiv.org/abs/2305.05176>
- Yongliang Shen et al., "HuggingGPT: Solving AI Tasks with ChatGPT and its Friends in Hugging Face", NeurIPS 2023. Uses a model to select specialist models for subtasks. <https://arxiv.org/abs/2303.17580>
- Gregor Hohpe and Bobby Woolf, *Enterprise Integration Patterns*, Addison-Wesley, 2003. See "Content-Based Router". <https://www.enterpriseintegrationpatterns.com/patterns/messaging/ContentBasedRouter.html>
- Microsoft, "AI agent orchestration patterns", Azure Architecture Center. Covers handoff orchestration, a related form of routing between agents. <https://learn.microsoft.com/en-us/azure/architecture/ai-ml/guide/ai-agent-design-patterns>
- Chip Huyen, *AI Engineering: Building Applications with Foundation Models*, O'Reilly Media, 2025.
