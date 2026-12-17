---
title: بديل الاختبار الثابت
slug: بديل-الاختبار-الثابت
category: testing
kind: pattern
summary: استبدل متعاونًا بكائن يعيد إجابات معلبة، حتى يستطيع الاختبار وضع الكود قيد الاختبار في أي موقف، بما فيه الأخطاء، دون لمس الاعتمادية الحقيقية.
aliases:
  - بديل الاختبار الثابت
  - العقب
  - المستجيب
  - المخرّب
  - Test Stub
  - Stub
  - Responder
  - Saboteur
tags:
  - unit-testing
  - test-doubles
  - isolation
  - state-verification
related:
  - بديل-الاختبار
  - الكائن-الوهمي
  - جاسوس-الاختبار
  - الكائن-المزيّف
  - الكائن-الصوري
  - محاكاة-الخدمات
  - حقن-التبعيات
  - فصل-الأوامر-عن-الاستعلامات
---
# بديل الاختبار الثابت

## ملخص

عقب الاختبار [بديل الاختبار](../بديل-الاختبار/) يجيب عن الاستدعاءات التي يجريها النظام قيد الاختبار (SUT) بقيم يختارها الاختبار. يتحكم في *المدخلات غير المباشرة* للنظام قيد الاختبار: البيانات والأخطاء التي يتلقاها من متعاونيه لا من معاملاته الخاصة. ولا تفحص العقب شيئًا بنفسها؛ بل يؤكد الاختبار على ما يفعله النظام قيد الاختبار بالإجابات. وهي أبسط البدائل، وفي معظم المجموعات، أشيعها.

## أسماء أخرى

