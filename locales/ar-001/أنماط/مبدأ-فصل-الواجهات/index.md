---
title: مبدأ فصل الواجهات
slug: مبدأ-فصل-الواجهات
category: principles
kind: principle
summary: امنح كل عميل واجهة ضيقة لا تحوي إلا العمليات التي يستخدمها، حتى لا تتموج إليه التغييرات في عمليات غير ذات صلة.
aliases:
  - مبدأ فصل الواجهات
  - واجهات الأدوار
  - ISP
  - Interface Segregation Principle
  - Role interfaces
tags:
  - solid
  - interfaces
  - coupling
  - object-oriented-design
related:
  - مبدأ-المسؤولية-الواحدة
  - مبدأ-عكس-التبعية
  - مبدأ-استبدال-ليسكوف
  - المحوّل
  - الواجهة
  - واجهة-الامتداد
  - بديل-الاختبار
  - الإرث-المرفوض
---
# مبدأ فصل الواجهات

## ملخص

يقول مبدأ فصل الواجهات (ISP) إنه لا ينبغي إجبار أي عميل على الاعتماد على طرق لا يستخدمها. فبدلًا من واجهة عريضة واحدة تخدم الجميع، تقدّم عدة واجهات ضيقة، يتشكل كلٌّ منها حول ما يحتاجه نوع معيّن من العملاء. وما زال صنف واحد يستطيع تطبيقها كلها. أما ما يتغير فهو ما يستطيع كل عميل رؤيته، وبالتالي ما يستطيع كسره.

## النص

صياغة روبرت سي. مارتن هي:

> لا ينبغي إجبار العملاء على الاعتماد على واجهات لا يستخدمونها.

وهو حرف «I» في SOLID. ويصف مارتن فاولر الواجهات الناتجة بأنها *واجهات أدوار* (role interfaces)، يعرّف كلًّا منها كيف يستخدم متعاونٌ كائنًا، مقابل *واجهات الترويسة* (header interfaces) التي لا تفعل إلا عكس كل طريقة عامة في صنف.

## الأصل

طوّر مارتن المبدأ أثناء عمله استشاريًا لدى Xerox في التسعينيات. وكما يرويها، كان لنظام طابعات جديد صنف `Job` واحد تستخدمه كل مهمة: الطباعة، والتدبيس، والفاكس. واعتمدت كل مهمة على الصنف كله، فكان تغيير لمهمة واحدة يفرض إعادة ترجمة كل المهام الأخرى وإعادة نشرها، وصارت عمليات البناء بطيئة إلى حد مؤلم. وكان الإصلاح وضع واجهة منفصلة أمام `Job` لكل نوع من المهام. طبّق صنف `Job` كلها، لكن شيفرة التدبيس لم ترَ إلا واجهة التدبيس.

