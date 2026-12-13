---
title: اختبار التشويش
slug: اختبار-التشويش
category: testing
kind: pattern
summary: غذِّ برنامجًا بكميات كبيرة من المدخلات المولّدة تلقائيًا، المشوّهة أو غير المتوقعة، وراقب الانهيارات، والتعليق، والثوابت المكسورة.
aliases:
  - اختبار التشويش
  - التشويش
  - الاختبار الضبابي
  - Fuzz Testing
  - Fuzzing
  - Fuzz
tags:
  - robustness
  - security
  - input-handling
  - automation
related:
  - الاختبار-القائم-على-الخصائص
  - اختبار-الطفرات
  - التحقق-من-المدخلات
  - حلّل-لا-تتحقق
  - هندسة-الفوضى
  - هرم-الاختبار
  - صندوق-الرمل
---
# اختبار التشويش

## ملخص

يرمي اختبار التشويش أعدادًا هائلة من المدخلات المولّدة على برنامج، معظمها غريب أو معطوب، ويعلّم أي مدخل يجعله ينهار، أو يعلق، أو يستنفد الذاكرة، أو ينتهك ثابتًا مصرّحًا به. وتحوّر أدوات التشويش الحديثة مجموعة من المدخلات المثالية وتستخدم تغذية راجعة من تغطية الكود للاحتفاظ بالتحويرات التي تصل إلى كود جديد، فتستكشف مسارات عميقة لن يفكر أي إنسان في كتابة اختبار لها.

## أسماء أخرى

التشويش (Fuzzing)، أو ببساطة fuzz. ويسمّي التشويش الموجه بالتغطية والتشويش الرمادي المتغير الحديث السائد.

## الغرض

إيجاد المدخلات التي لم يُصمم كودك لها قبل أن يجدها مهاجم، أو ملف تالف، أو عميل سيئ الحظ، وتحويل كلٍّ منها إلى اختبار انحدار قابل للتكرار.

## المشكلة

يستورد نظام مستودعك أوامر الشراء ملفات CSV من عشرات الموردين. للمحلل مجموعة اختبارات وحدات متينة: أسطر سليمة التكوين، وحقل مفقود، وكمية سالبة، وسعر بمنازل عشرية كثيرة جدًا. تنجح كل حالة. ثم تكتب أداة التصدير لدى مورد `1e21` في عمود الكمية، فيقبلها المستورد عددًا صحيحًا ويحاول حجز سكستليون وحدة. وبعد أسبوع يحتوي ملف آخر `N/A` في عمود السعر، فيخزن المحلل `NaN` سعرًا للوحدة، ما يسمم كل إجمالي فاتورة يلمسه.

كانت كل علة واضحة بعد وقوعها وغير مرئية قبلها. لا تفحص الاختبارات القائمة على الأمثلة إلا الحالات التي تخيلها مؤلفها، وتخيّل المؤلف المدخلات التي كُتب الكود لمعالجتها. وفضاء النصوص هائل، والخطرة منها (الترميزات الغريبة، والأرقام المتطرفة، والفواصل المضمنة، ومحارف التحكم، والحقول الطويلة جدًا) تعيش حيث لا تنظر.

