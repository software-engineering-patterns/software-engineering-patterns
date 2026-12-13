---
title: القارئ المتسامح
slug: القارئ-المتسامح
category: microservices
kind: pattern
summary: لا تقرأ إلا أجزاء الرسالة أو الاستجابة التي تحتاجها فعلًا، وتجاهل كل ما عداها، وقلّل افتراضاتك عن بنيتها قدر الإمكان، حتى يستطيع المزوّد التطور دون أن يكسرك.
aliases:
  - القارئ المتسامح
  - Tolerant Reader
tags:
  - api-evolution
  - integration
  - serialization
  - microservices
  - compatibility
related:
  - مبدأ-المتانة
  - العقود-الموجهة-من-المستهلك
  - كائن-نقل-البيانات
  - إصدارات-واجهة-برمجة-التطبيقات
  - التوسيع-والتقليص
  - طبقة-مكافحة-الفساد
  - اللغة-المنشورة
  - نقل-الحالة-المحمولة-بالأحداث
---
# القارئ المتسامح

## ملخص

القارئ المتسامح مستهلك لخدمة أو رسالة يستخرج الحقول التي يحتاجها فقط، ويتجاهل الحقول التي لا يتعرف عليها، ويتحمل غياب البيانات الاختيارية، ويتجنب الاعتماد على بنية عرضية مثل ترتيب الحقول أو عمق التداخل. فيستطيع المزوّدون حينها إضافة حقول، وإضافة قيم تعداد، وإعادة تنظيم أجزاء غير ذات صلة من حمولة دون تنسيق إصدار مع كل مستهلك. ويعيش التسامح كله في قطعة شيفرة صغيرة واحدة، فيعمل باقي المستهلك مع كائنات نظيفة مُنمَّطة.

## الغرض

فصل المستهلك عن أجزاء واجهة المزوّد التي لا يستخدمها، حتى لا تكسره التغييرات التي يجريها المزوّد لمستهلكين آخرين، أو لأسبابه الخاصة.

## المشكلة

تشترك خدمة المستودع لديك في أحداث `ProductUpdated` من خدمة الفهرس. ويهتم المستودع بأربعة أشياء: رمز SKU، والوزن، والأبعاد، وهل الصنف خطِر. ولحدث الفهرس أربعون حقلًا، لأن التسويق، والبحث، والتسعير كلها تستهلكه أيضًا.

ولّد فريق المستودع أنواع TypeScript من JSON Schema للفهرس وتحقق من كل حدث وارد مقابل ذلك المخطط، رافضًا كل ما لا يطابق تمامًا. بدا ذلك صارمًا. ثم أضاف فريق الفهرس حقل `sustainabilityRating` لموقع التسويق. فبدأ متحقق المخطط في المستودع، المهيأ لرفض الخصائص غير المعروفة، بإخفاق كل حدث. وتوقفت المنتجات عن التحديث في المستودع، وخرجت قوائم الالتقاط بأوزان بائتة لست ساعات. وبعد أسبوع أضاف فريق الفهرس قيمة `category` جديدة، `"refurbished"`، فرمى `switch` الشامل على الفئة في المستودع خطأً مع كل منتج مُجدَّد، مع أن المستودع لم يستخدم الفئة قط لأي شيء مهم.

لم يكن أي من التغييرين تغييرًا كاسرًا بأي معنى معقول. انكسر المستودع لأنه قرأ من الحمولة أكثر بكثير مما يحتاج، وقرأها بصرامة أكثر بكثير مما يتطلبه منطقه. وتلك الصرامة قرنت المستودع بكل قرار اتخذه فريق الفهرس، بما فيها القرارات المتخذة لمستهلكين آخرين.

## السياق والقوى المؤثرة

