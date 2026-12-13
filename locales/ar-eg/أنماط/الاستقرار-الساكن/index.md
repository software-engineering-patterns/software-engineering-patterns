---
title: الاستقرار الساكن
slug: الاستقرار-الساكن
category: resilience
kind: pattern
summary: صمّم النظام بحيث يواصل، حين تخفق اعتمادية، فعل ما كان يفعله بالضبط، دون حاجة لإجراء تغييرات، أو استدعاء مستوى تحكم، أو التحول إلى وضع استعادة خاص.
aliases:
  - الاستقرار الساكن
  - التصميم المستقر سكونيًا
  - Static Stability
  - Statically Stable Design
tags:
  - availability
  - cloud
  - control-plane
  - fault-isolation
related:
  - التدهور-الرشيق
  - البديل-الاحتياطي
  - تجاوز-الفشل
  - الحالة-المستقرة
  - المعمارية-القائمة-على-الخلايا
  - الحاجز-المانع
  - التخزين-المؤقت-الجانبي
  - التهيئة-الخارجية
---
# الاستقرار الساكن

## ملخص

النظام المستقر سكونيًا يواصل العمل كالمعتاد حين تخفق إحدى اعتمادياته، دون حاجة لتغيير أي شيء للتكيف. فالسعة مجهزة أصلًا، والتهيئة محلية أصلًا، ولا شيء في مسار الطلب ينتظر الجزء المخفق. وسلوك وقت الإخفاق مطابق للسلوك اليومي، فلا يوجد مسار استعادة نادر الممارسة قد يفاجئك في منتصف حادثة.

## أسماء أخرى

التصميم المستقر سكونيًا (Statically stable design). ويأتي المصطلح من Amazon Web Services، حيث يُستخدم في Amazon Builders' Library وفي إطار AWS Well-Architected (أفضل الممارسات REL11-BP05، «Use static stability to prevent bimodal behavior»)، ومنه انتشر إلى كتابات الموثوقية الأخرى.

## الغرض

إزالة الحاجة إلى *التصرف* أثناء إخفاق. فكل ما سيتعين على النظام فعله للنجاة من انقطاع (إضافة سعة، أو جلب تهيئة، أو انتخاب مسار جديد)، افعله مسبقًا، باستمرار، حتى لا يتطلبه الانقطاع.

## المشكلة

تقرر خدمة تنفيذ طلبات أي مستودع يشحن كل طلب. وتعيش القواعد في خدمة تهيئة: المناطق مربوطة بمستودعات، وللمستودعات أوقات إغلاق، وبعضها معطّل مؤقتًا. وتسأل كل نسخة تنفيذ خدمة التهيئة عن قواعد التوجيه عند الإقلاع وتخزنها مؤقتًا لخمس دقائق.

