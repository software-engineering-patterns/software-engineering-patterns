---
title: عكس حركة المرور
slug: عكس-حركة-المرور
category: devops
kind: pattern
summary: انسخ طلبات الإنتاج الحية إلى إصدار جديد من خدمة، وأهمل استجاباته، وقارن سلوكه بالإصدار الحالي حتى تختبره على حركة حقيقية دون أن يراه المستخدمون أبدًا.
aliases:
  - عكس حركة المرور
  - تظليل الحركة
  - حركة الظل
  - نسخ الطلبات
  - Traffic Mirroring
  - Traffic Shadowing
  - Shadow Traffic
  - Request Mirroring
tags:
  - deployment
  - testing-in-production
  - service-mesh
  - risk-reduction
related:
  - الإطلاق-المظلم
  - إصدار-الكناري
  - النشر-الأزرق-والأخضر
  - شبكة-الخدمات
  - الحاوية-الجانبية
  - مفتاح-عدم-التكرار
  - مفتاح-الميزة
  - التوجيه-في-البوابة
---
# عكس حركة المرور

## ملخص

يضع نسخ الحركة نسخة من كل طلب حي (أو عينة منها) على نشر ثانٍ «ظل» لخدمة. يجيب النشر الأساسي المستخدم كالمعتاد؛ وتُرمى إجابات الظل أو تُقارن فقط. فتراقب إصدارًا جديدًا يعالج حركة إنتاج حقيقية، بحجم حقيقي، بلا أي كشف للمستخدمين.

## أسماء أخرى

