---
title: المبادر
slug: المبادر
category: concurrency
kind: pattern
summary: ابدأ عمليات الإدخال والإخراج لاتزامنيًا، ودع نظام التشغيل أو بيئة التشغيل تؤديها، ووزّع معالج إتمام بالنتيجة حين تنتهي كلٌّ منها.
aliases:
  - المبادِر
  - التوزيع القائم على الإتمام
  - Proactor
  - Completion-based dispatching
tags:
  - posa2
  - asynchronous-io
  - event-handling
  - networking
related:
  - المفاعل
  - رمز-الإكمال-غير-المتزامن
  - المستقبِل-والموصِّل
  - حلقة-الأحداث
  - الكائن-النشط
  - نصف-متزامن-نصف-غير-متزامن
  - القائد-الأتباع
  - المستقبل-والوعد
---
# المبادر

## ملخص

يهيكل المبادِر برنامجًا موجهًا بالأحداث حول *إتمام* العمليات اللاتزامنية بدلًا من *جاهزيتها*. يبدأ التطبيق قراءة، أو كتابة، أو قبولًا، أو اتصالًا، ويسلّم مخزنًا مؤقتًا ومعالج إتمام، ويمضي. ويؤدي شيء آخر (النواة، أو مشغّل، أو مجمّع خيوط لبيئة التشغيل) الإدخال والإخراج الفعلي، ويضع حدث إتمام في الطابور حين ينتهي، ويستدعي موزّع المعالج بالنتيجة.

## أسماء أخرى

التوزيع القائم على الإتمام (Completion-based dispatching). ويقول من يعرفون Windows كثيرًا «نموذج IOCP»، نسبةً إلى منافذ إتمام الإدخال والإخراج، التي تنفذ النمط في نظام التشغيل.

## الغرض

السماح لبرنامج بخدمة عمليات إدخال وإخراج متزامنة كثيرة بخيوط قليلة بفصل ثلاثة اهتمامات: بدء العمليات طويلة الأمد، وأداؤها، ومعالجة نتائجها. ولا يُحجب التطبيق أبدًا على الإدخال والإخراج، ولا يضطر أبدًا لأداء الإدخال والإخراج بنفسه بعد إبلاغه بأن مقبضًا جاهز.

## المشكلة

تخيّل عملًا ليليًا في شركة مدفوعات يستورد ملفات الفواتير من الشركاء الإقليميين. تُسقط كل منطقة ملف CSV كبيرًا على وحدة تخزين مشتركة، ويجب أن يحلل المستورد كل سطر، ويجمع المبالغ، ويعلّم الصفوف المشوهة. بعض الملفات بضعة كيلوبايتات؛ والأوروبي عدة جيجابايتات على نقطة تركيب شبكية بطيئة.

يقرأ الإصدار الأول كل ملف تزامنيًا، واحدًا تلو الآخر. إنه بسيط وبطيء بشكل مريع: يبقى المعالج خاملًا بينما يعمل القرص والشبكة، وتؤخر نقطة تركيب بطيئة واحدة كل منطقة أخرى. ويبدأ الإصدار الثاني خيطًا لكل ملف. يساعد ذلك، حتى يتكاثر الشركاء، ويرتفع عدد الخيوط إلى المئات، وتحتاج المجاميع وقوائم الأخطاء المشتركة أقفالًا لم يختبرها أحد كما ينبغي.

