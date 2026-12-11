# Patterns

This is the full catalog: 831 entries in 24 categories. Each entry is a pattern, a principle, an anti-pattern, a code smell, or a refactoring, and each has its own page with an explanation, a TypeScript example, guidance on when to use it and when to not use it, and references.

## Categories

- [Object-Oriented Design](#object-oriented-design) (50)
- [GRASP](#grasp) (9)
- [Principles](#principles) (30)
- [Software Architecture](#software-architecture) (30)
- [Enterprise Application Architecture](#enterprise-application-architecture) (48)
- [Enterprise Integration](#enterprise-integration) (64)
- [Distributed Systems](#distributed-systems) (40)
- [Resilience](#resilience) (26)
- [Cloud Design](#cloud-design) (29)
- [Microservices](#microservices) (23)
- [Concurrency](#concurrency) (30)
- [Functional Programming](#functional-programming) (31)
- [Data](#data) (35)
- [Domain-Driven Design](#domain-driven-design) (22)
- [Security](#security) (32)
- [Testing](#testing) (33)
- [User Interface](#user-interface) (24)
- [API Design](#api-design) (14)
- [DevOps and Delivery](#devops-and-delivery) (34)
- [Organizational](#organizational) (33)
- [AI and Machine Learning](#ai-and-machine-learning) (38)
- [Anti-Patterns](#anti-patterns) (59)
- [Code Smells](#code-smells) (31)
- [Refactorings](#refactorings) (66)

## Object-Oriented Design

The classic creational, structural, and behavioral design patterns for composing objects and classes.

- [Abstract Factory](abstract-factory/): Provide one interface for creating a whole family of related objects, so client code gets a matching set without naming any concrete class.
- [Builder](builder/): Separate the step-by-step construction of a complex object from its final representation, so the same steps can produce valid, often immutable, results.
- [Factory Method](factory-method/): Define a method for creating an object and let subclasses or callers decide which concrete class it returns, so the surrounding code depends only on an interface.
- [Prototype](prototype/): Create new objects by copying a fully configured existing instance instead of building each one from scratch through its class.
- [Singleton](singleton/): Ensure a class has exactly one instance and give the program a well-known way to reach it, usually at the cost of hidden global state.
- [Adapter](adapter/): Convert the interface of an existing class into the interface your code expects, so classes with incompatible interfaces can work together unchanged.
- [Bridge](bridge/): Split an abstraction from its implementation into two separate class hierarchies joined by a reference, so each side can grow without multiplying the other.
- [Composite](composite/): Compose objects into tree structures and let clients treat a single object and a group of objects through the same interface.
- [Decorator](decorator/): Wrap an object in another object with the same interface that adds behavior before or after delegating, so responsibilities can be stacked at run time without subclassing.
- [Facade](facade/): Provide one simple, task-oriented interface in front of a complicated subsystem so most clients never need to learn the subsystem's many classes.
- [Flyweight](flyweight/): Share one immutable object among many uses by keeping the state that is the same everywhere inside it and passing the state that differs in from outside.
- [Proxy](proxy/): Put a stand-in object with the same interface in front of a real object to control access to it, whether that means calling it across a network, creating it lazily, or checking permissions first.
- [Chain of Responsibility](chain-of-responsibility/): Pass a request along a chain of handler objects until one of them decides it, so the sender never needs to know which handler will act.
- [Command](command/): Turn a request into an object that carries everything needed to perform it, so you can queue, log, retry, or undo it like any other piece of data.
- [Interpreter](interpreter/): Represent the grammar of a small language as a class hierarchy and evaluate sentences in that language by walking a tree of those objects.
- [Iterator](iterator/): Give sequential access to the elements of a collection through a separate cursor object, without exposing how the collection stores them.
- [Mediator](mediator/): Route the interactions among a group of objects through one coordinating object, so the objects stop referring to each other directly.
- [Memento](memento/): Capture an object's internal state in an opaque snapshot that another object can keep and later hand back, so the state can be restored without breaking encapsulation.
- [Observer](observer/): Let an object announce its changes to any number of interested objects through a subscription interface, so the announcer never needs to know who is listening or what they do with the news.
- [State](state/): Let an object change its behavior when its internal state changes by delegating to a state object, so each state's rules live together instead of being scattered across conditionals.
- [Strategy](strategy/): Define a family of interchangeable algorithms behind one interface so the code that uses them can pick one at run time without knowing how it works.
- [Template Method](template-method/): Define the skeleton of an algorithm once in a base class and let subclasses fill in specific steps, so the overall sequence stays fixed while the details vary.
- [Visitor](visitor/): Represent an operation over the elements of an object structure as a separate object, so you can add new operations without changing the element classes.
- [Object Pool](object-pool/): Keep a bounded set of initialized, reusable objects and lend them out on request, so expensive creation happens rarely and the number of live objects never exceeds a limit.
- [Lazy Initialization](lazy-initialization/): Delay creating an object, computing a value, or acquiring a resource until the first time it is actually needed, then keep the result for every later use.
- [Multiton](multiton/): Guarantee exactly one instance of a class per key, and give callers a single access point that returns the instance for a key, creating it on first request.
- [Dependency Injection](dependency-injection/): Give an object the collaborators it needs from the outside, usually through its constructor, instead of letting it create or look them up itself.
- [Inversion of Control](inversion-of-control/): Let a framework or container own the flow of control and call your code at the right moments, instead of your code calling a library step by step.
- [Service Locator](service-locator/): Provide a central registry that code asks, at run time, for the implementation of a service it needs, so callers depend on the registry instead of on concrete classes.
- [Null Object](null-object/): Represent the absence of a collaborator with an object that implements the expected interface and does nothing, so callers never have to check for null.
- [Type Object](type-object/): Model the kinds of a thing as instances of a "type" class instead of as subclasses, so new kinds can be defined as data at run time without writing or deploying code.
- [Extension Object](extension-object/): Let an object gain new interfaces after the fact by attaching separate extension objects that clients look up by key, instead of widening the object's own interface.
- [Role Object](role-object/): Model the different roles an object plays as separate role objects attached to a shared core, so roles can be added and removed at run time without subclassing.
- [Mixin](mixin/): Package a reusable slice of behavior as a class that is parameterized by its superclass, so you can add it to many unrelated classes without a deep inheritance tree.
- [Marker Interface](marker-interface/): Tag a type with an interface that adds no methods, so code can check at compile time or run time that a value has a property the type system cannot otherwise express.
- [Delegation](delegation/): Have an object hand part of its work to another object it holds, instead of inheriting that work from a superclass, so reuse comes from composition you control.
- [Fluent Interface](fluent-interface/): Design an API so that calls chain together and read like a sentence in the problem domain, usually by having each method return an object that offers the next sensible step.
- [Private Class Data](private-class-data/): Move a class's set-once attributes into a separate, closed data object so that even the class's own methods cannot change them after construction.
- [Servant](servant/): Put an operation shared by several unrelated classes into one helper object that receives the objects it serves as parameters, instead of copying the operation into each class.
- [Double Dispatch](double-dispatch/): Choose the code to run based on the run-time types of two objects by making two chained virtual calls, each of which resolves one of the types.
- [Resource Acquisition Is Initialization](resource-acquisition-is-initialization/): Tie every resource to the lifetime of an object that acquires it on creation and releases it automatically when it goes out of scope, so cleanup happens on every exit path.
- [Immutable Object](immutable-object/): Build objects whose state is fixed at construction and expose operations that return new objects instead of changing the old one, so any reference can be shared safely.
- [Finite-State Machine](finite-state-machine/): Model a component's lifecycle as a fixed set of named states and explicit, event-driven transitions between them, so that every allowed change is declared and every other change is rejected.
- [Module](module/): Group related state and functions behind one named unit that exposes a small public API and keeps everything else private.
- [Interceptor](interceptor/): Let a framework call out to registered extensions at well-defined points in its processing, passing them a context object, so new services can be added without changing the framework.
- [Wrapper Facade](wrapper-facade/): Encapsulate a low-level, function-based API (such as operating system calls) inside small, cohesive, type-safe classes that manage handles, errors, and cleanup for you.
- [Component Configurator](component-configurator/): Let an application link, initialize, suspend, resume, and unlink component implementations at run time, driven by configuration, without stopping or rebuilding the application.
- [Extension Interface](extension-interface/): Let a component export several separate interfaces and let clients ask at run time for the one they need, so the component can grow new capabilities without breaking existing clients.
- [Plugin](plugin/): Choose which implementation of an interface the application uses from configuration at startup, rather than hard-coding the choice in the code that compiles against the interface.
- [Specification](specification/): Wrap a business rule that answers "does this object qualify?" in its own object, so the rule can be named, combined with and, or, and not, and reused for checking, querying, and building.

## GRASP

General Responsibility Assignment Software Patterns: guidelines for deciding which object should do what.

- [Information Expert](information-expert/): Give a responsibility to the class that already holds the information needed to carry it out.
- [Creator](creator/): Make a class responsible for creating instances of another class when it contains, aggregates, records, closely uses, or holds the initializing data for them.
- [Controller](controller-grasp/): Route each system operation from the user interface to a non-UI object that represents the system or a use case, which then coordinates the domain objects that do the work.
- [Low Coupling](low-coupling/): Assign responsibilities so that classes depend on as few other classes, and on as little about them, as the design allows.
- [High Cohesion](high-cohesion/): Assign responsibilities so that each class does a focused, closely related set of things and stays understandable, maintainable, and reusable.
- [Polymorphism](polymorphism-grasp/): When behavior varies by type, give each type its own implementation of a shared operation instead of testing the type with conditionals.
- [Pure Fabrication](pure-fabrication/): Invent a class that represents no domain concept so you can give it a responsibility that would hurt cohesion or coupling anywhere else.
- [Indirection](indirection/): Put an intermediate object between two components so they collaborate without depending on each other directly.
- [Protected Variations](protected-variations/): Find the places where change or instability is likely and wrap them in a stable interface so the rest of the system is not disturbed when they vary.

## Principles

Design principles such as SOLID, DRY, and YAGNI that guide decisions when no specific pattern applies.

- [Single Responsibility Principle](single-responsibility-principle/) (principle): Gather together the code that changes for the same reason, and separate the code that changes for different reasons, so each module answers to one group of stakeholders.
- [Open-Closed Principle](open-closed-principle/) (principle): Design modules so you can add new behavior by writing new code, instead of editing code that already works and that other code depends on.
- [Liskov Substitution Principle](liskov-substitution-principle/) (principle): A subtype must honor every promise its supertype makes, so code written against the supertype keeps working when handed any subtype.
- [Interface Segregation Principle](interface-segregation-principle/) (principle): Give each client a narrow interface containing only the operations it uses, so changes to unrelated operations cannot ripple into it.
- [Dependency Inversion Principle](dependency-inversion-principle/) (principle): Make high-level policy own the abstractions it needs, and make low-level details such as databases and APIs depend on those abstractions, instead of the other way around.
- [Don't Repeat Yourself](dont-repeat-yourself/) (principle): Give every piece of knowledge in a system one authoritative home, and derive everything else from it, so a change in the knowledge is a change in one place.
- [Keep It Simple](keep-it-simple/) (principle): Prefer the simplest design that fully solves today's problem, because every extra moving part costs understanding, testing, and maintenance for the rest of the system's life.
- [You Aren't Gonna Need It](you-arent-gonna-need-it/) (principle): Do not build a capability until a real, current requirement calls for it, because presumptive features cost effort now, delay real value, and burden every later change.
- [Law of Demeter](law-of-demeter/) (principle): A method should talk only to its immediate collaborators (its own object, its parameters, objects it creates, and its direct components), never reach through them to strangers.
- [Separation of Concerns](separation-of-concerns/) (principle): Divide a system so that each part deals with one concern, letting you reason about, change, and test that concern without holding all the others in your head.
- [Information Hiding](information-hiding/) (principle): Hide each design decision that is likely to change inside a module, behind an interface that reveals as little as possible, so the decision can change without rippling through the system.
- [Composition over Inheritance](composition-over-inheritance/) (principle): Prefer building behavior by combining small objects that hold references to each other over extending classes, and reserve inheritance for genuine, stable "is-a" relationships.
- [Tell, Don't Ask](tell-dont-ask/) (principle): Tell an object what you want done instead of pulling its data out, deciding for it, and pushing the result back in.
- [Command-Query Separation](command-query-separation/) (principle): Every method should either change state and return nothing, or return a value and change nothing, never both.
- [Principle of Least Astonishment](principle-of-least-astonishment/) (principle): Make a component behave the way most of its users already expect, so that nothing it does surprises them.
- [Robustness Principle](robustness-principle/) (principle): Be conservative in what you send and liberal in what you accept, while knowing exactly where tolerance turns into a liability.
- [Fail Fast](fail-fast/) (principle): Detect errors as early as possible and stop with a clear, visible failure instead of continuing in a bad state.
- [Hollywood Principle](hollywood-principle/) (principle): "Don't call us, we'll call you": let the framework or higher-level component decide when your code runs, instead of your code driving the flow.
- [Convention over Configuration](convention-over-configuration/) (principle): Give every recurring decision a sensible default that the tool follows automatically, so you write configuration only where your system differs from the norm.
- [Worse Is Better](worse-is-better/) (principle): A simple, incomplete design that ships and spreads early often beats a correct, complete one that arrives late, because simplicity of implementation drives adoption and improvement.
- [Boy Scout Rule](boy-scout-rule/) (principle): Whenever you touch code, leave it a little cleaner than you found it, so that routine work steadily improves the codebase instead of slowly degrading it.
- [Rule of Three](rule-of-three/) (principle): Tolerate the second copy of similar code, and refactor to remove duplication when the third appears, because three examples reveal the right abstraction far better than two.
- [Acyclic Dependencies Principle](acyclic-dependencies-principle/) (principle): Allow no cycles in the dependency graph between components, so that each component can be built, tested, and released without dragging in everything that depends on it.
- [Stable Dependencies Principle](stable-dependencies-principle/) (principle): Make every dependency between components point toward the more stable component, so that code designed to change often is never something hard-to-change code relies on.
- [Stable Abstractions Principle](stable-abstractions-principle/) (principle): A component should be as abstract as it is stable, so that the parts everyone depends on can still be extended without being edited.
- [Reuse-Release Equivalence Principle](reuse-release-equivalence-principle/) (principle): What you share for reuse must be packaged, versioned, and released as a unit, so that the people who depend on it can choose when to take changes.
- [Common Closure Principle](common-closure-principle/) (principle): Put code that changes for the same reasons and at the same times into the same component, and keep code that changes for different reasons apart.
- [Common Reuse Principle](common-reuse-principle/) (principle): Do not force the users of a component to depend on things they do not need; classes that are reused together belong together, and the rest belong elsewhere.
- [Design by Contract](design-by-contract/) (principle): Specify each routine's obligations and guarantees as preconditions, postconditions, and invariants, so that callers and implementers know exactly who is responsible for what.
- [Gall's Law](galls-law/) (principle): A complex system that works has always grown from a simple system that worked, so start with something small that runs and evolve it.

## Software Architecture

Large-scale structures for whole systems, such as layers, hexagonal architecture, and pipes and filters.

- [Layered Architecture](layered-architecture/): Organize a system into horizontal layers, each offering services to the layer above and depending only on the layer below.
- [Client-Server Architecture](client-server-architecture/): Split a system into servers that own resources and offer services, and clients that request those services over a network.
- [Peer-to-Peer Architecture](peer-to-peer-architecture/): Build a system from equal nodes that each act as both client and server, sharing resources directly with one another instead of through a central server.
- [Pipes and Filters](pipes-and-filters/): Break a processing task into a sequence of independent steps (filters) connected by channels (pipes), so each step transforms a stream of data and passes it on.
- [Blackboard](blackboard/): Let several independent specialist components cooperate on a problem with no known deterministic solution by reading and refining partial results on a shared data store, under the direction of a control component.
- [Broker](broker/): Decouple clients from the location and implementation of remote services by routing every request through an intermediary that finds the right server, forwards the call, and returns the result.
- [Presentation-Abstraction-Control](presentation-abstraction-control/): Structure an interactive system as a tree of cooperating agents, each with its own presentation, abstraction, and control, where only the controls talk to each other.
- [Microkernel Architecture](microkernel-architecture/): Keep a small, stable core that provides only the essential mechanisms, and deliver features as plug-in modules that the core discovers, loads, and calls through a fixed contract.
- [Reflection](reflection-architecture/): Split a system into a meta level that describes its own structure and behavior and a base level that consults that description, so the system can change itself at run time through a defined protocol.
- [Hexagonal Architecture](hexagonal-architecture/): Put the application's logic at the center, let it talk to the outside world only through ports it defines, and connect each technology to a port with a replaceable adapter.
- [Onion Architecture](onion-architecture/): Arrange an application in concentric rings with the domain model at the center, where every ring may depend only on rings closer to the center and infrastructure lives on the outside.
- [Clean Architecture](clean-architecture/): Organize a system as concentric circles of entities, use cases, interface adapters, and frameworks, with source-code dependencies pointing only inward so business rules never depend on delivery or storage details.
- [Event-Driven Architecture](event-driven-architecture/): Build a system from components that announce facts about what happened as events and react to other components' events, instead of calling each other directly.
- [Service-Oriented Architecture](service-oriented-architecture/): Expose an organization's business capabilities as reusable, contract-described services that applications compose, usually through shared integration infrastructure.
- [Microservice Architecture](microservice-architecture/): Build one application as a suite of small services, each owning one business capability and its own data, that teams can deploy independently.
- [Modular Monolith](modular-monolith/): Deploy the application as one unit, but divide it inside into strongly bounded modules that each own their data and talk only through explicit public interfaces.
- [Monolithic Architecture](monolithic-architecture/): Build, test, and deploy the whole application as one unit that runs in a single process and usually shares one database.
- [Serverless Architecture](serverless-architecture/): Build applications from short-lived, event-triggered functions and fully managed services, so the cloud provider runs, scales, and bills the infrastructure per use.
- [Space-Based Architecture](space-based-architecture/): Take the central database out of the request path by keeping working data in replicated in-memory grids inside many identical processing units, and write changes to the database asynchronously.
- [Shared-Nothing Architecture](shared-nothing-architecture/): Build a system from independent nodes that each own their own processor, memory, and storage, partition the data among them, and let them coordinate only by passing messages.
- [Cell-Based Architecture](cell-based-architecture/): Run many complete, independent copies of a workload, called cells, each serving a fixed subset of customers behind a thin router, so that any failure or bad deployment affects only one cell.
- [Vertical Slice Architecture](vertical-slice-architecture/): Organize an application around individual features or requests, each a slice that owns everything from the endpoint down to data access, instead of around horizontal technical layers.
- [Self-Contained Systems](self-contained-systems/): Split a large application into a handful of autonomous web applications, each owning one business domain end to end with its own user interface, logic, and data, integrated mainly through links and asynchronous events.
- [Entity Component System](entity-component-system/): Model a simulation as plain entity identifiers, data-only components attached to them, and systems that run behavior over every entity holding a given set of components.
- [Rules Engine](rules-engine/): Keep business rules as data that a small, general engine evaluates against a set of facts, instead of hard-coding them as nested conditionals.
- [Command Query Responsibility Segregation](command-query-responsibility-segregation/): Use one model to change state and a separate, purpose-built model to read it, so each side can be designed, stored, and scaled for its own job.
- [Event Sourcing](event-sourcing/): Store every change to an entity as an immutable event in an append-only log, and derive current state by replaying those events.
- [Multitenancy](multitenancy/): Serve many customer organizations from one deployment of an application, sharing infrastructure while keeping each tenant's data, configuration, and performance isolated.
- [Reactive Systems](reactive-systems/): Build systems from components that communicate by asynchronous messages, so the whole stays responsive under load and failure by being resilient, elastic, and message-driven.
- [Strangler Fig Application](strangler-fig-application/): Replace a legacy system gradually by routing one capability at a time to new code behind a shared entry point, until the old system can be switched off.

## Enterprise Application Architecture

Patterns for business applications: domain logic, data source mapping, sessions, and web presentation.

- [Transaction Script](transaction-script/): Organize business logic as one procedure per user request, where each procedure reads data, applies the rules, and writes the results inside a single transaction.
- [Domain Model](domain-model/): Represent the business as a web of objects that hold both data and the rules that govern it, so complex logic lives with the concepts it belongs to.
- [Table Module](table-module/): Put the business logic for each database table in one class that operates on a whole record set of that table's rows, rather than one object per row.
- [Service Layer](service-layer/): Define the application's boundary as a set of operations that coordinate domain logic, transactions, and side effects, so every client gets the same behavior.
- [Table Data Gateway](table-data-gateway/): One object per database table that holds all the SQL for that table, offering find, insert, update, and delete methods that take and return plain data.
- [Row Data Gateway](row-data-gateway/): Represent each database row as an object whose fields mirror the columns and which knows how to insert, update, and delete itself, with finders on a separate class.
- [Active Record](active-record/): A domain object that wraps one database row, holds the business logic for that data, and knows how to load, save, and delete itself.
- [Data Mapper](data-mapper/): A layer of mapper objects that moves data between domain objects and the database while keeping each unaware of the other.
- [Unit of Work](unit-of-work/): Keep a list of the objects a business transaction creates, changes, and deletes, then write all of those changes to the database together in one go.
- [Identity Map](identity-map/): Keep a per-session map from database identity to loaded object, so that each row is loaded into exactly one object and every lookup returns that same object.
- [Lazy Load](lazy-load/): Load an object without some of its related data, and fetch that data from the database only when the code actually asks for it.
- [Identity Field](identity-field/): Store the database primary key inside each in-memory object, so the object always knows which row it belongs to.
- [Foreign Key Mapping](foreign-key-mapping/): Map an object reference to a foreign key column in the referring table, and map a collection to the foreign keys that point back at its owner.
- [Association Table Mapping](association-table-mapping/): Store a many-to-many association between objects as a separate link table whose rows hold a foreign key to each side.
- [Dependent Mapping](dependent-mapping/): Let the owner's mapper load and save a child class that has no identity of its own, so the child never needs a mapper, an identity field, or separate change tracking.
- [Embedded Value](embedded-value/): Store a small value object, such as a money amount or a date range, as a set of columns in its owner's table instead of in a table of its own.
- [Serialized LOB](serialized-lob/): Save a graph of objects by serializing it into a single large object, text or binary, stored in one column of the owner's row.
- [Single Table Inheritance](single-table-inheritance/): Store every class of an inheritance hierarchy in one table, with a column for each field of every class and a type column that says which class a row holds.
- [Class Table Inheritance](class-table-inheritance/): Map an inheritance hierarchy to relational tables with one table per class, each holding only the fields that class declares, joined by a shared primary key.
- [Concrete Table Inheritance](concrete-table-inheritance/): Map an inheritance hierarchy to relational tables with one self-contained table per concrete class, each holding every field that class has, inherited ones included.
- [Metadata Mapping](metadata-mapping/): Describe how object fields correspond to database columns as data, and let one generic mapper read that description instead of hand-writing mapping code for every class.
- [Query Object](query-object/): Represent a database query as an object built from domain terms, which can then translate itself into SQL or another query language.
- [Repository](repository/): Give the domain a collection-like interface for finding and storing aggregates, and hide the mapping and query code behind it.
- [Page Controller](page-controller/): Handle each page or action of a web site with its own controller object that reads the request, calls the domain, and picks the view.
- [Front Controller](front-controller/): Route every web request through a single handler object that performs shared work once and then dispatches to the command that handles that specific request.
- [Application Controller](application-controller/): Centralize screen navigation and application flow in one object that decides which domain logic to run and which view to show next, based on the request and the current state of the interaction.
- [Template View](template-view/): Render output by writing the page as a static template with markers that are replaced by dynamic values when the page is requested.
- [Transform View](transform-view/): Render output by walking the domain data element by element and applying a transformation rule to each kind of element, instead of filling in a page-shaped template.
- [Two Step View](two-step-view/): Render a page in two stages, first turning domain data into a logical, presentation-neutral screen and then turning that logical screen into the final formatted output.
- [Remote Facade](remote-facade/): Put a coarse-grained interface in front of fine-grained objects so that remote clients can do useful work in a few calls instead of many.
- [Data Transfer Object](data-transfer-object/): Carry data between processes in one plain, serializable object so a remote caller gets everything it needs in a single call.
- [Client Session State](client-session-state/): Keep a user's session state on the client, in cookies, URLs, hidden fields, or tokens, and send it back with every request so the server stays stateless.
- [Server Session State](server-session-state/): Keep a user's session state on the server, as a serialized object found through a session identifier that the client sends with each request.
- [Database Session State](database-session-state/): Store a user's session state as ordinary records in the application database, marked as pending until the business transaction commits.
- [Gateway](gateway/): Wrap access to an external system or resource in an object whose interface speaks your application's language, so the rest of the code never touches the foreign API.
- [Mapper](mapper/): Put an independent object between two subsystems that must exchange data, so that each can work without knowing the other or the mapper exists.
- [Layer Supertype](layer-supertype/): Give every class in a layer one common base type that holds the behavior they all share, such as identity, versioning, or event collection.
- [Separated Interface](separated-interface/): Declare an interface in one package and implement it in another, so the code that uses the interface never depends on the package that implements it.
- [Registry](registry/): A well-known object that other objects use to find common objects and services when passing them along explicitly is impractical.
- [Value Object](value-object/): A small, usually immutable object whose equality is based on the values it holds rather than on identity, such as a date range, an email address, or an amount of money.
- [Money](money/): Represent a monetary amount as a value object that pairs an exact amount with its currency and owns the arithmetic, rounding, allocation, and formatting rules for it.
- [Special Case](special-case/): Represent a particular case, such as a missing, unknown, or erased customer, with its own object that implements the same interface and supplies sensible behavior, so callers stop checking for it.
- [Service Stub](service-stub/): Replace a troublesome external service with a simple in-process stand-in behind the same interface, so development and tests run fast, cheap, and predictable.
- [Record Set](record-set/): An in-memory representation of tabular data that looks like the result of a SQL query but can be passed around, edited, and written back to the database.
- [Optimistic Offline Lock](optimistic-offline-lock/): Detect conflicting edits in a long-running business transaction by checking, at commit time, that the data has not changed since you read it, and roll back if it has.
- [Pessimistic Offline Lock](pessimistic-offline-lock/): Prevent conflicts in a long-running business transaction by making a session acquire a lock on the data before it starts editing, so only one session at a time can work on it.
- [Coarse-Grained Lock](coarse-grained-lock/): Lock a whole group of related objects with a single lock, so that changing any member of the group means acquiring or checking that one lock.
- [Implicit Lock](implicit-lock/): Let the framework or a layer supertype acquire, check, and release offline locks automatically, so application developers cannot forget to lock.

## Enterprise Integration

Messaging patterns for connecting applications through channels, routers, translators, and endpoints.

- [File Transfer](file-transfer/): Integrate applications by having one write files in an agreed format and location that another reads and processes on its own schedule.
- [Shared Database](shared-database/): Integrate applications by having them read and write the same database, so every application sees one consistent copy of the data.
- [Remote Procedure Invocation](remote-procedure-invocation/): Integrate applications by letting one call a procedure exposed by another and wait for its result, as if the call were local.
- [Messaging](messaging/): Integrate applications by sending small, self-contained messages through channels managed by a messaging system, so senders and receivers never have to be available at the same time.
- [Message Channel](message-channel/): Connect a sending application to receiving applications through a named, logical pipe in the messaging system, so senders address a channel rather than a receiver.
- [Message](message/): Package the data that one application sends to another as a self-contained record with a header the messaging system and receivers understand and a body the receiver interprets.
- [Message Router](message-router/): A filter that reads each incoming message and forwards it, unchanged, to exactly one of several output channels chosen by a set of conditions.
- [Message Translator](message-translator/): A filter between two systems that converts messages from one data format into another so that applications with different data models can exchange them.
- [Message Endpoint](message-endpoint/): The piece of an application that connects it to a messaging channel, so the rest of the code sends and receives data without knowing anything about messaging.
- [Point-to-Point Channel](point-to-point-channel/): A channel that delivers each message to exactly one receiver, even when several receivers are listening.
- [Publish-Subscribe Channel](publish-subscribe-channel/): A channel that delivers a copy of each message to every subscriber, so one announcement can reach any number of independent receivers.
- [Datatype Channel](datatype-channel/): Use a separate channel for each type of data, so every receiver knows what kind of message it will get without inspecting it.
- [Invalid Message Channel](invalid-message-channel/): When a receiver gets a message it cannot make sense of, it moves the message to a dedicated channel for bad messages instead of discarding it or choking on it.
- [Dead Letter Channel](dead-letter-channel/): When the messaging system cannot deliver a message, it moves the message to a dedicated channel instead of losing it or retrying it forever.
- [Guaranteed Delivery](guaranteed-delivery/): Persist each message at every hop until the next hop has safely stored it, so that a crash or restart anywhere along the way cannot lose it.
- [Channel Adapter](channel-adapter/): Connect an application that knows nothing about messaging to a messaging system by placing an adapter between them that turns the application's data and events into messages, and messages into calls on the application.
- [Messaging Bridge](messaging-bridge/): Connect two separate messaging systems with a component that consumes messages from channels in one and republishes them, unchanged, to matching channels in the other.
- [Message Bus](message-bus/): Give a set of applications a shared messaging backbone, a common data model, and a common set of commands and events, so that any of them can be added or removed without the others noticing.
- [Command Message](command-message/): A message that asks one specific receiver to perform an action, carrying the operation name and its arguments.
- [Document Message](document-message/): A message that transfers a self-contained data structure between applications and leaves the decision about what to do with it to the receiver.
- [Event Message](event-message/): A message that announces that something has happened, so that any interested application can react, without the sender asking anyone to do anything.
- [Request-Reply](request-reply/): Get a response over one-way messaging by sending a request on one channel and receiving the reply on a separate reply channel.
- [Return Address](return-address/): The request message carries the address of the channel where the reply should go, so a replier can answer any requestor without knowing it in advance.
- [Correlation Identifier](correlation-identifier/): Each reply or follow-up message carries an identifier that ties it to the request or conversation it belongs to, so the receiver can match them up.
- [Message Sequence](message-sequence/): Send one large logical payload as a numbered series of messages that the receiver can recognize, order, and reassemble.
- [Message Expiration](message-expiration/): Stamp a message with the time after which it is no longer useful, so the messaging system or the receiver discards it instead of acting on stale data.
- [Format Indicator](format-indicator/): Put a field in every message that says which format or version it uses, so receivers can parse it correctly while the format evolves.
- [Content-Based Router](content-based-router/): Inspect each message and send it to exactly one of several output channels based on what the message contains.
- [Message Filter](message-filter/): Pass along only the messages a receiver cares about and discard the rest, based on criteria applied to each message.
- [Dynamic Router](dynamic-router/): A router whose routing rules are built and changed at runtime by control messages from the destinations themselves.
- [Recipient List](recipient-list/): Compute the set of interested recipients for each message, then send a copy of the message to every one of them.
- [Splitter](splitter/): Break a message that contains several elements into a series of smaller messages, one per element, so each can be processed on its own.
- [Aggregator](aggregator/): Collect related messages, decide when the set is complete, and combine them into a single message.
- [Resequencer](resequencer/): Buffer messages that arrive out of order and release them in their correct sequence.
- [Composed Message Processor](composed-message-processor/): Process a composite message by splitting it into parts, routing each part to the processor that handles it, and aggregating the results into one reply.
- [Scatter-Gather](scatter-gather/): Send the same request to several recipients in parallel, then collect their replies and combine them into a single response.
- [Routing Slip](routing-slip/): Attach the list of processing steps to the message itself, so each step does its work and forwards the message to the next step named on the slip.
- [Process Manager](process-manager/): Coordinate a multi-step, message-driven process from one stateful component that receives every intermediate result and decides which message to send next.
- [Message Broker](message-broker/): Route messages between many applications through one central hub that receives each message, works out its destinations, translates it as needed, and forwards it.
- [Envelope Wrapper](envelope-wrapper/): Wrap application data in an envelope that carries the headers, encoding, and security the messaging infrastructure requires, and unwrap it again before the receiving application sees it.
- [Content Enricher](content-enricher/): Add data a receiver needs but the sender does not have, by looking it up, computing it, or taking it from the environment while the message is in transit.
- [Content Filter](content-filter/): Remove the data items a receiver does not need from each message, and simplify its structure, so the receiver gets only what it should see.
- [Claim Check](claim-check/): Store a large message payload in external storage, send only a small reference through the messaging system, and let the receiver redeem the reference when it needs the data.
- [Normalizer](normalizer/): Route each incoming message to a translator chosen by its format, so that semantically equivalent messages arriving in different shapes all leave in one common format.
- [Canonical Data Model](canonical-data-model/): Define one application-independent data format for the messages exchanged between systems, so each system translates only to and from that format instead of to every other system's format.
- [Messaging Gateway](messaging-gateway/): Wrap all messaging-specific code behind a small, domain-specific interface so the rest of the application calls ordinary methods and never touches channels, messages, or correlation.
- [Messaging Mapper](messaging-mapper/): Move data between domain objects and messages in a separate mapper, so that neither the domain model nor the messaging infrastructure knows about the other.
- [Transactional Client](transactional-client/): Make a client's session with the messaging system transactional, so that a group of sends and receives, and sometimes database work, either all take effect or none do.
- [Polling Consumer](polling-consumer/): A receiver that asks the channel for the next message when it is ready, so the consumer controls the pace of consumption.
- [Event-Driven Consumer](event-driven-consumer/): A receiver that the messaging system invokes through a callback as soon as a message arrives, so the application never has to ask.
- [Competing Consumers](competing-consumers/): Run several consumers on the same point-to-point channel so they share the work, with each message processed by only one of them.
- [Message Dispatcher](message-dispatcher/): One consumer receives messages from a channel and hands each one to a performer, so many performers can work in coordination behind a single endpoint.
- [Selective Consumer](selective-consumer/): A consumer that declares criteria over message properties so the messaging system delivers only the messages it wants from a shared channel.
- [Durable Subscriber](durable-subscriber/): A subscription that the messaging system keeps alive while the subscriber is disconnected, saving published messages and delivering them when it reconnects.
- [Idempotent Receiver](idempotent-receiver/): Design a message receiver so that processing the same message twice has the same effect as processing it once.
- [Service Activator](service-activator/): A thin messaging endpoint that receives a message, turns it into an ordinary call on an application service, and sends any result back as a reply.
- [Control Bus](control-bus/): Manage a distributed messaging system by sending commands and collecting status over dedicated control channels that run beside the application's message flow.
- [Detour](detour/): A switchable router that, when turned on through a control channel, sends messages through extra steps such as validation, logging, or debugging before they continue to their normal destination.
- [Wire Tap](wire-tap/): Copy every message on a channel to a second channel for inspection, without changing what the original receiver gets.
- [Message History](message-history/): Attach to each message a list of every component it has passed through, so you can trace, debug, and audit its path through a loosely coupled system.
- [Message Store](message-store/): Capture a copy of every message, or the parts of it you care about, in a central queryable store without slowing down or coupling the live message flow.
- [Smart Proxy](smart-proxy/): Intercept request messages to a request-reply service, swap the requestor's return address for your own, and forward each reply back to where it was meant to go, so you can observe or adjust the exchange.
- [Test Message](test-message/): Inject specially marked messages with known expected results into a live message flow, then separate and check the results to prove a component is still processing correctly.
- [Channel Purger](channel-purger/): Remove unwanted or left-over messages from a channel on purpose, so tests start clean and a restarted system does not process stale work.

## Distributed Systems

Patterns for replication, consensus, partitioning, and coordination across machines that fail independently.

- [Write-Ahead Log](write-ahead-log/): Record every state change durably in an append-only log before applying it, so a crashed process can rebuild its state by replaying the log.
- [Segmented Log](segmented-log/): Split one ever-growing log into a sequence of bounded segment files, so old data can be deleted a file at a time and startup only scans the newest segment.
- [Low-Water Mark](low-water-mark/): Track the lowest log index that anyone still needs, and treat everything below it as safe to discard.
- [High-Water Mark](high-water-mark/): Track the highest log index that a quorum of replicas has stored, and treat only entries up to that index as committed and visible.
- [Leader and Followers](leader-and-followers/): Have one node in a cluster accept and order all updates, and have the other nodes copy its decisions, so the cluster keeps a single consistent history.
- [Leader Election](leader-election/): Let a group of interchangeable instances agree on exactly one of them to coordinate shared work, and choose a replacement automatically when it fails.
- [Heartbeat](heartbeat/): Have each node send a small periodic message to its peers so they can tell a live node from a dead or unreachable one by how long it has been silent.
- [Quorum](quorum/): Require a minimum number of replicas, chosen so that any two such groups overlap, to acknowledge a decision before the system treats it as made.
- [Generation Clock](generation-clock/): Number each leadership period with a monotonically increasing generation, persist it, and attach it to every message so that nodes can reject requests from a leader that has already been replaced.
- [Lamport Clock](lamport-clock/): Order events across nodes with a logical counter that every node increments on each event and advances past any larger value it receives, so causes always get smaller timestamps than their effects.
- [Hybrid Logical Clock](hybrid-logical-clock/): Combine a node's physical clock with a Lamport-style counter so that timestamps stay close to wall time, never go backward, and still order cause before effect across nodes.
- [Version Vector](version-vector/): Attach to each stored value a map from replica ID to update counter, so that comparing two maps tells you whether one version supersedes the other or whether they were written concurrently and conflict.
- [Gossip Dissemination](gossip-dissemination/): Spread cluster state by having every node periodically exchange what it knows with a few randomly chosen peers, so information reaches all nodes quickly without a central broadcaster.
- [Consistent Hashing](consistent-hashing/): Map keys and servers onto the same hash ring so that adding or removing a server moves only the keys next to it instead of reshuffling almost everything.
- [Two-Phase Commit](two-phase-commit/): Make a transaction that spans several resources atomic by first asking every participant to prepare and promise, then telling all of them to commit only if every one said yes.
- [Replicated Log](replicated-log/): Keep several servers in sync by having a leader append every change to a log, copy it to followers, and apply an entry only after a majority has stored it.
- [Paxos](paxos/): Let a group of servers agree on a single value despite crashes and lost messages by running two quorum-based phases, prepare and accept, under ever-increasing ballot numbers.
- [Single-Socket Channel](single-socket-channel/): Send every request between two servers over one long-lived TCP connection so that requests arrive and are processed in the order they were sent.
- [Request Pipeline](request-pipeline/): Send several requests over one connection without waiting for each response, so that network round trips overlap instead of adding up.
- [Request Batch](request-batch/): Combine many small requests into one network message so that per-message overhead is paid once per batch instead of once per request.
- [Singular Update Queue](singular-update-queue/): Funnel every change to a piece of state through one queue processed by a single worker, so updates happen one at a time, in order, without locks.
- [Request Waiting List](request-waiting-list/): Park a client request together with the condition it is waiting for, and complete it later when responses from other nodes satisfy that condition or a timeout expires.
- [Follower Reads](follower-reads/): Serve read requests from follower replicas instead of the leader to spread load and cut latency, while controlling how stale the answers may be.
- [Versioned Value](versioned-value/): Store every update to a key as a new value tagged with a version number, so readers can see consistent past states and writers can detect conflicting updates.
- [Fixed Partitions](fixed-partitions/): Split the key space into a fixed, generous number of partitions up front, map keys to partitions by hash, and move whole partitions between nodes as the cluster changes.
- [Key-Range Partitions](key-range-partitions/): Partition data by contiguous, sorted ranges of keys so range scans stay efficient, and split or merge ranges as they grow, shrink, or get hot.
- [Lease](lease/): Grant a node a right (ownership, leadership, a cached copy) that expires automatically after a bounded time unless the holder renews it, so a crashed or cut-off holder never blocks the system forever.
- [State Watch](state-watch/): Let clients register interest in keys on a coordination server and receive change events over a connection, resuming from the last seen revision after a disconnect instead of polling.
- [Clock-Bound Wait](clock-bound-wait/): Use clocks that report a bounded error interval, and wait out that uncertainty before acknowledging a write or serving a read, so timestamps from different nodes order events the same way real time does.
- [Emergent Leader](emergent-leader/): Order cluster members by age and treat the oldest live member as the leader, so a leader emerges from shared membership data without running an explicit election.
- [Primary-Replica Replication](primary-replica-replication/): Send every write to one primary node, which streams its changes to read-only replicas that serve reads and stand by for failover.
- [Multi-Leader Replication](multi-leader-replication/): Let several nodes accept writes independently and replicate their changes to each other asynchronously, detecting and resolving the conflicts that result.
- [Leaderless Replication](leaderless-replication/): Let clients write to and read from several replicas directly, with no leader, and use overlapping quorums plus repair to keep copies converging.
- [Conflict-Free Replicated Data Type](conflict-free-replicated-data-type/): Model replicated state as a data type whose concurrent updates always merge to the same result, so replicas can update independently and still converge without coordination.
- [Distributed Lock](distributed-lock/): Use a shared, fault-tolerant lock service so that only one process across many machines performs a given piece of work at a time.
- [Fencing Token](fencing-token/): Issue a monotonically increasing number with every lock or lease grant, and have the protected resource reject any request carrying a number lower than one it has already seen.
- [Saga](saga/): Run a business transaction that spans several services as a sequence of local transactions, undoing completed steps with compensating actions when a later step fails.
- [Transactional Outbox](transactional-outbox/): Write outgoing messages to an outbox table in the same database transaction as the business change, then publish them to the broker from that table, so state and messages never disagree.
- [Transactional Inbox](transactional-inbox/): Record each incoming message's ID in an inbox table in the same database transaction as the state change it causes, so redelivered messages are detected and processed only once.
- [Event-Carried State Transfer](event-carried-state-transfer/): Publish events that carry the full relevant state of a changed entity, so consumers keep their own local copy and never need to call back the source service.

## Resilience

Patterns that keep a system working when its dependencies are slow, overloaded, or failing.

- [Circuit Breaker](circuit-breaker/): Stop calling a failing dependency for a while, fail fast instead, and probe carefully before trusting it again.
- [Retry](retry/): When a call fails for a reason that is likely to pass, try it again a bounded number of times, with a delay, and only if repeating it is safe.
- [Exponential Backoff with Jitter](exponential-backoff-with-jitter/): Wait exponentially longer between successive retries, capped at a maximum, and randomize each wait so that clients that failed together do not retry together.
- [Timeout](timeout/): Put an upper bound on how long any call may wait for a response, and treat running out of time as an ordinary, handleable failure.
- [Bulkhead](bulkhead/): Split resources into isolated pools so that a failure or overload in one part of the system cannot consume the resources every other part needs.
- [Rate Limiting](rate-limiting/): Cap how many requests each client may make in a given period, according to a declared policy, and refuse or delay the excess.
- [Throttling](throttling/): Watch how heavily the system is loaded and regulate the work you accept to match, by slowing, deferring, degrading, or refusing lower-priority work before capacity runs out.
- [Load Shedding](load-shedding/): When a service is past its capacity, reject some requests early and cheaply so that the requests it does accept still succeed on time.
- [Backpressure](backpressure/): Let a slow consumer push back on a fast producer through bounded buffers and demand signals, so the producer slows down instead of overwhelming it.
- [Fallback](fallback/): When an operation fails, return a prepared alternative result, such as a cached value, a default, or a simpler computation, instead of propagating the error.
- [Graceful Degradation](graceful-degradation/): Design the system to keep its most important functions working, with reduced quality or features, when parts of it fail or when it runs short of capacity.
- [Health Endpoint Monitoring](health-endpoint-monitoring/): Expose dedicated endpoints that report whether a service instance is alive and ready, so load balancers, orchestrators, and monitoring can act on its health.
- [Compensating Transaction](compensating-transaction/): Undo the effects of steps that already committed by running new operations that semantically reverse them, when a multi-step operation cannot be rolled back atomically.
- [Hedged Requests](hedged-requests/): Send a request to one replica, and if it has not answered within a typical latency, send a copy to another replica and use whichever answers first.
- [Deadline Propagation](deadline-propagation/): Set one deadline where a request enters the system and pass the remaining time along with every downstream call, so no service keeps working on an answer nobody is waiting for.
- [Request Coalescing](request-coalescing/): When many callers ask for the same thing at the same time, make one call to the backend and share its result with all of them.
- [Steady State](steady-state/): For every mechanism that accumulates a resource, such as data, logs, cache entries, or files, build a matching mechanism that recycles it, so the system can run indefinitely without human cleanup.
- [Handshaking](handshaking/): Let a server tell its clients, before they send work, whether it can take that work, so callers wait or go elsewhere instead of piling onto a busy server.
- [Let It Crash](let-it-crash/): Write workers for the happy path, let them fail loudly on anything unexpected, and rely on an isolated supervisor to restart them in a known good state.
- [Supervisor Tree](supervisor-tree/): Arrange processes in a hierarchy where each supervisor watches its children, restarts them by a declared strategy when they fail, and escalates to its own parent when restarts stop helping.
- [Watchdog Timer](watchdog-timer/): Run a countdown that a healthy component must reset regularly; if the countdown ever reaches zero, assume the component is hung and take corrective action such as restarting it.
- [Queue-Based Load Leveling](queue-based-load-leveling/): Put a durable queue between the producers of work and the service that does it, so bursts pile up in the queue and the service drains them at a steady rate it can sustain.
- [Static Stability](static-stability/): Design a system so that when a dependency fails it keeps doing exactly what it was already doing, without needing to make changes, call a control plane, or switch into a special recovery mode.
- [Shuffle Sharding](shuffle-sharding/): Give each customer its own small, pseudo-randomly chosen combination of workers from a shared pool, so that a problem caused by one customer affects only the few others whose combinations overlap completely with it.
- [Failover](failover/): Keep a redundant copy of a critical component ready, detect when the active one fails, and switch work to the copy, while making sure the old one cannot keep acting as if it were still in charge.
- [Idempotency Key](idempotency-key/): The client attaches a unique key to each logical request so the server can recognize a retry and return the original result instead of performing the operation twice.

## Cloud Design

Patterns for building, scaling, and operating applications on elastic cloud infrastructure.

- [Ambassador](ambassador/): Run a helper process beside your service that proxies its outbound calls to a remote dependency, handling connection details such as retries, timeouts, routing, and credentials so the application does not have to.
- [Sidecar](sidecar/): Deploy a supporting process alongside each instance of an application, sharing its lifecycle, host, and resources, so that cross-cutting capabilities can be added without changing the application itself.
- [Adapter Container](adapter-container/): Run a helper container beside an application that translates the application's idiosyncratic outputs, such as metrics, logs, or health signals, into the standard interface the rest of the platform expects.
- [Asynchronous Request-Reply](asynchronous-request-reply/): Accept a long-running request immediately with a status location, do the work in the background, and let the client poll that location until the result is ready.
- [Backends for Frontends](backends-for-frontends/): Give each kind of user interface its own server-side backend, owned by the team that builds that interface, so that each client gets an API shaped for its screens instead of a compromise shared by all.
- [Cache-Aside](cache-aside/): Let the application check a cache first, load from the data store on a miss and put the result in the cache, and invalidate cached entries when it changes the underlying data.
- [Choreography](choreography/): Let each service react to events from the others and publish its own, so a business process emerges from local decisions with no central coordinator.
- [Orchestration](orchestration/): Put one coordinator in charge of a multistep process, so it tells each service what to do, tracks progress, and decides what happens next, including compensation.
- [Compute Resource Consolidation](compute-resource-consolidation/): Run several tasks or components in one compute unit when their resource, scaling, and lifecycle profiles fit together, to raise utilization and cut cost and operational overhead.
- [Deployment Stamps](deployment-stamps/): Deploy many independent, identical copies of your whole application stack, each serving a subset of tenants or traffic, and route each request to its stamp.
- [Externalized Configuration](externalized-configuration/): Keep settings that vary between environments or change at run time outside the deployable artifact, and have the application read them from its environment or a configuration store.
- [Federated Identity](federated-identity/): Delegate user authentication to trusted external identity providers and accept the signed claims they issue, instead of storing and checking credentials in every application.
- [Gatekeeper](gatekeeper/): Put a dedicated, minimally privileged host in front of your trusted services that validates and sanitizes every request before passing it on, so a compromised edge cannot reach your keys or data directly.
- [Gateway Aggregation](gateway-aggregation/): Let a gateway accept one client request, fan it out to several backend services, and return a single combined response, so clients stop paying for many round trips.
- [Gateway Offloading](gateway-offloading/): Move shared, specialized concerns such as TLS termination, authentication, compression, and rate limiting out of every service and into a gateway, so services can focus on business logic.
- [Gateway Routing](gateway-routing/): Expose many services, or many versions of one service, behind a single endpoint and let a gateway route each request to the right backend based on its path, host, headers, or other attributes.
- [Geode](geode/): Deploy complete copies of your backend in several geographic regions, each able to serve any user and any request against globally replicated data, and route users to the nearest healthy one.
- [Index Table](index-table/): Build your own secondary indexes as extra tables keyed by the fields you query on, so a data store that only looks up by primary key can answer other queries efficiently.
- [Materialized View](materialized-view/): Precompute and store the data a query needs, in the shape it needs, so reads stay fast even when the source data is spread out or stored in a format that is awkward to query.
- [Priority Queue](priority-queue/): Process urgent messages ahead of routine ones by giving requests a priority and letting consumers take higher-priority work first.
- [Quarantine](quarantine/): Hold third-party artifacts such as packages, container images, and OS images in an isolated area until an automated process verifies them and marks them safe to use.
- [Scheduler Agent Supervisor](scheduler-agent-supervisor/): Coordinate a multi-step distributed operation with a scheduler that drives the steps, agents that call each remote service, and a supervisor that detects stuck or failed steps and recovers them.
- [Sequential Convoy](sequential-convoy/): Process related messages strictly in order, one at a time per group, while different groups are processed in parallel.
- [Sharding](sharding/): Split one large dataset horizontally across several independent databases, called shards, so storage, throughput, and failures scale with the number of shards instead of one server's limits.
- [Static Content Hosting](static-content-hosting/): Serve files that do not change per request (scripts, stylesheets, images, downloads, whole static sites) straight from object storage and a content delivery network instead of from your application servers.
- [Valet Key](valet-key/): Give a client a short-lived, narrowly scoped token or signed URL so it can read or write a specific resource in a storage service directly, without your application relaying the data.
- [Autoscaling](autoscaling/): Add and remove compute capacity automatically in response to measured or predicted demand, within limits you set, so the system stays responsive without paying for idle peak capacity.
- [Service Mesh](service-mesh/): A dedicated infrastructure layer of proxies, managed by a central control plane, that handles service-to-service traffic (encryption, identity, retries, timeouts, routing, and telemetry) outside your application code.
- [Twelve-Factor App](twelve-factor-app/): Twelve practices for building services that deploy cleanly to cloud platforms, keeping config in the environment, processes stateless and disposable, backing services swappable, and builds separate from releases.

## Microservices

Patterns for decomposing, deploying, and running a system as many small, independently deployable services.

- [Database per Service](database-per-service/): Give each microservice its own private data store that only it may read and write, and share data only through the service's API or its events.
- [API Gateway](api-gateway/): Put a single entry point in front of your microservices that routes, composes, and secures client requests so clients never talk to internal services directly.
- [Service Registry](service-registry/): Keep a live database of service instances and their network locations, so that clients and routers can find healthy instances at runtime.
- [Client-Side Discovery](client-side-discovery/): The calling service queries a service registry itself and chooses which instance to call, using its own load-balancing logic.
- [Server-Side Discovery](server-side-discovery/): Clients send requests to a router or load balancer at a well-known address, and that router looks up the service registry and forwards each request to a healthy instance.
- [Self Registration](self-registration/): Each service instance registers itself with the service registry on startup, keeps its registration alive with heartbeats, and deregisters on shutdown.
- [Third-Party Registration](third-party-registration/): A separate registrar component, not the service itself, records service instances in the service registry when they start and removes them when they stop.
- [Decompose by Business Capability](decompose-by-business-capability/): Draw service boundaries around the business capabilities of the organization, so that each service owns one stable thing the business does.
- [Decompose by Subdomain](decompose-by-subdomain/): Draw service boundaries around the subdomains and bounded contexts found through domain-driven design, so that each service owns one consistent domain model.
- [Service per Team](service-per-team/): Give each team sole ownership of one service, or a small set of services, that implements a business capability, so the team can change and deploy it without coordinating with others.
- [Transaction Log Tailing](transaction-log-tailing/): Publish messages written to an outbox table by reading the database's transaction log, so every committed change is relayed to the message broker in commit order without polling.
- [Polling Publisher](polling-publisher/): Publish messages written to an outbox table by periodically querying the table for unpublished rows, sending them to the message broker, and marking them as published.
- [API Composition](api-composition/): Answer a query that spans several services by calling each service that owns part of the data and joining the results in memory.
- [Microservice Chassis](microservice-chassis/): Put the cross-cutting plumbing every service needs (configuration, logging, health checks, metrics, tracing, shutdown) into a shared framework so service code can focus on business logic.
- [Service Template](service-template/): Start every new service by copying a maintained, working project skeleton that already contains the build, deployment, and operational setup your organization expects.
- [Access Token](access-token/): Have the edge authenticate each request once and pass a signed token describing the caller to downstream services, which verify it and make their own authorization decisions.
- [Single Service per Host](single-service-per-host/): Deploy each service instance on its own host, physical or virtual, so that it is fully isolated from other services' resource use, dependencies, and failures.
- [Service per Container](service-per-container/): Package each service as a container image and run each service instance as its own container, so instances are isolated, reproducible, and quick to start, while many share a host.
- [Branch by Abstraction](branch-by-abstraction/): Replace a large component in small, always-releasable steps by putting an abstraction in front of it, building the new implementation behind that abstraction, switching callers over, and then deleting the old one.
- [Parallel Run](parallel-run/): Run the old and new implementations side by side on real production requests, keep serving the old result, and compare the two to prove the new one is correct before you switch.
- [Tolerant Reader](tolerant-reader/): Read only the parts of a message or response you actually need, ignore everything else, and make as few assumptions about its structure as possible, so the provider can evolve without breaking you.
- [Consumer-Driven Contracts](consumer-driven-contracts/): Let each consumer state, as executable tests, exactly what it needs from a provider, and make the provider verify all of those expectations in its own build before it ships.
- [Anti-Corruption Layer](anti-corruption-layer/): Put a translation layer between your model and a foreign or legacy system, so the other system's concepts, codes, and quirks stop at the boundary instead of leaking into your design.

## Concurrency

Patterns for safe and efficient work across threads, tasks, locks, and asynchronous events.

- [Active Object](active-object/): Give an object its own thread of control and a request queue, so callers invoke its methods asynchronously and get a future back while the object runs them one at a time.
- [Monitor Object](monitor-object/): Make an object safe for concurrent callers by letting only one of them run its methods at a time, with condition variables for callers that must wait for the object's state to change.
- [Half-Sync/Half-Async](half-sync-half-async/): Split a concurrent system into an asynchronous layer that handles I/O events efficiently and a synchronous layer where simple blocking code does the real work, joined by a queue.
- [Leader/Followers](leader-followers-concurrency/): A pool of threads takes turns being the single leader that waits for the next event; the leader hands leadership to a follower before processing the event itself, so there is no queue and no hand-off between threads.
- [Thread-Local Storage](thread-local-storage/): Give each thread (or each asynchronous call chain) its own copy of a logically global variable, reached through one shared access point, so it needs no locking and never leaks between concurrent requests.
- [Reactor](reactor/): Wait for many event sources with one synchronous demultiplexer, and dispatch each ready event to the handler registered for it, all on a single thread.
- [Proactor](proactor/): Start I/O operations asynchronously, let the operating system or runtime perform them, and dispatch a completion handler with the result when each one finishes.
- [Acceptor-Connector](acceptor-connector/): Separate establishing and initializing network connections from the work done over them, using an acceptor for passive connections, a connector for active ones, and the same service handlers for both.
- [Asynchronous Completion Token](asynchronous-completion-token/): Send an opaque token with each asynchronous request, have the service return it unchanged with the result, and use it to find the exact state and handler that should process that completion.
- [Scoped Locking](scoped-locking/): Acquire a lock when control enters a scope and release it automatically when control leaves, however it leaves, by tying the lock to the lifetime of a guard object.
- [Strategized Locking](strategized-locking/): Make a component's synchronization mechanism a pluggable parameter, so the same code can run with no lock, a mutex, or a read-write lock depending on how it is used.
- [Thread-Safe Interface](thread-safe-interface/): Acquire locks only at a component's public entry points and do the real work in private methods that assume the lock is already held, so internal calls never lock twice.
- [Double-Checked Locking](double-checked-locking/): Check a condition without a lock, and only if it looks unmet, take the lock and check again before doing the expensive one-time work.
- [Read-Write Lock](read-write-lock/): A lock with two modes, shared for readers and exclusive for writers, so many readers can proceed together while a writer gets the data to itself.
- [Balking](balking/): When an object is asked to do something it cannot or need not do in its current state, it returns immediately instead of waiting or failing loudly.
- [Guarded Suspension](guarded-suspension/): A caller that needs a precondition to hold suspends until another party makes it true, then re-checks it and proceeds, instead of failing or spinning.
- [Producer-Consumer](producer-consumer/): Decouple the code that creates work from the code that processes it with a bounded buffer, so each side runs at its own pace and the fast side waits when the buffer is full or empty.
- [Thread Pool](thread-pool/): Keep a fixed set of long-lived worker threads that take tasks from a shared queue, so work runs concurrently without paying to create a thread per task or letting thread count grow without limit.
- [Future and Promise](future-and-promise/): Represent a result that does not exist yet as an ordinary value you can pass around, combine, and wait on, while a separate writer side fills it in exactly once.
- [Actor Model](actor-model/): Build a concurrent system from actors, each owning private state and a mailbox, that interact only by sending each other asynchronous messages and handle one message at a time.
- [Communicating Sequential Processes](communicating-sequential-processes/): Structure a concurrent program as independent sequential processes that share no state and coordinate only by sending values over channels.
- [Fork-Join](fork-join/): Split a task into independent subtasks, run them in parallel, wait for all of them to finish, and combine their results, recursively until the pieces are small enough to solve directly.
- [Work Stealing](work-stealing/): Give each worker its own double-ended queue of tasks and let idle workers steal from the far end of a busy worker's queue, so load balances itself without a shared central queue.
- [Barrier](barrier/): Make a fixed group of parallel workers wait at a synchronization point until all of them have arrived, then release them together into the next phase.
- [Copy-on-Write](copy-on-write/): Let many readers share one copy of some data, and make a private copy only at the moment someone needs to change it.
- [Event Loop](event-loop/): Run many concurrent activities on one thread by repeatedly waiting for the next event and running its handler to completion.
- [Structured Concurrency](structured-concurrency/): Tie every concurrent task to a lexical scope that cannot exit until all of its tasks have finished, so errors and cancellation flow along the call tree.
- [Software Transactional Memory](software-transactional-memory/): Group reads and writes of shared memory into transactions that commit atomically or retry, instead of protecting the memory with locks.
- [Ring Buffer](ring-buffer/): Store a bounded queue in a fixed, preallocated array whose read and write positions wrap around, so data flows between producers and consumers without allocation or locks.
- [Optimistic Concurrency Control](optimistic-concurrency-control/): Let transactions proceed without locks, then check at commit time that nothing they read has changed, and retry or reject the ones that conflict.

## Functional Programming

Patterns built on pure functions, immutable data, composition, and algebraic types.

- [Pure Function](pure-function/): A function whose result depends only on its arguments and which changes nothing outside itself, so the same input always gives the same output.
- [Higher-Order Function](higher-order-function/): A function that takes other functions as arguments or returns a function as its result, so behavior can be passed around and assembled like data.
- [Function Composition](function-composition/): Build a new function by feeding the output of one function into the input of the next, so small steps combine into a pipeline.
- [Currying](currying/): Turn a function that takes several arguments into a chain of functions that each take one argument, so any prefix of the arguments can be supplied early.
- [Partial Application](partial-application/): Fix some of a function's arguments now and get back a new function that takes only the remaining ones.
- [Closure](closure/): A function bundled with the variables from the scope where it was created, so it can keep using them after that scope has returned.
- [Functor](functor/): A type that wraps values in some structure or context and offers a lawful map operation, so you can transform the values without unpacking or disturbing the structure around them.
- [Applicative Functor](applicative-functor/): A functor that can also lift plain values and combine several independent wrapped values with one function, so you can validate many fields at once and collect every error, or run independent effects side by side.
- [Monad](monad/): A type with a way to wrap a plain value and a flatMap operation that chains steps, where each step receives the previous result and returns a new wrapped value, so the context (failure, absence, logging, async, many results) is handled once instead of at every step.
- [Monoid](monoid/): A type with an associative way to combine two values and an empty value that changes nothing, which lets you merge any number of values in any grouping, in parallel, incrementally, or across machines, and always get the same answer.
- [Option Type](option-type/): Represent a value that may be absent with an explicit type, either Some(value) or None, so the compiler makes every caller handle the missing case instead of letting null slip through.
- [Result Type](result-type/): Return either a success value or a typed error from a function that can fail, so expected failures appear in the signature and the compiler makes callers handle them, instead of hiding them in exceptions.
- [Railway-Oriented Programming](railway-oriented-programming/): Compose steps that can fail as a two-track pipeline, where success flows down one track and the first error switches the rest of the run onto a failure track.
- [Lens](lens/): A first-class, composable getter and setter pair that focuses on one part of an immutable structure, so you can read and update deep fields without hand-written copying.
- [Algebraic Data Type](algebraic-data-type/): Build data types by combining fields ("and", a product) and alternatives ("or", a sum), so each value is exactly one known case and the compiler can check that every case is handled.
- [Memoization](memoization/): Remember the result of a pure function for each distinct input, so repeated calls with the same arguments return the stored answer instead of recomputing it.
- [Lazy Evaluation](lazy-evaluation/): Delay computing a value until something actually needs it, and compute it at most once, so you can describe large or infinite data and pay only for the part you use.
- [Continuation-Passing Style](continuation-passing-style/): Write functions that never return a result directly, but instead receive an extra function, the continuation, and call it with the result, making control flow an explicit value.
- [Free Monad](free-monad/): Describe a program as a data structure of instructions, then run it later with whichever interpreter you choose.
- [Tagless Final](tagless-final/): Write business logic against an abstract interface of operations whose result type is a parameter, so each interpreter chooses what running the program means.
- [Functional Core, Imperative Shell](functional-core-imperative-shell/): Put decisions in pure functions over plain values and push all I/O into a thin outer layer that gathers inputs, calls the core, and carries out its results.
- [Make Illegal States Unrepresentable](make-illegal-states-unrepresentable/): Shape your types so that combinations of data that would be invalid in the domain cannot be constructed at all, and the compiler rejects them.
- [Parse, Don't Validate](parse-dont-validate/): Check untrusted input once at the boundary by converting it into a more precise type, so the rest of the program receives proof that the checks passed instead of rechecking.
- [Typestate](typestate/): Track an object's protocol state in its static type, so calling an operation in the wrong state is a compile error rather than a run-time failure.
- [Branded Type](branded-type/): Attach a compile-time-only tag to a primitive or structural type so values that share a representation, such as two kinds of string ID, cannot be mixed up.
- [Smart Constructor](smart-constructor/): Hide a type's raw constructor and expose a function that checks the input and returns a valid value or an explicit failure, so invalid instances can never be created.
- [Fold](fold/): Collapse a recursive data structure into a single result by supplying one function per case and letting a generic traversal combine the pieces.
- [Trampoline](trampoline/): Make deep or mutual recursion stack-safe by having each step return a description of the next call, which a small loop then runs, instead of calling it directly.
- [Point-Free Style](point-free-style/): Define functions by composing other functions, without naming the arguments they operate on, so a data transformation reads as a sequence of steps.
- [Parser Combinator](parser-combinator/): Build parsers as ordinary values and combine small ones into larger ones with higher-order functions, so the grammar is written directly in the host language.
- [Reducer](reducer/): Compute the next state of a piece of data as a pure function of the current state and one action, so every change is explicit, replayable, and easy to test.

## Data

Patterns for storing, moving, versioning, and querying data, from schemas to streams.

- [Read-Through Cache](read-through-cache/): Put a cache in front of a data store so that callers only ever ask the cache, and the cache itself loads missing entries from the store.
- [Write-Through Cache](write-through-cache/): Every write goes to the system of record and to the cache in the same synchronous operation, so the cache never holds data older than the last successful write.
- [Write-Behind Cache](write-behind-cache/): Acknowledge writes as soon as the cache holds them, and persist them to the system of record later in coalesced batches.
- [Denormalization](denormalization/): Deliberately store redundant copies or precomputed aggregates of data so that important reads avoid expensive joins and calculations.
- [Polyglot Persistence](polyglot-persistence/): Use different data storage technologies for different kinds of data within one system, choosing each store by how its data is written, read, and kept consistent.
- [Change Data Capture](change-data-capture/): Turn every committed insert, update, and delete in a database into an ordered stream of change events that other systems can consume.
- [Snapshot](snapshot-event-sourcing/): Periodically save an event-sourced aggregate's computed state so that loading it replays only the events recorded after the snapshot.
- [Soft Delete](soft-delete/): Mark a record as deleted with a flag or timestamp instead of removing it, so it disappears from normal use but can still be restored, audited, or purged later.
- [Temporal Table](temporal-table/): Let the database keep every past version of each row with the time period it was current, so you can query the table as it was at any moment.
- [Bitemporal Data](bitemporal-data/): Record two independent timelines for every fact, when it was true in the world and when the system knew it, so you can correct the past without losing what you believed before.
- [Slowly Changing Dimension](slowly-changing-dimension/): Decide, attribute by attribute, how a data warehouse dimension handles changes to descriptive data, from overwriting the value to keeping a new versioned row with effective dates.
- [Star Schema](star-schema/): Model analytic data as a central fact table of numeric measurements surrounded by denormalized dimension tables that describe them, so queries are simple joins and fast aggregations.
- [Snowflake Schema](snowflake-schema/): A dimensional model whose dimension tables are normalized into chains of smaller lookup tables, trading simpler maintenance and less redundancy for more joins at query time.
- [Data Vault](data-vault/): A warehouse modeling method that separates business keys (hubs), relationships (links), and descriptive history (satellites) into insert-only tables, so many sources can be integrated and audited without remodeling.
- [Data Lake](data-lake/): Land raw data from many sources in cheap, scalable storage in its original format, and apply structure only when someone reads it.
- [Data Lakehouse](data-lakehouse/): Put a transactional table layer and warehouse features (schemas, ACID commits, indexing, governance) directly on open files in cheap object storage, so one copy of the data serves both BI and machine learning.
- [Medallion Architecture](medallion-architecture/): Organize lake or lakehouse data into bronze (raw), silver (cleaned and conformed), and gold (business-ready) layers, with each layer built only from the one before it.
- [Lambda Architecture](lambda-architecture/): Process an immutable master dataset twice, with a slow, accurate batch layer and a fast, approximate speed layer, and merge their views at query time.
- [Kappa Architecture](kappa-architecture/): Treat an immutable, replayable log as the system of record and run every computation, live and historical, through one stream processing path.
- [Data Mesh](data-mesh/): Give analytical data to the business domains that produce it, publish it as owned data products on a shared self-serve platform, and enforce common rules through automated, federated governance.
- [Extract, Transform, Load](extract-transform-load/): Pull data out of source systems, clean and reshape it in a separate processing step, and only then write the finished result into the target store.
- [Extract, Load, Transform](extract-load-transform/): Copy raw source data into the target platform first, then transform it there, using the target's own compute and versioned transformation code.
- [MapReduce](mapreduce/): Process a huge dataset in parallel by mapping each record to key-value pairs, grouping the pairs by key across machines, and reducing each group to a result.
- [Stream Processing](stream-processing/): Compute results continuously over unbounded streams of events as they arrive, keeping state between events, instead of waiting to process stored data in batches.
- [Windowing](windowing-stream-processing/): Slice an unbounded stream of events into finite, time-based groups so you can aggregate, join, and emit results continuously.
- [Watermark](watermark-stream-processing/): Track how far event time has progressed in a stream, so operators know when a time window is complete enough to emit and which data counts as late.
- [Entity-Attribute-Value Model](entity-attribute-value-model/): Store sparse, open-ended attributes as rows of (entity, attribute, value) instead of as columns, trading query simplicity and integrity for schema flexibility.
- [Adjacency List](adjacency-list/): Store a tree in a relational table by giving each row a foreign key to its parent, and use recursive queries to walk it.
- [Closure Table](closure-table/): Store a tree as a separate table holding every ancestor and descendant pair, so subtree and ancestor queries become simple joins without recursion.
- [Nested Set Model](nested-set-model/): Number a tree's nodes in a depth-first walk so each node holds a left and right value that bracket all of its descendants, making subtree reads a single range query.
- [Materialized Path](materialized-path/): Store each tree node's full chain of ancestors as a string column, so subtree and ancestor queries become simple prefix matches.
- [Single-Table Design](single-table-design/): Store several entity types in one NoSQL table, with generic, overloaded keys shaped so that each access pattern is a single query.
- [Expand and Contract](expand-and-contract/): Make a breaking schema or interface change in three backward-compatible steps (add the new shape, migrate everything to it, then remove the old shape) so no deploy ever breaks a running version.
- [Versioned Database Migrations](versioned-database-migrations/): Evolve a database schema through an ordered, immutable series of numbered change scripts, with a table in the database recording which ones have been applied.
- [Connection Pool](connection-pool/): Keep a bounded set of open database or network connections and lend them to requests, instead of opening and closing a connection for every unit of work.

## Domain-Driven Design

Strategic and tactical patterns for modeling complex business domains in code.

- [Ubiquitous Language](ubiquitous-language/): Build one shared, precise vocabulary with domain experts and use it everywhere, in conversation, documents, tests, and code.
- [Bounded Context](bounded-context/): Draw an explicit boundary around one model and its language, so each part of a large system can have a consistent model of its own.
- [Context Map](context-map/): Document every bounded context and the actual relationships between them, including who depends on whom and how models are translated.
- [Entity](entity/): Model a domain object that is defined by a continuous identity through time and state changes, rather than by its attributes.
- [Aggregate](aggregate/): Group entities and value objects into a cluster with one root that guards its invariants and is loaded, changed, and saved as a single unit.
- [Domain Service](domain-service/): Put a significant domain operation that does not naturally belong to any entity or value object into a stateless service named in the ubiquitous language.
- [Application Service](application-service/): A thin service at the edge of the domain model that runs one use case at a time, loading aggregates, telling them what to do, and committing the result, while keeping business rules out of itself.
- [Domain Event](domain-event/): An immutable record of something that happened in the domain that domain experts care about, named in the past tense and raised by the model so that other parts of the system can react.
- [Factory](factory/): An object or method whose only job is to create a complex domain object or a whole aggregate in a valid state, so that clients ask for what they need without knowing how it is assembled.
- [Module](module-domain-driven-design/): A named group of closely related domain concepts inside a bounded context, chosen so that its boundary tells part of the model's story and keeps coupling between groups low.
- [Shared Kernel](shared-kernel/): Two teams explicitly share a small, jointly owned part of the domain model and its code, and agree that neither changes it without the other.
- [Customer-Supplier](customer-supplier/): An upstream team (the supplier) and a downstream team (the customer) agree that the downstream's needs are planned into the upstream's work, with automated acceptance tests written by the customer and run by the supplier.
- [Conformist](conformist/): When an upstream team will not accommodate you and translation costs more than it saves, adopt the upstream model as your own on purpose and spend your effort elsewhere.
- [Open Host Service](open-host-service/): Give the many consumers of a bounded context one well-defined, documented protocol, instead of building a custom integration for each of them.
- [Published Language](published-language/): Exchange information between bounded contexts in a well-documented, shared language that every side translates into and out of, instead of in any one context's internal model.
- [Separate Ways](separate-ways/): When the benefit of integrating two bounded contexts is small and the cost is large, decide not to integrate them at all and let each solve its own problems independently.
- [Partnership](partnership/): When two teams' bounded contexts succeed or fail together, have them plan, integrate, and release jointly as partners instead of one dictating to the other.
- [Core Domain](core-domain/): Identify the part of the domain that gives the business its competitive edge, and concentrate your best people, deepest modeling, and most careful design there.
- [Generic Subdomain](generic-subdomain/): Identify the parts of your business that every company in your position needs but none competes on, and buy, adopt, or minimally build them instead of modeling them with care.
- [Supporting Subdomain](supporting-subdomain/): A part of the business that is specific to how you operate and that the core depends on, but that does not differentiate you, so you build it yourself as simply as you can.
- [Intention-Revealing Interface](intention-revealing-interface/): Name classes, operations, and parameters for the effect and purpose they have in the domain, not for how they work, so callers can use them correctly without reading the implementation.
- [Event Storming](event-storming/): A collaborative workshop in which developers and domain experts map a business process as a timeline of domain events on sticky notes, to discover the domain, its problems, and its boundaries quickly.

## Security

Patterns for authentication, authorization, secrets, input handling, and defense in depth.

- [Defense in Depth](defense-in-depth/): Protect an asset with several independent layers of controls so that the failure of any one layer does not expose it.
- [Principle of Least Privilege](principle-of-least-privilege/): Give every user, process, and component only the permissions it needs for its current job, and only for as long as it needs them.
- [Fail-Safe Defaults](fail-safe-defaults/): Base access decisions on explicit permission rather than exclusion, so that anything not granted, and any error, results in denial.
- [Complete Mediation](complete-mediation/): Check authority on every access to every object, rather than trusting an earlier check, a cached decision, or the path the request took.
- [Economy of Mechanism](economy-of-mechanism/): Keep security mechanisms as small and simple as possible, so that they can be reviewed, tested, and trusted.
- [Open Design](open-design/): Design a system so that it stays secure even when attackers know exactly how it works, with security resting only on small, replaceable secrets such as keys.
- [Separation of Privilege](separation-of-privilege/): Require two or more independent conditions, held by different people, programs, or credentials, before a sensitive action is allowed, so no single failure or betrayal is enough.
- [Least Common Mechanism](least-common-mechanism/): Minimize the mechanisms that several users share and all depend on, because every shared mechanism is a path for information to leak, and a single point that every user must trust.
- [Psychological Acceptability](psychological-acceptability/): Design security mechanisms so that the secure path is the easy, natural one and matches how people already think about what they want to protect.
- [Zero Trust Architecture](zero-trust-architecture/): Grant no implicit trust based on network location; authenticate and authorize every request from its user, workload, and device, using fresh context and a central policy.
- [Secure by Default](secure-by-default/): Ship software whose out-of-the-box configuration is already safe, so that weakening security takes a deliberate, visible, documented choice instead of strengthening it taking extra work.
- [Single Sign-On](single-sign-on/): Let people authenticate once with a central identity provider and then use many applications without signing in to each one separately.
- [Delegated Authorization](delegated-authorization/): Let a user grant a third-party application limited, revocable access to their resources on another service without handing over their password.
- [Role-Based Access Control](role-based-access-control/): Grant permissions to named roles that mirror job functions, then grant users roles, so access follows what people do rather than who they are.
- [Attribute-Based Access Control](attribute-based-access-control/): Decide each access request by evaluating policies over attributes of the subject, the resource, the action, and the environment.
- [Relationship-Based Access Control](relationship-based-access-control/): Decide access by following relationships between users and objects in a graph, such as owner of, member of, or parent folder of.
- [Policy Enforcement Point](policy-enforcement-point/): Put a single, unavoidable checkpoint in front of protected resources that asks a separate decision point whether each request is allowed and enforces the answer.
- [Capability-Based Security](capability-based-security/): Grant authority by handing out unforgeable references that both designate a resource and carry the right to use it, instead of checking identities against access lists.
- [API Key](api-key/): Give each calling program a long random secret that identifies it on every request, store only a hash of it, and attach scopes, expiry, and revocation to that identity.
- [Multi-Factor Authentication](multi-factor-authentication/): Require proof from at least two independent kinds of evidence (something you know, have, or are) before treating a login as authenticated.
- [Salted Password Hashing](salted-password-hashing/): Store passwords as the output of a slow, memory-hard hash function computed over the password plus a unique random salt, never as plaintext or reversible ciphertext.
- [Mutual TLS](mutual-tls/): Have both ends of a TLS connection present and verify X.509 certificates, so the server knows which workload is calling before it reads a single byte of the request.
- [Secrets Management](secrets-management/): Keep credentials, keys, and tokens out of code and configuration by storing them in a dedicated, access-controlled, audited service that hands them to authorized workloads at runtime and rotates them.
- [Envelope Encryption](envelope-encryption/): Encrypt data with a fresh data key, encrypt that data key with a master key that never leaves a key management service, and store the wrapped key beside the ciphertext.
- [Tokenization](tokenization-data-security/): Replace a sensitive value such as a card number with a meaningless surrogate token, and keep the real value in one tightly guarded vault that only a few callers may query.
- [Input Validation](input-validation/): Check every piece of data that crosses a trust boundary against a strict, positive description of what is allowed, and reject anything else before your code acts on it.
- [Output Encoding](output-encoding/): Encode untrusted data for the exact context it is written into (HTML text, attribute, URL, JavaScript, CSS) at the moment it is output, so an interpreter can only ever treat it as data.
- [Parameterized Query](parameterized-query/): Send the SQL statement and its data to the database separately, with placeholders in the statement, so user-supplied values can never be parsed as SQL.
- [Sandbox](sandbox/): Run untrusted or risky code inside a confined environment whose access to files, network, system calls, memory, and time is limited, so that whatever it does, the damage stays inside the box.
- [Privilege Separation](privilege-separation/): Split a program into a small privileged part that does only the operations needing privilege and a larger unprivileged part that handles untrusted input, connected by a narrow, validated interface.
- [Threat Modeling](threat-modeling/): Before you build or change a system, map how data moves through it, ask systematically what can go wrong, and decide what you will do about each threat.
- [Audit Trail](audit-trail/): Record who did what, to which resource, when, from where, and why, in an append-only, tamper-evident log that is kept separate from the data it describes.

## Testing

Patterns for writing tests that are fast, reliable, readable, and worth maintaining.

- [Arrange-Act-Assert](arrange-act-assert/): Lay out every test as three visible blocks, setting up the situation, doing the one thing under test, and checking the outcome, so any reader can see what is being tested at a glance.
- [Given-When-Then](given-when-then/): Describe each behavior as a scenario of a starting context, an event, and expected outcomes, written in the language of the business so the same sentences serve as requirement, conversation, and test.
- [Four-Phase Test](four-phase-test/): Structure every test as setup, exercise, verify, and teardown, so the fixture is built and destroyed deliberately and each test leaves the world exactly as it found it.
- [Test Double](test-double/): Replace a real collaborator of the code under test with a stand-in object built for the test, so you can control its inputs, observe its outputs, and keep the test fast and deterministic.
- [Mock Object](mock-object/): Replace a collaborator with an object that is told in advance which calls to expect and fails the test when the code under test does not make exactly those calls.
- [Test Stub](test-stub/): Replace a collaborator with an object that returns canned answers, so a test can put the code under test into any situation, including errors, without touching the real dependency.
- [Fake Object](fake-object/): Replace a heavy dependency in tests with a small, working implementation of the same interface, such as an in-memory repository, that behaves consistently without the cost or side effects of the real thing.
- [Test Spy](test-spy/): Stand in for a dependency, record every call the code under test makes to it, and let the test inspect those calls afterward.
- [Dummy Object](dummy-object/): Pass a placeholder object that the code under test never uses, only to satisfy a parameter list or constructor, so the test stays short and says plainly what does not matter.
- [Fresh Fixture](fresh-fixture/): Give every test its own newly built fixture, used once and thrown away, so no test can see or disturb the state another test left behind.
- [Shared Fixture](shared-fixture/): Build an expensive test fixture once and reuse it across many tests, accepting the risk that tests can affect each other in exchange for a faster suite.
- [Object Mother](object-mother/): Collect the creation of ready-made, named test objects (such as "a loyal customer" or "an overdue invoice") in one factory that every test can call.
- [Test Data Builder](test-data-builder/): Build the objects a test needs through a small builder that supplies safe defaults, so each test states only the values that matter to it.
- [Custom Assertion](custom-assertion/): Wrap a recurring, domain-specific check in a named assertion function that states the expectation in one line and explains failures in domain terms.
- [Parameterized Test](parameterized-test/): Write one test body and run it against a table of inputs and expected outputs, so each new case is a row of data instead of a copy of the test.
- [Page Object](page-object/): Wrap a page or significant UI component in an object with an application-specific API, so tests describe what a user does and sees instead of how to find elements.
- [Screenplay Pattern](screenplay-pattern/): Model automated acceptance tests as actors who use abilities to perform tasks and ask questions, so tests describe user goals and scale beyond page objects.
- [Humble Object](humble-object/): Move the logic out of code that is hard to test (UI, timers, framework callbacks, I/O) into a separate, easily tested component, leaving behind a thin shell too simple to need tests.
- [Seam](seam/): A place where you can change what a piece of code does without editing the code at that place, used to get legacy code under test.
- [Sprout Method](sprout-method/): Write new behavior as a fresh, fully tested method and call it from the untested legacy code, instead of mixing new logic into the old method.
- [Wrap Method](wrap-method/): Add behavior that must run before or after an existing method by renaming the old method and wrapping it in a new one with the original name.
- [Characterization Test](characterization-test/): A test that records what existing code actually does today, right or wrong, so you can change the code and notice any behavior you did not mean to change.
- [Approval Testing](approval-testing/): Verify a whole output against a previously approved copy stored beside the test, and let a human approve changes by reviewing a diff instead of writing assertions.
- [Property-Based Testing](property-based-testing/): State general rules your code must always obey, and let a tool generate hundreds of random inputs to try to break them, shrinking any failure to a minimal example.
- [Mutation Testing](mutation-testing/): Judge a test suite by planting small, deliberate bugs in the code and checking whether the tests notice.
- [Fuzz Testing](fuzz-testing/): Feed a program large volumes of automatically generated, malformed, or unexpected input and watch for crashes, hangs, and broken invariants.
- [Test Pyramid](test-pyramid/): Balance an automated test suite with many fast, focused unit tests, fewer integration tests, and only a handful of slow end-to-end tests.
- [Test-Driven Development](test-driven-development/): Write a small failing test before the code that makes it pass, then clean up the design, in short repeated cycles.
- [Behavior-Driven Development](behavior-driven-development/): Agree on software behavior through concrete examples written in the language of the business, then automate those examples as executable specifications.
- [Hermetic Test](hermetic-test/): Make each test carry everything it depends on, so it gives the same result on any machine, at any time, in any order.
- [Service Virtualization](service-virtualization/): Replace a real dependency with a network-level simulation that speaks its protocol, so you can test against it when the real thing is unavailable, costly, or impossible to steer.
- [Smoke Test](smoke-test/): Run a small, fast set of checks right after a build or deployment that answers one question, "is this fundamentally working?", before anyone spends more time on it.
- [Chaos Engineering](chaos-engineering/): Run careful, controlled experiments that inject real-world failures into a running system to find out whether it actually withstands them, before an outage finds out for you.

## User Interface

Patterns for structuring interactive applications and separating presentation from logic.

- [Model-View-Controller](model-view-controller/): Split an interactive application into a model that holds data and rules, views that display it, and controllers that turn user input into operations on the model.
- [Model-View-Presenter](model-view-presenter/): Move presentation logic out of the view into a presenter that reacts to view events, works with the model, and tells the view what to show through an interface.
- [Model-View-ViewModel](model-view-viewmodel/): Put a screen's state and behavior in a view model that knows nothing about the view, and let a data-binding mechanism keep the view and the view model in sync.
- [Model-View-Update](model-view-update/): Describe an interface as immutable state, a pure view function that renders it, and a pure update function that turns messages into the next state, with side effects returned as data.
- [Presentation Model](presentation-model/): Represent the state and behavior of a screen in a class that is independent of any user interface toolkit, and keep the actual view as a thin layer that synchronizes with it.
- [Passive View](passive-view/): Make the view a set of widgets with no logic at all, and let a presenter read input from it and write every value and state into it, so the whole screen's behavior can be tested without the view.
- [Flux](flux/): Route every change to client-side state through a single dispatcher as a plain action object, so data flows in one direction from actions to stores to views.
- [Container-Presentational Components](container-presentational-components/): Split UI components into presentational components that only render what they receive through props and container components that fetch data, hold state, and pass it down.
- [Higher-Order Component](higher-order-component/): A function that takes a component and returns a new component that wraps it, adding data, behavior, or checks without changing the original.
- [Render Props](render-props/): A component shares its state and behavior by calling a function prop that returns the markup to render, so the caller decides what the output looks like.
- [Compound Components](compound-components/): A set of components that work together as one widget, sharing implicit state through their parent so the caller composes the markup freely without wiring that state by hand.
- [Provider](provider/): Place a value at the top of a component subtree so any descendant can read it directly, without passing it through every component in between.
- [Micro-Frontends](micro-frontends/): Split a web front end into independently built and deployed applications, each owned end to end by one team, and compose them into a single experience in the browser or on the server.
- [Islands Architecture](islands-architecture/): Render a page as static HTML on the server and hydrate only the small interactive regions, each as an independent island, instead of booting a JavaScript application for the whole page.
- [Server-Side Rendering](server-side-rendering/): Generate a page's HTML on the server for each request, so the browser can display meaningful content before, or without, running application JavaScript.
- [Static Site Generation](static-site-generation/): Render every page to plain HTML files at build time, then serve those files from a CDN or file server with no per-request rendering.
- [Progressive Enhancement](progressive-enhancement/): Build a baseline that works for everyone with plain HTML and server round trips, then layer CSS and JavaScript on top as enhancements for browsers that support them.
- [Optimistic UI](optimistic-ui/): Show the expected result of a user action immediately, send the request in the background, and reconcile or roll back when the server answers.
- [Skeleton Screen](skeleton-screen/): While content loads, show a gray, content-shaped outline of the page that is about to appear instead of a spinner, then swap the real content into the same layout.
- [Virtualized List](virtualized-list/): Render only the rows of a long list that are in or near the viewport, and recycle them as the user scrolls, so the cost of the list depends on the window size rather than the item count.
- [Debounce and Throttle](debounce-and-throttle/): Tame bursts of events by running a handler once after the burst ends (debounce) or at most once per interval while it lasts (throttle).
- [App Shell](app-shell/): Split a web app into a small, cached shell (layout, navigation, core scripts and styles) that loads instantly from the device, and dynamic content that is fetched into it.
- [Atomic Design](atomic-design/): Build interfaces from a hierarchy of components (atoms, molecules, organisms, templates, and pages) so that a design system grows from small, reusable parts into complete screens.
- [Signals](signals/): Hold state in reactive cells that record who reads them, so derived values and side effects recompute automatically, and only where something actually changed.

## API Design

Patterns for designing, evolving, and operating application programming interfaces.

- [Resource-Oriented Design](resource-oriented-design/): Model an API as a hierarchy of named resources manipulated through a small, uniform set of standard methods, instead of as a growing list of bespoke procedures.
- [HATEOAS](hateoas/): Include links to the currently allowed next actions in every API response, so clients navigate and change state by following server-provided links instead of building URLs and rules themselves.
- [Pagination](pagination/): Return a large collection in bounded pages, with a token or link the client sends back to fetch the next page, so neither side has to hold the whole result at once.
- [API Versioning](api-versioning/): Give an API an explicit version identifier so that breaking changes ship under a new version while existing clients keep the contract they were built against.
- [Long-Running Operation](long-running-operation/): When a request starts work that takes longer than a reasonable HTTP call, return an operation resource immediately and let the client poll, wait on, or cancel it until it reports a result or an error.
- [Webhook](webhook/): Let clients register a URL, and have the server send an HTTP request to it whenever an event they care about happens, so they learn about changes without polling.
- [Batch Request](batch-request/): Let a client send many operations of the same kind in one API call and get back one result per operation.
- [Partial Response](partial-response/): Let the client say which fields of a resource it needs, and return only those.
- [Conditional Request](conditional-request/): Attach a precondition about the resource's current version to an HTTP request so the server skips unchanged transfers and rejects writes based on stale data.
- [Problem Details](problem-details/): Report HTTP API errors in one standard, machine-readable JSON shape with a type URI, title, status, detail, and optional extension fields.
- [Content Negotiation](content-negotiation/): Serve different representations of the same resource, such as JSON or CSV, English or German, from one URI, chosen from what the client says it accepts.
- [API Deprecation](api-deprecation/): Retire an API, version, endpoint, or field through an announced, machine-readable, measured process instead of simply switching it off.
- [Schema Federation](schema-federation/): Let several teams each own a slice of one GraphQL schema, and compose those slices into a single graph that a router serves to clients as if it were one API.
- [API-First Design](api-first-design/): Design, review, and publish an API's machine-readable contract before writing the code that implements or consumes it, and treat that contract as the source of truth.

## DevOps and Delivery

Patterns for building, releasing, deploying, and observing software continuously and safely.

- [Continuous Integration](continuous-integration/): Every developer merges small changes into a shared mainline at least daily, and an automated build and test run verifies each merge within minutes.
- [Continuous Delivery](continuous-delivery/): Keep the software in a releasable state at all times, so that putting any good build into production is a low-risk, push-button business decision.
- [Continuous Deployment](continuous-deployment/): Every change that passes the automated pipeline goes to production automatically, with no human release step, guarded by monitoring and automatic rollback.
- [Deployment Pipeline](deployment-pipeline/): An automated, staged path from commit to production that builds an artifact once and subjects it to progressively more expensive checks, rejecting it at the first failure.
- [Trunk-Based Development](trunk-based-development/): All developers integrate small changes into one shared branch, the trunk, at least daily, and avoid long-lived branches, so the codebase never diverges far from a releasable state.
- [Feature Toggle](feature-toggle/): Wrap a code path in a runtime switch so you can deploy code without releasing it, and turn behavior on or off for some or all users without a new deployment.
- [Blue-Green Deployment](blue-green-deployment/): Run two identical production environments, deploy the new version to the idle one, and switch all traffic to it at once, keeping the old one ready for instant rollback.
- [Canary Release](canary-release/): Roll a new version out to a small, monitored slice of production traffic first, compare it against the current version, and widen exposure only while the metrics stay healthy.
- [Dark Launch](dark-launch/): Run new back-end behavior in production on real user requests without showing its results to anyone, so you can measure its load, performance, and correctness before the public launch.
- [Traffic Mirroring](traffic-mirroring/): Copy live production requests to a new version of a service, discard its responses, and compare its behavior with the current version so you can test it on real traffic without users ever seeing it.
- [Rolling Deployment](rolling-deployment/): Replace the instances of a service with the new version a few at a time, keeping the service up throughout, and stop the rollout as soon as new instances fail their health checks.
- [A/B Testing](a-b-testing/): Randomly assign users to the current experience or a variant, measure a pre-chosen metric for each group, and use statistics to decide whether the variant actually caused an improvement.
- [Infrastructure as Code](infrastructure-as-code/): Define servers, networks, and cloud services in version-controlled source files that tools apply automatically, instead of configuring them by hand.
- [Immutable Infrastructure](immutable-infrastructure/): Never change a running server; build a new, tested image for every change and replace the old servers with servers started from it.
- [Phoenix Server](phoenix-server/): Regularly destroy servers and rebuild them from their definitions, so drift is wiped out and the ability to rebuild is proven continuously.
- [GitOps](gitops/): Keep the declarative desired state of a system in Git and let software agents continuously pull it and reconcile the running system to match.
- [Policy as Code](policy-as-code/): Write organizational rules for security, compliance, and operations as versioned, tested code that tools evaluate automatically against changes and running systems.
- [Build Once, Deploy Many](build-once-deploy-many/): Build each version into a single immutable artifact exactly once, then promote that same artifact through every environment, supplying environment differences as runtime configuration.
- [Semantic Versioning](semantic-versioning/): Encode the compatibility promise of each release in a MAJOR.MINOR.PATCH version number so consumers can upgrade safely and automatically.
- [Monorepo](monorepo/): Keep many projects, libraries, and services in one version-controlled repository with shared tooling, so changes across them land atomically.
- [Distributed Tracing](distributed-tracing/): Follow each request across service boundaries as a tree of timed spans that share one trace ID, so you can see where time went and where it failed.
- [Log Aggregation](log-aggregation/): Collect the logs of every service instance into one central, searchable store so you can investigate behavior across the whole system.
- [Structured Logging](structured-logging/): Emit each log event as a machine-readable record of named fields, with consistent names and context attached, instead of a free-text sentence.
- [Application Metrics](application-metrics/): Instrument services to record numeric measurements such as request counts, latency distributions, and business outcomes, and aggregate them as time series for dashboards and alerts.
- [Exception Tracking](exception-tracking/): Report every unhandled or unexpected exception to a central service that groups duplicates, keeps the context needed to debug them, and tells the owning team when something new breaks.
- [Synthetic Monitoring](synthetic-monitoring/): Run scripted transactions against your production system on a schedule, from outside, so you learn that a user journey is broken before real users tell you.
- [Service Level Objective](service-level-objective/): Set an explicit, measurable target for how reliable a service must be from its users' point of view, and use that target to decide when reliability work comes first.
- [Error Budget](error-budget/): Treat the unreliability your service level objective allows as a budget that teams may spend on change and risk, and agree in advance what happens when it runs out.
- [Golden Signals](golden-signals/): Monitor every user-facing service through four signals (latency, traffic, errors, and saturation) so that dashboards and alerts start from what users feel rather than from whatever metrics happen to exist.
- [Runbook](runbook/): Write down, ahead of time, the concrete steps to diagnose and handle a specific operational situation, link them from the alert that signals it, and automate the steps as they stabilize.
- [Blameless Postmortem](blameless-postmortem/): After an incident, write up what happened and why it made sense at the time, focusing on systems and conditions rather than on who to blame, and turn the lessons into tracked actions.
- [Incident Command](incident-command/): During a serious incident, give one person the explicit job of coordinating the response, separate that job from hands-on fixing, and assign other clear roles so many responders work as one team.
- [Game Day](game-day/): Schedule a rehearsed exercise in which a team deliberately causes or simulates a failure, then watches how the system and the people respond, to find weaknesses before a real incident does.
- [Docs as Code](docs-as-code/): Write, review, test, version, and publish documentation with the same tools and workflow you use for code, usually plain-text files in the repository built by the CI pipeline.

## Organizational

Patterns for teams, communication, and ways of working that shape how software gets built.

- [Conway's Law](conways-law/): The systems an organization designs tend to mirror the communication structure of the teams that design them, so team boundaries become software boundaries whether you plan them or not.
- [Inverse Conway Maneuver](inverse-conway-maneuver/): Design your team structure to match the software architecture you want, so that Conway's Law pulls the system toward that architecture instead of away from it.
- [Stream-Aligned Team](stream-aligned-team/): A long-lived, cross-functional team aligned to one flow of business change, owning it from idea to production and operation with as few handoffs as possible.
- [Platform Team](platform-team/): A team that builds and runs an internal platform as a product, offering self-service capabilities that let stream-aligned teams deliver without deep infrastructure expertise.
- [Enabling Team](enabling-team/): A small team of specialists that helps stream-aligned teams acquire missing capabilities through time-boxed coaching and collaboration, then steps away once those teams are self-sufficient.
- [Complicated-Subsystem Team](complicated-subsystem-team/): A team that owns a part of the system requiring deep specialist knowledge, exposing it through a simple interface so stream-aligned teams can use it without mastering it.
- [Two-Pizza Team](two-pizza-team/): Keep each team small enough that two pizzas can feed it, and give it full ownership of a well-defined piece of the product so it can move without asking permission.
- [Feature Team](feature-team/): A long-lived, cross-functional team that picks up whole customer features and changes every component the feature touches, instead of owning one component and waiting on others.
- [Cross-Functional Team](cross-functional-team/): Put every skill needed to turn an idea into running, supported software (product, design, development, testing, operations) into one team so work flows without handoffs to other departments.
- [Pair Programming](pair-programming/): Two developers work on the same code at the same time, one typing and one guiding, switching roles often, so that design, review, and knowledge sharing happen continuously instead of afterward.
- [Mob Programming](mob-programming/): The whole team works on the same thing, at the same time, at one computer, with one person typing and the rest navigating, rotating the typist every few minutes.
- [Code Review](code-review/): Have someone other than the author examine every change before it is merged, to find defects, share knowledge, and keep the codebase coherent.
- [Collective Code Ownership](collective-code-ownership/): Any developer on the team may change any part of the codebase, and the whole team is answerable for all of it.
- [Architect Also Implements](architect-also-implements/): The people who make architectural decisions also write production code, so their designs stay grounded in what the code actually needs.
- [Architecture Decision Record](architecture-decision-record/): A short, numbered, immutable document that records one significant architectural decision together with its context and consequences.
- [Request for Comments Process](request-for-comments-process/): Propose significant changes as written documents that anyone affected can read and comment on for a set period before a decision is made.
- [Architecture Fitness Function](architecture-fitness-function/): An automated, objective check that tells you whether the system still has an architectural characteristic you care about.
- [Walking Skeleton](walking-skeleton/): Build and deploy the thinnest possible end-to-end slice of a new system first, connecting all its main architectural parts, before adding real features.
- [Tracer Bullet](tracer-bullet/): Build a thin, production-quality path through every layer of the system first, see where it lands, and adjust your aim by growing that real code.
- [Spike](spike/): Spend a short, fixed amount of time writing throwaway code to answer one specific question, so that a risky or unestimatable piece of work becomes something you can plan.
- [Minimum Viable Product](minimum-viable-product/): Build the smallest thing that lets real customers prove or disprove your riskiest assumption about a product, then decide whether to persevere or pivot.
- [Timeboxing](timeboxing/): Fix the time allowed for an activity in advance, never extend it, and let the scope of what gets done flex to fit.
- [Work-in-Progress Limit](work-in-progress-limit/): Cap how many work items may be in each stage of a workflow at once, so the team finishes work before starting more and flow becomes faster and more predictable.
- [Definition of Done](definition-of-done/): Agree on one explicit, shared checklist of quality criteria that every piece of work must meet before anyone may call it done.
- [User Story](user-story/): Describe a small slice of functionality from the point of view of the person who wants it, as a placeholder for a conversation and a set of testable acceptance criteria.
- [Retrospective](retrospective/): At a regular cadence, the team stops to look at how it has been working, agrees on a small number of concrete improvements, and follows up on them.
- [Daily Stand-Up](daily-stand-up/): A short meeting at the same time every day where the team inspects progress toward its goal, spots blockers, and replans the next day of work together.
- [Sustainable Pace](sustainable-pace/): Plan and work at a pace the team could keep up indefinitely, treating regular overtime as a sign of a planning problem rather than a solution to it.
- [Inner Source](inner-source/): Apply open source collaboration practices inside a company, so any engineer can find, read, and contribute to another team's code while that team stays accountable for it.
- [Golden Path](golden-path/): Offer an opinionated, well-supported, and optional route for common engineering tasks, so the easiest way to build something is also the recommended way.
- [Community of Practice](community-of-practice/): A voluntary, cross-team group of people who share a craft meets regularly to learn from each other and to grow shared practices that no single team owns.
- [Dogfooding](dogfooding/): The people who build a product use it themselves, for real work and before customers do, so they feel its defects and friction first.
- [Developer Experience Survey](developer-experience-survey/): Ask engineers, regularly and confidentially, how their tools, processes, and environment help or hinder their work, and use the answers alongside system data to choose and verify improvements.

## AI and Machine Learning

Patterns for data preparation, model training, serving, and building applications with language models.

- [Augmented LLM](augmented-llm/): Wrap a language model with retrieval, tools, and memory behind one interface, so every higher-level workflow builds on a model that can look things up, act, and remember.
- [Prompt Chaining](prompt-chaining/): Split a task into a fixed sequence of LLM calls, where each call works on the previous call's output and code checks the result between steps.
- [LLM Routing](llm-routing/): Classify each input first, then send it to the prompt, tool set, or model best suited to that kind of input.
- [Sectioning and Voting](sectioning-and-voting/): Run several LLM calls in parallel, either on different parts of a task (sectioning) or on the same task several times (voting), and combine their outputs in code.
- [Orchestrator-Workers](orchestrator-workers/): A central LLM breaks a task into subtasks at run time, delegates each to a worker LLM call, and synthesizes the workers' results into one answer.
- [Evaluator-Optimizer](evaluator-optimizer/): One LLM call produces a candidate, another evaluates it against explicit criteria and gives feedback, and the loop repeats until the candidate passes or a budget runs out.
- [Autonomous Agent](autonomous-agent/): Let a language model decide its own next step in a loop, calling tools and reading their results, until it judges the goal met or a budget runs out.
- [ReAct](react/): Prompt a language model to alternate between writing a short reasoning step and taking one action, feeding each action's observation back in before it reasons again.
- [Tool Use](tool-use/): Describe functions to a language model with names and input schemas so it can ask your code to run them, then hand the results back for it to use in its answer.
- [Retrieval-Augmented Generation](retrieval-augmented-generation/): Before a language model answers, search your own documents for relevant passages and put them in the prompt so the answer is grounded in, and can cite, current sources.
- [Agentic Retrieval](agentic-retrieval/): Let a language model drive retrieval itself, deciding whether to search, which sources and queries to use, whether the results suffice, and when to search again.
- [Reflection](reflection-agent/): Have a language model critique its own attempt, using feedback from tests or checks where possible, and feed that critique into a revised attempt.
- [Human-in-the-Loop](human-in-the-loop/): Pause an AI system at chosen decision points so a person can approve, edit, or reject what it proposes before it takes effect.
- [Guardrails](guardrails/): Wrap every model call in independent input and output checks that block, rewrite, or escalate content that breaks your policies.
- [LLM-as-a-Judge](llm-as-a-judge/): Use a language model, guided by a rubric, to grade or compare outputs from an AI system so you can evaluate quality at a scale human review cannot reach.
- [Few-Shot Prompting](few-shot-prompting/): Show a language model a handful of worked input-output examples in the prompt so it infers the task, format, and judgment you want without any training.
- [Chain-of-Thought Prompting](chain-of-thought-prompting/): Ask a language model to work through intermediate reasoning steps before giving its answer, so multi-step problems get the computation they need.
- [Structured Output](structured-output/): Make a language model return data that conforms to a declared schema, then parse and validate it, so code can consume model output as reliably as an API response.
- [Semantic Caching](semantic-caching/): Reuse a stored model response when a new request means the same thing as an earlier one, judged by embedding similarity rather than exact text.
- [Agent Memory](agent-memory/): Give an LLM agent a store outside its context window where it writes what it learns and from which it retrieves what is relevant, so knowledge survives beyond a single prompt.
- [Context Window Management](context-window-management/): Treat the model's context window as a scarce budget and assemble each prompt deliberately, keeping what the next step needs and compacting, trimming, or deferring everything else.
- [Embeddings](embeddings/): Represent high-cardinality or unstructured inputs such as words, products, or users as dense, low-dimensional vectors learned so that similar items end up close together.
- [Feature Store](feature-store/): Define machine learning features once, compute them in one place, and serve the same values to training as point-in-time-correct history and to production as low-latency lookups.
- [Hashed Feature](hashed-feature/): Map a categorical value to one of a fixed number of buckets with a deterministic hash, so a model can accept values it never saw in training while keeping its input size bounded.
- [Feature Cross](feature-cross/): Combine two or more categorical or bucketed features into one synthetic feature so that a simple model can learn how they interact.
- [Transform](transform-ml/): Keep the model's feature transformations as an explicit, versioned artifact that is fitted once on training data and applied identically during training and serving.
- [Checkpoints](checkpoints/): Periodically save the complete training state of a model so that training can resume after a failure, and so that intermediate models can be evaluated, compared, and reused.
- [Transfer Learning](transfer-learning/): Start from a model trained on a large, related task and adapt it to your task, so you need far less labeled data and compute than training from scratch.
- [Ensembles](ensembles/): Combine the predictions of several models trained to solve the same problem so that their individual errors partly cancel and the combined prediction is more accurate and more stable than any one of them.
- [Cascade](cascade/): Chain models in sequence so that each stage handles the inputs it is confident about and passes only the rest to a later, more specialized or more expensive stage.
- [Rebalancing](rebalancing/): Train a useful classifier on heavily imbalanced data by changing the class mix the model sees, the weight each class carries in the loss, or the way the problem is framed.
- [Reframing](reframing/): Change the output representation of a machine learning problem, for example turning a regression into a classification over buckets, so the model can express what it really needs to say.
- [Two-Phase Predictions](two-phase-predictions/): Split a prediction into a small, fast model that runs on the device and decides whether something interesting happened, and a larger model in the cloud that runs only when the first one says yes.
- [Stateless Serving Function](stateless-serving-function/): Export a trained model as a function that maps a request to a prediction with no per-request state, and serve it behind a web endpoint that can scale out freely.
- [Batch Serving](batch-serving/): Run a model over a large dataset on a schedule, using distributed data-processing infrastructure, and store the predictions so applications can look them up instead of calling the model.
- [Continued Model Evaluation](continued-model-evaluation/): Keep measuring a deployed model against fresh ground truth and current input data, so you detect when it stops being good enough and know when to retrain.
- [Model Versioning](model-versioning/): Treat every trained model as an immutable, numbered release with recorded lineage, and serve versions side by side so clients and operators can choose, compare, and roll back.
- [ML Pipeline](ml-pipeline/): Express data preparation, training, evaluation, and registration as a versioned graph of containerized, independently rerunnable steps, so a model can be rebuilt automatically and reproducibly.

## Anti-Patterns

Common responses to recurring problems that look reasonable but cause more harm than good.

- [Big Ball of Mud](big-ball-of-mud/) (anti-pattern): A system with no recognizable architecture, where every part reaches into every other part and structure exists only by accident.
- [God Object](god-object/) (anti-pattern): One class knows too much and does too much, so every change in the system has to pass through it.
- [Spaghetti Code](spaghetti-code/) (anti-pattern): Code whose control flow is so tangled with flags, jumps, and shared state that you cannot follow a path through it without tracing every line.
- [Lava Flow](lava-flow/) (anti-pattern): Experimental or half-finished code hardens into production, and because nobody remembers why it is there, nobody dares remove it.
- [Golden Hammer](golden-hammer/) (anti-pattern): A familiar tool or technique is applied to every problem, whether or not it fits, because the team knows it well and has succeeded with it before.
- [Boat Anchor](boat-anchor/) (anti-pattern): A component, library, or piece of hardware that serves no useful purpose is kept in the system, usually because of what it cost to acquire or build.
- [Poltergeist](poltergeist/) (anti-pattern): A short-lived class with no real state or responsibility appears only to kick off behavior in other objects, then vanishes, adding indirection without adding meaning.
- [Functional Decomposition](functional-decomposition-anti-pattern/) (anti-pattern): A main routine calls a tree of single-purpose "classes" that are really procedures, so an object-oriented codebase keeps the structure, and the costs, of a procedural program.
- [Stovepipe System](stovepipe-system/) (anti-pattern): Subsystems built and integrated one at a time with ad hoc, point-to-point connections, so the whole is brittle, hard to extend, and impossible to reason about.
- [Vendor Lock-In](vendor-lock-in/) (anti-pattern): A system depends so directly on one vendor's proprietary product that the vendor's roadmap, pricing, and defects become your architecture, and leaving costs more than staying.
- [Analysis Paralysis](analysis-paralysis/) (anti-pattern): A team keeps analyzing, modeling, and debating in pursuit of a complete and correct design, and never gets far enough into building to learn what it actually needs.
- [Design by Committee](design-by-committee/) (anti-pattern): A design is shaped by a large group with no single owner, so it absorbs every member's wishes, loses conceptual integrity, and ends up complex, inconsistent, and late.
- [Mushroom Management](mushroom-management/) (anti-pattern): Developers are kept away from users, business context, and decisions, and fed second-hand requirements, so they build exactly what was relayed and not what was needed.
- [Death March](death-march/) (anti-pattern): A project everyone can see is doomed keeps marching toward an impossible deadline, held together by overtime instead of a plan.
- [Cargo Cult Programming](cargo-cult-programming/) (anti-pattern): Code, tools, or processes are copied for their outward form, without understanding why they worked where they came from, so they do nothing useful or cause harm.
- [Copy-and-Paste Programming](copy-and-paste-programming/) (anti-pattern): Code is reused by duplicating it instead of sharing it, so every copy must be found and fixed separately and the copies quietly drift apart.
- [Reinventing the Wheel](reinventing-the-wheel/) (anti-pattern): A team builds its own version of something that already exists in a mature, well-tested form, and usually ends up with a worse one it must maintain forever.
- [Not Invented Here](not-invented-here/) (anti-pattern): A team rejects external products, libraries, or ideas because they came from outside, and builds or keeps its own instead, at extra cost and risk.
- [Hard Coding](hard-coding/) (anti-pattern): Values that should vary by environment, customer, or time, such as URLs, credentials, limits, and business rules, are written directly into source code, so changing them requires a code change and a redeploy.
- [Inner-Platform Effect](inner-platform-effect/) (anti-pattern): A system is made so configurable that it turns into a slower, weaker copy of the platform it was built on.
- [Anemic Domain Model](anemic-domain-model/) (anti-pattern): Domain objects hold data but no behavior, while separate service classes carry all the business rules, so you pay for a domain model and get procedural code.
- [Sequential Coupling](sequential-coupling/) (anti-pattern): A class works only if callers invoke its methods in one particular order, and nothing in its interface tells them what that order is.
- [Yo-yo Problem](yo-yo-problem/) (anti-pattern): An inheritance hierarchy is so deep and so full of overrides that understanding one call means bouncing up and down between many classes.
- [Circular Dependency](circular-dependency/) (anti-pattern): Two or more modules depend on each other, directly or through a chain, so none of them can be built, tested, reused, or understood alone.
- [Distributed Monolith](distributed-monolith/) (anti-pattern): A system split into separately deployed services that are still so tightly coupled they must be changed, tested, and released together.
- [Nanoservices](nanoservices/) (anti-pattern): Services are split so finely that the cost of running, calling, and coordinating each one outweighs the useful work it does.
- [Big Bang Rewrite](big-bang-rewrite/) (anti-pattern): Throwing away a working system and rebuilding it from scratch, with the switch to the new system happening all at once at the end.
- [Long-Lived Feature Branch](long-lived-feature-branch/) (anti-pattern): A branch that stays apart from the mainline for weeks or months, so integration is postponed until a large, risky merge at the end.
- [Big Design Up Front](big-design-up-front/) (anti-pattern): Trying to complete and freeze the whole design before writing any code, so decisions are made when you know the least.
- [Premature Optimization](premature-optimization/) (anti-pattern): Making code faster, more compact, or more clever before you know it matters, trading clarity for performance gains you have not measured.
- [Gold Plating](gold-plating/) (anti-pattern): Adding features, polish, or flexibility beyond what was asked for, on the team's own initiative, past the point where it adds value.
- [Second-System Effect](second-system-effect/) (anti-pattern): The successor to a small, successful system gets loaded with every idea the first version deferred, and collapses under its own ambition.
- [Bikeshedding](bikeshedding/) (anti-pattern): A group spends its time and energy on trivial, easy-to-grasp decisions while hard, consequential ones get little scrutiny.
- [Adding People to a Late Project](adding-people-to-a-late-project/) (anti-pattern): Responding to a slipping software schedule by adding developers, which usually makes the project later because of ramp-up, re-partitioning, and communication costs.
- [Hero Developer](hero-developer/) (anti-pattern): A team depends on one person who knows everything and rescues every crisis, so knowledge, decisions, and delivery all bottleneck on them.
- [Snowflake Server](snowflake-server/) (anti-pattern): A server whose configuration has been hand-tuned over time until nobody can reproduce it, so it is fragile, unique, and frightening to change.
- [Leaky Abstraction](leaky-abstraction/) (anti-pattern): An abstraction that claims to hide its underlying details but forces callers to understand them anyway to get correct or acceptable behavior.
- [Dependency Hell](dependency-hell/) (anti-pattern): A project's third-party dependencies demand versions of each other that cannot all be satisfied at once, so upgrades, installs, and builds become slow, fragile, and frightening.
- [Callback Hell](callback-hell/) (anti-pattern): Asynchronous steps are chained by nesting callbacks inside callbacks, so control flow, error handling, and the code's shape drift steadily to the right and out of reach.
- [Busy Waiting](busy-waiting/) (anti-pattern): Code waits for a condition by checking it over and over in a tight loop, burning processor time and starving the work it is waiting for.
- [Error Hiding](error-hiding/) (anti-pattern): Code catches an error and then discards it, masks it with a default value, or replaces it with a vaguer one, so failures go unnoticed until they surface somewhere far away.
- [Exceptions as Control Flow](exceptions-as-control-flow/) (anti-pattern): Code throws and catches exceptions to steer ordinary, expected outcomes such as "not found", "invalid input", or "loop finished", using them as an expensive, invisible goto.
- [Stringly Typed](stringly-typed/) (anti-pattern): Values that have structure, rules, or a fixed set of options are passed around as plain strings, so the type system cannot catch mistakes and every consumer must parse and validate them again.
- [Magic Pushbutton](magic-pushbutton/) (anti-pattern): All of a screen's business logic runs inside a single button's click handler, so the user gets no help until they press it and the logic cannot be reused or tested without the user interface.
- [N+1 Query Problem](n-1-query-problem/) (anti-pattern): Code loads a list with one query and then runs one more query per item to load related data, so a page that should cost one or two database round trips costs hundreds.
- [Busy Database](busy-database/) (anti-pattern): Application processing such as formatting, string building, and business rules is pushed into the database server, which becomes the bottleneck because it is the hardest part of the system to scale.
- [Busy Front End](busy-front-end/) (anti-pattern): The tier that accepts user requests also performs long-running or resource-intensive work, so slow jobs starve ordinary requests and the whole front end must be scaled for the heaviest task.
- [Chatty I/O](chatty-i-o/) (anti-pattern): An operation makes many small I/O requests (network calls, database queries, or file writes) where a few larger ones would do, so the fixed cost of each request dominates the total time.
- [Extraneous Fetching](extraneous-fetching/) (anti-pattern): An operation retrieves more data than it needs, such as every column, every row, or a whole object graph, and then discards most of it in application code.
- [Improper Instantiation](improper-instantiation/) (anti-pattern): Creating a new instance of an object that is meant to be created once and shared, such as a database pool or HTTP client, on every request.
- [Monolithic Persistence](monolithic-persistence/) (anti-pattern): Storing every kind of data an application produces in one data store, so unrelated workloads compete for the same resources and none gets the storage it needs.
- [No Caching](no-caching/) (anti-pattern): Fetching the same rarely changing data from its source on every request instead of keeping a copy close to where it is used.
- [Noisy Neighbor](noisy-neighbor/) (anti-pattern): One tenant or workload in a shared system consumes so much of a common resource that other tenants see degraded performance.
- [Retry Storm](retry-storm/) (anti-pattern): Clients retry failed requests so aggressively that the extra traffic keeps a struggling service from recovering.
- [Synchronous I/O](synchronous-i-o/) (anti-pattern): Blocking the calling thread or event loop while an I/O operation completes, so the process cannot do other work in the meantime.
- [Ice Cream Cone](ice-cream-cone/) (anti-pattern): A test suite shaped upside down, with most checks done through slow, end-to-end and manual tests and very few fast unit tests underneath.
- [Flaky Test](flaky-test/) (anti-pattern): An automated test that passes or fails on the same code, depending on timing, ordering, or environment rather than on whether the code is correct.
- [Fragile Test](fragile-test/) (anti-pattern): A test that breaks when the code changes in ways that do not affect the behavior it is meant to check, because it is coupled to structure, data, or context instead of outcomes.
- [Shared Mutable State](shared-mutable-state/) (anti-pattern): Data that several concurrent threads, tasks, or requests can both read and change without a clear owner or coordination, which produces races, lost updates, and bugs that are hard to reproduce.

## Code Smells

Surface symptoms in code that often point to a deeper design problem worth investigating.

- [Mysterious Name](mysterious-name/) (code smell): A function, variable, field, type, or module whose name does not tell you what it does or holds, so every reader has to reverse-engineer its meaning from the code.
- [Duplicated Code](duplicated-code/) (code smell): The same logic, or the same knowledge, appears in more than one place, so every change has to be found and made consistently in all of them.
- [Long Function](long-function/) (code smell): A function that does so many things, at so many levels of detail, that you cannot see what it does without reading every line.
- [Long Parameter List](long-parameter-list/) (code smell): A function that takes so many parameters that call sites are hard to read, easy to get wrong, and painful to change.
- [Global Data](global-data/) (code smell): Data that any code anywhere in the program can read and change, so you cannot tell who modified it, when, or why.
- [Mutable Data](mutable-data/) (code smell): Data that is changed in place after creation, by code far from where it is read, so that one part of a program silently breaks another.
- [Divergent Change](divergent-change/) (code smell): One module keeps being edited for several unrelated reasons, a sign that it mixes concerns that should live apart.
- [Shotgun Surgery](shotgun-surgery/) (code smell): One logical change forces many small edits scattered across many modules, so a missed edit becomes a bug.
- [Feature Envy](feature-envy/) (code smell): A function spends more time with another module's data than with its own, so it probably lives in the wrong place.
- [Data Clumps](data-clumps/) (code smell): The same few data items keep traveling together through fields and parameter lists without ever being made into an object of their own.
- [Primitive Obsession](primitive-obsession/) (code smell): Domain concepts such as money, identifiers, email addresses, and units are represented with bare strings and numbers instead of types of their own.
- [Repeated Switches](repeated-switches/) (code smell): The same switch or if-else chain on the same type code appears in several places, so adding a case means finding and editing every copy.
- [Loops](loops-code-smell/) (code smell): A hand-written loop that filters, transforms, and accumulates in one body hides what the code computes; a collection pipeline usually says it more plainly.
- [Lazy Element](lazy-element/) (code smell): A function, class, or hierarchy level that does too little to justify the name, file, and indirection it adds.
- [Speculative Generality](speculative-generality/) (code smell): Hooks, abstractions, parameters, and extension points added for needs that might arise someday, which make today's code harder to read and change.
- [Temporary Field](temporary-field/) (code smell): A field that holds a meaningful value only some of the time, such as during one algorithm or in one state, leaving readers to guess when it can be trusted.
- [Message Chains](message-chains/) (code smell): Code that reaches through a series of objects (a.b().c().d()) to get what it needs, binding itself to the shape of every object along the way.
- [Middle Man](middle-man/) (code smell): A class whose methods mostly forward calls to another object, adding a layer to read and maintain without adding behavior.
- [Insider Trading](insider-trading/) (code smell): Two modules trade private details with each other behind their public interfaces, so neither can change without breaking the other.
- [Large Class](large-class/) (code smell): A class that tries to do too much, shown by too many fields, too many methods, or too much code, so it is hard to understand, test, and change safely.
- [Alternative Classes with Different Interfaces](alternative-classes-with-different-interfaces/) (code smell): Two classes do the same job but expose different method names and signatures, so callers cannot swap one for the other and must special-case each.
- [Data Class](data-class/) (code smell): A class that holds fields and accessors but no behavior, while the logic that works on its data lives in other classes that manipulate it in detail.
- [Refused Bequest](refused-bequest/) (code smell): A subclass inherits methods or data it does not want, ignoring them, overriding them to do nothing, or throwing, which signals a hierarchy that does not fit.
- [Comments](comments-code-smell/) (code smell): Comments used to explain what unclear code does, acting as deodorant over code that would be clearer if it were refactored to say the same thing itself.
- [Dead Code](dead-code/) (code smell): Code that can never run, or whose results nobody uses, kept in the codebase where it costs reading, testing, and maintenance time while delivering nothing.
- [Magic Number](magic-number/) (code smell): An unexplained numeric literal in the code whose meaning, origin, and relationship to other values the reader has to guess.
- [Flag Argument](flag-argument/) (code smell): A boolean (or similar) parameter whose only job is to tell a function which of two behaviors to perform, so the function does two things and its call sites read as riddles.
- [Arrow Code](arrow-code/) (code smell): Deeply nested conditionals and loops that push the real work far to the right, forming an arrowhead shape that is hard to read, test, and change.
- [Parallel Inheritance Hierarchies](parallel-inheritance-hierarchies/) (code smell): Two class hierarchies that mirror each other, so every time you add a subclass to one you must add a matching subclass to the other.
- [Combinatorial Explosion](combinatorial-explosion/) (code smell): Many near-identical methods or classes, one for each combination of a few independent options, so the code grows multiplicatively every time an option is added.
- [Conditional Complexity](conditional-complexity/) (code smell): Branching logic that has grown so large, nested, or tangled that nobody can tell which path runs for a given input without tracing it by hand.

## Refactorings

Small, behavior-preserving transformations that improve the design of existing code.

- [Extract Function](extract-function/) (refactoring): Take a fragment of code that does one recognizable thing, move it into its own function, and name that function after what the fragment is for.
- [Inline Function](inline-function/) (refactoring): Replace calls to a function with the function's body, then delete the function, when the body is as clear as the name or the indirection no longer earns its keep.
- [Extract Variable](extract-variable/) (refactoring): Give a complex expression, or a meaningful part of one, a name by assigning it to a local variable and using the variable in its place.
- [Inline Variable](inline-variable/) (refactoring): Replace references to a local variable with the expression assigned to it, then remove the variable, when its name says no more than the expression does.
- [Change Function Declaration](change-function-declaration/) (refactoring): Change a function's name, parameters, or parameter order, and update every caller, so that the declaration says what the function does and asks for what it needs.
- [Encapsulate Variable](encapsulate-variable/) (refactoring): Route every read and write of widely used data through a pair of functions, so that access can be controlled, observed, and changed in one place.
- [Rename Variable](rename-variable/) (refactoring): Give a variable a name that says what it holds and why, and update every reference, so readers understand the code without decoding it.
- [Introduce Parameter Object](introduce-parameter-object/) (refactoring): Replace a group of parameters that always travel together with a single object, then give that object the behavior that belongs to the group.
- [Combine Functions into Class](combine-functions-into-class/) (refactoring): When several functions operate on the same body of data, gather the data and those functions into one class so the shared logic has a single home.
- [Combine Functions into Transform](combine-functions-into-transform/) (refactoring): Gather the calculations that derive values from a record into one function that takes the record and returns a copy enriched with all the derived fields.
- [Split Phase](split-phase/) (refactoring): Split code that does two different things in sequence into two phases joined by an explicit intermediate data structure, so each phase can be understood and changed on its own.
- [Encapsulate Record](encapsulate-record/) (refactoring): Replace a plain mutable record that many parts of the code read and write directly with a class that controls access to its data.
- [Encapsulate Collection](encapsulate-collection/) (refactoring): Stop a class from handing out its mutable collection; return a read-only view or copy and provide methods for adding and removing elements.
- [Replace Primitive with Object](replace-primitive-with-object/) (refactoring): Wrap a primitive value that carries domain meaning, such as a priority, an email address, or an amount, in a small class of its own so the rules and behavior for that value have one home.
- [Replace Temp with Query](replace-temp-with-query/) (refactoring): Turn a local variable that holds the result of a calculation into a function (usually a method or getter) that computes it, so other code can use the calculation and long functions become easier to split.
- [Extract Class](extract-class/) (refactoring): Split a class that does the work of two by moving a coherent group of fields and methods into a new class, and have the original hold a reference to it.
- [Inline Class](inline-class/) (refactoring): Fold a class that no longer does enough to justify itself into the class that uses it, moving its fields and methods across and deleting it.
- [Hide Delegate](hide-delegate/) (refactoring): When clients reach through one object to call methods on another object it holds, add a method on the first object that does the call for them, so clients no longer depend on the object behind it.
- [Remove Middle Man](remove-middle-man/) (refactoring): When a class spends most of its interface forwarding calls to another object, give clients the delegate and let them call it directly, deleting the forwarding methods.
- [Substitute Algorithm](substitute-algorithm/) (refactoring): Replace the body of a function with a clearer or simpler algorithm that produces the same results, keeping the function's name and signature unchanged.
- [Move Function](move-function/) (refactoring): Move a function from the module or class where it lives to the one whose data and collaborators it uses most, so related code sits together.
- [Move Field](move-field/) (refactoring): Move a field from the record or class where it lives to the one that more naturally owns the data, updating every reader and writer to use the new home.
- [Move Statements into Function](move-statements-into-function/) (refactoring): When the same statements run every time a function is called, move them into that function so the repeated code lives in one place.
- [Move Statements to Callers](move-statements-to-callers/) (refactoring): When a function's callers need different versions of some behavior inside it, move that behavior out of the function and into each caller.
- [Replace Inline Code with Function Call](replace-inline-code-with-function-call/) (refactoring): Replace a fragment of inline code with a call to an existing function that already does the same job, so the intent is named and the logic lives in one place.
- [Slide Statements](slide-statements/) (refactoring): Move a statement or a group of statements up or down within a function so that code that works together sits together.
- [Split Loop](split-loop/) (refactoring): Turn one loop that does several jobs into several loops that each do one job, so each can be understood, extracted, and changed on its own.
- [Replace Loop with Pipeline](replace-loop-with-pipeline/) (refactoring): Rewrite a loop that filters, transforms, and accumulates a collection as a chain of collection operations such as filter, map, and reduce.
- [Remove Dead Code](remove-dead-code/) (refactoring): Delete code that can never run or whose results are never used, and trust version control to remember it.
- [Split Variable](split-variable/) (refactoring): Give each purpose its own variable when one variable is assigned several times for different reasons, so that each variable is assigned once and named for what it holds.
- [Rename Field](rename-field/) (refactoring): Change the name of a field in a record, class, or data structure so that it says what the data means, updating every reader and writer, including those outside the codebase.
- [Replace Derived Variable with Query](replace-derived-variable-with-query/) (refactoring): Remove a stored variable whose value can always be calculated from other data, and calculate it on demand instead, so it can never drift out of sync.
- [Change Reference to Value](change-reference-to-value/) (refactoring): Turn a small, mutable object that is shared by reference into an immutable value that is compared by its contents and replaced, never updated in place.
- [Change Value to Reference](change-value-to-reference/) (refactoring): When many copies of a data object really stand for one real-world thing, replace the copies with references to a single shared instance obtained from a repository.
- [Decompose Conditional](decompose-conditional/) (refactoring): Extract the condition and each branch of a complicated if statement into functions named after their intent, so the conditional reads as a statement of the business rule.
- [Consolidate Conditional Expression](consolidate-conditional-expression/) (refactoring): When a series of separate checks all lead to the same result, combine them into a single condition and give it a name.
- [Replace Nested Conditional with Guard Clauses](replace-nested-conditional-with-guard-clauses/) (refactoring): Handle unusual cases with early returns at the top of a function, so the normal path is no longer buried inside layers of nested if and else blocks.
- [Replace Conditional with Polymorphism](replace-conditional-with-polymorphism/) (refactoring): Move each branch of a conditional that switches on a type into a class of its own, and let the language's dynamic dispatch pick the right behavior.
- [Introduce Special Case](introduce-special-case/) (refactoring): Replace repeated checks for a particular value, such as a missing or unknown customer, with a special-case object that answers the same questions with the agreed default behavior.
- [Introduce Assertion](introduce-assertion/) (refactoring): When code only works if some condition is true, state that condition in an assertion so readers can see the assumption and violations fail immediately.
- [Separate Query from Modifier](separate-query-from-modifier/) (refactoring): Split a function that both returns a value and changes state into a side-effect-free query and a separate modifier, so callers can ask without accidentally acting.
- [Parameterize Function](parameterize-function/) (refactoring): Merge several functions that do the same thing with different literal values into one function that takes those values as parameters.
- [Remove Flag Argument](remove-flag-argument/) (refactoring): Replace a boolean or enum argument that callers pass to pick which logic a function runs with a separate, explicitly named function for each choice.
- [Preserve Whole Object](preserve-whole-object/) (refactoring): When a caller pulls several values out of one object only to pass them to a function, pass the object itself and let the function read what it needs.
- [Replace Parameter with Query](replace-parameter-with-query/) (refactoring): When a function can work out a parameter's value for itself, remove the parameter and have the function compute or look up the value.
- [Replace Query with Parameter](replace-query-with-parameter/) (refactoring): When a function reaches out to read a value from a global, the clock, or another object it should not depend on, make that value a parameter and let the caller supply it.
- [Remove Setting Method](remove-setting-method/) (refactoring): When a field should not change after an object is created, delete its setter and set the field once, in the constructor or a factory, so the code states that it is fixed.
- [Replace Constructor with Factory Function](replace-constructor-with-factory-function/) (refactoring): Replace direct calls to a constructor with a named function that creates the object, so creation can have a meaningful name, choose a subclass, reuse instances, or validate first.
- [Replace Function with Command](replace-function-with-command/) (refactoring): Turn a function into an object with an execute method, so its local variables become fields and the logic can be split, extended, undone, or run later.
- [Replace Command with Function](replace-command-with-function/) (refactoring): Turn a command object that does nothing more than run one calculation back into a plain function, so callers stop paying for an object they never needed.
- [Pull Up Method](pull-up-method/) (refactoring): Move a method that two or more subclasses define identically into their shared superclass, so the behavior lives in one place.
- [Pull Up Field](pull-up-field/) (refactoring): Move a field that two or more subclasses each declare for the same purpose into their shared superclass, and declare it there once.
- [Pull Up Constructor Body](pull-up-constructor-body/) (refactoring): Move initialization code that several subclass constructors repeat into the superclass constructor, and have each subclass reach it through a super call.
- [Push Down Method](push-down-method/) (refactoring): Move a method from a superclass into the one subclass, or the few subclasses, that actually need it, so the parent stops promising behavior most of its children cannot provide.
- [Push Down Field](push-down-field/) (refactoring): Move a field from a superclass into the subclass, or the few subclasses, that actually use it, so other subclasses stop carrying state that means nothing to them.
- [Replace Type Code with Subclasses](replace-type-code-with-subclasses/) (refactoring): Turn a field that says what kind of thing an object is into a set of subclasses, so behavior that varies by kind can live in each subclass instead of in conditionals.
- [Remove Subclass](remove-subclass/) (refactoring): Replace subclasses that no longer carry enough distinct behavior with a field on the superclass, so the variation becomes data instead of a type.
- [Extract Superclass](extract-superclass/) (refactoring): When two classes do similar things, create a common parent and move their shared fields and methods into it, so the shared behavior is written once.
- [Collapse Hierarchy](collapse-hierarchy/) (refactoring): Merge a subclass into its superclass, or the superclass into the subclass, when the two have become so similar that keeping them apart only adds indirection.
- [Replace Subclass with Delegate](replace-subclass-with-delegate/) (refactoring): Move the behavior of a subclass into a separate delegate object that the former superclass holds, so the variation can change at runtime and can combine with other variations.
- [Replace Superclass with Delegate](replace-superclass-with-delegate/) (refactoring): When a class inherits from a superclass whose interface does not fit it, stop inheriting and hold an instance of the former superclass instead, forwarding only the operations that make sense.
- [Replace Magic Literal](replace-magic-literal/) (refactoring): Give an unexplained number or string in the code a name by replacing it with a well-named constant (or a typed set of constants), so readers see what it means and changes happen in one place.
- [Replace Error Code with Exception](replace-error-code-with-exception/) (refactoring): Stop signaling failure with special return values such as -1, null, or a status code, and throw an exception that the caller cannot silently ignore.
- [Introduce Null Object](introduce-null-object/) (refactoring): Replace repeated checks for a missing collaborator with an object of the same interface whose methods do the neutral, do-nothing thing, so callers can use it without asking whether it is there.
- [Replace Conditional Logic with Strategy](replace-conditional-logic-with-strategy/) (refactoring): Move each branch of a conditional that chooses among variants of a calculation into its own strategy object, and let the host delegate to whichever strategy it was given.
- [Move Accumulation to Collecting Parameter](move-accumulation-to-collecting-parameter/) (refactoring): When a long method builds up a result in a local variable, pass that accumulator into smaller extracted methods as a parameter, so each one adds its part to the same collection.