- **يخدم المزوّدون مستهلكين كثيرين.** يستخدم كل مستهلك مجموعة فرعية مختلفة من الواجهة، ويغيّرها المزوّد لتلبية احتياجاتهم جميعًا.
- **الإصدارات المنسقة مكلفة.** إن تطلبت كل إضافة ترقية كل مستهلك أولًا، ذهب النشر المستقل، وهو وعد محوري للخدمات المصغرة.
- **الصرامة تمسك أخطاءً حقيقية.** الحقل المطلوب المفقود أو المبلغ المشوه مشكلة حقيقية تريد اكتشافها، لا التغطية عليها.
- **الروابط المولّدة مريحة.** يوفر توليد الشيفرة من مخطط الكتابة، ويميل إلى ربطك بالمخطط كله.
- **القراءات الخاطئة الصامتة خطيرة.** تحمّل كل شيء قد يحوّل علة لدى المزوّد إلى بيانات فاسدة في نظامك.
- **ستظهر قيم غير معروفة.** التعدادات تنمو. فإن لم تستطع شيفرتك تمثيل «قيمة لم أرها»، ستنهار حين تصل واحدة.

## الحل

اكتب شيفرة القراءة لدى المستهلك بحيث تعتمد على أقل قدر ممكن من الحمولة، وركّز تلك الشيفرة في مكان واحد.

- **اقرأ فقط ما تستخدمه.** استخرج الحقول المحددة التي يحتاجها منطقك. وتجاهل الباقي بلا شكوى، ولا تتحقق من حقول لا تقرؤها أبدًا.
- **تجاهل الحقول غير المعروفة.** يجب ألا تسبب الخصائص الإضافية إخفاقًا أبدًا.
- **قلّل الافتراضات البنيوية.** لا تعتمد على ترتيب الحقول، أو مواضع المصفوفات، أو مسار تداخل لا تحتاجه. ويفضّل مثال Martin Fowler الأصلي بحث XPath مثل `//order` على مسار كامل مثل `/order-history/order-list/order`.
- **عيّن افتراضيات للاختياري.** حين يغيب حقل اختياري، استخدم افتراضيًا معقولًا يختاره المستهلك.
- **نمذج المجهول.** اربط قيم التعداد غير المعروفة بحالة `"unknown"` أو `"other"` صريحة يعالجها منطقك عن قصد.
- **كن صارمًا بشأن ما تعتمد عليه.** إن غاب حقل يتطلبه منطقك أو كان مشوهًا، أخفق بصوت عالٍ لتلك الرسالة. فالتسامح ينطبق على ما لا تحتاجه، لا على البيانات الفاسدة التي تحتاجها.
- **غلّفه في مكان واحد.** ضع القارئ خلف [كائن نقل البيانات](../كائن-نقل-البيانات/) أو دالة ربط صغيرة، حتى ترى بقية الشيفرة نوع نطاق نظيفًا ولا تلمس الحمولات الخام أبدًا.

المشاركون:

- **المزوّد**: الخدمة أو ناشر الأحداث، الذي يملك الواجهة ويطوّرها.
- **الحمولة**: جسم الاستجابة أو الرسالة، الذي قد يحتوي أكثر بكثير مما يحتاجه أي مستهلك واحد.
- **القارئ المتسامح**: طبقة الربط الوحيدة لدى المستهلك، التي تستخرج الحقول التي يستخدمها هذا المستهلك وتعيّن افتراضياتها وتتحقق منها.
- **نموذج المستهلك**: البنية الصغيرة المُنمَّطة التي يعمل معها باقي المستهلك.

القارئ المتسامح هو تطبيق [مبدأ المتانة](../مبدأ-المتانة/) على جانب المستهلك («كن متساهلًا فيما تقبله»)، مضيّقًا وأكثر أمانًا: كن متساهلًا فيما تتجاهله وصارمًا فيما تستخدمه. وهو مرتبط بـ[طبقة مكافحة الفساد](../طبقة-مكافحة-الفساد/) ومختلف عنها. تترجم طبقة مكافحة الفساد نموذجًا أجنبيًا إلى مفاهيمك وتحمي تصميمك؛ ويحمي القارئ المتسامح قابلية نشرك بعدم الاكتراث بالتغييرات على الحقول التي لا تستخدمها. وطبقة مكافحة الفساد الجيدة تُبنى عادةً من قراء متسامحين.

