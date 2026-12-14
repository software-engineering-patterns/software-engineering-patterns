---
title: الحالة المشتركة القابلة للتغيير
slug: الحالة-المشتركة-القابلة-للتغيير
category: anti-patterns
kind: anti-pattern
summary: بيانات تستطيع عدة خيوط، أو مهام، أو طلبات متزامنة قراءتها وتغييرها كلاهما دون مالك واضح أو تنسيق، ما ينتج تسابقات، وتحديثات ضائعة، وأخطاء يصعب إعادة إنتاجها.
aliases:
  - الحالة المشتركة القابلة للتغيير
  - الحالة المشتركة غير المتزامنة
  - الحالة العامة المشتركة
  - Shared Mutable State
  - Unsynchronized Shared State
  - Shared Global State
tags:
  - concurrency
  - state-management
  - thread-safety
  - immutability
related:
  - البيانات-القابلة-للتغيير
  - البيانات-العامة
  - الكائن-غير-القابل-للتغيير
  - نموذج-الممثلين
  - كائن-المراقب
  - النسخ-عند-الكتابة
  - التحكم-المتفائل-في-التزامن
  - المفرد
---
# الحالة المشتركة القابلة للتغيير

## ملخص

الحالة المشتركة القابلة للتغيير بيانات يستطيع أكثر من تدفق تحكم متزامن بلوغها وتغييرها: خيوط في خدمة Java، أو دوال `async` متداخلة في Node.js، أو طلبات تعالجها العملية نفسها، أو عمال يتشاركون الذاكرة. وكل قطعة معقولة وحدها؛ والتركيبة هي المشكلة. فحين يقرأ تدفقان البيانات نفسها ويكتبانها دون تنسيق، تعتمد النتيجة على التوقيت، فتحصل على تحديثات ضائعة، وكائنات محدّثة جزئيًا، وبيانات من مستخدم تتسرب إلى طلب مستخدم آخر.

## أسماء أخرى

الحالة المشتركة غير المتزامنة، والحالة العامة المشتركة. ويلخص مجتمع Rust القاعدة التي تخرقها بـ«aliasing XOR mutability» (التسمية المستعارة أو قابلية التغيير حصريًا): قد يكون للقيمة قرّاء كثيرون أو كاتب واحد، لا الاثنان معًا أبدًا. ويطرح Brian Goetz وشركاؤه في التأليف الفكرة نفسها في بداية *Java Concurrency in Practice* (2006): حين تصل عدة خيوط إلى متغير حالة قابل للتغيير دون تزامن، يكون البرنامج معطوبًا، وتصلحه بعدم مشاركة المتغير، أو بجعله غير قابل للتغيير، أو بمزامنة كل وصول.

هذا المدخل عن خطر التزامن. وتصف روائح الكود المجاورة [البيانات القابلة للتغيير](../البيانات-القابلة-للتغيير/) و[البيانات العامة](../البيانات-العامة/) من *Refactoring* لـFowler المكونات نفسها في كود بخيط واحد، حيث الكلفة أساسًا في الفهم: لا تستطيع معرفة من غيّر قيمة. والحالة المشتركة القابلة للتغيير ما تصبحه تلك الروائح حالما يعمل شيئان في الوقت نفسه.

## الأعراض

