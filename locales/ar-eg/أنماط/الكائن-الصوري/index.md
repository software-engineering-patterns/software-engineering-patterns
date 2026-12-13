---
title: الكائن الصوري
slug: الكائن-الصوري
category: testing
kind: pattern
summary: مرر كائنًا مؤقتًا لا يستخدمه الكود قيد الاختبار أبدًا، فقط لاستيفاء قائمة معاملات أو مُنشئ، حتى يبقى الاختبار قصيرًا ويقول صراحة ما لا يهم.
aliases:
  - الكائن الصوري
  - الصوري
  - المعامل الصوري
  - القيمة الصورية
  - العنصر النائب
  - Dummy Object
  - Dummy
  - Dummy parameter
  - Dummy value
  - Placeholder
tags:
  - test-doubles
  - unit-testing
  - xunit-patterns
  - test-readability
related:
  - بديل-الاختبار
  - بديل-الاختبار-الثابت
  - الكائن-المزيّف
  - جاسوس-الاختبار
  - الكائن-الفارغ
  - الكائن-الأم
  - باني-بيانات-الاختبار
  - مبدأ-فصل-الواجهات
---
# الكائن الصوري

## ملخص

الكائن الصوري معامل تمرره فقط لأن توقيعًا يتطلبه. يخزنه الكود قيد الاختبار أو يتجاهله، لكنه لا يستدعيه أبدًا على المسار الذي يمرّنه الاختبار. يبقي استخدام كائن صوري الإعداد غير ذي الصلة خارج الاختبار ويخبر القارئ، بنظرة، «هذا المعامل لا دور له فيما يُفحص». والكائن الصوري الجيد يفشل بصخب إن لمسه أي شيء.

## أسماء أخرى

