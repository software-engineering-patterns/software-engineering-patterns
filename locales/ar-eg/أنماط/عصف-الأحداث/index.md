---
title: عصف الأحداث
slug: عصف-الأحداث
category: domain-driven-design
kind: pattern
summary: ورشة تعاونية يرسم فيها المطورون وخبراء النطاق عملية عمل خطًا زمنيًا لأحداث النطاق على أوراق لاصقة، لاكتشاف النطاق، ومشكلاته، وحدوده بسرعة.
aliases:
  - عصف الأحداث
  - EventStorming
  - Event Storm
  - Event Storming
tags:
  - collaborative-modeling
  - workshop
  - domain-discovery
  - strategic-design
related:
  - حدث-النطاق
  - السياق-المحدود
  - اللغة-المشتركة
  - التجميعة
  - النطاق-الأساسي
  - خريطة-السياقات
  - مصادر-الأحداث
  - قصة-المستخدم
---
# عصف الأحداث

## ملخص

عصف الأحداث صيغة ورشة أنشأها Alberto Brandolini ينمذج فيها الناس الذين يعرفون عملًا والناس الذين يبنون برمجياته عملية معًا على جدار طويل جدًا. يبدؤون بكتابة أحداث النطاق (أشياء حدثت، بصيغة الماضي، مثل «وُضع الطلب») على أوراق لاصقة برتقالية، ويرتبونها على خط زمني، ثم يضيفون طبقات من الأوامر، والفاعلين، والسياسات، والأنظمة الخارجية، والأسئلة المفتوحة. وفي بضع ساعات يُظهر الفهم المشترك، والخلافات، والحدود الطبيعية التي كانت ستتطلب أسابيع من المقابلات لإيجادها.

## أسماء أخرى

EventStorming (تهجئة Brandolini الخاصة، كلمة واحدة). ويقول الممارسون أيضًا «عاصفة أحداث» (an event storm) لجلسة واحدة.

## الغرض

بناء فهم مشترك صريح لنطاق عمل بسرعة، بوضع كل من لديه معرفة ذات صلة في غرفة واحدة وتركهم ينمذجون سلوك النطاق أحداثًا في الزمن، حتى تصبح الفجوات، والتعارضات، والحدود مرئية قبل أن يكتب أحد كودًا.

## المشكلة

يريد بائع تجزئة إلكتروني إعادة بناء عملية المرتجعات. اليوم تمر المرتجعات عبر تطبيق مكتب خلفي متقادم، ومجموعة جداول بيانات للمستودع، وكثير من البريد. وتلقت الهندسة مستند متطلبات من 40 صفحة كتبه محلل أعمال بعد مقابلة كل قسم منفصلًا.

المستند دقيق ولا يزال خاطئًا بطرق لا يستطيع أحد رؤيتها. تعتقد خدمة العملاء أن الاسترداد يصدر بمجرد أن يمسح المندوب الطرد. وتعتقد المالية أن الاستردادات تنتظر حتى يفحص المستودع العنصر. ويعرف المستودع أن العناصر التالفة تذهب إلى شريك تصفية لا تسوّي المالية إشعاراته الدائنة أبدًا. وصف كل قسم شريحته بدقة. ولم يصف أحد عمليات التسليم، لأنه لا يملكها شخص واحد، ولم يجمعها المحلل قط في غرفة واحدة.

إن بنت الهندسة من هذا المستند، ستكتشف التناقضات حادثة إنتاج تلو الأخرى. وإن جدولت مقابلات أكثر، ستجمع شرائح أدق وتظل تفوّت الوصلات. ما يحتاجه الفريق طريقة لجعل العملية كلها مرئية دفعة واحدة، للناس الذين يحمل كلٌّ منهم قطعة منها، برخص كافٍ لفعل ذلك هذا الأسبوع.

## السياق والقوى المؤثرة