- **أخطاء هايزنبرغ.** إخفاقات تختفي حين تضيف تسجيلًا أو تربط مصححًا، لأن ذلك يغيّر التوقيت. والمصطلح تلاعب لفظي بمبدأ عدم اليقين لهايزنبرغ؛ انظر [Heisenbug](https://en.wikipedia.org/wiki/Heisenbug).
- **تحديثات ضائعة ومجاميع مستحيلة.** يصبح المخزون سالبًا، وتعدّ العدادات أقل، ويحصل عميلان على المقعد نفسه، ويختل رصيد بمعاملة واحدة بالضبط.
- **بيانات من المستخدم الخطأ.** تحتوي استجابة اسم مستأجر آخر أو معرّف طلب آخر، عادةً تحت الحمل.
- **مشكلات فقط تحت الحمل أو في الإنتاج.** كل شيء يعمل في تشغيل محلي لمستخدم واحد وينكسر مع 50 طلبًا متزامنًا.
- **اختبارات متقلبة حول التزامن.** اختبارات تنجح وحدها وتفشل بالتوازي، أو تفشل مرة في مئة تشغيل. انظر [الاختبار المتقلب](../الاختبار-المتقلب/).
- **أقفال دفاعية في كل مكان.** كود مرشوش باستدعاءات `synchronized` أو المزاليج لا يستطيع أحد تبريرها، إضافة إلى الجمود والتنافس اللذين تسببهما.
- **متغيرات `let` على مستوى الوحدة أو مفردات قابلة للتغيير** تحمل بيانات لكل طلب مثل «المستخدم الحالي»، أو «المستأجر الحالي»، أو «المعاملة الحالية».

## الأسباب

- **معاملة التزامن كفكرة لاحقة.** الكود المكتوب لمستدعٍ واحد في كل مرة يُشغَّل لاحقًا بمجمّع خيوط، أو إطار ويب غير متزامن، أو بيئة تشغيل بلا خوادم تعيد استخدام النسخ.
- **راحة المتغيرات العامة.** خريطة على مستوى الوحدة أو [المفرد](../المفرد/) أسهل مكان لتخزين البيانات مؤقتًا أو خبء «الطلب الحالي»، وتعمل تمامًا في عرض توضيحي.
- **سوء فهم بيئة التشغيل.** «JavaScript أحادية الخيط، فلا توجد تسابقات» نصف صحيح. لا توجد في JavaScript تسابقات بيانات على الكائنات العادية، لكن كل `await` نقطة تعمل فيها مهام أخرى، فتسلسل افحص ثم تصرف يمتد عبر `await` [حالة تسابق](https://en.wikipedia.org/wiki/Race_condition).
- **التسمية المستعارة.** إعادة مصفوفة أو خريطة داخلية من طريقة تسلّم مرجعًا قابلًا للتغيير. وتسمي مدونة Fowler النسخة أحادية الخيط خطأ تسمية مستعارة (aliasing bug)؛ ومع التزامن يصبح تسابقًا.
- **افحص ثم تصرف، واقرأ ثم عدّل ثم اكتب.** «إن كان المخزون كافيًا، أنقصه» و`count = count + 1` خطوتان أو ثلاث يجب أن تحدث كواحدة. ودون [الذرية](https://en.wikipedia.org/wiki/Linearizability)، يستطيع تدفق آخر التسلل بينها. وهذا الشكل نفسه لخطأ الأمن [وقت الفحص إلى وقت الاستخدام](https://en.wikipedia.org/wiki/Time_of_check_to_time_of_use).
- **التوسع الأفقي دون إعادة التفكير في الحالة.** ذاكرة مؤقتة في الذاكرة كانت مصدر الحقيقة على خادم واحد تصبح خاطئة لحظة بدء نسخة ثانية.

## العواقب

- **بيانات تالفة.** تبلغ التحديثات الضائعة والثوابت غير المتسقة قاعدة البيانات ودفتر الحسابات، حيث يكون إيجادها وإصلاحها مكلفًا.
- **حوادث أمن وخصوصية.** تتسرب البيانات لكل طلب في المتغيرات المشتركة بين المستخدمين.
- **عيوب غير قابلة لإعادة الإنتاج.** يعتمد الخطأ على تداخل محدد، فيظهر في الإنتاج عند ذروة الحركة ولا يظهر أبدًا على آلة مطور. وكلفة التصحيح عالية جدًا.
- **الخوف من التغيير.** يخاف الناس لمس كود لا يستطيعون التفكير فيه، فيتكلس.
- **إخفاقات متعلقة بالأقفال.** إصلاح التسابقات قطعة قطعة بالأقفال يُدخل الجمود، وانعكاس الأولوية، وانهيار الإنتاجية تحت التنافس.
- **توسع محجوب.** لا تستطيع تشغيل مزيد من النسخ أو الخيوط بأمان، فيتوقف عمل الأداء.

## مثال

تبيع خدمة تذاكر تذاكر دخول عام. تضبط برمجية وسيطة العميل الحالي، ويفحص كود الحجز المخزون، ويضع حجزًا على الدفع، ثم ينقص المخزون.

```typescript
// tickets.ts
export interface PaymentHolds { hold(customerId: string, cents: number): Promise<string> }
export interface Reservation { holdId: string; customerId: string; sku: string; quantity: number }

const PRICE_CENTS = 5_000;
export const stock = new Map<string, number>([["GA-2030-06-01", 2]]);
export const reservations: Reservation[] = [];
let currentCustomerId = "anonymous";

// Called by request middleware before the handler runs.
export function setCurrentCustomer(id: string): void { currentCustomerId = id; }

export async function reserve(sku: string, quantity: number, payments: PaymentHolds): Promise<Reservation> {
  const available = stock.get(sku) ?? 0;
  if (available < quantity) throw new Error(`Sold out: ${sku}`);

  const holdId = await payments.hold(currentCustomerId, quantity * PRICE_CENTS); // other requests run here

  stock.set(sku, available - quantity);
  const reservation = { holdId, customerId: currentCustomerId, sku, quantity };
  reservations.push(reservation);
  return reservation;
}

export function allReservations(): Reservation[] { return reservations; } // hands out the live array
```

يصل طلبان متقاربان:

```typescript
import { allReservations, reserve, setCurrentCustomer, stock, type PaymentHolds } from "./tickets.js";

const payments: PaymentHolds = {
  async hold(customerId, cents) {
    await new Promise((r) => setTimeout(r, 20)); // network latency
    return `hold-${customerId}-${cents}`;
  },
};

setCurrentCustomer("alice");
const forAlice = reserve("GA-2030-06-01", 2, payments);
setCurrentCustomer("bob");
const forBob = reserve("GA-2030-06-01", 2, payments);

console.log(await Promise.all([forAlice, forBob]));
// [ { holdId: 'hold-alice-10000', customerId: 'bob', ... },
//   { holdId: 'hold-bob-10000',   customerId: 'bob', ... } ]
console.log(stock.get("GA-2030-06-01")); // 0, after selling 4 tickets out of 2

allReservations().length = 0; // any caller can wipe the live list
```

تأتي ثلاثة أخطاء متمايزة من سبب واحد:

1. **تحديث ضائع (بيع زائد).** يقرأ الطلبان `available = 2` قبل أن يبلغ أيٌّ منهما `stock.set`، فينجح كلاهما ويكتب كلاهما 0. فتُباع أربع تذاكر لقسم في المكان فيه اثنتان.
2. **تسرب السياق.** يُقرأ `currentCustomerId` مجددًا بعد `await`، وحينها تكون البرمجية الوسيطة لـBob قد كتبت فوقه. فيُسجَّل حجز Alice المدفوع باسم Bob.
3. **التسمية المستعارة.** تعيد `allReservations` المصفوفة الداخلية، فنقطة نهاية تقارير ترتب نتيجتها أو تفرغها تغيّر بيانات الخدمة نفسها.

لا خيوط معنية. والكود نفسه في Java أو Go، بخيوط حقيقية، سيضيف قراءات ممزقة ومشكلات رؤية الذاكرة فوق ذلك.

## الحل بعد إعادة الهيكلة

إصلاحات Goetz الثلاثة هي القائمة: لا تشارك، أو شارك البيانات غير القابلة للتغيير فقط، أو نسّق كل وصول. وعمليًا تجمعها. أعطِ كل قطعة حالة قابلة للتغيير مالكًا واحدًا، واجعل كل ما يعبر حدًا غير قابل للتغيير، واجعل كل فحص وتحديث خطوة ذرية واحدة.

```typescript
// tickets.ts
export interface PaymentHolds { hold(customerId: string, cents: number): Promise<string> }
export interface Reservation {
  readonly holdId: string;
  readonly customerId: string;
  readonly sku: string;
  readonly quantity: number;
}
export interface RequestContext { readonly customerId: string }

const PRICE_CENTS = 5_000;

// Owns the counts. Every method is synchronous, so in JavaScript's event loop
// each call runs to completion with no other task interleaving.
export class Inventory {
  readonly #onHand: Map<string, number>;
  constructor(initial: Iterable<readonly [string, number]>) { this.#onHand = new Map(initial); }

  tryTake(sku: string, quantity: number): boolean {
    const available = this.#onHand.get(sku) ?? 0;
    if (available < quantity) return false;
    this.#onHand.set(sku, available - quantity);
    return true;
  }

  giveBack(sku: string, quantity: number): void {
    this.#onHand.set(sku, (this.#onHand.get(sku) ?? 0) + quantity);
  }

  snapshot(): ReadonlyMap<string, number> { return new Map(this.#onHand); }
}

export class TicketDesk {
  readonly #reservations: Reservation[] = [];
  constructor(private readonly inventory: Inventory, private readonly payments: PaymentHolds) {}

  // Context is a parameter, not a global, so it cannot change under us.
  async reserve(ctx: RequestContext, sku: string, quantity: number): Promise<Reservation> {
    if (!this.inventory.tryTake(sku, quantity)) throw new Error(`Sold out: ${sku}`);
    try {
      const holdId = await this.payments.hold(ctx.customerId, quantity * PRICE_CENTS);
      const reservation: Reservation = Object.freeze({ holdId, customerId: ctx.customerId, sku, quantity });
      this.#reservations.push(reservation);
      return reservation;
    } catch (err) {
      this.inventory.giveBack(sku, quantity); // compensate if the hold fails
      throw err;
    }
  }

  reservations(): readonly Reservation[] { return [...this.#reservations]; }
}
```

```typescript
import { Inventory, TicketDesk, type PaymentHolds } from "./tickets.js";

const payments: PaymentHolds = {
  async hold(customerId, cents) {
    await new Promise((r) => setTimeout(r, 20));
    return `hold-${customerId}-${cents}`;
  },
};

const desk = new TicketDesk(new Inventory([["GA-2030-06-01", 2]]), payments);
const results = await Promise.allSettled([
  desk.reserve({ customerId: "alice" }, "GA-2030-06-01", 2),
  desk.reserve({ customerId: "bob" }, "GA-2030-06-01", 2),
]);
console.log(results.map((r) => (r.status === "fulfilled" ? r.value.customerId : String(r.reason))));
// [ 'alice', 'Error: Sold out: GA-2030-06-01' ]
console.log(desk.reservations().length); // 1, and callers get a copy
```

ما الذي تغير:

- **مالك واحد، وعمليات ذرية.** `Inventory` الكود الوحيد الذي يلمس الأعداد، و`tryTake` يفحص وينقص في خطوة متزامنة واحدة. ويقبع `await` الآن بعد أخذ المخزون بالفعل، مع `giveBack` تعويضي إن فشل الدفع. وفي لغة بخيوط، سيحرس الصنف نفسه طرقه بقفل، وهو نمط [كائن المراقب](../كائن-المراقب/).
- **لا سياق محيط.** ينتقل العميل معاملًا. وحين يكون تمرير معامل عبر طبقات كثيرة غير عملي، استخدم آلية لكل مهمة مثل `AsyncLocalStorage` في Node أو تخزين محلي للخيط، ولا تستخدم أبدًا متغير وحدة.
- **قيم غير قابلة للتغيير عند الحد.** الحجوزات [الكائن غير القابل للتغيير](../الكائن-غير-القابل-للتغيير/) مجمّدة، والمجموعات تُعاد نسخًا. ويستطيع المستدعون القراءة بحرية دون تنسيق. وللمجموعات كثيرة القراءة، يعطي [النسخ عند الكتابة](../النسخ-عند-الكتابة/) الضمان نفسه دون النسخ في كل قراءة.

هذا يصلح التسابق داخل عملية واحدة. وحالما تشغّل نسختين، يكون المخزون في الذاكرة خاطئًا مهما حرسته بعناية، لأن لكل نسخة نسختها. فانقل الحالة المشتركة إلى النظام المبني لتنسيقها، واجعل التحديث شرطيًا:

```typescript
interface Sql { query(text: string, params: unknown[]): Promise<{ rowCount: number | null }> }

export async function tryTakeInDb(db: Sql, sku: string, quantity: number): Promise<boolean> {
  const result = await db.query(
    "UPDATE ticket_stock SET on_hand = on_hand - $1 WHERE sku = $2 AND on_hand >= $1",
    [quantity, sku],
  );
  return result.rowCount === 1;
}
```

تؤدي قاعدة البيانات الفحص والإنقاص كتعليمة ذرية واحدة. وللتحديثات التي تحتاج قراءة أولًا، استخدم أعمدة الإصدار و[التحكم المتفائل في التزامن](../التحكم-المتفائل-في-التزامن/). وللحالة ذات الثوابت المعقدة والكتّاب الكثيرين، فكّر في [نموذج الممثلين](../نموذج-الممثلين/): يملك ممثل واحد الحالة ويعالج الرسائل واحدة في كل مرة، فلا تُشارك الحالة أبدًا، بل الرسائل فقط.

## متى تستخدمه

الحالة المشتركة القابلة للتغيير أحيانًا الأداة الصحيحة، ما دامت مقصودة، ومملوكة، ومنسقة:

- **بنى البيانات الحرجة للأداء.** الطوابير، والذاكرات المؤقتة، والعدادات المتزامنة داخل بيئات التشغيل وقواعد البيانات تتشارك الذاكرة عن قصد، يبنيها متخصصون بالعمليات الذرية واستدلال دقيق حول ترتيب الذاكرة (`java.util.concurrent` في Java المثال المرجعي). واستخدم هذه المكتبات بدلًا من صنع خاصتك.
- **العمل العددي المتوازي.** العمال الذين يقسمون مخزنًا كبيرًا إلى مناطق منفصلة (مثلًا `SharedArrayBuffer` مع `Atomics` في JavaScript) يتجنبون نسخ غيغابايتات من البيانات. ولكل منطقة مع ذلك كاتب واحد بالضبط في كل مرة.
- **الإعدادات والذاكرات المؤقتة على مستوى العملية كثيرة القراءة** التي تُكتب مرة عند البدء، أو تُستبدل كاملة بتبديل مرجع ذري، فيرى القرّاء دائمًا نسخة كاملة.
- **الأدوات والنصوص البرمجية أحادية الخيط** حيث لا شيء يعمل بالتزامن. وحينها لديك، على الأكثر، الرائحتان الأخف [البيانات القابلة للتغيير](../البيانات-القابلة-للتغيير/) و[البيانات العامة](../البيانات-العامة/).

## متى لا تستخدمه

- **للبيانات لكل طلب أو لكل مستخدم.** المستخدم الحالي، والمستأجر، والإعداد المحلي، والمعاملة تنتمي إلى المعاملات أو السياق المحلي للمهمة، لا أبدًا إلى متغيرات الوحدة أو المفردات.
- **حين يمتد فحص وتحديث عبر `await` أو تحرير قفل.** اجعل الزوج ذريًا أو عوّض عن الإخفاق.
- **حين يجب أن تكون البيانات صحيحة عبر النسخ.** الحالة في الذاكرة في خدمة موسعة أفقيًا ذاكرة مؤقتة في أحسن الأحوال؛ أبقِ مصدر الحقيقة في مخزن بمعاملات أو تحديثات شرطية.
- **حين تعيد مجموعات أو كائنات داخلية.** أعِد نسخًا أو عروضًا غير قابلة للتغيير.
- **حين لا تستطيع تسمية المالك.** إن لم يستطع أحد قول أي مكون مسموح له بتغيير البيانات، فالتصميم يحتاج مالكًا قبل أن يحتاج قفلًا.

## أنماط ذات صلة

- [البيانات القابلة للتغيير](../البيانات-القابلة-للتغيير/): رائحة الكود لبيانات تتغير من أماكن كثيرة؛ والحالة المشتركة القابلة للتغيير تضيف إليها التزامن.
- [البيانات العامة](../البيانات-العامة/): رائحة البيانات القابلة للبلوغ من أي مكان، ناقل شائع للحالة المشتركة القابلة للتغيير.
- [الكائن غير القابل للتغيير](../الكائن-غير-القابل-للتغيير/): الحالة التي لا تتغير يمكن مشاركتها دون تنسيق.
- [نموذج الممثلين](../نموذج-الممثلين/): يتجنب المشاركة بإعطاء كل قطعة حالة مالكًا واحدًا يعالج الرسائل بالتتابع.
- [كائن المراقب](../كائن-المراقب/): ينسق الوصول بحراسة طرق كائن بقفل.
- [النسخ عند الكتابة](../النسخ-عند-الكتابة/): يتيح لقرّاء كثيرين تشارك قيمة بينما يعمل الكتّاب على نسخ خاصة.
- [التحكم المتفائل في التزامن](../التحكم-المتفائل-في-التزامن/): يكتشف التحديثات المتعارضة للبيانات المشتركة وقت الإيداع.
- [المفرد](../المفرد/): مسكن متكرر للحالة المشتركة القابلة للتغيير العرضية.

## المراجع وقراءات إضافية

- Brian Goetz وTim Peierls وJoshua Bloch وJoseph Bowbeer وDavid Holmes وDoug Lea، *Java Concurrency in Practice*، Addison-Wesley، 2006. أمان الخيوط، والذرية، والرؤية، والطرق الثلاث لإصلاح المشاركة غير الآمنة. <https://jcip.net/>
- Maurice Herlihy وNir Shavit، *The Art of Multiprocessor Programming*، Morgan Kaufmann، 2008. نظرية قابلية الخطية وبنى البيانات المتزامنة.
- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018. رائحتا Mutable Data وGlobal Data. <https://refactoring.com/>
- Martin Fowler، «Aliasing Bug»، martinfowler.com. <https://martinfowler.com/bliki/AliasingBug.html>
- Ben Moseley وPeter Marks، «Out of the Tar Pit»، 2006. يحاجج بأن الحالة القابلة للتغيير المصدر الرئيسي للتعقيد العرضي.
- Steve Klabnik وCarol Nichols، *The Rust Programming Language*، فصل «Fearless Concurrency». كيف تمنع قواعد الملكية تسابقات البيانات وقت الترجمة. <https://doc.rust-lang.org/book/ch16-00-concurrency.html>
- توثيق Node.js، «Asynchronous context tracking» (`AsyncLocalStorage`). <https://nodejs.org/api/async_context.html>
- MDN Web Docs، «SharedArrayBuffer». <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/SharedArrayBuffer>
- Wikipedia، «Thread safety». <https://en.wikipedia.org/wiki/Thread_safety>
