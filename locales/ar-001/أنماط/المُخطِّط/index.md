---
title: المُخطِّط
slug: المُخطِّط
category: enterprise-application
kind: pattern
summary: ضع كائنًا مستقلًا بين نظامين فرعيين يجب أن يتبادلا البيانات، حتى يعمل كلٌّ منهما دون معرفة الآخر أو معرفة وجود المخطِّط.
aliases:
  - المُخطِّط
  - Mapper
tags:
  - poeaa
  - decoupling
  - integration
  - translation
related:
  - مُخطِّط-البيانات
  - البوابة
  - الوسيط
  - المراقب
  - كائن-نقل-البيانات
  - مترجم-الرسائل
  - مُخطِّط-المراسلة
  - طبقة-مكافحة-الفساد
---
# المُخطِّط

## ملخص

المخطِّط كائن يُنشئ الاتصال بين كائنين أو نظامين فرعيين مستقلين، حيث ينبغي ألا يعتمد أي جانب على الآخر. يقرأ من جانب، ويترجم، ويكتب إلى الآخر، ولا يعرف أي جانب أن المخطِّط موجود. ويسرده فاولر نمطًا أساسيًا في *Patterns of Enterprise Application Architecture*؛ وأشهر تخصصاته [مُخطِّط البيانات](../مُخطِّط-البيانات/)، الذي يصل نموذج نطاق بقاعدة بيانات علائقية دون أن يعرف أيٌّ منهما الآخر.

## الغرض

إبقاء نظامين فرعيين معزولين تمامًا عن بعضهما مع نقل البيانات بينهما، بوضع كل المعرفة بالجانبين في كائن ثالث يجلس خارجهما.

## المشكلة

لدى بائع أثاث نظامان فرعيان بنتهما فرق مختلفة. يتتبع نظام المستودع المخزون لكل موقع بمصطلحاته: رموز أصناف مثل `SOFA-GRY-3S`، والوحدات المتوفرة، والوحدات المحجوزة، ومعرّفات مواقع لثلاثة مراكز توزيع. ويُري كتالوج واجهة المتجر العملاء صفحة منتج بشارة توفر («متوفر»، «القليل فقط متبقٍ»، «نفد المخزون») ومنطقة «يُشحن من»، مفهرسة بمعرّفات منتجات يخصصها التسويق.

تحتاج واجهة المتجر أن تعكس تغييرات المخزون خلال ثوانٍ. والإصلاح الواضح أن تستدعي شيفرة المستودع الكتالوج كلما تغير المخزون، أو أن يستعلم الكتالوج جداول المستودع عند كل عرض صفحة. وكلاهما ينشئ تبعية لا يريدها أي فريق. فإن استدعى المستودع الكتالوج، تضطر شيفرة المستودع الآن معرفة الشارات، ومعرّفات منتجات التسويق، ومناطق واجهة المتجر، وكل تغيير في الكتالوج يخاطر بكسر معالجة المخزون. وإن قرأ الكتالوج جداول المستودع، يُسقط تغيير مخطط المستودع صفحات المنتجات.

والأسوأ، الربط بين الاثنين منطق عمل حقيقي. يمكن أن يقابل معرّف منتج واحد عدة رموز أصناف (الأريكة نفسها في نسخة مسطحة التعبئة ونسخة مجمّعة). و«القليل فقط متبقٍ» يعني أقل من خمس وحدات قابلة للبيع عبر كل المواقع، حيث القابل للبيع المتوفر ناقص المحجوز. و«يُشحن من» يعتمد على أي المواقع لديها مخزون. وذلك المنطق لا ينتمي إلى النموذج الجوهري لأي فريق، ومع ذلك يجب أن يملكه أحد.

## السياق والقوى المؤثرة

