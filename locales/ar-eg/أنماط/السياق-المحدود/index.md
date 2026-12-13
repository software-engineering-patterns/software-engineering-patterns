---
title: السياق المحدود
slug: السياق-المحدود
category: domain-driven-design
kind: pattern
summary: ارسم حدًا صريحًا حول نموذج واحد ولغته، حتى يكون لكل جزء من نظام كبير نموذج متسق خاص به.
aliases:
  - السياق المحدود
  - السياق
  - Bounded Context
  - Context
tags:
  - domain-modeling
  - strategic-design
  - modularity
  - microservices
related:
  - اللغة-المشتركة
  - خريطة-السياقات
  - طبقة-مكافحة-الفساد
  - التقسيم-حسب-النطاق-الفرعي
  - الكتلة-الأحادية-المعيارية
  - معمارية-الخدمات-المصغرة
  - النواة-المشتركة
  - النطاق-الأساسي
---
# السياق المحدود

## ملخص

السياق المحدود حد صريح يُعرَّف داخله نموذج نطاق واحد، و[اللغة المشتركة](../اللغة-المشتركة/) واحدة، ويُحفظان متسقين. داخل الحد لكل مصطلح معنى واحد وللنموذج مالك واحد. وخارجه، السياقات الأخرى حرة في نمذجة أشياء العالم الحقيقي نفسها بشكل مختلف، وتُجعل العلاقات بين السياقات صريحة لا عرضية.

## أسماء أخرى

السياق (Context). ويقول الناس أحيانًا «حد الخدمة» أو «حد الوحدة»، لكن تلك تسمّي خيارات تنفيذ، لا فكرة النمذجة.

## الغرض

إبقاء الأنظمة الكبيرة مفهومة بالتخلي عن نموذج موحد واحد للمؤسسة كلها، وتقسيم النظام بدلًا من ذلك إلى أجزاء لكلٍّ منها نموذج واحد متماسك، بترجمة واضحة بينها.

## المشكلة

خذ بائع تجزئة إلكترونيًا تتشارك كل أنظمته صنف `Product` واحدًا وجدول `products` واحدًا. يحتاج التسويق أن يكون للمنتج نص تسويقي، وصور، وفئات، وسعر. ويحتاج المستودع الأبعاد، والوزن، ومواقع الصناديق، والمخزون المتوفر. ويحتاج الشحن أعلام المواد الخطرة والناقلين المسموح لهم بنقله. وتحتاج المالية رمزًا ضريبيًا وأساس كلفة.

على مدى خمس سنوات، نما `Product` إلى 140 حقلًا. نصفها قابل للفراغ لأنها لا تنطبق إلا على بعض الأقسام. ويريد فريق المستودع أن يعني «المنتج» وحدة تخزين مادية (SKU)، فيكون قميص بثلاثة مقاسات ثلاثة منتجات؛ ويريد التسويق أن يعني القميص، والمقاسات متغيرات. والمعنيان كلاهما في الكود، مميزان بـ`parentId` وكثير من المنطق الشرطي. ويحتاج كل تغيير في `Product` موافقة أربعة فرق، ويخاطر كل نشر بكسر قسم لم يستشره أحد.

كل قسم محق بشأن ماهية المنتج، لعمله الخاص. والخطأ هو افتراض أنه يجب أن يكون هناك نموذج واحد. ذلك الافتراض ينتج نموذجًا خاطئًا للجميع، زائد عنق زجاجة تنسيق حوله.

## السياق والقوى المؤثرة

- **تحتوي النطاقات الكبيرة عدة نماذج صالحة.** لكلمات مثل «المنتج» و«العميل» و«الحساب» معانٍ مختلفة مشروعة في أجزاء مختلفة من العمل.
- **النموذج الموحد مكلف.** يتطلب التوفيق بين منظور كل قسم تفاوضًا لا ينتهي وينتج تسوية منتفخة.
- **تحتاج الفرق استقلالية.** ينبغي أن يستطيع فريق تغيير نموذجه دون التنسيق مع كل فريق آخر.
- **لا يزال العمل يحتاج التكامل.** يجب أن يصبح طلب في المبيعات شحنة في المستودع وفاتورة في المالية.
- **للحدود كلفة.** يعني كل حد ترجمة، وبيانات مكررة، وتناقضًا محتملًا بين السياقات.
- **الحدود غير الواضحة أسوأ حالة.** تعطيك النماذج التي تختلط دون أن يلاحظ أحد ([كرة الطين الكبيرة](../كرة-الطين-الكبيرة/)) كلفة التكامل ولا شيء من الوضوح.