يسوء أمران في الظهيرة نفسها. أولًا، تتعرض خدمة التهيئة لنشر سيئ وتبدأ بإرجاع أخطاء. فتنتهي ذاكرة كل نسخة تنفيذ المؤقتة خلال خمس دقائق، ويتحول كل بحث إلى استدعاء بعيد مخفق، ويتوقف توجيه الطلبات. ثانيًا، تتعطل [منطقة إتاحة](https://en.wikipedia.org/wiki/Availability_zone) (مركز بيانات معزول داخل منطقة سحابية)، آخذةً ثلث أسطول التنفيذ معها. وتحاول مجموعة التوسع التلقائي إطلاق نسخ بديلة في المناطق المتبقية، لكن واجهة إطلاق النسخ البرمجية لدى مزوّد السحابة تحت حمل ثقيل من كل عميل آخر يفعل الشيء نفسه، فتستغرق النسخ الجديدة أربعين دقيقة لتظهر. وحين تُقلع، لا تستطيع البدء، لأن الإقلاع يتطلب خدمة التهيئة.

في الحالتين كانت لدى النظام خطة للإخفاق، وتطلبت الخطة فعل شيء في أسوأ لحظة ممكنة: استدعاء اعتمادية متضررة بذاتها، أو تجهيز سعة بينما الجميع يجهزون سعة. وكان مسار الاستعادة وضع تشغيل مختلفًا عن المسار اليومي، وكان هو الذي انكسر.

## السياق والقوى المؤثرة

- **مستويات التحكم أقل إتاحة من مستويات البيانات.** الأنظمة التي تنشئ الموارد، وتهيئها، وتوسعها ([مستوى التحكم](https://en.wikipedia.org/wiki/Control_plane)) أعقد وتتغير أكثر من الأنظمة التي تخدم الحركة (مستوى البيانات). وهي أيضًا الأنظمة التي يلجأ إليها الجميع أثناء حادثة.
- **إجراءات الاستعادة مترابطة.** حين تخفق منطقة، يتفاعل كل مستأجر فيها دفعة واحدة. وقد لا تكون السعة التي تخطط لاكتسابها تفاعليًا موجودة.
- **مسارات الشيفرة نادرة الاستخدام غير مختبرة.** البديل الذي يعمل مرة في العام لم يُمارس تحت حمل حقيقي، ببيانات حقيقية، بالإصدار الحالي من الشيفرة.
- **السلوك ثنائي الوضع خطِر.** النظام الذي يتصرف بطريقة عادةً وبأخرى تحت الضغط قد ينقلب إلى الوضع الثاني ويضخّم الإخفاق الأصلي.
- **التجهيز المسبق يكلف مالًا.** حمل سعة خاملة كافية لفقدان منطقة، أو نسخ مجموعة بيانات كاملة إلى كل نسخة، نفقة حقيقية.
- **البائت كثيرًا ما يكون مقبولًا.** لقرارات كثيرة، تهيئة ما قبل عشر دقائق أفضل بكثير من لا تهيئة إطلاقًا.

## الحل

حدد كل اعتمادية سيجبر إخفاقها نظامك على تغيير ما يفعله، ورتّب الأمور بحيث يكون التغيير غير ضروري. وثلاث تقنيات تؤدي معظم العمل.

- **جهّز مسبقًا للإخفاق الذي تتوقعه.** إن كنت تعمل في ثلاث مناطق وتريد النجاة من فقدان واحدة، شغّل سعة كافية في كل منطقة بحيث تستطيع منطقتان حمل الحمل كاملًا: 50 بالمئة من الذروة لكل منطقة، أو 150 بالمئة إجمالًا. ولا تعتمد على التوسع التلقائي أو استدعاء مستوى تحكم لتعويض الفرق.
- **أبقِ مستوى البيانات مستقلًا عن مستوى التحكم.** ادفع التهيئة والحالة إلى المكوّنات الخادمة، وخزّن آخر نسخة جيدة معروفة محليًا (في الذاكرة وعلى القرص)، وقدّم منها. فيعني انقطاع مستوى التحكم حينها «لا تغييرات لبعض الوقت»، لا «لا خدمة».
- **فضّل النشط النشط على النشط الاحتياطي.** إن كانت كل نسخة متماثلة تخدم الحركة أصلًا، ففقدان واحدة تغيير في الحمل، لا تغيير في الوضع. والاحتياطي الذي يجب ترقيته، أو تسخينه، أو إعادة تهيئته أثناء انقطاع مسار استعادة قد يخفق.

المشاركون:

- **مستوى البيانات**: المكوّنات التي تخدم الطلبات. ويجب أن تستطيع مواصلة الخدمة باستخدام الحالة المحلية فقط.
- **مستوى التحكم**: المكوّنات التي تغيّر مستوى البيانات (النشرات، والتوسع، والتهيئة). وينبغي أن يجمّد إخفاقه النظام في مكانه، لا أن يوقفه.
- **آخر حالة جيدة معروفة**: نسخة محلية كاملة متحقق منها مما يحتاجه مستوى البيانات، تُحدَّث باستمرار، وتُحفظ عبر إعادات التشغيل.
- **الهامش المجهز مسبقًا**: سعة محتجزة احتياطيًا حتى لا يحتاج فقدان نطاق إخفاق موارد جديدة.

يسهل خلط الاستقرار الساكن بجيرانه. يتحول [البديل الاحتياطي](../البديل-الاحتياطي/) و[التدهور الرشيق](../التدهور-الرشيق/) إلى سلوك مختلف حين يخفق شيء؛ ويحاول الاستقرار الساكن ضمان ألا يكون هناك ما يُتحول إليه. وينقل [تجاوز الفشل](../تجاوز-الفشل/) الحركة إلى احتياطي وقت الإخفاق؛ ويفضّل الاستقرار الساكن أن يكون الاحتياطي يخدم أصلًا. و[الحالة المستقرة](../الحالة-المستقرة/)، من *Release It!* لـMichael Nygard، تتعلق بالعمل إلى أجل غير مسمى بلا تدخل بشري (تطهير السجلات، وحد الذاكرات المؤقتة)، وهو هدف مرتبط لكنه منفصل. والذاكرة المؤقتة في [التخزين المؤقت الجانبي](../التخزين-المؤقت-الجانبي/) التي تجلب عند الإخفاق لا تزال تعتمد على المصدر وقت الإخفاق؛ أما النسخة المستقرة سكونيًا فتحمل مجموعة البيانات كلها.

## البنية

```mermaid
flowchart TB
    subgraph CP[Control plane]
        Cfg[Routing config service]
    end
    subgraph AZ1[Zone A: 50% of peak]
        F1[Fulfillment instances] --- S1[(Local snapshot)]
    end
    subgraph AZ2[Zone B: 50% of peak]
        F2[Fulfillment instances] --- S2[(Local snapshot)]
    end
    subgraph AZ3[Zone C: 50% of peak]
        F3[Fulfillment instances] --- S3[(Local snapshot)]
    end
    Cfg -. "periodic full snapshot (async)" .-> F1
    Cfg -. "periodic full snapshot (async)" .-> F2
    Cfg -. "periodic full snapshot (async)" .-> F3
    LB[Load balancer] --> F1
    LB --> F2
    LB --> F3
```

تتدفق الطلبات من موازن الحمل إلى نسخ التنفيذ في المناطق الثلاث، وتجيب كل نسخة من لقطتها المحلية. وتدفع خدمة التهيئة اللقطات الكاملة أو تقدمها في الخلفية؛ فإن أخفقت، تهدأ الخطوط المنقطة ولا يلاحظ شيء على مسار الطلب. وإن أخفقت منطقة، تحمل المنطقتان المتبقيتان أصلًا سعة كافية للحمل الكامل، فلا شيء يجب إطلاقه.

## مثال

يحمل مكوّن TypeScript هذا قواعد توجيه خدمة التنفيذ. ومسار الطلب (`warehousesFor`) تزامني ومحلي بحت. وتحدث التحديثات في الخلفية، وتجلب اللقطة الكاملة في كل مرة (صورة من العمل الثابت تتصرف بالطريقة نفسها سواء تغيّرت قاعدة واحدة أو لم يتغير شيء)، وتتحقق قبل التبني، وتحفظ إلى القرص حتى تستطيع نسخة أُعيد تشغيلها الخدمة حتى إن كانت خدمة التهيئة معطلة.

```typescript
import { readFile, rename, writeFile } from "node:fs/promises";

export interface RoutingSnapshot {
  version: number;
  generatedAt: string;
  routes: Record<string, string[]>; // region -> warehouse IDs in preference order
}

function isRoutingSnapshot(value: unknown): value is RoutingSnapshot {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Partial<RoutingSnapshot>;
  return (
    typeof v.version === "number" &&
    typeof v.generatedAt === "string" &&
    typeof v.routes === "object" && v.routes !== null &&
    Object.values(v.routes).every((ids) => Array.isArray(ids) && ids.every((id) => typeof id === "string"))
  );
}

export interface StableRoutingOptions {
  fetchSnapshot: (signal: AbortSignal) => Promise<unknown>;
  cachePath: string;
  refreshIntervalMs: number;
  fetchTimeoutMs: number;
  minRegions: number; // refuse snapshots that look truncated
}

export class StableRoutingTable {
  private snapshot: RoutingSnapshot | undefined;
  private lastSuccessfulRefresh = 0;

  constructor(private readonly options: StableRoutingOptions) {}

  /** Loads the last known good copy, then tries the control plane once. */
  async initialize(): Promise<void> {
    this.snapshot = await this.loadFromDisk();
    await this.refresh();
    if (!this.snapshot) throw new Error("no routing snapshot on disk or from the config service");
  }

  /** Background refresh; failures leave the current snapshot in place. */
  startRefreshing(signal: AbortSignal): void {
    const timer = setInterval(() => void this.refresh(), this.options.refreshIntervalMs);
    signal.addEventListener("abort", () => clearInterval(timer), { once: true });
  }

  /** The data plane: local, synchronous, never calls the control plane. */
  warehousesFor(region: string): readonly string[] {
    if (!this.snapshot) throw new Error("routing table not initialized");
    return this.snapshot.routes[region] ?? this.snapshot.routes["default"] ?? [];
  }

  get stalenessMs(): number {
    return Date.now() - this.lastSuccessfulRefresh;
  }

  private async refresh(): Promise<void> {
    try {
      const candidate = await this.options.fetchSnapshot(AbortSignal.timeout(this.options.fetchTimeoutMs));
      if (!isRoutingSnapshot(candidate)) throw new Error("malformed routing snapshot");
      if (Object.keys(candidate.routes).length < this.options.minRegions) {
        throw new Error(`snapshot has only ${Object.keys(candidate.routes).length} regions`);
      }
      if (this.snapshot && candidate.version < this.snapshot.version) return; // never move backward
      this.snapshot = candidate;
      this.lastSuccessfulRefresh = Date.now();
      await this.saveToDisk(candidate);
    } catch (error) {
      console.warn("routing refresh failed; keeping last known good snapshot", error);
    }
  }

  private async loadFromDisk(): Promise<RoutingSnapshot | undefined> {
    try {
      const parsed: unknown = JSON.parse(await readFile(this.options.cachePath, "utf8"));
      return isRoutingSnapshot(parsed) ? parsed : undefined;
    } catch {
      return undefined;
    }
  }

  private async saveToDisk(snapshot: RoutingSnapshot): Promise<void> {
    const temporary = `${this.options.cachePath}.tmp`;
    await writeFile(temporary, JSON.stringify(snapshot));
    await rename(temporary, this.options.cachePath); // atomic replace
  }
}
```

نصف السعة من النمط حساب، ويستحق ترميزه حتى لا «يحسّن» أحد الهامش بعيدًا في مراجعة تكاليف.

```typescript
/** Instances needed per zone so that losing some zones still leaves enough for peak load. */
export function instancesPerZone(peakRps: number, rpsPerInstance: number, zones: number, zonesLost = 1): number {
  if (zones <= zonesLost) throw new Error("cannot survive losing every zone");
  const totalNeeded = Math.ceil(peakRps / rpsPerInstance);
  return Math.ceil(totalNeeded / (zones - zonesLost));
}

// 3,000 requests/s at peak, 100 per instance, 3 zones: 15 per zone (45 total, 150%).
const perZone = instancesPerZone(3_000, 100, 3);
```

يبدو استخدام جدول التوجيه في خدمة التنفيذ هكذا. لاحظ أن معالج الطلب لا يحتوي `await` على أي شيء يملكه مستوى التحكم.

```typescript
interface Order { id: string; shippingRegion: string }
declare function reserveAt(warehouseId: string, order: Order): Promise<boolean>;
declare function recordMetric(name: string, value: number): void;

const routing = new StableRoutingTable({
  fetchSnapshot: async (signal) => (await fetch("https://config.internal/routing/v1/snapshot", { signal })).json(),
  cachePath: "/var/lib/fulfillment/routing.json",
  refreshIntervalMs: 30_000,
  fetchTimeoutMs: 5_000,
  minRegions: 20,
});

await routing.initialize();
const stop = new AbortController();
routing.startRefreshing(stop.signal);
setInterval(() => recordMetric("routing.staleness_ms", routing.stalenessMs), 10_000);
recordMetric("fulfillment.instances_per_zone_target", perZone);

export async function routeOrder(order: Order): Promise<string> {
  for (const warehouseId of routing.warehousesFor(order.shippingRegion)) {
    if (await reserveAt(warehouseId, order)) return warehouseId;
  }
  throw new Error(`no warehouse could take order ${order.id}`);
}
```

حين تخفق خدمة التهيئة، يرتفع `routing.staleness_ms` وينطلق تنبيه، لكن الطلبات تواصل التوجيه بآخر القواعد الجيدة. وحين تخفق منطقة، تحمل الاثنتان الأخريان الحمل أصلًا. وحين تُعاد تشغيل نسخة أثناء أي من الانقطاعين، تقرأ لقطتها من القرص وتخدم فورًا.

## متى تستخدمه

- حين تعتمد خدمتك على مستوى تحكم، أو خدمة تهيئة، أو مخزن بيانات وصفية ليس ضمن ميزانية الإتاحة الحرجة لمسار الطلب.
- حين تعمل عبر عدة نطاقات إخفاق (مناطق، أو أقاليم، أو رفوف) وتريد النجاة من فقدان واحد دون التدافع على السعة.
- حين تعتمد الاستعادة اليوم على التوسع التلقائي، أو سكربت تحويل احتياطي، أو إجراء مشغّل سيحدث بالضبط حين يفعل الجميع الشيء نفسه.
- حين تكون التهيئة أو البيانات الوصفية البائتة قليلًا مقبولة لدقائق أو ساعات.
- حين تكون الخدمة أساسية، فيتتالى انقطاعها إلى خدمات كثيرة أخرى.

## متى لا تستخدمه

- حين يجب أن تكون البيانات طازجة لتكون صحيحة: إلغاءات التفويض، وأرصدة الحسابات، وأعداد المخزون عند الوحدة الأخيرة. فتقديم بيانات بائتة علة صحة؛ صمّم للاتساق القوي واقبل كلفة الإتاحة.
- حين تكون مجموعة البيانات أكبر أو أكثر حساسية من أن تُنسخ إلى كل عقدة خادمة. فكّر في [المعمارية القائمة على الخلايا](../المعمارية-القائمة-على-الخلايا/) حتى تحمل كل خلية شريحة أصغر.
- حين تفوق كلفة الهامش الدائم كلفة الانقطاع الذي يمنعه، مثل أداة داخلية تُستخدم في ساعات العمل.
- حين يكون النظام مبكرًا ويتغير سريعًا. الجأ إلى [تجاوز الفشل](../تجاوز-الفشل/) أو [التدهور الرشيق](../التدهور-الرشيق/) الأبسط أولًا، واستثمر في الاستقرار الساكن بمجرد أن يستقر رسم الاعتماديات.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| لا وضع إخفاق خاص: مسار الاستعادة هو المسار اليومي، يُمارس باستمرار | يكلف الهامش الدائم (كثيرًا 50 بالمئة أو أكثر) مالًا كل يوم |
| ينجو من انقطاعات مستوى التحكم ونقص السعة المترابط | يقدم تهيئة أو بيانات وصفية بائتة أثناء الانقطاعات |
| استعادة أسرع، لأن لا شيء يجب تجهيزه أو ترقيته | تحتاج النسخ المحلية تحققًا، وإصدارات، وحفظًا آمنًا |
| أسهل استدلالًا واختبارًا من منطق البدائل المشروط | تنتشر التهيئة السيئة أيضًا وتبقى؛ وتحتاج طريقة للتراجع |
| يحد نطاق الانفجار حين يُجمع مع الخلايا والمناطق | يتطلب انضباطًا لإبقاء استدعاءات مستوى التحكم خارج مسارات الطلبات |

التوتر المحوري بين الكفاءة والقابلية للتوقع. تنفق كل تقنية في هذا النمط موارد مسبقًا (سعة خاملة، وبيانات مكررة، وحركة تحديث ثابتة) لتجنب اتخاذ قرارات أثناء إخفاق. وذلك مسرف في يوم جيد وصائب بالضبط في يوم سيئ. وتجادل AWS Builders' Library بأن ذلك يستحق العناء لأن الأنظمة التي تغيّر وضعها تحت الضغط تميل إلى الإخفاق في ذلك الوضع، ولأن اللحظات التي تحتاج فيها التصرف أكثر هي اللحظات التي يكون فيها التصرف أصعب.

## ملاحظات التنفيذ

- **دقّق مسار الطلب.** اسرد كل استدعاء بعيد يجريه طلب. وأي استدعاء لمستوى تحكم، أو خدمة بيانات وصفية، أو مخزن تهيئة علة استقرار ساكن حتى يثبت العكس.
- **تحقق قبل التبني.** اللقطة المبتورة أو الفارغة التي تستبدل لقطة جيدة أسوأ من عدم التحديث. افحص الأحجام، والمخططات، والإصدارات، ولا تتراجع إلى الخلف أبدًا.
- **احفظ آخر نسخة جيدة معروفة.** تختفي الذاكرات المؤقتة في الذاكرة عند إعادة التشغيل، وهو بالضبط حين تحتاجها. اكتب ذريًا (ملف مؤقت، ثم إعادة تسمية).
- **نبّه على البيات.** تقديم بيانات بائتة بصمت هو كيف يصبح انقطاع مستوى تحكم لساعتين انحراف تهيئة ليومين. أصدر مقياسًا للبيات.
- **أدِّ عملًا ثابتًا حيث يكون عمليًا.** جلب اللقطة كاملة على جدول ثابت، بدلًا من التفاعل مع إشعارات التغيير، يعني أن النظام يتصرف بشكل مطابق تحت الظروف العادية وغير العادية. انظر مقالة Colm MacCárthaigh في Builders' Library عن العمل الثابت.
- **اختبر بإزالة الاعتماديات.** في [يوم المحاكاة](../يوم-المحاكاة/) أو بـ[هندسة الفوضى](../هندسة-الفوضى/)، احجب خدمة التهيئة وأنهِ نسخ منطقة، وتأكد من أن معدلات الأخطاء والتأخير لا تتغير.
- **ابدأ النسخ بلا مستوى التحكم.** اعتماديات وقت الإقلاع فجوة شائعة: تعمل الخدمة جيدًا بلا خدمة تهيئتها، لكنها لا تستطيع البدء بدونها.

## استخدامات معروفة

- يفصل Amazon EC2 مستوى تحكمه (إطلاق النسخ وتعديلها) عن مستوى بياناته (النسخ العاملة والشبكات)، فتواصل النسخ العاملة العمل حين يتضرر مستوى التحكم.
- يوصي AWS Well-Architected Framework بتجهيز السعة مسبقًا عبر Availability Zones بدلًا من الاعتماد على التوسع أثناء إخفاق منطقة.
- تواصل عقد Kubernetes تشغيل حجيراتها الموجودة حين يكون خادم الواجهة البرمجية غير متاح؛ لا يستطيع العنقود التغيّر، لكنه يواصل الخدمة.
- تحتفظ وكلاء Envoy بآخر تهيئة تلقتها حين يتعذر الوصول إلى خادم الإدارة (مستوى تحكم xDS).
- تقدم محللات DNS التي تنفذ RFC 8767 سجلات مخزنة مؤقتًا منتهية حين يتعذر الوصول إلى الخوادم الموثوقة.

## أنماط ذات صلة

- [التدهور الرشيق](../التدهور-الرشيق/): يقلص الوظائف تحت الإخفاق؛ ويهدف الاستقرار الساكن إلى لا تغيير إطلاقًا.
- [البديل الاحتياطي](../البديل-الاحتياطي/): يتحول إلى بديل وقت الإخفاق، وهو تغيير الوضع نفسه الذي يتجنبه الاستقرار الساكن.
- [تجاوز الفشل](../تجاوز-الفشل/): ينتقل إلى احتياطي حين تخفق الأساسية؛ والتصميم النشط النشط المجهز مسبقًا يجعل التحويل الاحتياطي حدثًا عاديًا.
- [الحالة المستقرة](../الحالة-المستقرة/): تُبقي نظامًا يعمل إلى أجل غير مسمى بلا تدخل؛ مكمّلة.
- [المعمارية القائمة على الخلايا](../المعمارية-القائمة-على-الخلايا/): تحد كم من البيانات والسعة يجب أن تحمل كل وحدة مستقرة سكونيًا.
- [الحاجز المانع](../الحاجز-المانع/): يعزل الموارد فلا يستطيع إخفاق واحد استنزاف غيره.
- [التخزين المؤقت الجانبي](../التخزين-المؤقت-الجانبي/): ذاكرة مؤقتة عند الطلب لا تزال تحتاج مصدرها عند الإخفاق، بخلاف لقطة محلية كاملة.
- [التهيئة الخارجية](../التهيئة-الخارجية/): من أين تأتي التهيئة؛ ويقرر الاستقرار الساكن كيف يُنجى من غيابها.

## المراجع وقراءات إضافية

- Becky Weiss وMike Furr، «Static stability using Availability Zones»، Amazon Builders' Library. <https://aws.amazon.com/builders-library/static-stability-using-availability-zones/>
- Amazon Web Services، «REL11-BP05 Use static stability to prevent bimodal behavior»، AWS Well-Architected Framework، Reliability Pillar. <https://docs.aws.amazon.com/wellarchitected/latest/reliability-pillar/rel_withstand_component_failures_static_stability.html>
- Amazon Web Services، «Static stability»، الورقة البيضاء *AWS Fault Isolation Boundaries*. <https://docs.aws.amazon.com/whitepapers/latest/aws-fault-isolation-boundaries/static-stability.html>
- Jacob Gabrielson، «Avoiding fallback in distributed systems»، Amazon Builders' Library. <https://aws.amazon.com/builders-library/avoiding-fallback-in-distributed-systems/>
- Colm MacCárthaigh، «Reliability, constant work, and a good cup of coffee»، Amazon Builders' Library. <https://aws.amazon.com/builders-library/reliability-and-constant-work/>
- D. Lawrence وW. Kumari وP. Sood، «Serving Stale Data to Improve DNS Resiliency»، RFC 8767، IETF، 2020. <https://www.rfc-editor.org/rfc/rfc8767>
- Michael T. Nygard، *Release It! Design and Deploy Production-Ready Software*، الطبعة الثانية، Pragmatic Bookshelf، 2018. <https://pragprog.com/titles/mnee2/release-it-second-edition/>
