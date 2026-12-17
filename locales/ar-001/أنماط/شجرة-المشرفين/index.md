---
title: شجرة المشرفين
slug: شجرة-المشرفين
category: resilience
kind: pattern
summary: رتّب العمليات في تسلسل هرمي يراقب فيه كل مشرف أبناءه، ويعيد تشغيلهم باستراتيجية معلنة حين يخفقون، ويصعّد إلى أبيه حين تكف إعادات التشغيل عن المساعدة.
aliases:
  - شجرة المشرفين
  - شجرة الإشراف
  - التسلسل الهرمي للإشراف
  - Supervisor Tree
  - Supervision Tree
  - Supervision Hierarchy
tags:
  - fault-tolerance
  - erlang
  - actors
  - process-management
related:
  - دعه-ينهار
  - مؤقت-المراقبة
  - نموذج-الممثلين
  - الحاجز-المانع
  - الجدولة-والوكيل-والمشرف
  - مراقبة-نقطة-نهاية-الصحة
  - الفشل-السريع
---
# شجرة المشرفين

## ملخص

تنظم شجرة المشرفين الأجزاء المتحركة من برنامج في تسلسل هرمي. يؤدي العمال العمل الحقيقي؛ ولا يفعل المشرفون شيئًا سوى بدء العمال، وملاحظة موتهم، وإعادة تشغيلهم بحسب استراتيجية معلنة. وحين يعيد مشرف تشغيل ابن كثيرًا جدًا في وقت قصير جدًا، يستسلم، ويغلق شجرته الفرعية، ويدع مشرفه الأب يقرر ما يفعل بعد ذلك.

## أسماء أخرى

شجرة الإشراف (Supervision tree)، والتسلسل الهرمي للإشراف (supervision hierarchy). وفي شيفرة Erlang وElixir سترى كثيرًا «شجرة الإشراف» مستخدمة بمعنى بنية العمليات الكاملة لتطبيق.

## الغرض

احتواء الإخفاقات في أصغر جزء من النظام يمكن إعادة ضبطه إلى حالة جيدة معروفة، والتعافي تلقائيًا بإعادة تشغيل ذلك الجزء، والتصعيد بطريقة مضبوطة حين لا تنجح الاستعادة المحلية.

## المشكلة

تخيّل خدمة طلبات تعمل داخل عملية Node.js واحدة طويلة العمر. تحمل اتصالًا دائمًا ببوابة دفع، وعاملًا يحصّل البطاقات باستخدام ذلك الاتصال، وعاملًا يزامن أعداد المخزون كل بضع ثوانٍ، وعاملًا يطبع ملصقات الشحن. وكلٌّ من هذه حلقة بحالتها الخاصة.

ذات ليلة تُسقط بوابة الدفع الاتصال. فيبدأ عامل التحصيل، الذي يحمل مرجعًا إلى الاتصال القديم، برمي استثناء في كل تكرار. وكان أحدهم قد أضاف `try/catch` حول جسم الحلقة قبل عام، فيسجل العامل خطأً كل 500 ميلي ثانية ولا يتعافى أبدًا. وفي الأثناء، تسبب علة في طابعة الملصقات رفضًا غير معالج ينهي حلقتها بصمت. ولا تزال العملية قائمة، ولا يزال فحص الصحة يجيب، واثنان من أربعة أنظمة فرعية ميتان.

الإصلاحات المعتادة تزيدها سوءًا. تغليف كل استدعاء بمعالجة أخطاء دفاعية ينشر منطق الاستعادة عبر شيفرة العمل، ونادرًا ما يُختبر ذلك المنطق. وإعادة تشغيل العملية كلها عند أي خطأ ترمي عامل المخزون السليم مع المعطوبين. ما تريده بنية تعرف أي الأجزاء يعتمد بعضها على بعض، وتعيد تشغيل الجزء المعطوب (والأجزاء المعتمدة عليه فقط)، وتكف عن المحاولة حين يكون واضحًا أن إعادة التشغيل لا تصلح شيئًا.

## السياق والقوى المؤثرة

