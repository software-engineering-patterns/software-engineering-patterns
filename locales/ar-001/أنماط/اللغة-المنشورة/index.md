---
title: اللغة المنشورة
slug: اللغة-المنشورة
category: domain-driven-design
kind: pattern
summary: تبادل المعلومات بين السياقات المحدودة بلغة مشتركة موثقة جيدًا يترجم كل جانب منها وإليها، بدلًا من النموذج الداخلي لأي سياق منفرد.
aliases:
  - اللغة المنشورة
  - Published Language
  - PL
tags:
  - domain-driven-design
  - strategic-design
  - context-mapping
  - integration
  - schemas
related:
  - خدمة-المضيف-المفتوح
  - طبقة-مكافحة-الفساد
  - الممتثل
  - نموذج-البيانات-القياسي
  - خريطة-السياقات
  - القارئ-المتسامح
  - حدث-النطاق
  - العقود-الموجهة-من-المستهلك
---
# اللغة المنشورة

## ملخص

اللغة المنشورة صيغة مشتركة موثقة لتبادل معلومات النطاق بين [السياق المحدود](../السياق-المحدود/). يحتفظ كل سياق بنموذجه الداخلي ويترجم من اللغة المنشورة وإليها عند حده. وقد تكون اللغة معيارًا صناعيًا مثل iCalendar أو HL7 FHIR، أو لغة تعرّفها مؤسستك وتملكها، مثل مجموعة ذات إصدارات من مخططات الأحداث. وفي كلتا الحالتين، تُدوَّن، وتُصدَر، وتستقل عن كود أي فريق منفرد.

## أسماء أخرى

PL، في الغالب على مخططات [خريطة السياقات](../خريطة-السياقات/)، حيث تظهر كثيرًا بجانب OHS ([خدمة المضيف المفتوح](../خدمة-المضيف-المفتوح/)).

## الغرض

إعطاء سياقين محدودين أو أكثر وسيط تواصل مشتركًا دقيقًا، وموثقًا، ومستقرًا، حتى تحدث الترجمة مرة واحدة لكل سياق إلى لغة معروفة بدلًا من مرة لكل زوج من السياقات إلى النماذج الداخلية لبعضها.

## المشكلة

تشغّل شركة لوجستيات ثلاثة أنظمة تهتم بالشحنات: سياق الحجز حيث ينشئ العملاء الشحنات، وسياق التوجيه الذي يخطط مراحل الشاحنات، وسياق الفوترة الذي يصدر فواتير العملاء. في البداية، كان الحجز ببساطة يسلسل صنف `Shipment` الخاص به إلى JSON ويرسله إلى الآخرين. وكتب كلٌّ من التوجيه والفوترة كودًا لتحليل ذلك JSON.

ثم أعاد الحجز تسمية `weight` إلى `grossWeightKg` أثناء إعادة هيكلة. وانكسر التوجيه في الثانية صباحًا. ولم تنكسر الفوترة، لكنها بدأت بصمت تصدر فواتير كل شحنة بوزن صفر، لأن محللها جعل الحقول المفقودة صفرًا افتراضيًا. ولم يدوّن أحد ما تعنيه الرسالة، أو أي الحقول مطلوبة، أو أي الوحدات تستخدم. وكانت «صيغة التكامل» ما يتصادف أن يبدو عليه صنف الحجز ذلك الأسبوع.

الآن يحتاج سياق رابع، الجمارك، بيانات الشحنات، ويريدها شريك خارجي أيضًا. ونسخ النموذج الداخلي للحجز إليهم سيربط الأربعة بجدول إعادة هيكلة فريق واحد. وطلب أن يتفق كل زوج من الأنظمة على صيغته الخاصة سينشئ شبكة صيغ تنمو مع مربع عدد الأنظمة.

## السياق والقوى المؤثرة

