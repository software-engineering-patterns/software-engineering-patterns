---
title: التجريد المتسرب
slug: التجريد-المتسرب
category: anti-patterns
kind: anti-pattern
summary: تجريد يدّعي إخفاء تفاصيله الكامنة لكنه يجبر المستدعين على فهمها على أي حال للحصول على سلوك صحيح أو مقبول.
aliases:
  - التجريد المتسرب
  - قانون التجريدات المتسربة
  - Leaky Abstraction
  - Law of Leaky Abstractions
tags:
  - abstraction
  - api-design
  - distributed-systems
  - performance
related:
  - إخفاء-المعلومات
  - مشكلة-استعلامات-n+1
  - الإدخال-والإخراج-الثرثار
  - الواجهة-البعيدة
  - المستودع
  - طبقة-مكافحة-الفساد
  - الواجهة
  - تأثير-المنصة-الداخلية
---
# التجريد المتسرب

## ملخص

التجريد المتسرب واجهة تعد بأنك تستطيع تجاهل ما تحتها، ثم تخلف ذلك الوعد تحت الحمل، أو عند الإخفاق، أو عند الحواف. وقد صاغ مقال Joel Spolsky عام 2002 «The Law of Leaky Abstractions» القاعدة العامة: «كل التجريدات غير التافهة متسربة إلى حد ما». والتسربات حتمية؛ والنمط المضاد هو التصميم كأنها ليست كذلك، فتفاجئ التسربات المستدعين انقطاعاتٍ، وهاويات أداء، وأخطاء مربكة. والتجريدات الجيدة تعترف بكلفها وأنماط إخفاقها المهمة في واجهتها.

## أسماء أخرى

