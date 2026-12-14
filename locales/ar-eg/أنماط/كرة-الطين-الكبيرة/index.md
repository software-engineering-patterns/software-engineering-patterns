---
title: كرة الطين الكبيرة
slug: كرة-الطين-الكبيرة
category: anti-patterns
kind: anti-pattern
summary: نظام بلا معمارية قابلة للتمييز، يمد فيه كل جزء يده إلى كل جزء آخر ولا توجد فيه بنية إلا بالصدفة.
aliases:
  - كرة الطين الكبيرة
  - مدينة الصفيح
  - معمارية السباغيتي
  - Big Ball of Mud
  - Shantytown
  - Spaghetti architecture
tags:
  - architecture
  - modularity
  - coupling
  - technical-debt
  - legacy-code
related:
  - شيفرة-السباغيتي
  - كائن-الإله
  - تدفق-الحمم
  - الكتلة-الأحادية-المعيارية
  - المعمارية-الطبقية
  - تطبيق-شجرة-التين-الخانقة
  - السياق-المحدود
  - الكتلة-الأحادية-الموزعة
---
# كرة الطين الكبيرة

## ملخص

كرة الطين الكبيرة نظام لا تستطيع رسم معماريته، لأنه لا معمارية له. تتشارك الوحدات الجداول، والمتغيرات العامة، والدوال المساعدة الخاصة بحرية؛ وتجري الاعتماديات في كل اتجاه؛ والخريطة الموثوقة الوحيدة للنظام تعيش في رؤوس من بقوا فيه أطول مدة. سمّاها Brian Foote وJoseph Yoder عام 1997 ولاحظا، على نحو مزعج، أنها على الأرجح أشيع معمارية في البرمجيات العاملة.

## أسماء أخرى

يستخدم Foote وYoder «مدينة الصفيح» (shantytown) للفكرة نفسها: مساكن بُنيت بسرعة، مما كان في المتناول، على يد أناس بلا خطة تتجاوز مأوى الليلة. وستسمع أيضًا «معمارية السباغيتي» (spaghetti architecture)، و«الكتلة الأحادية» (تُقال بتنهيدة، ولا ينبغي خلطها بـ[الكتلة الأحادية المعيارية](../الكتلة-الأحادية-المعيارية/) المصممة عمدًا)، أو ببساطة اسم المنتج.

## الأعراض

كرة الطين خاصية للنظام ككل، فتظهر الأعراض في كيفية تغيير النظام والحديث عنه، لا في ملف بعينه:

- **لا أحد يستطيع رسم المعمارية.** اطلب من ثلاثة مهندسين كبار مخطط صناديق وأسهم فتحصل على ثلاث صور مختلفة، في كلٍّ منها صندوق اسمه «core» يشير إليه كل شيء.
- **الاعتماديات تجري في كل اتجاه.** الفوترة تستورد الطلبات، والطلبات تستورد المخزون، والمخزون يستورد الفوترة. والدورات عادية. وإزالة أي وحدة تكسر الترجمة في عشرات الأماكن غير المترابطة.
- **بيانات مشتركة بلا مالك.** كل وحدة تقرأ جداول قاعدة البيانات نفسها وتكتبها. وعمود أُضيف للتقارير يغيّر سلوك الدفع لأن كليهما يصادف أنه يستخدم الصف نفسه.
- **الحالة العامة آلية التكامل.** تتواصل الوحدات عبر كائنات مفردة قابلة للتغيير، وأعلام بيئة، وذاكرات مؤقتة مشتركة بدلًا من واجهات صريحة.
- **التغييرات تتموج بشكل غير متوقع.** ميزة صغيرة تتطلب تعديلات في أماكن كثيرة، وهي رائحة [جراحة البندقية](../جراحة-البندقية/) على مستوى النظام، ولا تجد المكان الأخير إلا حين ينكسر الإنتاج.
- **مفاهيم مكررة بقواعد مختلفة قليلًا.** هناك أربع دوال تحسب إجمالي الطلب، وتختلف حول الخصومات.
- **التأهيل بالتلمذة.** لا يستطيع الموظفون الجدد تعلم النظام من الكود أو التوثيق؛ بل يتعلمونه بمرافقة أحدهم شهورًا.
- **التطوير المدفوع بالخوف.** يفضّل المهندسون إضافة فرع جديد بجانب الكود القديم على تغيير الكود القديم، لأن لا أحد يعرف ما الذي يعتمد عليه أيضًا.