- **ينبغي أن تتطور النماذج الداخلية بحرية.** ينقح كل سياق محدود نموذجه مع تعلمه. وعرض ذلك النموذج مباشرة يجعل كل إعادة هيكلة حدثًا عابرًا للفرق.
- **الترجمة لا مفر منها.** للسياقات نماذج مختلفة عن قصد، فيجب أن يترجم شيء ما. والسؤال بين ماذا وماذا.
- **الصيغ الثنائية لا تتوسع.** مع n سياق يتبادل البيانات، تقترب الترجمات الثنائية من n تربيع. وتحتاج لغة محورية مشتركة ترجمة واحدة فقط لكل سياق.
- **الالتباس مكلف.** تسبب الوحدات، والمناطق الزمنية، والاختيارية، وصيغ المعرّفات عيوبًا حقيقية حين تكون ضمنية لا مذكورة.
- **قد توجد المعايير أصلًا.** لنطاقات كثيرة لغات تبادل ناضجة. واختراع لغتك الخاصة حين توجد واحدة يهدر الجهد ويحد الشركاء.
- **اللغة المشتركة نفسها اعتماد.** يتطلب تغييرها التنسيق مع كل مشارك، فيجب أن تتغير ببطء وبتوافق.

## الحل

اختر، أو صمم، لغة مشتركة موثقة جيدًا تستطيع حمل معلومات النطاق التي تحتاج السياقات تبادلها، واجعل كل سياق يترجم منها وإليها عند حده. وللغة موطن: مواصفة، أو مستودع مخططات، أو مستند معايير، يملكه أحد ويُصدَر صراحة.

المشاركون:

- **اللغة المنشورة**: مفردات المعلومات المتبادلة، وبنيتها، ودلالتها، مكتوبة مواصفةً (JSON Schema، أو Protocol Buffers، أو Avro، أو XML Schema، أو مستند OpenAPI أو AsyncAPI، أو معيار صناعي)، بنثر يصف المعنى، والوحدات، والثوابت.
- **المالك**: الفريق أو هيئة المعايير التي تصون اللغة وسياسة إصداراتها.
- **المنتجون**: سياقات تترجم من نموذجها الداخلي إلى اللغة عند الإرسال.
- **المستهلكون**: سياقات تترجم من اللغة إلى نموذجها الداخلي عند الاستقبال، كثيرًا في [طبقة مكافحة الفساد](../طبقة-مكافحة-الفساد/)، أو تعتمدها مباشرة بصورة [الممتثل](../الممتثل/).
- **المتحققون والأدوات**: أنواع مولّدة، وتحقق وقت التشغيل، وفحوص توافق، وتوثيق ناتج من المواصفة.

تتعلق اللغة المنشورة باللغة؛ وتتعلق [خدمة المضيف المفتوح](../خدمة-المضيف-المفتوح/) بالبروتوكول (العمليات والوصول). وكثيرًا ما يُجمعان: تتحدث خدمة مضيف مفتوح لغة منشورة. لكن اللغة المنشورة تعمل أيضًا دون أي خدمة، مثلًا صيغة ملفات تُتبادل على دفعات أو حمولات أحداث على وسيط رسائل.

وتختلف أيضًا عن [نموذج البيانات القياسي](../نموذج-البيانات-القياسي/)، نمط تكامل المؤسسات لنموذج بيانات واحد تعيّن إليه كل التطبيقات في مؤسسة. كثيرًا ما يهدف النموذج القياسي إلى تغطية المؤسسة كلها ويميل إلى أن يصبح مخططًا بطيء الحركة لكل شيء للجميع. واللغة المنشورة محصورة في تبادل محدد بين سياقات محددة، وقد يوجد عدة منها.

## البنية

```mermaid
flowchart LR
    Booking["Booking context<br/>internal Shipment model"] -- translate out --> PL[("Published language<br/>shipment.booked v1<br/>schema + docs")]
    PL -- translate in --> Routing["Routing context<br/>Leg, Load"]
    PL -- translate in --> Billing["Billing context<br/>ChargeableItem"]
    PL -- translate in --> Customs["Customs context<br/>Declaration"]
    PL -- as-is --> Partner["External partner"]
```

