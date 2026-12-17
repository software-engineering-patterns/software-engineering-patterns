---
title: الحاوية الجانبية
slug: الحاوية-الجانبية
category: cloud
kind: pattern
summary: انشر عملية مساندة بجانب كل نسخة من تطبيق، تتشارك دورة حياته، ومضيفه، وموارده، حتى يمكن إضافة قدرات شاملة دون تغيير التطبيق نفسه.
aliases:
  - الرفيق
  - حاوية الرفيق
  - المرافق
  - Sidecar
  - Sidecar container
  - Sidekick
tags:
  - containers
  - kubernetes
  - distributed-systems
  - cross-cutting-concerns
related:
  - السفير
  - حاوية-المحوّل
  - شبكة-الخدمات
  - التهيئة-الخارجية
  - تجميع-السجلات
  - هيكل-الخدمات-المصغرة
  - المزخرف
  - فصل-الاهتمامات
---
# الحاوية الجانبية

## ملخص

الرفيق عملية مساعدة تعمل بجانب تطبيقك، مساعد واحد لكل نسخة تطبيق، في وحدة الجدولة نفسها. يتشارك مضيف التطبيق، وشبكته، وتخزينه، ويبدأ ويتوقف معه، ويضيف قدرة لا يريد التطبيق امتلاكها: شحن السجلات، أو مزامنة التهيئة، أو إنهاء TLS، أو تحديث بيانات الاعتماد. فيبقى التطبيق مركزًا على وظيفته، ويمكن كتابة المساعد بلغة أخرى، وأن يملكه فريق آخر، وأن يُرقّى على جدوله الخاص.

## أسماء أخرى

حاوية الرفيق (Sidecar container)، والمرافق (sidekick). ويأتي الاسم من العربة الجانبية للدراجة النارية: ملحقة بالدراجة، تسافر أينما تذهب، لكنها مقعد منفصل.

## الغرض

توسيع تطبيق وتحسينه بميزات مساندة بوضعها في عملية أو حاوية منفصلة متجاورة مع التطبيق وتتشارك دورة حياته، مع إبقاء تلك الميزات معزولة، وقابلة لإعادة الاستخدام، وقابلة للنشر باستقلال.

## المشكلة

لنقل إن خدمة التسعير لديك تحتاج تهيئتها: معدلات الضرائب لكل إقليم، ورموز الخصم النشطة، وقواعد تقريب العملات. تعيش القيم في خدمة تهيئة مركزية، وتتغير عدة مرات يوميًا، ويجب أن تصل كل نسخة عاملة خلال دقيقة. فيكتب فريق التسعير شيفرة الاستطلاع، والتخزين المؤقت، والتحقق، ومنطق إعادة التحميل داخل الخدمة. ثم تحتاج خدمة البحث، المكتوبة بـPython، الشيء نفسه، فيكتبه فريقها مجددًا. وتفعله خدمة الدفع في Java مرة ثالثة، بعلة دقيقة تترك ملفات نصف مكتوبة على القرص حين تُقتل العملية في منتصف التحديث.

وفي الأثناء، يريد فريق العمليات أن تشحن كل خدمة السجلات إلى المخزن المركزي بالتنسيق نفسه ويريد تدوير شهادات TLS دون إعادة النشر. وكلٌّ من هذه شاغل شامل تحتاجه كل خدمة ولا يهتم به منطق عمل أي خدمة. ووضعها داخل كل تطبيق يربطها بلغة ذلك التطبيق، ودورة إصداره، وميزانية موارده، ويعني أن إصلاحًا لمحمّل التهيئة يتطلب إصدار كل خدمة في الشركة.

ولا ينجح نقلها إلى خادم مركزي مشترك أيضًا: فتحميل التهيئة وجمع السجلات يحتاجان وصولًا محليًا إلى ملفات النسخة وشبكتها، والمكوّن المركزي سيصبح عنق زجاجة ونقطة إخفاق مشتركة.

## السياق والقوى المؤثرة