## البنية

```mermaid
flowchart LR
    P[Catalog service] -->|ProductUpdated, 40 fields| R
    subgraph Warehouse service
        R[Tolerant reader] -->|4 fields, typed| M[WarehouseProduct]
        M --> L[Slotting and pick logic]
    end
    R -.->|ignores| X[marketing, search, pricing fields]
```

ينشر المزوّد حمولة كبيرة. وقارئ المستودع المتسامح هو الشيفرة الوحيدة التي تلمسها. ينتقي أربعة حقول، ويطبق الافتراضيات، ويربط القيم غير المعروفة، ولا يرفض الرسالة إلا إن كان أحد تلك الأربعة غير صالح للاستخدام، ويسلّم كائنًا صغيرًا مُنمَّطًا إلى منطق النطاق. وتمر الحقول المضافة لمستهلكين آخرين بجانبه دون مساس.

## مثال

يستخدم القارئ أدناه بضع دوال مساعدة صغيرة بدلًا من مكتبة مخططات، فتكون قواعد التسامح مرئية. ويعالج إعادة تسمية حقل جارية (ينتقل المزوّد من `weightGrams` إلى `shipping.weightGrams`)، وفئات خطورة غير معروفة، وأبعادًا اختيارية مفقودة.

```typescript
// warehouse/catalog/product-reader.ts
export type HazardClass = "none" | "flammable" | "lithium-battery" | "aerosol" | "unknown";

export interface WarehouseProduct {
  sku: string;
  weightGrams: number;
  dimensionsMm: { length: number; width: number; height: number } | null;
  hazard: HazardClass;
}

export class UnreadableMessageError extends Error {
  constructor(public readonly field: string, detail: string) {
    super(`cannot read ${field}: ${detail}`);
    this.name = "UnreadableMessageError";
  }
}

type Json = Record<string, unknown>;

function isObject(value: unknown): value is Json {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// Follow a path; return undefined if any step is missing.
function at(source: unknown, ...path: string[]): unknown {
  let current: unknown = source;
  for (const key of path) {
    if (!isObject(current)) return undefined;
    current = current[key];
  }
  return current;
}

function firstPresent(...candidates: unknown[]): unknown {
  return candidates.find((c) => c !== undefined && c !== null);
}

function positiveNumber(value: unknown): number | undefined {
  const n = typeof value === "string" && value.trim() !== "" ? Number(value) : value;
  return typeof n === "number" && Number.isFinite(n) && n > 0 ? n : undefined;
}

const KNOWN_HAZARDS = new Set<HazardClass>(["none", "flammable", "lithium-battery", "aerosol"]);

export function readProductUpdated(message: unknown): WarehouseProduct {
  // Required: without these the warehouse cannot act, so fail this message loudly.
  const sku = at(message, "sku");
  if (typeof sku !== "string" || sku.trim() === "") {
    throw new UnreadableMessageError("sku", "missing or empty");
  }

  // Accept both the old and the new location while the provider migrates.
  const weightGrams = positiveNumber(
    firstPresent(at(message, "shipping", "weightGrams"), at(message, "weightGrams")),
  );
  if (weightGrams === undefined) {
    throw new UnreadableMessageError("weightGrams", `unusable for ${sku}`);
  }

  // Optional: absent or partial dimensions mean "unknown", not an error.
  const dims = firstPresent(at(message, "shipping", "dimensionsMm"), at(message, "dimensionsMm"));
  const length = positiveNumber(at(dims, "length"));
  const width = positiveNumber(at(dims, "width"));
  const height = positiveNumber(at(dims, "height"));
  const dimensionsMm =
    length !== undefined && width !== undefined && height !== undefined ? { length, width, height } : null;

  // Enums grow. An unrecognized value becomes "unknown", which slotting treats conservatively.
  const rawHazard = at(message, "hazard", "class") ?? "none";
  const hazard: HazardClass =
    typeof rawHazard === "string" && KNOWN_HAZARDS.has(rawHazard as HazardClass)
      ? (rawHazard as HazardClass)
      : "unknown";

  return { sku: sku.trim(), weightGrams, dimensionsMm, hazard };
}
```