تقبع اللغة المنشورة في الوسط أداةً موثقة، لا مكوّنًا قيد التشغيل. يترجم الحجز `Shipment` الداخلي الخاص به إلى رسالة `shipment.booked` v1. ويترجم كل مستهلك تلك الرسالة إلى نموذجه الخاص. وحين يعيد الحجز الهيكلة، لا تتغير إلا الترجمة الصادرة للحجز. وحين تحتاج اللغة نفسها النمو، يضيف مالكها حقولًا اختيارية بطريقة متوافقة أو ينشر إصدارًا جديدًا بجانب القديم.

## مثال

يملك فريق الحجز لغة منشورة صغيرة لأحداث الشحنات. تعيش المواصفة في حزمة مشتركة؛ وأنواع TypeScript ومتحقق وقت التشغيل صورتها الكودية. وكثيرًا ما تولّد الفرق الحقيقية كليهما من JSON Schema أو Protocol Buffers؛ وتُظهر هذه النسخة المكتوبة يدويًا ما يهم.

```typescript
// @acme/shipping-language: the published language, versioned independently of any service.
export const SHIPMENT_BOOKED_V1 = "com.acme.shipping.shipment.booked.v1" as const;

/** Weights are in kilograms; dimensions in centimeters; times are ISO 8601 UTC. */
export interface ShipmentBookedV1 {
  type: typeof SHIPMENT_BOOKED_V1;
  shipmentId: string;          // "SHP-" followed by 10 digits
  bookedAt: string;
  origin: { countryCode: string; postalCode: string };      // ISO 3166-1 alpha-2
  destination: { countryCode: string; postalCode: string };
  pieces: { grossWeightKg: number; lengthCm: number; widthCm: number; heightCm: number }[];
  declaredValue?: { amount: string; currency: string };     // decimal string, ISO 4217
}

export type ValidationResult<T> = { ok: true; value: T } | { ok: false; errors: string[] };

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;
const isPositive = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v > 0;

export function parseShipmentBookedV1(input: unknown): ValidationResult<ShipmentBookedV1> {
  const errors: string[] = [];
  if (!isRecord(input)) return { ok: false, errors: ["message must be an object"] };
  if (input.type !== SHIPMENT_BOOKED_V1) errors.push(`unexpected type ${String(input.type)}`);
  if (typeof input.shipmentId !== "string" || !/^SHP-\d{10}$/.test(input.shipmentId)) errors.push("shipmentId is malformed");
  if (typeof input.bookedAt !== "string" || Number.isNaN(Date.parse(input.bookedAt))) errors.push("bookedAt must be ISO 8601");
  for (const end of ["origin", "destination"] as const) {
    const place = input[end];
    if (!isRecord(place) || typeof place.countryCode !== "string" || !/^[A-Z]{2}$/.test(place.countryCode)) {
      errors.push(`${end}.countryCode must be ISO 3166-1 alpha-2`);
    }
  }
  if (!Array.isArray(input.pieces) || input.pieces.length === 0) errors.push("pieces must be a non-empty array");
  else input.pieces.forEach((p: unknown, i) => {
    const piece = isRecord(p) ? p : undefined;
    if (!piece || !["grossWeightKg", "lengthCm", "widthCm", "heightCm"].every((k) => isPositive(piece[k]))) {
      errors.push(`pieces[${i}] needs positive weight and dimensions`);
    }
  });
  // Unknown extra fields are ignored on purpose, so the language can grow additively.
  return errors.length ? { ok: false, errors } : { ok: true, value: input as unknown as ShipmentBookedV1 };
}
```

يترجم سياق الحجز من نموذجه الخاص. يستخدم `Shipment` الداخلي الخاص به الأرطال والبوصات لأن عملاءه في الولايات المتحدة في الغالب؛ ولا تهتم اللغة المنشورة.