تظليل الحركة (Traffic Shadowing)، وحركة الظل (Shadow Traffic)، ونسخ الطلبات (Request Mirroring). وتعكس الفكرة [نسخ المنافذ](https://en.wikipedia.org/wiki/Port_mirroring) في الشبكات، حيث ينسخ مبدّل الحزم إلى منفذ مراقبة، مطبقة طبقة أعلى على طلبات التطبيق.

## الغرض

اختبار إصدار جديد من خدمة مقابل التنوع والحجم الكاملين لطلبات الإنتاج الحقيقية، قبل أن يعتمد أي مستخدم على استجاباته، بمضاعفة الحركة عند طبقة البنية التحتية ومقارنة النتائج خارج النطاق.

## المشكلة

تعيد شركة لوجستيات كتابة خدمة أسعار الشحن. الخدمة القديمة وحدة في كتلة واحدة عمرها عشر سنوات بمئات القواعد الخاصة بالناقلين، كثير منها غير موثّق. للخدمة الجديدة اختبارات وحدات شاملة، لكن الفريق يعرف أن الاختبارات ترمّز فهمهم للقواعد، لا القواعد نفسها. والمواصفة الكاملة الوحيدة للسلوك الصحيح هي مخرجات الخدمة القديمة على طلبات حقيقية.

سيدع [إصدار الكناري](../إصدار-الكناري/) 1 بالمئة من العملاء يرون الأسعار الجديدة، وسيكون بعضها خاطئًا، ما يعني شحنات مسعّرة خطأً ومديري حسابات غاضبين. وسيتطلب [الإطلاق المظلم](../الإطلاق-المظلم/) تعديل الكتلة الواحدة القديمة لاستدعاء الخدمة الجديدة، وهو ما يحاول الفريق عدم لمسه. ما يريدونه إعادة تشغيل كل طلب سعر حقيقي مقابل الخدمة الجديدة، ومقارنة إجابتها بالقديمة، وإصلاح الفروقات حتى يتفق الاثنان، كل ذلك دون تغيير ما يراه العملاء أو تحرير الكود القديم.

## السياق والقوى المؤثرة

- **الحركة الحقيقية هي الحقيقة الأرضية.** تحتوي طلبات الإنتاج تركيبات لم يفكر أحد في اختبارها.
- **يجب ألا يُمس المستخدمون.** يجب ألا تصل الإجابات الخاطئة من الإصدار الجديد إلى عميل أبدًا.
- **الكتابات هي الجزء الصعب.** مضاعفة قراءة غير ضارة. ومضاعفة «أنشئ شحنة» أو «حمّل البطاقة» قد تنشئ شحنات مزدوجة وتحميلات مزدوجة.
- **يكلّف النسخ سعة.** يحتاج الظل موارد كافية لمعالجة الحصة المنسوخة، ويحتاج الوكيل هامشًا لمضاعفة الطلبات.
- **يجب ألا يتباطأ المسار الأساسي.** يجب أن يكون النسخ بلا تزامن؛ ويجب ألا يؤخر ظل بطيء الاستجابة الحقيقية أبدًا.
- **المقارنة صاخبة.** تختلف الطوابع الزمنية، والمعرّفات المولّدة، والترتيب غير الحتمي في كل استدعاء، حتى بين نسختين من الإصدار نفسه.
- **لا تزال قواعد الخصوصية سارية.** تحمل الطلبات المنسوخة بيانات مستخدمين حقيقية إلى مكوّن جديد، وأحيانًا بيئة جديدة.

## الحل

اضبط وكيلًا أمام الخدمة (حاوية جانبية في [شبكة الخدمات](../شبكة-الخدمات/)، أو بوابة واجهة برمجية، أو وكيلًا عكسيًا) ليرسل كل طلب إلى الأساسي كالمعتاد، وبلا تزامن، نسخة إلى نشر الظل. ولا يعيد الوكيل إلا استجابة الأساسي. وعلّم الطلبات المنسوخة (يلحق Istio وEnvoy `-shadow` بترويسة Host؛ وتستطيع إضافة ترويستك الخاصة أيضًا) حتى يتعرف عليها الظل ويكبت الآثار الجانبية. ولمعرفة هل الظل صحيح، لا سليم فقط، التقط الاستجابتين وقارنهما، متجاهلًا الحقول المعروف اختلافها.

المشاركون:

- **وكيل النسخ**: يضاعف الطلبات، ويرسل النسخ بإطلاق ونسيان، ولا ينتظر الظل أبدًا.
- **الأساسي**: الإصدار الحالي، الذي تذهب استجاباته إلى المستخدمين.
- **الظل**: الإصدار المرشح، يستلم النسخ.
- **حارس الآثار الجانبية**: كود في الظل يحوّل الكتابات والاستدعاءات الصادرة إلى عمليات فارغة، أو يوجّهها إلى مخازن اختبار معزولة، حين يكون الطلب منسوخًا.
- **المقارِن** (اختياري): يجمع استجابتي الأساسي والظل للطلب نفسه ويبلّغ عن الفروق. ويضيف Diffy من Twitter نسخة ثانية من الأساسي ليتعلم أي الحقول صاخبة حتى بين إصدارين متطابقين، ويرشّحها.

كيف يختلف عن جيرانه:

- **[الإطلاق المظلم](../الإطلاق-المظلم/)** يشغّل كودًا جديدًا من داخل التطبيق، الذي يختار ماذا يستدعي. ويحدث النسخ عند طبقة الشبكة، ولا يحتاج تغيير تطبيق لدى المستدعي، ويضاعف طلبات كاملة إلى نشر منفصل كامل.
- **[إصدار الكناري](../إصدار-الكناري/)** يرسل مستخدمين حقيقيين إلى الإصدار الجديد ويعيد استجاباته. ولا يعيد النسخ أبدًا استجابات الظل، فلا يستطيع اكتشاف إلا ما تقيسه، لكنه لا يستطيع إيذاء المستخدمين بإجابة خاطئة.
- **[النشر الأزرق والأخضر](../النشر-الأزرق-والأخضر/)** يتعلق بتبديل أي إصدار حي. والنسخ طريقة للتحقق من البيئة الخاملة بحركة حقيقية قبل التبديل.

## البنية

```mermaid
flowchart LR
    Client[Client] --> Proxy{Mirroring proxy}
    Proxy -- request --> Primary[Primary v1]
    Primary -- response --> Proxy
    Proxy -- response --> Client
    Proxy -. copy, fire and forget .-> Shadow[Shadow v2]
    Shadow -. response discarded .-> Comparator[Comparator]
    Primary -. response copy .-> Comparator
    Shadow --> Guard[Side-effect guard]
```

لا يرى العميل إلا الأساسي. ويرسل الوكيل نسخة من الطلب إلى الظل دون انتظار. ويعالجها الظل وحارس آثاره الجانبية نشط، فيحسب الإجابة نفسها التي كان سيعطيها لمستخدم لكنه لا يكتب شيئًا حقيقيًا. ويستلم المقارِن، إن وُجد، الاستجابتين مفهرستين بمعرّف طلب ويبلّغ عن الفروق.

## مثال

في معظم الأنظمة يكون النسخ نفسه إعدادات بنية تحتية. مثلًا، توجّه VirtualService في Istio نسبة 100 بالمئة من حركة `rates` إلى `v1`، مع `mirror` يشير إلى `v2` و`mirrorPercentage` بقيمة 10. ولا يزال لجانب التطبيق مهمتان: يجب أن يكبت الظل الآثار الجانبية، ويجب أن يقارن شيء النتائج. تُظهر الكتلة الأولى حارسًا في خدمة الأسعار الجديدة.

```typescript
import { AsyncLocalStorage } from "node:async_hooks";

interface RequestContext { requestId: string; shadow: boolean }
const context = new AsyncLocalStorage<RequestContext>();

export function isShadowRequest(headers: Record<string, string | undefined>): boolean {
  // Istio and Envoy append "-shadow" to the host; we also set an explicit header at the gateway.
  return headers["x-shadow-request"] === "true" || (headers.host ?? "").endsWith("-shadow");
}

export function withRequestContext<T>(headers: Record<string, string | undefined>, fn: () => Promise<T>): Promise<T> {
  const requestId = headers["x-request-id"] ?? crypto.randomUUID();
  return context.run({ requestId, shadow: isShadowRequest(headers) }, fn);
}

interface QuoteRepository { save(quote: RateQuote): Promise<void> }
interface RateQuote { requestId: string; carrier: string; service: string; amountCents: number; currency: string }

/** Wraps any repository so shadow requests never write to the real store. */
export class ShadowSafeQuoteRepository implements QuoteRepository {
  constructor(private readonly real: QuoteRepository, private readonly shadowSink: QuoteRepository) {}

  async save(quote: RateQuote): Promise<void> {
    const ctx = context.getStore();
    return ctx?.shadow ? this.shadowSink.save(quote) : this.real.save(quote);
  }
}
```

الكتلة الثانية مقارِن خفيف. ينشر الإصداران استجاباتهما لكل معرّف طلب إلى موضوع مقارنة؛ ويزاوجها المقارِن، ويوحّد الحقول الصاخبة، ويعد عدم التطابقات حسب الحقل حتى تصلح أكبر الفئات أولًا.

```typescript
interface CapturedResponse {
  requestId: string;
  role: "primary" | "shadow";
  status: number;
  body: unknown;
}

type Diff = { path: string; primary: unknown; shadow: unknown };

const NOISY_FIELDS = new Set(["quoteId", "generatedAt", "traceId"]);

export function diff(a: unknown, b: unknown, path = "$"): Diff[] {
  if (Object.is(a, b)) return [];
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) {
    return [{ path, primary: a, shadow: b }];
  }
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  const out: Diff[] = [];
  for (const key of keys) {
    if (NOISY_FIELDS.has(key)) continue;
    out.push(...diff((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key], `${path}.${key}`));
  }
  return out;
}

export class ShadowComparator {
  private readonly pending = new Map<string, CapturedResponse>();
  readonly mismatchesByPath = new Map<string, number>();
  compared = 0;
  matched = 0;

  constructor(private readonly onMismatch: (requestId: string, diffs: Diff[]) => void) {}

  accept(response: CapturedResponse): void {
    const other = this.pending.get(response.requestId);
    if (!other) {
      this.pending.set(response.requestId, response);
      return;
    }
    this.pending.delete(response.requestId);
    const primary = response.role === "primary" ? response : other;
    const shadow = response.role === "shadow" ? response : other;

    this.compared++;
    const diffs = primary.status === shadow.status
      ? diff(primary.body, shadow.body)
      : [{ path: "$status", primary: primary.status, shadow: shadow.status }];
    if (diffs.length === 0) {
      this.matched++;
      return;
    }
    for (const d of diffs) this.mismatchesByPath.set(d.path, (this.mismatchesByPath.get(d.path) ?? 0) + 1);
    this.onMismatch(primary.requestId, diffs);
  }

  matchRate(): number {
    return this.compared === 0 ? 1 : this.matched / this.compared;
  }
}

// Usage: consume captured responses from a queue and report daily.
const comparator = new ShadowComparator((id, diffs) =>
  console.warn(`rate mismatch ${id}`, diffs.slice(0, 5)),
);
declare function subscribe(topic: string, handler: (msg: CapturedResponse) => void): void;
subscribe("rates.responses", (msg) => comparator.accept(msg));
```

يُنهي المقارِن الإنتاجي أيضًا المدخلات غير المزاوجة (قد تنتهي مهلة الظل)، ويأخذ عينات لحد الذاكرة، ويخزن عدم التطابقات للمراجعة اللاحقة. والأعداد على مستوى الحقل هي ما يقود العمل: «يختلف `$.amountCents` في 2.1 بالمئة من الطلبات، معظمها لناقل واحد» علة ملموسة للملاحقة.

## متى تستخدمه

- تستبدل خدمة أو تعيد كتابتها وسلوك القديمة على الحركة الحقيقية أفضل مواصفة لديك.
- تحتاج التحقق من أداء إصدار جديد واستخدامه للموارد عند حمل الإنتاج الكامل قبل التبديل.
- الخدمة قراءات في معظمها، أو يمكن إعادة توجيه كتاباتها أو كبتها بموثوقية.
- لديك طبقة وكيل (شبكة خدمات، أو بوابة، أو موازن حمل) تستطيع مضاعفة الطلبات، فلا يحتاج المستدعون تغيير كود.
- تستمر اختبارات ما قبل الإنتاج في النجاح بينما يستمر الإنتاج في مفاجأتك.

## متى لا تستخدمه

- حين تطلق الطلبات آثارًا جانبية لا يستطيع الظل كبتها: المدفوعات، ورسائل البريد، والاستدعاءات إلى أطراف ثالثة تفوتر لكل طلب أو ليست [عديمة التكرار](https://en.wikipedia.org/wiki/Idempotence).
- حين يتشارك الظل قاعدة بيانات مع الأساسي وسيكتب إليها. تفسد الكتابات المضاعفة البيانات؛ أعطِ الظل مخزنه الخاص أو وضع تشغيل جاف.
- حين تحتاج معرفة كيف يتفاعل المستخدمون. لا يرون الظل أبدًا؛ استخدم [اختبار A/B](../اختبار-a-b/).
- حين تكون السعة ضيقة. يضاعف نسخ 100 بالمئة من الحركة تقريبًا الحمل على طبقة الخدمة وعلى أي شيء يستدعيه الظل.
- حين لا يهم السلوك الجديد إلا داخل مسار كود واحد لخدمة قائمة. [الإطلاق المظلم](../الإطلاق-المظلم/) أو تجربة داخل العملية أبسط.
- حين تمنع اللوائح نسخ البيانات الشخصية إلى بيئة الظل.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| حركة إنتاج حقيقية بلا أثر على المستخدمين | يجب كبت الآثار الجانبية أو عزلها، وهذا يتطلب عملًا حقيقيًا |
| لا تغيير على المستدعين؛ يُضبط في الوكيل | كلفة بنية تحتية إضافية للظل وكل ما يستدعيه |
| يتحقق من الصحة بالمقارنة، لا السلامة فقط | مقارنة الاستجابات صاخبة وتحتاج توحيدًا |
| يقيس الكمون واستخدام الموارد عند الحمل الحقيقي | لا يستطيع كشف المشكلات في السلوك الموجه للمستخدمين أو في الكتابات المكبوتة |
| آمن للتشغيل أيامًا أو أسابيع بينما تكرر المحاولة | قد لا تُعاد التدفقات ذات الحالة (تسلسلات الجلسات) بشكل ذي معنى |

التوتر المحوري بين الأمانة والعزل. كلما تصرف الظل مثل نشر حقيقي (يكتب، ويستدعي خدمات نازلة)، اختبر أكثر وزاد خطر تسربه إلى العالم الحقيقي. وتحسمه معظم الفرق بنسخ القراءات بحرية، وحراسة الكتابات بعلم ظل صريح، وقبول أن مسارات الكتابة تحتاج تقنية مختلفة، مثل الكناري، للتحقق منها بالكامل.

## ملاحظات التنفيذ

- **تتضاعف الاستدعاءات النازلة.** قد يستدعي طلب منسوخ إلى الخدمة A الخدمات B، وC، وD. قرر هل تذهب تلك الاستدعاءات إلى اعتماديات حقيقية (بحملها وآثارها الجانبية) أو إلى بدائل، ومرر علامة الظل حتى تعرف كل قفزة.
- **خذ عينة قبل أن تذهب إلى 100 بالمئة.** ابدأ ببضعة بالمئة وحدّد حجم الظل وفقًا لذلك.
- **انسخ بموارد محدودة.** يجب أن يسقط الوكيل نسخ المرآة بدلًا من وضعها في طابور حين يكون الظل بطيئًا؛ ويرسل Istio وEnvoy النسخ بإطلاق ونسيان لهذا السبب.
- **استثنِ الحركة المنسوخة من المقاييس المهمة.** ينبغي أن تتجاهل الفوترة، والتحليلات، وحدود المعدل طلبات الظل، وإلا ستعد لوحات معلوماتك مرتين.
- **أمّن الظل مثل الإنتاج.** يعالج بيانات إنتاج، فتنطبق ضوابط الوصول، وقواعد التسجيل، والاحتفاظ نفسها.
- **التسجيل وإعادة التشغيل تنويع.** تلتقط أدوات مثل GoReplay الحركة لإعادة تشغيلها لاحقًا مقابل بيئة اختبار، مقايضةً الفورية مقابل العزل الكامل.

## استخدامات معروفة

- تدعم VirtualService في Istio كلًّا من `mirror` و`mirrorPercentage` لتظليل الحركة إلى مجموعة جزئية أخرى.
- تدعم إعدادات المسارات في Envoy `request_mirror_policies` بعينات مضبوطة وقت التشغيل.
- يوفر NGINX الوحدة `ngx_http_mirror_module` التي ترسل طلبات فرعية منسوخة.
- يقارن Diffy من Twitter (الذي يُصان الآن باسم OpenDiffy) الاستجابات من مرشح مقابل نسخة أساسية وثانوية من الإصدار الحالي لترشيح الضجيج.
- ينسخ AWS VPC Traffic Mirroring حزم الشبكة من واجهات الشبكة المرنة، وهو النظير على طبقة الشبكة.

## أنماط ذات صلة

- [الإطلاق المظلم](../الإطلاق-المظلم/): استدعاء داخل العملية لكود جديد بنتائج مخفية؛ والنسخ نظيره على مستوى البنية التحتية.
- [إصدار الكناري](../إصدار-الكناري/): الخطوة التالية المعتادة، حيث يرى مستخدمون حقيقيون استجابات الإصدار الجديد.
- [النشر الأزرق والأخضر](../النشر-الأزرق-والأخضر/): يستطيع النسخ التحقق من البيئة الخاملة قبل التحويل.
- [شبكة الخدمات](../شبكة-الخدمات/): أشيع مكان لضبط النسخ.
- [الحاوية الجانبية](../الحاوية-الجانبية/): كثيرًا ما يجري الوكيل الذي يضاعف الحركة حاوية جانبية بجوار كل نسخة.
- [التوجيه في البوابة](../التوجيه-في-البوابة/): تستطيع بوابة واجهة برمجية أداء النسخ عند الحافة.
- [مفتاح عدم التكرار](../مفتاح-عدم-التكرار/): يساعد على جعل الكتابات المضاعفة غير ضارة حيث لا يمكن تجنبها.
- [مفتاح الميزة](../مفتاح-الميزة/): يستطيع تبديل السلوك على جانب الظل، مثل أي الكتابات تُكبت.

## المراجع وقراءات إضافية

- توثيق Istio، «Mirroring». <https://istio.io/latest/docs/tasks/traffic-management/mirroring/>
- توثيق Envoy، «Route components (proto)»، `RouteAction.RequestMirrorPolicy`. <https://www.envoyproxy.io/docs/envoy/latest/api-v3/config/route/v3/route_components.proto>
- توثيق NGINX، «Module ngx_http_mirror_module». <https://nginx.org/en/docs/http/ngx_http_mirror_module.html>
- OpenDiffy، مستودع مصدر Diffy. <https://github.com/opendiffy/diffy>
- مستودع مصدر GoReplay. <https://github.com/buger/goreplay>
- Alec Warner وŠtěpán Davidovič، «Canarying Releases»، في *The Site Reliability Workbook*، O'Reilly، 2018. مفيد لجانب التقييم في مقارنة إصدارين. <https://sre.google/workbook/canarying-releases/>
- Martin Fowler، «DarkLaunching»، martinfowler.com، 2020. <https://martinfowler.com/bliki/DarkLaunching.html>
- ويكيبيديا، «Port mirroring». <https://en.wikipedia.org/wiki/Port_mirroring>
