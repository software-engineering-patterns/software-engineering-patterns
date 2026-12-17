---
title: الأمر
slug: الأمر
category: object-oriented-design
kind: pattern
summary: حوّل الطلب إلى كائن يحمل كل ما يلزم لتنفيذه، حتى تضعه في طابور أو تسجّله أو تعيد محاولته أو تتراجع عنه كأي قطعة بيانات أخرى.
aliases:
  - الأمر
  - الإجراء
  - المعاملة
  - Command
  - Action
  - Transaction
tags:
  - gof
  - behavioral
  - undo
  - decoupling
related:
  - التذكار
  - المركّب
  - سلسلة-المسؤولية
  - الاستراتيجية
  - رسالة-الأمر
  - فصل-مسؤولية-الأوامر-والاستعلامات
  - استبدال-الدالة-بأمر
  - مصادر-الأحداث
---
# الأمر

## ملخص

يغلّف الأمر طلبًا، مثل «انقل 12 وحدة من SKU A-100 من الممر 3 إلى الممر 7»، في كائن ذي واجهة موحدة، عادةً `execute()` وكثيرًا `undo()`. لا تحمل الشيفرة التي تُطلق الطلب (زر، أو مجدول، أو مستهلك رسائل) إلا تلك الواجهة، وتعيش الشيفرة التي تعرف كيف تنفّذه داخل الأمر. ولأن الطلب صار قيمة، يمكنك تخزينه، وتمريره، ووضعه في طابور، وكتابته في سجل، وإعادة تشغيله، أو عكسه.

## أسماء أخرى