- **تتكرر الشواغل الشاملة.** التسجيل، والتهيئة، والشهادات، والوكالة تبدو متماثلة عبر الخدمات لكنها تُعاد كتابتها لكل لغة.
- **المحلية مطلوبة.** كثير من المساعدين يحتاجون القرص المحلي للتطبيق، أو شبكة الحلقة الراجعة، أو نطاق أسماء العمليات، فيجب أن يعملوا على المضيف نفسه.
- **تختلف الفرق ودورات الإصدار.** يملك فريق المنصة شحن السجلات؛ ويملك فريق المنتج التسعير. وربط إصداراتهما يبطئ كليهما.
- **ينبغي احتساب الموارد منفصلة.** تريد حد معالج المساعد وذاكرته حتى لا يجوّع التطبيق، والعكس.
- **ينبغي احتواء الإخفاقات.** ينبغي ألا يُسقط شاحن سجلات منهار خادم الويب معه.
- **كل مساعد يكلف.** عملية إضافية لكل نسخة تتضاعف عبر مئات الحجيرات إلى ذاكرة، ومعالج، وعبء تشغيلي حقيقي.

## الحل

احزم القدرة المساندة عمليةً خاصة بها (في الممارسة، صورة حاوية خاصة بها) وانشر نسخة واحدة منها بجانب كل نسخة من التطبيق، داخل مجموعة الجدولة الذرية نفسها. ففي [Kubernetes](https://en.wikipedia.org/wiki/Kubernetes) تلك المجموعة حجيرة؛ وعلى الآلات الافتراضية خادم مثبت معه. وتتشارك الحاويات في الحجيرة نطاق أسماء الشبكة، فتصل إلى بعضها عبر `localhost`، ويمكنها مشاركة المجلدات، فتستطيع تبادل الملفات.

المشاركون:

- **التطبيق الرئيسي**: الخدمة التي تقدم قيمة العمل. يقرأ الملفات، ويستمع على المنافذ، ويكتب السجلات كما يفعل عادةً.
- **الرفيق**: المساعد. يقرأ المجلد المشترك أو يكتبه، أو يوكّل الحركة المحلية، أو يراقب التطبيق، ويتحدث إلى العالم الخارجي نيابة عنه.
- **الموارد المشتركة**: نطاق أسماء الشبكة، والمجلدات المشتركة، وأحيانًا نطاق أسماء العمليات، وهي القنوات بين الاثنين.
- **وحدة الجدولة**: الحجيرة أو مجموعة المضيف التي تضمن وضع الزوج، وبدءه، وإيقافه معًا.

يسرد Brendan Burns وDavid Oppenheimer، اللذان وصفا النمط للحاويات عام 2016، خمس فوائد لوضع المساعد في حاويته: إنه وحدة منفصلة لاحتساب الموارد، ووحدة منفصلة للحزم (فيستطيع فريق مختلف امتلاكها)، ووحدة لإعادة الاستخدام (شاحن سجلات واحد يخدم أي تطبيق يكتب سجلات)، وحد لاحتواء الإخفاق، ووحدة نشر يمكن ترقيتها والتراجع عنها باستقلال. ويسمّيان أيضًا كلفة الفائدة الأخيرة: يجب أن تغطي مصفوفة الاختبار كل تركيبة إصدارات قد تظهر في الإنتاج.

الرفيق هو النمط العام. ويحصل تخصصان على اسميهما: يوكّل [السفير](../السفير/) الاستدعاءات الصادرة للتطبيق إلى العالم، ويترجم [حاوية المحوّل](../حاوية-المحوّل/) مخرجات التطبيق إلى شكل قياسي للعالم. وأي شيء آخر يعزز التطبيق، مثل مزامنة التهيئة، أو تدوير الشهادات، أو شحن السجلات، هو ببساطة رفيق.

## البنية

```mermaid
flowchart LR
    Src[("Configuration service")]
    subgraph Pod["Pod (shared network and volumes)"]
        Side["Config-sync sidecar"] -- "atomic write" --> Vol[("Shared volume /shared/config")]
        Vol -- "watch and reload" --> App["Pricing service"]
    end
    Src -- "poll with ETag" --> Side
    Client["Callers"] --> App
```

يستطلع الرفيق خدمة التهيئة، ويتحقق مما يتلقاه، ويكتبه ذريًا في مجلد تركّبه الحاويتان. وتراقب خدمة التسعير ذلك الملف وتعيد تحميل إعداداتها في الذاكرة حين يتغير. ولا تتحدث الخدمة إلى خدمة التهيئة أبدًا، ولا تعالج مصادقتها أبدًا، ولا تحتاج أبدًا معرفة كيف تُستطلع. وإن أخفق الرفيق، يواصل التطبيق العمل على آخر ملف جيد، وتعيد المنصة تشغيل الرفيق.

## مثال

يزامن الرفيق أدناه وثيقة تهيئة JSON من خدمة مركزية إلى مجلد مشترك. ويستخدم طلبات HTTP الشرطية (`If-None-Match` مع `ETag`) لتجنب إعادة تنزيل البيانات غير المتغيرة، ويرفض نشر JSON مشوه، ويكتب عبر ملف مؤقت زائد `rename` حتى لا يقرأ التطبيق أبدًا ملفًا نصف مكتوب.

```typescript
// config-sync-sidecar.ts: a reusable sidecar, configured per application through environment variables.
import { mkdir, rename, writeFile } from "node:fs/promises";
import path from "node:path";

const SOURCE_URL = process.env.CONFIG_SOURCE_URL ?? "https://config.internal.example.com/v1/apps/pricing";
const TARGET_FILE = process.env.CONFIG_TARGET_FILE ?? "/shared/config/pricing.json";
const INTERVAL_MS = Number(process.env.SYNC_INTERVAL_MS ?? 15_000);

let lastEtag: string | undefined;

async function syncOnce(): Promise<"updated" | "unchanged"> {
  const response = await fetch(SOURCE_URL, {
    headers: lastEtag ? { "if-none-match": lastEtag } : {},
    signal: AbortSignal.timeout(5_000),
  });
  if (response.status === 304) return "unchanged";
  if (!response.ok) throw new Error(`Config source answered ${response.status}`);

  const text = await response.text();
  JSON.parse(text); // never publish a document the application cannot parse

  await mkdir(path.dirname(TARGET_FILE), { recursive: true });
  const tempFile = `${TARGET_FILE}.${process.pid}.tmp`;
  await writeFile(tempFile, text, "utf-8");
  await rename(tempFile, TARGET_FILE); // atomic within one filesystem
  lastEtag = response.headers.get("etag") ?? undefined;
  return "updated";
}

for (;;) {
  try {
    if ((await syncOnce()) === "updated") console.log(JSON.stringify({ event: "config-updated", file: TARGET_FILE }));
  } catch (error) {
    // Keep the last good file; the application keeps serving.
    console.error(JSON.stringify({ event: "config-sync-failed", error: String(error) }));
  }
  await new Promise((resolve) => setTimeout(resolve, INTERVAL_MS));
}
```

لا تعرف خدمة التسعير إلا أن تهيئتها ملف. وتتحقق من المحتوى بنفسها (يفحص الرفيق الصياغة؛ والتطبيق وحده يعرف المخطط) وتحتفظ بالإصدار السابق إن كان الجديد غير صالح.

```typescript
// pricing-config.ts, inside the pricing service
import { watch } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";

export interface PricingConfig {
  currency: string;
  vatRateByRegion: Record<string, number>;
  discountPercentByCode: Record<string, number>;
}

function parsePricingConfig(text: string): PricingConfig {
  const value = JSON.parse(text) as Partial<PricingConfig>;
  if (typeof value.currency !== "string" || !value.vatRateByRegion || !value.discountPercentByCode) {
    throw new Error("Pricing config is missing required fields");
  }
  return value as PricingConfig;
}

export class PricingConfigStore {
  private constructor(private readonly filePath: string, private current: PricingConfig) {}

  static async open(filePath: string): Promise<PricingConfigStore> {
    const store = new PricingConfigStore(filePath, parsePricingConfig(await readFile(filePath, "utf-8")));
    // Watch the directory: rename swaps the file, which ends a watch on the old one.
    watch(path.dirname(filePath), (_event, name) => {
      if (name === path.basename(filePath)) void store.reload();
    });
    return store;
  }

  get config(): PricingConfig {
    return this.current;
  }

  private async reload(): Promise<void> {
    try {
      this.current = parsePricingConfig(await readFile(this.filePath, "utf-8"));
      console.log("Pricing config reloaded");
    } catch (error) {
      console.error("Rejected new pricing config, keeping previous version", error);
    }
  }
}

const store = await PricingConfigStore.open("/shared/config/pricing.json");

export function priceWithVat(netCents: number, region: string, discountCode?: string): number {
  const { vatRateByRegion, discountPercentByCode } = store.config;
  const discount = discountCode ? (discountPercentByCode[discountCode] ?? 0) : 0;
  const discounted = Math.round(netCents * (1 - discount / 100));
  return Math.round(discounted * (1 + (vatRateByRegion[region] ?? 0)));
}
```

في النشر، تسرد الحجيرة الحاويتين ومجلد `emptyDir` مركّبًا عند `/shared/config` في كلٍّ منهما. ويحصل الرفيق على عنوان URL لخدمة التهيئة وبيانات اعتمادها؛ ولا تحصل خدمة التسعير على أيٍّ منهما. وإعلان الرفيق حاوية رفيق أصيلة (حاوية تهيئة بـ`restartPolicy: Always`، قُدّمت في Kubernetes 1.28 ومفعّلة افتراضيًا منذ 1.29) يضمن بدءه قبل خدمة التسعير، فيكون الملف الأول موجودًا حين تعمل `PricingConfigStore.open`. وعلى العناقيد الأقدم، أضف بوابة جاهزية أو اجعل التطبيق ينتظر الملف لفترة وجيزة.

## متى تستخدمه

- حين تحتاج عدة خدمات بلغات مختلفة القدرة المساندة نفسها، وتريد تنفيذًا واحدًا.
- حين تحتاج القدرة وصولًا محليًا إلى التطبيق: ملفاته، أو شبكة الحلقة الراجعة لديه، أو عملياته.
- حين يملك فريق مختلف القدرة ويريد إصدارها باستقلال.
- حين تحتاج إضافة سلوك إلى تطبيق لا تستطيع تعديله، مثل ملف ثنائي لطرف ثالث أو خدمة قديمة.
- حين تريد عزل استخدام المساعد للموارد وإخفاقاته عن التطبيق.

## متى لا تستخدمه

- حين تكون القدرة مرتبطة بإحكام بمنطق التطبيق أو تحتاج بيانات داخل العملية؛ فمكتبة أو وحدة إطار أبسط وأسرع.
- حين يضيف الاتصال بين العمليات تأخيرًا لا يستطيع التطبيق تحمّله على مسار ساخن.
- حين يكون التطبيق صغيرًا، وأحادي اللغة، ويصونه فريق واحد؛ فمكتبة مشتركة أو [هيكل الخدمات المصغرة](../هيكل-الخدمات-المصغرة/) تعطي إعادة الاستخدام نفسها بآلات متحركة أقل.
- حين يجب أن يتوسع المساعد باستقلال عن التطبيق (مثلًا، مترجم دفعات ثقيل). شغّله خدمةً خاصة بدلًا من ذلك.
- حين ستشغّل عشرات الرفقاء لكل حجيرة. فعند تلك النقطة يستدعي عبء الذاكرة وتنسيق الإقلاع عادةً وكيلًا على مستوى العقدة (DaemonSet في Kubernetes) أو [شبكة الخدمات](../شبكة-الخدمات/).

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تُكتب الميزات الشاملة مرة وتُعاد عبر اللغات | عملية إضافية لكل نسخة، مضاعفة عبر الأسطول |
| إصدار، وتراجع، وملكية مستقلة | تضاعف تركيبات إصدارات التطبيق والرفيق مصفوفة الاختبار |
| حدود الموارد والإخفاقات معزولة لكل حاوية | يحتاج ترتيب الإقلاع والإغلاق معالجة صريحة |
| ينجح للتطبيقات التي لا تستطيع تغييرها | الاتصال عبر الملفات أو الحلقة الراجعة أبطأ من استدعاء دالة |
| يُبقي شيفرة التطبيق مركزة على منطق العمل | يمتد التنقيح عبر عمليتين، وتدفقي سجلات، وصورتين |

التوتر المحوري بين العزل والعبء. كل رفيق يشتري لك فاصلًا نظيفًا: شيفرة منفصلة، وفريقًا منفصلًا، ونشرًا منفصلًا، وإخفاقًا منفصلًا. وكل فاصل يكلف أيضًا ذاكرة، وتأخيرًا، وتنسيقًا، وتتضاعف تلك التكاليف بعدد الحجيرات. اختر الرفقاء للشواغل التي تقطع فعلًا عبر خدمات كثيرة وتحتاج المحلية، وأبقِ الواجهة بين التطبيق والرفيق ضيقة ومستقرة: تنسيق ملف، أو منفذ محلي، أو مسار سجلات.

## ملاحظات التنفيذ

- **صمّم عقدًا ضيقًا.** مسار المجلد المشترك، أو تنسيق الملف، أو المنفذ المحلي واجهة برمجية. أصدره كواحدة.
- **عالج دورة الحياة صراحة.** استخدم دعم الرفقاء الأصيل حيث يتوفر حتى يبدأ الرفقاء أولًا ويتوقفوا أخيرًا. ولمهام الدفعات، تأكد من ألا يمنع رفيق طويل التشغيل المهمة من الاكتمال.
- **عيّن طلبات الموارد وحدودها لكل حاوية.** قد يجوّع رفيق جشع التطبيق، وينبغي أن تعكس حدوده ذروته الحقيقية، لا تخمينًا.
- **تدهور برشاقة.** ينبغي أن يواصل التطبيق العمل على آخر حالة جيدة حين يخفق الرفيق، كما في المثال أعلاه.
- **فضّل الوكلاء على مستوى العقدة للعمل على مستوى العقدة.** جمع السجلات من كل حاوية على مضيف كثيرًا ما يكون أرخص بوكيل واحد لكل عقدة منه برفيق لكل حجيرة.
- **اختبر كلًّا وحده ومعًا.** اختبر الرفيق مقابل مصدر بديل والتطبيق مقابل ملف ساكن، ثم شغّل اختبار دخان مجمعًا لزوج الإصدارات الذي ستنشره.

## استخدامات معروفة

- يصف Burns وOppenheimer رفيقين شائعين في Google: «logsaver» يبث السجلات المحلية لخادم ويب إلى تخزين العنقود، ومزامن محتوى يملأ قرص خادم ويب من مستودع git أو نظام إدارة محتوى. وصورة git-sync من مشروع Kubernetes مثال عام على الثاني.
- كثيرًا ما يُنشر Fluent Bit وFluentd رفقاء تسجيل حين لا يكون الجمع على مستوى العقدة ممكنًا.
- يحقن Istio وLinkerd رفيق وكيل في كل حجيرة لتشكيل [شبكة الخدمات](../شبكة-الخدمات/).
- يشغّل Dapr رفيقًا لكل تطبيق يكشف إدارة الحالة، والنشر والاشتراك، واستدعاء الخدمات عبر HTTP وgRPC محليين.
- يستطيع OpenTelemetry Collector العمل رفيقًا لتلقي القياس عن بعد من التطبيق محليًا وتصديره.

## أنماط ذات صلة

- [السفير](../السفير/): رفيق متخصص في توكيل الاتصالات الصادرة إلى الخدمات البعيدة.
- [حاوية المحوّل](../حاوية-المحوّل/): رفيق متخصص في تقديم مخرجات التطبيق بتنسيق قياسي.
- [شبكة الخدمات](../شبكة-الخدمات/): رفقاء وكلاء في كل حجيرة، يديرهم مستوى تحكم مركزي.
- [التهيئة الخارجية](../التهيئة-الخارجية/): تُبقي التهيئة خارج البناء؛ ورفيق مزامنة التهيئة إحدى طرق تسليمها.
- [تجميع السجلات](../تجميع-السجلات/): الوجهة التي يغذيها رفيق شحن السجلات.
- [هيكل الخدمات المصغرة](../هيكل-الخدمات-المصغرة/): البديل داخل العملية، إطار مشترك يوفر الميزات الشاملة نفسها داخل كل خدمة.
- [المزخرف](../المزخرف/): النظير على مستوى الكائنات، تغليف مكوّن لإضافة سلوك دون تغييره.
- [فصل الاهتمامات](../فصل-الاهتمامات/): المبدأ الذي يطبقه الرفيق على مستوى العمليات.

## المراجع وقراءات إضافية

- Brendan Burns وDavid Oppenheimer، «Design patterns for container-based distributed systems»، 8th USENIX Workshop on Hot Topics in Cloud Computing (HotCloud 16)، 2016. <https://www.usenix.org/conference/hotcloud16/workshop-program/presentation/burns>
- Brendan Burns، *Designing Distributed Systems: Patterns and Paradigms for Scalable, Reliable Services*، O'Reilly Media، 2018، الفصل 2، «The Sidecar Pattern».
- Microsoft، «Sidecar pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/sidecar>
- Brendan Burns، «The Distributed System ToolKit: Patterns for Composite Containers»، مدونة Kubernetes، 2015. <https://kubernetes.io/blog/2015/06/the-distributed-system-toolkit-patterns/>
- توثيق Kubernetes، «Sidecar Containers». <https://kubernetes.io/docs/concepts/workloads/pods/sidecar-containers/>
- توثيق Kubernetes، «Pods». <https://kubernetes.io/docs/concepts/workloads/pods/>
- Chris Richardson، «Pattern: Sidecar»، microservices.io. <https://microservices.io/patterns/deployment/sidecar.html>
- توثيق Istio، «Architecture». <https://istio.io/latest/docs/ops/deployment/architecture/>
