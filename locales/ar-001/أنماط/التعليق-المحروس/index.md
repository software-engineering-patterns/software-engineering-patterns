---
title: التعليق المحروس
slug: التعليق-المحروس
category: concurrency
kind: pattern
summary: المستدعي الذي يحتاج تحقق شرط مسبق يتعلّق حتى يجعله طرف آخر صحيحًا، ثم يعيد فحصه ويتابع، بدلًا من الإخفاق أو الدوران.
aliases:
  - التعليق المحروس
  - الانتظار المحروس
  - الطريقة المحروسة
  - Guarded Suspension
  - Guarded Wait
  - Guarded Method
tags:
  - concurrency
  - state-dependence
  - condition-variable
  - synchronization
related:
  - التراجع-الفوري
  - كائن-المراقب
  - المنتج-والمستهلك
  - المستقبل-والوعد
  - المهلة
  - المستهلك-بالاستطلاع
  - مراقبة-الحالة
  - الطلب-والرد-غير-المتزامن
---
# التعليق المحروس

## ملخص

يجعل التعليق المحروس طريقة تنتظر شرطها المسبق. تفحص الطريقة شرط حارس؛ وإن كان الحارس خاطئًا، يُعلَّق المستدعي (لا دوران، ولا إخفاق) حتى يغيّر نشاط آخر الحالة ويرسل إشعارًا. ويفحص المستدعي المستيقظ الحارس مجددًا ولا يتابع إلا حين يتحقق. إنه النمط خلف كل طابور حاجب، وكل متغير شرط، وكل استدعاء «انتظر حتى الجاهزية» استخدمته.

## أسماء أخرى