- **المعرفة موزعة.** لا يفهم شخص واحد العملية من الطرف إلى الطرف؛ إنها تعيش في رؤوس وأقسام كثيرة.
- **تخفي المواصفات الخلاف.** تنعّم المستندات المكتوبة من مقابلات منفصلة الأماكن التي تتعارض فيها النماذج الذهنية للناس.
- **وقت الخبراء شحيح.** قد تحصل على يوم من الناس المناسبين، لا شهر.
- **التدوين التقني يقصي الناس.** تدعو UML ونماذج البيانات المطورين وتُسكت الجميع.
- **السلوك أهم من البنية مبكرًا.** ما يحدث، وبأي ترتيب، ولماذا، يكشف عن النطاق أكثر من أسمائه.
- **قد تنحرف الورش.** دون تيسير، يشكّل أعلى صوت أو أقدم شخص النموذج.

## الحل

ادعُ المزيج المناسب من الناس (خبراء النطاق، والمطورين، والمنتج، والعمليات، وأحيانًا العملاء)، وأعطهم سطح نمذجة غير محدود مثل لفة ورق طويلة أو سبورة رقمية كبيرة، وأوراقًا لاصقة كثيرة بألوان قليلة، وأقلامًا. ثم نمذج في جولات، تضيف كلٌّ منها طبقة:

1. **الاستكشاف الفوضوي.** يكتب الجميع [حدث النطاق](../حدث-النطاق/) ذات الصلة بالعملية، واحدًا لكل ورقة لاصقة، مصاغًا بصيغة الماضي: «طُلب إرجاع»، و«استُلم الطرد»، و«فُحص العنصر»، و«صدر الاسترداد». لا نقاش بعد، ولا ترتيب، والكمية قبل الجودة.
2. **فرض الخط الزمني.** رتّب الأحداث من اليسار إلى اليمين في الزمن. تقفز التكرارات والخلافات إلى العين: اسمان للحدث نفسه، أو قسمان يضعان الحدث نفسه في أماكن مختلفة.
3. **علّم النقاط الساخنة.** كل ما هو مربك، أو متنازع عليه، أو مؤلم يحصل على ورقة نقطة ساخنة (كثيرًا وردية فاقعة أو حمراء). «من يقرر أن عنصرًا تالف؟» «تستغرق الاستردادات 14 يومًا ويكرهها العملاء».
4. **أضف الناس والأنظمة.** دوّن الفاعلين الذين يطلقون الأحداث والأنظمة الخارجية المعنية، مثل المندوب أو مزود الدفع.
5. **جد الأحداث المحورية والحدود.** تعلّم بعض الأحداث تغيّر مرحلة واضحًا («فُحص العنصر») وتقسم الخط الزمني إلى مجالات بلغة ومالكين مختلفين. وهذه مرشحة لأن تكون [السياق المحدود](../السياق-المحدود/).
6. **تعمّق حيث يهم.** لجلسة على مستوى العملية أو التصميم، أضف الأوامر (أزرق)، والسياسات التي تتفاعل مع الأحداث («كلما اجتاز عنصر الفحص، أصدر استردادًا»، أرجواني فاتح)، ونماذج القراءة التي تُعلم القرارات (أخضر)، و[التجميعة](../التجميعة/) أو القواعد التي تقبل الأوامر أو ترفضها (أصفر باهت كبير).

يصف Brandolini ثلاث نكهات رئيسية تطبق القواعد نفسها بأعماق مختلفة:

- **الصورة الكبيرة**: خط عمل كامل، وأقسام كثيرة، مركز على الاكتشاف، والنقاط الساخنة، والحدود.
- **نمذجة العملية**: عملية واحدة بالتفصيل، بالأوامر، والسياسات، ونماذج القراءة.
- **تصميم البرمجيات**: تصميم النموذج الفعلي، بإضافة التجميعات وقواعدها، قريبًا من الكود.

المشاركون:

