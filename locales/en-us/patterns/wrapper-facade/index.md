---
title: Wrapper Facade
slug: wrapper-facade
category: object-oriented-design
kind: pattern
summary: Encapsulate a low-level, function-based API (such as operating system calls) inside small, cohesive, type-safe classes that manage handles, errors, and cleanup for you.
aliases: []
tags:
  - posa
  - encapsulation
  - portability
  - resource-management
related:
  - facade
  - adapter
  - gateway
  - proxy
  - information-hiding
  - anti-corruption-layer
  - module
---

# Wrapper Facade

## Summary

A wrapper facade takes a low-level, non-object-oriented API (raw operating system calls, a C library, a native binding with integer handles and error codes) and wraps related functions and the data they share into a small class with a type-safe interface. The class owns the handle, turns error codes into exceptions, and guarantees cleanup. Unlike a classic [Facade](../facade/), it does not hide a large subsystem behind a simpler one; it gives one cluster of primitive functions a safe, portable, object-shaped skin, method for method. The pattern comes from *Pattern-Oriented Software Architecture, Volume 2* (POSA2) and the ACE (ADAPTIVE Communication Environment) toolkit, where wrapper facades for sockets, threads, mutexes, and files form the bottom layer of the framework.

## Intent

Encapsulate the functions and data provided by an existing non-object-oriented API within more concise, robust, portable, maintainable, and cohesive object-oriented class interfaces.

## Problem

Imagine a warehouse service that keeps an append-only journal of stock movements on local disk, so it can rebuild its state after a crash. For durability it uses Node.js's low-level, descriptor-based file API: `openSync` returns an integer, `writeSync` takes that integer, `fsyncSync` flushes it, `closeSync` releases it.

The first version is written inline in three places: the movement recorder, the nightly compaction job, and a support tool that replays the journal. Each one opens the file with a slightly different flag string (`"a"`, `"a+"`, `"as"`), and one forgets to `fsync`, so a power cut loses the last few seconds of movements. The compaction job leaks a descriptor whenever a write throws, because the `closeSync` call sits after the write instead of in a `finally`. After a few weeks in production the process hits the operating system's open-file limit and crashes at 3 a.m.

Nothing about any individual call was wrong. The problem is that the API hands you a bare integer and a list of rules ("always close", "fsync before acknowledging", "write may be partial", "these flags mean these things") and trusts every caller to follow them. Integers do not know they are file descriptors, the compiler cannot tell a descriptor from a byte count, and nothing ties the cleanup to the acquisition. On other platforms the rules differ again, which makes every inline use a portability bug waiting to happen.

## Context and forces

- **Low-level APIs are powerful and unforgiving.** They expose exactly what the operating system or library offers, including every way to misuse it.
- **Handles are untyped.** A file descriptor, a socket, and a semaphore are all integers; mixing them up compiles fine.
- **Errors arrive in inconsistent ways.** Return codes, `errno` values, sentinel results, or exceptions with platform-specific codes.
- **Cleanup must be guaranteed.** Leaked handles are invisible until a limit is hit, then catastrophic.
- **Portability.** The same concept (a file, a mutex, a socket) has different calls on different platforms.
- **Efficiency.** Wrapping must not add meaningful overhead; these calls are often on hot paths.
- **You still need the power.** Hiding the low-level API completely makes advanced uses impossible.

## Solution

For each cohesive group of low-level functions that operate on the same kind of handle, write a class. The class holds the handle as private state, exposes one method per meaningful operation, translates errors into exceptions (or result types) in one place, and ties release of the handle to the object's lifetime. Keep the wrapper thin: method bodies are short, mostly forwarding calls, so that the wrapper adds safety rather than policy.

The participants are:

- **Functions**: the existing low-level API, such as `open`, `write`, `fsync`, and `close`.
- **Wrapper facade**: one or more classes that each encapsulate a group of related functions and the handle they share. Their methods forward to the functions, check results, and manage the handle.
- **Client**: application code that uses the wrapper facade instead of the raw functions.