الانتظار المحروس (Guarded Wait)، والطريقة المحروسة (Guarded Method). ويناقشه كتاب *Concurrent Programming in Java* لـDoug Lea تحت الطرق المحروسة والانتظارات المحروسة. والآلية الكامنة [متغير شرط](https://en.wikipedia.org/wiki/Condition_variable)، كما يوفره [المراقب](https://en.wikipedia.org/wiki/Monitor_(synchronization)).

## الغرض

السماح لعملية لا تستطيع المتابعة في الحالة الحالية بالانتظار بكفاءة حتى تتغير الحالة، مع ضمان ألا تتابع إلا حين يكون شرطها المسبق صحيحًا فعلًا لحظة تصرفها.

## المشكلة

تقدم صفحة دفع دفعة بطاقة. ويؤكد مزوّد المدفوعات معظم الدفعات لاتزامنيًا: يتلقى خادمك خطاف ويب «مُصرّح» أو «مرفوض» بعد ثانية أو اثنتين من طلب الخصم. ويريد فريق المنتج أن ينتظر طلب الدفع لفترة وجيزة الحالة النهائية، حتى يرى معظم العملاء «تأكد الدفع» في الشاشة التالية بدلًا من «نعالج دفعتك».

يستطلع التنفيذ الأول: كل 200 ملي ثانية، اقرأ الحالة من خريطة، وعُد إن كانت نهائية. يعمل ذلك، لكن كل دفع منتظر يحرق استدعاءات مؤقتات راجعة وقراءات قاعدة بيانات، وتكون الاستجابة أبطأ بما يصل إلى 200 ملي ثانية مما ينبغي، وفي يوم مزدحم تدور آلاف الحلقات على بيانات غير متغيرة. هذا [انتظار مشغول](https://en.wikipedia.org/wiki/Busy_waiting) بنوم فيه.

يخزن التنفيذ الثاني استدعاءً راجعًا واحدًا لكل دفعة ويستدعيه من خطاف الويب. والآن يكتب تبويبا متصفح ينتظران الدفعة نفسها فوق استدعاء بعضهما الراجع، ويضيع خطاف ويب يصل قبل أن يبدأ الطلب الانتظار، ولا أحد يعالج حالة عدم وصول خطاف الويب أبدًا.

ما تريده طريقة نظيفة لقول «علّقني حتى تصبح حالة هذه الدفعة نهائية، أو حتى تمر 10 ثوانٍ»، مع قدرة معالج خطاف الويب على قول «تغيّر شيء، ينبغي أن ينظر المنتظرون مجددًا».

## السياق والقوى المؤثرة

- **يعتمد الشرط المسبق على طرف آخر.** سيغيّر خيط، أو طلب، أو حدث آخر الحالة في النهاية؛ ولا يستطيع المستدعي المنتظر جعله صحيحًا بنفسه.
- **الإخفاق الفوري غير مفيد.** يُتوقع أن تتغير الحالة قريبًا، ويحتاج المستدعي النتيجة. (إن لم تكن لازمة، انظر [التراجع الفوري](../التراجع-الفوري/).)
- **الدوران يهدر الموارد** ويضيف تأخيرًا يساوي فترة الاستطلاع.
- **الاستيقاظات ليست ضمانات.** يعني الإشعار «تغيرت الحالة»، لا «شرطك الآن صحيح». فربما استهلك منتظر آخر التغيير أولًا، وتنتج بعض المنصات [استيقاظات زائفة](https://en.wikipedia.org/wiki/Spurious_wakeup).
- **الانتظار إلى الأبد علة.** يحتاج كل انتظار حدًا: مهلة، أو إشارة إلغاء، أو كليهما.
- **يجب أن يكون الفحص والفعل ذريين.** إن مر وقت بين «الحارس صحيح» و«أتصرف بناءً عليه»، قد يصبح الحارس خاطئًا مجددًا.

## الحل

غلّف الطرق المعتمدة على الحالة في حلقة حارس مربوطة بشرط تُشير إليه طرق أخرى:

1. خذ وصولًا حصريًا إلى الحالة (قفل في الشيفرة ذات الخيوط؛ وفي JavaScript، قسم شيفرة تزامني).
2. **ما دام** الحارس خاطئًا، علّق على الشرط. يحرر التعليق القفل حتى يستطيع آخرون تغيير الحالة.
3. حين تستيقظ، أعد تقييم الحارس. وعُد في الحلقة إن كان لا يزال خاطئًا.
4. والحارس صحيح والوصول الحصري لا يزال محمولًا، أدِّ الفعل.
5. كل طريقة تغيّر الحالة بطريقة قد تجعل حارسًا صحيحًا تُشعر منتظري الشرط.

المشاركون:

- **الكائن المحروس**: يحمل الحالة المشتركة والطرق التي تنتظر عليها.
- **الحارس**: مسند على الحالة («حالة الدفعة نهائية»، «الطابور غير فارغ»).
- **الشرط**: مجموعة الانتظار حيث يركن المستدعون المعلّقون حتى يُشعَروا.
- **طرق تغيير الحالة**: تحدّث الحالة وتُشعر المنتظرين.

أهم تفصيل منفرد كلمة *ما دام* في الخطوة 2. استخدام *إن* بدلًا منها (افحص مرة، وانتظر مرة، ثم تصرف) هو علة التعليق المحروس الكلاسيكية، لأن المستدعي المستيقظ قد يجد الحارس خاطئًا مجددًا.

## البنية

```mermaid
sequenceDiagram
    participant C as Checkout request
    participant B as Payment status board
    participant W as Webhook handler
    C->>B: waitForFinal(pay_123, 10 s)
    B->>B: guard: status final? no
    Note over C,B: caller suspended, no polling
    W->>B: update(pay_123, pending_3ds)
    B-->>C: notify
    C->>B: re-check guard: still not final
    Note over C,B: suspended again
    W->>B: update(pay_123, authorized)
    B-->>C: notify
    C->>B: re-check guard: final
    B-->>C: return authorized
```

يتعلّق طلب الدفع دون استهلاك شيء سوى الذاكرة. ويغيّر خطاف الويب الأول الحالة لكن ليس إلى قيمة نهائية، فيعيد المستدعي المستيقظ الفحص ويتعلّق مجددًا. ويجعل خطاف الويب الثاني الحارس صحيحًا فيتابع المستدعي. ولو لم يصل أي خطاف ويب خلال 10 ثوانٍ، لانتهى الانتظار بمهلة بدلًا من ذلك.

## مثال

توفر فئة شرط صغيرة حلقة الحارس. تشغّل طريقتها `when` الفعل تزامنيًا في الدورة نفسها لفحص الحارس النهائي، وهذا ما يجعل الفحص والفعل ذريين على حلقة أحداث أحادية الخيط.

```typescript
export class GuardTimeoutError extends Error {
  constructor(timeoutMs: number) {
    super(`guard not satisfied within ${timeoutMs} ms`);
    this.name = "GuardTimeoutError";
  }
}

export interface WaitOptions {
  timeoutMs: number;
  signal?: AbortSignal;
}

export class AsyncCondition {
  private readonly waiters = new Set<() => void>();

  /** Suspend until guard() is true, then run action() in the same synchronous step. */
  async when<T>(guard: () => boolean, action: () => T, options: WaitOptions): Promise<T> {
    const deadline = Date.now() + options.timeoutMs;
    while (!guard()) {
      options.signal?.throwIfAborted();
      const remaining = deadline - Date.now();
      if (remaining <= 0) throw new GuardTimeoutError(options.timeoutMs);
      await this.nextNotification(remaining, options.signal);
    }
    return action();
  }

  notifyAll(): void {
    const waking = [...this.waiters];
    this.waiters.clear();
    for (const wake of waking) wake();
  }

  private nextNotification(timeoutMs: number, signal?: AbortSignal): Promise<void> {
    return new Promise<void>((resolve) => {
      const wake = (): void => {
        clearTimeout(timer);
        signal?.removeEventListener("abort", wake);
        this.waiters.delete(wake);
        resolve();
      };
      const timer = setTimeout(wake, timeoutMs);
      signal?.addEventListener("abort", wake, { once: true });
      this.waiters.add(wake);
    });
  }
}
```

تستخدم لوحة حالة المدفوعات شرطًا واحدًا لكل الدفعات. تحدّث خطافات الويب الحالة وتُشعر؛ وتنتظر طلبات الدفع بحد وإشارة إلغاء من الطلب الوارد، فيوقف العميل الذي يغلق التبويب الانتظار.

```typescript
type PaymentStatus = "created" | "pending_3ds" | "authorized" | "declined" | "failed";
const FINAL: ReadonlySet<PaymentStatus> = new Set(["authorized", "declined", "failed"]);

export class PaymentStatusBoard {
  private readonly statuses = new Map<string, PaymentStatus>();
  private readonly changed = new AsyncCondition();

  update(paymentId: string, status: PaymentStatus): void {
    const previous = this.statuses.get(paymentId);
    if (previous && FINAL.has(previous)) return; // final states never regress
    this.statuses.set(paymentId, status);
    this.changed.notifyAll();
  }

  async waitForFinal(paymentId: string, options: WaitOptions): Promise<PaymentStatus> {
    return this.changed.when(
      () => FINAL.has(this.statuses.get(paymentId) ?? "created"),
      () => this.statuses.get(paymentId)!,
      options,
    );
  }
}

const board = new PaymentStatusBoard();

// Webhook handler: change state, notify.
export function onPaymentWebhook(event: { paymentId: string; status: PaymentStatus }): void {
  board.update(event.paymentId, event.status);
}

// Checkout handler: wait up to 10 s, then fall back to a "processing" page.
export async function confirmCheckout(paymentId: string, request: { signal: AbortSignal }) {
  try {
    const status = await board.waitForFinal(paymentId, { timeoutMs: 10_000, signal: request.signal });
    return status === "authorized"
      ? { page: "order-confirmed" }
      : { page: "payment-problem", status };
  } catch (error) {
    if (error instanceof GuardTimeoutError) return { page: "payment-processing" };
    throw error;
  }
}
```

خطاف الويب الذي يصل قبل أن يبدأ طلب الدفع الانتظار لا يضيع: يقرأ الحارس الحالة المخزنة أولًا ويعود فورًا. ويستيقظ تبويبان ينتظران الدفعة نفسها كلاهما. ولا ينتظر طلب أطول من موعده النهائي.

## متى تستخدمه

- حين تحتاج عملية شرطًا مسبقًا سيؤسسه نشاط آخر قريبًا: وصول بيانات، أو تحرر مورد، أو بلوغ آلة حالات حالة هدفًا.
- حين يحتاج المستدعي حقًا المتابعة بالنتيجة بدلًا من الاستسلام.
- حين تبني مُزامِنًا: طابورًا حاجبًا، أو مزلاجًا، أو موردًا محدودًا، أو بوابة «انتظر حتى الجاهزية».
- حين تحدث تغييرات الحالة في العملية نفسها، فيكون الإشعار المباشر ممكنًا.
- حين تستطيع تقييد كل انتظار بمهلة أو إلغاء.

## متى لا تستخدمه

- حين لا يحتاج المستدعي الانتظار لأن العمل الجاري يغطي حاجته. استخدم [التراجع الفوري](../التراجع-الفوري/).
- حين يكون الشرط «هذه النتيجة اللاتزامنية الواحدة جاهزة». فـ[المستقبل والوعد](../المستقبل-والوعد/) تخصيص لمرة واحدة أبسط استخدامًا.
- حين تعيش الحالة في عملية أو خدمة أخرى ولا تستطيع إشعارك. استخدم [مراقبة الحالة](../مراقبة-الحالة/) إن كان المخزن يدعم المراقبات، أو الاستطلاع الصريح مع التراجع؛ وعبر HTTP، انظر [الطلب والرد غير المتزامن](../الطلب-والرد-غير-المتزامن/).
- حين سيحمل الانتظار موردًا شحيحًا، مثل معاملة قاعدة بيانات، أو قفل تحتاجه أطراف أخرى، أو خيط في مجمّع صغير. فالتعليق هناك يدعو إلى الجمود أو تضور المجمّع.
- حين قد يطول الانتظار (دقائق أو أكثر). احفظ العمل واستأنفه من حدث بدلًا من إبقاء طلب مفتوحًا.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| لا يُنفق المعالج أثناء الانتظار، بخلاف الاستطلاع | يحتاج كل انتظار مسار مهلة وإلغاء، وإلا قد يعلق إلى الأبد |
| يستأنف المستدعي فورًا حين تتغير الحالة | الإشعارات الفائتة أو المنسية تسبب تعليقًا صامتًا |
| يغلّف الانتظار داخل الكائن، فيرى المستدعون استدعاءً حاجبًا بسيطًا | يوقظ `notifyAll` كل منتظر، يعيد معظمهم الفحص وينامون مجددًا |
| صحيح تحت المنتظرين المتزامنين حين يُعاد فحص الحارس | سهل الكتابة خطأً بـ`if` بدلًا من `while` |
| لبنة بناء للطوابير، والمزاليج، والسيمافورات | يحمل المستدعون المنتظرون ذاكرة، وفي الشيفرة ذات الخيوط، خيوطًا |

التوتر المحوري بين الانتظار بكفاءة والانتظار بأمان. لا يكون التعليق فعالًا إلا إن كانت الإشعارات موثوقة، ولا يكون آمنًا إلا إن أعاد كل منتظر فحص حارسه، واحترم موعدًا نهائيًا، وتصرف ذريًا مع الفحص النهائي. والإشعار العريض المستخدم في المثال (أيقظ الجميع، ودع كلًّا يعيد الفحص) مهدر حين يراقب منتظرون كثيرون حالة غير ذات صلة، لكنه صعب الخطأ. والإشعارات الموجهة (شرط لكل مفتاح، أو `notify` بدلًا من `notifyAll`) أرخص وتُدخل خطر إيقاظ المنتظر الخطأ أو لا أحد إطلاقًا. ابدأ عريضًا، وقِس، ولا تضيّق إلا حين تظهر كلفة الإيقاظ.

## ملاحظات التنفيذ

- **ادُر دائمًا.** افحص الحارس في حلقة `while`، لا في `if` أبدًا. ويسمح `Object.wait` في Java ومتغيرات شرط POSIX صراحةً بالاستيقاظات الزائفة.
- **تصرّف ذريًا مع الفحص النهائي.** في الشيفرة ذات الخيوط، تصرّف وأنت لا تزال تحمل القفل. وعلى حلقة أحداث، لا تنتظر بـ`await` بين فحص الحارس النهائي والفعل؛ لهذا تأخذ `when` في المثال الفعل استدعاءً راجعًا. فحل وعد والتصرف في متابعة المستدعي يترك فجوة قد يتصرف فيها منتظر مستيقظ آخر على الحالة نفسها.
- **أشعِر بعد كل تغيير ذي صلة.** كل طريقة قد تجعل حارسًا ما صحيحًا يجب أن تُشعر. فالإشعار المنسي أشيع سبب للتعليق.
- **فضّل `notifyAll` ما لم تستطع إثبات غير ذلك.** لا يكون `notify` المفرد آمنًا إلا حين ينتظر كل المنتظرين الشرط نفسه ويستطيع أيٌّ منهم إحراز تقدم.
- **شروط منفصلة لحراس منفصلة.** يتيح `Lock.newCondition()` في Java و`threading.Condition` في Python إبقاء منتظري «غير ممتلئ» و«غير فارغ» منفصلين، وهكذا تتجنب الطوابير المحدودة إيقاظ المنتجين لأحداث المستهلكين.
- **قيّد عدد المنتظرين** إن كان يمكن لمستدعين كثيرين الانتظار على الكائن نفسه؛ فكل منتظر يكلف ذاكرة، وفي بيئات التشغيل ذات الخيوط، خيطًا.
- **اختبر بساعة زائفة** للمهل، وبإشعارات متداخلة عمدًا لمنطق إعادة الفحص.

## استخدامات معروفة

- `Object.wait` و`notifyAll` و`Condition.await` في Java، وكل تنفيذ لـ`BlockingQueue`.
- `threading.Condition.wait_for(predicate, timeout)` في Python، الذي يدمج حلقة الحارس في المكتبة.
- `pthread_cond_wait` في POSIX، الذي يتطلب توثيقه أن يعيد المستدعون فحص المسند بعد الاستيقاظ.
- `Monitor.Wait` و`Monitor.PulseAll` في .NET.
- `sync.Cond` في Go، الذي يُظهر توثيقه الانتظار داخل حلقة.

## أنماط ذات صلة

- [التراجع الفوري](../التراجع-الفوري/): الحارس نفسه، ورد فعل معاكس: عُد فورًا بدلًا من الانتظار.
- [كائن المراقب](../كائن-المراقب/): يوفر القفل ومتغيرات الشرط التي تستخدمها الطرق المحروسة.
- [المنتج والمستهلك](../المنتج-والمستهلك/): المخزن المؤقت المحدود تعليقان محروسان، «غير ممتلئ» للمنتجين و«غير فارغ» للمستهلكين.
- [المستقبل والوعد](../المستقبل-والوعد/): تعليق محروس لمرة واحدة على «النتيجة متاحة».
- [المهلة](../المهلة/): يحتاج كل تعليق واحدة.
- [المستهلك بالاستطلاع](../المستهلك-بالاستطلاع/): بديل الاستطلاع، الملائم حين لا يستطيع المصدر إشعارك.
- [مراقبة الحالة](../مراقبة-الحالة/): النظير الموزع، حيث يُشعر مخزن العملاء بتغييرات المفاتيح.
- [الطلب والرد غير المتزامن](../الطلب-والرد-غير-المتزامن/): ما تفعله حين يكون الانتظار أطول من أن يحتمله طلب واحد.

## المراجع وقراءات إضافية

- Doug Lea، *Concurrent Programming in Java: Design Principles and Patterns*، الطبعة الثانية، Addison-Wesley، 1999، الفصل 3، «State Dependence».
- Mark Grand، *Patterns in Java, Volume 1: A Catalog of Reusable Design Patterns Illustrated with UML*، Wiley، 1998. يفهرس التعليق المحروس بين أنماط التزامن لديه.
- C. A. R. Hoare، «Monitors: An Operating System Structuring Concept»، *Communications of the ACM* 17(10)، 1974. <https://doi.org/10.1145/355620.361161>
- Brian Goetz وTim Peierls وJoshua Bloch وJoseph Bowbeer وDavid Holmes وDoug Lea، *Java Concurrency in Practice*، Addison-Wesley، 2006، الفصل 14، «Building Custom Synchronizers». <https://jcip.net/>
- توثيق Python، «threading: Thread-based parallelism»، القسم الخاص بكائنات Condition. <https://docs.python.org/3/library/threading.html>
- توثيق مكتبة Go القياسية، الحزمة `sync` (`Cond`). <https://pkg.go.dev/sync>
- ويكيبيديا، «Guarded suspension». <https://en.wikipedia.org/wiki/Guarded_suspension>
