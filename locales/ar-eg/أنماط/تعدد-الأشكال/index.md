---
title: تعدد الأشكال
slug: تعدد-الأشكال
category: grasp
kind: pattern
summary: حين يتغير السلوك حسب النوع، امنح كل نوع تطبيقه الخاص لعملية مشتركة بدلًا من اختبار النوع بالشروط.
aliases:
  - تعدد الأشكال
  - Polymorphism
tags:
  - grasp
  - polymorphism
  - responsibility-assignment
  - conditionals
related:
  - الاستراتيجية
  - الحالة
  - التغيرات-المحمية
  - استبدال-الشرط-بتعدد-الأشكال
  - التبديلات-المتكررة
  - مبدأ-المفتوح-المغلق
  - نوع-البيانات-الجبري
  - مبدأ-استبدال-ليسكوف
---
# تعدد الأشكال

## ملخص

يخبرك تعدد الأشكال، بوصفه مبدأً من GRASP (General Responsibility Assignment Software Patterns)، أين ينبغي أن يعيش السلوك حين يختلف حسب النوع: على الأنواع نفسها، خلف عملية واحدة تطبّقها كلها. فبدلًا من شيفرة تسأل «أي نوع من الأشياء هذا؟» وتتفرع، يجيب كل نوع عن نفسه. وإضافة نوع جديد تعني حينها إضافة نوع جديد، لا مطاردة كل `switch` يعرف القائمة القديمة.

## الغرض

معالجة البدائل التي تتغير حسب النوع، وإنشاء مكوّنات قابلة للتوصيل، بإسناد السلوك المتغير إلى الأنواع التي يتغير لها، باستخدام عمليات بالتوقيع نفسه. فيعتمد المستدعون حينها على العملية المشتركة ولا يعتمدون أبدًا على قائمة الأنواع.