POSA2 lists several implementation activities that make the pattern work: group functions into cohesive classes, choose an error-handling mechanism, define the types the low-level API leaves implicit, and decide which low-level escape hatches to keep. In languages with deterministic cleanup this also means applying the [resource acquisition is initialization](https://en.wikipedia.org/wiki/Resource_acquisition_is_initialization) (RAII) idiom; TypeScript gets close with explicit resource management (`using` declarations and `Symbol.dispose`), introduced in TypeScript 5.2.

## Structure

```mermaid
classDiagram
    class JournalFile {
        -fd: number
        -closed: boolean
        +openForAppend(path, options)$ JournalFile
        +append(data) void
        +sync() void
        +size() number
        +close() void
        +[Symbol.dispose]() void
    }
    class FileSystemError {
        +code: string
        +path: string
        +operation: string
    }
    class fs {
        <<low-level API>>
        +openSync(path, flags) number
        +writeSync(fd, buffer, offset, length) number
        +fsyncSync(fd) void
        +fstatSync(fd) Stats
        +closeSync(fd) void
    }
    class MovementRecorder {
        +record(movement) void
    }
    MovementRecorder ..> JournalFile : uses
    JournalFile ..> fs : forwards to
    JournalFile ..> FileSystemError : throws
```

Clients such as the movement recorder only see `JournalFile`. Each of its methods forwards to one or two low-level calls, checks the outcome, and throws a uniform `FileSystemError` on failure. The descriptor never leaves the class, so it cannot be confused with another integer, used after close, or leaked.

## Example

The wrapper facade below encapsulates five descriptor-based functions from Node.js's `node:fs` module. It handles partial writes, makes flag choices explicit through a typed options object, converts errors once, and supports `using` so the descriptor is always released.

```typescript
import { openSync, writeSync, fsyncSync, fstatSync, closeSync, constants } from "node:fs";

const { O_WRONLY, O_APPEND, O_CREAT, O_SYNC } = constants;

export class FileSystemError extends Error {
  constructor(
    readonly operation: string,
    readonly path: string,
    readonly code: string,
    cause: unknown,
  ) {
    super(`${operation} failed for ${path}: ${code}`, { cause });
    this.name = "FileSystemError";
  }
}

export interface AppendOptions {
  /** Flush every write to stable storage before returning. */
  durable: boolean;
  /** Create the file if it does not exist. */
  create: boolean;
}

export class JournalFile implements Disposable {
  private closed = false;

  private constructor(private readonly fd: number, readonly path: string) {}

  static openForAppend(path: string, options: AppendOptions): JournalFile {
    // Bit flags replace the error-prone string modes; O_SYNC is POSIX-specific.
    const flags = O_WRONLY | O_APPEND | (options.create ? O_CREAT : 0) | (options.durable ? O_SYNC : 0);
    const fd = JournalFile.call("open", path, () => openSync(path, flags, 0o640));
    return new JournalFile(fd, path);
  }

  append(data: string | Uint8Array): void {
    const buffer = typeof data === "string" ? Buffer.from(data, "utf8") : Buffer.from(data);
    let offset = 0;
    while (offset < buffer.length) {
      // writeSync may write fewer bytes than asked; loop until done.
      offset += this.guarded("write", () => writeSync(this.fd, buffer, offset, buffer.length - offset));
    }
  }

  sync(): void {
    this.guarded("fsync", () => fsyncSync(this.fd));
  }

  size(): number {
    return this.guarded("fstat", () => fstatSync(this.fd).size);
  }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    JournalFile.call("close", this.path, () => closeSync(this.fd));
  }

  [Symbol.dispose](): void {
    this.close();
  }

  private guarded<T>(operation: string, fn: () => T): T {
    if (this.closed) throw new FileSystemError(operation, this.path, "EBADF", new Error("file is closed"));
    return JournalFile.call(operation, this.path, fn);
  }

  private static call<T>(operation: string, path: string, fn: () => T): T {
    try {
      return fn();
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code ?? "UNKNOWN";
      throw new FileSystemError(operation, path, code, error);
    }
  }
}
```

Client code now reads like the domain it serves. The descriptor, the flag strings, the partial-write loop, and the error translation are gone from view, and `using` releases the file even when an exception escapes:

```typescript
interface StockMovement {
  sku: string;
  delta: number;
  reason: "receipt" | "pick" | "adjustment";
  at: string;
}

export function recordMovements(journalPath: string, movements: readonly StockMovement[]): number {
  using journal = JournalFile.openForAppend(journalPath, { durable: true, create: true });
  for (const movement of movements) {
    journal.append(JSON.stringify(movement) + "\n");
  }
  return journal.size(); // closed automatically when the function exits, even on error
}

try {
  const bytes = recordMovements("/var/lib/warehouse/movements.jsonl", [
    { sku: "PALLET-7", delta: 40, reason: "receipt", at: new Date().toISOString() },
    { sku: "PALLET-7", delta: -3, reason: "pick", at: new Date().toISOString() },
  ]);
  console.log(`journal is now ${bytes} bytes`);
} catch (error) {
  if (error instanceof FileSystemError && error.code === "ENOSPC") {
    alertOperations("Warehouse journal disk is full");
  }
  throw error;
}

declare function alertOperations(message: string): void;
```

The `using` declaration requires TypeScript 5.2 or later with the `esnext.disposable` library (or a `lib` setting that includes it) and a runtime that provides `Symbol.dispose`, such as recent Node.js versions. Where those are not available, a `try`/`finally` around the body with an explicit `close()` gives the same guarantee.

Two details matter. First, this is still thin: `append`, `sync`, `size`, and `close` each map to one low-level function, so anyone who knows the underlying API can predict what the wrapper does. Second, it is not a domain object. It knows nothing about stock movements; that belongs in the code above it, which is where a richer [Gateway](../gateway/) or repository would live.

## When to use

- Your code calls an operating system, a C library, or a native binding that uses raw handles, flags, and error codes.
- The same low-level sequence (open, configure, use, release) is repeated in several places and keeps getting subtly wrong.
- You need one code base to run on several platforms whose low-level APIs differ.
- You want resource leaks to be impossible by construction rather than by code review.
- You are building a framework whose higher layers should never see a raw handle, the way ACE builds its reactor and acceptor on top of socket and event wrappers.

## When to not use

- The API is already object-oriented and safe. Wrapping Node.js's promise-based `FileHandle` in another class with the same methods adds a layer and nothing else.
- You want to simplify a whole subsystem into a few high-level operations. That is a [Facade](../facade/), and it is allowed to hide and combine many calls.
- You need to make one existing interface conform to a different one your code expects. That is an [Adapter](../adapter/).
- You want to translate an external system's model into your domain's language. That is a [Gateway](../gateway/) or an [Anti-Corruption Layer](../anti-corruption-layer/), which carry domain meaning a wrapper facade deliberately avoids.
- You use the low-level call in exactly one place. A well-commented function is enough until a second caller appears.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Type-safe handles; misuse fails at compile time or with a clear error | One more layer to learn and maintain |
| Guaranteed cleanup through object lifetime or `using` | Wrappers lag behind the underlying API when it adds features |
| One place to translate errors and handle quirks like partial writes | Thin wrappers tempt people to add policy, turning them into thick, opinionated ones |
| Easier porting: only the wrapper changes per platform | Hiding the handle can block advanced uses unless you provide an escape hatch |
| Higher layers become simpler and testable against a small interface | A small amount of call overhead, usually negligible |

The central tension is between safety and transparency. The more the wrapper enforces (always fsync, always close, never expose the descriptor), the safer and simpler its users become, and the harder it gets to do something the wrapper's author did not anticipate. Keep wrapper facades thin and predictable, mirror the underlying operations, and push policy (retention, formats, retries) into the layers above.

## Implementation notes

- **Group by handle, not by header file.** One class per kind of resource (file, socket, mutex, process) keeps each wrapper cohesive.
- **Translate errors in exactly one function.** The private `call` helper above is the only place that knows how the underlying API reports failure.
- **Make invalid states unrepresentable.** A private constructor plus a static factory means a `JournalFile` always holds an open descriptor until closed.
- **Make close idempotent.** Double-close bugs are common; guarding with a flag avoids closing a descriptor number the operating system may already have reused.
- **Offer an escape hatch carefully.** If callers truly need the raw handle (for example, to pass it to another native library), expose it through a clearly named method and document the risks.
- **Do not hide blocking behavior.** If the wrapped calls are synchronous, say so in the names or documentation; in Node.js, synchronous file calls block the event loop.
- **Test with fault injection.** Inject a fake low-level module that returns short writes, `ENOSPC`, and `EINTR`-style errors to prove the wrapper handles them.

## Known uses

- The ACE toolkit's wrapper facades (`ACE_SOCK_Stream`, `ACE_Thread_Mutex`, `ACE_Process`, and others) over POSIX and Win32 system calls, from which POSA2 distilled the pattern.
- Node.js's `fs/promises` `FileHandle` class wraps integer file descriptors, supports async disposal in recent versions, and reports errors uniformly.
- Java's `java.io.FileOutputStream` and `java.net.Socket` wrap native descriptors and close them through `AutoCloseable`.
- .NET's `SafeHandle` and `FileStream` wrap Win32 and POSIX handles with guaranteed release.
- The C++ standard library's `std::thread` and `std::mutex` wrap platform threading APIs with RAII.

## Related patterns

- [Facade](../facade/): simplifies a whole subsystem; a wrapper facade wraps a cluster of functions roughly one method per function and adds safety rather than simplification.
- [Adapter](../adapter/): converts one interface to another a client expects; a wrapper facade creates an object interface where none existed.
- [Gateway](../gateway/): wraps an external resource with an interface in the application's terms; it often sits on top of wrapper facades.
- [Anti-Corruption Layer](../anti-corruption-layer/): translates between domain models; a much thicker layer than a wrapper facade.
- [Proxy](../proxy/): stands in for an object with the same interface; a wrapper facade wraps functions, not objects.
- [Information Hiding](../information-hiding/): the wrapper hides handle representation and platform differences.
- [Module](../module/): in languages without classes, a module with private state can play the wrapper facade role.

## References and further reading

- Douglas C. Schmidt, Michael Stal, Hans Rohnert, and Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000. The canonical Wrapper Facade description. <https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/>
- Douglas C. Schmidt, "Wrapper Facade: A Structural Pattern for Encapsulating Functions within Classes", *C++ Report*, 1999.
- Douglas C. Schmidt and Stephen D. Huston, *C++ Network Programming, Volume 1: Mastering Complexity with ACE and Patterns*, Addison-Wesley, 2001. Applies wrapper facades to sockets, threads, and synchronization.
- The ADAPTIVE Communication Environment (ACE). <https://www.dre.vanderbilt.edu/~schmidt/ACE.html>
- Node.js documentation, "File system". <https://nodejs.org/api/fs.html>
- TypeScript 5.2 release notes, "using Declarations and Explicit Resource Management". <https://www.typescriptlang.org/docs/handbook/release-notes/typescript-5-2.html>
- Wikipedia, "Resource acquisition is initialization". <https://en.wikipedia.org/wiki/Resource_acquisition_is_initialization>