- **ينبغي أن يكون كل نظام فرعي مفهومًا بذاته.** ينبغي أن يعكس نموذجه نطاقه، لا نطاق جاره.
- **ما زال يجب أن تتبادل الأنظمة الفرعية البيانات.** تحتاج التغييرات على جانب أن تظهر على الآخر، أحيانًا بسرعة.
- **منطق الترجمة منطق حقيقي.** يحتاج ربط المعرّفات، وتحويل الوحدات، والتجميع، والعتبات موطنًا واختبارات.
- **تختلف الفرق ودورات الإصدار.** ينبغي ألا يضطر أي جانب إلى تنسيق إصدار لمجرد أن الآخر تغير.
- **يجب أن يطلق شيء ما المخطِّط.** إن لم يعرف أي جانب عنه، يجب أن يستدعيه طرف ثالث أو بالإصغاء إلى أحداث ينشرها أحد الجانبين مسبقًا.
- **الطبقات الإضافية تكلّف جهدًا.** المخطِّط مكوّن آخر بمعرفة بنموذجين، فيتغير كلما تغير أي جانب.

## الحل

أنشئ كائنًا يعرف الجانبين ولا يعرفه أي جانب. يقرأ المخطِّط البيانات من نظام فرعي عبر واجهة ذلك النظام العادية، ويترجمها إلى مصطلحات النظام الآخر، ويكتبها عبر واجهة الآخر العادية. ويحتفظ كل نظام فرعي بنموذجه وواجهته البرمجية العامة، غير مدرك للترتيب.

ولأن الأنظمة الفرعية لا تعرف المخطِّط، لا تستطيع استدعاءه مباشرة. ويشير فاولر إلى طريقتين شائعتين لاستدعائه: طرف ثالث (مثل عملية [طبقة الخدمة](../طبقة-الخدمة/) أو جذر تركيب التطبيق) يقوده، أو يسجّل المخطِّط نفسه [المراقب](../المراقب/) لأحداث ينشرها نظام فرعي مسبقًا لأسبابه الخاصة.

المشاركون:

- **النظام الفرعي المصدر**: يملك بياناته وينشرها عبر واجهته أو أحداثه.
- **النظام الفرعي الهدف**: يقبل البيانات عبر واجهته.
- **المخطِّط**: يحمل قواعد الترجمة، وتقابل المعرّفات، وأي تجميع. يعتمد على الجانبين؛ ولا شيء يعتمد عليه، سوى ما يبدؤه.
- **المُطلِق**: الاشتراك في الأحداث أو المستدعي من طرف ثالث الذي يشغّل المخطِّط.

المخطِّط سهل الخلط بالأنماط المجاورة:

- [البوابة](../البوابة/) يستدعيها عميلها؛ والعميل يعرف البوابة ويعتمد على واجهتها. ومع المخطِّط، لا يعرف أي جانب أنه موجود.
- ينسّق [الوسيط](../الوسيط/) كائنات مدركة له وتتحدث عبره. وأنظمة المخطِّط الفرعية غير مدركة له.
- مجمِّع [كائن نقل البيانات](../كائن-نقل-البيانات/) مخطِّط بين نموذج نطاق وصيغة سلك، و[مُخطِّط البيانات](../مُخطِّط-البيانات/) واحد بين نموذج نطاق ومخطط قاعدة بيانات.
- في أنظمة المراسلة، تظهر الفكرة نفسها باسم [مترجم الرسائل](../مترجم-الرسائل/) (بين صيغ الرسائل) و[مُخطِّط المراسلة](../مُخطِّط-المراسلة/) (بين كائنات النطاق والرسائل).

## البنية

```mermaid
flowchart LR
    subgraph Warehouse
        L[StockLedger]
    end
    subgraph Storefront
        C[Catalog]
    end
    L -- "stockChanged event" --> M[StockAvailabilityMapper]
    M -- "reads per-site stock" --> L
    M -- "setAvailability(productId, badge, regions)" --> C
    Root[Composition root] -. "creates and subscribes" .-> M
```

ينشر سجل المستودع أحداث `stockChanged`، وكان سيفعل ذلك على أي حال لتقاريره ومنطق إعادة الطلب. وينشئ جذر التركيب المخطِّط ويشركه. وعند كل حدث، يبحث المخطِّط إلى أي منتج ينتمي الصنف، ويقرأ المخزون لكل رمز صنف لذلك المنتج، ويحسب الشارة والمناطق، ويستدعي الكتالوج. وتُظهر الأسهم أن المستودع وواجهة المتجر ليس بينهما حافة.

## مثال

يكشف كل نظام فرعي واجهته بمفرداته. ولا يستورد أيٌّ منهما شيئًا من الآخر أو من المخطِّط.