## الحل

عرّف صراحة السياق الذي ينطبق داخله نموذج. وإرشاد Evans أن تُضبط الحدود من حيث تنظيم الفرق، والاستخدام داخل أجزاء محددة من التطبيق، والتجليات المادية مثل قواعد الكود ومخططات قواعد البيانات، وأن يُحفظ النموذج متسقًا بصرامة داخل تلك الحدود دون التشتت بقضايا خارجها.

الحركات الأساسية:

- **سمِّ السياق.** «الكتالوج»، و«المستودع»، و«الشحن»، و«الفوترة». ويصبح الاسم جزءًا من طريقة حديث المؤسسة.
- **أعطه نموذجًا واحدًا ولغة واحدة.** داخل المستودع، يمكن أن يعني «المنتج» وحدة التخزين المادية، نقطة.
- **أعطه مالكًا واحدًا.** يملك سياقًا فريقٌ واحد مثاليًا. وتعيد عدة فرق تتشارك سياقًا واحدًا إنشاء مشكلة التنسيق. (يستطيع فريق امتلاك أكثر من سياق.)
- **اجعل الحد ماديًا حيث تستطيع.** وحدة أو حزمة منفصلة، ومخطط منفصل، ووحدة نشر منفصلة، ومستودع منفصل. كلما كان الحد أقوى، قلّ تآكله، وزادت كلفة التكامل.
- **كامل صراحة.** تتواصل السياقات عبر عقود منشورة: أحداث، أو واجهات برمجية، أو ملفات، بترجمة عند الطرف. وسجّل العلاقات على [خريطة السياقات](../خريطة-السياقات/).

المشاركون:

- **السياق**: حد مسمى يحتوي نموذجًا، وكوده، وعادةً بياناته.
- **النموذج واللغة**: متسقان داخل السياق، وحران في الاختلاف عن الجيران.
- **الفريق المالك**.
- **نقاط التكامل**: واجهات منشورة ومترجمون، مثل [طبقة مكافحة الفساد](../طبقة-مكافحة-الفساد/) أو [خدمة المضيف المفتوح](../خدمة-المضيف-المفتوح/).

يساعد فصل فضاء المشكلة عن فضاء الحل. *النطاق الفرعي* (انظر [التقسيم حسب النطاق الفرعي](../التقسيم-حسب-النطاق-الفرعي/) و[النطاق الأساسي](../النطاق-الأساسي/)) جزء من العمل. والسياق المحدود جزء من البرمجيات. وكثيرًا ما يتطابقان واحدًا لواحد، وهذا هدف جيد، لكن سياقًا موروثًا قد يمتد عبر عدة نطاقات فرعية، وقد يخدم نطاقًا فرعيًا معقدًا أكثر من سياق.

## البنية

```mermaid
flowchart LR
    subgraph Catalog["Catalog context"]
        CP["Product: title, description, variants, price"]
    end
    subgraph Warehouse["Warehouse context"]
        WS["StockItem: sku, bin, quantity on hand"]
    end
    subgraph Shipping["Shipping context"]
        SP["Parcel: weight, dimensions, hazmat class"]
    end
    Catalog -- "ProductVariantPublished event" --> Warehouse
    Warehouse -- "StockReserved event" --> Shipping
```

كل صندوق نموذج منفصل لواقع متداخل. يشير `Product` في الكتالوج و`StockItem` في المستودع إلى القميص نفسه، لكن لا يحتوي أي نموذج حقول الآخر. ولا يتشاركان إلا معرّفًا (SKU) ويتواصلان عبر أحداث شكلها عقد مقصود. وداخل كل صندوق، يستطيع الفريق إعادة التسمية، والتقسيم، وإعادة الهيكلة بحرية ما دام العقد صامدًا.

## مثال

يُظهر المثال سياقين في قاعدة كود TypeScript واحدة، منظمة بصورة [الكتلة الأحادية المعيارية](../الكتلة-الأحادية-المعيارية/). لكل سياق نموذجه الخاص للمنتج. وينشر الكتالوج حدث تكامل؛ ويترجمه المستودع إلى مصطلحاته الخاصة عند الحد.