الإجراء (Action) والمعاملة (Transaction)، وكلاهما مذكور في كتاب [Design Patterns](https://en.wikipedia.org/wiki/Design_Patterns). وتستخدم مجموعات أدوات كثيرة لواجهات المستخدم اسم «action» للأوامر المربوطة بالقوائم والأزرار. والمهمة (job) والعمل (task) هما الاسمان المعتادان حين تمر الأوامر عبر [طابور مهام](https://en.wikipedia.org/wiki/Job_queue) في الخلفية.

## الغرض

تغليف الطلب في كائن، ما يتيح لك تزويد العملاء بطلبات مختلفة، ووضع الطلبات في طابور أو تسجيلها، ودعم العمليات القابلة للتراجع. هذا غرض GoF حرفيًا تقريبًا، وكل من بنوده الثلاثة يسمّي سببًا مستقلًا لاستخدام النمط.

## المشكلة

خذ أداة المكتب الخلفي التي يستخدمها فريق مستودع لتصحيح المخزون. يستلم الموظفون المنصات النقالة، وينقلون البضاعة بين المواقع، ويشطبون البضائع التالفة. كل إجراء بضعة أسطر تستدعي نموذج المخزون، وربطتها النسخة الأولى مباشرة بمعالجات أحداث الشاشة.

ثم تراكمت الطلبات:

- يخطئ الموظفون في إدخال الكميات، فيريدون **التراجع** و**الإعادة**، عدة خطوات إلى الوراء.
- يريد المدققون **سجلًا** لكل تعديل، بالترتيب، مع من أجراه ولماذا.
- قد ينتج جرد دوري مئتي تعديل ينبغي **تطبيقها دفعة واحدة**، والتراجع عنها معًا إذا فشل واحد منها.
- ينبغي **وضع** عمليات النقل الكبيرة **في طابور** وتشغيلها ليلًا بعملية عاملة، لا في جلسة المتصفح.
- يجب أن تكون عملية «النقل» نفسها قابلة للوصول من زر، واختصار لوحة مفاتيح، وماسح باركود، وسكربت استيراد.

مع وجود المنطق في معالجات الأحداث، كلٌّ من هذه إعادة كتابة منفصلة. يحتاج التراجع إلى تذكّر ما فعله كل معالج، ما يعني أن كل معالج ينمّي مسك دفاتره الخاص. ويتناثر سجل التدقيق عبر المعالجات ويخرج عن التزامن. ويتطلب الوضع في طابور أن تستدعي العملية العاملة شيفرة الشاشة، وهو ما لا تستطيعه. والمشكلة أن الطلب لا يوجد إلا استدعاءَ دالة يحدث ثم يزول؛ فلا شيء يمكن التمسك به.

## السياق والقوى المؤثرة

- **ينبغي أن يكون من يُطلق الإجراء ومن ينفّذه مستقلين.** لا ينبغي أن يعرف زر في شريط الأدوات شيئًا عن مواقع المخزون.
- **يجب أن تعيش الإجراءات بعد لحظة طلبها.** فهي توضع في طابور، وتُجدول، وتُعاد محاولتها، أو يُعاد تشغيلها بعد انهيار.
- **بعض الإجراءات يجب أن يكون قابلًا للعكس.** والعكس يحتاج إلى المعلومات التي كانت صحيحة حين نُفذ الإجراء.
- **الإجراءات تتركب.** ينبغي أن تتصرف دفعة من التعديلات كإجراء واحد.
- **التوحيد يساعد البنية التحتية.** التسجيل والمقاييس وفحوص الصلاحيات وإعادة المحاولة أسهل حين يكون لكل إجراء الشكل نفسه.
- **للمراسم كلفة.** صنف لكل إجراء شيفرة كثيرة حين يكفي استدعاء دالة بسيط.

## الحل

عرّف واجهة بطريقة `execute` (و`undo` حين تحتاج إلى العكس). ولكل نوع من الطلبات، اكتب صنف أمر ملموسًا يلتقط مُنشئه المستقبِل (الكائن الذي يؤدي العمل الحقيقي) والمعاملات. تستدعي `execute` المستقبِل؛ وتستدعيه `undo` بالعكس، مستخدمة حالة التُقطت عند الإنشاء أو أثناء التنفيذ. والشيفرة التي تُطلق الإجراءات تحمل أوامر، لا مستقبِلين.

المشاركون هم:

- **الأمر**: الواجهة، مثل `InventoryCommand` مع `execute()` و`undo()` ووصف.
- **الأمر الملموس**: يربط مستقبِلًا بإجراء ووسائطه، مثل `TransferStock`.
- **المستقبِل**: كائن المجال الذي يعرف كيف يؤدي العمل، مثل `Inventory`.
- **المُستدعي**: يطلب من الأمر أن يعمل وقد يحتفظ به لاحقًا، مثل `CommandHistory` الذي يدعم التراجع والإعادة، أو عامل طابور.
- **العميل**: ينشئ الأوامر الملموسة ويسلّمها إلى مُستدعٍ.

الأمر قريب من [استدعاء الرد](https://en.wikipedia.org/wiki/Callback_(computer_programming)) مع بنية إضافية. وفي لغة تعامل الدوال كقيم من الدرجة الأولى، يمكن لـ[الإغلاق](../الإغلاق/) أن تؤدي دور أمر بسيط. ويستحق النمط مكانه حين يحتاج الطلب إلى أكثر من «استدعني لاحقًا»: اسم، أو معكوس، أو شكل متسلسل، أو مكان في سجل.

## البنية

```mermaid
classDiagram
    class Client
    class CommandHistory {
        -done: InventoryCommand[]
        -undone: InventoryCommand[]
        +run(command)
        +undo() boolean
        +redo() boolean
    }
    class InventoryCommand {
        <<interface>>
        +description: string
        +execute()
        +undo()
    }
    class ReceiveStock
    class TransferStock
    class MacroCommand {
        -steps: InventoryCommand[]
    }
    class Inventory {
        +quantity(sku, location) number
        +adjust(sku, location, delta)
    }
    Client ..> ReceiveStock : creates
    Client ..> TransferStock : creates
    Client --> CommandHistory : submits
    CommandHistory o--> InventoryCommand
    InventoryCommand <|.. ReceiveStock
    InventoryCommand <|.. TransferStock
    InventoryCommand <|.. MacroCommand
    MacroCommand o--> InventoryCommand : steps
    ReceiveStock --> Inventory : receiver
    TransferStock --> Inventory : receiver
```

ينشئ العميل أوامر مربوطة بالمستقبِل `Inventory` ويعطيها للمُستدعي `CommandHistory`. يشغّل المُستدعي كل أمر ويحتفظ به في مكدس التراجع، دون أن يعرف ما يفعله الأمر. و`MacroCommand` [المركّب](../المركّب/) من الأوامر، فيُتراجع عن الدفعة في خطوة واحدة.

## مثال

المستقبِل شيفرة مجال عادية. ولا يعرف بوجود الأوامر:

```typescript
type Sku = string;
type Location = string;

class Inventory {
  private readonly onHand = new Map<string, number>();

  quantity(sku: Sku, location: Location): number {
    return this.onHand.get(`${sku}@${location}`) ?? 0;
  }

  adjust(sku: Sku, location: Location, delta: number): void {
    const next = this.quantity(sku, location) + delta;
    if (next < 0) throw new Error(`insufficient stock for ${sku} at ${location}`);
    this.onHand.set(`${sku}@${location}`, next);
  }
}
```

تلتقط الأوامر المستقبِل ووسائطها، وتعرف كيف تعكس نفسها:

```typescript
interface InventoryCommand {
  readonly description: string;
  execute(): void;
  undo(): void;
}

class ReceiveStock implements InventoryCommand {
  constructor(
    private readonly inventory: Inventory,
    private readonly sku: Sku,
    private readonly location: Location,
    private readonly quantity: number,
  ) {}

  get description(): string {
    return `Receive ${this.quantity} x ${this.sku} at ${this.location}`;
  }
  execute(): void { this.inventory.adjust(this.sku, this.location, this.quantity); }
  undo(): void { this.inventory.adjust(this.sku, this.location, -this.quantity); }
}

class TransferStock implements InventoryCommand {
  constructor(
    private readonly inventory: Inventory,
    private readonly sku: Sku,
    private readonly from: Location,
    private readonly to: Location,
    private readonly quantity: number,
  ) {}

  get description(): string {
    return `Transfer ${this.quantity} x ${this.sku} from ${this.from} to ${this.to}`;
  }
  execute(): void {
    this.inventory.adjust(this.sku, this.from, -this.quantity);
    this.inventory.adjust(this.sku, this.to, this.quantity);
  }
  undo(): void {
    this.inventory.adjust(this.sku, this.to, -this.quantity);
    this.inventory.adjust(this.sku, this.from, this.quantity);
  }
}

class MacroCommand implements InventoryCommand {
  constructor(readonly description: string, private readonly steps: readonly InventoryCommand[]) {}

  execute(): void {
    const done: InventoryCommand[] = [];
    try {
      for (const step of this.steps) {
        step.execute();
        done.push(step);
      }
    } catch (error) {
      for (const step of done.reverse()) step.undo(); // all or nothing
      throw error;
    }
  }

  undo(): void {
    for (const step of [...this.steps].reverse()) step.undo();
  }
}
```

يملك المُستدعي السجل ومسار التدقيق. ويعامل كل أمر بالطريقة نفسها:

```typescript
class CommandHistory {
  private readonly done: InventoryCommand[] = [];
  private readonly undone: InventoryCommand[] = [];

  constructor(private readonly audit: (entry: string) => void) {}

  run(command: InventoryCommand): void {
    command.execute();
    this.done.push(command);
    this.undone.length = 0; // a new action invalidates the redo stack
    this.audit(`do: ${command.description}`);
  }

  undo(): boolean {
    const command = this.done.pop();
    if (!command) return false;
    command.undo();
    this.undone.push(command);
    this.audit(`undo: ${command.description}`);
    return true;
  }

  redo(): boolean {
    const command = this.undone.pop();
    if (!command) return false;
    command.execute();
    this.done.push(command);
    this.audit(`redo: ${command.description}`);
    return true;
  }
}
```

يُقرأ الاستخدام كنص لما فعله موظف المستودع:

```typescript
const inventory = new Inventory();
const history = new CommandHistory((entry) => console.log(new Date().toISOString(), entry));

history.run(new ReceiveStock(inventory, "A-100", "dock", 40));
history.run(new TransferStock(inventory, "A-100", "dock", "aisle-3", 12));
inventory.quantity("A-100", "aisle-3"); // 12

history.undo(); // the transfer is reversed
inventory.quantity("A-100", "dock");    // 40

history.run(new MacroCommand("Cycle count 2026-12-01", [
  new TransferStock(inventory, "A-100", "dock", "aisle-3", 10),
  new TransferStock(inventory, "A-100", "dock", "aisle-7", 10),
]));
history.undo(); // both transfers reversed in one step
```

لوضع أمر في طابور لعملية عاملة، لا يمكنك إرسال نسخة صنف بمرجع حي إلى `Inventory`. بل أرسل شكل بيانات بسيطًا للأمر وأعد بناءه في الطرف الآخر. ويُبقي الاتحاد المميَّز الطرفين صادقين:

```typescript
type InventoryCommandData =
  | { type: "receive"; sku: Sku; location: Location; quantity: number }
  | { type: "transfer"; sku: Sku; from: Location; to: Location; quantity: number };

function hydrate(data: InventoryCommandData, inventory: Inventory): InventoryCommand {
  switch (data.type) {
    case "receive":
      return new ReceiveStock(inventory, data.sku, data.location, data.quantity);
    case "transfer":
      return new TransferStock(inventory, data.sku, data.from, data.to, data.quantity);
  }
}

// Producer: JSON.stringify({ type: "transfer", sku: "A-100", from: "dock", to: "aisle-9", quantity: 300 })
// Worker:   history.run(hydrate(JSON.parse(body) as InventoryCommandData, inventory));
```

حين لا يحتاج الأمر إلى تراجع ولا اسم ولا تسلسل، تكفي دالة. فـ`setTimeout(() => sendReminder(orderId), 60_000)` هو نمط الأمر في أصغر أشكاله.

## متى تستخدمه

- حين تحتاج إلى التراجع والإعادة، وتستطيع الإجراءات وصف معكوسها بنفسها (أو التقاط ما تحتاجه للاستعادة، ربما بـ[التذكار](../التذكار/)).
- حين يجب أن توضع الطلبات في طابور، أو تُجدول، أو تُعاد محاولتها، أو تنفّذها عملية غير التي أنشأتها.
- حين تريد سجل تدقيق أو سجلًا قابلًا لإعادة التشغيل لكل إجراء يغيّر الحالة.
- حين يُطلق الإجراء نفسه من أماكن كثيرة (قائمة، واختصار، ولوحة أوامر، وواجهة برمجة تطبيقات)، وتريد تعريفًا واحدًا بمجموعة واحدة من فحوص الصلاحيات.
- حين يجب أن تعمل عدة إجراءات وحدةً واحدة، مع التراجع إذا فشل أحدها (أمر كلي أو دفعة).
- حين يصعب تفكيك دالة طويلة ذات متغيرات محلية كثيرة؛ فتحويلها إلى كائن أمر يمنحك حقولًا تتشاركها طرق أصغر، كما في [استبدال الدالة بأمر](../استبدال-الدالة-بأمر/).

## متى لا تستخدمه

- حين يكون الإجراء استدعاءً مباشرًا واحدًا لا حاجة إلى تأجيله أو تسجيله أو عكسه. فاستدعاء الطريقة أوضح.
- حين تريد الاختيار بين خوارزميات تحسب إجابة. فتلك [الاستراتيجية](../الاستراتيجية/)؛ الأمر ينفّذ إجراءً، والاستراتيجية تحسب تنويعًا.
- حين تحتاج إلى تسجيل حقائق عمّا حدث، لا تعليمات عمّا يجب فعله. فالحقائق أحداث؛ انظر [مصادر الأحداث](../مصادر-الأحداث/) وأحداث المجال.
- حين يتطلب التراجع عكس آثار لا تتحكم فيها، مثل رسائل بريد أُرسلت أو بطاقات حُصّل منها. فـ`undo()` الساذجة هناك كذبة؛ وتحتاج إلى إجراءات تعويضية وتصميم مختلف.
- حين ينتهي الأمر بالفريق إلى صنف لكل زر دون بنية تحتية مشتركة تستفيد. فالمراسم بلا عائد هي [العمومية التخمينية](../العمومية-التخمينية/).

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يفصل المُطلِق (زر، مجدول، مستهلك) عن العمل | صنف (أو مصنع) لكل إجراء يضيف أنواعًا صغيرة كثيرة |
| تصبح الطلبات بيانات: قابلة للتخزين والتسجيل والوضع في طابور وإعادة التشغيل | يسهل الخطأ الخفي في منطق التراجع، خاصة للآثار غير القابلة للعكس |
| ينبثق التراجع والإعادة من مكدس بسيط | لا يمكن تسلسل الأوامر التي تحمل مراجع حية؛ فتحتاج إلى شكل بيانات منفصل |
| تجعل الواجهة الموحدة إضافة الهموم المستعرضة مرة واحدة أمرًا سهلًا | يخفي اللاتوجيه ما يفعله الزر فعلًا خلف مُعيد بناء أو سجل |
| تتركب الدفعات طبيعيًا أوامرَ كلية | تحمل مكدسات السجل مراجع وقد تثبّت مخططات كائنات كبيرة في الذاكرة |

التوتر المحوري بين معاملة الإجراء استدعاءً ومعاملته شيئًا. الاستدعاء مباشر ورخيص؛ والشيء يمكن تخزينه وفحصه وعكسه، لكن كل إجراء يحتاج الآن إلى صنف، واسم، وأحيانًا معكوس، وغالبًا شكل متسلسل. استخدم الأمر حيث تكون إحدى هذه القدرات على الأقل مطلوبة فعلًا، وأبقِ الاستدعاءات البسيطة في كل مكان آخر.

## ملاحظات التنفيذ

- **قرّر كيف يعمل التراجع.** إما أن يحسب الأمر معكوسه (اعكس الفرق)، أو أن يلتقط الحالة السابقة للمستقبِل قبل التنفيذ ويستعيدها. الأول رخيص ودقيق؛ والثاني أبسط للتغييرات المعقدة، وهنا يأتي دور التذكار.
- **التقط ما يحتاجه التراجع وقت التنفيذ.** يجب أن يتذكر أمر «اضبط السعر» السعر القديم حين يعمل، لا حين يُنشأ، لأن أوامر أخرى قد تكون عملت في الأثناء.
- **امسح مكدس الإعادة عند الإجراءات الجديدة.** نسيان ذلك يجعل الإعادة تطبّق أمرًا على حالة لم يُقصد لها أبدًا.
- **ضع حدًا للسجل.** حدّد سقفًا لمكدس التراجع أو أسقط المدخلات القديمة؛ وإلا فستنمو الجلسات الطويلة بلا حدود.
- **افصل شكل البيانات عن السلوك.** ضع البيانات البسيطة في الطابور واحفظها، ثم أعد بناء الأوامر في جانب الاستهلاك. وأدر إصدارات تنسيق البيانات، لأن الأوامر في الطابور تعيش أطول من عمليات النشر.
- **اجعل الأوامر في الطابور آمنة للتكرار.** فالعمّال يعيدون المحاولة. والأمر ذو المعرّف، الذي يُفحص مقابل مخزن للمعرّفات المعالَجة، آمن للتشغيل مرتين (انظر [المستقبِل متساوي القوى](../المستقبِل-متساوي-القوى/)).
- **لا تخلطه بفصل الأوامر عن الاستعلامات.** [فصل الأوامر عن الاستعلامات](../فصل-الأوامر-عن-الاستعلامات/) مبدأ عن طرق إما أن تغيّر الحالة أو تعيد بيانات. وهو يشترك مع هذا النمط في كلمة ولا يكاد يشترك في غيرها. و[فصل مسؤولية الأوامر والاستعلامات](../فصل-مسؤولية-الأوامر-والاستعلامات/) تبني على ذلك المبدأ، وكثيرًا ما تُطبَّق «أوامرها» بهذا النمط.

## استخدامات معروفة

- يعرّف Java Swing واجهة `Action` لأوامر القوائم وأشرطة الأدوات، وتوفّر حزمة `javax.swing.undo` فيه `UndoableEdit` و`UndoManager` لمكدسات التراجع.
- يكشف Visual Studio Code كل ميزة تقريبًا أمرًا مسمّى، يُسجَّل بـ`commands.registerCommand` ويُستدعى من لوحة الأوامر أو اختصارات المفاتيح أو إضافات أخرى.
- `Runnable` و`Callable` في Java المقدَّمان إلى `ExecutorService` أوامر ينفّذها مجمّع خيوط.
- تخزّن أنظمة المهام الخلفية مثل Sidekiq (Ruby) وCelery (Python) نوع المهمة ووسائطها في طابور وتعيد بناء المهمة في عامل، وهو شكل الأمر المتسلسل المعروض أعلاه.
- يربط GNU Emacs كل مفتاح بأمر تفاعلي مسمّى ويحتفظ بسجل للأوامر المعقدة يمكن تكرارها.
- يستشهد كتاب Design Patterns بعناصر القوائم في مجموعتي أدوات InterViews وET++ والأوامر القابلة للتراجع في إطار الرسم Unidraw.

## أنماط ذات صلة

- [التذكار](../التذكار/): يمكن للأمر تخزين تذكار لحالة المستقبِل قبل التنفيذ، ثم استعادته عند التراجع.
- [المركّب](../المركّب/): الأوامر الكلية مركّبات من الأوامر وتُنفَّذ أو يُتراجع عنها كوحدة.
- [سلسلة المسؤولية](../سلسلة-المسؤولية/): كائنات الأوامر حمولة طبيعية لتمريرها عبر سلسلة من المعالجات.
- [الاستراتيجية](../الاستراتيجية/): تغلّف السلوك في كائن أيضًا، لكن لاختيار كيفية حساب شيء ما، لا لتمثيل طلب بالتصرف.
- [رسالة الأمر](../رسالة-الأمر/): شكل المراسلة من الأمر، يُرسل عبر قناة لاستدعاء سلوك في نظام آخر.
- [فصل مسؤولية الأوامر والاستعلامات](../فصل-مسؤولية-الأوامر-والاستعلامات/): تفصل أوامر جانب الكتابة عن استعلامات جانب القراءة، وكثيرًا ما تستخدم كائنات أوامر ومعالجات.
- [استبدال الدالة بأمر](../استبدال-الدالة-بأمر/): إعادة الهيكلة التي تحوّل دالة إلى كائن أمر.
- [مصادر الأحداث](../مصادر-الأحداث/): تخزّن الأحداث الناتجة عن الأوامر، لا الأوامر نفسها، سجلًّا للتغيير.

## المراجع وقراءات إضافية

- Erich Gamma وRichard Helm وRalph Johnson وJohn Vlissides، *Design Patterns: Elements of Reusable Object-Oriented Software*، Addison-Wesley، 1994. المدخل الأصلي للأمر في الفهرس.
- Eric Freeman وElisabeth Robson، *Head First Design Patterns*، الطبعة الثانية، O'Reilly Media، 2020. يبني الفصل السادس جهاز تحكم عن بعد مع التراجع باستخدام الأوامر.
- Frank Buschmann وRegine Meunier وHans Rohnert وPeter Sommerlad وMichael Stal، *Pattern-Oriented Software Architecture, Volume 1: A System of Patterns*، Wiley، 1996. يضيف نمط Command Processor مكوّنًا يدير كائنات الأوامر والسجل والتراجع.
- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018. انظر «Replace Function with Command» ومعكوسها. <https://martinfowler.com/books/refactoring.html>
- Joshua Kerievsky، *Refactoring to Patterns*، Addison-Wesley، 2004. انظر «Replace Conditional Dispatcher with Command».
- Robert Nystrom، *Game Programming Patterns*، Genever Benning، 2014. يتناول فصل «Command» ربط المدخلات والتراجع وإعادة التشغيل. <https://gameprogrammingpatterns.com/command.html>
- Gregor Hohpe وBobby Woolf، *Enterprise Integration Patterns*، Addison-Wesley، 2003. انظر «Command Message». <https://www.enterpriseintegrationpatterns.com/>
- Refactoring.Guru، «Command». <https://refactoring.guru/design-patterns/command>
- ويكيبيديا، «Command pattern». <https://en.wikipedia.org/wiki/Command_pattern>
