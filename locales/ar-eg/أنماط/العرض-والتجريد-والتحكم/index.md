---
title: العرض والتجريد والتحكم
slug: العرض-والتجريد-والتحكم
category: architecture
kind: pattern
summary: ابنِ نظامًا تفاعليًا شجرةً من الوكلاء المتعاونين، لكلٍّ منهم عرضه وتجريده وتحكمه، حيث لا يتحدث بعضها إلى بعض إلا مكوّنات التحكم.
aliases:
  - العرض والتجريد والتحكم
  - وكلاء PAC
  - PAC
  - Presentation-Abstraction-Control
  - PAC agents
tags:
  - posa
  - user-interface
  - interactive-systems
  - hierarchy
related:
  - النموذج-والعرض-والمتحكم
  - النموذج-والعرض-والمقدِّم
  - نموذج-العرض-التقديمي
  - الوسيط
  - المركّب
  - الواجهات-الأمامية-المصغرة
  - فصل-الاهتمامات
  - المعمارية-الطبقية
---
# العرض والتجريد والتحكم

## ملخص

ينظّم نمط العرض والتجريد والتحكم (PAC) تطبيقًا تفاعليًا تسلسلًا هرميًا من الوكلاء. يملك كل وكيل شريحة صغيرة من الوظائف ويقسمها ثلاثة أقسام: عرض يُظهر الأشياء ويستقبل المدخلات، وتجريد يحمل البيانات والقواعد، وتحكم يصل الاثنين ويتحدث إلى الوكلاء فوقه وتحته. ولا يمد الوكلاء أيديهم أبدًا إلى عرض غيرهم أو تجريده؛ وكل التعاون يتدفق عبر مكوّنات التحكم.

## أسماء أخرى

PAC، ووكلاء PAC. ويصل أسلوب النموذج والعرض والمتحكم الهرمي (HMVC)، الموصوف لاحقًا لتطبيقات Java، إلى شكل مشابه جدًا.

## الغرض

تقسيم نظام تفاعلي كبير إلى وكلاء شبه مستقلين يعالج كلٌّ منهم شاغلًا واحدًا من تفاعل المستخدم، حتى يمكن تطوير الوكلاء، وتغييرهم، واستبدالهم دون أن يزعج بعضهم بعضًا، وحتى يكون للتنسيق بينهم موطن صريح واحد.

## المشكلة

تخيّل لوحة العمليات لشركة تشغّل أربعة مستودعات توزيع. تعرض اللوحة لوحة مخزون منخفض لكل مستودع، وطابور طلبات معلقة لكل مستودع، وملخصًا على مستوى الشركة في الأعلى، وزر إعادة طلب يستدعي نظام المشتريات. وتصل مستويات المخزون تيارًا من الأحداث من الخلفية.

كُتبت النسخة الأولى ثلاثيًا واحدًا كبيرًا من [النموذج والعرض والمتحكم](../النموذج-والعرض-والمتحكم/): نموذج واحد ببيانات كل مستودع، ومتحكم واحد، وعروض كثيرة. ونجحت لمستودع واحد. ومع أربعة، صار النموذج خليطًا من الخرائط مفهرسة بمعرّف المستودع، واشترك كل عرض في كل تغيير وصفّى ما لا يحتاجه، ونما في المتحكم `switch` على كل نوع حدث. وحين أراد الفريق إضافة لوحة مرتجعات لمستودع واحد فقط، اضطروا إلى لمس النموذج المشترك، والمتحكم المشترك، وثلاثة عروض. ولم يستطع أحد أن يقول أي جزء من الشيفرة يملك «المستودع B».

المشكلة أن الواجهة ليست شيئًا واحدًا. إنها مجموعة من الأجزاء المتعاونة على مستويات مختلفة: الشركة، والمستودع، واللوحة. ولكل مستوى بياناته، وعرضه، وقواعده لتمرير المعلومات صعودًا ونزولًا. ولا يستطيع ثلاثي مسطح واحد التعبير عن ذلك.

## السياق والقوى المؤثرة