```typescript
// contexts/catalog/model.ts: the Catalog context's language
export interface Variant {
  sku: string;
  size: "S" | "M" | "L" | "XL";
  color: string;
}

export class Product {
  constructor(
    readonly productId: string,
    public title: string,
    public description: string,
    public priceCents: number,
    readonly variants: Variant[],
  ) {}
}

// contexts/catalog/contract.ts: the published contract, versioned on purpose
import type { Product } from "./model";

export interface ProductVariantPublishedV1 {
  type: "catalog.ProductVariantPublished.v1";
  sku: string;
  productTitle: string;
  size: string;
  color: string;
  shippingWeightGrams: number;
}

export function toPublishedEvents(product: Product, weights: Map<string, number>): ProductVariantPublishedV1[] {
  return product.variants.map((variant) => ({
    type: "catalog.ProductVariantPublished.v1",
    sku: variant.sku,
    productTitle: product.title,
    size: variant.size,
    color: variant.color,
    shippingWeightGrams: weights.get(variant.sku) ?? 0,
  }));
}
```

لا يستورد المستودع `Product` من الكتالوج. لا يعرف إلا العقد المنشور، ويحوّله فورًا إلى نموذجه الخاص، حيث وحدة تخزين واحدة عنصر مخزون واحد بموقع صندوق وكمية.

```typescript
// contexts/warehouse/model.ts: the Warehouse context's language

export class StockItem {
  private onHand = 0;
  private reserved = 0;

  constructor(
    readonly sku: string,
    readonly label: string,
    readonly weightGrams: number,
    public binLocation: string | null = null,
  ) {}

  receive(quantity: number): void {
    if (quantity <= 0) throw new Error("Received quantity must be positive");
    this.onHand += quantity;
  }

  reserve(quantity: number): boolean {
    if (this.available < quantity) return false;
    this.reserved += quantity;
    return true;
  }

  get available(): number {
    return this.onHand - this.reserved;
  }
}

export interface StockItemRepository {
  findBySku(sku: string): Promise<StockItem | undefined>;
  save(item: StockItem): Promise<void>;
}

// contexts/warehouse/inbound.ts: translation at the boundary
import { StockItem, type StockItemRepository } from "./model";
import type { ProductVariantPublishedV1 } from "../catalog/contract";

export class CatalogEventTranslator {
  constructor(private readonly stockItems: StockItemRepository) {}

  async onVariantPublished(event: ProductVariantPublishedV1): Promise<void> {
    if (await this.stockItems.findBySku(event.sku)) return; // idempotent: already known
    const label = `${event.productTitle} / ${event.size} / ${event.color}`;
    await this.stockItems.save(new StockItem(event.sku, label, event.shippingWeightGrams));
  }
}
```

ربطها معًا، هنا بناقل ومستودع في الذاكرة للوضوح:

```typescript
import { Product } from "./contexts/catalog/model";
import { toPublishedEvents } from "./contexts/catalog/contract";
import { StockItem, type StockItemRepository } from "./contexts/warehouse/model";
import { CatalogEventTranslator } from "./contexts/warehouse/inbound";

class InMemoryStockItems implements StockItemRepository {
  private readonly items = new Map<string, StockItem>();
  async findBySku(sku: string) { return this.items.get(sku); }
  async save(item: StockItem) { this.items.set(item.sku, item); }
}

const stockItems = new InMemoryStockItems();
const translator = new CatalogEventTranslator(stockItems);

const tee = new Product("prd-100", "Harbor Tee", "Heavyweight cotton tee", 2_800, [
  { sku: "HT-NVY-M", size: "M", color: "navy" },
  { sku: "HT-NVY-L", size: "L", color: "navy" },
]);

for (const event of toPublishedEvents(tee, new Map([["HT-NVY-M", 210], ["HT-NVY-L", 230]]))) {
  await translator.onVariantPublished(event);
}

const medium = await stockItems.findBySku("HT-NVY-M");
medium?.receive(40);
console.log(medium?.label, medium?.available); // "Harbor Tee / M / navy" 40
```