يستخدم معالج الرسائل القارئ ولا شيء غيره يلمس الحدث الخام:

```typescript
// warehouse/catalog/product-updated-handler.ts
import { readProductUpdated, UnreadableMessageError, type WarehouseProduct } from "./product-reader.js";

export class ProductUpdatedHandler {
  constructor(
    private readonly products: { upsert(product: WarehouseProduct): Promise<void> },
    private readonly deadLetters: { send(raw: unknown, reason: string): Promise<void> },
    private readonly log: { warn(message: string, data?: unknown): void },
  ) {}

  async handle(raw: unknown): Promise<void> {
    let product: WarehouseProduct;
    try {
      product = readProductUpdated(raw);
    } catch (error) {
      if (error instanceof UnreadableMessageError) {
        await this.deadLetters.send(raw, error.message); // one bad message, not a stalled stream
        return;
      }
      throw error;
    }
    if (product.hazard === "unknown") {
      this.log.warn("unrecognized hazard class; slotting as restricted", { sku: product.sku });
    }
    await this.products.upsert(product);
  }
}

// Both of these are read successfully. The second has new fields and the new weight location.
const before = { sku: "TOOL-0042", weightGrams: 1200, category: "tools", hazard: { class: "none" } };
const after = {
  sku: "TOOL-0042",
  category: "refurbished",
  sustainabilityRating: "B",
  shipping: { weightGrams: 1200, dimensionsMm: { length: 300, width: 120, height: 80 } },
  hazard: { class: "magnetized" },
};
console.log(readProductUpdated(before), readProductUpdated(after));
```

تحتوي الحمولة الثانية فئة جديدة، وحقل تسويق جديدًا، ووزنًا منقولًا، وفئة خطورة لم يسمع بها المستودع قط. ولا يكسر أيٌّ من هذه القارئ. وتظهر الخطورة غير المعروفة حالةَ `"unknown"` متعمدة بقاعدة عمل محافظة، بدلًا من انهيار أو `"none"` صامتة.

## متى تستخدمه

- حين تستهلك خدمة أو تيار أحداث يملكه فريق آخر يتطور على جدوله الخاص.
- حين تكون الحمولة أكبر بكثير مما تستخدمه، لأن المزوّد يخدم مستهلكين كثيرين.
- حين تنشر باستقلال ولا تستطيع تنسيق الإصدارات عبر المستهلكين لكل تغيير إضافي.
- حين تقرأ تعدادات يُرجح أن تنمو (الحالات، والفئات، وأنواع الأحداث).
- حين يكون مزوّد في منتصف تغيير [التوسيع والتقليص](../التوسيع-والتقليص/) ويرسل البيانات بشكلين لفترة وجيزة.

## متى لا تستخدمه