## الأسباب

حرص Foote وYoder على القول إن الطين ليس ببساطة نتاج مهندسين سيئين. بل هو النتيجة الطبيعية لقوى يشعر بها كل مشروع: الوقت، والكلفة، والخبرة، والمهارة، والظهور، والتعقيد، والتغيير، والحجم. وبضع من تلك القوى تحدث معظم الضرر:

- **كود مؤقت لم يُتخلص منه.** نموذج أولي أو سكربت سريع يثبت قيمته، ويكسب مستخدمين، ويصبح الأساس. ولا شيء فيه صُمم ليحمل وزنًا.
- **نمو مجزأ بلا رعاية.** تنمو الأنظمة ميزة في كل مرة. وتحط كل ميزة حيثما كان يعيش الكود الذي احتاجته أصلًا. ودون أحد يعيد تشكيل الكل دوريًا، يصبح الشكل صدفة تاريخية. و[قوانين Lehman لتطور البرمجيات](https://en.wikipedia.org/wiki/Lehman%27s_laws_of_software_evolution) تتنبأ بهذا بالضبط: يزداد تعقيد البرنامج المتطور ما لم يُبذل عمل لتقليله.
- **المعمارية غير مرئية لمن يدفعون ثمنها.** يرى العميل الميزات، لا حدود الوحدات. وتحت ضغط المواعيد النهائية، العمل الذي لا يراه أحد هو أول ما يذهب، وتتراكم [الديون التقنية](https://en.wikipedia.org/wiki/Technical_debt).
- **دوران الموظفين.** يغادر من كانوا يعرفون لماذا وُجد حد، ويعبره الشخص التالي لأن لا شيء يمنعه.
- **لغة مجال غير واضحة.** حين لا يكون الفريق قد اتفق قط على ما «الحساب» أو «الطلب»، لا يوجد مكان مبدئي لرسم خط، فلا يُرسم خط.
- **البنية التنظيمية.** بحسب [قانون Conway](https://en.wikipedia.org/wiki/Conway%27s_law)، يميل النظام إلى عكس بنية التواصل في المؤسسة التي تبنيه. فإن عمل الجميع على كل شيء، عكس الكود ذلك.

## العواقب

- **التغيير يبطؤ كل ربع سنة.** تلتقط فرضية قدرة التصميم على التحمل (Design Stamina Hypothesis) لـFowler المنحنى: النظام بلا تصميم داخلي جيد قد يكون أسرع بناءً في البداية، لكن كلفة كل ميزة جديدة تواصل الارتفاع حتى يقضي الفريق معظم وقته في الالتفاف حول الكود.
- **الخطر صعب التقدير.** لأن لا شيء معزول، لا تستطيع التفكير في نطاق أثر تغيير. وكل إصدار مقامرة، فتصدر الفرق أقل، وهو ما يجعل كل إصدار أكبر وأخطر.
- **الاختبار مكلف.** دون فواصل بين الوحدات، الاختبارات الموثوقة الوحيدة هي من الطرف إلى الطرف، وهي بطيئة وهشة.
- **المعرفة تتركز في أشخاص قليلين.** يصبح هؤلاء الأشخاص عنق زجاجة ونقاط إخفاق منفردة.
- **توسيع الفريق لا يوسّع المخرجات.** إضافة مطورين تضيف تعارضات دمج وتنسيقًا، لأن الجميع يحرّر التشابك نفسه.
- **إعادات الكتابة تبدو مغرية وتفشل عادةً.** يحتوي الطين سنوات من قواعد العمل غير الموثقة. و[إعادة الكتابة الشاملة](../إعادة-الكتابة-الشاملة/) يجب أن تعيد اكتشافها كلها بينما يستمر النظام القديم في التغير تحتها.

يستحق تسمية كيف تختلف كرة الطين الكبيرة عن جيرانها في هذا الفهرس. [شيفرة السباغيتي](../شيفرة-السباغيتي/) تدفق تحكم متشابك داخل دالة أو وحدة؛ وكرة الطين اعتماديات متشابكة بين الوحدات، وعادةً تحتوي كثيرًا من السباغيتي. و[كائن الإله](../كائن-الإله/) صنف واحد يكدّس المسؤولية؛ وكثيرًا ما يكون اللب الكثيف للطين. و[الكتلة الأحادية الموزعة](../الكتلة-الأحادية-الموزعة/) هي ما تحصل عليه إن قسّمت كرة طين إلى خدمات دون إصلاح الاقتران: التشابك نفسه، الآن مع استدعاءات شبكة.

## مثال

هذه شريحة من الواجهة الخلفية لمتجر إلكتروني. توجد ثلاثة مجلدات (`orders`، و`inventory`، و`billing`)، وهو ما يبدو بنية، لكن المجلدات زخرفية: كلٌّ منها يمد يده إلى بيانات الآخرين ودواخلهم.

```typescript
// shared/db.ts: imported by every module
export declare const db: {
  query<T>(sql: string, params?: unknown[]): Promise<T[]>;
};
export const globals = { currentUserId: "", freeShippingPromo: false, lastOrderId: "" };

// inventory/stock.ts
import { db, globals } from "../shared/db";
import { recalculateOrderTotal } from "../orders/checkout"; // cycle

export const stockCache = new Map<string, number>();

export async function reserveStock(sku: string, qty: number): Promise<void> {
  await db.query("UPDATE products SET stock = stock - $1 WHERE sku = $2", [qty, sku]);
  stockCache.set(sku, (stockCache.get(sku) ?? 0) - qty);
  // A backorder changes the price, so inventory "helps" by fixing the order.
  if ((stockCache.get(sku) ?? 0) < 0) await recalculateOrderTotal(globals.lastOrderId);
}

// orders/checkout.ts
import { db, globals } from "../shared/db";
import { reserveStock, stockCache } from "../inventory/stock";
import { issueInvoice } from "../billing/invoices";

export async function checkout(cartId: string): Promise<string> {
  const [cart] = await db.query<{ id: string; items_json: string }>(
    "SELECT id, items_json FROM carts WHERE id = $1", [cartId]);
  const items: { sku: string; qty: number }[] = JSON.parse(cart.items_json);

  const orderId = crypto.randomUUID();
  globals.lastOrderId = orderId; // read later by inventory and billing
  await db.query("INSERT INTO orders (id, user_id, status) VALUES ($1, $2, 'new')",
    [orderId, globals.currentUserId]);

  for (const item of items) {
    if (!stockCache.has(item.sku)) {
      // Reads inventory's table directly because the cache was cold once in 2021.
      const [row] = await db.query<{ stock: number }>("SELECT stock FROM products WHERE sku = $1", [item.sku]);
      stockCache.set(item.sku, row.stock);
    }
    await reserveStock(item.sku, item.qty);
  }
  await recalculateOrderTotal(orderId);
  await issueInvoice(); // which order? the one in globals, hopefully
  return orderId;
}

export async function recalculateOrderTotal(orderId: string): Promise<void> {
  const shipping = globals.freeShippingPromo ? 0 : 499;
  await db.query(
    "UPDATE orders SET total_cents = (SELECT SUM(price_cents * qty) FROM order_lines WHERE order_id = $1) + $2 WHERE id = $1",
    [orderId, shipping]);
}

// billing/invoices.ts
import { db, globals } from "../shared/db";

export async function issueInvoice(): Promise<void> {
  const [order] = await db.query<{ id: string; total_cents: number }>(
    "SELECT id, total_cents FROM orders WHERE id = $1", [globals.lastOrderId]);
  // Billing also flips order status, because that was the quickest place to add it.
  await db.query("UPDATE orders SET status = 'invoiced' WHERE id = $1", [order.id]);
  await db.query("INSERT INTO invoices (order_id, amount_cents) VALUES ($1, $2)", [order.id, order.total_cents]);
}
```

لا سطر من هذه فاحش وحده. وكلٌّ منها كان إصلاحًا محليًا معقولًا. ومعًا تنتج نظامًا يستطيع فيه دفعان متزامنان فوترة الطلب الخاطئ عبر `globals.lastOrderId`، ولا يمكن فيه تحميل المخزون والطلبات أو اختبارهما دون بعضهما، وتملك فيه ثلاث وحدات العمود `orders.status`. اسأل «من المسموح له بتغيير إجمالي طلب؟» والإجابة الصادقة «أي أحد».

## الحل بعد إعادة الهيكلة

لا تصلح كرة طين بإعادة كتابة. بل تصلحها بالطريقة التي يقترحها Foote وYoder: أبقها تعمل، واكنس أسوأ الفوضى خلف واجهة، وأنمِ البنية قطعة قطعة. والهدف عادةً [الكتلة الأحادية المعيارية](../الكتلة-الأحادية-المعيارية/): وحدة نشر واحدة، بوحدات تملك بياناتها ولا تتواصل إلا عبر واجهات منشورة.

```typescript
// inventory/index.ts: the only file other modules may import
export interface Inventory {
  reserve(orderId: string, lines: ReadonlyArray<{ sku: string; qty: number }>): Promise<"reserved" | "backordered">;
}

// billing/index.ts
export interface OrderPlaced { orderId: string; customerId: string; totalCents: number }
export interface Billing {
  onOrderPlaced(event: OrderPlaced): Promise<void>;
}

// orders/checkout.ts: orders owns the orders tables and nothing else
import type { Inventory } from "../inventory";
import type { OrderPlaced } from "../billing";

export interface OrderStore {
  loadCart(cartId: string): Promise<{ customerId: string; lines: { sku: string; qty: number; priceCents: number }[] }>;
  saveOrder(order: { id: string; customerId: string; totalCents: number; status: "placed" | "backordered" }): Promise<void>;
}

export class CheckoutService {
  constructor(
    private readonly store: OrderStore,
    private readonly inventory: Inventory,
    private readonly publish: (event: OrderPlaced) => Promise<void>,
  ) {}

  async checkout(cartId: string, freeShipping: boolean): Promise<string> {
    const cart = await this.store.loadCart(cartId);
    const orderId = crypto.randomUUID();
    const subtotal = cart.lines.reduce((sum, l) => sum + l.priceCents * l.qty, 0);
    const totalCents = subtotal + (freeShipping ? 0 : 499);

    const reservation = await this.inventory.reserve(orderId, cart.lines);
    const status = reservation === "reserved" ? "placed" : "backordered";
    await this.store.saveOrder({ id: orderId, customerId: cart.customerId, totalCents, status });
    await this.publish({ orderId, customerId: cart.customerId, totalCents });
    return orderId;
  }
}

// architecture/boundaries.ts: run in CI so the structure stays real
const allowed: Record<string, readonly string[]> = {
  orders: ["inventory", "billing", "shared"],
  inventory: ["shared"],
  billing: ["shared"],
  shared: [],
};

export function boundaryViolations(imports: ReadonlyArray<{ from: string; to: string; path: string }>): string[] {
  return imports
    .filter(({ from, to, path }) =>
      from !== to && (!allowed[from]?.includes(to) || !/^\.\.\/[a-z]+(\/index)?$/.test(path)))
    .map(({ from, to, path }) => `${from} -> ${to} via "${path}"`);
}

// Usage in a test, fed by whatever import graph tool you already run:
console.assert(boundaryViolations([{ from: "inventory", to: "orders", path: "../orders/checkout" }]).length === 1);
```

ما تغير ليس كمية الكود بل اتجاه المعرفة. تسأل الطلبات المخزون سؤالًا عبر واجهة وتتعلم إجابة؛ ولم تعد تكتب في جدول المنتجات. وتتفاعل الفوترة مع حدث `OrderPlaced` وتملك حالتها الخاصة، فلم تعد الطلبات تحتاج إلى معرفة أن الفوترة موجودة. وتنتقل البيانات لكل طلب معاملاتٍ بدلًا من المرور عبر `globals`. ويحوّل فحص الحدود المعمارية من مخطط إلى شيء يفرضه البناء، وهو النوع الوحيد من المعمارية الذي ينجو من دوران الموظفين.

تسلسل عملي للأنظمة الحقيقية:

1. **ثبّت أولًا.** غلّف أخطر التدفقات بمجموعات [اختبار التوصيف](../اختبار-التوصيف/) حتى تستطيع تغيير البنية دون تغيير السلوك.
2. **سمِّ المجالات.** أدر جلسة [عصف الأحداث](../عصف-الأحداث/) أو ما يشبهها، واتفقوا على حدود [السياق المحدود](../السياق-المحدود/) ومفرداتها.
3. **اختر حدًا واحدًا واجعله حقيقيًا.** أعطِ الوحدة ملف فهرس، وانقل جداولها إلى ملكيتها، ووجّه الوحدات الأخرى عبر الواجهة. وأضف فحص الاستيراد حتى لا يتراجع.
4. **اكنس البقية تحت السجادة، عمدًا.** يعني «Sweeping It Under the Rug» لـFoote وYoder وضع واجهة أمام أسوأ منطقة حتى تتوقف الفوضى عن الانتشار، حتى قبل أن تنظفها.
5. **أنمِ الميزات الجديدة خارج الطين.** استخدم نهج [تطبيق شجرة التين الخانقة](../تطبيق-شجرة-التين-الخانقة/) أو [التفرع بالتجريد](../التفرع-بالتجريد/) حتى يحط الكود الجديد في وحدات مهيكلة ويتقاعد الكود القديم مع انتقال المستدعين.
6. **احتفظ براعٍ.** يجب أن يملك أحد شكل النظام عبر الوقت، وإلا أنتج النمو المجزأ الطين مجددًا.

قاوم الرغبة في القفز مباشرة إلى الخدمات المصغرة. فتقسيم كرة طين إلى خدمات دون فصل ملكية البيانات أولًا يعطيك [الكتلة الأحادية الموزعة](../الكتلة-الأحادية-الموزعة/)، بكل الاقتران وبلا أي من التصحيح داخل العملية.

## متى تستخدمه

كرة الطين ليست أبدًا شيئًا تسعى إليه، لكن تحمّل بعض الطين كثيرًا ما يكون القرار الصحيح:

- **النماذج الأولية والتجارب المؤقتة.** إن كان الكود موجودًا للإجابة عن سؤال وسيُحذف، فالبنية جهد مهدور. و«Throwaway Code» لـFoote وYoder نمط مشروع، ما دمت تتخلص منه فعلًا.
- **اكتشاف المنتج المبكر.** حين لا تعرف بعد ما هو المجال، كثيرًا ما تكون الحدود السابقة لأوانها حدودًا خاطئة. وقاعدة كود صغيرة طينية يفهمها شخص أو اثنان تمامًا قد تكون أرخص من قاعدة مقسّمة إلى وحدات بشكل خاطئ.
- **الأنظمة القريبة من نهاية عمرها.** إن كان النظام سيتقاعد خلال أشهر، فاستثمر في الاحتواء والمراقبة، لا إعادة الهيكلة.
- **الأدوات الداخلية الصغيرة جدًا.** بضع مئات من الأسطر يستخدمها فريق واحد نادرًا ما تحتاج حدود وحدات صريحة.

## متى لا تستخدمه

- **حين يعمل أكثر من فريق في قاعدة الكود.** دون حدود، تدوس الفرق على بعضها باستمرار ولا يستطيع أحد امتلاك أي شيء.
- **حين يُتوقع أن يعيش النظام سنوات.** تواصل كلفة كل تغيير الارتفاع، وكذلك كلفة إدخال البنية لاحقًا.
- **حين تهم الصحة أكثر من السرعة.** المدفوعات، والبيانات الطبية، وأي شيء منظَّم تحتاج القدرة على التفكير في من يستطيع تغيير ماذا.
- **حين تخطط لاستخراج خدمات.** الحدود الواضحة داخل العملية شرط مسبق لتقسيم خدمات سليم، لا ناتج جانبي له.
- **حين يكون للنموذج الأولي عملاء.** تلك هي اللحظة التي يتوقف فيها الكود المؤقت عن كونه مؤقتًا، واللحظة لبدء إعادة تشكيله.

## أنماط ذات صلة

- [شيفرة السباغيتي](../شيفرة-السباغيتي/): تدفق تحكم متشابك داخل وحدات الكود؛ وكرة الطين هي الفوضى نفسها على مستوى الوحدات والبيانات.
- [كائن الإله](../كائن-الإله/): صنف واحد يركّز كل شيء، يوجد كثيرًا في قلب الطين.
- [تدفق الحمم](../تدفق-الحمم/): كود متصلب غير مفسَّر لا يجرؤ أحد على إزالته، من الرواسب التي تتكون منها كرة الطين.
- [الكتلة الأحادية المعيارية](../الكتلة-الأحادية-المعيارية/): الهدف السليم الأكثر شيوعًا حين تحفر خروجًا من الطين.
- [المعمارية الطبقية](../المعمارية-الطبقية/): بنية بسيطة مفهومة على نطاق واسع تُفرض حين لا توجد بنية.
- [تطبيق شجرة التين الخانقة](../تطبيق-شجرة-التين-الخانقة/): استراتيجية الاستبدال التدريجي التي تتجنب إعادة كتابة خطرة.
- [السياق المحدود](../السياق-المحدود/): الطريقة الموجهة بالمجال لتقرير أين تنتمي حدود الوحدات.
- [الكتلة الأحادية الموزعة](../الكتلة-الأحادية-الموزعة/): نتيجة تقسيم الطين إلى خدمات دون فك تشابكه أولًا.

## المراجع وقراءات إضافية

- Brian Foote وJoseph Yoder، «Big Ball of Mud»، Fourth Conference on Pattern Languages of Programs (PLoP '97)، 1997؛ نُشرت لاحقًا في *Pattern Languages of Program Design 4*، Addison-Wesley، 2000. الورقة الأصلية، وتشمل Throwaway Code وPiecemeal Growth وKeep It Working وShearing Layers وSweeping It Under the Rug وReconstruction. <https://www.laputan.org/mud/>
- William J. Brown وRaphael C. Malveau وHays W. McCormick III وThomas J. Mowbray، *AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*، Wiley، 1998. أنماط مضادة على مستوى المعمارية كثيرًا ما ترافق الطين. <https://www.wiley.com/en-us/shop/general-introductory-computer-science/antipatterns-refactoring-software-architectures-and-projects-in-crisis-p-9780471197133>
- Martin Fowler، «Design Stamina Hypothesis»، martinfowler.com، 2007. <https://martinfowler.com/bliki/DesignStaminaHypothesis.html>
- Martin Fowler، «Strangler Fig Application»، martinfowler.com. <https://martinfowler.com/bliki/StranglerFigApplication.html>
- Michael C. Feathers، *Working Effectively with Legacy Code*، Prentice Hall، 2004. تقنيات لإضافة فواصل واختبارات إلى كود لا يملك أيًّا منهما.
- Eric Evans، *Domain-Driven Design: Tackling Complexity in the Heart of Software*، Addison-Wesley، 2003. السياقات المحدودة وخرائط السياق لرسم الحدود في نظام قائم.
- John Ousterhout، *A Philosophy of Software Design*، Yaknyam Press، 2018. عن التعقيد بوصفه تراكم الاعتماديات والغموض.
- Meir M. Lehman، «Programs, Life Cycles, and Laws of Software Evolution»، *Proceedings of the IEEE*، 1980. الأساس التجريبي لعبارة «يزداد التعقيد ما لم يُبذل عمل لتقليله».
- Wikipedia، «Anti-pattern». <https://en.wikipedia.org/wiki/Anti-pattern>