```typescript
import { SHIPMENT_BOOKED_V1, type ShipmentBookedV1 } from "@acme/shipping-language";

interface Parcel { weightLb: number; dimsIn: [number, number, number] }
interface Shipment {
  id: string;
  createdAt: Date;
  from: { country: string; zip: string };
  to: { country: string; zip: string };
  parcels: Parcel[];
  insuredValueCents?: number;
}

const LB_TO_KG = 0.45359237;
const IN_TO_CM = 2.54;
const round = (n: number, places = 2) => Math.round(n * 10 ** places) / 10 ** places;

export function toShipmentBookedV1(s: Shipment): ShipmentBookedV1 {
  return {
    type: SHIPMENT_BOOKED_V1,
    shipmentId: s.id,
    bookedAt: s.createdAt.toISOString(),
    origin: { countryCode: s.from.country, postalCode: s.from.zip },
    destination: { countryCode: s.to.country, postalCode: s.to.zip },
    pieces: s.parcels.map((p) => ({
      grossWeightKg: round(p.weightLb * LB_TO_KG),
      lengthCm: round(p.dimsIn[0] * IN_TO_CM, 1),
      widthCm: round(p.dimsIn[1] * IN_TO_CM, 1),
      heightCm: round(p.dimsIn[2] * IN_TO_CM, 1),
    })),
    ...(s.insuredValueCents !== undefined && {
      declaredValue: { amount: (s.insuredValueCents / 100).toFixed(2), currency: "USD" },
    }),
  };
}
```

يترجم سياق الفوترة إلى الداخل، إلى نموذج لا يعرف إلا الوزن القابل للمحاسبة.

```typescript
import { parseShipmentBookedV1 } from "@acme/shipping-language";

interface ChargeableItem { shipmentRef: string; chargeableKg: number; lane: string }

const VOLUMETRIC_DIVISOR = 5000; // cm³ per kg, a common carrier convention

export function onShipmentBooked(raw: unknown): ChargeableItem {
  const parsed = parseShipmentBookedV1(raw);
  if (!parsed.ok) throw new Error(`Rejected shipment.booked message: ${parsed.errors.join("; ")}`);
  const m = parsed.value;

  const chargeableKg = m.pieces.reduce((sum, p) => {
    const volumetric = (p.lengthCm * p.widthCm * p.heightCm) / VOLUMETRIC_DIVISOR;
    return sum + Math.max(p.grossWeightKg, volumetric);
  }, 0);

  return {
    shipmentRef: m.shipmentId,
    chargeableKg: Math.ceil(chargeableKg * 2) / 2, // bill in half-kilogram steps
    lane: `${m.origin.countryCode}-${m.destination.countryCode}`,
  };
}
```

إن تحوّل الحجز لاحقًا داخليًا إلى النظام المتري، لا تتغير إلا `toShipmentBookedV1`. وإن احتاج التوجيه علمًا للبضائع الخطرة، يضيف مالك اللغة حقل `dangerousGoods` اختياريًا إلى v1، ويظل المستهلكون الذين يتجاهلون الحقول غير المعروفة يعملون.

## متى تستخدمه