استعار لارمان الاسم من ميزة اللغة، وهذا قد يربك. تتناول هذه المقالة قرار تصميم (أين تضع السلوك الذي يتغير حسب النوع)، بينما [تعدد الأشكال](https://en.wikipedia.org/wiki/Polymorphism_(computer_science)) بمعنى لغات البرمجة هو الآلية التي تجعل القرار يعمل.

## المشكلة

يبيع متجر إلكتروني ثلاثة أنواع من المنتجات: سلعًا مادية تُشحن من مستودع، وتنزيلات رقمية، وبطاقات هدايا تُسلَّم بالبريد الإلكتروني. بدأت شيفرة التنفيذ بالسلع المادية فقط، وأضيف كل نوع جديد بفحص للنوع:

```typescript
function fulfill(line: OrderLine) {
  if (line.kind === "physical") warehouse.reserve(line.sku, line.quantity);
  else if (line.kind === "digital") licenses.issue(line.sku, line.customerId);
  else if (line.kind === "giftCard") giftCards.issue(line.amountCents, line.recipientEmail!);
}

function isReturnable(line: OrderLine, deliveredDaysAgo: number) {
  if (line.kind === "physical") return deliveredDaysAgo <= 30;
  if (line.kind === "digital") return false;
  if (line.kind === "giftCard") return false;
}

function shippingWeightGrams(line: OrderLine) {
  return line.kind === "physical" ? line.weightGrams! * line.quantity : 0;
}
```

يظهر اختبار النوع نفسه في التنفيذ، والمرتجعات، والشحن، والضرائب، وبريد التأكيد: رائحة [التبديلات المتكررة](../التبديلات-المتكررة/). ولـ`OrderLine` حقول اختيارية لا معنى لها إلا لنوع واحد (`weightGrams` و`recipientEmail`)، تحرسها تأكيدات عدم الخلو التي تكذب على المترجم. وحين تضيف الأعمال الاشتراكات، يحدّث أحدهم أربعة من الخمسة switch. ويعيد الخامس بصمت `undefined` من `isReturnable`، وهي قيمة خاطئة منطقيًا، ولا يلاحظ أحد حتى يشتكي عميل.

## السياق والقوى المؤثرة

- **السلوك يختلف حقًا حسب النوع.** شحن بطاقة هدية، وإرجاعها، وتنفيذها ليست تنويعات على معامل؛ بل إجراءات مختلفة.
- **تظل أنواع جديدة تصل.** الاشتراكات، والحزم، والتأجير على خارطة الطريق.
- **الشروط تبعثر المعرفة.** كل `if (kind === ...)` نسخة من قائمة الأنواع، والنسخ تتباعد.
- **البيانات الخاصة بكل نوع ترافقه.** لكل نوع حقول لا يملكها غيره. ووضعها كلها على شكل واحد يدعو إلى تركيبات غير صالحة.
- **تصل عمليات جديدة أيضًا.** إن تغيرت العمليات أكثر من الأنواع، فوضع العمليات على الأنواع يعني تحرير كل نوع لكل عملية جديدة.

## الحل

عرّف العملية مرة واحدة، في واجهة أو صنف مجرد، واجعل كل نوع يطبّقها. والشيفرة التي تحتاج إلى السلوك تستدعي العملية على أي كائن لديها. وقاعدة لارمان: حين تتغير البدائل أو السلوكيات المترابطة حسب النوع (الصنف)، أسند مسؤولية السلوك، باستخدام عمليات متعددة الأشكال، إلى الأنواع التي يتغير لها السلوك. ويحذّر أيضًا من اختبار نوع الكائن واستخدام منطق شرطي لتنفيذ بدائل متغيرة حسب النوع.

المشاركون هم:

- **النوع المشترك** (هنا `OrderLine`)، الذي يصرّح بعمليات مثل `fulfill` و`isReturnable` و`shippingWeightGrams`.
- **الأنواع المتغيرة** (هنا `PhysicalLine` و`DigitalLine` و`GiftCardLine`)، يحمل كلٌّ منها بياناته فقط ويطبّق كل عملية.
- **العملاء** (هنا شيفرة التنفيذ، والمرتجعات، والشحن)، الذين يمرّون على البنود ويستدعون العمليات دون فحص نوعها.

تعدد الأشكال وثيق الصلة بـ[خبير المعلومات](../خبير-المعلومات/): كل متغير هو الخبير في كيفية تنفيذه. وهو أيضًا الآلية الأكثر شيوعًا خلف [التغيرات المحمية](../التغيرات-المحمية/)، لأن الواجهة نقطة مستقرة تحمي العملاء من التغير.

## البنية

```mermaid
classDiagram
    class OrderLine {
        <<interface>>
        +sku: string
        +priceCents() number
        +shippingWeightGrams() number
        +isReturnable(deliveredDaysAgo) boolean
        +fulfill(services) Promise~string~
    }
    class PhysicalLine
    class DigitalLine
    class GiftCardLine
    OrderLine <|.. PhysicalLine
    OrderLine <|.. DigitalLine
    OrderLine <|.. GiftCardLine
    class Order {
        -lines: OrderLine[]
        +fulfill(services) Promise~string[]~
        +shippingWeightGrams() number
    }
    Order o--> OrderLine
```

يحمل `Order` قائمة من قيم `OrderLine` ويطلب من كلٍّ منها القيام بدوره. ولا يسمّي أبدًا نوع بند ملموسًا. وإضافة `SubscriptionLine` تعني كتابة صنف واحد يطبّق الواجهة؛ ويبقى `Order` وكل عميل آخر كما هم.

## مثال

```typescript
interface FulfillmentServices {
  reserveStock(sku: string, quantity: number): Promise<string>;
  issueLicense(sku: string, customerId: string): Promise<string>;
  issueGiftCard(amountCents: number, recipientEmail: string): Promise<string>;
}

interface OrderLine {
  readonly sku: string;
  priceCents(): number;
  shippingWeightGrams(): number;
  isReturnable(deliveredDaysAgo: number): boolean;
  fulfill(services: FulfillmentServices): Promise<string>;
}

class PhysicalLine implements OrderLine {
  constructor(
    readonly sku: string,
    private readonly quantity: number,
    private readonly unitPriceCents: number,
    private readonly unitWeightGrams: number,
  ) {}

  priceCents() { return this.unitPriceCents * this.quantity; }
  shippingWeightGrams() { return this.unitWeightGrams * this.quantity; }
  isReturnable(deliveredDaysAgo: number) { return deliveredDaysAgo <= 30; }
  fulfill(s: FulfillmentServices) { return s.reserveStock(this.sku, this.quantity); }
}

class DigitalLine implements OrderLine {
  constructor(readonly sku: string, private readonly customerId: string, private readonly price: number) {}

  priceCents() { return this.price; }
  shippingWeightGrams() { return 0; }
  isReturnable() { return false; } // license keys cannot be taken back
  fulfill(s: FulfillmentServices) { return s.issueLicense(this.sku, this.customerId); }
}

class GiftCardLine implements OrderLine {
  readonly sku = "GIFT-CARD";
  constructor(private readonly amountCents: number, private readonly recipientEmail: string) {
    if (amountCents < 1_000 || amountCents > 50_000) throw new Error("gift cards are 10 to 500 dollars");
  }

  priceCents() { return this.amountCents; }
  shippingWeightGrams() { return 0; }
  isReturnable() { return false; }
  fulfill(s: FulfillmentServices) { return s.issueGiftCard(this.amountCents, this.recipientEmail); }
}
```

لم تبقَ في شيفرة العميل أي اختبارات للنوع:

```typescript
class Order {
  constructor(readonly id: string, private readonly lines: readonly OrderLine[]) {}

  totalCents() { return this.lines.reduce((sum, l) => sum + l.priceCents(), 0); }
  shippingWeightGrams() { return this.lines.reduce((sum, l) => sum + l.shippingWeightGrams(), 0); }
  needsShipping() { return this.shippingWeightGrams() > 0; }
  returnableLines(deliveredDaysAgo: number) { return this.lines.filter((l) => l.isReturnable(deliveredDaysAgo)); }
  fulfill(services: FulfillmentServices) { return Promise.all(this.lines.map((l) => l.fulfill(services))); }
}

const order = new Order("ord_2207", [
  new PhysicalLine("TENT-2P", 1, 18_900, 2_400),
  new DigitalLine("TRAIL-MAPS-PRO", "cus_88", 1_299),
  new GiftCardLine(5_000, "sam@example.com"),
]);

console.log(order.totalCents());          // 25199
console.log(order.needsShipping());       // true
console.log(order.returnableLines(12).map((l) => l.sku)); // ["TENT-2P"]
```

صار المترجم يحميك. أضف `SubscriptionLine implements OrderLine` وانسَ `isReturnable`، فيفشل البناء. وقارن ذلك بسلسلة `if` الأصلية، حيث تُرجم الفرع المفقود وأعاد `undefined`.

### البديل الوظيفي

تدعم TypeScript أيضًا أسلوبًا مختلفًا: اتحادًا مميَّزًا ([اتحادًا موسومًا](https://en.wikipedia.org/wiki/Tagged_union)) مع عبارات `switch` شاملة. ليس هذا تعدد الأشكال في GRASP، لكنه يحل المشكلة نفسها من الجهة الأخرى، وينبغي أن تعرف متى تفضّله:

```typescript
type Line =
  | { kind: "physical"; sku: string; quantity: number; unitPriceCents: number; unitWeightGrams: number }
  | { kind: "digital"; sku: string; customerId: string; priceCents: number }
  | { kind: "giftCard"; amountCents: number; recipientEmail: string };

function weightGrams(line: Line): number {
  switch (line.kind) {
    case "physical": return line.unitWeightGrams * line.quantity;
    case "digital":
    case "giftCard": return 0;
    default: { const unreachable: never = line; return unreachable; }
  }
}
```

مع فحص `never`، تجعل إضافة متغير كل `switch` غير مكتمل يفشل في الترجمة، فتزول مشكلة التباعد. ويتقايض الأسلوبان على طول [مشكلة التعبير](https://en.wikipedia.org/wiki/Expression_problem): تجعل الأصناف الأنواع الجديدة رخيصة والعمليات الجديدة مكلفة؛ وتجعل الاتحادات العمليات الجديدة رخيصة والأنواع الجديدة مكلفة.

## متى تستخدمه

- حين يظهر اختبار النوع نفسه (`kind` أو `type` أو `instanceof`) في عدة دوال: الإشارة الكلاسيكية.
- حين تُضاف متغيرات جديدة أكثر من العمليات الجديدة.
- حين يكون لكل متغير بياناته الخاصة التي لا معنى لها للآخرين.
- حين تريد نقطة توصيل تضيف عندها فرق أخرى أو أطراف ثالثة متغيرات دون تحرير شيفرتك.
- حين تغلّف عدة أنظمة خارجية (محركات ضرائب، أو مزوّدي دفع، أو شركات شحن) خلف واجهة واحدة، كما يفعل لارمان بمحوّلات لحاسبات ضرائب مختلفة.

## متى لا تستخدمه

- حين تُضاف عمليات جديدة أكثر من المتغيرات الجديدة، والمتغيرات مجموعة مغلقة تملكها. فالاتحاد المميَّز مع switch شاملة، أو [نوع البيانات الجبري](../نوع-البيانات-الجبري/)، أو [الزائر](../الزائر/) كثيرًا ما يكون أبسط.
- حين يوجد متغيران ومكان واحد يميّز بينهما. فشرط واحد أوضح من تسلسل واجهات.
- حين يكون التغير في خوارزمية تُختار وقت التشغيل لا في نوع الكائن. فتلك [الاستراتيجية](../الاستراتيجية/).
- حين يعتمد التغير على الحالة الداخلية المتغيرة للكائن لا على نوعه. فتلك [الحالة](../الحالة/).
- حين تكون «الأنواع» بيانات فقط بلا فروق في السلوك، مثل الفئات المستخدمة للتقارير. استخدم حقلًا، لا تسلسل أصناف.
- حين ستحتاج الأصناف الفرعية إلى رفض عمليات موروثة (برمي «غير مدعوم»). فذلك يكسر [مبدأ استبدال ليسكوف](../مبدأ-استبدال-ليسكوف/) ويشير إلى أن الواجهة المشتركة خاطئة.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يزيل اختبارات النوع المكررة؛ ويعيش سلوك كل متغير في صنف واحد | إضافة عملية جديدة تعني تحرير كل متغير |
| تُضاف متغيرات جديدة دون تغيير العملاء | يتوزع منطق عملية واحدة عبر عدة ملفات |
| تعيش البيانات الخاصة بكل متغير على متغيرها فقط | تصبح تسلسلات الوراثة العميقة جامدة؛ ففضّل الواجهات والتركيب |
| يفرض المترجم أن يطبّق كل متغير كل عملية | قد يصعب إيجاد السلوك: «اذهب إلى التعريف» يحط على الواجهة |
| ملاءمة طبيعية للإضافات والمحوّلات إلى الأنظمة الخارجية | قد تمتص المتغيرات تبعيات (خدمات، وعملاء) ينبغي ألا تعرفها |

التوتر المحوري هو مشكلة التعبير. ينظّم تعدد الأشكال الشيفرة حسب المتغير: كل ما يخص بطاقات الهدايا في `GiftCardLine`. وتنظّم الشروط والاتحادات الشيفرة حسب العملية: كل ما يخص الوزن في `weightGrams`. ولا أحدهما أفضل في كل حال. اختر تعدد الأشكال حين تكون مجموعة الأنواع مفتوحة أو نامية وكل نوع غني؛ واختر الاتحادات حين تكون المجموعة مغلقة والعمليات تظل تُضاف.

## ملاحظات التنفيذ

- **فضّل الواجهات على الأصناف الأساسية.** تقيّد الواجهة السلوك دون مشاركة التطبيق، فتبقى المتغيرات مستقلة. ولا تستخدم صنفًا مجردًا إلا لشيفرة مشتركة حقيقية.
- **مرّر الخدمات، لا تخزّنها.** في المثال، تتلقى `fulfill` الكائن `FulfillmentServices` بدلًا من أن يحمل كل بند عميل مستودع. وهذا يُبقي كائنات المجال خالية من البنية التحتية وسهلة البناء.
- **أنشئ المتغيرات في مكان واحد.** في مكان ما، يجب أن تتحول البيانات الخام (صف قاعدة بيانات، أو حمولة JSON) إلى الصنف الصحيح. أبقِ ذلك الربط في مصنع واحد حتى يكون اختبار النوع الوحيد المتبقي.
- **تجنّب طرق «لا ينطبق».** إن أعاد نصف المتغيرات `0` أو `false` لعملية، فاسأل هل تنتمي إلى الواجهة المشتركة أم إلى واجهة أضيق، وفق [مبدأ فصل الواجهات](../مبدأ-فصل-الواجهات/).
- **لا تفرط في التعميم.** يحذّر لارمان من «التحصين للمستقبل» بتعدد الأشكال لتغير تخميني. أدخله حين يكون التغير حقيقيًا أو مرجحًا بوضوح.
- **صِل إليه بإعادة الهيكلة.** [استبدال الشرط بتعدد الأشكال](../استبدال-الشرط-بتعدد-الأشكال/) هو الطريق الآمن خطوة بخطوة من switch على النوع إلى هذا التصميم.

## استخدامات معروفة

- مكتبات المجموعات: واجهة `List` في Java مع `ArrayList` و`LinkedList`، حيث يستدعي العملاء `get` و`add` دون معرفة التمثيل.
- تسلسل `Node` في نموذج كائنات المستند، حيث تتشارك العناصر، والعقد النصية، والتعليقات عمليات مثل `cloneNode`.
- مشغّلات قواعد البيانات خلف واجهات قياسية مثل Java Database Connectivity (JDBC)، حيث يطبّق كل مورّد عمليات `Connection` و`Statement` نفسها.
- دراسة حالة نقاط البيع للارمان، التي تخفي عدة حاسبات ضرائب من أطراف ثالثة خلف واجهة محوّل واحدة.

## أنماط ذات صلة

- [الاستراتيجية](../الاستراتيجية/): تستخدم تعدد الأشكال لتبديل خوارزمية يختارها العميل؛ أما تعدد الأشكال في GRASP فيخص سلوكًا يتغير مع نوع الكائن نفسه.
- [الحالة](../الحالة/): يستخدم تعدد الأشكال لسلوك يتغير مع تغير حالة الكائن.
- [التغيرات المحمية](../التغيرات-المحمية/): الهدف الأوسع؛ والواجهة متعددة الأشكال الطريقة الأكثر شيوعًا لحماية العملاء من التغير.
- [استبدال الشرط بتعدد الأشكال](../استبدال-الشرط-بتعدد-الأشكال/): إعادة الهيكلة التي تُدخل هذا النمط.
- [التبديلات المتكررة](../التبديلات-المتكررة/): رائحة الشيفرة التي تستدعيه.
- [مبدأ المفتوح المغلق](../مبدأ-المفتوح-المغلق/): يُبقي تعدد الأشكال العملاء مغلقين للتعديل ومفتوحين لمتغيرات جديدة.
- [نوع البيانات الجبري](../نوع-البيانات-الجبري/): النظير الوظيفي، منظّم حسب العملية بدلًا من المتغير.
- [مبدأ استبدال ليسكوف](../مبدأ-استبدال-ليسكوف/): القاعدة التي يجب أن يتبعها كل متغير ليكون تعدد الأشكال آمنًا.

## المراجع وقراءات إضافية

- Craig Larman، *Applying UML and Patterns: An Introduction to Object-Oriented Analysis and Design and Iterative Development*، الطبعة الثالثة، Prentice Hall، 2004. مبدأ تعدد الأشكال في GRASP، مع مثال محوّل حاسبة الضرائب.
- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018. «Replace Conditional with Polymorphism» ورائحة Repeated Switches. <https://martinfowler.com/books/refactoring.html>
- Luca Cardelli وPeter Wegner، «On Understanding Types, Data Abstraction, and Polymorphism»، *ACM Computing Surveys*، المجلد 17، العدد 4، 1985. تصنيف كلاسيكي لأنواع تعدد الأشكال. <https://doi.org/10.1145/6041.6042>
- Erich Gamma وRichard Helm وRalph Johnson وJohn Vlissides، *Design Patterns: Elements of Reusable Object-Oriented Software*، Addison-Wesley، 1994. تبني الاستراتيجية والحالة والزائر على تعدد الأشكال.
- Bertrand Meyer، *Object-Oriented Software Construction*، الطبعة الثانية، Prentice Hall، 1997. الربط الديناميكي ومبدأ المفتوح المغلق.
- Barbara Liskov وJeannette Wing، «A Behavioral Notion of Subtyping»، *ACM Transactions on Programming Languages and Systems*، 1994.
- دليل TypeScript، «Narrowing»، الذي يتناول الاتحادات المميَّزة وفحص الشمول بـ`never`. <https://www.typescriptlang.org/docs/handbook/2/narrowing.html>
- ويكيبيديا، «Polymorphism (computer science)». <https://en.wikipedia.org/wiki/Polymorphism_(computer_science)>
- ويكيبيديا، «GRASP (object-oriented design)». <https://en.wikipedia.org/wiki/GRASP_(object-oriented_design)>
