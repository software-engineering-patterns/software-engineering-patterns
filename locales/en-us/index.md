# Software Engineering Patterns

A [software design pattern](https://en.wikipedia.org/wiki/Software_design_pattern) is a reusable, named solution to a problem that keeps coming up in software. This site explains hundreds of them, one per page, along with the principles behind them, the anti-patterns and code smells that signal trouble, and the refactorings that move code from one design to a better one.

## What you will find here

The catalog has five kinds of entry:

- **Patterns** describe a solution to a recurring problem in a context, such as [Circuit Breaker](patterns/circuit-breaker/), [Strategy](patterns/strategy/), or [Event Sourcing](patterns/event-sourcing/).
- **Principles** are broad guidelines that apply across many designs, such as [Single Responsibility Principle](patterns/single-responsibility-principle/) and [You Aren't Gonna Need It](patterns/you-arent-gonna-need-it/).
- **Anti-patterns** are common responses to a problem that look reasonable but backfire, such as [God Object](patterns/god-object/) and [Big Ball of Mud](patterns/big-ball-of-mud/).
- **Code smells** are surface symptoms that often point to a deeper design problem, such as [Long Function](patterns/long-function/) and [Feature Envy](patterns/feature-envy/).
- **Refactorings** are small, behavior-preserving changes that improve existing code, such as [Extract Function](patterns/extract-function/) and [Replace Conditional with Polymorphism](patterns/replace-conditional-with-polymorphism/).

The entries are grouped into categories that range from classic object-oriented design through enterprise integration, distributed systems, resilience, cloud, microservices, concurrency, functional programming, data, domain-driven design, security, testing, user interfaces, API design, DevOps, team organization, and AI and machine learning. The [patterns list](patterns/) shows every entry by category.

## How each page is organized

Every page starts with a short summary and then explains the problem, the forces that make it hard, and the solution. Most pages include a [Mermaid](https://mermaid.js.org/) diagram and a realistic example in [TypeScript](https://www.typescriptlang.org/). Every page has a "When to use" section and a "When to not use" section, because knowing when a pattern does not fit matters as much as knowing when it does. Each page ends with related entries and a list of references for further reading.

## Where the patterns come from

Patterns are discovered, not invented. The idea comes from the architect Christopher Alexander, whose book [A Pattern Language](https://en.wikipedia.org/wiki/A_Pattern_Language) (1977) described recurring solutions in buildings and towns. Kent Beck and Ward Cunningham brought the idea to software in 1987, and the book [Design Patterns: Elements of Reusable Object-Oriented Software](https://en.wikipedia.org/wiki/Design_Patterns) (1994) by Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides made it mainstream. Later catalogs extended the idea to software architecture, enterprise applications, integration, distributed systems, and many other areas. Each page cites its sources, with links to [Wikipedia](https://www.wikipedia.org/) and to the original books, papers, and articles where possible.

## How to use this site

Read a pattern when you face the problem it solves, not before. A pattern is a starting point for a design conversation, not a template to copy. The "When to not use" section and the trade-offs table on each page are there to help you decide whether the pattern earns its cost in your situation.
