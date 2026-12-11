---
title: Optimistic UI
slug: optimistic-ui
category: user-interface
kind: pattern
summary: Show the expected result of a user action immediately, send the request in the background, and reconcile or roll back when the server answers.
aliases:
  - Optimistic Updates
  - Optimistic Rendering
tags:
  - perceived-performance
  - state-management
  - client-server
  - user-experience
related:
  - skeleton-screen
  - optimistic-concurrency-control
  - idempotency-key
  - retry
  - compensating-transaction
  - progressive-enhancement
  - flux
  - command
---

# Optimistic UI

## Summary

An optimistic UI updates the screen as if a user's action has already succeeded, before the server confirms it. The request runs in the background. When the server replies, the client replaces its guess with the authoritative result, or, if the request failed, rolls the change back and tells the user. Because most actions succeed, most users simply see an interface that responds instantly.

## Also known as

Optimistic updates, optimistic rendering. Libraries use these names for the same mechanism: Apollo Client's `optimisticResponse`, React's `useOptimistic` hook, and the optimistic update guides of TanStack Query.

## Intent

Remove network latency from the user's perception of common, likely-to-succeed actions, while keeping the server as the source of truth and handling the rare failure honestly.

## Problem

Think of a grocery delivery app. A shopper builds a weekly order by tapping "+" next to items: milk, eggs, two loaves of bread. Each tap sends a request to the cart service, and the app shows a spinner on the row until the response comes back, then updates the quantity and the cart total.

On a home connection, the round trip takes 150 milliseconds and nobody notices. On a phone in a supermarket aisle, it takes 1.5 seconds. The shopper taps "+" twice quickly, sees the quantity stay at 1, taps again, and ends up with three loaves. The spinners make the app feel slow, the shopper loses trust in what the numbers mean, and support receives complaints about "phantom" items.

The server is not the problem. It accepts 99.9 percent of these requests. The interface is making the shopper wait to see an outcome that was almost certain from the moment they tapped.

## Context and forces

- **Latency is visible.** Response-time research going back to Robert Miller in 1968, later summarized by Jakob Nielsen, suggests that about 0.1 seconds feels instantaneous and that delays beyond about a second interrupt the user's flow of thought.
- **Most actions succeed.** Likes, adding to cart, toggling a setting, reordering a list, and sending a chat message rarely fail when input is valid.
- **The server is the authority.** It validates, applies business rules, assigns IDs, and may change the result (rounding a price, merging a duplicate).
- **Failures still happen.** Networks drop, sessions expire, stock runs out, and another device may have changed the same data.
- **Rapid successive actions overlap.** A second request may start before the first returns, and responses may arrive out of order.
- **Some actions are irreversible or costly.** Paying, deleting an account, or submitting a legal form should never appear done before it is.

## Solution

Keep two kinds of state on the client: the last state the server confirmed, and a list of pending actions that have not been confirmed yet. What the user sees is the confirmed state with every pending action applied on top. When the user acts, add the action to the pending list (the screen updates at once) and send the request. When the request succeeds, fold the server's response into the confirmed state and drop the action from the pending list. When it fails, drop the action, which automatically removes its effect from the screen, and tell the user what happened.

This "rebase" approach is more robust than mutating the visible state and trying to undo it later, because concurrent actions never have to be unwound in reverse order. It is how Apollo Client's optimistic layers and React's `useOptimistic` work conceptually.

The participants are:

- **Confirmed state.** The most recent server-authoritative data.
- **Pending actions.** Descriptions of user intents, each with a client-generated ID, waiting for confirmation.
- **Reducer.** A pure function that applies an action to state; used both for the optimistic view and, often, to predict the server result.
- **Mutation sender.** Sends the request, ideally with an [Idempotency Key](../idempotency-key/) so a retry cannot apply the action twice.
- **Reconciler.** On response, updates confirmed state and removes the pending action; on failure, removes it and reports the error.
- **Feedback.** Subtle pending indicators and clear failure messages, so the user is never misled for long.

## Structure

```mermaid
sequenceDiagram
    participant U as User
    participant C as Client store
    participant S as Cart service
    U->>C: tap "+" on bread
    C->>C: add pending action, view = confirmed + pending
    C-->>U: quantity shows 2 immediately
    C->>S: POST /cart/lines (idempotency key)
    alt success
        S-->>C: 200 with updated cart
        C->>C: confirmed = server cart, drop pending action
        C-->>U: view matches server (often unchanged)
    else failure
        S-->>C: 409 out of stock
        C->>C: drop pending action
        C-->>U: quantity back to 1, message shown
    end
```

The user sees the result of the tap without waiting. The network round trip still happens, but off the critical path of perception. In the common case, the server's answer matches the guess and nothing visibly changes. In the rare failure case, the view reverts and explains why.

## Example

This framework-neutral TypeScript store implements the rebase approach for a shopping cart. Any UI library can subscribe to it.