- حين تتبادل عدة سياقات، أو شركاء خارجيون، النوع نفسه من المعلومات.
- حين تريد أن يعيد المنتجون هيكلة نماذجهم الداخلية دون التنسيق مع كل مستهلك.
- حين سبب معنى البيانات (الوحدات، والرموز، والمناطق الزمنية، والاختيارية) عيوبًا أو قد يسببها.
- حين يوجد أصلًا معيار صناعي للتبادل: التقاويم، والسجلات الصحية، والرسائل المالية، و[التبادل الإلكتروني للبيانات](https://en.wikipedia.org/wiki/Electronic_data_interchange).
- حين تنشر [حدث النطاق](../حدث-النطاق/) يشترك فيها مستهلكون كثيرون، وتحتاج تلك الأحداث عقدًا متينًا.
- حين تعرض [خدمة المضيف المفتوح](../خدمة-المضيف-المفتوح/) وتحتاج وصفًا دقيقًا لرسائلها.

## متى لا تستخدمه

- سياقان بفريق متماسك واحد ونقطة تكامل واحدة. فقد تكون [النواة المشتركة](../النواة-المشتركة/) أو صيغة متفق عليها بسيطة أرخص من لغة رسمية.
- حين يكون النطاق لا يزال متقلبًا ولا يعرف أحد بعد ما المفاهيم الصحيحة. فالإضفاء الرسمي المبكر جدًا يجمّد التخمينات.
- حين تُغرى بنمذجة المؤسسة كلها في مخطط واحد. فذلك [نموذج البيانات القياسي](../نموذج-البيانات-القياسي/)، بكلفه الخاصة؛ أبقِ اللغات المنشورة محصورة في تبادلات حقيقية.
- حين تكون البيانات داخلية خالصًا لسياق محدود واحد. فصيغ التخزين الداخلية لا تحتاج نشرًا.
- حين يلائم معيار موجود لكنك تفضّل اختراع معيارك راحةً. فاعتماد المعيار أرخص عادةً على المدى الطويل.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يطوّر المنتجون والمستهلكون نماذجهم الداخلية باستقلال | يدفع كل سياق ثمن الترجمة من اللغة وإليها |
| تنمو الترجمات خطيًا مع المشاركين، لا تربيعيًا | تصبح اللغة اعتمادًا مشتركًا يتغير ببطء |
| تقلل الدلالة الدقيقة (الوحدات، والرموز، والاختيارية) عيوب التكامل | يتطلب تصميم لغة جيدة خبرة نطاق وعناية |
| تفتح اللغات القياسية الباب للشركاء والأدوات الجاهزة | قد تكون المعايير كبيرة، ومعقدة، وذات صلة جزئية فقط |
| تمكّن المواصفات الأنواع المولّدة، والتحقق، والتوثيق | تضيف الحوكمة (الملكية، والمراجعة، والإصدارات) عملية |

التوتر المحوري بين لغة عامة بما يكفي لخدمة مشاركين كثيرين ولغة محددة بما يكفي لتكون دقيقة. تصبح اللغة التي تحاول تغطية كل استخدام مخططًا مترامي الأطراف مبهمًا؛ والتي تلائم منتجًا واحدًا بإحكام شديد ليست إلا النموذج الداخلي لذلك المنتج برقم إصدار. احصر كل لغة منشورة في تبادل واضح، ودوّن الدلالة بعناية بقدر النحو، وطوّرها إضافيًا.

## ملاحظات التنفيذ

- **اكتب الدلالة، لا المخطط فقط.** يقول المخطط إن `grossWeightKg` رقم. ويجب أن يقول التوثيق إنه إجمالي، بالكيلوغرام، لكل قطعة، وأكبر من صفر.
- **أصدر اللغة منفصلة عن الخدمات.** حزّمها وحدها، برقم إصدارها الخاص، باتباع [الإصدار الدلالي](../الإصدار-الدلالي/) مثاليًا.
- **فضّل التغيير الإضافي.** أضف حقولًا اختيارية؛ ولا تعِد توظيف حقل موجود أبدًا. وينبغي أن يقرأ المستهلكون بتسامح (انظر [القارئ المتسامح](../القارئ-المتسامح/)).
- **افحص التوافق تلقائيًا.** تستطيع سجلات المخططات لـAvro، أو Protocol Buffers، أو JSON Schema رفض التغييرات غير المتوافقة وقت النشر. وتضيف [العقود الموجهة من المستهلك](../العقود-الموجهة-من-المستهلك/) دليلًا على ما يعتمد عليه المستهلكون فعلًا.
- **استخدم الأغلفة للبيانات الوصفية.** تفصل معايير مثل CloudEvents البيانات الوصفية للحدث (النوع، والمصدر، والوقت، والمعرّف) عن حمولة النطاق، ما يبقي لغتك مركزة.
- **أبقِ الترجمة عند الطرف.** يترجم المنتجون والمستهلكون في وحدة تعيين مخصصة، لا مبعثرة عبر كود النطاق أبدًا.
- **لا تدع مكتبة تصبح اللغة.** شحن الأصناف المولّدة مريح، لكن المواصفة، لا الحزمة، مصدر الحقيقة.

## استخدامات معروفة

- معيار iCalendar (RFC 5545) لغة منشورة لبيانات التقويم تترجم منها وإليها تطبيقات التقويم من موردين مختلفين.
- يعرّف معيار HL7 FHIR موارد مثل `Patient` و`Observation` لغةً منشورة لتبادل بيانات الرعاية الصحية.
- يعرّف معيار ISO 20022 الرسائل المالية التي تستخدمها أنظمة الدفع والبنوك حول العالم.
- خدمت معايير التبادل الإلكتروني للبيانات مثل UN/EDIFACT وANSI X12 طويلًا لغاتٍ منشورة بين الشركاء التجاريين.
- توحّد مواصفة CloudEvents، من Cloud Native Computing Foundation، غلاف رسائل الأحداث عبر المنصات.

## أنماط ذات صلة

- [خدمة المضيف المفتوح](../خدمة-المضيف-المفتوح/): البروتوكول الذي يقدم سياق عبره الوصول؛ ويتحدث عادةً لغة منشورة.
- [طبقة مكافحة الفساد](../طبقة-مكافحة-الفساد/): حيث يترجم مستهلك من اللغة المنشورة إلى نموذجه الخاص.
- [الممتثل](../الممتثل/): مستهلك يعتمد اللغة المنشورة نموذجًا له؛ وهذا أكثر أمانًا بكثير حين تكون اللغة معيارًا جيد التصميم.
- [نموذج البيانات القياسي](../نموذج-البيانات-القياسي/): نموذج مشترك على مستوى المؤسسة؛ واللغة المنشورة أضيق ومحصورة في تبادلات معينة.
- [حدث النطاق](../حدث-النطاق/): الأحداث العابرة لحدود السياقات مرشحة رئيسية للغة منشورة.
- [القارئ المتسامح](../القارئ-المتسامح/): انضباط المستهلك الذي يتيح للغة النمو دون كسر أحد.
- [العقود الموجهة من المستهلك](../العقود-الموجهة-من-المستهلك/): اختبارات تكشف أي أجزاء اللغة يعتمد عليها المستهلكون.
- [خريطة السياقات](../خريطة-السياقات/): حيث تُسجّل علاقات PL.

## المراجع وقراءات إضافية

- Eric Evans، *Domain-Driven Design: Tackling Complexity in the Heart of Software*، Addison-Wesley، 2003، الفصل 14، «Maintaining Model Integrity». <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans، *Domain-Driven Design Reference: Definitions and Pattern Summaries*، Domain Language، 2015. <https://www.domainlanguage.com/ddd/reference/>
- Vaughn Vernon، *Implementing Domain-Driven Design*، Addison-Wesley، 2013، الفصل 3، «Context Maps»، والفصل 13، «Integrating Bounded Contexts». <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Vlad Khononov، *Learning Domain-Driven Design*، O'Reilly Media، 2021، الفصل 4، «Integrating Bounded Contexts». <https://www.oreilly.com/library/view/learning-domain-driven-design/9781098100124/>
- Gregor Hohpe وBobby Woolf، «Canonical Data Model»، *Enterprise Integration Patterns*، Addison-Wesley، 2003. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/CanonicalDataModel.html>
- Microsoft، «Using domain analysis to model microservices»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/microservices/model/domain-analysis>
- B. Desruisseaux (محرر)، «Internet Calendaring and Scheduling Core Object Specification (iCalendar)»، RFC 5545، IETF، 2009. <https://www.rfc-editor.org/rfc/rfc5545>
- HL7، «FHIR». <https://hl7.org/fhir/>
- مواصفة CloudEvents، Cloud Native Computing Foundation. <https://cloudevents.io/>
- ويكيبيديا، «ISO 20022». <https://en.wikipedia.org/wiki/ISO_20022>