الصوري (Dummy)، والمعامل الصوري (dummy parameter)، والقيمة الصورية (dummy value)، والعنصر النائب (placeholder). يسرد Gerard Meszaros هذه الأسماء في *xUnit Test Patterns*، حيث الكائن الصوري أبسط الأنواع الخمسة لـ[بدائل الاختبار](https://en.wikipedia.org/wiki/Test_double). ويجمعه مع أنماط القيم لأنه يُختار لعدم صلته لا لأي سلوك.

## الغرض

استيفاء معامل، أو حقل، أو معامل مُنشئ مطلوب بأرخص بديل ممكن حين تكون القيمة غير ذات صلة بالسلوك قيد الاختبار، وجعل عدم الصلة ذلك صريحًا.

## المشكلة

تريد اختبار أن فاتورة تجمع بنودها بشكل صحيح. يأخذ مُنشئ `Invoice` معامل `Customer`، لأن الفاتورة ستطبع في النهاية عنوان فوترة وتبحث عن شرط دفع. وبناء عميل حقيقي يعني بناء `Address`، وكائن `PaymentTerms`، و`CreditProfile`، الذي بدوره يريد عميل مكتب ائتمان. لا شيء من ذلك يؤثر في الحساب الذي جئت لاختباره.

فينمو الاختبار عشرة أسطر إعداد لا علاقة لها بمغزاه. والأسوأ أن تلك الأسطر تقول الشيء الخطأ: يرى القارئ عميلًا في لشبونة بشروط صافي 30 يومًا وحد ائتمان 5,000 يورو ويفترض بشكل معقول أن تلك التفاصيل تهم المجموع الفرعي. وحين يضيف أحد لاحقًا حقلًا مطلوبًا إلى `Customer`، ينكسر هذا الاختبار أيضًا، رغم أنه لم يهتم بالعملاء قط. ويسمّي Meszaros المشكلة العامة اختبارًا غامضًا: تُدفن التفاصيل الجوهرية للاختبار تحت العرضية.

ويحدث الشيء نفسه مع الخدمات. يأخذ `ParcelPlanner` مسجِّلًا، وعميل مقاييس، وعميل إنذارات في مُنشئه، وأنت تختبر دالة خالصة تقسم العناصر إلى طرود. بناء متعاونين حقيقيين، أو محاكيات مضبوطة بعناية، لكائنات لا تلمسها الدالة أبدًا جهد ضائع وضجيج مضلِّل.

## السياق والقوى المؤثرة

- **تثبّت احتياجات الإنتاج التوقيعات.** تتطلب المُنشئات والدوال معاملات قد لا يستخدمها مسار كود معين.
- **الاختبارات توثيق.** كل قيمة في اختبار توحي بأنها مهمة. والتفاصيل غير ذات الصلة تضلل القراء.
- **ينبغي أن تطابق كلفة الإعداد الصلة.** بناء كائنات متقنة لمعاملات غير مستخدمة يبطئ الكتابة والصيانة.
- **إساءة الاستخدام الصامتة خطرة.** إن استُخدم «صوري» سرًا، فقد ينجح الاختبار للسبب الخطأ.
- **تقاوم أنظمة الأنواع العناصر النائبة.** في TypeScript، يحتاج `null` أو `{}` عادةً تحويل نوع، والتحويل الكاذب قد يخفي اعتمادية حقيقية.

## الحل

مرر كائنًا يطابق النوع المطلوب، ولا يحمل حالة ذات معنى، ولا يفعل شيئًا. سمِّه حتى يعرف القارئ أنه عنصر نائب (`dummyCustomer`، و`unusedLogger`). ومثاليًا، اجعله يرمي خطأً وصفيًا إن وُصل إلى أي عضو، حتى يفشل الاختبار فورًا ويشير إلى السبب يوم يبدأ النظام قيد الاختبار الاعتماد عليه.

المشاركون:

- **النظام قيد الاختبار (SUT)**: الكود الذي يتطلب توقيعه المعامل.
- **نوع المتعاون المطلوب**: الواجهة أو الصنف الذي أُعلن به المعامل.
- **الكائن الصوري**: بديل من ذلك النوع لا يُستخدم استخدامًا ذا معنى أبدًا.
- **الاختبار**: يمرر الكائن الصوري ولا يؤكد إلا على سلوك لا يشمله.

يختلف الكائن الصوري عن البدائل الأخرى بما يُتوقع منه. يجب أن يعيد [بديل الاختبار الثابت](../بديل-الاختبار-الثابت/) قيمًا مفيدة، ويجب أن يسجل [جاسوس الاختبار](../جاسوس-الاختبار/) الاستدعاءات، ويجب أن يعمل [الكائن المزيّف](../الكائن-المزيّف/). أما الكائن الصوري فيكفي أن يوجد.

## البنية

```mermaid
flowchart LR
    T[Test] -->|creates| D["dummy Customer"]
    T -->|"new Invoice(dummy, taxPolicy)"| S[Invoice SUT]
    T -->|"addLine, subtotalCents"| S
    S -.->|"holds reference, never calls"| D
    D -.->|"throws if touched"| X[Descriptive error]
```

ينشئ الاختبار كائنًا صوريًا ويسلّمه إلى النظام قيد الاختبار بجانب المتعاونين المهمين. يحتفظ النظام قيد الاختبار بمرجع إلى الكائن الصوري لكنه، على المسار الذي يمرّنه الاختبار، لا يقرأ منه أو يستدعيه أبدًا. وإن لمسه تغيير مستقبلي، يرمي الكائن الصوري خطأً يسمّي نفسه والعضو الذي وُصل إليه.

## مثال

كود الإنتاج: فاتورة تحتاج عميلًا للعرض، وسياسة ضرائب للمجاميع.

```typescript
export interface Customer {
  readonly id: string;
  readonly billingAddress: { line1: string; city: string; country: string };
  paymentTermsDays(): number;
}

export interface TaxPolicy {
  rateFor(sku: string): number; // for example 0.23 for 23 percent
}

export class Invoice {
  private readonly lines: Array<{ sku: string; unitPriceCents: number; quantity: number }> = [];

  constructor(private readonly customer: Customer, private readonly taxPolicy: TaxPolicy) {}

  addLine(sku: string, unitPriceCents: number, quantity: number): void {
    if (quantity <= 0) throw new RangeError("quantity must be positive");
    this.lines.push({ sku, unitPriceCents, quantity });
  }

  subtotalCents(): number {
    return this.lines.reduce((sum, l) => sum + l.unitPriceCents * l.quantity, 0);
  }

  taxCents(): number {
    return this.lines.reduce(
      (sum, l) => sum + Math.round(l.unitPriceCents * l.quantity * this.taxPolicy.rateFor(l.sku)),
      0,
    );
  }

  dueDate(issuedOn: Date): Date {
    const due = new Date(issuedOn);
    due.setUTCDate(due.getUTCDate() + this.customer.paymentTermsDays());
    return due;
  }
}
```

مصنع كائنات صورية قابل لإعادة الاستخدام. يستخدم `Proxy` حتى يرمي أي وصول إلى خاصية استثناءً، مع استثناء لبضع عمليات بحث الرموز و`then` التي تجريها بيئات التشغيل ومكتبات التأكيد عند فحص قيمة أو انتظارها.

```typescript
export function dummy<T extends object>(name: string): T {
  return new Proxy({} as T, {
    get(_target, property) {
      if (typeof property === "symbol" || property === "then") return undefined;
      throw new Error(`Dummy ${name} was used: tried to access "${property}". Pass a real object, stub, or fake instead.`);
    },
  });
}
```

الاختبارات. تمرر اختبارات الحساب عميلًا صوريًا، واختبار تاريخ الاستحقاق، الذي يحتاج العميل فعلًا، يستخدم عقبًا أدنى بدلًا من ذلك.

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";

const flatTax: TaxPolicy = { rateFor: () => 0.2 };

test("subtotal sums unit price times quantity across lines", () => {
  const invoice = new Invoice(dummy<Customer>("customer"), flatTax);
  invoice.addLine("MUG-01", 1_250, 2);
  invoice.addLine("TEA-02", 899, 1);

  assert.equal(invoice.subtotalCents(), 3_399);
});

test("tax is computed per line and rounded to the cent", () => {
  const invoice = new Invoice(dummy<Customer>("customer"), flatTax);
  invoice.addLine("MUG-01", 1_249, 1);

  assert.equal(invoice.taxCents(), 250);
});

test("due date follows the customer's payment terms", () => {
  const net30: Customer = { ...dummy<Customer>("customer"), paymentTermsDays: () => 30 };
  const invoice = new Invoice(net30, dummy<TaxPolicy>("taxPolicy"));

  assert.deepEqual(invoice.dueDate(new Date("2026-04-01T00:00:00Z")), new Date("2026-05-01T00:00:00Z"));
});
```

في الاختبار الأخير فخ يستحق التوضيح: نشر الوكيل لا ينسخ إلا خصائصه الذاتية القابلة للتعداد، ولا خصائص لهذا الوكيل، فيكون `net30` كائنًا عاديًا بدالة واحدة. وإن قرأت `dueDate` لاحقًا `customer.billingAddress`، فستحصل على `undefined` بدلًا من خطأ. ذلك مقبول للعقب، لكنه يُظهر لماذا ينبغي تمرير الكائن الصوري كما هو وعدم «ملئه» جزئيًا أبدًا. وحين يحتاج اختبار بعض السلوك، اكتب [بديل الاختبار الثابت](../بديل-الاختبار-الثابت/) لائقًا.

هذه الفكرة نفسها مطبقة على مُنشئات الخدمات، حيث الكائنات الصورية أشيع:

```typescript
interface Logger { info(message: string, fields?: Record<string, unknown>): void }
interface Alerting { page(summary: string): Promise<void> }

export class ParcelPlanner {
  constructor(
    private readonly maxParcelGrams: number,
    private readonly logger: Logger,
    private readonly alerting: Alerting,
  ) {}

  split(items: ReadonlyArray<{ sku: string; grams: number }>): Array<Array<{ sku: string; grams: number }>> {
    const parcels: Array<Array<{ sku: string; grams: number }>> = [];
    let current: Array<{ sku: string; grams: number }> = [];
    let weight = 0;
    for (const item of [...items].sort((a, b) => b.grams - a.grams)) {
      if (item.grams > this.maxParcelGrams) throw new RangeError(`${item.sku} exceeds parcel limit`);
      if (weight + item.grams > this.maxParcelGrams) {
        parcels.push(current);
        current = [];
        weight = 0;
      }
      current.push(item);
      weight += item.grams;
    }
    if (current.length > 0) parcels.push(current);
    return parcels;
  }
}

test("items are packed heaviest first into parcels under the limit", () => {
  const planner = new ParcelPlanner(5_000, dummy<Logger>("logger"), dummy<Alerting>("alerting"));

  const parcels = planner.split([
    { sku: "KETTLE", grams: 1_800 },
    { sku: "CAST-IRON-PAN", grams: 3_900 },
    { sku: "MUG-01", grams: 400 },
  ]);

  assert.deepEqual(parcels.map((p) => p.map((i) => i.sku)), [["CAST-IRON-PAN"], ["KETTLE", "MUG-01"]]);
});
```

## متى تستخدمه

- يتطلب مُنشئ أو دالة متعاونًا لا يلمسه المسار قيد الاختبار أبدًا.
- بناء نسخة حقيقية من المعامل مكلف، أو يشمل اعتماديات غير مرتبطة، أو يدعو إلى تفاصيل غير ذات صلة.
- تريد أن يوصل الاختبار أن معاملًا غير ذي صلة، لا أن يترك القارئ يخمن فحسب.
- تريد إنذارًا مبكرًا إن أصبحت اعتمادية يُفترض أنها غير ذات صلة ذات صلة.
- تعدّ كائن تجهيزة (مثل طلب) تشمل حقوله المطلوبة كائنات لا يهتم بها الاختبار.

## متى لا تستخدمه

- يقرأ النظام قيد الاختبار بيانات من المعامل. استخدم [بديل الاختبار الثابت](../بديل-الاختبار-الثابت/) أو كائن قيمة حقيقيًا مبنيًا بـ[باني بيانات الاختبار](../باني-بيانات-الاختبار/).
- يحتاج الاختبار التحقق من استدعاء إلى المعامل. استخدم [جاسوس الاختبار](../جاسوس-الاختبار/) أو [الكائن الوهمي](../الكائن-الوهمي/).
- المعامل نوع قيمة بسيط، مثل سلسلة أو سجل صغير. قيمة حرفية مثل `"irrelevant-sku"` أوضح من وكيل.
- يحتاج كود الإنتاج نفسه متعاونًا غير ضار لا يفعل شيئًا، مثل مسجِّل يتخلص من المخرجات. ذلك [الكائن الفارغ](../الكائن-الفارغ/)، خيار تصميم إنتاجي بسلوك آمن، لا عنصر نائب اختباري يرمي استثناءً.
- تجد نفسك تمرر ثلاثة أو أربعة كائنات صورية لكل اختبار لصنف. ذلك يشير إلى مُنشئ يفعل الكثير؛ فكّر في تقسيم الصنف أو تطبيق [مبدأ فصل الواجهات](../مبدأ-فصل-الواجهات/).

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يزيل الإعداد غير ذي الصلة من الاختبارات | يتطلب تحويلات أنواع أو وكلاء في اللغات ذات الأنواع الساكنة |
| يصرّح أي المدخلات لا تهم | قد يخفي الكائن الصوري غير الرامي (مثل `{} as Customer`) الاستخدام الحقيقي |
| لا يكاد يكلف شيئًا لإنشائه | قد تحجب الكائنات الصورية المتكررة مشكلة تصميم في النظام قيد الاختبار |
| يكشف الكائن الصوري الرامي الاعتماديات الجديدة غير المتوقعة | قد تعرقل الوكلاء الرامية المصححات وأدوات الطباعة المنسقة التي تفحص الكائنات |
| يعزل الاختبارات عن تغييرات الأنواع غير ذات الصلة | قد تغطي الاختبارات بصمت أقل مما قُصد إن تغير مسار النظام قيد الاختبار |

التوتر المحوري بين الإيجاز والأمان. أقصر كائن صوري `null` أو `{} as Customer`: رمز واحد، وصفر مراسم، ولا حماية إن بدأ النظام قيد الاختبار استخدامه، وعندها يفشل الاختبار بـ`TypeError` غامض أو، أسوأ، ينجح بقراءة `undefined`. ويكلف الكائن الصوري الرامي دالة مساعدة مرة واحدة ثم يحوّل كل إساءة استخدام إلى خطأ واضح مسمّى. وفي TypeScript، اكتب تلك المساعدة مرة لكل قاعدة كود واستخدمها في كل مكان.

## ملاحظات التنفيذ

- **فضّل الرمي على الصمت.** تُترجم `null as unknown as Customer`، لكن إساءة الاستخدام تظهر بعيدًا عن السبب. ويسمّي الوكيل أعلاه الكائن الصوري والعضو.
- **دع مسابر بيئة التشغيل تمر.** تفحص مشغّلات الاختبارات، و`util.inspect`، و`await` الرموز وخاصية `then`. وإعادة `undefined` لتلك تتجنب الإخفاقات الزائفة.
- **سمِّ الكائنات الصورية حسب النية.** تخبر `dummy<Customer>("customer")` أو متغير يُسمى `anyCustomer` القراء أكثر من `customer`.
- **المعاملات الاختيارية تتفوق على الكائنات الصورية.** إن كان كود الإنتاج يعمل فعلًا دون متعاون، ففكّر في جعله اختياريًا بدلًا من إجبار كل مستدعٍ (واختبار) على تقديم واحد.
- **القيم الصورية أيضًا.** للمعاملات البدائية، يقترح Meszaros قيمًا حرفية بلا معنى بوضوح. تشير قيم مثل `"unused-order-id"` أو `-1` إلى عدم الصلة بوضوح الكائن الصوري نفسه.
- **مكتبات المحاكاة.** يتصرف المحاكي الصارم بلا توقعات كالكائن الصوري الرامي: أي استدعاء يُفشل الاختبار. ويتصرف المحاكي المتساهل كالكائن الصوري الصامت ويرث مخاطره.

## استخدامات معروفة

- يمرر مثال Meszaros القياسي `DummyCustomer` إلى مُنشئ `Invoice` عند اختبار البنود، وهو السيناريو نفسه في المثال أعلاه.
- كثيرًا ما تُستخدم `mock(Customer.class)` في Mockito كائنًا صوريًا في اختبارات Java: عنصر نائب يعيد قيمًا افتراضية حين يُستدعى.
- يمرر مستخدمو Jest وVitest عادةً عناصر نائبة `{} as Logger` أو `jest.fn()` لمتعاونين لا يمرّنهم الاختبار.
- يقدم توثيق `unittest.mock` في Python كائنات `sentinel`، عناصر نائبة فريدة تمررها الاختبارات عبر الكود وتقارنها بالهوية، وهي قريب وثيق للقيمة الصورية.

## أنماط ذات صلة

- [بديل الاختبار](../بديل-الاختبار/): المصطلح المظلة؛ والكائن الصوري البديل بلا سلوك إطلاقًا.
- [بديل الاختبار الثابت](../بديل-الاختبار-الثابت/): استخدمه حين يقرأ النظام قيد الاختبار فعلًا من المتعاون.
- [جاسوس الاختبار](../جاسوس-الاختبار/): استخدمه حين يجب أن يفحص الاختبار الاستدعاءات إلى المتعاون.
- [الكائن المزيّف](../الكائن-المزيّف/): استخدمه حين يحتاج النظام قيد الاختبار أن يعمل المتعاون.
- [الكائن الفارغ](../الكائن-الفارغ/): كائن إنتاجي بسلوك آمن لا يفعل شيئًا؛ والكائن الصوري عنصر نائب اختباري ينبغي ألا يُستخدم أبدًا.
- [الكائن الأم](../الكائن-الأم/): يقدم كائنات اختبار واقعية مسمّاة حين تكون القيم مهمة.
- [باني بيانات الاختبار](../باني-بيانات-الاختبار/): يبني كائنات بقيم افتراضية معقولة، كثيرًا خيار أفضل من الكائن الصوري لكائنات القيمة.
- [مبدأ فصل الواجهات](../مبدأ-فصل-الواجهات/): كثرة الكائنات الصورية لكل اختبار كثيرًا ما تشير إلى واجهة واسعة جدًا.

## المراجع وقراءات إضافية

- Gerard Meszaros، *xUnit Test Patterns: Refactoring Test Code*، Addison-Wesley، 2007. <https://www.informit.com/store/xunit-test-patterns-refactoring-test-code-9780131495050>
- Gerard Meszaros، «Dummy Object»، xunitpatterns.com. <http://xunitpatterns.com/Dummy%20Object.html>
- Martin Fowler، «Mocks Aren't Stubs»، martinfowler.com، 2007. <https://martinfowler.com/articles/mocksArentStubs.html>
- Martin Fowler، «TestDouble»، martinfowler.com، 2006. <https://martinfowler.com/bliki/TestDouble.html>
- Google Testing Blog، «Testing on the Toilet: Know Your Test Doubles»، 2013. <https://testing.googleblog.com/2013/07/testing-on-toilet-know-your-test-doubles.html>
- Titus Winters وTom Manshreck وHyrum Wright (محررون)، *Software Engineering at Google*، O'Reilly، 2020، الفصل 13، «Test Doubles». <https://abseil.io/resources/swe-book/html/ch13.html>
- Microsoft، «Unit testing best practices for .NET»، Microsoft Learn. <https://learn.microsoft.com/en-us/dotnet/core/testing/unit-testing-best-practices>
- MDN Web Docs، «Proxy». <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Proxy>