يستطيع الكتالوج الآن إضافة حقول تحسين محركات البحث، أو منتجات مجمّعة، أو إعادة تسمية `title` دون أن يلاحظ المستودع، ما دام `ProductVariantPublishedV1` مستقرًا. ويستطيع المستودع إضافة أرقام الدفعات وتواريخ الانتهاء دون نفخ الكتالوج. وفي كتلة أحادية معيارية حقيقية، ستفرض القاعدة «لا يستورد المستودع إلا `catalog/contract`» بقاعدة فحص أو اختبار معمارية، لأن الحد قوي بقدر فرضه فقط. وفي الخدمات المصغرة، سينتقل الحدث عبر وسيط، وتفرض الشبكة الحد و[قاعدة بيانات لكل خدمة](../قاعدة-بيانات-لكل-خدمة/).

## متى تستخدمه

- حين يكون النظام كبيرًا بما يكفي لأن نموذجًا واحدًا سيحتاج خدمة أقسام بمنظورات متعارضة للمفاهيم نفسها.
- حين تسمع الكلمة نفسها مستخدمة بمعانٍ مختلفة في اجتماعات مختلفة («الحساب» في الفوترة مقابل «الحساب» في الهوية).
- حين تعمل عدة فرق على النظام وتدوس على تغييرات بعضها في الأصناف أو الجداول المشتركة.
- حين تخطط لتقسيم إلى خدمات وتحتاج حدودًا تتبع العمل لا التقنية.
- حين تتكامل مع نظام موروث أو من طرف ثالث لا تريد اعتماد نموذجه.

## متى لا تستخدمه

- تطبيق صغير بفريق واحد ومفردات متماسكة واحدة. فسياق واحد هو النظام كله؛ ورسم حدود داخلية يضيف ترجمة بلا فائدة.
- للتقسيم حسب الطبقة التقنية («سياق واجهة المستخدم» و«سياق قاعدة البيانات»). تتبع السياقات النماذج واللغة، لا المستويات؛ انظر [المعمارية الطبقية](../المعمارية-الطبقية/) لذلك الاهتمام.
- حين تُرسم الحدود قبل أن يفهم أحد النطاق. فالحدود الصلبة المبكرة (خاصة خدماتٍ منفصلة) مكلفة النقل؛ ابدأ بالوحدات ثم صلّبها لاحقًا.
- ذريعةً لتكرار مفهوم مشترك مستقر حقًا ينبغي أن يتفق عليه الجانبان. فأحيانًا تكون [النواة المشتركة](../النواة-المشتركة/) صغيرة أرخص من نموذجين زائد ترجمة.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يبقى كل نموذج متماسكًا وصغيرًا بما يكفي لفهمه | كود ترجمة عند كل حد |
| تستطيع الفرق تغيير نموذجها باستقلال | تتكرر البيانات عن الشيء نفسه عبر السياقات |
| اللغة دقيقة لأن نطاقها محدود | الاتساق عبر السياقات عادةً نهائي، لا فوري |
| فواصل طبيعية للوحدات، والخدمات، وملكية الفرق | الحدود الخاطئة مكلفة النقل، خاصة بعد التوزيع |
| يمكن عزل النماذج الموروثة ونماذج الأطراف الثالثة | يتطلب اتفاقًا تنظيميًا على الملكية |

التوتر المحوري بين الاستقلالية والتكامل. تتيح الحدود القوية الصريحة لكل سياق التطور بسرعة وإبقاء نموذجه نظيفًا، لكن كل حد يحتاج ترجمة، وبيانات مكررة، وعقودًا يجب أن يصونها أحد. وتجعل الحدود الضعيفة التكامل رخيصًا اليوم وتحوّل النظام إلى نموذج واحد متشابك غدًا. اختر الحدود حيث تتغير اللغة وحيث تنقسم ملكية الفرق طبيعيًا، واجعل قوتها متناسبة مع مدى حاجة الجانبين إلى التحرك باستقلال.

## ملاحظات التنفيذ