```typescript
// optimistic-cart.ts
export interface CartLine { sku: string; name: string; quantity: number; unitPriceCents: number }
export interface Cart { lines: CartLine[]; version: number }

export type CartAction =
  | { type: "set-quantity"; sku: string; quantity: number }
  | { type: "remove"; sku: string };

interface Pending { id: string; action: CartAction }

export function applyAction(cart: Cart, action: CartAction): Cart {
  switch (action.type) {
    case "set-quantity":
      return {
        ...cart,
        lines: cart.lines.map((l) => (l.sku === action.sku ? { ...l, quantity: action.quantity } : l)),
      };
    case "remove":
      return { ...cart, lines: cart.lines.filter((l) => l.sku !== action.sku) };
  }
}

type Listener = (view: { cart: Cart; pendingSkus: Set<string>; error?: string }) => void;

export class OptimisticCartStore {
  private pending: Pending[] = [];
  private listeners = new Set<Listener>();
  private lastError?: string;

  constructor(
    private confirmed: Cart,
    private readonly send: (action: CartAction, idempotencyKey: string) => Promise<Cart>,
  ) {}

  get view(): Cart {
    return this.pending.reduce((cart, p) => applyAction(cart, p.action), this.confirmed);
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    this.emit();
    return () => this.listeners.delete(listener);
  }

  async dispatch(action: CartAction): Promise<void> {
    const entry: Pending = { id: crypto.randomUUID(), action };
    this.pending.push(entry);
    this.lastError = undefined;
    this.emit(); // the screen updates now

    try {
      const serverCart = await this.send(action, entry.id);
      // Ignore stale responses that arrive after a newer confirmed version.
      if (serverCart.version >= this.confirmed.version) this.confirmed = serverCart;
    } catch (error) {
      this.lastError = error instanceof Error ? error.message : "Could not update your cart.";
    } finally {
      this.pending = this.pending.filter((p) => p.id !== entry.id);
      this.emit(); // either confirmed or rolled back
    }
  }

  private emit(): void {
    const pendingSkus = new Set(this.pending.map((p) => p.action.sku));
    for (const listener of this.listeners) listener({ cart: this.view, pendingSkus, error: this.lastError });
  }
}
```

Usage wires the store to the cart API and a simple renderer. The idempotency key travels with each request so that a network retry cannot add bread twice.

```typescript
// cart-page.ts
import { OptimisticCartStore, type Cart, type CartAction } from "./optimistic-cart.js";

class CartError extends Error {}

async function sendCartAction(action: CartAction, idempotencyKey: string): Promise<Cart> {
  const response = await fetch("/api/cart/actions", {
    method: "POST",
    headers: { "content-type": "application/json", "idempotency-key": idempotencyKey },
    body: JSON.stringify(action),
    signal: AbortSignal.timeout(10_000),
  });
  if (response.status === 409) {
    const body = (await response.json()) as { message: string };
    throw new CartError(body.message); // for example "Only 1 loaf of sourdough left"
  }
  if (!response.ok) throw new CartError("We could not update your cart. Please try again.");
  return (await response.json()) as Cart;
}

const initial = JSON.parse(document.getElementById("cart-state")!.textContent!) as Cart;
const store = new OptimisticCartStore(initial, sendCartAction);
const list = document.querySelector<HTMLUListElement>("#cart-lines")!;
const total = document.querySelector<HTMLElement>("#cart-total")!;
const alertBox = document.querySelector<HTMLElement>("#cart-alert")!;
const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

store.subscribe(({ cart, pendingSkus, error }) => {
  list.replaceChildren(
    ...cart.lines.map((line) => {
      const li = document.createElement("li");
      li.dataset.sku = line.sku;
      li.classList.toggle("is-pending", pendingSkus.has(line.sku)); // subtle visual hint
      li.innerHTML = `<span class="name"></span>
        <button type="button" data-delta="-1" aria-label="Remove one">-</button>
        <span class="qty"></span>
        <button type="button" data-delta="1" aria-label="Add one">+</button>`;
      li.querySelector(".name")!.textContent = line.name;
      li.querySelector(".qty")!.textContent = String(line.quantity);
      return li;
    }),
  );
  const cents = cart.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  total.textContent = money.format(cents / 100);
  alertBox.textContent = error ?? "";
});

list.addEventListener("click", (event) => {
  const button = (event.target as HTMLElement).closest<HTMLButtonElement>("button[data-delta]");
  const sku = button?.closest<HTMLLIElement>("li")?.dataset.sku;
  if (!button || !sku) return;
  const line = store.view.lines.find((l) => l.sku === sku);
  if (!line) return;
  const quantity = line.quantity + Number(button.dataset.delta);
  void store.dispatch(quantity <= 0 ? { type: "remove", sku } : { type: "set-quantity", sku, quantity });
});
```

Two taps in quick succession now produce two pending actions, and the quantity moves from 1 to 2 to 3 immediately. Each action carries an absolute quantity, not a delta, so even if the server processes them out of order the final state is predictable once the versions are compared. If the second action fails because stock ran out, only that action is dropped, the view shows 2, and the alert explains why.

## When to use