```typescript
// warehouse/ledger.ts: knows nothing about the storefront
export type SiteId = "ATL" | "DAL" | "RNO";
export interface StockLevel { itemCode: string; siteId: SiteId; onHandUnits: number; reservedUnits: number }
export interface StockChanged { itemCode: string; siteId: SiteId; occurredAt: Date }

export interface StockLedger {
  levelsFor(itemCode: string): Promise<StockLevel[]>;
  onStockChanged(listener: (event: StockChanged) => void | Promise<void>): () => void; // returns unsubscribe
}

// storefront/catalog.ts: knows nothing about the warehouse
export type AvailabilityBadge = "in-stock" | "low-stock" | "out-of-stock";
export type ShippingRegion = "east" | "central" | "west";

export interface Catalog {
  setAvailability(productId: string, badge: AvailabilityBadge, shipsFrom: ShippingRegion[]): Promise<void>;
}
```

يعرف المخطِّط المفردتين والقواعد التي تصلهما:

```typescript
// integration/stock-availability-mapper.ts
import type { Catalog, ShippingRegion, AvailabilityBadge } from "../storefront/catalog";
import type { SiteId, StockChanged, StockLedger } from "../warehouse/ledger";

export interface ItemCatalogLink { itemCode: string; productId: string }

const REGION_BY_SITE: Record<SiteId, ShippingRegion> = { ATL: "east", DAL: "central", RNO: "west" };

export class StockAvailabilityMapper {
  private readonly productByItem = new Map<string, string>();
  private readonly itemsByProduct = new Map<string, string[]>();

  constructor(
    private readonly ledger: StockLedger,
    private readonly catalog: Catalog,
    links: ItemCatalogLink[],
    private readonly lowStockThreshold = 5,
  ) {
    for (const { itemCode, productId } of links) {
      this.productByItem.set(itemCode, productId);
      this.itemsByProduct.set(productId, [...(this.itemsByProduct.get(productId) ?? []), itemCode]);
    }
  }

  start(): () => void {
    return this.ledger.onStockChanged((event) => this.handle(event));
  }

  async handle(event: StockChanged): Promise<void> {
    const productId = this.productByItem.get(event.itemCode);
    if (!productId) return; // internal items (packaging, spare parts) are not sold online
    await this.syncProduct(productId);
  }

  async syncProduct(productId: string): Promise<void> {
    const itemCodes = this.itemsByProduct.get(productId) ?? [];
    const levels = (await Promise.all(itemCodes.map((code) => this.ledger.levelsFor(code)))).flat();

    const sellableBySite = new Map<SiteId, number>();
    for (const level of levels) {
      const sellable = Math.max(0, level.onHandUnits - level.reservedUnits);
      sellableBySite.set(level.siteId, (sellableBySite.get(level.siteId) ?? 0) + sellable);
    }

    const total = [...sellableBySite.values()].reduce((sum, units) => sum + units, 0);
    const badge: AvailabilityBadge =
      total === 0 ? "out-of-stock" : total < this.lowStockThreshold ? "low-stock" : "in-stock";
    const regions = [...sellableBySite]
      .filter(([, units]) => units > 0)
      .map(([site]) => REGION_BY_SITE[site])
      .sort();

    await this.catalog.setAvailability(productId, badge, regions);
  }
}
```

جذر التركيب المكان الوحيد الذي يعرف الثلاثة:

```typescript
import { StockAvailabilityMapper } from "./integration/stock-availability-mapper";
import type { Catalog } from "./storefront/catalog";
import type { StockLedger } from "./warehouse/ledger";

declare const ledger: StockLedger;
declare const catalog: Catalog;
declare function loadItemCatalogLinks(): Promise<{ itemCode: string; productId: string }[]>;

const mapper = new StockAvailabilityMapper(ledger, catalog, await loadItemCatalogLinks());
const stop = mapper.start();

// A nightly reconciliation uses the same mapper as a third-party trigger.
export async function reconcileAll(productIds: string[]): Promise<void> {
  for (const id of productIds) await mapper.syncProduct(id);
}

process.on("SIGTERM", stop);
```

يستطيع فريق المستودع إعادة تسمية المواقع، أو إضافة مركز توزيع رابع، أو تغيير كيفية عمل الحجوزات، ويستطيع فريق الكتالوج إعادة تصميم الشارات، دون لمس شيفرة بعضهما. ولا يتغير إلا المخطِّط واختباراته، وتلك الاختبارات بسيطة: سجل مزيف بمستويات مخزون قليلة، وكتالوج مزيف يسجّل الاستدعاءات، وتأكيدات على الشارة والمناطق.

