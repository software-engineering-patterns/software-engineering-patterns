---
title: Tool Use
slug: tool-use
category: ai-and-ml
kind: pattern
summary: Describe functions to a language model with names and input schemas so it can ask your code to run them, then hand the results back for it to use in its answer.
aliases:
  - Function Calling
  - Tool Calling
tags:
  - llm
  - agents
  - integration
  - json-schema
related:
  - augmented-llm
  - autonomous-agent
  - react
  - structured-output
  - guardrails
  - human-in-the-loop
  - input-validation
  - principle-of-least-privilege
---

# Tool Use

## Summary

Tool use lets a [large language model](https://en.wikipedia.org/wiki/Large_language_model) (LLM) reach beyond its training data. You describe a set of functions (name, purpose, and a [JSON Schema](https://en.wikipedia.org/wiki/JSON_Schema) for the input), the model replies with a structured request to call one, your code validates and runs it, and the result goes back to the model as a new message. The model decides *whether* and *with what arguments* to call a tool; your code decides *whether to honor* the request and *how* to carry it out.

## Also known as

Function calling, tool calling. Vendors use both names for the same API feature.

## Intent

Let a model fetch live data and trigger actions through a narrow, typed, auditable interface, so that it can answer from facts and do useful work while your code keeps full control of execution.

## Problem

A clinic group wants an assistant that helps patients book appointments. A patient writes: "Can I see Dr. Okafor for a follow-up sometime Thursday afternoon? I'm at the Riverside location." On its own, the model knows nothing about Dr. Okafor's calendar, which slots are free, or what a follow-up visit is called in the booking system. Ask it anyway and it will produce a friendly, specific, invented time.

You could fetch the whole week's calendar for every doctor and paste it into the prompt, but that is thousands of slots, most irrelevant, and it still does not let the model *book* anything. You could parse the model's free text for intents ("looks like a booking request for Thursday") with regular expressions, but phrasing varies endlessly and a misparse books the wrong patient. What you want is for the model to say, in a form your code can check, "call `find_slots` with provider `okafor`, location `riverside`, date `2026-12-17`, after 12:00", and for your code to answer with real slots.

## Context and forces

- **Models are frozen; the world is not.** Calendars, prices, and stock levels change constantly.
- **Models are good at mapping messy language to intent.** They are much better than hand-written parsers at turning a sentence into structured arguments.
- **Models are unreliable executors.** They get arithmetic wrong, hallucinate identifiers, and cannot be trusted with direct database access.
- **Side effects need control.** Booking, paying, and emailing must be checked, authorized, and logged.
- **Context is finite.** You cannot preload everything the model might need.
- **Tool descriptions are prompts.** Their wording changes model behavior as much as any instruction does.

## Solution

Treat the model as a planner that emits typed requests, and your application as the executor:

1. **Declare tools.** Each has a name, a description written for the model, and an input schema.
2. **Call the model** with the conversation and the tool declarations.
3. **Receive tool calls.** Instead of (or alongside) text, the model returns one or more requests: tool name plus arguments that should match the schema.
4. **Validate and authorize.** Check the arguments against the schema and your business rules. Check that this user may perform this action.
5. **Execute** the function in your own code, with your own credentials, timeouts, and error handling.
6. **Return results** to the model as tool-result messages, including errors written so the model can correct itself.
7. **Let the model respond**, either with a final answer or with more tool calls.

The participants are:

- **Tool definition**: name, description, input schema, and an implementation.
- **Model**: chooses tools and fills in arguments.
- **Dispatcher**: maps tool names to implementations, validates input, applies policy, and formats results.
- **Implementation**: the real function, often a thin [Adapter](../adapter/) over an existing service.
- **Conversation**: carries tool calls and tool results so the model can see what happened.

Tool use is a single round trip (or a few). When you let the model keep calling tools until it decides it is finished, you have built an [Autonomous Agent](../autonomous-agent/). When you use tool use only to force the shape of the model's output and never execute anything, you have [Structured Output](../structured-output/).

## Structure

```mermaid
sequenceDiagram
    participant U as User
    participant A as Application
    participant M as Model
    participant S as Booking service
    U->>A: "Thursday afternoon with Dr. Okafor?"
    A->>M: messages + tool definitions
    M-->>A: tool_use find_slots {provider, location, date, after}
    A->>A: validate schema, check policy
    A->>S: findSlots(...)
    S-->>A: [13:30, 15:00]
    A->>M: tool_result [13:30, 15:00]
    M-->>A: "Dr. Okafor has 1:30 or 3:00. Which works?"
    A-->>U: reply
```

The model never talks to the booking service. It produces a request, the application decides what to do with it, and the model sees only what the application chooses to send back.

## Example

A small, typed tool layer. Each tool declares its schema once for the model and validates its own input at run time, since a schema in a prompt is a request, not a guarantee.

```typescript
type JsonSchema = {
  type: "object";
  properties: Record<string, { type: "string" | "integer" | "boolean"; description?: string; enum?: string[]; pattern?: string }>;
  required: string[];
  additionalProperties: false;
};

interface ToolContext { patientId: string; signal: AbortSignal }

interface ToolDefinition<I> {
  name: string;
  description: string;
  inputSchema: JsonSchema;
  parse(raw: unknown): I; // throws ToolInputError on bad input
  run(input: I, ctx: ToolContext): Promise<unknown>;
}

class ToolInputError extends Error {}

function field<T>(raw: unknown, key: string, check: (v: unknown) => v is T, hint: string): T {
  const value = typeof raw === "object" && raw !== null ? (raw as Record<string, unknown>)[key] : undefined;
  if (!check(value)) throw new ToolInputError(`"${key}" ${hint}`);
  return value;
}
const isString = (v: unknown): v is string => typeof v === "string" && v.length > 0;
const isIsoDate = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
const isHourMinute = (v: unknown): v is string => typeof v === "string" && /^\d{2}:\d{2}$/.test(v);

interface Slot { slotId: string; start: string; provider: string; location: string }
declare const booking: {
  findSlots(q: { provider: string; location: string; date: string; after: string }, signal: AbortSignal): Promise<Slot[]>;
  hold(slotId: string, patientId: string, visitType: string, signal: AbortSignal): Promise<{ holdId: string; expiresAt: string }>;
};

const VISIT_TYPES = ["follow_up", "new_patient", "annual_physical"] as const;
type VisitType = (typeof VISIT_TYPES)[number];

const findSlots: ToolDefinition<{ provider: string; location: string; date: string; after: string }> = {
  name: "find_slots",
  description:
    "Find open appointment slots for one provider at one location on one date. " +
    "Use provider ids like 'okafor'. Returns at most 10 slots with their slot_id.",
  inputSchema: {
    type: "object",
    properties: {
      provider: { type: "string", description: "Provider id, lowercase last name" },
      location: { type: "string", enum: ["riverside", "downtown", "northgate"] },
      date: { type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$", description: "YYYY-MM-DD" },
      after: { type: "string", description: "Earliest start time, HH:MM, 24-hour" },
    },
    required: ["provider", "location", "date", "after"],
    additionalProperties: false,
  },
  parse: (raw) => ({
    provider: field(raw, "provider", isString, "must be a provider id"),
    location: field(raw, "location", (v): v is string => v === "riverside" || v === "downtown" || v === "northgate", "must be riverside, downtown, or northgate"),
    date: field(raw, "date", isIsoDate, "must be YYYY-MM-DD"),
    after: field(raw, "after", isHourMinute, "must be HH:MM"),
  }),
  run: async (input, ctx) => (await booking.findSlots(input, ctx.signal)).slice(0, 10),
};

const holdSlot: ToolDefinition<{ slotId: string; visitType: VisitType }> = {
  name: "hold_slot",
  description:
    "Place a 10-minute hold on a slot for the current patient. Only call after the patient has chosen a specific slot.",
  inputSchema: {
    type: "object",
    properties: {
      slot_id: { type: "string" },
      visit_type: { type: "string", enum: [...VISIT_TYPES] },
    },
    required: ["slot_id", "visit_type"],
    additionalProperties: false,
  },
  parse: (raw) => ({
    slotId: field(raw, "slot_id", isString, "must be a slot_id from find_slots"),
    visitType: field(raw, "visit_type", (v): v is VisitType => VISIT_TYPES.includes(v as VisitType), `must be one of ${VISIT_TYPES.join(", ")}`),
  }),
  // The patient id comes from the session, never from the model.
  run: (input, ctx) => booking.hold(input.slotId, ctx.patientId, input.visitType, ctx.signal),
};
```

The dispatcher executes whatever the model asked for and always returns a tool result, success or not:

```typescript
interface ToolCall { id: string; name: string; input: unknown }
interface ToolResult { toolUseId: string; content: string; isError: boolean }

// Erase the input type for storage; parse() restores it at the boundary.
type AnyTool = ToolDefinition<any>;

export class ToolDispatcher {
  private readonly byName: Map<string, AnyTool>;

  constructor(tools: AnyTool[], private readonly timeoutMs = 5_000) {
    this.byName = new Map(tools.map((t) => [t.name, t]));
  }

  declarations() {
    return [...this.byName.values()].map(({ name, description, inputSchema }) => ({ name, description, inputSchema }));
  }

  async execute(call: ToolCall, patientId: string): Promise<ToolResult> {
    const tool = this.byName.get(call.name);
    if (!tool) return { toolUseId: call.id, content: `Unknown tool "${call.name}".`, isError: true };
    try {
      const input = tool.parse(call.input);
      const output = await tool.run(input, { patientId, signal: AbortSignal.timeout(this.timeoutMs) });
      return { toolUseId: call.id, content: JSON.stringify(output), isError: false };
    } catch (error) {
      const message =
        error instanceof ToolInputError ? `Invalid input: ${error.message}. Fix the arguments and try again.`
        : error instanceof DOMException && error.name === "TimeoutError" ? "The booking system timed out. Try once more or apologize."
        : "The booking system returned an error.";
      return { toolUseId: call.id, content: message, isError: true };
    }
  }
}

// Usage with any tool-calling model client:
declare const model: {
  send(req: { messages: unknown[]; tools: ReturnType<ToolDispatcher["declarations"]> }): Promise<{ text: string; toolCalls: ToolCall[] }>;
};

const dispatcher = new ToolDispatcher([findSlots, holdSlot]);
const messages: unknown[] = [{ role: "user", content: "Can I see Dr. Okafor Thursday afternoon at Riverside?" }];

let reply = await model.send({ messages, tools: dispatcher.declarations() });
while (reply.toolCalls.length > 0) {
  const results = await Promise.all(reply.toolCalls.map((c) => dispatcher.execute(c, "patient-8812")));
  messages.push({ role: "assistant", toolCalls: reply.toolCalls }, { role: "tool", results });
  reply = await model.send({ messages, tools: dispatcher.declarations() });
}
console.log(reply.text);
```

Notice where trust sits. The patient id comes from the authenticated session, not from the model's arguments, so no prompt can book an appointment for someone else. Validation errors are phrased as instructions. Internal error details stay in your logs, not in the model's context. And `hold_slot` only places a short hold; the patient confirms the booking in the user interface, which keeps the irreversible step outside the model's reach.

## When to use

- The model needs current or private data: account details, inventory, calendars, search results.
- The model should perform actions in other systems, such as creating tickets, sending messages, or placing holds.
- The task needs exact computation (currency math, date arithmetic, unit conversion) that a model does poorly and a function does perfectly.
- You want structured, validated intent extracted from free-form language and then acted on.
- You are building an [Autonomous Agent](../autonomous-agent/) or [ReAct](../react/) loop, which is tool use repeated.

## When to not use

- The information is small, stable, and fits in the prompt. Put it there; a tool adds a round trip for nothing.
- You only need the model's output in a fixed shape and will not execute anything. Use [Structured Output](../structured-output/).
- The decision of what to call is fully determined by your code. Call the function yourself and pass the result to the model (an [Augmented LLM](../augmented-llm/) with retrieval wired in code).
- The action is dangerous and you cannot validate or gate it. Do not expose it as a tool at all.
- You plan to expose hundreds of fine-grained endpoints directly. Models choose poorly among large, overlapping toolsets; consolidate first.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Answers come from live, authoritative data instead of memory | Each tool round trip adds latency and token cost |
| Exact operations are delegated to code that gets them right | The model can still pick the wrong tool or invent arguments |
| Typed, validated interface between language and systems | Tool descriptions need prompt-style tuning and evaluation |
| Every action is a discrete, loggable, authorizable event | Tool results are a [prompt injection](https://en.wikipedia.org/wiki/Prompt_injection) vector |
| Works the same way across vendors and protocols | Large toolsets confuse models and consume context |

The central tension is capability against control. Each tool you add makes the model more useful and gives it one more way to do the wrong thing. Keep the toolset small and high-level, make every tool safe to call with any arguments that pass validation, and keep identity, authorization, and irreversible commitment in your code rather than in the model's arguments.

## Implementation notes

- **Write descriptions for a new colleague.** Say what the tool does, when to use it, what the ids look like, and what it returns. Anthropic's guidance on writing tools for agents recommends exactly this, and it is the cheapest quality improvement you can make.
- **Prefer task-level tools.** `schedule_follow_up` beats `list_providers`, `get_calendar`, `filter_slots`, and `create_event` called in sequence.
- **Validate everything.** Even with vendor "strict" schema modes, apply [Input Validation](../input-validation/) and business rules in the implementation.
- **Bind identity from the session.** Never accept user ids, tenant ids, or permissions as model arguments. Apply the [Principle of Least Privilege](../principle-of-least-privilege/) to the credentials each tool uses.
- **Return compact, model-friendly results.** Trim fields, cap list lengths, and paginate. Use human-meaningful names alongside opaque ids.
- **Make errors actionable.** "date must be YYYY-MM-DD" lets the model fix itself in one turn.
- **Gate side effects.** Use holds, drafts, and confirmations, or [Human-in-the-Loop](../human-in-the-loop/) approval, for anything irreversible. Make mutating tools idempotent where you can, for example with an [Idempotency Key](../idempotency-key/).
- **Use timeouts and handle partial failure.** A tool is a remote call; give it a [Timeout](../timeout/) and decide what the model should hear when it fails.
- **Standardize when you have many integrations.** The Model Context Protocol (MCP) defines a common way for applications to discover and call tools served by separate processes.

## Known uses

- Anthropic, OpenAI, Google, and other model providers expose tool or function calling in their APIs, with JSON Schema input definitions.
- The [Model Context Protocol](https://en.wikipedia.org/wiki/Model_Context_Protocol) is supported by many assistants and IDEs as a standard way to plug in tools.
- Toolformer showed that a model can learn, largely self-supervised, when to call a calculator, search engine, calendar, or translation system.
- Gorilla studied models generating correct calls across large API collections and reducing hallucinated API usage with retrieval.

## Related patterns

- [Augmented LLM](../augmented-llm/): the model enhanced with tools, retrieval, and memory; tool use is its action channel.
- [Autonomous Agent](../autonomous-agent/): tool use in a loop, with the model deciding when it is done.
- [ReAct](../react/): a prompting discipline that pairs each tool call with explicit reasoning.
- [Structured Output](../structured-output/): the same schema machinery, used to shape output rather than to request execution.
- [Guardrails](../guardrails/): checks on tool inputs and outputs that live outside the model.
- [Human-in-the-Loop](../human-in-the-loop/): human approval for tools with serious side effects.
- [Adapter](../adapter/): the usual shape of a tool implementation over an existing service.

## References and further reading

- Timo Schick and colleagues, "Toolformer: Language Models Can Teach Themselves to Use Tools", NeurIPS 2023. <https://arxiv.org/abs/2302.04761>
- Anthropic, "Tool use with Claude", Claude developer documentation. <https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview>
- Anthropic, "Writing effective tools for agents", 2025. <https://www.anthropic.com/research/writing-tools-for-agents>
- OpenAI, "Function calling", API documentation. <https://developers.openai.com/api/docs/guides/function-calling>
- Model Context Protocol, official documentation. <https://modelcontextprotocol.io/>
- Shishir G. Patil, Tianjun Zhang, Xin Wang, and Joseph E. Gonzalez, "Gorilla: Large Language Model Connected with Massive APIs", 2023. <https://arxiv.org/abs/2305.15334>
- Shunyu Yao and colleagues, "ReAct: Synergizing Reasoning and Acting in Language Models", ICLR 2023. <https://arxiv.org/abs/2210.03629>
- OWASP, "Top 10 for Large Language Model Applications". <https://genai.owasp.org/llm-top-10/>
