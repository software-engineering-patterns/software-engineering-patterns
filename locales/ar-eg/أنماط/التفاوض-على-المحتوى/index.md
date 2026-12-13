---
title: التفاوض على المحتوى
slug: التفاوض-على-المحتوى
category: api-design
kind: pattern
summary: قدّم تمثيلات مختلفة للمورد نفسه، مثل JSON أو CSV، أو الإنجليزية أو الألمانية، من معرّف موارد موحد واحد، تُختار مما يقول العميل إنه يقبله.
aliases:
  - التفاوض على المحتوى
  - Conneg
  - التفاوض الذي يقوده الخادم
  - التفاوض الاستباقي
  - Content Negotiation
  - Server-Driven Negotiation
  - Proactive Negotiation
tags:
  - http
  - rest
  - media-types
  - interoperability
related:
  - إصدارات-واجهة-برمجة-التطبيقات
  - مؤشر-التنسيق
  - مترجم-الرسائل
  - تفاصيل-المشكلة
  - القارئ-المتسامح
  - الاستجابة-الجزئية
  - واجهات-خلفية-للواجهات-الأمامية
---
# التفاوض على المحتوى

## ملخص

يدع التفاوض على المحتوى معرّف موارد موحدًا واحدًا يعرّف موردًا بينما يختار الخادم تمثيلًا يناسب كل عميل: صيغة (JSON، أو CSV، أو XML)، أو لغة، أو مخطط ضغط. يذكر العميل تفضيلاته في ترويسات الطلب مثل `Accept` و`Accept-Language`، ويختار الخادم أفضل تطابق متاح، ويوسمه بـ`Content-Type` و`Content-Language`، ويخبر الذاكرات المؤقتة بأي الترويسات أثّرت في الاختيار عبر `Vary`.

## أسماء أخرى

Conneg، أو التفاوض الذي يقوده الخادم (Server-Driven Negotiation)، أو التفاوض الاستباقي (Proactive Negotiation، المصطلح الذي يستخدمه RFC 9110). والبديل الأقل شيوعًا، حيث يسرد الخادم الخيارات ويختار العميل، هو التفاوض التفاعلي أو الذي يقوده الوكيل.

## الغرض

فصل هوية المورد عن صيغة تمثيلاته، حتى يستطيع عملاء مختلفون الحصول على الصيغة التي يفهمونها أفضل من العنوان نفسه، ويمكن إضافة صيغ جديدة دون معرّفات موارد جديدة.

## المشكلة

تكشف خدمة فوترة الفواتير عند `/v1/invoices`. يريد تطبيق الويب JSON. ويريد فريق المالية فتح القائمة نفسها في جدول بيانات، فيضيف أحد `/v1/invoices.csv`. ثم تريد شركة تابعة أوروبية أوصاف أسطر الفواتير بالألمانية، فيظهر `/v1/de/invoices`. ولا يزال تكامل شريك يحتاج XML، فيتبع `/v1/invoices.xml`. حصل كل متغير على معالجه الخاص، وفحص تفويضه الخاص، وعلله الخاصة: يتجاهل تصدير CSV مرشح التاريخ، ونسي المسار الألماني فحص المستأجر.

وتنكسر الروابط أيضًا. فاتورة JSON تربط إلى `/v1/customers/42` ترسل عميلًا يفضل CSV إلى JSON. ولأن لكل متغير معرّف موارده الخاص، تُخزّن الفاتورة نفسها مؤقتًا أربع مرات تحت أربعة مفاتيح، دون طريقة لمعرفة أنها المورد نفسه.