## متى تستخدمه

- حين يجب أن يتبادل نظامان فرعيان البيانات، ولا تريد أن يعتمد أيٌّ منهما على الآخر.
- حين تملك الأنظمة الفرعية فرق مختلفة أو تُصدر وفق جداول مختلفة.
- حين تتضمن الترجمة قواعد حقيقية (تقابل المعرّفات، والتجميع، والعتبات، وتحويل الوحدات) لا تنتمي إلى أي جانب.
- حين ينشر جانب مسبقًا أحداثًا أو يكشف استعلامات يستطيع طرف ثالث استخدامها لقيادة الربط.
- حين تتوقع استبدال أي جانب، مثل نظام مستودع جديد أو واجهة متجر بلا رأس، وتريد حصر التغيير في مكوّن واحد.

## متى لا تستخدمه

- حين يكون أحد النظامين عميلًا للآخر ويجوز له معقولًا الاعتماد عليه. فـ[البوابة](../البوابة/) يملكها العميل أبسط.
- حين يكون الجانبان مترابطين بإحكام لدرجة أنهما يتشاركان نموذجًا. فالربط بين بنى شبه متطابقة ينتج شيفرة نمطية لا تضيف إلا التأخر والأخطاء.
- حين تحتاج تنسيق محادثة بين عدة كائنات تستطيع معقولًا معرفة منسّق؛ فذلك [الوسيط](../الوسيط/).
- حين يعبر التكامل نظام مراسلة بين خدمات منشورة منفصلة. فاستخدم أشكال المراسلة، [مترجم الرسائل](../مترجم-الرسائل/) أو [مُخطِّط المراسلة](../مُخطِّط-المراسلة/)، التي تعالج شواغل التسليم والصيغة أيضًا.
- حين تكون العلاقة بين نطاقك وقاعدة بياناتك؛ فاستخدم [مُخطِّط البيانات](../مُخطِّط-البيانات/) المتخصص أو مخطِّط كائنات علائقيًا بدلًا من مخطِّط عام مصنوع يدويًا.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| لا يعتمد أي نظام فرعي على الآخر أو على المخطِّط | يعتمد المخطِّط على الاثنين ويجب أن يتغير حين يتغير أيٌّ منهما |
| تعيش قواعد الترجمة في مكان واحد قابل للاختبار | الاستدعاء غير مباشر، ما يجعل التدفق أصعب تتبعًا |
| يمكن استبدال الأنظمة الفرعية أو تطويرها باستقلال | تُدخل المخطِّطات المدفوعة بالأحداث تأخرًا واتساقًا نهائيًا |
| يحتفظ كل نظام فرعي بنموذج نظيف بمفرداته | سهل الإفراط في الاستخدام، بإضافة طبقات ربط لا تترجم شيئًا |
| يدعم عدة مُطلِقات: الأحداث، والمهام الدفعية، والاستدعاءات الصريحة | قد تمر الإخفاقات في المخطِّط دون ملاحظة إن لم يملكه أحد |

التوتر المحوري العزل مقابل غير المباشرة. يمنح المخطِّط كل نظام فرعي حرية تجاهل الآخر كليًا، وهذا قيّم حين تختلف الفرق، أو دورات الإصدار، أو المورّدون. والكلفة أن لا شيء في أي من قاعدتي الشيفرة يخبرك أن المخطِّط موجود: لن يجد قارئ شيفرة المستودع أي علامة على أن تغيير المخزون يحدّث صفحات المنتجات. اجعل المخطِّط سهل الإيجاد (وحدة تكامل واحدة، وتسمية واضحة، وتسجيل في جذر التركيب) وامنحه مالكًا، ومقاييس، واختبارات، وإلا تتحول الحرية التي يشتريها إلى لغز.

## ملاحظات التنفيذ