- **تُبنى الأنظمة التفاعلية من أجزاء شبه مستقلة كثيرة.** لكل جزء حالته وعرضه، ومع ذلك بعض البيانات والقرارات مشتركة.
- **الأجزاء تتغير بمعدلات مختلفة.** ينبغي ألا تفرض لوحة جديدة تعديلات على نموذج البيانات الأساسي أو على لوحات لا علاقة لها.
- **التنسيق يحتاج إلى موطن.** حين يجب أن تُحدّث إعادة طلب في لوحة الملخص في الأعلى، يجب أن يوجّه شيء ما تلك الرسالة.
- **المستويات المختلفة تحتاج إلى عروض مختلفة للبيانات نفسها.** يريد ملخص الشركة الإجماليات؛ وتريد لوحة المستودع البنود.
- **مجموعة أدوات واجهة المستخدم تتغير أكثر من المجال.** ينبغي أن تكون شيفرة العرض قابلة للاستبدال دون لمس معالجة البيانات.
- **البنية المفرطة مكلفة.** تقسيم كل عنصر واجهة إلى ثلاثة كائنات وبروتوكول رسائل قد يدفن ميزة صغيرة تحت الطقوس.

## الحل

نمذِج التطبيق شجرةً من وكلاء PAC. لكل وكيل ثلاثة مكوّنات:

- **العرض**: السلوك المرئي للوكيل. يرسم المخرجات ويستقبل مدخلات المستخدم، ولا يعرف شيئًا عن الوكلاء الآخرين.
- **التجريد**: نموذج بيانات الوكيل والعمليات عليه. ولا يعرف شيئًا عن العرض.
- **التحكم**: المكوّن الوحيد الذي يتحدث إلى الآخرَين، والوحيد الذي يتحدث إلى الوكلاء الآخرين. يترجم بين بيانات التجريد وصيغة العرض، ويرسل الرسائل إلى أبيه وأبنائه ويستقبلها منهم.

ينقسم الوكلاء إلى ثلاثة أدوار، وفق الوصف في *Pattern-Oriented Software Architecture, Volume 1* (POSA1):

- **وكيل المستوى الأعلى**: يملك نموذج البيانات العام والوظائف الأساسية. وعرضه كثيرًا ما يكون رقيقًا أو غائبًا.
- **وكلاء المستوى الوسيط**: يجمعون الوكلاء الأدنى وينسقونهم، وكثيرًا ما يمثلون تركيبة من العروض أو نظامًا فرعيًا.
- **وكلاء المستوى الأدنى**: مفاهيم مكتفية ذاتيًا يعمل عليها المستخدم مباشرة، مثل لوحة، أو مخطط، أو محرر.

