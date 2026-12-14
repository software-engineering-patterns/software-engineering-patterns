---
title: تقسيم المرحلة
slug: تقسيم-المرحلة
category: refactorings
kind: refactoring
summary: قسّم الكود الذي يفعل شيئين مختلفين بالتتابع إلى مرحلتين تربطهما بنية بيانات وسيطة صريحة، حتى يمكن فهم كل مرحلة وتغييرها وحدها.
aliases:
  - تقسيم المرحلة
  - Split Phase
tags:
  - refactoring
  - decomposition
  - separation-of-concerns
  - functions
related:
  - استخراج-دالة
  - دمج-الدوال-في-تحويل
  - تقسيم-الحلقة
  - التغيير-المتشعب
  - الدالة-الطويلة
  - فصل-الاهتمامات
  - الأنابيب-والمرشحات
  - استبدال-الدالة-بأمر
---
# تقسيم المرحلة

## ملخص

يأخذ تقسيم المرحلة قطعة كود تتعامل مع اهتمامين مختلفين واحدًا تلو الآخر، مثل تحليل المدخلات ثم الحساب بها، ويفصلهما إلى مرحلتين متتاليتين. تنتج المرحلة الأولى بنية بيانات وسيطة؛ ولا تستهلك المرحلة الثانية إلا تلك البنية. ثم يمكن قراءة كل مرحلة، واختبارها، وتغييرها دون التفكير في الأخرى. وأضافه Martin Fowler إلى الكتالوج في الطبعة الثانية من *Refactoring*، وهو المكافئ في إعادة الهيكلة للطريقة التي يُبنى بها [المترجم](https://en.wikipedia.org/wiki/Compiler).

## الدافع

حين تخلط قطعة كود موضوعين، فكل تغيير في أيٍّ منهما يتطلب منك فهم كليهما. وإشارة Fowler المفضلة كود يعالج مدخلاته أولًا إلى شكل قابل للاستخدام ثم يؤدي العمل الحقيقي. تحليل طلب وتسعير طلب شراء. قراءة ملف CSV وتلخيصه. تحميل إعداد وتطبيقه. وللنصفين أسباب مختلفة للتغير: يتغير صيغة المدخلات حين يحدّث شريك واجهته البرمجية، ويتغير منطق العمل حين يحدّث فريق التسعير قواعده. وذلك المزيج رائحة [التغيير المتشعب](../التغيير-المتشعب/) على مستوى الدالة.

أنظف إصلاح حد صلب. تحوّل المرحلة الأولى المدخلات الفوضوية القادمة من العالم الخارجي إلى بنية وسيطة نظيفة، ومحددة الأنواع، ومتحقق منها. وتعمل المرحلة الثانية فقط مع تلك البنية ولا تعرف شيئًا عن مصدرها. وقد بُنيت المترجمات دائمًا هكذا: يحوّل [التحليل المعجمي](https://en.wikipedia.org/wiki/Lexical_analysis) النص إلى رموز، ويحوّل التحليل النحوي الرموز إلى [شجرة بناء جملة مجردة](https://en.wikipedia.org/wiki/Abstract_syntax_tree)، وتحسّن المراحل اللاحقة الكود وتولّده من الشجرة. وكل مرحلة برنامج صغير بوظيفة واحدة ومدخل ومخرج محددين جيدًا.

لا تحتاج مشكلة بحجم مترجم لتستفيد. ثلاث فوائد تظهر حتى في الدوال الصغيرة:

- **كل مرحلة قابلة للاختبار وحدها.** يمكن اختبار الحساب بكائنات بسيطة، دون بناء نصوص JSON أو طلبات HTTP. ويمكن اختبار المحلل دون معرفة قواعد العمل.
- **تصبح المراحل قابلة للاستبدال.** حالما يأخذ التسعير بنية وسيطة، لا يحتاج مسار مدخلات ثانٍ (استيراد دفعي من CSV، أو رسالة من طابور) إلا مرحلة أولى جديدة.
- **توثّق البنية الوسيطة العقد.** يقول نوعها بالضبط ما تحتاجه المرحلة الثانية، وهو كثيرًا أقل مما يحتويه المدخل الخام وأنظف دائمًا.

هذا الشقيق الأكبر لـ[استخراج دالة](../استخراج-دالة/). استخراج دالة يسمّي قطعة واحدة؛ وتقسيم المرحلة يفصل دالة كاملة على خط، والبنية الوسيطة هي ما يجعل الفصل حقيقيًا. وبدونها سيكون لديك دالتان ما زالتا تمرران المدخل الخام نفسه بينهما، والثانية تعتمد بهدوء على تفاصيل كان يُفترض أن تخفيها الأولى. ويختلف أيضًا عن [تقسيم الحلقة](../تقسيم-الحلقة/)، الذي يفصل نشاطين يتشاركان حلقة واحدة بدلًا من مرحلتين تعملان واحدة تلو الأخرى.

## الخطوات

تتبع هذه الطبعة الثانية من *Refactoring*. شغّل الاختبارات بعد كل خطوة.

1. **استخرج كود المرحلة الثانية إلى دالته الخاصة** بـ[استخراج دالة](../استخراج-دالة/). في البداية تأخذ أي معاملات تحتاجها، بما فيها المدخلات الخام.
2. **أدخل بنية بيانات وسيطة** وأضفها وسيطةً إضافية للدالة المستخرجة. تبدأ فارغة.
3. **افحص كل معامل لدالة المرحلة الثانية.** إن كان معامل شيئًا تحسبه المرحلة الأولى أو تشتقه، فانقله إلى البنية الوسيطة واجعل المرحلة الثانية تقرؤه من هناك. وأزل المعامل. وكرر حتى لا تأخذ المرحلة الثانية إلا البنية الوسيطة (وأي اعتمادات حقيقية خاصة بها، مثل جدول أسعار).
4. **انتبه لكود المرحلة الثانية الذي ما زال يمد يده إلى المدخل الخام.** كل استخدام كهذا قطعة من عمل المرحلة الأولى مختبئة في الثانية. انقل الحساب إلى المرحلة الأولى ومرر النتيجة عبر البنية الوسيطة.
5. **استخرج كود المرحلة الأولى إلى دالته الخاصة** التي تعيد البنية الوسيطة.

في تقسيم أكبر، يمكن أن تصبح المرحلة الأولى كائنًا خاصًا بها (باستخدام [استبدال الدالة بأمر](../استبدال-الدالة-بأمر/)) حين تحتاج عدة دوال مساعدة وحالة مشتركة.

## مثال

تكشف خدمة لوجستيات نقطة نهاية HTTP تسعّر شحن مجموعة طرود. يصل جسم المعالج JSON من عملاء مختلفين كثيرين، بعضهم يرسل الأوزان نصوصًا.

```typescript
type Zone = "domestic" | "eu" | "world";

interface RateCard {
  baseCents: Record<Zone, number>;
  perKgCents: Record<Zone, number>;
  remoteSurchargeCents: number;
}

const EU_COUNTRIES = new Set(["AT", "BE", "DE", "DK", "ES", "FI", "FR", "IE", "IT", "NL", "PL", "PT", "SE"]);
const REMOTE_ZIP_PREFIXES = ["995", "996", "967", "968"]; // Alaska and Hawaii

export function quoteShipment(body: unknown, rates: RateCard): { zone: Zone; totalCents: number } {
  if (typeof body !== "object" || body === null) throw new Error("Body must be a JSON object");
  const raw = body as Record<string, unknown>;

  const country = String(raw.destinationCountry ?? "").trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(country)) throw new Error(`Invalid destinationCountry: ${String(raw.destinationCountry)}`);

  const parcels = Array.isArray(raw.parcels) ? raw.parcels : [];
  if (parcels.length === 0) throw new Error("At least one parcel is required");

  let totalGrams = 0;
  for (const parcel of parcels) {
    const grams = Number((parcel as { weightGrams?: unknown }).weightGrams);
    if (!Number.isFinite(grams) || grams <= 0) throw new Error("Each parcel needs a positive weightGrams");
    totalGrams += grams;
  }

  const zone: Zone = country === "US" ? "domestic" : EU_COUNTRIES.has(country) ? "eu" : "world";
  let totalCents = rates.baseCents[zone] + Math.ceil(totalGrams / 1000) * rates.perKgCents[zone];

  const postcode = String(raw.postcode ?? "").trim();
  if (zone === "domestic" && REMOTE_ZIP_PREFIXES.some((p) => postcode.startsWith(p))) {
    totalCents += rates.remoteSurchargeCents;
  }
  return { zone, totalCents };
}
```

يحدث شيئان: فك ترميز طلب غير موثوق، وتطبيق قواعد التسعير. لاحظ الرمز البريدي: منطق التسعير قرب الأسفل يقرأ `raw.postcode` مباشرة، فما زال التسعير يعتمد على صيغة الطلب. والآن يريد العمل مهمة دفعية ليلية تسعّر شحنات من ملف CSV. وإعادة استخدام هذه الدالة ستعني تلبيس صفوف CSV أجسام JSON مزيفة.

**الخطوة 1: استخرج المرحلة الثانية.** اسحب كود التسعير إلى `priceShipment`. تأخذ الآن القيم الخام التي استخدمتها.

**الخطوتان 2 و3: أدخل البنية الوسيطة وانقل المعاملات إليها.** عرّف ما يحتاجه التسعير فعلًا: دولة، ورمز بريدي، ووزن إجمالي. تنتقل الدولة، والوزن، والرمز البريدي إلى البنية واحدًا تلو الآخر، مع تشغيل الاختبارات بعد كل نقل.

```typescript
export interface ShipmentRequest {
  readonly destinationCountry: string; // ISO 3166-1 alpha-2, uppercase
  readonly postcode: string;
  readonly totalWeightGrams: number;
}
```

**الخطوة 4: التقط المتأخرين.** كان البحث عن الرمز البريدي يقرأ من `raw`. وقصّه وإعطاؤه قيمة افتراضية عمل فك ترميز، فينتقل ذلك الجزء إلى المرحلة الأولى. وما يبقى في التسعير قاعدة العمل عن المناطق النائية.

**الخطوة 5: استخرج المرحلة الأولى.** ما تبقى في المعالج يصبح `parseShipmentRequest`، التي تعيد البنية الوسيطة.

```typescript
// Phase 1: decode untrusted input into a validated ShipmentRequest.
export function parseShipmentRequest(body: unknown): ShipmentRequest {
  if (typeof body !== "object" || body === null) throw new Error("Body must be a JSON object");
  const raw = body as Record<string, unknown>;

  const destinationCountry = String(raw.destinationCountry ?? "").trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(destinationCountry)) {
    throw new Error(`Invalid destinationCountry: ${String(raw.destinationCountry)}`);
  }

  const parcels = Array.isArray(raw.parcels) ? raw.parcels : [];
  if (parcels.length === 0) throw new Error("At least one parcel is required");

  const weights = parcels.map((parcel) => Number((parcel as { weightGrams?: unknown }).weightGrams));
  if (weights.some((g) => !Number.isFinite(g) || g <= 0)) throw new Error("Each parcel needs a positive weightGrams");

  return {
    destinationCountry,
    postcode: String(raw.postcode ?? "").trim(),
    totalWeightGrams: weights.reduce((sum, g) => sum + g, 0),
  };
}

// Phase 2: apply pricing rules to a clean request. No knowledge of JSON or HTTP.
export function priceShipment(request: ShipmentRequest, rates: RateCard): { zone: Zone; totalCents: number } {
  const zone = zoneFor(request.destinationCountry);
  const billableKg = Math.ceil(request.totalWeightGrams / 1000);
  const remote = zone === "domestic" && REMOTE_ZIP_PREFIXES.some((p) => request.postcode.startsWith(p));

  const totalCents =
    rates.baseCents[zone] + billableKg * rates.perKgCents[zone] + (remote ? rates.remoteSurchargeCents : 0);
  return { zone, totalCents };
}

function zoneFor(country: string): Zone {
  if (country === "US") return "domestic";
  return EU_COUNTRIES.has(country) ? "eu" : "world";
}

export function quoteShipment(body: unknown, rates: RateCard): { zone: Zone; totalCents: number } {
  return priceShipment(parseShipmentRequest(body), rates);
}
```

سلوك معالج HTTP لم يتغير. والمهمة الدفعية الجديدة لا تحتاج إلا مرحلة أولى خاصة بها:

```typescript
// Phase 1 for a different input format: one CSV row per shipment.
function parseCsvRow(line: string): ShipmentRequest {
  const [country = "", postcode = "", grams = ""] = line.split(",").map((s) => s.trim());
  const totalWeightGrams = Number(grams);
  if (!Number.isFinite(totalWeightGrams) || totalWeightGrams <= 0) throw new Error(`Bad weight in row: ${line}`);
  return { destinationCountry: country.toUpperCase(), postcode, totalWeightGrams };
}

declare const csvText: string;
declare const currentRates: RateCard;

const quotes = csvText
  .split("\n")
  .filter((line) => line.trim() !== "")
  .map((line) => priceShipment(parseCsvRow(line), currentRates));
```

ويمكن اختبار قواعد التسعير بكائنات بسيطة: `priceShipment({ destinationCountry: "US", postcode: "99501", totalWeightGrams: 2_300 }, rates)` تتحقق من رسوم ألاسكا الإضافية دون بناء جسم طلب.

## متى تستخدمه

- **حين تحضّر دالة مدخلها أو تفك ترميزه أولًا، ثم تحسب به.** التحليل ثم التسعير، والتحميل ثم التحقق، والقراءة ثم التلخيص.
- **حين يتغير النصفان لأسباب مختلفة.** هبوط تغييرات الصيغة وتغييرات القواعد في الدالة نفسها رائحة [التغيير المتشعب](../التغيير-المتشعب/).
- **حين تحتاج مصدر مدخلات أو هدف مخرجات ثانيًا.** يتيح لك التقسيم إضافة محلل CSV، أو مستهلك طابور، أو عارض مختلف بجانب الموجود، متشاركًا المرحلة الأخرى.
- **حين تريد اختبار قواعد العمل دون بناء مدخلات خام.** تجعل البنية الوسيطة بيانات الاختبار قصيرة ومقروءة.
- **حين يكون لـ[الدالة الطويلة](../الدالة-الطويلة/) شكل «أولًا نفعل هذا، ثم نفعل ذاك» واضح.** قسّم المراحل قبل استخراج قطع أصغر داخل كلٍّ منها.
- **حين تفصل الحساب عن العرض.** احسب نموذج نتيجة، ثم اعرضه نصًا، أو HTML، أو PDF في مرحلة ثانية.

## متى لا تستخدمه

- **حين تكون «المراحل» متداخلة بإحكام.** إن احتاجت كل خطوة من الحساب قطعة مختلفة من المدخل الخام بطريقة لا يمكن حسابها مسبقًا، فإجبار بنية وسيطة ينتج نسخة من المدخل الخام باسم آخر. ابحث عن خط مختلف أولًا، أو استخدم [إزاحة التعليمات](../إزاحة-التعليمات/) لترى هل يمكن إعادة تجميع الكود.
- **حين تكون البنية الوسيطة ضخمة وعابرة لدالة ضئيلة.** دالة من عشرة أسطر تقرأ حقلين وتضربهما لا تحتاج مرحلتين ونوعًا جديدًا.
- **حين تهم الذاكرة أو البث.** تجسيد البنية الوسيطة كاملة قبل بدء المرحلة الثانية قد يكون خطأ للمدخلات الكبيرة جدًا. مرر السجلات عبر المرحلتين واحدًا تلو الآخر بدلًا من ذلك، أو استخدم تصميم [الأنابيب والمرشحات](../الأنابيب-والمرشحات/).
- **حين يصل المدخل نظيفًا ومحدد الأنواع أصلًا.** إن كان إطار عمل قد تحقق من الطلب وحدد أنواعه لك، فقد تكون المرحلة الأولى موجودة أصلًا؛ والتقسيم مجددًا يضيف طبقة بلا فائدة.
- **حين لا تكون متأكدًا أين الخط.** التقسيم الخاطئ ينشئ بنية وسيطة تتنازع عليها المرحلتان. استخرج دوالًا أصغر أولًا، ودع الخط يكشف عن نفسه.

## أنماط ذات صلة

- [استخراج دالة](../استخراج-دالة/): لبنة البناء؛ تقسيم المرحلة سلسلة منسقة من عمليات الاستخراج تربطها بنية بيانات وسيطة.
- [دمج الدوال في تحويل](../دمج-الدوال-في-تحويل/): التحويل الذي ينتج بنية جديدة كثيرًا ما يصبح المرحلة الأولى.
- [تقسيم الحلقة](../تقسيم-الحلقة/): يفصل نشاطين يتشاركان حلقة واحدة، بينما يفصل تقسيم المرحلة مرحلتين متتاليتين.
- [التغيير المتشعب](../التغيير-المتشعب/): رائحة وحدة واحدة تتغير لأسباب غير مترابطة، والتي يعالجها تقسيم المرحلة.
- [الدالة الطويلة](../الدالة-الطويلة/): مضيف متكرر لمرحلتين تنتظران الفصل.
- [فصل الاهتمامات](../فصل-الاهتمامات/): المبدأ الذي تطبقه عملية إعادة الهيكلة على مستوى الدالة.
- [الأنابيب والمرشحات](../الأنابيب-والمرشحات/): النمط المعماري لسلسلة مراحل كثيرة؛ وتقسيم المرحلة عملية إعادة الهيكلة التي تنقلك من واحدة إلى اثنتين.
- [استبدال الدالة بأمر](../استبدال-الدالة-بأمر/): يحوّل مرحلة أولى معقدة إلى كائن بمساعديه وحالته الخاصة.

## المراجع وقراءات إضافية

- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018. يقدم الفصل 6 تقسيم المرحلة، بأمثلة لتسعير الطلبات وبرنامج سطر أوامر. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler، «Split Phase»، كتالوج Refactoring، refactoring.com. <https://refactoring.com/catalog/splitPhase.html>
- Alfred V. Aho وMonica S. Lam وRavi Sethi وJeffrey D. Ullman، *Compilers: Principles, Techniques, and Tools*، الطبعة الثانية، Addison-Wesley، 2006. العرض الكلاسيكي لبرنامج منظم في مراحل بتمثيلات وسيطة.
- Edsger W. Dijkstra، «On the role of scientific thought»، EWD 447، 1974. المقالة التي قدمت عبارة «separation of concerns» (فصل الاهتمامات). <https://www.cs.utexas.edu/~EWD/transcriptions/EWD04xx/EWD447.html>
- Frank Buschmann وRegine Meunier وHans Rohnert وPeter Sommerlad وMichael Stal، *Pattern-Oriented Software Architecture, Volume 1: A System of Patterns*، Wiley، 1996. نمط Pipes and Filters، التعميم متعدد المراحل.
- Alexis King، «Parse, don't validate»، 2019. حجة لتحويل المدخلات غير الموثوقة إلى أنواع دقيقة في مرحلة أولى. <https://lexi-lambda.github.io/blog/2019/11/05/parse-don-t-validate/>
- Wikipedia، «Compiler». <https://en.wikipedia.org/wiki/Compiler>