- **أبقِ المخطِّط خارج النظامين الفرعيين.** ضعه في وحدة تكامل تستورد من الاثنين؛ وينبغي ألا يستورد شيء في أي نظام فرعي منه.
- **اقرأ الصورة كاملة، لا الحدث فقط.** قد تصل الأحداث خارج الترتيب أو تُسقط. وإعادة الحساب من الحالة الراهنة، كما يفعل `syncProduct`، أمتن من تطبيق الفروق.
- **وفّر مسار تسوية.** تصلح مزامنة كاملة دورية عبر المخطِّط نفسه أي شيء فاته المسار المدفوع بالأحداث.
- **اجعله عديم الأثر عند التكرار.** ينبغي أن يترك تشغيل المخطِّط مرتين للتغيير نفسه الهدف في الحالة نفسها.
- **خزّن بيانات التقابل صراحةً.** كثيرًا ما تستحق روابط المعرّفات مثل رمز الصنف إلى معرّف المنتج جدولها وشاشة إدارتها.
- **اختبره بمعزل.** تعطي المزيفات للجانبين مع تأكيدات على المخرجات المترجمة اختبارات سريعة مركّزة؛ وأضف اختبار تكامل واحدًا للتوصيل.
- **انتبه للربط ثنائي الاتجاه.** تحتاج المخطِّطات ثنائية الاتجاه منع الحلقات وقاعدة لأي جانب يفوز عند التغييرات المتعارضة.

## استخدامات معروفة

- تطبّق أدوات ربط الكائنات العلائقي مثل Hibernate، وEntity Framework، وTypeORM مخطِّط البيانات، شكل قاعدة البيانات لهذا النمط.
- تولّد مكتبات ربط كائن بكائن مثل MapStruct لـJava وAutoMapper لـ.NET مخطِّطات بين كائنات النطاق وكائنات نقل البيانات أو نماذج العرض.
- تستضيف منصات التكامل وناقلات خدمات المؤسسة مترجمات تربط بين صيغ تطبيقات مستقلة، كما يصف *Enterprise Integration Patterns*.

## أنماط ذات صلة

- [مُخطِّط البيانات](../مُخطِّط-البيانات/): التخصص الذي يربط بين الكائنات في الذاكرة وجداول قاعدة البيانات.
- [البوابة](../البوابة/): يعرف العميل البوابة ويستدعيها؛ ومع المخطِّط، لا يعرف أي جانب.
- [الوسيط](../الوسيط/): يعرف الزملاء الوسيط ويتواصلون عبره؛ وأنظمة المخطِّط الفرعية غافلة.
- [المراقب](../المراقب/): طريقة شائعة لإطلاق مخطِّط دون أن يعرف المصدر عنه.
- [كائن نقل البيانات](../كائن-نقل-البيانات/): مجمِّعه مخطِّط بين نموذج النطاق وصيغة النقل.
- [مترجم الرسائل](../مترجم-الرسائل/): النظير في المراسلة الذي يحوّل صيغ الرسائل بين الأنظمة.
- [مُخطِّط المراسلة](../مُخطِّط-المراسلة/): يربط كائنات النطاق بالرسائل وعودة دون أن يعرف أيٌّ منهما الآخر.
- [طبقة مكافحة الفساد](../طبقة-مكافحة-الفساد/): حد أكبر بين السياقات المحدودة، كثيرًا ما يُبنى من مخطِّطات وبوابات.

## المراجع وقراءات إضافية

- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002، الفصل 18، «Base Patterns». <https://martinfowler.com/books/eaa.html>
- Martin Fowler، «Mapper»، فهرس *Patterns of Enterprise Application Architecture*. <https://martinfowler.com/eaaCatalog/mapper.html>
- Martin Fowler، «Data Mapper»، فهرس *Patterns of Enterprise Application Architecture*. <https://martinfowler.com/eaaCatalog/dataMapper.html>
- Martin Fowler، «Gateway»، martinfowler.com، 2021. يقارن البوابة بالوسيط والمحوّل. <https://martinfowler.com/articles/gateway-pattern.html>
- Gregor Hohpe وBobby Woolf، *Enterprise Integration Patterns*، Addison-Wesley، 2003، «Messaging Mapper». <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessagingMapper.html>
- Erich Gamma وRichard Helm وRalph Johnson وJohn Vlissides، *Design Patterns: Elements of Reusable Object-Oriented Software*، Addison-Wesley، 1994. مصدر الوسيط والمراقب.
- توثيق MapStruct. <https://mapstruct.org/>