لا تتدفق المعلومات إلا على طول الشجرة عبر مكوّنات التحكم. فوكيل المستوى الأدنى الذي يحتاج إلى بيانات عامة يسأل تحكم أبيه، الذي قد يمرر الطلب صعودًا. ويُبث التغيير في الأعلى نزولًا، ويقرر كل تحكم هل يهتم تجريده به. وهذه فكرة [الوسيط](../الوسيط/) مطبقة تكراريًا، وهي شكل قوي من [فصل الاهتمامات](https://en.wikipedia.org/wiki/Separation_of_concerns).

## البنية

```mermaid
flowchart TD
    subgraph Top["Top-level agent: console"]
        TC[Control] --- TA[Abstraction: backend client]
        TC --- TP[Presentation: summary bar]
    end
    subgraph WA["Intermediate agent: warehouse A"]
        WC[Control] --- WAbs[Abstraction: warehouse state]
    end
    subgraph LS["Bottom agent: low-stock panel"]
        LC[Control] --- LA[Abstraction]
        LC --- LP[Presentation]
    end
    subgraph OQ["Bottom agent: order queue"]
        OC[Control] --- OA[Abstraction]
        OC --- OP[Presentation]
    end
    TC <--> WC
    WC <--> LC
    WC <--> OC
```

كل سهم بين الوكلاء يصل مكوّنات التحكم. يستقبل الوكيل الأعلى أحداث الخلفية ويبثها نزولًا. ويصفّيها وكيل المستودع إلى مستودعه ويمررها. ويحدّث كل وكيل أدنى تجريده ويطلب من عرضه إعادة الرسم. وحين ينقر المستخدم «إعادة الطلب» في لوحة، ينتقل الطلب صعودًا عبر تحكم المستودع إلى التحكم الأعلى، الذي يملك الاتصال بنظام المشتريات.

## مثال

يبني المثال لوحة المستودعات دون إطار واجهة مستخدم. تقوم واجهة `Display` مقام أي شيء يرسم المخرجات، فيعمل الوكلاء أنفسهم في متصفح، أو طرفية، أو اختبار.

```typescript
type AgentMessage =
  | { type: "inventory-changed"; warehouseId: string; sku: string; onHand: number }
  | { type: "order-queued"; warehouseId: string; orderId: string }
  | { type: "order-shipped"; warehouseId: string; orderId: string }
  | { type: "reorder-requested"; warehouseId: string; sku: string };

interface Display {
  render(region: string, lines: string[]): void;
}

// The base class is the "control" plumbing every agent shares.
abstract class PacAgent {
  private parent?: PacAgent;
  private readonly children: PacAgent[] = [];

  addChild(child: PacAgent): this {
    child.parent = this;
    this.children.push(child);
    return this;
  }

  protected sendUp(message: AgentMessage): void {
    this.parent?.onChildMessage(message);
  }

  protected sendDown(message: AgentMessage): void {
    for (const child of this.children) child.onParentMessage(message);
  }

  onChildMessage(message: AgentMessage): void {
    this.sendUp(message); // default: let the parent decide
  }

  onParentMessage(message: AgentMessage): void {
    this.sendDown(message); // default: pass through to children
  }
}

// Bottom-level agent: low-stock panel.
class LowStockAbstraction {
  private readonly levels = new Map<string, number>();
  constructor(private readonly threshold: number) {}

  update(sku: string, onHand: number): void {
    this.levels.set(sku, onHand);
  }

  lowItems(): Array<[sku: string, onHand: number]> {
    return [...this.levels].filter(([, n]) => n < this.threshold).sort((a, b) => a[1] - b[1]);
  }
}

class LowStockPresentation {
  constructor(private readonly display: Display, private readonly region: string) {}

  show(items: Array<[string, number]>): void {
    const lines = items.length === 0 ? ["All stock healthy"] : items.map(([sku, n]) => `${sku}: ${n} left [reorder]`);
    this.display.render(this.region, lines);
  }
}

class LowStockAgent extends PacAgent {
  private readonly abstraction = new LowStockAbstraction(10);
  private readonly presentation: LowStockPresentation;

  constructor(private readonly warehouseId: string, display: Display) {
    super();
    this.presentation = new LowStockPresentation(display, `low-stock:${warehouseId}`);
  }

  override onParentMessage(message: AgentMessage): void {
    if (message.type !== "inventory-changed") return;
    this.abstraction.update(message.sku, message.onHand);
    this.presentation.show(this.abstraction.lowItems());
  }

  // Wired to the "[reorder]" button by the UI layer.
  reorderClicked(sku: string): void {
    this.sendUp({ type: "reorder-requested", warehouseId: this.warehouseId, sku });
  }
}

// Bottom-level agent: pending order queue.
class OrderQueueAgent extends PacAgent {
  private readonly pending = new Set<string>();

  constructor(private readonly warehouseId: string, private readonly display: Display) {
    super();
  }

  override onParentMessage(message: AgentMessage): void {
    if (message.type === "order-queued") this.pending.add(message.orderId);
    else if (message.type === "order-shipped") this.pending.delete(message.orderId);
    else return;
    this.display.render(`orders:${this.warehouseId}`, [`${this.pending.size} orders waiting`]);
  }
}

// Intermediate agent: one per warehouse, filters traffic for its subtree.
class WarehouseAgent extends PacAgent {
  constructor(readonly warehouseId: string) {
    super();
  }

  override onParentMessage(message: AgentMessage): void {
    if (message.warehouseId === this.warehouseId) this.sendDown(message);
  }
}

// Top-level agent: owns the connection to the backend.
interface PurchasingClient {
  createReorder(warehouseId: string, sku: string): Promise<{ purchaseOrderId: string }>;
}

class ConsoleAgent extends PacAgent {
  private readonly reorders: string[] = [];

  constructor(private readonly purchasing: PurchasingClient, private readonly display: Display) {
    super();
  }

  // Entry point for the backend event stream.
  receiveBackendEvent(message: AgentMessage): void {
    this.sendDown(message);
  }

  override onChildMessage(message: AgentMessage): void {
    if (message.type !== "reorder-requested") return;
    void this.purchasing.createReorder(message.warehouseId, message.sku).then(({ purchaseOrderId }) => {
      this.reorders.push(`${purchaseOrderId} (${message.warehouseId}/${message.sku})`);
      this.display.render("summary", [`Open reorders: ${this.reorders.length}`, ...this.reorders]);
    });
  }
}
```

توصيل الشجرة وتغذيتها بالأحداث يبدو هكذا:

```typescript
const display: Display = { render: (region, lines) => console.log(`[${region}]`, lines.join(" | ")) };
const purchasing: PurchasingClient = {
  createReorder: async (warehouseId, sku) => ({ purchaseOrderId: `PO-${warehouseId}-${sku}-${Date.now()}` }),
};

const consoleAgent = new ConsoleAgent(purchasing, display);
const lowStockA = new LowStockAgent("A", display);

consoleAgent
  .addChild(new WarehouseAgent("A").addChild(lowStockA).addChild(new OrderQueueAgent("A", display)))
  .addChild(new WarehouseAgent("B").addChild(new LowStockAgent("B", display)).addChild(new OrderQueueAgent("B", display)));

consoleAgent.receiveBackendEvent({ type: "inventory-changed", warehouseId: "A", sku: "MUG-RED", onHand: 4 });
consoleAgent.receiveBackendEvent({ type: "order-queued", warehouseId: "B", orderId: "ord_1042" });
lowStockA.reorderClicked("MUG-RED");
```

صارت إضافة لوحة مرتجعات إلى المستودع A وكيل مستوى أدنى جديدًا واحدًا واستدعاء `addChild` واحدًا. ولا تتغير اللوحة العامة، ولا المستودع الآخر، ولا اللوحات الأخرى.

## متى تستخدمه

- حين تتفكك الواجهة طبيعيًا إلى تسلسل هرمي: مساحة عمل، ومستند، ولوحة؛ أو شركة، وإقليم، وموقع.
- حين يبني أجزاء مختلفة من الواجهة أشخاص أو فرق مختلفة وتحتاج إلى حدود فاصلة واضحة.
- حين تتشارك عدة أجزاء البيانات، وتحتاج إلى مكان صريح تحدث فيه تلك المشاركة والتنسيق.
- حين تتوقع إضافة ميزات كاملة من الواجهة، أو إزالتها، أو استبدالها كثيرًا.
- حين قد تعمل أجزاء من النظام في عمليات مختلفة أو على آلات مختلفة، وتريد أن يكون حد الرسائل موجودًا مسبقًا.

## متى لا تستخدمه

- حين تكون الواجهة بضعة نماذج إدخال فوق نموذج بيانات واحد. فثلاثي واحد من [النموذج والعرض والمتحكم](../النموذج-والعرض-والمتحكم/) أو [النموذج والعرض والمقدِّم](../النموذج-والعرض-والمقدِّم/) أبسط.
- حين يمنحك إطار واجهة المستخدم لديك مسبقًا شجرة مكوّنات بتدفق بيانات واضح (مثلًا، معمارية تدفق بيانات أحادي الاتجاه بمخزن مركزي). فوضع PAC فوقها يضاعف السباكة.
- حين يهم زمن الاستجابة بين الأجزاء وستحتاج الرسائل إلى القفز عبر عدة مستويات لكل ضغطة مفتاح.
- حين لا يستطيع الفريق الاتفاق على مفردات الرسائل. فدونها، ينتهي الوكلاء إلى الالتفاف حول مكوّنات تحكمهم وتتحلل البنية.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| ملكية واضحة: كل وكيل يملك شريحته من البيانات والعرض | الكائنات الصغيرة الكثيرة وبروتوكول الرسائل تضيف طقوسًا |
| يمكن إضافة الوكلاء أو استبدالهم دون تحرير الأشقاء | الرسائل التي تعبر عدة مستويات أصعب تتبعًا وتصحيحًا |
| لمنطق التنسيق موطن صريح في مكوّنات التحكم | قد تتحول مكوّنات التحكم الوسيطة إلى لوحات تحويل توجيه |
| العرض والتجريد مستقلان، فيمكن تغيير مجموعات الأدوات | قد يعاني الأداء حين تنتقل رسائل كثيرة صعودًا ونزولًا |
| يتوافق جيدًا مع الواجهات الموزعة أو متعددة الفرق | اختيار الحبيبية الصحيحة للوكلاء صعب الإصابة من المرة الأولى |

التوتر المحوري بين الاستقلال وعدم المباشرة. فكل وكيل تفصله أسهل تغييرًا وحده، وكل وكيل تفصله يضيف قفزة أخرى تنتقلها المعلومات. احسمه بجعل الوكلاء يقابلون مفاهيم يعرفها المستخدمون (مستودع، لوحة) لا عناصر واجهة منفردة، وبإبقاء الشجرة ضحلة.

## ملاحظات التنفيذ

- **عرّف مفردات الرسائل أولًا.** يتيح اتحاد مميَّز، كما في المثال، للمترجم فحص كل معالج.
- **أبقِ مكوّنات التحكم رقيقة.** التحكم يترجم ويوجّه. وقواعد العمل تنتمي إلى التجريد؛ والتنسيق ينتمي إلى العرض.
- **لا تدع الوكلاء يحملون مراجع إلى دواخل بعضهم.** إن احتاجت لوحة إلى بيانات لوحة أخرى، يمر الطلب عبر الأب المشترك.
- **فكّر في المراسلة غير المتزامنة** بين الوكلاء الذين قد يصبحون بعيدين لاحقًا، حتى لا تفترض الشيفرة ردًا فوريًا.
- **اختبر الوكلاء بمعزل.** غذِّ وكيل مستوى أدنى بالرسائل وأكّد على `Display` زائف؛ وغذِّ الوكيل الأعلى رسالة ابن وأكّد على عميل خلفية زائف.
- **قارن مع MVC بعناية.** في MVC، يراقب العرض النموذج عادةً مباشرة. وفي PAC، لا يتحدث العرض والتجريد أبدًا؛ فالتحكم يجلس بينهما، ما يجعل PAC أقرب إلى [النموذج والعرض والمقدِّم](../النموذج-والعرض-والمقدِّم/) مطبقًا شجرةً.

## استخدامات معروفة

- قدّمت جويل كوتاز PAC عام 1987 نموذجًا لتصميم الحوار في الأنظمة التفاعلية، وشكّل أعمالًا لاحقة في التفاعل بين الإنسان والحاسوب.
- جمع PAC-Amodeus، من لورانس نيغاي وجويل كوتاز، وكلاء PAC مع نموذج Arch لبناء أنظمة تفاعلية متعددة الوسائط.
- يستخدم نهج النموذج والعرض والمتحكم الهرمي (HMVC)، المنشور في JavaWorld عام 2000 والذي تبنته لاحقًا بعض أطر عمل PHP، شجرة من الثلاثيات التي تملكها المتحكمات تشبه PAC كثيرًا.

## أنماط ذات صلة

- [النموذج والعرض والمتحكم](../النموذج-والعرض-والمتحكم/): السلف المسطح ثلاثي الأجزاء؛ يستبدل PAC مراقبة العرض للنموذج المباشرة بتحكم وسيط ويضيف التسلسل الهرمي.
- [النموذج والعرض والمقدِّم](../النموذج-والعرض-والمقدِّم/): يشبه وكيل PAC واحد ثلاثي MVP كثيرًا، مع المقدِّم في دور التحكم.
- [نموذج العرض التقديمي](../نموذج-العرض-التقديمي/): طريقة لبناء التجريد لحالة عرض وكيل واحد.
- [الوسيط](../الوسيط/): يتوسط كل تحكم بين عرضه، وتجريده، والوكلاء المجاورين.
- [المركّب](../المركّب/): شجرة الوكلاء مركّب تنتشر فيه الرسائل عبر البنية.
- [الواجهات الأمامية المصغرة](../الواجهات-الأمامية-المصغرة/): طريقة حديثة موجهة للفرق لتقسيم الواجهة إلى أجزاء مستقلة، وكثيرًا ما تؤدي فيها صدفة دور المستوى الأعلى.
- [المعمارية الطبقية](../المعمارية-الطبقية/): الطريقة الأخرى في POSA1 لفصل الاهتمامات، بالتقطيع حسب المستوى التقني لا حسب المفهوم التفاعلي.

## المراجع وقراءات إضافية

- Frank Buschmann وRegine Meunier وHans Rohnert وPeter Sommerlad وMichael Stal، *Pattern-Oriented Software Architecture, Volume 1: A System of Patterns*، Wiley، 1996. يصف فصل الأنظمة التفاعلية PAC بجانب MVC. <https://www.wiley.com/en-us/Pattern+Oriented+Software+Architecture+Volume+1%3A+A+System+of+Patterns-p-9780471958697>
- Joëlle Coutaz، «PAC, an Object Oriented Model for Dialog Design»، في *Human-Computer Interaction: INTERACT '87*، North-Holland، 1987.
- Laurence Nigay وJoëlle Coutaz، «Building User Interfaces: Organizing Software Agents»، وقائع مؤتمر ESPRIT '91، 1991.
- Jason Cai وRanjit Kapila وGaurav Pal، «HMVC: The layered pattern for developing strong client tiers»، JavaWorld، 2000.
- ويكيبيديا، «Presentation–abstraction–control». <https://en.wikipedia.org/wiki/Presentation%E2%80%93abstraction%E2%80%93control>
- ويكيبيديا، «Hierarchical model–view–controller». <https://en.wikipedia.org/wiki/Hierarchical_model%E2%80%93view%E2%80%93controller>
- ويكيبيديا، «Pattern-Oriented Software Architecture». <https://en.wikipedia.org/wiki/Pattern-Oriented_Software_Architecture>
