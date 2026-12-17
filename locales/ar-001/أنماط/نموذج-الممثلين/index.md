---
title: نموذج الممثلين
slug: نموذج-الممثلين
category: concurrency
kind: pattern
summary: ابنِ نظامًا متزامنًا من ممثلين، يملك كلٌّ منهم حالة خاصة وصندوق بريد، لا يتفاعلون إلا بإرسال رسائل لاتزامنية لبعضهم ويعالجون رسالة واحدة في كل مرة.
aliases:
  - نموذج الممثلين
  - الممثلون
  - Actor Model
  - Actors
tags:
  - message-passing
  - isolation
  - distributed-systems
  - fault-tolerance
related:
  - العمليات-التسلسلية-المتواصلة
  - الكائن-النشط
  - دعه-ينهار
  - شجرة-المشرفين
  - طابور-التحديث-الأحادي
  - الحالة-المشتركة-القابلة-للتغيير
  - المستقبل-والوعد
  - مصادر-الأحداث
---
# نموذج الممثلين

## ملخص

الممثل وحدة حساب لها حالة خاصة، وعنوان، وصندوق بريد. لا تتشارك الممثلون الذاكرة أبدًا؛ يرسلون لبعضهم رسائل لاتزامنية، ويعالج كل ممثل صندوق بريده رسالة واحدة في كل مرة. ولأن الممثل وحده يلمس حالته، وتسلسليًا فقط، تختفي فئة كاملة من علل القفل، ويمتد نموذج البرمجة نفسه من عملية واحدة إلى عنقود من الآلات.

## أسماء أخرى

الممثلون (Actors). تسميها Erlang وElixir عمليات (processes)، وتسمي Microsoft Orleans متغيرها «حبوبًا» (grains) أو ممثلين افتراضيين، وتقدم بعض المنصات (Cloudflare Durable Objects، وممثلو Dapr) وحدات شبيهة بالممثلين بأسمائها الخاصة.

## الغرض

جعل التزامن آمنًا باستبدال [الحالة المشتركة القابلة للتغيير](../الحالة-المشتركة-القابلة-للتغيير/) والأقفال بمالكين معزولين أحاديي الخيط للحالة لا يتواصلون إلا عبر الرسائل، حتى يتوسع النظام أفقيًا ويحتوي الإخفاقات طبيعيًا.

## المشكلة

تأمل خدمة مخزون أثناء تخفيضات خاطفة. مئات طلبات الدفع في الثانية تحاول حجز رموز SKU القليلة نفسها. الإصدار الأول دالة لاتزامنية عادية:

```typescript
async function reserve(sku: string, quantity: number): Promise<boolean> {
  const stock = await db.getAvailable(sku);
  if (stock < quantity) return false;
  await db.setAvailable(sku, stock - quantity); // another request may have read the same stock
  return true;
}
```