- **الميسّر**: يعدّ المكان، ويشرح التدوين حين يُحتاج، ويبقي المجموعة تتحرك.
- **خبراء النطاق**: يقدمون المعرفة والمفردات.
- **المطورون والمصممون**: يسألون، ويتحدّون الافتراضات، ويحوّلون النموذج لاحقًا إلى برمجيات.
- **الجدار**: النموذج المشترك المرئي الذي يحرره الجميع.

اصطلاحات الألوان أعلاه شائعة لكنها ليست معيارًا؛ وقد تطور تدوين Brandolini نفسه عبر السنين. اختر مفتاحًا، وضعه على الجدار، والتزم به داخل الجلسة.

## البنية

```mermaid
flowchart LR
    A([Customer]) --> C1[Request Return]
    C1 --> E1{{Return Requested}}
    E1 --> P1[/Policy: whenever a return is requested, issue a label/]
    P1 --> C2[Issue Return Label]
    C2 --> X1[(Courier system)]
    X1 --> E2{{Return Label Issued}}
    E2 --> E3{{Parcel Received}}
    E3 --> C3[Record Inspection]
    C3 --> E4{{Item Inspected}}
    E4 --> P2[/Policy: if resellable, refund in full/]
    P2 --> C4[Issue Refund]
    C4 --> E5{{Refund Issued}}
    H>Hot spot: who decides damage?] -.- E4
```

اقرأ المخطط من اليسار إلى اليمين، كما تقرأ الجدار. يصدر الفاعلون الأوامر. وتنتج الأوامر، إن قُبلت، أحداثًا (تقوم السداسيات هنا مقام الأوراق البرتقالية). وتتفاعل السياسات مع الأحداث بإصدار أوامر إضافية، أحيانًا عبر أنظمة خارجية. وتُلحق النقطة الساخنة بالحدث الذي اختلفت فيه المجموعة. والفجوات في هذه السلسلة، مثل حدث بلا سبب أو أمر بلا نتيجة، هي بالضبط ما يُقصد بالجلسة كشفه.

## مثال

يحدث عصف الأحداث نفسه بالناس والورق، لا بالكود. وقيمته للمطورين مدى مباشرة ترجمة جلسة على مستوى التصميم إلى برمجيات. لنفترض أن جلسة المرتجعات أنتجت هذا التدفق، واتفقت المجموعة على أن «حالة إرجاع» تفرض القواعد. إليك نموذج TypeScript يتبع الجدار عن كثب.

```typescript
// Domain events: the orange stickies, named exactly as on the wall.
export type ReturnEvent =
  | { type: "ReturnRequested"; returnId: string; orderId: string; sku: string; reason: string; at: Date }
  | { type: "ReturnLabelIssued"; returnId: string; trackingNumber: string; at: Date }
  | { type: "ParcelReceived"; returnId: string; warehouseId: string; at: Date }
  | { type: "ItemInspected"; returnId: string; condition: "resellable" | "damaged"; at: Date }
  | { type: "RefundIssued"; returnId: string; amountCents: number; at: Date };

// Commands: the blue stickies.
export type ReturnCommand =
  | { type: "RequestReturn"; returnId: string; orderId: string; sku: string; reason: string; deliveredAt: Date }
  | { type: "RecordInspection"; returnId: string; condition: "resellable" | "damaged" }
  | { type: "IssueRefund"; returnId: string; amountCents: number };

export class ReturnRejected extends Error {}

const RETURN_WINDOW_DAYS = 30;
const DAY_MS = 86_400_000;

// The aggregate: the large yellow sticky that accepts or rejects commands.
export class ReturnCase {
  private status: "none" | "requested" | "received" | "inspected" | "refunded" = "none";
  private condition: "resellable" | "damaged" | null = null;

  static fromHistory(events: readonly ReturnEvent[]): ReturnCase {
    const rc = new ReturnCase();
    for (const e of events) rc.apply(e);
    return rc;
  }

  handle(command: ReturnCommand, now: Date): ReturnEvent[] {
    switch (command.type) {
      case "RequestReturn": {
        if (this.status !== "none") throw new ReturnRejected("Return already exists");
        const ageDays = (now.getTime() - command.deliveredAt.getTime()) / DAY_MS;
        if (ageDays > RETURN_WINDOW_DAYS) throw new ReturnRejected("Outside the return window");
        const { returnId, orderId, sku, reason } = command;
        return [{ type: "ReturnRequested", returnId, orderId, sku, reason, at: now }];
      }
      case "RecordInspection": {
        if (this.status !== "received") throw new ReturnRejected("Parcel has not arrived");
        return [{ type: "ItemInspected", returnId: command.returnId, condition: command.condition, at: now }];
      }
      case "IssueRefund": {
        if (this.status !== "inspected") throw new ReturnRejected("Item not inspected yet");
        if (this.condition !== "resellable") throw new ReturnRejected("Damaged items follow the liquidation path");
        return [{ type: "RefundIssued", returnId: command.returnId, amountCents: command.amountCents, at: now }];
      }
    }
  }

  apply(event: ReturnEvent): void {
    switch (event.type) {
      case "ReturnRequested":
        this.status = "requested";
        break;
      case "ReturnLabelIssued":
        break; // no state change needed for the rules above
      case "ParcelReceived":
        this.status = "received";
        break;
      case "ItemInspected":
        this.status = "inspected";
        this.condition = event.condition;
        break;
      case "RefundIssued":
        this.status = "refunded";
        break;
    }
  }
}
```