نشر مارتن المبدأ في مقالة عام 1996 في *C++ Report*، «The Interface Segregation Principle»، وأدرجه في *Agile Software Development* (2002) و*Clean Architecture* (2017). وكلفة الترجمة التي حفّزته أقل دراماتيكية في اللغات الحديثة، لكن مشكلة [الاقتران](https://en.wikipedia.org/wiki/Coupling_(computer_programming)) الكامنة هي نفسها.

## الشرح

حين يعتمد عميل على واجهة، فإنه يعتمد عليها كلها. وفي لغة ساكنة الأنواع، يعني ذلك أن أي تغيير في توقيع أي طريقة في الواجهة قد يفرض على العميل التغيير، أو إعادة الترجمة، أو على الأقل إعادة المراجعة وإعادة النشر. وفي الاختبارات، يعني أن المزيف لذلك العميل يجب أن يطبّق طرقًا لا يستدعيها العميل أبدًا. وفي الاستدلال، يعني أن القارئ لا يستطيع معرفة القدرات التي يحتاجها العميل حقًا من التبعية.

المبدأ هو الرفيق المواجه للعميل لـ[مبدأ المسؤولية الواحدة](../مبدأ-المسؤولية-الواحدة/). يسأل مبدأ المسؤولية الواحدة هل يخدم تطبيق الوحدة أكثر من مجموعة واحدة من أصحاب المصلحة. ويسأل مبدأ فصل الواجهات هل تكشف واجهة الوحدة أكثر مما ينبغي أن يراه عميل معيّن. وكثيرًا ما يشيران إلى الصنف نفسه، وهما سؤالان مختلفان: قد يكون للصنف مسؤولية واحدة بالضبط ومع ذلك يقدّم عمليات قراءة لبعض العملاء وعمليات كتابة لآخرين. ويقول المبدأ إن أولئك العملاء ينبغي أن يعتمدوا على واجهات مختلفة، حتى إن طبّقهما صنف واحد.

يحسّن المبدأ أيضًا الأمان. فمهمة التقارير التي تحمل واجهة بطرق استعلام فقط لا تستطيع حجز مخزون بالخطأ، حتى إن كان الكائن خلفها يستطيع. وهذا [مبدأ أقل الامتيازات](../مبدأ-أقل-الامتيازات/) مطبّقًا على مستوى الأنواع.

لـTypeScript خاصية مفيدة هنا: [التنويع البنيوي](https://en.wikipedia.org/wiki/Structural_type_system). لا يحتاج الصنف إلى التصريح بأنه يطبّق واجهة حتى تستوفيها نسخه. وهذا يجعل تعريف كل عميل للواجهة الصغيرة التي يحتاجها، بجانبه مباشرة، رخيصًا، ويجعل تمرير أي كائن بالشكل الصحيح ممكنًا. وتجعل لغة Go الفكرة نفسها عُرفًا: اقبل واجهات صغيرة يصرّح بها المستهلك.

## مثال

لنظام مستودعات خدمة مخزون. ومع الوقت نمت لها واجهة واحدة يستخدمها كل جزء من النظام.

```typescript
interface StockLevel { sku: string; warehouseId: string; onHand: number; reserved: number }
interface Reservation { id: string; orderId: string; sku: string; quantity: number }

// Before: one header interface that mirrors the whole implementation.
export interface InventoryService {
  getStock(sku: string, warehouseId: string): Promise<StockLevel>;
  reserve(orderId: string, sku: string, quantity: number): Promise<Reservation>;
  release(reservationId: string): Promise<void>;
  adjustCount(sku: string, warehouseId: string, counted: number, reason: string): Promise<void>;
  listBelowReorderPoint(warehouseId: string): Promise<StockLevel[]>;
  exportAuditCsv(from: Date, to: Date): Promise<string>;
  rebuildSearchIndex(): Promise<void>;
}

// The storefront only shows availability, but depends on all seven methods.
export class AvailabilityBadge {
  constructor(private readonly inventory: InventoryService) {}
  async label(sku: string, warehouseId: string): Promise<string> {
    const s = await this.inventory.getStock(sku, warehouseId);
    const free = s.onHand - s.reserved;
    return free > 10 ? "In stock" : free > 0 ? `Only ${free} left` : "Out of stock";
  }
}
```

انظر إلى ما يسوء عمليًا:

- لاختبار `AvailabilityBadge` وحدةً، يجب أن تكتب مزيفًا بسبع طرق، ست منها ترمي «غير مطبّق». وكلما أضاف أحدهم طريقة إلى `InventoryService`، ينكسر كل مزيف في قاعدة الشيفرة.
- حين يغيّر فريق التدقيق `exportAuditCsv` لتبث الصفوف، ينكسر بناء حزمة واجهة المتجر، ويجب إعادة نشرها لتغيير لا يهمها.
- لا يستطيع مراجع الشيفرة معرفة من المُنشئ أن الشارة لا تفعل إلا القراءة. فقد تستطيع نظريًا تعديل الأعداد أو إعادة بناء الفهارس.
- من يكتب ذاكرة مؤقتة للقراءة فقط أمام المخزون يجب أن يطبّق `reserve` و`adjustCount` بطريقة ما، عادةً بالرمي، وهذا ينتهك [مبدأ استبدال ليسكوف](../مبدأ-استبدال-ليسكوف/).

بعد الفصل، يعتمد كل عميل على واجهة دور بحجم حاجاته. وما زال صنف واحد يطبّقها كلها.

```typescript
export interface StockReader {
  getStock(sku: string, warehouseId: string): Promise<StockLevel>;
}

export interface StockReservations {
  reserve(orderId: string, sku: string, quantity: number): Promise<Reservation>;
  release(reservationId: string): Promise<void>;
}

export interface CycleCounting {
  adjustCount(sku: string, warehouseId: string, counted: number, reason: string): Promise<void>;
}

export interface ReorderQuery {
  listBelowReorderPoint(warehouseId: string): Promise<StockLevel[]>;
}

interface Db {
  one<T>(sql: string, params: unknown[]): Promise<T>;
  many<T>(sql: string, params: unknown[]): Promise<T[]>;
  exec(sql: string, params: unknown[]): Promise<void>;
}

// One implementation can satisfy every role.
export class PostgresInventory implements StockReader, StockReservations, CycleCounting, ReorderQuery {
  constructor(private readonly db: Db) {}

  getStock(sku: string, warehouseId: string) {
    return this.db.one<StockLevel>(
      "SELECT sku, warehouse_id AS \"warehouseId\", on_hand AS \"onHand\", reserved FROM stock WHERE sku = $1 AND warehouse_id = $2",
      [sku, warehouseId],
    );
  }

  async reserve(orderId: string, sku: string, quantity: number): Promise<Reservation> {
    const id = crypto.randomUUID();
    await this.db.exec("SELECT reserve_stock($1, $2, $3, $4)", [id, orderId, sku, quantity]);
    return { id, orderId, sku, quantity };
  }

  release(reservationId: string) {
    return this.db.exec("SELECT release_stock($1)", [reservationId]);
  }

  adjustCount(sku: string, warehouseId: string, counted: number, reason: string) {
    return this.db.exec("SELECT adjust_count($1, $2, $3, $4)", [sku, warehouseId, counted, reason]);
  }

  listBelowReorderPoint(warehouseId: string) {
    return this.db.many<StockLevel>(
      "SELECT sku, warehouse_id AS \"warehouseId\", on_hand AS \"onHand\", reserved FROM stock WHERE warehouse_id = $1 AND on_hand <= reorder_point",
      [warehouseId],
    );
  }
}

// Clients name exactly what they need.
export class AvailabilityLabel {
  constructor(private readonly stock: StockReader) {}
  async label(sku: string, warehouseId: string): Promise<string> {
    const s = await this.stock.getStock(sku, warehouseId);
    const free = s.onHand - s.reserved;
    return free > 10 ? "In stock" : free > 0 ? `Only ${free} left` : "Out of stock";
  }
}

export class CheckoutStockStep {
  constructor(private readonly reservations: StockReservations) {}
  async holdItems(orderId: string, lines: { sku: string; quantity: number }[]): Promise<Reservation[]> {
    const held: Reservation[] = [];
    try {
      for (const line of lines) held.push(await this.reservations.reserve(orderId, line.sku, line.quantity));
      return held;
    } catch (error) {
      await Promise.all(held.map((r) => this.reservations.release(r.id)));
      throw error;
    }
  }
}
```

يصبح التوصيل والاختبار بسيطين. ويعيش تصدير التدقيق وإعادة بناء الفهارس الآن خلف واجهاتهما في وحدة المكتب الخلفي، بعيدًا عن نظر واجهة المتجر.

```typescript
declare const db: Db;
const inventory = new PostgresInventory(db);

const badge = new AvailabilityLabel(inventory);   // sees only getStock
const checkout = new CheckoutStockStep(inventory); // sees only reserve and release

// A test fake implements one method, not seven.
const fakeStock: StockReader = {
  getStock: async (sku, warehouseId) => ({ sku, warehouseId, onHand: 3, reserved: 1 }),
};
const label = await new AvailabilityLabel(fakeStock).label("MUG-12", "ams-1");
console.log(label); // "Only 2 left"
console.log(await badge.label("MUG-12", "ams-1"), typeof checkout.holdItems);
```

صار بإمكان ذاكرة مؤقتة للقراءة أن تطبّق `StockReader` وحدها، بصدق، دون التظاهر بأنها تستطيع حجز المخزون.

## متى تستخدمه

- حين يستهلك عدة أنواع من العملاء واجهة واحدة، يستخدم كلٌّ منها مجموعة جزئية مختلفة من طرقها.
- حين تعطّل بدائل الاختبار طرقًا بـ«غير مطبّق» روتينيًا.
- حين تفرض التغييرات في عمليات نادرة الاستخدام إعادة بناء عملاء غير ذوي صلة، أو إعادة مراجعتهم، أو إعادة نشرهم.
- حين تريد تقييد ما يستطيع العميل فعله، مثل منح شيفرة التقارير وصولًا للقراءة فقط إلى مخزن يكتب أيضًا.
- حين تجد التطبيقات نفسها ترمي «غير مدعوم» لبعض طرق الواجهة، وهذه علامة على أن الواجهة تجمع قدرات لا تأتي معًا دائمًا.
- حين تنشر واجهة برمجية أو حزمة تطوير لمستهلكين ذوي حاجات مختلفة بوضوح.

## متى لا تستخدمه

- حين تكون الواجهة صغيرة ومتماسكة أصلًا، ويستخدم كل عميل أغلبها.
- حين يوجد عميل واحد فقط. قسّم لاحقًا إن ظهر عميل ثانٍ بحاجات مختلفة.
- حين سينتج التقسيم كومة من الواجهات ذات الطريقة الواحدة لا تضيف أسماؤها شيئًا على اسم الطريقة نفسه. ففي TypeScript، كثيرًا ما يكون نوع الدالة أنسب لعملية واحدة.
- حين يجب استخدام العمليات معًا لتكون صحيحة (مثل `begin` و`commit` و`rollback`)، وفصلها سيتيح للعملاء إساءة استخدامها.
- الواجهات البرمجية البعيدة حيث تعني كل واجهة إضافية نقطة نهاية ومخططًا وإصدارًا آخر للصيانة. فهناك كثيرًا ما تكون العمليات الخشنة القرار الصحيح؛ انظر [الواجهة البعيدة](../الواجهة-البعيدة/).

## تطبيق المبدأ

1. **انظر من جهة العميل.** لكل مستهلك لواجهة عريضة، اسرد الطرق التي يستدعيها فعلًا. وعناقيد العملاء ذوي القوائم المتشابهة تقترح واجهات الأدوار.
2. **سمِّ الأدوار بما يفعله العميل**، مثل `StockReader` أو `CycleCounting`، لا باسم التطبيق (`IInventoryServicePart2`).
3. **دع العميل يملك الواجهة حين تستطيع.** تعريف الواجهة بجانب مستهلكها جوهر [مبدأ عكس التبعية](../مبدأ-عكس-التبعية/)، ومع التنويع البنيوي لا يكلّف شيئًا تقريبًا.
4. **احتفظ بتطبيق واحد إن كان ذلك أبسط.** فصل الواجهات لا يتطلب تقسيم الصنف. ولا تقسّم الصنف إلا إن قال مبدأ المسؤولية الواحدة ذلك أيضًا.
5. **استخدم أدوات الأنواع باعتدال.** `Pick<InventoryService, "getStock">` بداية سريعة وخطوة جيدة في إعادة هيكلة، وإن كانت الواجهة المسمّاة توثّق النية أفضل.
6. **حوّل ما لا تملكه.** حين يكون لمكتبة عميل من طرف ثالث سطح ضخم، غلّفها في [المحوّل](../المحوّل/) لا يكشف إلا الدور الذي تحتاجه شيفرتك. وهذا يجعلها أيضًا قابلة للاستبدال.
7. **ركّب الأدوار حيث يلزم.** العميل الذي يحتاج حقًا إلى دورين يستطيع الاعتماد على `StockReader & StockReservations`.

## سوء التطبيق والحدود

- **انفجار الواجهات.** واجهة لكل طريقة، آليًا، تنتج أسماء لا تخبرك بشيء ومُنشئات بدزينة معاملات. افصل حسب الدور، لا حسب الطريقة.
- **الفصل دون عملاء حقيقيين.** تقسيم واجهة وفق تخمينات عن مستهلكين مستقبليين تصميم تخميني. انتظر حتى يُظهر العملاء حاجاتهم.
- **الخلط بينه وبين مبدأ المسؤولية الواحدة.** يضيّق مبدأ فصل الواجهات ما يراه العملاء. ولا يجعل التطبيق متماسكًا بحد ذاته. فالصنف الذي يطبّق ست واجهات حسنة الفصل قد يظل [كائن الإله](../كائن-الإله/).
- **كسر البروتوكولات الذرية.** إن اعتمدت الصحة على استدعاء عمليتين معًا، فوضعهما في واجهات منفصلة يدعو العملاء إلى استدعاء إحداهما دون الأخرى.
- **إخفاء معلومات ضرورية.** الواجهة الضيقة جدًا بحيث يضطر العملاء إلى التحويل إلى النوع الملموس لإنجاز عملهم قد أبطلت غرضها.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| العملاء معزولون عن التغييرات في عمليات لا يستخدمونها | أنواع واجهات أكثر للتسمية والإيجاد والإبقاء متسقة |
| بدائل الاختبار صغيرة وسهلة الكتابة | تعاني قابلية الاكتشاف حين تتوزع القدرات عبر أدوار كثيرة |
| توثّق التبعيات ما يحتاجه العميل فعلًا | قد تحتاج المُنشئات إلى عدة معاملات أدوار للكائن نفسه |
| أقل امتياز يفرضه نظام الأنواع | الأدوار سيئة الاختيار أصعب تغييرًا من واجهة عريضة واحدة |
| تصبح التطبيقات الجزئية (الذواكر المؤقتة، ونسخ القراءة) صادقة | سهل الإفراط فيه، فينتج واجهة بطريقة واحدة لكل شيء |

التوتر المحوري بين واجهة مريحة كاملة وأخرى دقيقة دنيا. الواجهة العريضة سهلة الإيجاد والاستخدام، ويدفع كل عميل ثمن كل تغيير فيها. وتحمي واجهات الأدوار الضيقة العملاء وتجعل حاجاتهم صريحة، على حساب أنواع أكثر وتفكير أكثر في الأدوار. دع العملاء يقررون: حين يستخدم مستهلكون مختلفون مجموعات جزئية مختلفة بوضوح، افصل على تلك الخطوط.

## أنماط ذات صلة

- [مبدأ المسؤولية الواحدة](../مبدأ-المسؤولية-الواحدة/): النظير من جهة التطبيق؛ يقسم مبدأ فصل الواجهات ما يراه العملاء، ويقسم مبدأ المسؤولية الواحدة ما تفعله الوحدة.
- [مبدأ عكس التبعية](../مبدأ-عكس-التبعية/): التجريدات التي يملكها العميل ضيقة بطبيعتها، فيعزز المبدآن أحدهما الآخر.
- [مبدأ استبدال ليسكوف](../مبدأ-استبدال-ليسكوف/): تدفع الواجهات العريضة المطبّقين إلى رمي «غير مدعوم»، وهذا يكسر قابلية الاستبدال.
- [المحوّل](../المحوّل/): يضيّق واجهة طرف ثالث كبيرة إلى الدور الذي تحتاجه شيفرتك.
- [الواجهة](../الواجهة/): تبسّط نظامًا فرعيًا للعملاء؛ أما المبدأ فيضيّق واجهة لعميل محدد.
- [واجهة الامتداد](../واجهة-الامتداد/): يكشف مكوّن عدة واجهات منفصلة، يكتشفها العملاء ويستخدمونها باستقلال.
- [بديل الاختبار](../بديل-الاختبار/): تجعل واجهات الأدوار الصغيرة كتابة البدائل بديهية.
- [الإرث المرفوض](../الإرث-المرفوض/): رائحة المطبّق الذي لا يريد جزءًا مما أُعطي، وكثيرًا ما تسببها واجهة سمينة.

## المراجع وقراءات إضافية

- Robert C. Martin، «The Interface Segregation Principle»، *C++ Report*، 1996.
- Robert C. Martin، *Agile Software Development: Principles, Patterns, and Practices*، Prentice Hall، 2002. <https://www.informit.com/store/agile-software-development-principles-patterns-and-practices-9780135974445>
- Robert C. Martin، *Clean Architecture: A Craftsman's Guide to Software Structure and Design*، Prentice Hall، 2017، الفصل 10، «ISP: The Interface Segregation Principle». <https://www.informit.com/store/clean-architecture-a-craftsmans-guide-to-software-structure-9780134494166>
- Robert C. Martin، «The Principles of OOD»، butunclebob.com. <http://butunclebob.com/ArticleS.UncleBob.PrinciplesOfOod>
- Martin Fowler، «RoleInterface»، martinfowler.com. <https://martinfowler.com/bliki/RoleInterface.html>
- Martin Fowler، «HeaderInterface»، martinfowler.com. <https://martinfowler.com/bliki/HeaderInterface.html>
- Michael C. Feathers، *Working Effectively with Legacy Code*، Prentice Hall، 2004. يتناول استخراج الواجهة طريقةً لكسر التبعيات من أجل الاختبار.
- Erich Gamma وRichard Helm وRalph Johnson وJohn Vlissides، *Design Patterns: Elements of Reusable Object-Oriented Software*، Addison-Wesley، 1994.
- ويكيبيديا، «Interface segregation principle». <https://en.wikipedia.org/wiki/Interface_segregation_principle>