يقرأ طلبان «3 متبقية» في اللحظة نفسها، ويقرر كلاهما أنه يستطيع المتابعة، ويكتب كلاهما «2 متبقية». وقد باع المتجر الآن أربع غلايات لا يملكها. هذا [تحديث ضائع](https://en.wikipedia.org/wiki/Lost_update)، ويحدث حتى في Node.js أحادي الخيط، لأن كل `await` نقطة يمكن أن يعمل فيها طلب آخر.

للإصلاحات المعتادة كلف. يسلسل قفل صف قاعدة البيانات الطلبات، لكنه يحمل اتصالًا لكل طلب منتظر ويتجمد حين يحجز طلب رمزي SKU بترتيب معاكس لطلب آخر. ويضيف القفل الموزع رحلة شبكة ذهابًا وإيابًا ونمط إخفاق جديدًا. وتتخبط إعادات المحاولة المتفائلة تحت التنافس نفسه الذي تخلقه التخفيضات الخاطفة. ولا يساعد أيٌّ منها في المتطلب التالي: أبقِ حجوزات كل SKU في الذاكرة للسرعة، موزعة عبر عدة آلات، وانجُ من انهيار إحداها.

## السياق والقوى المؤثرة

- **الحالة ساخنة ومتنازع عليها.** عدد صغير من الكيانات (SKU شائع، أو غرفة دردشة، أو ردهة لعبة، أو حساب بنكي) يتلقى معظم الحركة.
- **الأقفال تتركب بشكل رديء.** الشيفرة التي تأخذ قفلين قد تتجمد، والشيفرة التي تنسى واحدًا تفسد البيانات.
- **الشيفرة التسلسلية سهلة التفكير.** يتقن المطورون «افحص، ثم تصرف» حين لا يستطيع شيء آخر العمل بينهما.
- **تتجاوز الأنظمة آلة واحدة.** تريد النموذج نفسه سواء كان الطرف الآخر في العملية نفسها أو على عقدة أخرى، وهذه [شفافية الموقع](https://en.wikipedia.org/wiki/Location_transparency).
- **ينبغي أن تبقى الإخفاقات محلية.** العلة التي يطلقها طلب عميل واحد ينبغي ألا تُسقط حالة كل عميل آخر.
- **الرسائل لاتزامنية.** يفقد المرسل الذي ينتظر كل رد معظم الفائدة، ومع ذلك كثير من التفاعلات طلب ورد بطبيعتها.

## الحل

نمذج النظام مجموعة من الممثلين. قدّم Carl Hewitt وPeter Bishop وRichard Steiger النموذج في 1973، وأعطاه كتاب Gul Agha في 1986 أساسًا رسميًا. ردًا على رسالة، لا يستطيع الممثل إلا ثلاثة أشياء:

1. إرسال عدد منتهٍ من الرسائل إلى ممثلين يعرف عناوينهم.
2. إنشاء عدد منتهٍ من الممثلين الجدد.
3. تقرير كيف سيعالج الرسالة التالية، وهذا يعني عمليًا تحديث حالته الخاصة.

كل ما عدا ذلك ينبع من تلك القاعدة. لا يمكن بلوغ حالة الممثل إلا عبر صندوق بريده، ويعالج الممثل رسالة واحدة في كل مرة، فلا يوجد أبدًا خيط ثانٍ أو طلب جارٍ ثانٍ داخله. ويأتي الإقصاء المتبادل من البنية، لا من الأقفال. ولا ينتظر المرسلون: يُسقط `tell` الرسالة في صندوق البريد ويعود. وحين يلزم رد، يحمل الطلب عنوان رد، ويغلّف المستدعي ذلك عادةً في [المستقبل والوعد](../المستقبل-والوعد/)، مساعد يُسمى كثيرًا `ask`.

المشاركون:

- **الممثل**: حالة خاصة زائد سلوك يعالج رسالة واحدة.
- **صندوق البريد**: طابور رسائل تنتظر الممثل.
- **مرجع الممثل (العنوان)**: المقبض الوحيد الذي لدى الشيفرة الأخرى؛ يدعم الإرسال ولا شيء غيره.
- **نظام الممثلين (بيئة التشغيل)**: ينشئ الممثلين، ويجدولهم على الخيوط، ويوجّه الرسائل، وفي بيئات التشغيل الموزعة، يضع الممثلين على العقد.
- **المشرف**: ممثل أصل أو سياسة بيئة تشغيل تقرر ما يحدث حين يخفق ممثل، عادةً إعادة تشغيله بحالة جديدة، كما في [دعه ينهار](../دعه-ينهار/) و[شجرة المشرفين](../شجرة-المشرفين/).

تضمن بيئات التشغيل النموذجية أن الرسائل من مرسل واحد إلى مستقبل واحد تصل بالترتيب المرسل، ولا شيء أقوى. والتسليم بين الآلات مرة واحدة على الأكثر ما لم تضف الإقرار وإعادات المحاولة بنفسك.

## البنية

```mermaid
flowchart LR
    C1[Checkout request A] -- reserve --> MB
    C2[Checkout request B] -- reserve --> MB
    C3[Restock job] -- restock --> MB
    subgraph A[Actor: inventory/KETTLE-01]
        MB[(Mailbox)] --> B[Behavior: one message at a time]
        B --> S[(Private state: available, reservations)]
    end
    B -- reply --> C1
    B -- reply --> C2
    SUP[Supervisor] -. restarts on failure .-> A
```

يُسقط مرسلون كثيرون الرسائل في صندوق بريد واحد بالتزامن، وهذه البنية المشتركة الوحيدة. ويستنزف الممثل صندوق البريد تسلسليًا، ويقرأ حالته الخاصة ويكتبها، ويرد بإرسال رسائل عائدة. وإن رمت معالجة رسالة خطأً، يستبدل المشرف حالة الممثل بنسخة جديدة بدلًا من ترك حالة محدثة جزئيًا تخدم الرسالة التالية.

## مثال

بيئة تشغيل الممثلين الدنيا التالية كافية لإظهار الأساسيات: العناوين، وصناديق البريد، والمعالجة التسلسلية حتى عبر `await`، وصناديق البريد المحدودة بمسار للرسائل الميتة، وسياسة إشراف بإعادة التشغيل عند الإخفاق، ومساعد `ask` للطلب والرد.

```typescript
export interface ActorRef<M> {
  readonly address: string;
  tell(message: M): void;
}

export interface Actor<M> {
  receive(message: M, self: ActorRef<M>): void | Promise<void>;
}

class Mailbox<M> implements ActorRef<M> {
  private readonly queue: M[] = [];
  private draining = false;
  private actor: Actor<M>;

  constructor(
    readonly address: string,
    private readonly create: () => Actor<M>,
    private readonly system: ActorSystem,
    private readonly capacity: number,
  ) {
    this.actor = create();
  }

  tell(message: M): void {
    if (this.queue.length >= this.capacity) {
      this.system.deadLetter(this.address, message);
      return;
    }
    this.queue.push(message);
    if (!this.draining) {
      this.draining = true;
      queueMicrotask(() => void this.drain());
    }
  }

  private async drain(): Promise<void> {
    while (this.queue.length > 0) {
      const message = this.queue.shift() as M;
      try {
        await this.actor.receive(message, this); // the next message waits, even across awaits
      } catch (error) {
        this.system.reportFailure(this.address, error);
        this.actor = this.create(); // supervision: discard possibly corrupt state
      }
    }
    this.draining = false;
  }
}

export class ActorSystem {
  private readonly actors = new Map<string, ActorRef<unknown>>();

  spawn<M>(address: string, create: () => Actor<M>, capacity = 10_000): ActorRef<M> {
    if (this.actors.has(address)) throw new Error(`Actor ${address} already exists`);
    const ref = new Mailbox<M>(address, create, this, capacity);
    this.actors.set(address, ref);
    return ref;
  }

  lookup<M>(address: string): ActorRef<M> | undefined {
    return this.actors.get(address) as ActorRef<M> | undefined;
  }

  deadLetter(address: string, message: unknown): void {
    console.warn(`dead letter for ${address}`, message);
  }

  reportFailure(address: string, error: unknown): void {
    console.error(`actor ${address} failed; restarting`, error);
  }
}

export type ReplyTo<R> = (reply: R) => void;

export function ask<M, R>(target: ActorRef<M>, build: (replyTo: ReplyTo<R>) => M, timeoutMs = 1_000): Promise<R> {
  const { promise, resolve, reject } = Promise.withResolvers<R>();
  const timer = setTimeout(() => reject(new Error(`ask to ${target.address} timed out`)), timeoutMs);
  target.tell(build((reply) => {
    clearTimeout(timer);
    resolve(reply);
  }));
  return promise;
}
```

والآن ممثل المخزون. لاحظ أنه ينتظر كتابة يومية متينة في منتصف حجز، بالضبط حيث أخطأت الدالة العادية أعلاه. ويضمن صندوق البريد ألا تُعالج رسالة أخرى لهذا SKU حتى تنتهي الكتابة وتُحدّث الحالة.

```typescript
type ReserveResult =
  | { ok: true; remaining: number }
  | { ok: false; reason: "insufficient-stock" | "duplicate-order" };

type InventoryMessage =
  | { type: "reserve"; orderId: string; quantity: number; replyTo: ReplyTo<ReserveResult> }
  | { type: "release"; orderId: string }
  | { type: "restock"; quantity: number };

interface ReservationJournal {
  append(entry: { sku: string; orderId: string; delta: number }): Promise<void>;
}

class SkuInventory implements Actor<InventoryMessage> {
  private readonly reservations = new Map<string, number>();

  constructor(
    private readonly sku: string,
    private available: number,
    private readonly journal: ReservationJournal,
  ) {}

  async receive(message: InventoryMessage): Promise<void> {
    switch (message.type) {
      case "reserve": {
        if (this.reservations.has(message.orderId)) {
          return message.replyTo({ ok: false, reason: "duplicate-order" });
        }
        if (this.available < message.quantity) {
          return message.replyTo({ ok: false, reason: "insufficient-stock" });
        }
        await this.journal.append({ sku: this.sku, orderId: message.orderId, delta: -message.quantity });
        this.available -= message.quantity;
        this.reservations.set(message.orderId, message.quantity);
        return message.replyTo({ ok: true, remaining: this.available });
      }
      case "release": {
        const quantity = this.reservations.get(message.orderId);
        if (quantity === undefined) return;
        await this.journal.append({ sku: this.sku, orderId: message.orderId, delta: quantity });
        this.reservations.delete(message.orderId);
        this.available += quantity;
        return;
      }
      case "restock":
        this.available += message.quantity;
        return;
    }
  }
}
```

يتسابق خمسة متسوقين على ثلاث غلايات. لا تظهر أقفال في أي مكان، وتنجح ثلاثة حجوزات بالضبط:

```typescript
declare const journal: ReservationJournal;
declare function loadAvailable(sku: string): number; // from the last snapshot plus journal

const system = new ActorSystem();
const kettle = system.spawn<InventoryMessage>(
  "inventory/KETTLE-01",
  () => new SkuInventory("KETTLE-01", loadAvailable("KETTLE-01"), journal),
);

const results = await Promise.all(
  ["o-101", "o-102", "o-103", "o-104", "o-105"].map((orderId) =>
    ask<InventoryMessage, ReserveResult>(kettle, (replyTo) => ({ type: "reserve", orderId, quantity: 1, replyTo })),
  ),
);

console.log(results.filter((r) => r.ok).length); // 3
```

المصنع الممرر إلى `spawn` هو أيضًا مسار التعافي: حين يخفق الممثل، تستدعيه بيئة التشغيل مجددًا، وتعيد النسخة الجديدة تحميل حالتها من اليومية، وهنا يتلاءم الممثلون و[مصادر الأحداث](../مصادر-الأحداث/) طبيعيًا.

## متى تستخدمه

- حين تتلقى كيانات مستقلة كثيرة (حسابات، وعربات تسوق، وأجهزة، وجلسات لعب، وغرف دردشة) كلٌّ منها تيار أوامر وتحتاج حالة متسقة لكل كيان.
- حين يتركز التنافس على كيانات ساخنة قليلة، وتريد تسلسلًا لكل كيان بلا قفل عام.
- حين يجب أن يتوسع النظام عبر الآلات، وتريد نموذج البرمجة نفسه محليًا وعن بعد.
- حين ينبغي أن تُعزل الإخفاقات ويُتعافى منها تلقائيًا بإعادة تشغيل المكوّن المتأثر.
- حين يكون عبء العمل موجهًا بالأحداث طبيعيًا: رسائل من المستخدمين، أو الأجهزة، أو الخدمات الأخرى تطلق تغييرات حالة ورسائل أخرى.

## متى لا تستخدمه

- حين تكون المشكلة توازي بيانات على مصفوفة أو مجموعة بيانات كبيرة. استخدم [التفرع والضم](../التفرع-والضم/) أو مجموعة متوازية؛ فالممثلون يضيفون عبء مراسلة دون مساعدة.
- حين تحتاج عملية تغييرًا ذريًا عبر كيانات كثيرة. فالممثلون لا يعطون إلا اتساقًا لكل ممثل؛ وتحتاج الثوابت عبر الممثلين [الملحمة](../الملحمة/) أو مخزنًا معاملاتيًا.
- حين يكون نظامك خدمة CRUD مباشرة بالطلب والاستجابة فوق قاعدة بيانات تعالج التزامن جيدًا أصلًا.
- حين تحتاج طلبًا وردًا صارمين في كل مكان. فإن تبعت كل رسالة `ask` تحجب المستدعي، فقد بنيت استدعاءات إجراءات بعيدة بطيئة بخطوات إضافية.
- حين لا يستطيع الفريق الاستثمار في أدوات التصحيح وقابلية الرصد التي تتطلبها تدفقات الرسائل اللاتزامنية.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| لا أقفال حول حالة الممثل؛ والسباقات على تلك الحالة مستحيلة بالبناء | كل ممثل نقطة تسلسل وقد يصبح عنق زجاجة |
| نموذج واحد من عملية واحدة إلى عنقود | التدفقات اللاتزامنية أصعب تتبعًا وتصحيحًا من مكدسات الاستدعاء |
| تُحتوى الإخفاقات ويتعافى منها المشرفون | لا اتساق عام؛ وتحتاج ثوابت الممثلين المتعددين بروتوكولات إضافية |
| ملاءمة طبيعية للحالة لكل كيان، المحفوظة في الذاكرة للسرعة | تخفي صناديق البريد غير المحدودة الحمل الزائد حتى تنفد الذاكرة |
| يسهل تقدير الإنتاجية لكل كيان، إذ يعالج الممثل رسالة واحدة في كل مرة | ترتيب الرسائل مضمون فقط لكل زوج مرسل ومستقبل |

التوتر المحوري بين العزل والتنسيق. العزل هو ما يجعل الممثلين آمنين وقابلين للتوسع: كلٌّ منهم برنامج تسلسلي صغير بحالته. وكل متطلب يمتد عبر الممثلين يشد في الاتجاه الآخر ويجب تلبيته ببروتوكولات صريحة، مثل الطلب والرد، أو الملاحم، أو الإجماع. ويعمل الممثلون أفضل حين تختار حدودهم على طول الخطوط التي يملك فيها مجالك أصلًا اتساقًا مستقلًا، عادةً ممثل واحد لكل تجميعة أو كيان، حتى لا تحتاج معظم الرسائل إلا ممثلًا واحدًا لتكون صحيحة.

## ملاحظات التنفيذ

- **قيّد صناديق البريد.** يحوّل صندوق البريد غير المحدود الحمل الزائد إلى نمو ذاكرة وتأخير. قيّده، وقرر ما يحدث حين يمتلئ: أسقط إلى الرسائل الميتة، أو ارفض المرسل، أو طبّق [الضغط العكسي](../الضغط-العكسي/).
- **لا تحجب أبدًا داخل ممثل.** النوم التزامني أو استدعاء إدخال وإخراج حاجب يعطّل كل رسالة خلفه. وفي بيئات التشغيل التي تجدول ممثلين كثيرين على خيوط قليلة، يعطّل ممثلين آخرين أيضًا.
- **احذر مع الانتظارات.** يبقي المثال الممثل مشغولًا عبر `await`، وهذا الافتراضي الآمن. وتتيح بعض بيئات التشغيل بدلًا من ذلك لممثل معالجة رسائل أخرى أثناء انتظاره («قابلية إعادة الدخول»)؛ يحسّن ذلك الإنتاجية ويعيد إدخال تداخلات يجب أن تفكر فيها.
- **أرسل رسائل غير قابلة للتغيير.** إن حملت رسالة كائنًا قابلًا للتغيير يواصل المرسل تغييره، فلديك حالة مشتركة مجددًا.
- **اجعل الرسائل متساوية القوة.** قد تسلّم بيئات تشغيل الممثلين الموزعة مرة على الأكثر أو مرة على الأقل؛ احمل معرّف طلب، كما يفعل `orderId` أعلاه، حتى تكون إعادات المحاولة غير ضارة.
- **اختر الهوية بعناية.** تنشّط بيئات تشغيل الممثلين الافتراضيين مثل Orleans ممثلًا عند الطلب بحسب الهوية، ما يزيل إدارة دورة الحياة الصريحة. وتتطلب بيئات التشغيل الكلاسيكية أن تنشئ الممثلين، وتحددهم، وتوقفهم بنفسك.
- **اختبر الممثلين آلات حالات.** غذِّ نسخة ممثل واحدة بتسلسل رسائل وأكّد الردود والحالة؛ فالضمان التسلسلي يجعل هذه الاختبارات حتمية.

## استخدامات معروفة

- Erlang وElixir على آلة BEAM الافتراضية، حيث العمليات الخفيفة، وصناديق البريد، والروابط، ومشرفو OTP لب اللغة. بنت Ericsson مقاسم الاتصالات عليها، وبنت WhatsApp الواجهة الخلفية لمراسلتها على Erlang.
- Akka، عدة أدوات الممثلين لـJVM، المستخدمة لخدمات Scala وJava.
- Microsoft Orleans، الذي قدّم الممثلين الافتراضيين لـ.NET واستُخدم في خدمات Halo عبر الإنترنت.
- Proto.Actor لـGo و.NET وKotlin، ولبنة الممثلين في Dapr.
- Ray، الذي يقدم ممثلين لأعباء عمل Python الموزعة ذات الحالة.
- Cloudflare Durable Objects، كائنات ذات حالة أحادية الخيط تُعنون بالهوية.

## أنماط ذات صلة

- [العمليات التسلسلية المتواصلة](../العمليات-التسلسلية-المتواصلة/): تمرير رسائل أيضًا، لكن العمليات مجهولة وتتحدث عبر قنوات مسماة، عادةً بتسليم تزامني؛ والممثلون مسمَّون ويرسلون لاتزامنيًا إلى صناديق البريد.
- [الكائن النشط](../الكائن-النشط/): كائن تُصفّ استدعاءات طرقه وتُنفذ على خيطه، مُرجعًا مستقبلات؛ قريب كائني التوجه لممثل واحد.
- [دعه ينهار](../دعه-ينهار/): فلسفة معالجة الأخطاء التي يجعلها إشراف الممثلين عملية.
- [شجرة المشرفين](../شجرة-المشرفين/): ينظم الممثلين في تسلسلات هرمية تعيد تشغيل الأبناء الفاشلين.
- [طابور التحديث الأحادي](../طابور-التحديث-الأحادي/): طابور واحد وخيط واحد يحدّثان الحالة، الفكرة نفسها مطبقة على مكوّن واحد.
- [الحالة المشتركة القابلة للتغيير](../الحالة-المشتركة-القابلة-للتغيير/): المشكلة التي يزيلها الممثلون.
- [المستقبل والوعد](../المستقبل-والوعد/): الطريقة المعتادة لانتظار رد ممثل.
- [مصادر الأحداث](../مصادر-الأحداث/): يومية متينة يعيد منها ممثل مُعاد تشغيله بناء حالته.

## المراجع وقراءات إضافية

- Carl Hewitt وPeter Bishop وRichard Steiger، «A Universal Modular ACTOR Formalism for Artificial Intelligence»، Proceedings of the 3rd International Joint Conference on Artificial Intelligence (IJCAI)، 1973.
- Gul Agha، *Actors: A Model of Concurrent Computation in Distributed Systems*، MIT Press، 1986.
- Joe Armstrong، «Making reliable distributed systems in the presence of software errors»، أطروحة دكتوراه، Royal Institute of Technology (KTH)، ستوكهولم، 2003.
- Joe Armstrong، *Programming Erlang: Software for a Concurrent World*، الطبعة الثانية، Pragmatic Bookshelf، 2013.
- Vaughn Vernon، *Reactive Messaging Patterns with the Actor Model*، Addison-Wesley، 2015.
- Philip A. Bernstein وSergey Bykov وAlan Geller وGabriel Kliot وJorgen Thelin، «Orleans: Distributed Virtual Actors for Programmability and Scalability»، تقرير Microsoft Research التقني MSR-TR-2014-41، 2014.
- Microsoft، «Microsoft Orleans overview». <https://learn.microsoft.com/en-us/dotnet/orleans/overview>
- توثيق Erlang/OTP، «Design Principles». <https://www.erlang.org/doc/system/design_principles.html>
- توثيق Akka، «Introduction to Actors». <https://doc.akka.io/libraries/akka-core/current/typed/actors.html>
- ويكيبيديا، «Actor model». <https://en.wikipedia.org/wiki/Actor_model>