- حين تكون البيانات مدخلًا حساسًا أمنيًا من طرف غير موثوق، حيث قد تدل الحقول غير المتوقعة على هجوم والرفض الصارم هو الافتراضي الأأمن.
- حين تكون أنت المزوّد الذي يتحقق من الطلبات. فينبغي عادةً أن يرفض المزوّدون المدخلات المشوهة بوضوح بدلًا من تخمين معناها؛ ويجادل RFC 9413 بأن التسامح المفرط يتيح للعيوب الانتشار والتحول إلى دائمة.
- حين يسبب إسقاط البيانات بصمت ضررًا، مثلًا حين يكون حقل غير معروف سمة قانونية أو مالية جديدة يجب أن يحترمها نظامك. فضّل مخططًا بدلالات «يجب أن يُفهم» صريحة وإصدارات.
- حين يُنشر الجانبان معًا من قاعدة شيفرة واحدة، فتُشحن تغييرات الحمولة وتغييرات القارئ دائمًا معًا.
- حين تكون الصيغة ثنائية وموضعية (سجلات ثابتة العرض، وبنى بلا إطار)، فيستحيل تجاهل الأجزاء غير المعروفة بلا صيغة مُصدرة.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يستطيع المزوّدون إضافة حقول وقيم دون كسر المستهلكين | تُتجاهل البيانات غير المعروفة بصمت، ما قد يخفي تغييرات ذات معنى |
| ينشر المستهلكون باستقلال عن إصدارات المزوّد | القراء المكتوبون يدويًا يتطلبون جهدًا أكثر من الروابط المولّدة |
| تعيش كل معالجة الحمولة في مكان واحد صغير قابل للاختبار | قد تخفي الافتراضيات علل المزوّد إن اختيرت بإهمال |
| تُعالج قيم التعداد غير المعروفة عن قصد، لا بالانهيار | قبول عدة أشكال يطيل الترحيلات إن لم يزل أحد القديم |
| يعمل مع أي صيغة: JSON، وXML، وProtocol Buffers، وCSV | يفقد المزوّدون الرؤية في الحقول التي يستخدمها المستهلكون فعلًا |

التوتر المحوري بين المرونة واليقظة. تجاهل ما لا تحتاجه يجعلك متينًا أمام التغيير، والعادة نفسها قد تجعلك أعمى عن تغييرات كان ينبغي أن تهم. احسم ذلك بالدقة في الحد: تحمّل الإضافات وإعادة التشكيل في الحقول التي لا تستخدمها، وكن صارمًا وصاخبًا بشأن الحقول التي تستخدمها، وأعطِ المزوّد طريقة لمعرفة ما تعتمد عليه. وتسد [العقود الموجهة من المستهلك](../العقود-الموجهة-من-المستهلك/) تلك الفجوة الأخيرة بإخبار المزوّد بالضبط أي الحقول يقرؤها كل مستهلك.

## ملاحظات التنفيذ