وللكود الذي يحلل بيانات غير موثوقة، الرهانات أعلى. في اللغات غير الآمنة للذاكرة هذه هي المدخلات التي تصبح [فيضانات مخازن مؤقتة](https://en.wikipedia.org/wiki/Buffer_overflow) وتنفيذ كود عن بعد؛ وفي اللغات المُدارة تصبح حجب خدمة، وإفساد بيانات، و[حجب خدمة عبر التعابير النمطية](https://en.wikipedia.org/wiki/Regular_expression_denial_of_service).

## السياق والقوى المؤثرة

- **فضاءات المدخلات شاسعة.** لا تستطيع تعدادها، وحدسك عن المدخلات المهمة منحاز بكيفية كتابتك للكود.
- **يُرفض المدخل العشوائي غالبًا مبكرًا.** نادرًا ما يتجاوز الضجيج الخالص فحص الصياغة الأول، فلا يختبر التشويش الساذج إلا الباب الأمامي.
- **كثيرًا لا يوجد مخرج متوقع دقيق.** لمدخل عشوائي نادرًا ما تعرف الإجابة الصحيحة، فتحتاج [مراجع اختبار](https://en.wikipedia.org/wiki/Test_oracle) أرخص: «لا ينهار»، و«لا يعلق»، و«يعود سالمًا ذهابًا وإيابًا»، و«يطابق تنفيذًا مرجعيًا».
- **وقت الآلة رخيص؛ ووقت البشر ليس كذلك.** تستطيع أداة تشويش تشغيل ملايين التنفيذات في الساعة دون إشراف.
- **يجب أن تكون الاكتشافات قابلة للتنفيذ.** المدخل الفاشل بحجم 40 كيلوبايت صعب التصحيح؛ والمقلّص إلى 6 بايتات سهل.
- **ميزانيات التكامل المستمر (CI) محدودة.** يعمل التشويش الفعال لساعات أو أيام، وهذا لا يلائم فحص طلب سحب.

## الحل

اكتب *هدف تشويش* صغيرًا: دالة تأخذ بايتات اعتباطية أو نصًا، وتمررها إلى الكود قيد الاختبار، ولا تفشل إلا حين يحدث شيء خاطئ حقًا. ثم دع محرك تشويش يستدعيها ملايين المرات.

المشاركون:

- **هدف التشويش (الحاضنة)**: يكيّف المدخل الخام مع الكود قيد الاختبار ويؤكد الثوابت. يجب أن يكون سريعًا، وحتميًا، وخاليًا من الآثار الجانبية التي تستمر بين الاستدعاءات.
- **مجموعة البذور**: مجموعة مدخلات مثالية واقعية (ملفات صالحة، وطلبات مسجلة) تعطي أداة التشويش بداية متقدمة تتجاوز الباب الأمامي للمحلل.
- **محرك التحوير أو المولّد**: ينتج مدخلات جديدة بقلب البتات، أو إدراج قيم «مثيرة للاهتمام»، أو وصل مدخلات المجموعة، أو، في أدوات التشويش القائمة على القواعد النحوية، التوليد من قواعد الصيغة.
- **التغذية الراجعة**: أدوات تغطية تخبر المحرك هل وصل مدخل إلى كود جديد. وتُضاف المدخلات التي تفعل ذلك إلى المجموعة. وهذا ما يجعل أدوات التشويش الحديثة فعالة.
- **المرجع**: ما يُعد فشلًا. الانهيارات والاستثناءات غير الملتقطة هي الأساس. وتحوّل المعقّمات مثل [AddressSanitizer](https://en.wikipedia.org/wiki/AddressSanitizer) أخطاء الذاكرة الصامتة إلى انهيارات؛ وتحوّل تأكيداتك الخاصة الأخطاء المنطقية إلى انهيارات.
- **المقلِّص ومخزن الانهيارات**: يقلّصان كل مدخل فاشل إلى مُعيد إنتاج صغير ويحفظانه، حتى يصبح اختبار انحدار دائمًا.

تأتي التقنية من فصل دراسات عليا عام 1988 درّسه Barton Miller في جامعة Wisconsin، نُشر عام 1990 بواسطة Miller وLars Fredriksen وBryan So. مرروا محارف عشوائية إلى أدوات UNIX القياسية فانهار أو علق قرابة ربعها إلى ثلثها. وحوّل التوجيه بالتغطية، الذي نشرته أداة American Fuzzy Lop (AFL) لـMichał Zalewski ومكتبة libFuzzer في LLVM، التقنية إلى ممارسة هندسية سائدة.

## البنية

```mermaid
flowchart LR
    Seeds[Seed corpus] --> Corpus[(Corpus)]
    Corpus --> Pick[Pick an input]
    Pick --> Mutate[Mutate]
    Mutate --> Target[Fuzz target]
    Target -->|new coverage| Corpus
    Target -->|crash, hang, or invariant broken| Minimize[Minimize]
    Minimize --> Crashes[(Crash store)]
    Crashes --> Regression[Regression tests]
```

يختار المحرك مرارًا مدخلًا من المجموعة، ويحوّره، ويشغّل الهدف. إن وصل التشغيل إلى كود لم يصل إليه أي مدخل سابق، ينضم المدخل الجديد إلى المجموعة ويصبح نقطة انطلاق لتحوير إضافي. وإن فشل التشغيل، يقلّص المحرك المدخل إلى أصغر نسخة لا تزال تفشل ويخزنها. ويصلح المطورون العلة ويودعون مُعيد الإنتاج اختبار وحدة عاديًا، حتى لا تعود العلة نفسها.

## مثال

هذا محلل سطر الطلب من بيان المشكلة، بعلله كما هي.

```typescript
// src/order-import.ts
export class OrderImportError extends Error {
  constructor(message: string, readonly line: string) {
    super(message);
    this.name = "OrderImportError";
  }
}

export interface OrderLine {
  sku: string;
  quantity: number;
  unitPriceCents: number;
}

const SKU_PATTERN = /^[A-Z0-9][A-Z0-9-]{2,31}$/;

export function parseOrderLine(line: string): OrderLine {
  const fields = line.split(",").map((field) => field.trim());
  if (fields.length !== 3) throw new OrderImportError("expected 3 fields", line);

  const [sku, rawQuantity, rawPrice] = fields as [string, string, string];
  if (!SKU_PATTERN.test(sku)) throw new OrderImportError("invalid SKU", line);

  const quantity = Number(rawQuantity);
  if (!Number.isInteger(quantity) || quantity < 1) {
    throw new OrderImportError("invalid quantity", line);
  }

  const unitPriceCents = Math.round(Number(rawPrice) * 100);
  return { sku, quantity, unitPriceCents };
}

export function formatOrderLine(order: OrderLine): string {
  return `${order.sku},${order.quantity},${(order.unitPriceCents / 100).toFixed(2)}`;
}
```

يصرّح المرجع بما يجب أن يصدق دائمًا. ولا يحتاج أبدًا معرفة الإجابة الصحيحة لمدخل محدد: الرفض بـ`OrderImportError` مقبول دائمًا، وأي استثناء آخر علة، وأي سطر مقبول يجب أن يحقق الثوابت وينجو من رحلة تنسيق وإعادة تحليل.

```typescript
// fuzz/order-line.oracle.ts
import { isDeepStrictEqual } from "node:util";
import {
  formatOrderLine,
  OrderImportError,
  parseOrderLine,
  type OrderLine,
} from "../src/order-import.js";

export function checkOrderLine(line: string): string | null {
  let parsed: OrderLine;
  try {
    parsed = parseOrderLine(line);
  } catch (error) {
    return error instanceof OrderImportError ? null : `unexpected ${String(error)}`;
  }
  if (!Number.isSafeInteger(parsed.quantity) || parsed.quantity < 1) {
    return `quantity out of range: ${parsed.quantity}`;
  }
  if (!Number.isSafeInteger(parsed.unitPriceCents) || parsed.unitPriceCents < 0) {
    return `price out of range: ${parsed.unitPriceCents}`;
  }
  const reparsed = parseOrderLine(formatOrderLine(parsed));
  return isDeepStrictEqual(reparsed, parsed) ? null : "round trip changed the order line";
}
```

المحرك الموجه بالتغطية الأداة الصحيحة للعمل الحقيقي، لكن أداة تشويش تحويرية صغيرة تُظهر الأجزاء المتحركة. تستخدم [مولّد أرقام شبه عشوائية](https://en.wikipedia.org/wiki/Pseudorandom_number_generator) ببذرة حتى يكون كل تشغيل قابلًا للتكرار، وتحوّر البذور بمزيج من التعديلات على مستوى المحارف والرموز «المثيرة للاهتمام»، وتقلّص ما تجده.

```typescript
// fuzz/run-order-line-fuzz.ts
import { checkOrderLine } from "./order-line.oracle.js";

type Rng = () => number;

function mulberry32(seed: number): Rng {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

const INTERESTING = [
  "", " ", ",", "-1", "0", "1e21", "NaN", "N/A", "0x1F", "Infinity",
  "9".repeat(400), String.fromCharCode(0),
];
const pick = <T>(items: readonly T[], rng: Rng): T => items[Math.floor(rng() * items.length)]!;

function mutate(input: string, rng: Rng): string {
  const at = Math.floor(rng() * (input.length + 1));
  switch (Math.floor(rng() * 4)) {
    case 0: // delete a character
      return input.slice(0, at) + input.slice(at + 1);
    case 1: // insert a random ASCII character
      return input.slice(0, at) + String.fromCharCode(Math.floor(rng() * 128)) + input.slice(at);
    case 2: { // replace one field with an interesting token
      const fields = input.split(",");
      fields[Math.floor(rng() * fields.length)] = pick(INTERESTING, rng);
      return fields.join(",");
    }
    default: // splice the string with a shifted copy of itself
      return input.slice(0, at) + input.slice(Math.floor(rng() * input.length));
  }
}

const kindOf = (failure: string): string => failure.split(":")[0]!;

function minimize(input: string, kind: string): string {
  let current = input;
  for (let i = 0; i < current.length; ) {
    const candidate = current.slice(0, i) + current.slice(i + 1);
    const failure = checkOrderLine(candidate);
    if (failure !== null && kindOf(failure) === kind) current = candidate;
    else i++;
  }
  return current;
}

export function fuzzOrderLines(seed: number, iterations: number): Map<string, string> {
  const rng = mulberry32(seed);
  const corpus = ["ABC-123,2,19.99", "WIDGET-9,100,0.50", "X1Y,1,1000"];
  const failures = new Map<string, string>(); // failure kind -> minimized input

  for (let i = 0; i < iterations; i++) {
    let input = pick(corpus, rng);
    for (let edits = 1 + Math.floor(rng() * 3); edits > 0; edits--) input = mutate(input, rng);

    const failure = checkOrderLine(input);
    if (failure === null) continue;
    const kind = kindOf(failure);
    if (!failures.has(kind)) failures.set(kind, JSON.stringify(minimize(input, kind)));
  }
  return failures;
}

for (const [kind, input] of fuzzOrderLines(20_261_211, 200_000)) {
  console.log(`${kind}: ${input}`);
}
```

بهذه البذرة، ينتهي التشغيل في نحو ثانية ويبلّغ عن ثلاثة مدخلات مقلّصة. يكسر `"C23,2,N"` ثابت السعر، لأن `Number("N")` هو `NaN`. ويكسر `"X1Y,9999999999999999,"` ثابت الكمية: الرقم عدد صحيح بالنسبة لـJavaScript، لكنه خارج النطاق الآمن، والسعر الفارغ أصبح صفرًا بهدوء. ويكسر `"X1Y,1,-0"` الرحلة ذهابًا وإيابًا، لأن المحلل يحتفظ بصفر سالب يحوّله التنسيق إلى `0.00`. لاحظ ما لا يبلّغ عنه: يُقبل `0x1F` بسرور كمية 31، لأنه لا يكسر أي ثابت مصرّح به. والمرجع لا يلتقط إلا ما يقوله. يصبح كل مدخل مقلّص اختبار وحدة، والإصلاح تحليل الحقول بأنماط صريحة (`/^\d{1,6}$/` للكمية، و`/^\d{1,7}(\.\d{1,2})?$/` للسعر) بدلًا من الوثوق بـ`Number`، بروح [حلّل، لا تتحقق](../حلّل-لا-تتحقق/).

للتشويش المستمر، وجّه محركًا موجهًا بالتغطية إلى المرجع نفسه. مع Jazzer.js، الهدف وحدة تصدّر دالة `fuzz`:

```typescript
// fuzz/order-line.jazzer.ts
import { checkOrderLine } from "./order-line.oracle.js";

export function fuzz(data: Buffer): void {
  const failure = checkOrderLine(data.toString("utf8"));
  if (failure !== null) throw new Error(failure);
}
```

يجهّز المحرك المحلل بأدوات القياس، وينمّي مجلد مجموعة، ويكتب كل مدخل مسبب للانهيار إلى ملف تستطيع إعادة تشغيله.

## متى تستخدمه

- المحللات، وفاكّات الترميز، وأدوات إلغاء التسلسل لأي صيغة تعبر حد ثقة: رفع الملفات، وبروتوكولات الشبكة، والضبط، ولغات الاستعلام.
- الكود المكتوب بلغات غير آمنة للذاكرة، أو الامتدادات الأصلية المستدعاة من كود مُدار.
- دوال بمرجع رخيص قوي: الرحلات ذهابًا وإيابًا (الترميز ثم فكّه)، والفحوص التفاضلية مقابل تنفيذ مرجعي، أو الثوابت على المخرج.
- المكونات الحساسة أمنيًا مثل معالجة رموز المصادقة، ومعالجة الصور، والضغط.
- كود ناضج تنجح كل اختباراته القائمة على الأمثلة وتظل تقارير علله تأتي من «مدخلات غريبة».

## متى لا تستخدمه

- كود يعتمد سلوكه على حالة خارجية لا يمكن إعادة ضبطها بين التشغيلات، مثل قاعدة بيانات حية أو واجهة برمجية بعيدة. شوّش نواة نقية بدلًا من ذلك.
- منطق كل مدخل فيه صالح والسؤال الوحيد هل قاعدة الأعمال صحيحة. يعبّر [الاختبار القائم على الخصائص](../الاختبار-القائم-على-الخصائص/) أو اختبارات الأمثلة عن تلك القواعد أفضل.
- بوابةً على كل طلب سحب بميزانية وقت طويلة. شغّل تشويش دخان قصيرًا في CI وحملات طويلة على بنية تحتية مخصصة.
- لقياس جودة اختباراتك. ذلك [اختبار الطفرات](../اختبار-الطفرات/)، الذي يحوّر الكود بدلًا من المدخلات.
- لاختبار المرونة أمام أعطال البنية التحتية مثل الاتصالات المقطوعة؛ استخدم حقن الأعطال أو [هندسة الفوضى](../هندسة-الفوضى/).

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يجد عللًا لم يفكر أحد في اختبارها | جيد بقدر مرجعه فقط؛ والعلل المنطقية التي لا تكسر ثابتًا تمر دون رؤية |
| يعمل دون إشراف ويتوسع مع العتاد | يحتاج تشغيلات طويلة، وتصل النتائج بشكل غير متزامن |
| ينتج مدخلات فاشلة مقلّصة قابلة للتكرار | تحتاج المدخلات عالية الهيكلة قواعد نحوية أو محوّرات مخصصة للتعمق |
| قوي بشكل خاص في علل الذاكرة والتحليل ذات الصلة بالأمن | تنتج الأهداف غير الحتمية اكتشافات لا تستطيع إعادة إنتاجها |
| تتضاعف المجموعة المتنامية مجموعةَ انحدار | تحتاج الحاضنات صيانة مع تغير الواجهات البرمجية |

التوتر المحوري بين الاتساع والعمق. يستكشف التحوير غير المهيكل على نطاق واسع لكنه يقضي معظم وقته على مدخلات يرفضها الفحص الأول. ويتعمق التشويش الواعي بالبنية (القواعد النحوية، ومزودو المدخلات ذوو الأنواع، وقواميس الرموز) في المنطق، على حساب ترميز افتراضات عن الصيغة، وهي بالضبط الافتراضات التي يُفترض أن تتحداها أداة التشويش. وتفعل معظم الفرق الاثنين: حاضنة مهيكلة للعمق وحاضنة بايتات خام عند الحد الأبعد.

## ملاحظات التنفيذ

- **أبقِ الأهداف حتمية.** ابذر أي عشوائية، وجمّد الوقت، وأعد ضبط الحالة العامة، وإلا تصبح تغذية التغطية الراجعة للمحرك ضجيجًا. ينطبق انضباط [الاختبار المحكم الإغلاق](../الاختبار-المحكم-الإغلاق/) مباشرة.
- **ابذر ببيانات حقيقية.** تدع مجموعة ملفات واقعية أداة التشويش تبدأ داخل المحلل بدلًا من بابه الأمامي.
- **أضف قاموسًا.** تسرّع الكلمات المفتاحية، والفواصل، والأرقام السحرية لصيغتك الاكتشاف بشكل كبير.
- **شغّله مع المعقّمات** في الكود الأصلي: تحوّل AddressSanitizer وUndefinedBehaviorSanitizer وMemorySanitizer الأعطال الكامنة إلى انهيارات فورية.
- **اعزل التشغيلات.** تشغّل محركات الإنتاج الأهداف بحدود وقت وذاكرة، كثيرًا في عملية منفصلة، لأن حلقة لانهائية متزامنة لا يمكن مقاطعتها من داخل JavaScript. عامل انتهاء المهلة اكتشافًا.
- **أودِع مُعيدات الإنتاج.** يصبح كل انهيار اختبار وحدة مسمّى، ويستحق مجلد المجموعة الإيداع أو التخزين المؤقت بين تشغيلات CI.
- **اعرف الفرق عن الاختبار القائم على الخصائص.** يولّد الاثنان المدخلات ويفحصان الخصائص. تولّد أدوات الخصائص قيمًا ذات أنواع، وتشغّل بضع مئات من الحالات داخل مجموعة الوحدات، وتقلّص بنيويًا. وتعمل أدوات التشويش على البايتات أو النصوص، وتستخدم تغذية التغطية الراجعة، وتعمل لساعات. والحد يتلاشى: تستعير مكتبات مثل fast-check وHypothesis أفكار التشويش، وتقبل بعض أدوات التشويش مدخلات ذات أنواع.

## استخدامات معروفة

- تشغّل OSS-Fuzz، خدمة Google للتشويش المستمر للمشاريع مفتوحة المصدر، libFuzzer وAFL++ ومحركات أخرى على بنية ClusterFuzz التحتية.
- وجدت أداة American Fuzzy Lop (AFL) وخليفتها المجتمعية AFL++ عللًا في قائمة طويلة من المكتبات والأدوات واسعة الاستخدام.
- مكتبة libFuzzer في LLVM محرك موجه بالتغطية داخل العملية لـC وC++.
- لدى Go تشويش مدمج في سلسلة أدواتها القياسية (`go test -fuzz`) منذ Go 1.18.
- تجلب Jazzer وJazzer.js التشويش الموجه بالتغطية إلى JVM وNode.js.
- كُررت دراسات التشويش في جامعة Wisconsin عبر عقود ومنصات منذ 1990.

## أنماط ذات صلة

- [الاختبار القائم على الخصائص](../الاختبار-القائم-على-الخصائص/): أقرب الأقارب؛ مولّدات ذات أنواع وخصائص صريحة داخل مجموعة الوحدات بدلًا من حملات طويلة موجهة بالتغطية.
- [اختبار الطفرات](../اختبار-الطفرات/): يحوّر الكود لتقييم الاختبارات، بينما يحوّر التشويش المدخلات لإيجاد العلل.
- [التحقق من المدخلات](../التحقق-من-المدخلات/): الدفاع الذي يثبت التشويش غالبًا أنه غير مكتمل.
- [حلّل، لا تتحقق](../حلّل-لا-تتحقق/): تصميم يجعل المحللات أسهل تشويشًا وأصعب كسرًا.
- [هندسة الفوضى](../هندسة-الفوضى/): يحقن الأعطال في البنية التحتية العاملة، بينما يحقن التشويش بيانات مشوّهة في الكود.
- [صندوق الرمل](../صندوق-الرمل/): يحتوي الضرر حين يلتقي محلل لم تستطع تشويشه بالكامل بمدخل عدائي.
- [هرم الاختبار](../هرم-الاختبار/): تجلس أهداف التشويش عادةً على مستوى الوحدات، بجانب الاختبارات السريعة.

## المراجع وقراءات إضافية

- Barton P. Miller وLars Fredriksen وBryan So، «An Empirical Study of the Reliability of UNIX Utilities»، *Communications of the ACM*، 1990. <https://doi.org/10.1145/96267.96279>
- Barton P. Miller وزملاؤه، «Fuzz Testing of Application Reliability»، جامعة Wisconsin. <https://pages.cs.wisc.edu/~bart/fuzz/>
- Andreas Zeller وRahul Gopinath وMarcel Böhme وGordon Fraser وChristian Holler، *The Fuzzing Book*، CISPA Helmholtz Center for Information Security. <https://www.fuzzingbook.org/>
- Michael Sutton وAdam Greene وPedram Amini، *Fuzzing: Brute Force Vulnerability Discovery*، Addison-Wesley، 2007.
- مشروع LLVM، «libFuzzer: a library for coverage-guided fuzz testing». <https://llvm.org/docs/LibFuzzer.html>
- Google، توثيق OSS-Fuzz. <https://google.github.io/oss-fuzz/>
- Michał Zalewski، American Fuzzy Lop. <https://lcamtuf.coredump.cx/afl/>
- مؤلفو Go، «Go Fuzzing». <https://go.dev/doc/security/fuzz/>
- Code Intelligence، Jazzer.js. <https://github.com/CodeIntelligenceTesting/jazzer.js>
- ويكيبيديا، «Fuzzing». <https://en.wikipedia.org/wiki/Fuzzing>