تصبح السياسات، الأوراق الأرجوانية الفاتحة، تفاعلات صغيرة مع الأحداث. وتبقى النقطة الساخنة الخاصة بالعناصر التالفة مرئية في الكود فرعًا صريحًا بدلًا من حادث عرضي.

```typescript
interface OrderLines {
  paidPriceCents(orderId: string, sku: string): Promise<number>;
}

interface CommandBus {
  send(command: ReturnCommand): Promise<void>;
}

interface LiquidationQueue {
  enqueue(returnId: string): Promise<void>;
}

// Policy: "Whenever an item is inspected as resellable, refund the price paid."
export function refundOnResellableInspection(
  orders: OrderLines,
  commands: CommandBus,
  liquidation: LiquidationQueue,
  lookup: (returnId: string) => Promise<{ orderId: string; sku: string }>,
) {
  return async (event: ReturnEvent): Promise<void> => {
    if (event.type !== "ItemInspected") return;
    if (event.condition === "damaged") {
      await liquidation.enqueue(event.returnId); // resolved hot spot: damaged goes to liquidation
      return;
    }
    const { orderId, sku } = await lookup(event.returnId);
    const amountCents = await orders.paidPriceCents(orderId, sku);
    await commands.send({ type: "IssueRefund", returnId: event.returnId, amountCents });
  };
}

// Usage: replay the history of one return and handle a new command.
const history: ReturnEvent[] = [
  { type: "ReturnRequested", returnId: "R-301", orderId: "O-9912", sku: "JKT-M-NAVY", reason: "too small", at: new Date("2026-12-02") },
  { type: "ReturnLabelIssued", returnId: "R-301", trackingNumber: "1Z999AA10123456784", at: new Date("2026-12-02") },
  { type: "ParcelReceived", returnId: "R-301", warehouseId: "WH-DAL", at: new Date("2026-12-08") },
];
const returnCase = ReturnCase.fromHistory(history);
const newEvents = returnCase.handle({ type: "RecordInspection", returnId: "R-301", condition: "resellable" }, new Date());
console.log(newEvents.map((e) => e.type)); // ["ItemInspected"]
```

أمران جديران بالملاحظة. أولًا، الأسماء في الكود هي الأسماء التي اتفق عليها موظفو المستودع والمالية في الغرفة، وهذه [اللغة المشتركة](../اللغة-المشتركة/) في العمل. ثانيًا، لا شيء هنا يتطلب [مصادر الأحداث](../مصادر-الأحداث/). يتصادف أن الدالة `fromHistory` تعيد بناء الحالة من الأحداث، لكنك تستطيع تخزين `ReturnCase` صفًا ونشر الأحداث عبر صندوق صادر. عصف الأحداث تقنية اكتشاف؛ ولا يملي التخزين.