- **عطّل «رفض الخصائص غير المعروفة»** في متحققات المخططات ومفككات التسلسل على جانب المستهلك. فكثير من مكتبات JSON في لغات أخرى تخفق افتراضيًا عند الخصائص غير المعروفة، ما يُبطل النمط.
- **فضّل الصيغ المصممة للتطور.** تحفظ Protocol Buffers الحقول غير المعروفة وتتخطاها بالتصميم، ويحل Avro مخططي القارئ والكاتب، ما يخبز التسامح في صيغة النقل. انظر [تطور المخططات](https://en.wikipedia.org/wiki/Schema_evolution).
- **لا تفرض تحويل المال أو المعرّفات بتساهل أبدًا.** قبول وزن بصيغة `"1200"` أو `1200` معقول؛ وتخمين عملة مبلغ ليس كذلك.
- **أرسل إلى طابور الرسائل الميتة، لا تتعطل.** حين يكون حقل مطلوب غير صالح للاستخدام، ارفض تلك الرسالة وحدها إلى طابور رسائل ميتة وواصل الاستهلاك.
- **عُدّ المجهولات.** أصدر مقياسًا لقيم التعداد غير المعروفة ومسارات الرجوع حتى تُلاحظ حصة `"unknown"` المتزايدة.
- **أزل دعم الشكلين** حين ينهي المزوّد ترحيله، وإلا يراكم القارئ التاريخ ببطء.
- **اختبر بحمولات معدّلة.** غذِّ القارئ بحمولات بحقول إضافية، وحقول معاد ترتيبها، وقيم تعداد جديدة؛ ويعمل [الاختبار القائم على الخصائص](../الاختبار-القائم-على-الخصائص/) جيدًا هنا.

## استخدامات معروفة

- سمّى مدخل bliki لـMartin Fowler عام 2011 النمط لتكامل الخدمات، ويقدم كتاب Robert Daigneau *Service Design Patterns* وصفًا فهرسيًا كاملًا.
- يعتمد توجيه Protocol Buffers بشأن تحديث أنواع الرسائل على تجاهل القراء للحقول التي لا يعرفونها، وهذا قراءة متسامحة مدمجة في الصيغة.
- محللات HTML في متصفحات الويب قراء متسامحون مشهورون: تتخطى العناصر والسمات غير المعروفة، وهكذا تُشحن ميزات HTML الجديدة دون كسر المتصفحات الأقدم.
- يوصي مقال Microservices لـJames Lewis وMartin Fowler بالقراء المتسامحين طريقةً لتطوير واجهات الخدمات دون إصدارات.

## أنماط ذات صلة

- [مبدأ المتانة](../مبدأ-المتانة/): المبدأ العام؛ يطبق القارئ المتسامح نصفه المتساهل على المستهلكين، بحدود.
- [العقود الموجهة من المستهلك](../العقود-الموجهة-من-المستهلك/): تجعل الاعتماديات الحقيقية لكل قارئ متسامح مرئية للمزوّد، فيعرف أي التغييرات آمنة.
- [كائن نقل البيانات](../كائن-نقل-البيانات/): الموطن الطبيعي لشيفرة القراءة، يعزل الحمولات الخام عن بقية المستهلك.
- [إصدارات واجهة برمجة التطبيقات](../إصدارات-واجهة-برمجة-التطبيقات/): ما يحتاجه المزوّدون حين لا يمكن جعل تغيير متوافقًا؛ ويقلل القراء المتسامحون عدد مرات حدوث ذلك.
- [التوسيع والتقليص](../التوسيع-والتقليص/): تقنية جانب المزوّد لإعادات التسمية وإعادة التشكيل التي يعبرها القراء المتسامحون.
- [طبقة مكافحة الفساد](../طبقة-مكافحة-الفساد/): تترجم نموذجًا أجنبيًا إلى نموذجك؛ والقراء المتسامحون لبنة منها.
- [اللغة المنشورة](../اللغة-المنشورة/): صيغة تبادل مشتركة وموثقة يستهلكها القراء المتسامحون.
- [نقل الحالة المحمولة بالأحداث](../نقل-الحالة-المحمولة-بالأحداث/): ينتج أحداثًا كبيرة يقرؤها مستهلكون كثيرون جزئيًا، الإطار الكلاسيكي لهذا النمط.

## المراجع وقراءات إضافية

- Martin Fowler، «TolerantReader»، martinfowler.com، 2011. <https://martinfowler.com/bliki/TolerantReader.html>
- Robert Daigneau، *Service Design Patterns: Fundamental Design Solutions for SOAP/WSDL and RESTful Web Services*، Addison-Wesley، 2011. <https://www.informit.com/store/service-design-patterns-fundamental-design-solutions-9780321544209>
- James Lewis وMartin Fowler، «Microservices»، martinfowler.com، 2014. <https://martinfowler.com/articles/microservices.html>
- Jon Postel (محرر)، RFC 761، «DoD Standard Transmission Control Protocol»، 1980. <https://www.rfc-editor.org/rfc/rfc761>
- Martin Thomson وDavid Schinazi، RFC 9413، «Maintaining Robust Protocols»، 2023. <https://www.rfc-editor.org/rfc/rfc9413>
- Ian Robinson، «Consumer-Driven Contracts: A Service Evolution Pattern»، martinfowler.com، 2006. <https://martinfowler.com/articles/consumerDrivenContracts.html>
- Google، «Proto3 Language Guide»، توثيق Protocol Buffers. <https://protobuf.dev/programming-guides/proto3/>
- Martin Kleppmann، *Designing Data-Intensive Applications*، O'Reilly Media، 2017، الفصل 4، «Encoding and Evolution».
- ويكيبيديا، «Robustness principle». <https://en.wikipedia.org/wiki/Robustness_principle>