- **معظم أعطال الإنتاج عابرة.** لاحظ عمل Joe Armstrong على [Erlang](https://en.wikipedia.org/wiki/Erlang_(programming_language)) أن كثيرًا من العلل التي تنجو من الاختبار معتمدة على التوقيت؛ وإعادة تشغيل المكوّن المخفق من حالة نظيفة عادةً ما تُذهبها.
- **شيفرة الاستعادة عرضة للأخطاء.** الشيفرة التي تحاول إصلاح حالة فاسدة في الذاكرة صعبة الكتابة وأصعب اختبارًا. ورمي الحالة والبدء من جديد أبسط.
- **تعتمد المكوّنات بعضها على بعض.** العامل الذي يستخدم اتصالًا يجب أن يُعاد تشغيله حين يُعاد تشغيل الاتصال، وإلا سيحمل مرجعًا بائتًا.
- **قد تدور إعادات التشغيل إلى الأبد.** المكوّن الذي ينهار عند الإقلاع لأن ملف تهيئة خاطئ سينهار مجددًا مع كل إعادة تشغيل ويحرق المعالج بينما يُغرق السجلات.
- **بعض الإخفاقات تحتاج إعادة ضبط أكبر.** إن لم تساعد إعادة تشغيل عامل، فقد تساعد إعادة تشغيل المجموعة حوله، أو العقدة كلها.
- **ترتيب الإغلاق مهم.** ينبغي أن تتوقف المعتمِدات قبل ما تعتمد عليه، وأن تبدأ بعده.

## الحل

قسّم كل برنامج إلى نوعين من المكوّنات. **العمال** يؤدون العمل التجاري ويُسمح لهم بالإخفاق. و**المشرفون** لا يحتوون منطق عمل؛ يبدؤون قائمة ثابتة من الأبناء، ويراقبون خروجهم، ويطبّقون سياسة حين يخرج أحدهم. ولأن المشرف نفسه ابن لمشرف آخر، تكون النتيجة شجرة أوراقها العمال وجذرها التطبيق.

يعلن كل مشرف ما يلي:

- **استراتيجية إعادة تشغيل** تقرر أي الأبناء يُعاد تشغيلهم حين يخفق أحدهم:
  - *واحد لواحد* (one-for-one): أعد تشغيل الابن الذي أخفق فقط. استخدمها حين يكون الأبناء مستقلين.
  - *واحد للكل* (one-for-all): أوقف كل ابن وأعد تشغيله. استخدمها حين يكون الأبناء مقترنين بإحكام ولا معنى لهم إلا معًا.
  - *واحد للبقية* (rest-for-one): أعد تشغيل الابن المخفق وكل ابن بُدئ بعده. استخدمها حين يعتمد الأبناء اللاحقون على الأسبق، ولهذا يهم ترتيب قائمة الأبناء.
- **نوع إعادة تشغيل لكل ابن**: الأبناء *الدائمون* يُعاد تشغيلهم دائمًا، و*العابرون* يُعاد تشغيلهم فقط بعد خروج غير طبيعي، و*المؤقتون* لا يُعاد تشغيلهم أبدًا.
- **شدة إعادة التشغيل**: N إعادة تشغيل على الأكثر خلال فترة T. فإن تُجووز الحد، يوقف المشرف كل أبنائه ويخرج بخطأ، يراه أبوه انهيار ابن.
- **ترتيب الإغلاق**: يبدأ الأبناء بترتيب القائمة ويتوقفون بترتيب عكسي.

المشاركون:

- **العامل**: عملية، أو ممثل، أو مهمة، أو حلقة بعملية بدء وخروج قابل للرصد.
- **المشرف**: يحمل مواصفات الأبناء، والاستراتيجية، وعدّاد الشدة.
- **مواصفة الابن**: كيف يُبدأ ابن، وهويته، ونوع إعادة تشغيله.
- **المشرف الجذري**: قمة الشجرة؛ فإن استسلم، يخرج التطبيق كله ويتولى نظام التشغيل، أو منسّق الحاويات، أو [مؤقت المراقبة](../مؤقت-المراقبة/) الأمر.

الشجرة هي الآلية التي تجعل [دعه ينهار](../دعه-ينهار/) آمنًا. ف«دعه ينهار» هو الفلسفة («لا تكتب شيفرة استعادة دفاعية في العمال، انهر بدلًا من ذلك»)؛ وشجرة المشرفين هي البنية التي تضمن أن يلاحظ أحد الانهيار ويعالجه.

## البنية

```mermaid
graph TD
    Root["order-service (one-for-one)"]
    Pay["payments (rest-for-one)"]
    Ful["fulfillment (one-for-one)"]
    Conn["gateway-connection (permanent)"]
    Charge["charge-worker (permanent)"]
    Inv["inventory-sync (permanent)"]
    Label["label-printer (transient)"]
    Root --> Pay
    Root --> Ful
    Pay --> Conn
    Pay --> Charge
    Ful --> Inv
    Ful --> Label
```

إن مات اتصال البوابة، يعيد مشرف المدفوعات (واحد للبقية) تشغيل الاتصال ثم عامل التحصيل المعتمد عليه؛ ولا يلاحظ التنفيذ شيئًا. وإن انهارت طابعة الملصقات، لا يُعاد تشغيل غيرها. وإن انهار اتصال البوابة أربع مرات في دقيقة، يتجاوز مشرف المدفوعات شدته، ويوقف شجرته الفرعية، ويخفق؛ فيعيد الجذر حينها تشغيل شجرة المدفوعات الفرعية كلها مرة واحدة، وإن ظل ذلك يخفق، يستسلم الجذر نفسه وتخرج العملية حتى تستطيع المنصة استبدالها.

## مثال

لا يملك Node.js مشرفين مدمجين، لكن الفكرة تُترجم بنظافة إلى حلقات لاتزامنية. يكشف كل ابن وعدًا يُحسم حين يخرج وطريقة لإيقافه. ويسلسل المشرف ردود أفعاله على الخروج حتى لا يستطيع انهياران متزامنان تشبيك إعادات التشغيل.

```typescript
type RestartType = "permanent" | "transient" | "temporary";
type Strategy = "one-for-one" | "one-for-all" | "rest-for-one";

export interface RunningChild {
  readonly exited: Promise<void>; // resolves on normal exit, rejects on crash
  stop(): Promise<void>;
}

export interface ChildSpec {
  id: string;
  restart: RestartType;
  start(): Promise<RunningChild>;
}

export interface SupervisorOptions {
  name: string;
  strategy: Strategy;
  maxRestarts: number; // restart intensity...
  periodMs: number;    // ...within this window
  children: ChildSpec[];
  log?: (message: string) => void;
  now?: () => number;
}

export class RestartIntensityExceeded extends Error {
  constructor(supervisor: string, cause: unknown) {
    super(`Supervisor "${supervisor}" exceeded its restart intensity`, { cause });
    this.name = "RestartIntensityExceeded";
  }
}

export class Supervisor {
  private readonly running = new Map<string, RunningChild>();
  private restartTimes: number[] = [];
  private shuttingDown = false;
  private reactions: Promise<void> = Promise.resolve();
  private finish: () => void = () => {};
  private fail: (error: Error) => void = () => {};
  private readonly now: () => number;
  private readonly log: (message: string) => void;

  constructor(private readonly options: SupervisorOptions) {
    this.now = options.now ?? Date.now;
    this.log = options.log ?? (() => {});
  }

  /** Lets this supervisor be supervised by another one. */
  asChild(restart: RestartType = "permanent"): ChildSpec {
    return { id: this.options.name, restart, start: () => this.start() };
  }

  async start(): Promise<RunningChild> {
    this.shuttingDown = false;
    this.restartTimes = [];
    const exited = new Promise<void>((resolve, reject) => {
      this.finish = resolve;
      this.fail = reject;
    });
    for (const spec of this.options.children) await this.startChild(spec);
    return { exited, stop: () => this.shutdown() };
  }

  private async startChild(spec: ChildSpec): Promise<void> {
    const child = await spec.start();
    this.running.set(spec.id, child);
    child.exited.then(
      () => this.enqueue(() => this.onExit(spec, child, false, undefined)),
      (error: unknown) => this.enqueue(() => this.onExit(spec, child, true, error)),
    );
  }

  private enqueue(reaction: () => Promise<void>): void {
    this.reactions = this.reactions.then(reaction);
  }

  private async onExit(spec: ChildSpec, child: RunningChild, crashed: boolean, error: unknown): Promise<void> {
    // Ignore exits we caused ourselves while stopping or restarting children.
    if (this.shuttingDown || this.running.get(spec.id) !== child) return;
    this.running.delete(spec.id);
    this.log(`[${this.options.name}] ${spec.id} ${crashed ? `crashed: ${String(error)}` : "exited"}`);

    const shouldRestart = spec.restart === "permanent" || (spec.restart === "transient" && crashed);
    if (!shouldRestart) return;

    if (!this.withinIntensity()) {
      await this.giveUp(new RestartIntensityExceeded(this.options.name, error));
      return;
    }

    const affected = this.affectedBy(spec);
    try {
      for (const s of [...affected].reverse()) await this.stopChild(s.id);
      for (const s of affected) {
        if (s === spec || s.restart !== "temporary") await this.startChild(s);
      }
    } catch (startError) {
      await this.giveUp(new RestartIntensityExceeded(this.options.name, startError));
    }
  }

  private withinIntensity(): boolean {
    const now = this.now();
    this.restartTimes = this.restartTimes.filter((t) => now - t < this.options.periodMs);
    this.restartTimes.push(now);
    return this.restartTimes.length <= this.options.maxRestarts;
  }

  private affectedBy(failed: ChildSpec): ChildSpec[] {
    const children = this.options.children;
    switch (this.options.strategy) {
      case "one-for-one":
        return [failed];
      case "one-for-all":
        return children;
      case "rest-for-one":
        return children.slice(children.indexOf(failed));
    }
  }

  private async stopChild(id: string): Promise<void> {
    const child = this.running.get(id);
    if (!child) return;
    this.running.delete(id); // delete first so its exit is not treated as a crash
    await child.stop();
  }

  private async stopAll(): Promise<void> {
    this.shuttingDown = true;
    for (const spec of [...this.options.children].reverse()) await this.stopChild(spec.id);
  }

  private async shutdown(): Promise<void> {
    await this.stopAll();
    this.finish();
  }

  private async giveUp(reason: Error): Promise<void> {
    this.log(`[${this.options.name}] giving up: ${reason.message}`);
    await this.stopAll();
    this.fail(reason); // the parent sees this as a crash of this subtree
  }
}
```

العمال حلقات عادية. يحوّل هذا المساعد مهمة دورية إلى ابن؛ فالخطأ غير الملتقط ينهي الحلقة، ويرفض `exited`، ويدع المشرف يقرر ما يحدث بعد ذلك.

```typescript
const pause = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener("abort", () => { clearTimeout(timer); resolve(); }, { once: true });
  });

function periodicWorker(
  id: string,
  restart: RestartType,
  intervalMs: number,
  tick: (signal: AbortSignal) => Promise<void>,
): ChildSpec {
  return {
    id,
    restart,
    async start() {
      const controller = new AbortController();
      const exited = (async () => {
        while (!controller.signal.aborted) {
          await tick(controller.signal); // no try/catch: a failure ends the worker
          await pause(intervalMs, controller.signal);
        }
      })();
      return {
        exited,
        async stop() {
          controller.abort();
          await exited.catch(() => {});
        },
      };
    },
  };
}

interface GatewayConnection {
  readonly closed: Promise<void>;
  charge(orderId: string, amountCents: number): Promise<void>;
  close(): Promise<void>;
}
declare function openGatewayConnection(): Promise<GatewayConnection>;
declare function nextPendingCharge(): Promise<{ orderId: string; amountCents: number } | undefined>;
declare function syncInventoryCounts(signal: AbortSignal): Promise<void>;
declare function printQueuedLabels(signal: AbortSignal): Promise<void>;

let gateway: GatewayConnection | undefined;

const gatewayConnection: ChildSpec = {
  id: "gateway-connection",
  restart: "permanent",
  async start() {
    const connection = await openGatewayConnection();
    gateway = connection;
    return {
      exited: connection.closed.then(() => { throw new Error("gateway connection closed"); }),
      stop: () => connection.close(),
    };
  },
};

const chargeWorker = periodicWorker("charge-worker", "permanent", 500, async () => {
  if (!gateway) throw new Error("no gateway connection");
  const pending = await nextPendingCharge();
  if (pending) await gateway.charge(pending.orderId, pending.amountCents);
});

const payments = new Supervisor({
  name: "payments",
  strategy: "rest-for-one", // charge-worker depends on gateway-connection
  maxRestarts: 3,
  periodMs: 60_000,
  children: [gatewayConnection, chargeWorker],
  log: console.log,
});

const fulfillment = new Supervisor({
  name: "fulfillment",
  strategy: "one-for-one",
  maxRestarts: 5,
  periodMs: 60_000,
  children: [
    periodicWorker("inventory-sync", "permanent", 5_000, syncInventoryCounts),
    periodicWorker("label-printer", "transient", 1_000, printQueuedLabels),
  ],
  log: console.log,
});

const root = new Supervisor({
  name: "order-service",
  strategy: "one-for-one",
  maxRestarts: 2,
  periodMs: 300_000,
  children: [payments.asChild(), fulfillment.asChild()],
  log: console.log,
});

const app = await root.start();
app.exited.then(
  () => process.exit(0),
  (error: unknown) => {
    console.error("root supervisor gave up; exiting so the platform restarts us", error);
    process.exit(1);
  },
);
process.once("SIGTERM", () => void app.stop());
```

لاحظ ما هو مفقود من العمال: لا حلقات إعادة محاولة، ولا منطق إعادة اتصال، ولا فحوص «هل الاتصال لا يزال صالحًا؟». يفترض عامل التحصيل اتصالًا سليمًا وينهار إن لم يكن كذلك؛ وتضمن استراتيجية واحد للبقية إعادة تشغيله بعد وجود اتصال جديد. وخروج الجذر خطوة أخيرة متعمدة: حين تخفق الاستعادة المحلية، تنتهي العملية وتعيد الطبقة التالية (systemd، أو Kubernetes، أو مجموعة توسع تلقائي سحابية) تشغيلها.

## متى تستخدمه

- حين تستضيف عملية طويلة التشغيل عدة أنشطة مستقلة أو مترابطة بشكل فضفاض: مستهلكين، ومستطلعين، وحاملي اتصالات، ومجدولين.
- حين تكون الإخفاقات عابرة في الغالب، فتصلح إعادة تشغيل نظيفة لمكوّن واحد المشكلة عادةً.
- حين تعمل على منصة بعمليات أو ممثلين رخيصين معزولين (Erlang، وElixir، وAkka) حيث الإشراف هو الأسلوب الأصيل.
- حين تعتمد بعض المكوّنات على أخرى ويجب إعادة تشغيلها معًا، بالترتيب.
- حين تريد سياسة الاستعادة معلنة في مكان واحد بدلًا من مبعثرة عبر كتل `catch`.

## متى لا تستخدمه

- حين يكون البرنامج معالج طلبات قصير العمر أو مهمة دفعات؛ دع المستدعي أو المجدول يعيد محاولة الشيء كله.
- حين يتشارك العمال حالة قابلة للتغيير في الذاكرة، فتترك إعادة تشغيل أحدهم الآخرين برؤية فاسدة. أصلح الاقتران أولًا، أو عامل المجموعة واحدًا للكل.
- حين تكون الإخفاقات حتمية (تهيئة سيئة، أو عدم تطابق مخطط). فإعادة التشغيل لن تفعل إلا الدوران؛ أخفق سريعًا عند الإقلاع ونبّه بدلًا من ذلك.
- حين لا يستطيع وقت التشغيل عزل الانهيار فعلًا. ففي عملية JavaScript واحدة، العامل الذي يسرّب الذاكرة أو يحجب حلقة الأحداث يُسقط الجميع؛ ولا يستطيع الإشراف داخل العملية المساعدة، وتحتاج عزلًا على مستوى العمليات أو [مؤقت المراقبة](../مؤقت-المراقبة/).
- حين يعيد مدير عمليات خارجي واحد (systemd، أو Kubernetes) أصلًا تشغيل الشيء الوحيد الذي تفعله عمليتك. فطبقة ثانية تضيف قليلًا.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يعيش منطق الاستعادة في مكان تصريحي واحد، خارج شيفرة العمل | تُخفي إعادات التشغيل العلل إن لم ينظر أحد في سجلات الانهيار ومقاييس إعادة التشغيل |
| تُحتوى الإخفاقات في أصغر شجرة فرعية قابلة لإعادة التشغيل | يتطلب وقت تشغيل أو انضباطًا تكون فيه الانهيارات معزولة وقابلة للرصد |
| تتجنب إعادات التشغيل الواعية بالاعتماديات (واحد للبقية، وواحد للكل) المراجع البائتة | يتطلب اختيار الاستراتيجيات والشدات تفكيرًا حقيقيًا في الاعتماديات |
| توقف شدة إعادة التشغيل حلقات الانهيار اللانهائية وتصعّد | تُفقد الحالة المحمولة في عامل عند إعادة التشغيل ما لم تُحفظ في مكان آخر |
| ترتيب الإغلاق صريح ومتوقع | تجعل الأشجار العميقة مسار التصعيد أصعب استدلالًا |

التوتر المحوري بين الشفاء الذاتي والرؤية. الشجرة التي تعيد تشغيل الأشياء بهدوء تُبقي النظام قائمًا، وهذا هو الغرض، لكنها قد تُبقي أيضًا علة خطيرة مخفية شهورًا بينما ينهار عامل كل عشر دقائق. عامل كل إعادة تشغيل إشارةً: أصدر مقياسًا لكل ابن ولكل مشرف، ونبّه على معدلات إعادة التشغيل المتصاعدة، وأبقِ شدات إعادة التشغيل منخفضة بما يكفي حتى يتصاعد مكوّن معطوب حقًا إلى إخفاق مرئي بدلًا من التأرجح إلى الأبد.

## ملاحظات التنفيذ

- **رتّب الأبناء عمدًا.** ابدأ الاعتماديات أولًا. فواحد للبقية لا ينجح إلا إن عكس ترتيب القائمة الاعتماديات الحقيقية.
- **أبقِ المشرفين أغبياء.** المشرف الذي يؤدي عملًا تجاريًا قد ينهار لأسباب تجارية، وحينها لا شيء يشرف على أبنائه.
- **اضبط الشدة لكل مستوى.** تستطيع المستويات الأدنى تحمّل إعادات تشغيل أكثر؛ وينبغي أن يتحمل الجذر قليلًا جدًا. وافتراضيات OTP (إعادة تشغيل واحدة في خمس ثوانٍ) صارمة عمدًا.
- **أضف تراجعًا للاعتماديات الخارجية.** إعادة تشغيل حامل اتصال فورًا مقابل قاعدة بيانات معطلة لا تفعل إلا دكّها. تضيف مشرفات التراجع في Akka ومكتبات Elixir تأخيرات؛ وفي شيفرتك، انتظر بـ[التراجع الأسي مع الارتعاش](../التراجع-الأسي-مع-الارتعاش/) قبل إعادة تشغيل الأبناء الذين يتحدثون إلى الشبكة.
- **احفظ ما يجب أن ينجو.** أي شيء يجب ألا يفقده عامل ينتمي إلى قاعدة بيانات، أو طابور دائم، أو وسائط مواصفة الابن لدى المشرف، لا إلى ذاكرة العامل.
- **اجعل الإيقاف محدودًا.** يتيح OTP لكل ابن إعلان مهلة إغلاق قبل قتله. أعطِ تنفيذات `stop()` لديك [المهلة](../المهلة/) أيضًا، وإلا يحجب ابن عالق واحد إعادة التشغيل كلها.
- **اختبر بالقتل.** اكتب اختبارات تُسقط كل ابن وتتحقق من أي الإخوة أُعيد تشغيلهم. واحقن الساعة، كما يفعل المثال، لاختبار الشدة بلا نوم.

## استخدامات معروفة

- سلوك `supervisor` في Erlang/OTP، الأصل، باستراتيجيات \`one_for_one\` و\`one_for_all\` و\`rest_for_one\` و\`simple_one_for_one\` مع إعدادات الشدة والفترة، وهو المصدر الذي اقتبست منه المنصات الأخرى هذه الفكرة لاحقًا.
- وحدتا `Supervisor` و`DynamicSupervisor` في Elixir، المبنيتان على OTP.
- إشراف الممثلين في Akka (وApache Pekko)، حيث يقرر ممثل أب إن كان ابن مخفق يستأنف، أو يُعاد تشغيله، أو يتوقف.
- تعبّر اعتماديات وحدات systemd مع `Restart=` و`StartLimitBurst=` و`StartLimitIntervalSec=` عن نسخة مسطحة على مستوى نظام التشغيل من السياسة نفسها.
- يعيد Kubernetes تشغيل الحاويات المخفقة بتراجع أسي (`CrashLoopBackOff`)، فيعمل المشرف الأبعد لشجرة عمليات.

## أنماط ذات صلة

- [دعه ينهار](../دعه-ينهار/): الفلسفة التي تجعلها أشجار المشرفين آمنة؛ العمال ينهارون، والمشرفون يستعيدون.
- [مؤقت المراقبة](../مؤقت-المراقبة/): يلتقط المكوّنات التي تعلق دون انهيار، وهو ما لن يلاحظه أبدًا مشرف يراقب حالات الخروج.
- [نموذج الممثلين](../نموذج-الممثلين/): نموذج التزامن الذي تكون فيه تسلسلات الإشراف الهرمية أكثر طبيعية.
- [الحاجز المانع](../الحاجز-المانع/): يعزل الموارد فلا يستطيع إخفاق واحد تجويع غيره؛ والأشجار الفرعية صورة بنيوية من حواجز العزل.
- [الجدولة والوكيل والمشرف](../الجدولة-والوكيل-والمشرف/): نمط سحابي يشرف على خطوات سير عمل موزع، لا على عمليات طويلة العمر.
- [مراقبة نقطة نهاية الصحة](../مراقبة-نقطة-نهاية-الصحة/): الرؤية الخارجية لكون جذر الشجرة حيًا ومفيدًا.
- [الفشل السريع](../الفشل-السريع/): ينبغي أن يخفق العمال سريعًا وبصخب حتى يستطيع المشرف التصرف.

## المراجع وقراءات إضافية

- Joe Armstrong، *Making reliable distributed systems in the presence of software errors*، أطروحة دكتوراه، Royal Institute of Technology (KTH)، ستوكهولم، 2003. الوصف التأسيسي لأشجار الإشراف. <https://erlang.org/download/armstrong_thesis_2003.pdf>
- Joe Armstrong، *Programming Erlang: Software for a Concurrent World*، الطبعة الثانية، Pragmatic Bookshelf، 2013. <https://pragprog.com/titles/jaerlang2/programming-erlang-2nd-edition/>
- توثيق Erlang/OTP، «Supervisor Behaviour»، OTP Design Principles. <https://www.erlang.org/doc/system/sup_princ.html>
- توثيق Erlang/OTP، المرجع لوحدة `supervisor`. <https://www.erlang.org/doc/apps/stdlib/supervisor.html>
- توثيق Elixir، «Supervisor». <https://hexdocs.pm/elixir/Supervisor.html>
- توثيق Akka، «Fault Tolerance». <https://doc.akka.io/libraries/akka-core/current/typed/fault-tolerance.html>
- Fred Hebert، *Learn You Some Erlang for Great Good!*، No Starch Press، 2013، فصل «Who Supervises The Supervisors?». <https://learnyousomeerlang.com/supervisors>
- Fred Hebert، «The Zen of Erlang»، 2016. <https://ferd.ca/the-zen-of-erlang.html>