الالتباس الكامن بين *ما* يريده العميل (فواتير مارس) و*كيف* يريد تمثيلها. ويوجد نظام [نوع الوسائط](https://en.wikipedia.org/wiki/Media_type) وترويسات التفاوض في HTTP لإبقائهما منفصلين.

## السياق والقوى المؤثرة

- **يختلف العملاء فيما يستطيعون استهلاكه.** تحتاج المتصفحات، وجداول البيانات، وأنظمة الشركاء، وتطبيقات الهاتف صيغًا مختلفة.
- **ينبغي أن تكون للمورد هوية واحدة.** تعمل الروابط، والإشارات المرجعية، والصلاحيات، والذاكرات المؤقتة كلها أفضل حين يعني معرّف واحد شيئًا واحدًا.
- **لا يستطيع كل عميل ضبط الترويسات.** قد لا يتحكم رابط في بريد إلكتروني أو ميزة «استورد من رابط» في جدول بيانات إلا في الرابط.
- **يجب ألا تخلط الذاكرات المؤقتة المتغيرات.** تكسر ذاكرة مؤقتة مشتركة تقدم جسم CSV لعميل JSON الأشياء بطرق مربكة.
- **الافتراضيات مهمة.** يرسل عملاء كثيرون `Accept: */*` أو لا شيء إطلاقًا.
- **تحتاج الأخطاء صيغة أيضًا.** لا يزال العميل الذي طلب CSV يحتاج خطأً مقروءًا آليًا حين يفشل شيء.

## الحل

عامل معرّف الموارد الموحد بوصفه المورد ودع ترويسات الطلب تختار التمثيل، متبعًا القسم 12 من RFC 9110:

1. **يرسل العملاء التفضيلات.** يقول `Accept: text/csv, application/json;q=0.5` «CSV مفضل، وJSON مقبول». المعامل `q` قيمة جودة بين 0 و1؛ ويعني `q=0` «غير مقبول». والأحرف البديلة مثل `text/*` و`*/*` مسموحة، ويتجاوز النطاق الأكثر تحديدًا الأقل تحديدًا. ويعمل `Accept-Language` و`Accept-Encoding` بالطريقة نفسها للغات و[الضغط](https://en.wikipedia.org/wiki/HTTP_compression).
2. **يختار الخادم.** يقارن ما يستطيع إنتاجه بما يقبله العميل، ويختار التطابق الأعلى جودة، ويكسر التعادلات بترتيب تفضيله الخاص.
3. **يوسم الخادم النتيجة.** تصف `Content-Type`، و`Content-Language`، و`Content-Encoding` ما أُرسل فعلًا.
4. **يخبر الخادم الذاكرات المؤقتة.** يجعل `Vary: Accept, Accept-Language` الذاكرات المؤقتة المشتركة تخزن مدخلًا منفصلًا لكل تركيبة من قيم تلك الترويسات.
5. **يعالج الخادم «لا تطابق».** حين لا يوجد شيء مقبول، استجب بـ`406 Not Acceptable`، أو تجاهل الترويسة وأرسل التمثيل الافتراضي، الذي يسمح به RFC 9110 أيضًا. ولأجسام الطلبات، الحالة المرآة `415 Unsupported Media Type` حين لا يكون `Content-Type` الذي أرسله العميل مدعومًا.

المشاركون هم **العميل**، الذي يعلن التفضيلات؛ و**المفاوض**، الذي يحلل الترويسات ويختار متغيرًا؛ و**كتّاب التمثيلات** (المسلسلات)، واحد لكل صيغة مدعومة؛ و**الذاكرات المؤقتة**، التي تحترم `Vary`.

يُستخدم [التفاوض على المحتوى](https://en.wikipedia.org/wiki/Content_negotiation) كثيرًا لـ[إصدارات واجهة برمجة التطبيقات](../إصدارات-واجهة-برمجة-التطبيقات/) عبر أنواع وسائط البائعين مثل `application/vnd.example.invoice.v2+json`. هذا خيار مشروع، لكنه إصدار مسلّم عبر التفاوض، ويرث تكاليف التفاوض: الإصدارات غير مرئية في الروابط والسجلات، ويجب أن تتغير كل ذاكرة مؤقتة على `Accept`.

## البنية

```mermaid
flowchart TD
    R[GET /v1/invoices<br/>Accept: text/csv, application/json;q=0.5] --> N{Negotiator}
    N -->|parse q-values and wildcards| S[Score each supported type]
    S --> B{Best score above 0?}
    B -->|yes, text/csv| W1[CSV writer]
    B -->|yes, application/json| W2[JSON writer]
    B -->|no| E[406 Not Acceptable<br/>problem+json listing supported types]
    W1 --> H[Set Content-Type and Vary: Accept]
    W2 --> H
    H --> C[(Shared cache keys on URI + Accept)]
```

يجلب المعالج المورد مرة، مستقلًا عن الصيغة. ويقيّم المفاوض كل صيغة يدعمها الخادم مقابل ترويسة `Accept` للعميل، مستخدمًا أكثر نطاق مطابق تحديدًا لكلٍّ منها. ويختار أفضل تقييم موجب كاتبًا. وتحمل الاستجابة دائمًا `Vary: Accept`، فتبقي الذاكرات المؤقتة متغيري CSV وJSON منفصلين.

## مثال

مفاوض صغير بلا اعتماديات ينفذ قيم `q`، والأحرف البديلة، والتحديد، يستخدمه سرد الفواتير.

```typescript
interface MediaRange {
  type: string;
  subtype: string;
  q: number;
}

function parseAccept(header: string | null): MediaRange[] {
  if (header === null || header.trim() === "") return [{ type: "*", subtype: "*", q: 1 }];
  return header.split(",").flatMap((part) => {
    const [mediaRange, ...params] = part.trim().split(";").map((s) => s.trim());
    const [type, subtype] = (mediaRange ?? "").toLowerCase().split("/");
    if (!type || !subtype) return [];
    const qParam = params.find((p) => p.toLowerCase().startsWith("q="));
    const q = qParam ? Number.parseFloat(qParam.slice(2)) : 1;
    return Number.isNaN(q) ? [] : [{ type, subtype, q: Math.min(Math.max(q, 0), 1) }];
  });
}

function specificity(range: MediaRange, type: string, subtype: string): number {
  if (range.type === type && range.subtype === subtype) return 3;
  if (range.type === type && range.subtype === "*") return 2;
  if (range.type === "*" && range.subtype === "*") return 1;
  return 0; // does not match
}

/** Returns the best supported media type, or undefined when none is acceptable. */
export function negotiate(acceptHeader: string | null, supported: readonly string[]): string | undefined {
  const ranges = parseAccept(acceptHeader);
  let best: { mediaType: string; q: number } | undefined;

  for (const mediaType of supported) {
    // Server preference breaks ties, so list `supported` in preferred order.
    const [type, subtype] = mediaType.split("/") as [string, string];
    let matched: { q: number; spec: number } | undefined;
    for (const range of ranges) {
      const spec = specificity(range, type, subtype);
      if (spec > 0 && (matched === undefined || spec > matched.spec)) matched = { q: range.q, spec };
    }
    if (matched && matched.q > 0 && (best === undefined || matched.q > best.q)) {
      best = { mediaType, q: matched.q };
    }
  }
  return best?.mediaType;
}
```

يحمّل المعالج الفواتير مرة ويسلّمها إلى كاتب يختاره المفاوض. ويُتفاوض على الأخطاء أيضًا: يحصل العميل الذي لا يستطيع قبول JSON على جسم [تفاصيل المشكلة](../تفاصيل-المشكلة/) رغم ذلك، لأن RFC 9110 يدع الخادم يرسل خطأً بصيغة لم يطلبها العميل.

```typescript
interface Invoice {
  number: string;
  customer: string;
  issuedOn: string; // ISO date
  totalCents: number;
  currency: string;
}

type Writer = (invoices: Invoice[]) => string;

const csvCell = (value: string): string => (/[",\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value);

const WRITERS: Record<string, Writer> = {
  "application/json": (invoices) => JSON.stringify({ invoices }),
  "text/csv": (invoices) =>
    [
      "number,customer,issued_on,total,currency",
      ...invoices.map((i) =>
        [i.number, i.customer, i.issuedOn, (i.totalCents / 100).toFixed(2), i.currency].map(csvCell).join(","),
      ),
    ].join("\r\n"),
};
const SUPPORTED = Object.keys(WRITERS); // JSON first: preferred on ties and for */*

export async function listInvoices(
  request: Request,
  load: (month: string) => Promise<Invoice[]>,
): Promise<Response> {
  const mediaType = negotiate(request.headers.get("accept"), SUPPORTED);
  if (mediaType === undefined) {
    return Response.json(
      {
        type: "https://api.example.com/problems/not-acceptable",
        title: "No acceptable representation",
        status: 406,
        detail: `Supported media types: ${SUPPORTED.join(", ")}`,
      },
      { status: 406, headers: { "content-type": "application/problem+json", vary: "Accept" } },
    );
  }

  const month = new URL(request.url).searchParams.get("month") ?? new Date().toISOString().slice(0, 7);
  const invoices = await load(month); // one query, whatever the format
  return new Response(WRITERS[mediaType]!(invoices), {
    headers: {
      "content-type": mediaType === "text/csv" ? "text/csv; charset=utf-8" : mediaType,
      vary: "Accept",
      "cache-control": "private, max-age=60",
    },
  });
}
```

يطلب العملاء ما يحتاجونه من معرّف الموارد نفسه:

```typescript
// The web app
const json = await fetch("https://billing.example.com/v1/invoices?month=2026-03", {
  headers: { accept: "application/json" },
});

// The finance export: CSV preferred, JSON as a fallback
const csv = await fetch("https://billing.example.com/v1/invoices?month=2026-03", {
  headers: { accept: "text/csv, application/json;q=0.5" },
});
console.log(csv.headers.get("content-type")); // "text/csv; charset=utf-8"
```

إضافة XML لاحقًا تعني إضافة كاتب واحد. ويبقى منطق المرشح، والتفويض، والاستعلام في مكان واحد، فلا يعود تصدير CSV قادرًا على تجاهل مرشح التاريخ.

## متى تستخدمه

- للمورد نفسه فعلًا عدة تمثيلات مفيدة: JSON للبرامج، وCSV لجداول البيانات، وPDF للطباعة، وصور بعدة صيغ.
- تخدم مستخدمين بعدة لغات وتريد معرّفًا واحدًا لكل مورد لا واحدًا لكل لغة.
- تريد أن تعالج الخوادم والوكلاء الضغط (`Accept-Encoding`) بشفافية.
- العملاء برامج تستطيع ضبط الترويسات بموثوقية، مثل عملاء الواجهات البرمجية وحزم SDK (حزم تطوير البرمجيات).
- تتبنى صيغة قياسية إلى جانب صيغة قديمة، مثلًا `application/problem+json` بجوار صيغة أخطاء قائمة.

## متى لا تستخدمه

- لا يستطيع العملاء ضبط الترويسات: الروابط في رسائل البريد، وأشرطة عناوين المتصفح، أو الأدوات التي لا تأخذ إلا رابطًا. قدّم معامل استعلام أو امتداد ملف أيضًا، أو بدلًا من ذلك.
- «التمثيلات» في الحقيقة موارد مختلفة، مثل ملخص وتقرير كامل ببيانات مختلفة. أعطها معرّفات مختلفة، أو استخدم [الاستجابة الجزئية](../الاستجابة-الجزئية/) لاختيار الحقول.
- التخزين المؤقت عبر بنية تحتية تتجاهل `Vary` أو تسيء معالجتها، فتتسرب المتغيرات بين العملاء.
- قابلية التصحيح والاكتشاف أهم من نقاء معرّفات الموارد. الصيغة في الرابط مرئية في السجلات، وسهلة المشاركة، وسهلة التجربة في متصفح.
- تحتاج أشكال استجابة مختلفة لكل نوع عميل. هذه مهمة [واجهات خلفية للواجهات الأمامية](../واجهات-خلفية-للواجهات-الأمامية/)، لا التفاوض على الصيغة.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| معرّف واحد لكل مورد، بغض النظر عن الصيغة أو اللغة | اختيار التمثيل غير مرئي في الرابط، والسجلات، والإشارات المرجعية |
| منطق مشترك: الاستعلام، والمرشح، والتفويض مكتوبة مرة | يجب أن تتغير الذاكرات المؤقتة على الترويسات، ما يقلل معدلات الإصابة |
| تُضاف صيغ جديدة دون نقاط جديدة | تحليل `Accept` بشكل صحيح (الأحرف البديلة، و`q`، والتحديد) دقيق ومزعج |
| آلية HTTP قياسية تفهمها المتصفحات، والوكلاء، وشبكات CDN | يرسل بعض العملاء ترويسات مبهمة مثل `*/*`، ما يجعل الافتراضي حاسمًا |
| طريقة نظيفة لطرح أنواع وسائط جديدة إلى جانب القديمة | تحتاج الأخطاء والحالات الحدية (`406`، و`415`) تصميمًا متعمدًا |

التوتر المحوري بين نموذج موارد نظيف والوضوح العملي. يبقي التفاوض على المحتوى معرّفات الموارد ذات معنى والمنطق في مكان واحد، لكنه يخفي التمثيل المختار في ترويسات لا يراها الناس حين يلصقون رابطًا أو يقرؤون سجل وصول. وتستقر واجهات برمجية كثيرة على التفاوض آليةً ومعامل استعلام (مثل `?format=csv`) تجاوزًا صريحًا يأخذ الأسبقية، ما يرضي البرامج والبشر معًا.

## ملاحظات التنفيذ

- **أرسل `Vary` دائمًا.** يجب أن تسرد أي استجابة يعتمد محتواها على `Accept`، أو `Accept-Language`، أو `Accept-Encoding` تلك الترويسات في `Vary`، بما في ذلك استجابات الأخطاء واستجابات `304`.
- **قرر ما يعنيه `*/*` والترويسة المفقودة.** رتّب أنواعك المدعومة حتى يكون الافتراضي متعمدًا، عادةً JSON لواجهة برمجية.
- **أعد `406` أو افتراضيًا، باتساق.** إعادة `406` صارمة وواضحة؛ والرجوع إلى الافتراضي أودّ للعملاء المهملين. اختر واحدًا لكل واجهة برمجية ووثّقه.
- **ارفض أجسام الطلبات المجهولة بـ`415`.** يغطي التفاوض ما ترسله؛ وتغطي فحوص `Content-Type` ما تستلمه. ولـ`PATCH`، تعلن ترويسة `Accept-Patch` (RFC 5789) أنواع الأجسام المدعومة؛ وخلاف ذلك اسردها في تفصيل مشكلة.
- **أعطِ كل متغير ETag خاصًا.** يجب ألا يعامل [الطلب الشرطي](../الطلب-الشرطي/) جسمي CSV وJSON البايتات نفسها.
- **استخدم مكتبة في الإنتاج** حين يقدم إطارك واحدة. تتضمن معظم أطر الويب مفاوضين مختبرين؛ يُظهر المثال القواعد، لا سببًا لإعادة تنفيذها.
- **ميّزه عن صيغ الرسائل في التكامل.** في المراسلة، يخبر [مؤشر التنسيق](../مؤشر-التنسيق/) في كل رسالة المستقبِل كيف يحللها، ويحوّل [مترجم الرسائل](../مترجم-الرسائل/) بين الصيغ. ويحدث التفاوض على المحتوى قبل إنتاج الاستجابة، بين العميل والخادم.
- **اقرأ بتساهل.** ينبغي أن يتبع العملاء الذين يستلمون JSON مقاربة [القارئ المتسامح](../القارئ-المتسامح/) رغم ذلك، لأن التفاوض يختار صيغة، لا مخططًا دقيقًا.

## استخدامات معروفة

- ترسل متصفحات الويب `Accept`، و`Accept-Language`، و`Accept-Encoding` في كل طلب، وتستخدمها خوادم الويب وشبكات CDN لاختيار صيغ الصور المضغوطة، أو المترجمة، أو الحديثة.
- توصي واجهة GitHub البرمجية REST بـ`Accept: application/vnd.github+json` وتدعم أنواع وسائط مخصصة لبعض النقاط، مثل العروض الخام أو HTML لمحتويات الملفات.
- يختار ASP.NET Core وSpring MVC منسّقات المخرجات أو محوّلات الرسائل بناءً على ترويسة `Accept`.
- تقدم خوادم RDF (إطار وصف الموارد) والبيانات المترابطة عادةً Turtle، أو JSON-LD، أو HTML من معرّف الموارد نفسه عبر التفاوض.

## أنماط ذات صلة

- [إصدارات واجهة برمجة التطبيقات](../إصدارات-واجهة-برمجة-التطبيقات/): إصدار نوع الوسائط استراتيجية إصدار واحدة مبنية على التفاوض على المحتوى.
- [مؤشر التنسيق](../مؤشر-التنسيق/): النظير في المراسلة، حقل يخبر المستقبِل بأي صيغة تستخدمها رسالة.
- [مترجم الرسائل](../مترجم-الرسائل/): يحوّل بين الصيغ داخل خط تكامل بدلًا من وقت الطلب.
- [تفاصيل المشكلة](../تفاصيل-المشكلة/): الصيغة التي تُستخدم لاستجابات `406` و`415`.
- [القارئ المتسامح](../القارئ-المتسامح/): يبقي العملاء متينين مع تطور التمثيلات المتفاوض عليها.
- [الاستجابة الجزئية](../الاستجابة-الجزئية/): يختار الحقول لا الصيغ؛ وكلاهما ينشئ متغيرات ذاكرة مؤقتة.
- [واجهات خلفية للواجهات الأمامية](../واجهات-خلفية-للواجهات-الأمامية/): يفصّل أشكال البيانات لكل نوع عميل، وهو ما ينبغي ألا يحاول التفاوض فعله.

## المراجع وقراءات إضافية

- R. Fielding وM. Nottingham وJ. Reschke (محررون)، RFC 9110، «HTTP Semantics»، IETF، 2022. يعرّف القسم 12 التفاوض على المحتوى؛ ويعرّف القسم 12.5 عائلة ترويسات `Accept`. <https://www.rfc-editor.org/rfc/rfc9110>
- N. Freed وJ. Klensin وT. Hansen، RFC 6838، «Media Type Specifications and Registration Procedures»، IETF، 2013. يعرّف أشجار البائعين مثل `vnd.` واللواحق المنظمة. <https://www.rfc-editor.org/rfc/rfc6838>
- Roy Thomas Fielding، «Architectural Styles and the Design of Network-based Software Architectures»، أطروحة دكتوراه، University of California, Irvine، 2000. يفصل الفصل 5 الموارد عن تمثيلاتها. <https://ics.uci.edu/~fielding/pubs/dissertation/top.htm>
- MDN Web Docs، «Content negotiation». <https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Content_negotiation>
- MDN Web Docs، «Vary». <https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Vary>
- Leonard Richardson وMike Amundsen، *RESTful Web APIs*، O'Reilly Media، 2013.
- Microsoft، «Web API design best practices»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/best-practices/api-design>
- GitHub، «Getting started with the REST API»، GitHub Docs. <https://docs.github.com/en/rest/using-the-rest-api/getting-started-with-the-rest-api>
- ويكيبيديا، «Content negotiation». <https://en.wikipedia.org/wiki/Content_negotiation>