قانون التجريدات المتسربة (Law of Leaky Abstractions)، نسبةً إلى مقال Spolsky. ومن الأفكار وثيقة الصلة [مغالطات الحوسبة الموزعة](https://en.wikipedia.org/wiki/Fallacies_of_distributed_computing)، التي تسرد تسربات «الشبكة مجرد استدعاء دالة»، وقانون Hyrum، الذي يقول إنه مع عدد كافٍ من المستخدمين سيُعتمد على كل سلوك ملحوظ لواجهة، أيًّا كان ما يقوله العقد.

## الأعراض

- **«تحتاج أن تعرف كيف يعمل من الداخل».** يتضمن توثيق الإدماج لـ[تجريد](https://en.wikipedia.org/wiki/Abstraction_(computer_science)) قسمًا عن داخلياته، لأن المستدعين لا يستطيعون استخدامه جيدًا بغير ذلك.
- **أداء يعتمد على تفاصيل غير مرئية.** كود يبدو حلقة على قائمة في الذاكرة يصدر استعلام قاعدة بيانات أو طلب HTTP (بروتوكول نقل النص الفائق) لكل عنصر.
- **أخطاء غريبة.** طريقة مسماة `getCustomer` ترمي `ECONNRESET`، أو رمز جمود SQL، أو حالة HTTP 429، ولم تذكر الواجهة أيًّا منها.
- **حلول التفافية تمتد حول التجريد.** يحوّل المستدعون إلى النوع الملموس، أو يستدعون منفذ هروب «خام»، أو يضيفون توقفات وإعادات محاولة خارج الغلاف.
- **سلوك يتغير مع الحجم.** يعمل التجريد على حاسوب المطور المحمول ويفشل في الإنتاج مع بيانات أكثر، أو زمن استجابة أكبر، أو تزامن أكثر.
- **أمثلة Spolsky الكلاسيكية:** يقدّم TCP (بروتوكول التحكم في النقل) تيارًا موثوقًا حتى يُفصل الكابل؛ ويخفي SQL خطة الاستعلام حتى يصبح استعلام أبطأ ألف مرة من استعلام مكافئ؛ والمرور على مصفوفة ثنائية الأبعاد بالصفوف بدلًا من الأعمدة يغير السرعة بسبب الذاكرة المخبئية.

## الأسباب

- **إخفاء أشياء مهمة.** زمن الاستجابة، والإخفاق الجزئي، والترتيب، والكلفة ليست تفاصيل تستطيع تجريدها. والواجهة التي تخفيها تخفي معلومات يحتاجها المستدعون.
- **شفافية الموقع هدفًا.** حاجّت ورقة Waldo وWyant وWollrath وKendall «A Note on Distributed Computing» بأن جعل الكائنات البعيدة تبدو محلية خطأ، لأن زمن الاستجابة، والوصول إلى الذاكرة، والإخفاق الجزئي، والتزامن تختلف جوهريًا.
- **التصميم من المسار السعيد.** شُكّلت الواجهة حول الاستدعاءات الناجحة؛ وأُلصقت مهل الانتظار وإعادات المحاولة لاحقًا.
- **أغلفة عامة لذاتها.** لف مكتبة غنية في أخرى «أبسط» كثيرًا ما يزيل الميزات التي تحتاجها حين تسوء الأمور، ويضيف طبقة تتسرب في الاتجاهين.
- **تفاؤل الربط الكائني العلائقي.** معاملة الجداول رسومَ كائنات تدعو مفاجآت التحميل الكسول؛ وقد سمّى Ted Neward هذه التضاريس «فيتنام علوم الحاسوب» في مقاله عن [عدم التوافق الكائني العلائقي](https://en.wikipedia.org/wiki/Object%E2%80%93relational_impedance_mismatch).

## العواقب

- **هاويات أداء.** [مشكلة استعلامات N+1](../مشكلة-استعلامات-n+1/) و[الإدخال والإخراج الثرثار](../الإدخال-والإخراج-الثرثار/) نتائج نموذجية لتجريد يجعل الاستدعاءات البعيدة تبدو مجانية.
- **معالجة أخطاء هشة.** إما يتجاهل المستدعون الأخطاء المجهولة أو يلتقطونها بمطابقة نصوص من طبقات لا يُفترض أن يعرفوا عنها.
- **تجريدات توفر الوقت أثناء التعلم لكنها تكلف الوقت أثناء التصحيح.** نقطة Spolsky: يسرّع التجريد كتابة الكود، لكنك ما زلت تحتاج فهم الطبقة التي تحته حين يسوء شيء.
- **اقتران عبر التسرب.** حالما يعتمد المستدعون على السلوك الكامن، لا تستطيع تبديل التنفيذ دون كسرهم، ما يهدم الغاية من التجريد.
- **ثقة زائفة.** تفترض الفرق أن مكونًا قابل للتبديل لأن الواجهة تقول ذلك، ثم تتعلم العكس أثناء ترحيل.

## مثال

لفّ فريق متجر الواجهة البرمجية REST (نقل الحالة التمثيلي) لخدمة العملاء في مستودع حتى «لا يحتاج كود التطبيق أن يعرف عن HTTP»:

```typescript
interface Customer { id: string; name: string; tier: "standard" | "gold" }

export interface CustomerRepository {
  get(id: string): Promise<Customer>;
}

export class HttpCustomerRepository implements CustomerRepository {
  constructor(private readonly baseUrl: string) {}

  async get(id: string): Promise<Customer> {
    const response = await fetch(`${this.baseUrl}/customers/${encodeURIComponent(id)}`);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return (await response.json()) as Customer;
  }
}

// Application code, written against the "simple" interface.
export async function goldCustomersWithOpenOrders(
  orders: { customerId: string }[],
  customers: CustomerRepository,
): Promise<Customer[]> {
  const result: Customer[] = [];
  for (const order of orders) {
    const customer = await customers.get(order.customerId); // one network round trip per order
    if (customer.tier === "gold") result.push(customer);
  }
  return result;
}
```

تبدو الواجهة بحثًا في خريطة. وفي الإنتاج، يجري تقرير على 5,000 طلب 5,000 استدعاء HTTP متتاليًا بـ40 ميلي ثانية لكلٍّ منها: أكثر من ثلاث دقائق. وحين تحد خدمة العملاء معدل الدفعة، يرى المستدعون `Error: HTTP 429` ولا يعرفون إن كان عليهم إعادة المحاولة. ويظهر العميل المفقود والخدمة غير القابلة للوصول كلاهما أخطاءً عامة. ولا توجد مهلة، فاستجابة بطيئة واحدة تعطل التقرير كله. وكل واحد من هذه السلوكيات يأتي من الشبكة التي ادعت الواجهة إخفاءها.

## الحل بعد إعادة الهيكلة

لا تستطيع إزالة التسربات، فاجعل المهمة منها جزءًا من العقد. صمّم الواجهة حول الكلف الحقيقية: عمليات مجمّعة حيث تكون رحلات الذهاب والإياب مكلفة، ومهل انتظار وإلغاء صريحة، وأخطاء معبّر عنها بمصطلحات المستدعي بمعلومات كافية لتقرير ما يُفعل.

```typescript
interface Customer { id: string; name: string; tier: "standard" | "gold" }

export type CustomerLookupError =
  | { kind: "not-found"; id: string }
  | { kind: "unavailable"; retryAfterMs?: number }
  | { kind: "timeout"; afterMs: number };

export class CustomerLookupFailed extends Error {
  constructor(readonly detail: CustomerLookupError) { super(`Customer lookup failed: ${detail.kind}`); }
}

export interface CustomerDirectory {
  /** One remote call for up to 500 ids. Missing ids are absent from the map. */
  getMany(ids: readonly string[], options: { timeoutMs: number }): Promise<Map<string, Customer>>;
}

export class HttpCustomerDirectory implements CustomerDirectory {
  static readonly maxBatch = 500;
  constructor(private readonly baseUrl: string) {}

  async getMany(ids: readonly string[], { timeoutMs }: { timeoutMs: number }): Promise<Map<string, Customer>> {
    const unique = [...new Set(ids)];
    const result = new Map<string, Customer>();
    for (let i = 0; i < unique.length; i += HttpCustomerDirectory.maxBatch) {
      const batch = unique.slice(i, i + HttpCustomerDirectory.maxBatch);
      let response: Response;
      try {
        response = await fetch(`${this.baseUrl}/customers:batchGet`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ ids: batch }),
          signal: AbortSignal.timeout(timeoutMs),
        });
      } catch (error) {
        if (error instanceof DOMException && error.name === "TimeoutError") {
          throw new CustomerLookupFailed({ kind: "timeout", afterMs: timeoutMs });
        }
        throw new CustomerLookupFailed({ kind: "unavailable" });
      }
      if (response.status === 429 || response.status >= 500) {
        const retryAfter = Number(response.headers.get("retry-after"));
        throw new CustomerLookupFailed({ kind: "unavailable", retryAfterMs: retryAfter ? retryAfter * 1000 : undefined });
      }
      for (const customer of (await response.json()) as Customer[]) result.set(customer.id, customer);
    }
    return result;
  }
}

// Usage: the caller sees the cost model (batching, timeout) and handles failures in its own terms.
export async function goldCustomersWithOpenOrders(
  orders: { customerId: string }[],
  directory: CustomerDirectory,
): Promise<Customer[]> {
  const customers = await directory.getMany(orders.map((o) => o.customerId), { timeoutMs: 2_000 });
  return [...customers.values()].filter((c) => c.tier === "gold");
}
```

يجري التقرير الآن عشرة استدعاءات بدلًا من 5,000. ويخبر الاسم `CustomerDirectory` وتوقيع `getMany` بمهلة القارئ أن هذا بحث بعيد، لا مجموعة. والأخطاء مجموعة صغيرة مغلقة يستطيع المستدعي التصرف بناءً عليها: أعد المحاولة بعد تأخير، أو أبلغ عن سجل مفقود، أو استسلم. وما زالت تفاصيل HTTP مخفية، وهو الجزء المفيد من التجريد؛ وما لم يعد مخفيًا الكلفة وسلوك الإخفاق، اللذان احتاجهما المستدعون دائمًا.

بعض الإرشادات العملية:

- **أخفِ الآلية، واكشف الكلفة.** لا يحتاج المستدعون صيغة النقل؛ لكنهم يحتاجون معرفة أن الاستدعاء بعيد، أو بطيء، أو محدود.
- **ترجم الأخطاء عند الحد.** ينبغي أن تربط [طبقة مكافحة الفساد](../طبقة-مكافحة-الفساد/) أو المحوّل الأخطاء الغريبة بأخطاء المجال، محتفظةً بالأصلي سببًا للتصحيح.
- **فضّل الواجهات البعيدة خشنة الحبيبات.** توجد [الواجهة البعيدة](../الواجهة-البعيدة/) تحديدًا لأن الواجهات دقيقة الحبيبات تسرّب زمن الاستجابة.
- **اعرف طبقة واحدة إلى الأسفل.** نصيحة Spolsky العملية: ما زلت تحتاج تعلم ما تحت التجريد الذي تستخدمه، لأنك ستصححه في النهاية.
- **وثّق السلوك الملحوظ الذي أنت مستعد لدعمه** واختبره، لأنه بحسب قانون Hyrum سيعتمد المستخدمون على الباقي على أي حال.

## متى تستخدمه

قبول تسرب معروف معقول حين:

- **تغطي الواجهة البسيطة كل الاستخدامات تقريبًا**، ولا يهم التسرب إلا عند حجم لن تبلغه. يستطيع مستودع محلي في الذاكرة في أداة سطر أوامر تجاهل اهتمامات الشبكة بأمان.
- **تصنع نموذجًا أوليًا** وتريد راحة واجهة عالية المستوى، مع خطة لإعادة النظر فيها حين تصل أعباء عمل حقيقية.
- **يكون التسرب موثقًا ومراقبًا**، مثلًا ORM (الربط الكائني العلائقي) مستخدم مع تسجيل الاستعلامات واكتشاف N+1 في الاختبارات، فيلتقط الفريق الكلفة قبل المستخدمين.
- **يكون البديل أسوأ.** واجهة صادقة تمامًا قد تكون مفصلة إلى حد أنها تكف عن كونها تجريدًا، وهو فخ [تأثير المنصة الداخلية](../تأثير-المنصة-الداخلية/).

## متى لا تستخدمه

- **حين يخفي التجريد حدًا شبكيًا** خلف واجهة تبدو محلية ويُستخدم في حلقات أو على مسارات ساخنة.
- **حين يجب معالجة الإخفاقات بشكل صحيح**، مثل المدفوعات، أو حجوزات المخزون، أو أي شيء يجب ألا يُفعل مرتين.
- **حين يُتوقع أن يتغير التنفيذ.** سينكسر المستدعون المقترنون بسلوك متسرب عند التبديل.
- **حين يهم زمن الاستجابة أو الكلفة المستخدمَ**، لأن التجريد سيخفي بالضبط المعلومات اللازمة لإبقائهما منخفضين.
- **حين لا يستطيع المستدعي تفسير أخطاء التجريد** دون معرفة التنفيذ.

## أنماط ذات صلة

- [إخفاء المعلومات](../إخفاء-المعلومات/): المبدأ الذي تطبقه التجريدات؛ والتجريد المتسرب يخفي الأشياء الخاطئة، أو يدّعي إخفاء ما لا يستطيع.
- [مشكلة استعلامات N+1](../مشكلة-استعلامات-n+1/): أشيع تسرب أداء لتجريدات الوصول إلى البيانات.
- [الإدخال والإخراج الثرثار](../الإدخال-والإخراج-الثرثار/): استدعاءات بعيدة صغيرة كثيرة، كثيرًا ما تسببها واجهات دقيقة الحبيبات تبدو محلية.
- [الواجهة البعيدة](../الواجهة-البعيدة/): واجهة خشنة الحبيبات مصممة للاستخدام البعيد بدلًا من إخفاء البُعد.
- [المستودع](../المستودع/): تجريد مفيد فوق الاستمرارية يتسرب حين يتظاهر بأن المخازن البعيدة مجموعات في الذاكرة.
- [طبقة مكافحة الفساد](../طبقة-مكافحة-الفساد/): تترجم نموذج نظام آخر وأخطاءه عند الحد حتى لا تتسرب إلى الداخل.
- [الواجهة](../الواجهة/): تبسّط نظامًا فرعيًا؛ والواجهة التي تخفي كلفًا جوهرية تصبح تجريدًا متسربًا.
- [تأثير المنصة الداخلية](../تأثير-المنصة-الداخلية/): الإخفاق المعاكس، حيث يكشف تجريد الكثير إلى حد أنه يعيد إنشاء المنصة التي تحته.

## المراجع وقراءات إضافية

- Joel Spolsky، «The Law of Leaky Abstractions»، *Joel on Software*، 2002. <https://www.joelonsoftware.com/2002/11/11/the-law-of-leaky-abstractions/>
- Wikipedia، «Leaky abstraction». <https://en.wikipedia.org/wiki/Leaky_abstraction>
- Jim Waldo وGeoff Wyant وAnn Wollrath وSam Kendall، «A Note on Distributed Computing»، تقرير تقني لمختبرات Sun Microsystems رقم SMLI TR-94-29، 1994.
- Wikipedia، «Fallacies of distributed computing». <https://en.wikipedia.org/wiki/Fallacies_of_distributed_computing>
- Hyrum Wright، «Hyrum's Law». <https://www.hyrumslaw.com/>
- Titus Winters وTom Manshreck وHyrum Wright (محررون)، *Software Engineering at Google: Lessons Learned from Programming Over Time*، O'Reilly Media، 2020. يناقش قانون Hyrum وأثره على تغيير الواجهات.
- Ted Neward، «The Vietnam of Computer Science»، 2006. مقال عن تسربات الربط الكائني العلائقي.
- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002. يغطي Remote Facade وRepository وكلفة الواجهات البعيدة دقيقة الحبيبات.
- David L. Parnas، «On the Criteria to Be Used in Decomposing Systems into Modules»، *Communications of the ACM*، 1972. أساس إخفاء المعلومات. <https://doi.org/10.1145/361598.361623>