[المفاعل](../المفاعل/) هو الخطوة التالية المعتادة للمقابس: انتظر حتى يصبح مقبض *جاهزًا*، ثم اقرأ منه دون حجب. ولا تلائم الملفات العادية ذلك النموذج. فأنظمة التشغيل عادةً تبلّغ الملف العادي قابلًا للقراءة دائمًا، فلا يخبرك فحص الجاهزية بشيء وتظل القراءة محجوبة على القرص. ما يريده المستورد فعلًا أن يقول «اقرأ الـ64 KiB التالية من هذا الملف إلى هذا المخزن المؤقت وأخبرني حين تنتهي»، ثم يمضي في تحليل القطعة التي وصلت للتو. هذا [الإدخال والإخراج اللاتزامني](https://en.wikipedia.org/wiki/Asynchronous_I/O)، والمبادِر هو البنية لبناء تطبيق فوقه.

## السياق والقوى المؤثرة

- **يهيمن الإدخال والإخراج على وقت التشغيل.** يقضي البرنامج معظم وقته منتظرًا الأقراص، أو الشبكات، أو الأجهزة، لا حاسبًا.
- **الخيوط ليست مجانية.** يكلف كل خيط ذاكرة لمكدسه، ووقت مجدول، وعبء [تبديل السياق](https://en.wikipedia.org/wiki/Context_switch)، والحالة المشتركة بين الخيوط تحتاج قفلًا.
- **الجاهزية ليست متاحة أو ذات معنى دائمًا.** تقدم الملفات العادية، وبعض الأجهزة، وبعض المنصات إشعار الإتمام لكن لا إشعار جاهزية مفيدًا.
- **قد تؤدي المنصة العمل أصلًا.** تستطيع منافذ إتمام الإدخال والإخراج في Windows، وio_uring في Linux، ومجمّعات خيوط بيئات التشغيل أداء العمليات نيابةً عنك وتبليغ النتائج.
- **ينبغي أن يبقى منطق التطبيق تسلسليًا حيث أمكن.** التحليل، والتحقق، ومسك الدفاتر أسهل كتابةً حين لا يعمل إلا معالج واحد في كل مرة.
- **التحكم المعكوس صعب القراءة.** تقسيم مهمة منطقية واحدة إلى سلسلة معالجات إتمام يبعثر حالتها ويجعل الأخطاء والإلغاء محرجة.

## الحل

قسّم كل مهمة مقيدة بالإدخال والإخراج إلى *بدء* و*إتمام*. يبدأ التطبيق عملية لاتزامنية، ممررًا كل ما تحتاجه العملية (المقبض، والمخزن المؤقت، والإزاحة) ومعالج إتمام. ويؤدي معالج العمليات اللاتزامنية العملية باستقلال عن خيط التطبيق. وحين تنتهي، يضع حدث إتمام (النتيجة، والخطأ، والبايتات المنقولة، والمعالج أو رمزًا يعرّفه) في طابور الإتمام. ويأخذ المبادِر الأحداث من ذلك الطابور ويوزع كلًّا منها على معالجه. وعادةً تبدأ المعالجات العملية التالية قبل أن تعود، ما يبقي خط الأنابيب ممتلئًا.

المشاركون:

- **المقبض**: الملف، أو المقبس، أو الجهاز الذي تعمل عليه العملية.
- **العملية اللاتزامنية**: قراءة، أو كتابة، أو قبول، أو اتصال يعمل دون حجب المستدعي.
- **معالج العمليات اللاتزامنية**: الوكيل الذي يؤدي العمليات، عادةً النواة أو مجمّع خيوط لبيئة التشغيل.
- **معالج الإتمام**: شيفرة التطبيق التي تعالج نتيجة عملية واحدة وكثيرًا ما تبدأ التالية.
- **طابور أحداث الإتمام**: حيث تنتظر العمليات المنتهية توزيعها.
- **المبادِر** (موزّع الإتمام): يشغّل الحلقة التي تأخذ أحداث الإتمام وتستدعي معالجاتها.
- **البادئ**: شيفرة التطبيق التي تبدأ العمليات. وكثيرًا ما يكون معالج الإتمام بادئًا أيضًا.

الفرق الأساسي عن المفاعل لحظة حصول التطبيق على التحكم. يستدعيك المفاعل حين *تستطيع* أداء الإدخال والإخراج دون حجب، ثم تؤديه أنت. ويستدعيك المبادِر حين *يكون قد أُدّي* الإدخال والإخراج، فلا تفعل إلا معالجة النتيجة. و[حلقة الأحداث](../حلقة-الأحداث/) في بيئة تشغيل JavaScript هي آلية التوزيع العامة التي يمكن أن يعمل عليها أيٌّ من النمطين.

## البنية

```mermaid
sequenceDiagram
    participant App as Initiator / Handler
    participant Proc as Async Operation Processor
    participant Q as Completion Queue
    participant P as Proactor
    App->>Proc: read(handle, buffer, offset, handler)
    Note over App: returns immediately
    Proc->>Proc: performs I/O in the background
    Proc->>Q: enqueue completion (bytes, error, handler)
    P->>Q: dequeue next completion
    P->>App: handler(result)
    App->>Proc: read(next offset, handler)
```

يبدأ البادئ عملية ويعود فورًا. ويؤدي المعالج العمل في وقته. وحين تجهز النتيجة تهبط في طابور الإتمام، وتلتقطها حلقة المبادِر وتستدعي المعالج على خيط التطبيق. ويعالج المعالج النتيجة ويبدأ عادةً العملية التالية، فيكون للمستورد دائمًا قراءة واحدة جارية لكل ملف بينما يحلل القطعة التي لديه.

## مثال

يتصرف Node.js أصلًا كمبادِر لاستدعاءات نظام الملفات: يسلّم `fs.read` العمل إلى مجمّع خيوط [libuv](https://en.wikipedia.org/wiki/Libuv) ويستدعي استدعاءك الراجع حين تكتمل القراءة. ويجعل المثال أدناه الأدوار صريحة، بطابور إتمام وموزع خاصين به، حتى ترى كل مشارك وتضيف القياس أو قواعد الترتيب في نقطة واحدة. والمجال هو مستورد الفواتير من المشكلة.

```typescript
import { open, read, close } from "node:fs";

type OperationResult<T> = { ok: true; value: T } | { ok: false; error: Error };
type CompletionHandler<T> = (result: OperationResult<T>) => void;

// The completion dispatcher: one loop, one handler at a time.
export class Proactor {
  private readonly completions: Array<() => void> = [];
  private outstanding = 0;
  private wake: (() => void) | null = null;

  operationStarted(): void {
    this.outstanding++;
  }

  // Called by the asynchronous operation processor when an operation finishes.
  complete<T>(handler: CompletionHandler<T>, result: OperationResult<T>): void {
    this.outstanding--;
    this.completions.push(() => handler(result));
    this.wake?.();
    this.wake = null;
  }

  async run(): Promise<void> {
    while (this.outstanding > 0 || this.completions.length > 0) {
      const dispatch = this.completions.shift();
      if (!dispatch) {
        await new Promise<void>((resolve) => (this.wake = resolve));
        continue;
      }
      try {
        dispatch();
      } catch (error) {
        console.error("completion handler failed", error);
      }
    }
  }
}

export interface ReadCompletion {
  bytesRead: number;
  buffer: Buffer;
}

// Wraps the handle; every method initiates an operation and returns immediately.
export class AsyncFile {
  private constructor(private readonly fd: number, private readonly proactor: Proactor) {}

  static open(path: string, proactor: Proactor, handler: CompletionHandler<AsyncFile>): void {
    proactor.operationStarted();
    open(path, "r", (error, fd) =>
      proactor.complete(handler, error ? { ok: false, error } : { ok: true, value: new AsyncFile(fd, proactor) }),
    );
  }

  read(buffer: Buffer, position: number, handler: CompletionHandler<ReadCompletion>): void {
    this.proactor.operationStarted();
    read(this.fd, buffer, 0, buffer.length, position, (error, bytesRead) =>
      this.proactor.complete(handler, error ? { ok: false, error } : { ok: true, value: { bytesRead, buffer } }),
    );
  }

  close(handler: CompletionHandler<void>): void {
    this.proactor.operationStarted();
    close(this.fd, (error) => this.proactor.complete(handler, error ? { ok: false, error } : { ok: true, value: undefined }));
  }
}
```

المستورد مجموعة معالجات إتمام تتشارك حالة كائن واحد. يعالج كل معالج نتيجة ويبدأ الخطوة التالية:

```typescript
export interface ImportSummary {
  path: string;
  invoices: number;
  totalCents: number;
  rejectedLines: number[];
  error?: string;
}

export class InvoiceFileImport {
  private file: AsyncFile | null = null;
  private position = 0;
  private lineNumber = 0;
  private carry = "";
  private readonly decoder = new TextDecoder("utf-8");
  private readonly buffer = Buffer.alloc(64 * 1024);
  private readonly summary: ImportSummary;

  constructor(
    path: string,
    private readonly proactor: Proactor,
    private readonly onDone: (summary: ImportSummary) => void,
  ) {
    this.summary = { path, invoices: 0, totalCents: 0, rejectedLines: [] };
  }

  start(): void {
    AsyncFile.open(this.summary.path, this.proactor, this.opened);
  }

  private readonly opened: CompletionHandler<AsyncFile> = (result) => {
    if (!result.ok) return this.finish(result.error);
    this.file = result.value;
    this.file.read(this.buffer, this.position, this.chunkRead);
  };

  private readonly chunkRead: CompletionHandler<ReadCompletion> = (result) => {
    if (!result.ok) return this.finish(result.error);
    const { bytesRead, buffer } = result.value;
    if (bytesRead === 0) {
      this.consume(this.decoder.decode() + "\n"); // flush the last partial line
      return this.finish();
    }
    this.position += bytesRead;
    // Decode before the next read reuses the buffer.
    this.consume(this.decoder.decode(buffer.subarray(0, bytesRead), { stream: true }));
    this.file?.read(this.buffer, this.position, this.chunkRead);
  };

  private consume(text: string): void {
    const lines = (this.carry + text).split("\n");
    this.carry = lines.pop() ?? "";
    for (const line of lines) {
      this.lineNumber++;
      if (this.lineNumber === 1 || line.trim() === "") continue; // header or blank
      const [invoiceId, customerId, amount] = line.split(",");
      const cents = Number(amount);
      if (!invoiceId || !customerId || !Number.isInteger(cents)) {
        this.summary.rejectedLines.push(this.lineNumber);
        continue;
      }
      this.summary.invoices++;
      this.summary.totalCents += cents;
    }
  }

  private finish(error?: Error): void {
    if (error) this.summary.error = error.message;
    const report = () => this.onDone(this.summary);
    if (this.file) this.file.close(report);
    else report();
  }
}
```

يبدأ الاستخدام استيرادًا واحدًا لكل ملف إقليمي ثم يشغّل الموزع حتى تكتمل كل عملية:

```typescript
const proactor = new Proactor();
const files = ["inbox/invoices-eu.csv", "inbox/invoices-us.csv", "inbox/invoices-apac.csv"];

for (const path of files) {
  new InvoiceFileImport(path, proactor, (summary) => {
    const status = summary.error ? `failed: ${summary.error}` : "ok";
    console.log(`${summary.path}: ${summary.invoices} invoices, ${summary.totalCents} cents, ${status}`);
  }).start();
}

await proactor.run();
```

تُقرأ ثلاثة ملفات إقليمية بالتزامن، ويؤدي القرص والشبكة عملهما بالتوازي، ومع ذلك يعمل كل سطر من شيفرة التحليل على خيط واحد، معالج واحد في كل مرة، بلا أقفال. وينتهي الملف الصغير أولًا؛ ويبقي الكبير قراءة واحدة بحجم 64 KiB جارية حتى ينتهي. ولاحظ أيضًا أن المعالج يفك ترميز المخزن المؤقت قبل بدء القراءة التالية. فبينما تكون عملية جارية، يخص مخزنها المؤقت معالج العمليات، ولمسه سباق بيانات.

## متى تستخدمه

- حين يكون البرنامج مقيدًا بالإدخال والإخراج ويجب أن يعالج عمليات متزامنة كثيرة (ملفات، ومقابس، وأجهزة) بعدد صغير ثابت من الخيوط.
- حين تقدم المنصة إدخالًا وإخراجًا فعالًا قائمًا على الإتمام، مثل منافذ إتمام الإدخال والإخراج في Windows، أو io_uring في Linux، أو بيئة تشغيل تؤدي الإدخال والإخراج على مجمّع خلفي.
- حين تحتاج وصولًا لاتزامنيًا إلى الملفات العادية، حيث لا معنى لإشعار الجاهزية.
- حين تريد أن يعمل منطق التطبيق نفسه أحادي الخيط، أو على مجمّع صغير، بينما يتقدم الإدخال والإخراج بالتوازي.
- حين تبني إطار شبكات محمولًا ينبغي أن يستخدم أسرع آلية أصيلة على كل نظام تشغيل.

## متى لا تستخدمه

- حين يكون عبء العمل مقيدًا بالمعالج. فالإدخال والإخراج اللاتزامني لا يسرّع الحساب؛ استخدم [مجمّع الخيوط](../مجمّع-الخيوط/) أو [التفرع والضم](../التفرع-والضم/) بدلًا من ذلك.
- حين تكون حفنة اتصالات أو ملفات، تخدمها شيفرة حاجبة مباشرة ببضعة خيوط، سريعة بما يكفي. فالنسخة الحاجبة أسهل بكثير قراءةً وتصحيحًا.
- حين لا تقدم المنصة إلا إشعار الجاهزية للمقابض التي تهمك وستضيف محاكاة الإتمام طبقة بلا فائدة. فـ[المفاعل](../المفاعل/) أبسط هناك.
- حين تعطيك لغتك أصلًا `async`/`await` فوق بيئة تشغيل قائمة على الإتمام. ابنِ على بيئة التشغيل بدلًا من كتابة موزعك؛ ويبقى النمط مفيدًا نموذجًا ذهنيًا.
- حين يجب أن تكون العمليات مرتبة بصرامة ومقترنة بإحكام. فربطها بالسلاسل عبر معالجات الإتمام لا يكسب كثيرًا على الشيفرة التسلسلية.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تزامن عالٍ بخيوط قليلة، فذاكرة أقل وتبديلات سياق أقل | تدفق التحكم معكوس ومقسّم عبر المعالجات، وهذا أصعب قراءةً وتصحيحًا |
| يستطيع منطق التطبيق العمل أحادي الخيط وبلا أقفال | يجب أن تبقى المخازن المؤقتة والمعالجات حية ودون مساس حتى تكتمل العملية |
| يعمل للملفات العادية والأجهزة حيث لا معنى للجاهزية | الإلغاء والمهل محرجة: قد تكتمل عملية جارية بعد أن تخليت عنها |
| يفصل آلية التزامن عن شيفرة التطبيق | يتفاوت دعم أنظمة التشغيل، والمحاكاة فوق واجهات الجاهزية البرمجية تكلف أداءً |
| الموزع الواحد نقطة طبيعية للمقاييس، والترتيب، والأولويات | يؤخر معالج بطيء كل إتمام آخر خلفه |

التوتر المحوري بين الإنتاجية والقابلية للفهم. يعتصر المبادِر أقصى ما في العتاد بعدم الانتظار أبدًا، لكنه يدفع الثمن بتحويل إجراء مستقيم إلى آلة حالة منتشرة عبر الاستدعاءات الراجعة. وتحل معظم الشيفرة الحديثة هذا بإبقاء المبادِر في قاع المكدس وتقديمه صعودًا [المستقبل والوعد](../المستقبل-والوعد/) أو `async`/`await`، ما يعيد شيفرة تبدو تسلسلية بينما تظل بيئة التشغيل توزع الإتمامات. اكتب معالجات إتمام صريحة فقط حيث تحتاج التحكم: في الأطر، والمشغّلات، والمسارات الساخنة.

## ملاحظات التنفيذ

- **امتلك المخازن المؤقتة بعناية.** يجب ألا يُقرأ المخزن المؤقت الممرر إلى عملية لاتزامنية، أو يُكتب، أو يُحرر، أو يُعاد استخدامه حتى يصل الإتمام. خصّص لكل عملية، أو أعد استخدام واحد فقط بعد أن ينتهي معالج إتمامه منه، كما يفعل المثال.
- **عرّف الإتمامات برخص.** يجب أن يقود حدث الإتمام إلى المعالج والحالة الصحيحين. ويصف نمط [رمز الإكمال غير المتزامن](../رمز-الإكمال-غير-المتزامن/) الكيفية: يمرر البادئ قيمة معتمة يُرجعها المعالج دون مساس.
- **أبقِ المعالجات قصيرة.** يشغّل الموزع معالجًا واحدًا في كل مرة. انقل الحساب الثقيل إلى مجمّع عمال، وانشر نتيجته عائدًا إتمامًا آخر. ويصف [نصف متزامن/نصف غير متزامن](../نصف-متزامن-نصف-غير-متزامن/) ذلك التقسيم.
- **قرّر نموذج الخيوط.** خيط واحد يشغّل الموزع يعطيك معالجات بلا أقفال. وعدة خيوط تسحب من منفذ الإتمام نفسه تتوسع أفضل على الآلات متعددة الأنوية، لكن المعالجات تحتاج حينها مزامنة، ويصبح [القائد/الأتباع](../القائد-الأتباع/) ذا صلة.
- **خطّط للإلغاء.** قد تكتمل عملية ملغاة مع ذلك، بخطأ أو ببيانات. ويجب أن تتعامل المعالجات مع الوصول بعد أن يتخلى مالكها.
- **المحاكاة شائعة.** تقدم مكتبات مثل libuv وBoost.Asio واجهة بأسلوب المبادِر في كل مكان، مستخدمةً منافذ الإتمام على Windows وواجهات الجاهزية البرمجية مع عمل داخلي تحتها على الأنظمة الأخرى.
- **اختبر بمعالج زائف.** إن كان معالج العمليات واجهة، تستطيع الاختبارات إتمام العمليات بأي ترتيب، بما في ذلك خارج الترتيب ومع الأخطاء، دون لمس قرص حقيقي.

## استخدامات معروفة

- منافذ إتمام الإدخال والإخراج في Windows: النواة معالج العمليات اللاتزامنية ومنفذ الإتمام الطابور الذي تسحب منه الخيوط.
- io_uring في Linux: تقدم التطبيقات العمليات إلى حلقة تقديم وتحصد النتائج من حلقة إتمام.
- يقدم Boost.Asio و`ACE_Proactor` في إطار ACE النمط لبرامج C++ عبر المنصات.
- يأخذ `AsynchronousSocketChannel` و`AsynchronousFileChannel` في NIO.2 بـJava `CompletionHandler` يُستدعى حين تكتمل عملية.
- يشغّل libuv، المكتبة تحت Node.js، عمليات نظام الملفات على مجمّع خيوط ويبلّغ الإتمامات لحلقة الأحداث؛ وعلى Windows يستخدم منافذ الإتمام للمقابس أيضًا.

## أنماط ذات صلة

- [المفاعل](../المفاعل/): الشقيق القائم على الجاهزية؛ يخبرك متى تستطيع أداء الإدخال والإخراج، بينما يخبرك المبادِر متى أُدّي.
- [رمز الإكمال غير المتزامن](../رمز-الإكمال-غير-المتزامن/): كيف يجد الإتمام طريقه عائدًا إلى المعالج والحالة الصحيحين.
- [المستقبِل والموصِّل](../المستقبِل-والموصِّل/): ينشئ الاتصالات ومعالجات الخدمات، كثيرًا فوق مبادِر.
- [حلقة الأحداث](../حلقة-الأحداث/): حلقة التوزيع العامة التي يُعد موزّع إتمام المبادِر نسخة منها.
- [الكائن النشط](../الكائن-النشط/): يفصل أيضًا الاستدعاء عن التنفيذ، لكن لاستدعاءات طرق عشوائية على خيط مخصص لا للإدخال والإخراج.
- [نصف متزامن/نصف غير متزامن](../نصف-متزامن-نصف-غير-متزامن/): يقرن طبقة إدخال وإخراج لاتزامنية كالمبادِر بخيوط عمال تزامنية.
- [القائد/الأتباع](../القائد-الأتباع/): طريقة لتتيح لعدة خيوط تشارك مصدر إتمام واحد بكفاءة.
- [المستقبل والوعد](../المستقبل-والوعد/): التجريد الأعلى مستوى الذي تضعه معظم اللغات فوق معالجات الإتمام.

## المراجع وقراءات إضافية

- Douglas C. Schmidt وMichael Stal وHans Rohnert وFrank Buschmann، *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*، Wiley، 2000. المدخل المرجعي للمبادِر في الفهرس. <https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/>
- Irfan Pyarali وTim Harrison وDouglas C. Schmidt وThomas D. Jordan، «Proactor: An Object Behavioral Pattern for Demultiplexing and Dispatching Handlers for Asynchronous Events»، مؤتمر Pattern Languages of Programming الرابع (PLoP)، 1997. <https://www.dre.vanderbilt.edu/~schmidt/PDF/proactor.pdf>
- Microsoft، «I/O Completion Ports»، توثيق Win32. <https://learn.microsoft.com/en-us/windows/win32/fileio/i-o-completion-ports>
- Linux man-pages، «io_uring(7)». <https://man7.org/linux/man-pages/man7/io_uring.7.html>
- توثيق libuv، «Design overview». <https://docs.libuv.org/en/v1.x/design.html>
- توثيق Boost.Asio، «The Proactor Design Pattern: Concurrency Without Threads». <https://www.boost.org/doc/libs/release/doc/html/boost_asio/overview/core/async.html>
- Oracle، Java SE API، «CompletionHandler». <https://docs.oracle.com/javase/8/docs/api/java/nio/channels/CompletionHandler.html>
- ويكيبيديا، «Proactor pattern». <https://en.wikipedia.org/wiki/Proactor_pattern>