- Actions that succeed in the overwhelming majority of cases: likes, favorites, cart quantity changes, toggles, renaming, reordering, sending a chat message.
- The result of the action is predictable on the client, without server-only information.
- Latency is noticeable for your users, for example on mobile networks or with distant servers.
- A rollback is cheap and understandable: the user can see what reverted and try again.
- The server endpoint is idempotent or accepts an idempotency key, so retries are safe.

## When to not use

- Payments, orders, bookings with limited capacity, account deletion, or anything with legal or financial consequences. Show real progress and wait for confirmation.
- Actions that fail often (strict validation, heavy contention for scarce stock), where users would see frequent reversals.
- The server substantially transforms the result (pricing, generated content, search), so the client cannot guess it well.
- Side effects happen outside your UI immediately, such as an email sent to another person; showing "sent" before it is sent misleads.
- When a [Skeleton Screen](../skeleton-screen/) or simple progress indicator is honest and fast enough. Optimism adds state management cost.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Interface feels instant regardless of network latency | More client state: pending actions, reconciliation, rollback |
| Users keep their flow and make fewer duplicate taps | Users can briefly see a state that never becomes true |
| Works well with batching and background retry | Concurrency bugs (out-of-order responses, overlapping actions) are subtle |
| Server stays authoritative; the guess is always replaced | Requires idempotent endpoints to retry safely |
| Pairs naturally with offline queues | Failure messaging must be designed carefully or users miss reversals |

The central tension is between responsiveness and honesty. The faster the interface reacts, the more it asserts things the server has not agreed to yet. Optimistic UI is worth that risk when success is overwhelmingly likely and a reversal is cheap for the user to understand. As the cost of a wrong guess rises, shift toward pessimistic patterns that show progress and wait.

## Implementation notes

- **Store intents, not snapshots.** Keep actions in a pending list and derive the view, as in the example. Undoing by restoring a saved snapshot breaks when two actions overlap.
- **Use absolute values where you can.** "Set quantity to 3" is safer than "add 1" when requests can be duplicated or reordered. Pair with [Idempotency Key](../idempotency-key/) on the server.
- **Handle stale responses.** Compare versions or timestamps so an old response does not overwrite newer confirmed data. This is the client-side cousin of [Optimistic Concurrency Control](../optimistic-concurrency-control/).
- **Map temporary IDs.** When creating records, generate a client ID and replace it with the server ID on confirmation, updating any references.
- **Show pending state subtly.** A faded row or small icon tells attentive users that a change is in flight without bringing back the spinner.
- **Decide on retries.** Some actions should retry automatically with [Retry](../retry/) and backoff before rolling back; others should fail fast and let the user decide.
- **Keep a baseline.** Build the form or link so it works without the optimistic layer, then add optimism as a [Progressive Enhancement](../progressive-enhancement/).
- **Test failure paths.** Inject latency and errors in tests, including out-of-order responses, and assert that the view converges to server state.

## Known uses

- Apollo Client supports an `optimisticResponse` option on mutations that writes a temporary result into its cache, then replaces it with the real response.
- React 19 provides the `useOptimistic` hook, which derives an optimistic state from the current state and pending actions.
- TanStack Query documents optimistic updates via `onMutate` with rollback in `onError`.
- Messaging and collaboration apps commonly show a sent message right away with a pending indicator, and mark it failed with a retry option if delivery fails.

## Related patterns

- [Skeleton Screen](../skeleton-screen/): improves perceived speed while waiting; optimistic UI avoids waiting by showing the expected result.
- [Optimistic Concurrency Control](../optimistic-concurrency-control/): a data-layer technique that assumes no conflict and checks at commit; the same optimism on the server side.
- [Idempotency Key](../idempotency-key/): makes background retries of optimistic actions safe.
- [Retry](../retry/): recovers transient failures before resorting to a rollback.
- [Compensating Transaction](../compensating-transaction/): the back-end analog of rolling back an action that was presented as done.
- [Progressive Enhancement](../progressive-enhancement/): keeps a working, non-optimistic baseline beneath the instant interface.
- [Flux](../flux/): its action-and-reducer model fits optimistic updates naturally.
- [Command](../command/): pending actions are commands that can be replayed or discarded.

## References and further reading

- Apollo GraphQL documentation, "Optimistic mutation results". <https://www.apollographql.com/docs/react/performance/optimistic-ui>
- React documentation, "useOptimistic". <https://react.dev/reference/react/useOptimistic>
- TanStack Query documentation, "Optimistic Updates". <https://tanstack.com/query/latest/docs/framework/react/guides/optimistic-updates>
- Robert B. Miller, "Response time in man-computer conversational transactions", *Proceedings of the AFIPS Fall Joint Computer Conference*, 1968.
- Jakob Nielsen, *Usability Engineering*, Academic Press, 1993. Discusses the 0.1, 1, and 10 second response time limits.
- Luke Wroblewski, "Mobile Design Details: Avoid The Spinner", LukeW Ideation + Design. <https://www.lukew.com/ff/entry.asp?1797>
- Wikipedia, "Optimistic replication". <https://en.wikipedia.org/wiki/Optimistic_replication>