- **ابحث عن الفواصل اللغوية.** الأماكن التي تغيّر فيها كلمة معناها، أو يختلف فيها خبراء من أقسام مختلفة، مرشحات قوية للحدود.
- **حاذِ مع الفرق.** يقول [قانون كونواي](../قانون-كونواي/) إن بنية نظامك ستعكس بنية تواصلك. استخدمه عن قصد: فريق واحد لكل سياق حيث أمكن.
- **السياق لا يعني خدمة مصغرة.** يمكن أن يكون السياق المحدود حزمة في كتلة أحادية، أو مجموعة خدمات، أو خدمة واحدة. وينبغي ألا تكون الخدمات المصغرة أصغر من سياق بطريقة تقسم نموذجًا واحدًا عبر شبكة.
- **شارك المعرّفات، لا النماذج.** تتشارك السياقات عادةً المعرّفات (SKU، ورقم العميل) وتترجم كل شيء آخر.
- **أصدر عقود التكامل.** عامل الأحداث والواجهات البرمجية المنشورة منتجاتٍ بإصدارات، وفكّر في [العقود الموجهة من المستهلك](../العقود-الموجهة-من-المستهلك/) لاختبارها.
- **افرض الحد.** تمنع قواعد الاعتماد، والمخططات المنفصلة، وملفات ملكية الكود حدًا داخل العملية من التآكل.
- **راجع الحدود.** مع نمو الفهم، تنقسم السياقات وتندمج أحيانًا. ارسم [خريطة السياقات](../خريطة-السياقات/) الحالية وحدّثها حين يتغير الواقع.

## استخدامات معروفة

- قدّم *Domain-Driven Design* لـEvans النمط بأمثلة مثل سياقي الحجز والشحن في نظام بضائع.
- تستخدم إرشادات معمارية الخدمات المصغرة من Microsoft السياقات المحدودة نقطة بداية لحدود الخدمات، بما فيها تطبيقها المرجعي eShopOnContainers.
- يربط فهرس microservices.io لـChris Richardson تقسيم الخدمات حسب النطاق الفرعي مباشرة بالسياقات المحدودة في DDD.
- تستخدم الأنظمة المكتفية ذاتيًا وتصاميم كتل أحادية معيارية كثيرة السياقات المحدودة وحدةً للمعيارية.

## أنماط ذات صلة

- [اللغة المشتركة](../اللغة-المشتركة/): اللغة التي يعرّف السياق المحدود نطاقها.
- [خريطة السياقات](../خريطة-السياقات/): خريطة السياقات والعلاقات بينها.
- [طبقة مكافحة الفساد](../طبقة-مكافحة-الفساد/): حد مترجم يحمي سياقًا من نموذج أجنبي.
- [النواة المشتركة](../النواة-المشتركة/): تداخل صغير مقصود بين سياقين.
- [التقسيم حسب النطاق الفرعي](../التقسيم-حسب-النطاق-الفرعي/): يستخدم النطاقات الفرعية والسياقات لإيجاد حدود الخدمات.
- [النطاق الأساسي](../النطاق-الأساسي/): النطاق الفرعي الذي يستحق سياقه أكبر استثمار في النمذجة.
- [الكتلة الأحادية المعيارية](../الكتلة-الأحادية-المعيارية/): وحدة نشر واحدة بسياقات وحداتٍ مفروضة.
- [معمارية الخدمات المصغرة](../معمارية-الخدمات-المصغرة/): أسلوب تصبح فيه السياقات كثيرًا خدمات قابلة للنشر باستقلال.

## المراجع وقراءات إضافية

- Eric Evans، *Domain-Driven Design: Tackling Complexity in the Heart of Software*، Addison-Wesley، 2003، الفصل 14، «Maintaining Model Integrity». <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans، *Domain-Driven Design Reference: Definitions and Pattern Summaries*، Domain Language، 2015. <https://www.domainlanguage.com/ddd/reference/>
- Vaughn Vernon، *Implementing Domain-Driven Design*، Addison-Wesley، 2013، الفصل 2، «Domains, Subdomains, and Bounded Contexts». <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Vaughn Vernon، *Domain-Driven Design Distilled*، Addison-Wesley، 2016. <https://www.informit.com/store/domain-driven-design-distilled-9780134434421>
- Martin Fowler، «BoundedContext»، martinfowler.com، 2014. <https://martinfowler.com/bliki/BoundedContext.html>
- Vlad Khononov، *Learning Domain-Driven Design*، O'Reilly، 2021.
- Microsoft، «Designing a DDD-oriented microservice»، .NET Microservices: Architecture for Containerized .NET Applications. <https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/ddd-oriented-microservice>
- Chris Richardson، «Pattern: Decompose by subdomain»، microservices.io. <https://microservices.io/patterns/decomposition/decompose-by-subdomain.html>
- ويكيبيديا، «Domain-driven design». <https://en.wikipedia.org/wiki/Domain-driven_design>