العقب (Stub). ويسمّي Meszaros نكهتين: **المستجيب** (responder) يعيد قيمًا صالحة (سعرًا ناجحًا، أو عميلًا موجودًا)، و**المخرّب** (saboteur) يعيد أخطاء أو يرمي استثناءات، لدفع النظام قيد الاختبار في مسارات فشله. ولا تخلط عقب الاختبار بـ[عقب الدالة](https://en.wikipedia.org/wiki/Method_stub)، التنفيذ المؤقت الذي تكتبه في كود الإنتاج ريثما يكتمل الحقيقي.

## الغرض

جعل سلوك النظام قيد الاختبار تحت مجموعة معينة من استجابات المتعاونين قابلًا للاختبار والتكرار، باستبدال أولئك المتعاونين بكائنات يتحكم الاختبار في استجاباتها كليًا.

## المشكلة

تعرض صفحة دفع أرخص خيار شحن يصل ضمن نافذة التسليم الموعودة. وخلفها، تطلب خدمة شحن عروض أسعار من ثلاث شركات نقل عبر واجهاتها البرمجية بـHTTP وتختار الأفضل. القواعد بسيطة الصياغة ومليئة بالحالات الحدية: يجب تخطي شركة نقل معطلة، ويجب تجاهل العروض الأبطأ من النافذة، وتحتاج التعادلات فائزًا حتميًا، وإن لم تستطع أي شركة نقل التسليم في الوقت، يجب أن يُظهر الدفع خطأً واضحًا بدلًا من سعر صفر.

اختبار هذه القواعد مقابل شركات النقل الحقيقية ميؤوس منه. تعيد واجهاتها التجريبية أي أسعار تشاء، وتتغير دون إشعار، ولا تكون معطلة أبدًا في الوقت المناسب حين تحتاج اختبار فرع «شركة النقل معطلة». ولا تستطيع جعل شركتين تعيدان السعر نفسه لاختبار تعادل. ويستغرق كل اختبار ثواني من وقت الشبكة.

المنطق الذي تريد اختباره يعيش كليًا في خدمة الشحن. وما تحتاجه من شركات النقل مجرد مدخلات: سعر ووقت عبور، أو خطأ. وتريد إملاء تلك المدخلات.

## السياق والقوى المؤثرة

- **يعتمد سلوك النظام قيد الاختبار على ما يعيده المتعاونون.** تقود المدخلات غير المباشرة الفروع حسب موجود أو غير موجود، ورخيص أو غالٍ، ونجاح أو فشل.
- **يصعب توجيه المتعاونين الحقيقيين.** جعل خدمة بعيدة تعيد خطأً محددًا، أو نتيجة فارغة، أو قيمة حالة حدية عند الطلب كثيرًا ما يكون مستحيلًا.
- **مسارات الفشل الأهم والأقل اختبارًا.** انتهاء المهل، والانقطاعات، والبيانات المشوهة هي مصدر حوادث الإنتاج.
- **ينبغي أن تؤكد الاختبارات على النتائج، لا على كيفية بلوغها.** فحص أي الاستعلامات أجراها النظام قيد الاختبار يقرن الاختبار بتفاصيل التنفيذ.
- **لا تعرف العقب إلا ما تخبرها به.** العقب الذي يعيد شكلًا لا ينتجه المتعاون الحقيقي أبدًا يصنع اختبارًا لا يثبت شيئًا.

## الحل

اجعل النظام قيد الاختبار يعتمد على واجهة للمتعاون ومرر، في الاختبار، كائنًا ينفذ تلك الواجهة بإعادة قيم معدّة. ثم يقوم الاختبار بما يلي:

1. **يضبط العقب** بالاستجابات التي يحتاجها السيناريو، إما مكتوبة حرفيًا في صنف عقب صغير أو مضبوطة عبر عقب قابل للضبط.
2. **يمرّن النظام قيد الاختبار**، الذي يستدعي العقب ويتلقى الاستجابات المعلبة كأنها جاءت من المتعاون الحقيقي.
3. **يتحقق من نتيجة النظام قيد الاختبار أو حالته.** ولا دور للعقب في التحقق.

المشاركون:

- **النظام قيد الاختبار**: الكود الذي يعتمد منطقه على إجابات المتعاون.
- **واجهة المتعاون**: الدور الذي يستعلم منه النظام قيد الاختبار، مثل `CarrierRates`.
- **عقب الاختبار**: ينفذ الواجهة ويعيد القيم أو الأخطاء التي اختارها الاختبار. يعيد المستجيب قيمًا؛ ويفشل المخرّب.
- **الاختبار**: يضبط العقب، ويمرّن النظام قيد الاختبار، ويؤكد على النتيجة.

يتعلق التمييز عن البدائل المجاورة بالاتجاه. يغذي العقب البيانات *إلى* النظام قيد الاختبار. ويراقب [جاسوس الاختبار](../جاسوس-الاختبار/) و[الكائن الوهمي](../الكائن-الوهمي/) الاستدعاءات الخارجة *من* النظام قيد الاختبار. ويغذي [الكائن المزيّف](../الكائن-المزيّف/) البيانات إلى الداخل أيضًا، لكن عبر تنفيذ عامل بحالة حقيقية (مخزن في الذاكرة تكتب إليه وتقرأ منه)، بينما يعيد العقب ببساطة ما قيل له. وتقترن العقب بشكل طبيعي بـ[فصل الأوامر عن الاستعلامات](../فصل-الأوامر-عن-الاستعلامات/): ضع عقبًا للاستعلامات، وتحقق من الأوامر بجاسوس أو محاكٍ.

## البنية

```mermaid
sequenceDiagram
    participant Test
    participant SUT as Shipping service
    participant A as Stub carrier A (responder)
    participant B as Stub carrier B (saboteur)
    Test->>A: configure: 899 cents, 2 days
    Test->>B: configure: throw "carrier down"
    Test->>SUT: choose(parcel)
    SUT->>A: quote(parcel)
    A-->>SUT: 899 cents, 2 days
    SUT->>B: quote(parcel)
    B-->>SUT: error
    SUT-->>Test: carrier A at 899 cents
    Test->>Test: assert on the returned choice
```

الأسهم الداخلة إلى العقب أثناء التمرين استدعاءات يجريها النظام قيد الاختبار؛ ولا يفحصها الاختبار أبدًا. والتأكيد الوحيد على ما أعاده النظام قيد الاختبار، وهذا مغزى الاختبار القائم على العقب: يتحكم العقب في المدخلات، وتخبرك مخرجات النظام قيد الاختبار نفسه هل منطقه صحيح.

## مثال

تستعلم خدمة الشحن من كل شركة نقل بالتوازي، وتتجاهل الإخفاقات والعروض البطيئة، وتختار الأرخص. وتكسر التعادلات بوقت العبور ثم باسم شركة النقل، فتكون النتيجة حتمية.

```typescript
// cheapest-shipping.ts
export interface Parcel { weightGrams: number; destinationPostcode: string }
export interface CarrierQuote { carrier: string; amountCents: number; transitDays: number }

export interface CarrierRates {
  readonly carrier: string;
  quote(parcel: Parcel): Promise<CarrierQuote>;
}

export class NoCarrierAvailableError extends Error {
  constructor(readonly maxDays: number, readonly failures: readonly string[]) {
    super(`No carrier can deliver within ${maxDays} days`);
    this.name = "NoCarrierAvailableError";
  }
}

export class CheapestShipping {
  constructor(private readonly carriers: readonly CarrierRates[], private readonly maxDays: number) {}

  async choose(parcel: Parcel): Promise<CarrierQuote> {
    const results = await Promise.allSettled(this.carriers.map((c) => c.quote(parcel)));
    const failures: string[] = [];
    const eligible: CarrierQuote[] = [];
    results.forEach((result, i) => {
      if (result.status === "rejected") failures.push(this.carriers[i]!.carrier);
      else if (result.value.transitDays <= this.maxDays) eligible.push(result.value);
    });
    if (eligible.length === 0) throw new NoCarrierAvailableError(this.maxDays, failures);
    return eligible.toSorted(
      (a, b) => a.amountCents - b.amountCents || a.transitDays - b.transitDays || a.carrier.localeCompare(b.carrier),
    )[0]!;
  }
}
```

العقب دوال صغيرة جدًا. واحدة تصنع مستجيبًا، وواحدة مخرّبًا، وواحدة عقبًا قابلًا للضبط تعتمد إجابته على المدخل:

```typescript
// carrier-stubs.ts
import type { CarrierQuote, CarrierRates, Parcel } from "./cheapest-shipping.js";

export const responder = (carrier: string, amountCents: number, transitDays = 2): CarrierRates => ({
  carrier,
  quote: async () => ({ carrier, amountCents, transitDays }),
});

export const saboteur = (carrier: string, error: Error = new Error(`${carrier} unavailable`)): CarrierRates => ({
  carrier,
  quote: async () => {
    throw error;
  },
});

// Configurable stub: price by weight band, like a real rate card.
export const rateCard = (carrier: string, bands: Array<[maxGrams: number, cents: number]>, transitDays = 3): CarrierRates => ({
  carrier,
  quote: async (parcel: Parcel): Promise<CarrierQuote> => {
    const band = bands.find(([maxGrams]) => parcel.weightGrams <= maxGrams);
    if (!band) throw new Error(`${carrier} does not take parcels over ${bands.at(-1)?.[0]} g`);
    return { carrier, amountCents: band[1], transitDays };
  },
});
```

يُقرأ كل اختبار جدولًا صغيرًا لسلوك شركات النقل يليه توقع واحد عن الاختيار:

```typescript
// cheapest-shipping.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { CheapestShipping, NoCarrierAvailableError, type Parcel } from "./cheapest-shipping.js";
import { rateCard, responder, saboteur } from "./carrier-stubs.js";

const parcel: Parcel = { weightGrams: 1_200, destinationPostcode: "97201" };

test("picks the cheapest carrier", async () => {
  const shipping = new CheapestShipping([responder("parcelco", 1_099), responder("swiftship", 899)], 5);

  const choice = await shipping.choose(parcel);

  assert.equal(choice.carrier, "swiftship");
});

test("skips a carrier that is down", async () => {
  const shipping = new CheapestShipping([saboteur("swiftship"), responder("parcelco", 1_099)], 5);

  const choice = await shipping.choose(parcel);

  assert.deepEqual(choice, { carrier: "parcelco", amountCents: 1_099, transitDays: 2 });
});

test("ignores quotes slower than the delivery window", async () => {
  const shipping = new CheapestShipping([responder("slowpost", 499, 7), responder("parcelco", 1_099, 3)], 5);

  const choice = await shipping.choose(parcel);

  assert.equal(choice.carrier, "parcelco");
});

test("breaks a price tie by speed", async () => {
  const shipping = new CheapestShipping([responder("parcelco", 899, 4), responder("swiftship", 899, 1)], 5);

  const choice = await shipping.choose(parcel);

  assert.equal(choice.carrier, "swiftship");
});

test("uses the carrier's weight band", async () => {
  const shipping = new CheapestShipping([rateCard("parcelco", [[1_000, 699], [5_000, 1_299]])], 5);

  const choice = await shipping.choose(parcel);

  assert.equal(choice.amountCents, 1_299);
});

test("reports which carriers failed when none can deliver", async () => {
  const shipping = new CheapestShipping([saboteur("swiftship"), responder("slowpost", 499, 9)], 5);

  await assert.rejects(shipping.choose(parcel), (error: unknown) => {
    assert.ok(error instanceof NoCarrierAvailableError);
    assert.deepEqual(error.failures, ["swiftship"]);
    return true;
  });
});
```

لاحظ ما لا تفعله هذه الاختبارات: لا يسأل أي منها هل استُدعيت `quote`، أو كم مرة. إن خزّنت خدمة الشحن العروض مؤقتًا لاحقًا أو استدعت شركات النقل بترتيب مختلف، يظل كل اختبار ناجحًا، لأن كلًّا منها لا يفحص إلا النتيجة. وهذا السبب الرئيسي لتفضيل العقب على المحاكيات للمتعاونين الذين يجيبون عن أسئلة.

## متى تستخدمه

- يتفرع منطق النظام قيد الاختبار حسب ما يعيده متعاون، وتحتاج تمرين كل فرع.
- تحتاج مدخلات فشل (أخطاء، وانتهاء مهل، ونتائج فارغة، وبيانات مشوهة) لا يستطيع المتعاون الحقيقي إنتاجها عند الطلب. والمخرّبون أرخص طريقة لاختبار معالجة الأخطاء.
- المتعاون غير حتمي، مثل ساعة، أو مصدر أرقام عشوائية، أو تغذية أسعار حية، ويحتاج الاختبار قيمة ثابتة.
- المتعاون بطيء، أو بعيد، أو لم يُبنَ بعد، ولا تهم إلا إجاباته للمنطق قيد الاختبار.
- المتعاون استعلام، بمعنى [فصل الأوامر عن الاستعلامات](../فصل-الأوامر-عن-الاستعلامات/)، فلا أثر جانبي للتحقق منه.

## متى لا تستخدمه

- النتيجة التي تهمك استدعاء يجريه النظام قيد الاختبار، مثل إرسال رسالة أو الخصم من بطاقة. لا يستطيع العقب رصده؛ استخدم [جاسوس الاختبار](../جاسوس-الاختبار/) أو [الكائن الوهمي](../الكائن-الوهمي/).
- للمتعاون حالة ذات معنى عبر الاستدعاءات، مثل مستودع يكتب إليه النظام قيد الاختبار ثم يقرأ منه لاحقًا. يصبح وضع عقب لكل استدعاء مملًا وهشًا؛ ويمثله [الكائن المزيّف](../الكائن-المزيّف/) أفضل.
- المتعاون الحقيقي سريع وحتمي، مثل كائن قيمة أو حساب خالص. استخدمه.
- غرض الاختبار فحص التكامل نفسه: صيغة طلب HTTP، أو SQL، أو تحليل الاستجابة. يستبدل العقب بالضبط الكود الذي تحتاج اختباره. استخدم الاعتمادية الحقيقية أو خادم عقب على مستوى الشبكة ([محاكاة الخدمات](../محاكاة-الخدمات/)).
- لا يستدعي النظام قيد الاختبار المتعاون أبدًا في هذا الاختبار. مرر [الكائن الصوري](../الكائن-الصوري/)، الذي يصرّح بتلك النية بوضوح أكبر.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يضع النظام قيد الاختبار في أي موقف، بما فيه الإخفاقات النادرة، عند الطلب | قد تختلف الإجابات المعلبة عما يعيده المتعاون الحقيقي |
| الاختبارات سريعة وحتمية | تنجح الاختبارات حتى حين يكون التكامل مع المتعاون الحقيقي معطوبًا |
| التأكيدات على النتائج، فتنجو الاختبارات من إعادة الهيكلة | تصبح العقب ذات المنطق المعقد تنفيذًا ثانيًا للصيانة |
| أبسط نوع من البدائل كتابةً وقراءة | يشير وضع عقب لسلاسل استدعاءات عميقة إلى تصميم مفرط الاقتران، وقد يخفيه |
| يعمل مكتوبًا يدويًا أو بأي مكتبة بدائل | تجعل الاستدعاءات الكثيرة ذات العقب في كل اختبار من الصعب رؤية أي مدخل يهم |

التوتر المحوري بين التحكم والواقعية. يعطيك العقب تحكمًا كاملًا فيما يراه النظام قيد الاختبار، وهذا ما يجعل الحالات الحدية قابلة للاختبار، وهو خيال كامل، ولهذا لا يستطيع التقاط سوء فهم للمتعاون الحقيقي. أبقِ الخيال صادقًا ببناء استجابات العقب من الأنواع نفسها التي يعيدها المحوّل الحقيقي، وإبقاء العقب غبية (لا منطق يتجاوز اختيار إجابة)، وتغطية المحوّل الحقيقي بمجموعة أصغر من اختبارات التكامل أو العقود.

## ملاحظات التنفيذ

- **أبقِ العقب غبية.** ينبغي أن يختار العقب إجابة، لا أن يحسبها. وحين ينمو في العقب منطق حقيقي، يصبح لديك [الكائن المزيّف](../الكائن-المزيّف/)؛ فاجعله كذلك عمدًا واختبره.
- **لا تؤكد على العقب.** التحقق من أن استعلامًا ذا عقب استُدعي يكرر تأكيد النتيجة ويقرن الاختبار بالتنفيذ. وإن شعرت بالحاجة، فالاستدعاء على الأرجح أمر، وتريد جاسوسًا.
- **سمِّ المستجيبين والمخرّبين.** تجعل الدوال المساعدة مثل `responder` و`saboteur` سيناريو كل اختبار مقروءًا في سطر واحد.
- **ضع العقب عند حدك أنت.** ضع عقبًا لواجهة `CarrierRates` الخاصة بك، لا لعميل HTTP داخل المحوّل. فوضع عقب لدوال مكتبة طرف ثالث يرمّز تخمينات عن كيفية تصرفها.
- **استخدم قيمًا واقعية.** الأسعار، والمعرّفات، والتواريخ التي تبدو حقيقية تجعل الإخفاقات أسهل فهمًا وتتجنب التطابقات العرضية مع القيم الافتراضية مثل `0` أو السلاسل الفارغة.
- **ضع عقبًا للوقت والعشوائية عند المصدر.** احقن ساعة ومولّد معرّفات، ومرر الثابتة منها في الاختبارات، بدلًا من ترقيع المتغيرات العامة.
- **عقب المكتبات لا بأس بها.** تنشئ `fn().mockResolvedValue(...)` في Jest وVitest، و`stub().resolves(...)` في Sinon، و`when(...).thenReturn(...)` في Mockito، و`Setup(...).Returns(...)` في Moq كلها عقبًا. وفضّل المكتوبة يدويًا حين تكون بالقصر نفسه، لأنها مفحوصة الأنواع كليًا ولا تحتاج معرفة بإطار لقراءتها.

## استخدامات معروفة

- يعرّف كتاب *xUnit Test Patterns* لـGerard Meszaros عقب الاختبار مع متغيري المستجيب والمخرّب، والشكلين القابل للضبط والمكتوب حرفيًا.
- توفر مكتبة Sinon.JS الدالة `sinon.stub()` مع `returns`، و`resolves`، و`throws`، و`rejects` لعقب المستجيب والمخرّب كليهما.
- العبارتان `when(...).thenReturn(...)` و`thenThrow(...)` في Mockito الطريقة القياسية لوضع العقب في Java.
- تضع WireMock وأدوات مشابهة عقبًا لخدمات HTTP كاملة على مستوى الشبكة، وهي الفكرة نفسها مطبقة عند حد العملية.
- تميّز أفضل ممارسات اختبار الوحدات في .NET من Microsoft العقب عن المحاكيات وتوصي بتسمية بدائل الاختبار حسب دورها.

## أنماط ذات صلة

- [بديل الاختبار](../بديل-الاختبار/): الفئة المظلة؛ والعقب البديل الذي يقدم المدخلات.
- [الكائن الوهمي](../الكائن-الوهمي/): يتحقق من الاستدعاءات الصادرة؛ استخدمه حيث لا يستطيع العقب رصد النتيجة.
- [جاسوس الاختبار](../جاسوس-الاختبار/): يسجل الاستدعاءات الصادرة لتأكيدات لاحقة؛ وكثيرًا ما يقترن بالعقب للاستعلامات.
- [الكائن المزيّف](../الكائن-المزيّف/): تنفيذ عامل خفيف، أفضل من العقب حين يكون للمتعاون حالة.
- [الكائن الصوري](../الكائن-الصوري/): يملأ معاملًا لا يُستخدم أبدًا، حيث سيكون حتى العقب أكثر من اللازم.
- [محاكاة الخدمات](../محاكاة-الخدمات/): وضع العقب على مستوى الشبكة، لخدمات بعيدة كاملة.
- [حقن التبعيات](../حقن-التبعيات/): كيف يدخل العقب إلى النظام قيد الاختبار.
- [فصل الأوامر عن الاستعلامات](../فصل-الأوامر-عن-الاستعلامات/): ضع عقبًا للاستعلامات، وتحقق من الأوامر.

## المراجع وقراءات إضافية

- Gerard Meszaros، *xUnit Test Patterns: Refactoring Test Code*، Addison-Wesley، 2007. انظر «Test Stub». <http://xunitpatterns.com/Test%20Stub.html>
- Martin Fowler، «Mocks Aren't Stubs»، martinfowler.com. <https://martinfowler.com/articles/mocksArentStubs.html>
- Martin Fowler، «TestDouble»، martinfowler.com، 2006. <https://martinfowler.com/bliki/TestDouble.html>
- Vladimir Khorikov، *Unit Testing Principles, Practices, and Patterns*، Manning، 2020. يميز العقب (التفاعلات الواردة) عن المحاكيات (التفاعلات الصادرة). <https://www.manning.com/books/unit-testing>
- Steve Freeman وNat Pryce، *Growing Object-Oriented Software, Guided by Tests*، Addison-Wesley، 2009. <http://www.growing-object-oriented-software.com/>
- Microsoft، «Best practices for writing unit tests»، توثيق .NET. <https://learn.microsoft.com/en-us/dotnet/core/testing/unit-testing-best-practices>
- Roy Osherove، *The Art of Unit Testing*، الطبعة الثانية، Manning، 2013.
- ويكيبيديا، «Test double». <https://en.wikipedia.org/wiki/Test_double>