## متى تستخدمه

- عند بدء منتج جديد أو إعادة كتابة كبيرة في نطاق لا يفهمه الفريق بعد.
- حين تعبر عملية عدة أقسام ولا يملكها أحد من الطرف إلى الطرف.
- حين تشتبه في أن المتطلبات تخفي خلافات بين المجموعات.
- حين تحتاج إيجاد حدود [السياق المحدود](../السياق-المحدود/)، أو تقرير أي جزء هو [النطاق الأساسي](../النطاق-الأساسي/)، قبل تقسيم كتلة أحادية.
- عند إدخال مطورين جدد إلى نطاق معقد بسرعة.
- عند تصميم نظام موجه بالأحداث، حيث الأحداث سطح التكامل على أي حال.
- عند استكشاف مشكلة تشغيلية متكررة يرى فيها كل واحد عَرَضه فقط.

## متى لا تستخدمه

- حين يكون النطاق بسيطًا، ومفهومًا جيدًا، وCRUD في معظمه. فمحادثة قصيرة وبضع [قصة المستخدم](../قصة-المستخدم/) تكفي.
- حين لا تستطيع إحضار خبراء النطاق إلى الغرفة. فورشة مطورين يخمّنون العمل تنتج خيالًا واثقًا.
- حين يكون الهدف مواصفة مفصلة لشاشة واحدة أو واجهة برمجية. يجد عصف الأحداث العمليات والحدود؛ ولا يحل محل تصميم واجهة المستخدم أو عقود الواجهات.
- حين تعاقب المؤسسة الخلاف المرئي. فستبقى النقاط الساخنة مخفية، وسيعكس الجدار القصة الرسمية، لا الحقيقية.
- حين تحتاج قواعد دقيقة كثيفة البيانات (مثل جداول الضرائب). التقط الأحداث هنا، ثم استخدم تقنيات مبنية على الأمثلة أو جداول قرارات لتفاصيل القواعد.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يُظهر المعرفة والتعارضات العابرة للفرق في ساعات بدلًا من أسابيع | يتطلب الناس المناسبين في الوقت نفسه، وترتيب ذلك مكلف |
| يتيح التدوين منخفض التقنية لغير المهندسين المشاركة الكاملة | تعتمد الجودة بشدة على مهارة التيسير |
| ينتج نموذجًا يُعيَّن مباشرة إلى أحداث، وأوامر، وتجميعات | الجدار لقطة؛ يتقادم ما لم يُلتقط ويُراجع |
| يكشف الحدود الطبيعية للسياقات المحدودة والفرق | قد ينشئ إحساسًا زائفًا بالاكتمال عن مجالات لم يعرفها أحد في الغرفة |
| يبني لغة مشتركة وثقة بين العمل والهندسة | تفقد الجلسات عن بُعد بعض الطاقة وتحتاج بنية أكثر |

التوتر المحوري بين الاتساع والعمق. تغطي جلسة الصورة الكبيرة خط عمل كاملًا وتجد المشكلات المهمة، لكنها تبقى خشنة جدًا للتصميم منها. وجلسة مستوى التصميم دقيقة بما يكفي لقيادة الكود، لكن لعملية واحدة فقط، وقد تنفقها بسهولة على جزء من العمل لا يهم. والحل المعتاد تشغيلهما بذلك الترتيب: اذهب واسعًا أولًا لإيجاد النقاط الساخنة والأساسي، ثم تعمّق فقط حيث أظهرت الجلسة الواسعة أنه يستحق.

## ملاحظات التنفيذ

