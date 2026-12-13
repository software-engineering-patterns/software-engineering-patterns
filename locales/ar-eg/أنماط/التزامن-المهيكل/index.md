---
title: التزامن المهيكل
slug: التزامن-المهيكل
category: concurrency
kind: pattern
summary: اربط كل مهمة متزامنة بنطاق معجمي لا يستطيع الخروج حتى تنتهي كل مهامه، فتتدفق الأخطاء والإلغاء على طول شجرة الاستدعاءات.
aliases:
  - التزامن المهيكل
  - الحضانات
  - مجموعات المهام
  - نطاقات المهام
  - Structured Concurrency
  - Nurseries
  - Task groups
  - Task scopes
tags:
  - concurrency
  - cancellation
  - error-handling
  - async
related:
  - التفرع-والضم
  - المستقبل-والوعد
  - نشر-المواعيد-النهائية
  - المهلة
  - اكتساب-المورد-هو-التهيئة
  - دعه-ينهار
  - الطلبات-المتحوّطة
  - مجمّع-الخيوط
---
# التزامن المهيكل

## ملخص

يقول التزامن المهيكل إن المهام المتزامنة، كاستدعاءات الدوال العادية، يجب أن يكون لها أصل واضح ونهاية واضحة. تبدأ المهام داخل نطاق، ولا يعود النطاق حتى تنتهي كل مهمة بدأها. وإن أخفقت مهمة، يلغي النطاق أشقاءها، وينتظر توقفهم، ويبلّغ المستدعي بالخطأ، فلا تعيش مهمة أطول من أصلها ولا يمر إخفاق دون ملاحظة.

## أسماء أخرى

الحضانات (Nurseries، اسم Trio)، ومجموعات المهام (task groups، في `asyncio` بـPython وSwift)، ونطاقات المهام (task scopes، `StructuredTaskScope` في Java)، ونطاقات coroutines (Kotlin).

## الغرض

جعل عمر العمل المتزامن يتبع بنية الشيفرة، حتى يعمل الإلغاء، ونشر الأخطاء، وتنظيف الموارد للمهام بالطريقة نفسها التي تعمل بها لاستدعاءات الدوال المتداخلة.

## المشكلة

يحمّل معالج صفحة المنتج لديك ثلاثة أشياء بالتوازي: تفاصيل الكتالوج، ومستويات المخزون، والمراجعات. تبدو النسخة الأولى هكذا: ابدأ ثلاثة وعود، ثم انتظرها بـ`await` واحدًا تلو الآخر. إنها سريعة وتعمل في العرض التوضيحي.

ثم تتعطل خدمة المخزون. يرمي `await` على المخزون خطأً، ويُرجع المعالج خطأ 503، وينتهي الطلب. إلا أنه لا ينتهي: لا يزال استدعاءا الكتالوج والمراجعات عاملين. لم يلغهما أحد، فينتهيان متى ما انتهيا، حاملين المقابس وخانات مجمّع الاتصالات. وإن أخفق استدعاء المراجعات أيضًا، فلا يبقى لرفضه معالج، ويسجّل Node.js رفضًا غير معالج أو ينهار العملية، بحسب الإعدادات. وتحت ارتفاع حركة مع خدمة مخزون مريضة، تتراكم الاستدعاءات اليتيمة أسرع مما تُستنزف.