- **أعدّ الغرفة.** أزل الكراسي من الوسط، وأخلِ جدارًا طويلًا، واشترِ أوراقًا لاصقة أكثر مما تظن أنك تحتاج. وللجلسات عن بُعد، جهّز سبورة رقمية بمفتاح ثابت وتدرّب على الأداة مسبقًا.
- **ادعُ أصحاب الأسئلة وأصحاب الإجابات.** خبراء النطاق والمطورون الذين سيبنون النظام كلاهما أساسي؛ والمديرون الذين يريدون تقرير حالة فقط ليسوا كذلك.
- **استخدم أفعال الماضي للأحداث.** «حُصّلت الدفعة»، لا «حصّل الدفعة» أو «الدفعة». فالنحو يجبر الناس على الحديث عن الحقائق.
- **دع الخلاف يظهر.** الأحداث المكررة أو المتعارضة إشارات، لا أخطاء. علّمها نقاطًا ساخنة وناقشها لاحقًا.
- **صوّر ورقمن.** التقط الجدار في النهاية، وحوّل النتائج الرئيسية (الأحداث، والحدود، والنقاط الساخنة) إلى مستندات يستخدمها الفريق فعلًا، مثل [خريطة السياقات](../خريطة-السياقات/).
- **لا تدع المطورين يستولون.** الأوامر، والتجميعات، ونماذج القراءة للجولات اللاحقة. وفي جلسة الصورة الكبيرة تشتت عن الاكتشاف.
- **كرّر.** جلسة ثانية بعد بضعة أسابيع، بعد بعض البناء، تجد عادةً ما فوّتته الأولى.

## أنماط ذات صلة

- [حدث النطاق](../حدث-النطاق/): لبنة البناء في الورشة، وكثيرًا في الكود الناتج.
- [السياق المحدود](../السياق-المحدود/): تقترح الأحداث المحورية وتحولات اللغة في الورشة أين تقع حدود السياقات.
- [اللغة المشتركة](../اللغة-المشتركة/): المفردات التي تتفق عليها المجموعة عند الجدار.
- [التجميعة](../التجميعة/): حد الاتساق المحدد في جلسات مستوى التصميم.
- [النطاق الأساسي](../النطاق-الأساسي/): تساعد جلسات الصورة الكبيرة على كشف أي جزء من العمل يستحق أكبر استثمار.
- [خريطة السياقات](../خريطة-السياقات/): أداة متابعة طبيعية تسجّل العلاقات بين السياقات المكتشفة.
- [مصادر الأحداث](../مصادر-الأحداث/): نمط تخزين يحفظ الأحداث؛ يقترن جيدًا بعصف الأحداث لكنه مستقل عنه.
- [قصة المستخدم](../قصة-المستخدم/): تصف قطع قيمة منفردة للتخطيط؛ ويصف عصف الأحداث التدفق الكامل الذي تنتمي إليه.

## المراجع وقراءات إضافية

- Alberto Brandolini، *Introducing EventStorming*، Leanpub، يُنشر تدريجيًا منذ 2015. <https://leanpub.com/introducing_eventstorming>
- Alberto Brandolini، «Introducing Event Storming»، Ziobrando's Lair (مدونة)، نوفمبر 2013. أول وصف علني للتقنية. <https://ziobrando.blogspot.com/2013/11/introducing-event-storming.html>
- الموقع الرسمي لـEventStorming. <https://www.eventstorming.com/>
- Vaughn Vernon، *Domain-Driven Design Distilled*، Addison-Wesley، 2016، الفصل 7، «Acceleration and Management Tools». <https://www.informit.com/store/domain-driven-design-distilled-9780134434421>
- Vlad Khononov، *Learning Domain-Driven Design*، O'Reilly، 2021، الفصل 12، «EventStorming». <https://www.oreilly.com/library/view/learning-domain-driven-design/9781098100124/>
- DDD Crew، «EventStorming Glossary and Cheat Sheet»، GitHub. <https://github.com/ddd-crew/eventstorming-glossary-cheat-sheet>
- Eric Evans، *Domain-Driven Design: Tackling Complexity in the Heart of Software*، Addison-Wesley، 2003. <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- ويكيبيديا، «Event storming». <https://en.wikipedia.org/wiki/Event_storming>