المسألة الأعمق أن «ابدأ مهمة» هي `goto`. طرح Nathaniel J. Smith هذه الحجة في مقالته في 2018 عن الموضوع: `spawn` أو عبارة `go` أو وعد غير منتظر بأسلوب أطلق وانسَ يقفز بتدفق التحكم إلى الفراغ، بلا ضمان أنه سيعود أبدًا. وكما روّضت [البرمجة المهيكلة](https://en.wikipedia.org/wiki/Structured_programming) القفزات بالإصرار على أن لكل كتلة مدخلًا واحدًا ومخرجًا واحدًا، يروّض التزامن المهيكل توليد المهام بالإصرار على أن كل مهمة تنضم عائدةً في نهاية الكتلة التي بدأتها.

## السياق والقوى المؤثرة

- **التوازي يوفر التأخير.** ينبغي أن تعمل الاستدعاءات المستقلة في الوقت نفسه.
- **يجب ألا تتلاشى الأخطاء.** ينبغي أن يصل إخفاق في أي ابن إلى مستدعٍ يستطيع معالجته.
- **العمل المتروك يهدر الموارد.** حين لا تعود النتيجة لازمة، ينبغي أن يتوقف العمل.
- **يجب أن يكون التنظيف موثوقًا.** الشيفرة التي تفتح موردًا لكتلة عمل تتوقع ألا يستخدمه شيء بعد خروج الكتلة.
- **يجب أن يكون الإلغاء تعاونيًا.** لا تستطيع معظم بيئات التشغيل قتل مهمة بأمان؛ يجب أن تلاحظ إشارة وتتوقف عند نقطة آمنة.
- **بعض العمل ينبغي حقًا أن يعيش أطول من الطلب.** توجد الأعمال الخلفية، والذواكر المؤقتة، وحلقات الخوادم، وتحتاج موطنًا متعمدًا.

## الحل

أدخل كائن نطاق (حضانة أو مجموعة مهام) واجعله الطريقة الوحيدة لبدء عمل متزامن.

1. افتح نطاقًا. يملك رمز إلغاء مشتركًا بين كل مهامه، وهو نفسه ابن لرمز إلغاء المستدعي.
2. ولّد المهام في النطاق. تتلقى كلٌّ منها رمز إلغاء النطاق.
3. حين تخفق أي مهمة، يسجّل النطاق الخطأ ويلغي كل مهمة أخرى.
4. في نهاية الكتلة، ينتظر النطاق انتهاء كل مهمة، بنجاح، أو بخطأ، أو بإقرار الإلغاء.
5. عندها فقط يُرجع النطاق نتيجته أو يعيد رمي الخطأ (أو مجموعة أخطاء).

المشاركون:

- **النطاق**: يملك المهام، ورمز الإلغاء، والأخطاء المجمعة. وهو نقطة الضم.
- **المهام الأبناء**: وحدات عمل متزامن ترصد رمز الإلغاء.
- **رمز الإلغاء**: في JavaScript، `AbortSignal`؛ ويتسلسل من النطاق الأصل إلى النطاق الابن.
- **الجسم**: الشيفرة داخل النطاق التي تولّد المهام وتدمج نتائجها عادةً.

النتيجة شجرة مهام تعكس شجرة الاستدعاءات. إلغاء عقدة يلغي شجرتها الفرعية، والخطأ عند ورقة يسافر صعودًا إلى أقرب معالج، وحين تعود دالة، تعرف أنها لم تترك شيئًا عاملًا. وتلك الخاصية الأخيرة ما يجعل النمط يتركب: الدالة التي تستخدم التزامن داخليًا تبدو، من الخارج، تمامًا كدالة لا تستخدمه.

التزامن المهيكل انضباط فوق آليات أخرى. [المستقبل والوعد](../المستقبل-والوعد/) هو المقبض لنتيجة واحدة؛ و[التفرع والضم](../التفرع-والضم/) استراتيجية لتقسيم الحساب إلى أجزاء متوازية وضمها. ويضيف التزامن المهيكل القواعد حول العمر، والإخفاق، والإلغاء التي تجعل أيًّا منهما آمن الاستخدام في كل مكان.

## البنية

```mermaid
flowchart TD
    Caller[caller with request signal] --> Scope[task group scope]
    Scope --> A[task: load product]
    Scope --> B[task: load stock]
    Scope --> C[task: load reviews]
    B -. fails .-> Scope
    Scope -. cancels .-> A
    Scope -. cancels .-> C
    Scope --> Join{all tasks settled?}
    Join -- yes --> Result[return value or rethrow error to caller]
```

يفتح المستدعي نطاقًا يرث إشارة إلغائه. ويبدأ النطاق ثلاث مهام. وحين تخفق مهمة المخزون، يلغي النطاق الأخريين ثم ينتظر عند نقطة الضم حتى تتوقف الثلاث فعلًا. عندها فقط يعود التحكم إلى المستدعي، حاملًا خطأ المخزون. وإن انطلقت إشارة المستدعي نفسه أولًا، مثلًا لأن عميل HTTP انقطع، يتدفق الإلغاء للأسفل عبر النطاق إلى كل مهمة.

## مثال

ليس لـJavaScript مجموعة مهام مدمجة، لكن `AbortController` والوعود كافية لبناء واحدة. تجمع هذه النسخة الإخفاقات الحقيقية، وتتجاهل أخطاء الإلغاء التي سببتها بنفسها، وتتسلسل إلى إشارة أصل اختيارية.

```typescript
export class TaskGroup {
  private readonly controller = new AbortController();
  private readonly running = new Set<Promise<void>>();
  private readonly errors: unknown[] = [];
  private readonly detachParent: () => void;
  private closed = false;

  constructor(parent?: AbortSignal) {
    const onParentAbort = () => this.cancel(parent?.reason);
    if (parent?.aborted) onParentAbort();
    else parent?.addEventListener("abort", onParentAbort, { once: true });
    this.detachParent = () => parent?.removeEventListener("abort", onParentAbort);
  }

  get signal(): AbortSignal {
    return this.controller.signal;
  }

  spawn<T>(task: (signal: AbortSignal) => Promise<T>): Promise<T> {
    if (this.closed) throw new Error("cannot spawn into a closed task group");
    const result = (async () => task(this.signal))();
    const settled = result.then(
      () => undefined,
      (error: unknown) => {
        if (this.isCancellation(error)) return;
        this.errors.push(error);
        this.cancel(error); // first real failure cancels the siblings
      },
    );
    this.running.add(settled);
    void settled.finally(() => this.running.delete(settled));
    return result;
  }

  cancel(reason: unknown = new Error("task group canceled")): void {
    if (!this.controller.signal.aborted) this.controller.abort(reason);
  }

  async drain(): Promise<unknown[]> {
    while (this.running.size > 0) await Promise.all(this.running); // tasks may spawn tasks
    this.closed = true;
    this.detachParent();
    return this.errors;
  }

  private isCancellation(error: unknown): boolean {
    const signal = this.controller.signal;
    return signal.aborted && (error === signal.reason || (error instanceof Error && error.name === "AbortError"));
  }
}

export async function withTaskGroup<T>(
  body: (group: TaskGroup) => Promise<T>,
  parent?: AbortSignal,
): Promise<T> {
  const group = new TaskGroup(parent);
  let outcome: { ok: true; value: T } | { ok: false; error: unknown };
  try {
    outcome = { ok: true, value: await body(group) };
  } catch (error) {
    outcome = { ok: false, error };
    group.cancel(error);
  }
  const childErrors = await group.drain(); // never return while children run
  if (childErrors.length === 1) throw childErrors[0];
  if (childErrors.length > 1) throw new AggregateError(childErrors, "several tasks failed");
  if (!outcome.ok) throw outcome.error;
  return outcome.value;
}
```

وهنا معالج صفحة المنتج معاد الكتابة بها. المراجعات اختيارية، فتحوّل تلك المهمة إخفاقها إلى قائمة فارغة، لكنها لا تزال تعيد الرمي حين يكون الإخفاق إلغاءً.

```typescript
interface Product { sku: string; name: string; priceCents: number }
interface StockLevel { sku: string; available: number }
interface Review { author: string; rating: number; body: string }
interface ProductPage { product: Product; stock: StockLevel; reviews: Review[] }

async function getJson<T>(path: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(new URL(path, "https://internal.example.com"), { signal });
  if (!response.ok) throw new Error(`${path} returned ${response.status}`);
  return (await response.json()) as T;
}

export function loadProductPage(sku: string, signal: AbortSignal): Promise<ProductPage> {
  return withTaskGroup(async (group) => {
    const product = group.spawn((s) => getJson<Product>(`/catalog/${sku}`, s));
    const stock = group.spawn((s) => getJson<StockLevel>(`/inventory/${sku}`, s));
    const reviews = group.spawn(async (s) => {
      try {
        return await getJson<Review[]>(`/reviews/${sku}?limit=20`, s);
      } catch (error) {
        if (s.aborted) throw error; // cancellation is not ours to swallow
        return []; // reviews are optional
      }
    });
    return { product: await product, stock: await stock, reviews: await reviews };
  }, signal);
}

// In the HTTP handler: one deadline for the whole tree of work.
const page = await loadProductPage("KB-101", AbortSignal.timeout(800));
```

إن أخفق استدعاء المخزون، يُلغى طلبا الكتالوج والمراجعات، وينتظر `loadProductPage` توقفهما، ويتلقى المستدعي خطأ المخزون. وإن مر الموعد النهائي البالغ 800 ملي ثانية، تُلغى الثلاثة معًا. وفي الحالتين، حين تعود الدالة، لا شيء مما بدأته لا يزال عاملًا.

## متى تستخدمه

- معالجات الطلبات التي تتفرع إلى عدة خدمات وتدمج النتائج.
- أي شيفرة تبدأ مهامًا وتحتاج أن تصل الإخفاقات في تلك المهام إلى مستدعٍ.
- العمل الذي ينبغي أن يتوقف حين ينتقل المستخدم بعيدًا، أو ينقطع العميل، أو يمر موعد نهائي.
- السباق أو التحوط: ابدأ عدة محاولات، وخذ أول جواب جيد، وألغِ الباقي (انظر [الطلبات المتحوّطة](../الطلبات-المتحوّطة/)).
- المكتبات التي تستخدم التزامن داخليًا لكنها تريد أن تبدو كدوال عادية لمستدعيها.

## متى لا تستخدمه

- العمل الخلفي طويل العمر حقًا، مثل حلقة قبول خادم أو مُحدِّث ذاكرة مؤقتة. لا يزال مكانه نطاقًا، لكن ذلك النطاق عمر التطبيق، لا الطلب؛ فلا تجبره على نطاق طلب.
- الآثار الجانبية بأسلوب أطلق وانسَ التي يجب أن تنجو من الطلب، مثل إرسال بريد إيصال بعد الدفع. سلّمها لطابور متين بدلًا من مهمة.
- بيئات التشغيل أو المكتبات التي تتجاهل الإلغاء. فالنطاق الذي ينتظر مهمة غير قابلة للإلغاء ينتظر فحسب؛ أصلح دعم الإلغاء أولًا أو اعزل الاستدعاء.
- العمليات التسلسلية المفردة. فالنطاق بمهمة واحدة يضيف مراسم ولا شيء غيرها.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| لا مهام يتيمة: ينتهي تزامن الدالة حين تعود | ينتظر النطاق أبطأ ابن ليقر بالإلغاء |
| تصل الأخطاء دائمًا إلى مستدعٍ، لا رفضًا غير معالج أبدًا | يتطلب إلغاءً تعاونيًا على طول الطريق للأسفل |
| ينتشر الإلغاء والمواعيد النهائية تلقائيًا للأسفل في الشجرة | يحتاج العمل الخلفي نطاقًا صريحًا أطول عمرًا |
| التنظيف موثوق لأن الموارد تعيش أطول من كل مهمة تستخدمها | تحتاج الإخفاقات المتزامنة المتعددة تجميعًا، مثل `AggregateError` |
| تتركب الشيفرة المتزامنة كالتسلسلية | غير مألوف للفرق المعتادة على التوليد بحرية؛ وبعض الواجهات البرمجية تقاومه |

التوتر المحوري بين التحكم والراحة. التوليد غير المهيكل سهل الكتابة وسهل الخطأ، لأن عمر كل مهمة اتفاق خاص لا يفرضه أحد. ويفرض التزامن المهيكل الاتفاق، ما يجعلك أحيانًا تنتظر إلغاءً بطيئًا أو تنشئ نطاقًا على مستوى التطبيق لعمل خلفي حقيقي. وتلك الكلفة صغيرة مقارنة بتصحيح طلب «انتهى» بينما واصلت مهامه الكتابة إلى اتصال قاعدة بيانات مغلق.

## ملاحظات التنفيذ

- **مرر الإشارة في كل مكان.** ينبغي أن يأخذ كل استدعاء إدخال وإخراج داخل مهمة `AbortSignal` المهمة. فالاستدعاء الذي يتجاهلها يبقي النطاق كله منتظرًا.
- **افصل الإلغاء عن الإخفاق.** ابتلاع الأخطاء في مهمة مقبول فقط حين لا يكون الخطأ إلغاءً، كما تُظهر مهمة المراجعات. وإلا تحوّل «توقف» إلى «تابع».
- **ضع المواعيد النهائية في الأعلى.** يصل موعد نهائي على الإشارة الخارجية إلى كل مهمة، وهذا النصف داخل العملية من [نشر المواعيد النهائية](../نشر-المواعيد-النهائية/). وتستطيع المهام الفردية إضافة [المهلة](../المهلة/) أضيق.
- **قرر سياسة الأخطاء.** «أخفق عند أول خطأ، وألغِ الباقي» الافتراضي الشائع. وتجمع بعض النطاقات بدلًا من ذلك كل النتائج، أو تنجح عند أول نجاح؛ ويقدم نطاق المهام المهيكل في Java هذه سياساتِ ضم.
- **نظّف بالنطاقات.** ادمج مجموعة مهام مع تنظيف بأسلوب [اكتساب المورد هو التهيئة](../اكتساب-المورد-هو-التهيئة/)، مثل `try`/`finally` أو `await using`، حتى لا تُغلق الموارد إلا بعد انتهاء مهامها.
- **افحص الوعود السائبة.** تلتقط قواعد مثل `@typescript-eslint/no-floating-promises` المهام المبدوءة خارج أي نطاق.

## استخدامات معروفة

- قدمت Trio، مكتبة Python اللاتزامنية، الحضانات، وأضافت Python 3.11 `asyncio.TaskGroup` على المنوال نفسه.
- تتطلب coroutines في Kotlin إطلاق كل coroutine في `CoroutineScope`، وينتظر الأصل أبناءه.
- يوفر تزامن Swift `withTaskGroup` و`async let`، بإلغاء تلقائي للمهام الأبناء.
- أضافت Java `StructuredTaskScope` واجهةً برمجية تجريبية، أولًا في JDK 21 (JEP 453) ومنقحة في إصدارات لاحقة.
- يقدم Tokio، في Rust، `JoinSet`، الذي يُجهض مهامه حين يُسقط.
- كانت libdill لـMartin Sústrik، مكتبة C، تنفيذًا مبكرًا استخدم المصطلح في 2016.

## أنماط ذات صلة

- [التفرع والضم](../التفرع-والضم/): استراتيجية تفكيك متوازٍ؛ ويوفر التزامن المهيكل قواعد العمر والإخفاق حول التفرع والضم.
- [المستقبل والوعد](../المستقبل-والوعد/): المقبض لنتيجة كل ابن؛ وبمفرده لا يقول شيئًا عمن ينتظره.
- [نشر المواعيد النهائية](../نشر-المواعيد-النهائية/): يحمل المواعيد النهائية عبر حدود الخدمات، كما تحملها إشارات الإلغاء عبر شجرة المهام.
- [المهلة](../المهلة/): حد محلي على مهمة واحدة، كثيرًا مدمج مع الموعد النهائي الكلي للنطاق.
- [اكتساب المورد هو التهيئة](../اكتساب-المورد-هو-التهيئة/): فكرة العمر المحدود بالنطاق نفسها، مطبقة على الموارد بدلًا من المهام.
- [دعه ينهار](../دعه-ينهار/): تربط أشجار الإشراف في Erlang أيضًا أعمار المهام في تسلسل هرمي، لكنها تعيد تشغيل الأبناء الفاشلين بدلًا من إخفاق الأصل.
- [الطلبات المتحوّطة](../الطلبات-المتحوّطة/): سباق مهيكل يُلغى فيه الخاسرون.
- [مجمّع الخيوط](../مجمّع-الخيوط/): منفذ للمهام؛ ويحكم التزامن المهيكل أعمار المهام بغض النظر عن المجمّع الذي يشغّلها.

## المراجع وقراءات إضافية

- Nathaniel J. Smith، «Notes on structured concurrency, or: Go statement considered harmful»، 2018. <https://vorpus.org/blog/notes-on-structured-concurrency-or-go-statement-considered-harmful/>
- Martin Sústrik، «Structured Concurrency»، 250bpm، 2016. <https://250bpm.com/p/structured-concurrency>
- ويكيبيديا، «Structured concurrency». <https://en.wikipedia.org/wiki/Structured_concurrency>
- OpenJDK، «JEP 453: Structured Concurrency (Preview)». <https://openjdk.org/jeps/453>
- توثيق Python، «Coroutines and Tasks»، القسم «Task Groups». <https://docs.python.org/3/library/asyncio-task.html>
- توثيق Trio، «Trio's core functionality». <https://trio.readthedocs.io/en/stable/reference-core.html>
- توثيق Kotlin، «Coroutines basics». <https://kotlinlang.org/docs/coroutines-basics.html>
- Apple Developer Documentation، «TaskGroup». <https://developer.apple.com/documentation/swift/taskgroup>
- Edsger W. Dijkstra، «Go To Statement Considered Harmful»، *Communications of the ACM*، 11(3)، 1968. الحجة التي يمدها التزامن المهيكل إلى المهام.
