---
title: واجهة المستخدم المتفائلة
slug: واجهة-المستخدم-المتفائلة
category: user-interface
kind: pattern
summary: أظهر النتيجة المتوقعة لإجراء المستخدم فورًا، وأرسل الطلب في الخلفية، ثم وفّق أو تراجع حين يجيب الخادم.
aliases:
  - واجهة المستخدم المتفائلة
  - التحديثات المتفائلة
  - العرض المتفائل
  - Optimistic UI
  - Optimistic Updates
  - Optimistic Rendering
tags:
  - perceived-performance
  - state-management
  - client-server
  - user-experience
related:
  - شاشة-الهيكل-العظمي
  - التحكم-المتفائل-في-التزامن
  - مفتاح-عدم-التكرار
  - إعادة-المحاولة
  - المعاملة-التعويضية
  - التحسين-التدريجي
  - فلَكس
  - الأمر
---
# واجهة المستخدم المتفائلة

## ملخص

تحدّث واجهة المستخدم المتفائلة الشاشة كأن إجراء المستخدم نجح أصلًا، قبل أن يؤكده الخادم. ويعمل الطلب في الخلفية. وحين يرد الخادم، يستبدل العميل تخمينه بالنتيجة المعتمدة، أو، إن فشل الطلب، يتراجع عن التغيير ويخبر المستخدم. ولأن معظم الإجراءات تنجح، لا يرى معظم المستخدمين إلا واجهة تستجيب فورًا.

## أسماء أخرى

التحديثات المتفائلة، والعرض المتفائل. وتستخدم المكتبات هذه الأسماء للآلية نفسها: `optimisticResponse` في Apollo Client، والخطاف `useOptimistic` في React، وأدلة التحديثات المتفائلة في TanStack Query.

## الغرض

إزالة كمون الشبكة من إدراك المستخدم للإجراءات الشائعة المرجح نجاحها، مع إبقاء الخادم مصدر الحقيقة ومعالجة الفشل النادر بأمانة.

## المشكلة

فكّر في تطبيق توصيل بقالة. يبني متسوق طلبًا أسبوعيًا بالنقر على «+» بجوار البنود: حليب، وبيض، ورغيفا خبز. ترسل كل نقرة طلبًا إلى خدمة السلة، ويُظهر التطبيق مؤشرًا دوارًا على الصف حتى تعود الاستجابة، ثم يحدّث الكمية وإجمالي السلة.

على اتصال منزلي، تستغرق الرحلة 150 ملّي ثانية ولا يلاحظ أحد. وعلى هاتف في ممر سوبرماركت، تستغرق 1.5 ثانية. ينقر المتسوق «+» مرتين بسرعة، فيرى الكمية تبقى عند 1، فينقر مجددًا، وينتهي بثلاثة أرغفة. تجعل المؤشرات الدوارة التطبيق يبدو بطيئًا، ويفقد المتسوق الثقة فيما تعنيه الأرقام، ويتلقى الدعم شكاوى عن بنود «شبحية».

الخادم ليس المشكلة. فهو يقبل 99.9 بالمئة من هذه الطلبات. الواجهة تجعل المتسوق ينتظر ليرى نتيجة كانت شبه مؤكدة منذ لحظة النقر.

## السياق والقوى المؤثرة

- **الكمون مرئي.** تشير أبحاث زمن الاستجابة العائدة إلى Robert Miller عام 1968، التي لخّصها Jakob Nielsen لاحقًا، إلى أن نحو 0.1 ثانية يبدو فوريًا وأن التأخيرات فوق نحو ثانية تقطع تدفق تفكير المستخدم.
- **تنجح معظم الإجراءات.** نادرًا ما تفشل الإعجابات، والإضافة إلى السلة، وتبديل إعداد، وإعادة ترتيب قائمة، وإرسال رسالة دردشة حين يكون المدخل صالحًا.
- **الخادم هو المرجع.** يتحقق، ويطبق قواعد العمل، ويعيّن المعرّفات، وقد يغير النتيجة (تقريب سعر، أو دمج مكرر).
- **لا تزال الإخفاقات تحدث.** تنقطع الشبكات، وتنتهي الجلسات، وينفد المخزون، وقد يكون جهاز آخر غيّر البيانات نفسها.
- **تتداخل الإجراءات المتتالية السريعة.** قد يبدأ طلب ثانٍ قبل عودة الأول، وقد تصل الاستجابات بغير ترتيب.
- **بعض الإجراءات لا رجعة فيها أو مكلفة.** ينبغي ألا يبدو الدفع، أو حذف حساب، أو تقديم نموذج قانوني منجزًا قبل أن يكون كذلك أبدًا.

## الحل

احتفظ بنوعين من الحالة على العميل: آخر حالة أكدها الخادم، وقائمة إجراءات معلقة لم تُؤكد بعد. وما يراه المستخدم هو الحالة المؤكدة مع تطبيق كل إجراء معلق فوقها. حين يتصرف المستخدم، أضف الإجراء إلى القائمة المعلقة (فتتحدث الشاشة فورًا) وأرسل الطلب. وحين ينجح الطلب، ادمج استجابة الخادم في الحالة المؤكدة وأسقط الإجراء من القائمة المعلقة. وحين يفشل، أسقط الإجراء، ما يزيل أثره من الشاشة تلقائيًا، وأخبر المستخدم بما حدث.

مقاربة «إعادة التأسيس» هذه أمتن من تغيير الحالة المرئية ومحاولة التراجع عنها لاحقًا، لأن الإجراءات المتزامنة لا تحتاج أبدًا إلى فكّها بترتيب معكوس. وهكذا تعمل طبقات Apollo Client المتفائلة و`useOptimistic` في React مفاهيميًا.

المشاركون:

- **الحالة المؤكدة.** أحدث بيانات معتمدة من الخادم.
- **الإجراءات المعلقة.** أوصاف لنوايا المستخدم، لكلٍّ منها معرّف يولّده العميل، تنتظر التأكيد.
- **المختزِل.** دالة نقية تطبق إجراءً على الحالة؛ تُستخدم للعرض المتفائل، وكثيرًا للتنبؤ بنتيجة الخادم أيضًا.
- **مرسل التغيير.** يرسل الطلب، ويُفضّل أن يكون مع [مفتاح عدم التكرار](../مفتاح-عدم-التكرار/) حتى لا تستطيع إعادة المحاولة تطبيق الإجراء مرتين.
- **الموفِّق.** عند الاستجابة، يحدّث الحالة المؤكدة ويزيل الإجراء المعلق؛ وعند الفشل، يزيله ويبلّغ عن الخطأ.
- **التغذية الراجعة.** مؤشرات تعليق خفية ورسائل فشل واضحة، حتى لا يُضلّل المستخدم طويلًا أبدًا.

## البنية

```mermaid
sequenceDiagram
    participant U as User
    participant C as Client store
    participant S as Cart service
    U->>C: tap "+" on bread
    C->>C: add pending action, view = confirmed + pending
    C-->>U: quantity shows 2 immediately
    C->>S: POST /cart/lines (idempotency key)
    alt success
        S-->>C: 200 with updated cart
        C->>C: confirmed = server cart, drop pending action
        C-->>U: view matches server (often unchanged)
    else failure
        S-->>C: 409 out of stock
        C->>C: drop pending action
        C-->>U: quantity back to 1, message shown
    end
```

يرى المستخدم نتيجة النقرة دون انتظار. ولا تزال رحلة الشبكة تحدث، لكن خارج المسار الحرج للإدراك. وفي الحالة الشائعة، تطابق إجابة الخادم التخمين ولا يتغير شيء مرئيًا. وفي حالة الفشل النادرة، يرتد العرض ويشرح السبب.

## مثال

ينفذ هذا المخزن المحايد للأطر بـTypeScript مقاربة إعادة التأسيس لسلة تسوق. وتستطيع أي مكتبة واجهة مستخدم الاشتراك فيه.

```typescript
// optimistic-cart.ts
export interface CartLine { sku: string; name: string; quantity: number; unitPriceCents: number }
export interface Cart { lines: CartLine[]; version: number }

export type CartAction =
  | { type: "set-quantity"; sku: string; quantity: number }
  | { type: "remove"; sku: string };

interface Pending { id: string; action: CartAction }

export function applyAction(cart: Cart, action: CartAction): Cart {
  switch (action.type) {
    case "set-quantity":
      return {
        ...cart,
        lines: cart.lines.map((l) => (l.sku === action.sku ? { ...l, quantity: action.quantity } : l)),
      };
    case "remove":
      return { ...cart, lines: cart.lines.filter((l) => l.sku !== action.sku) };
  }
}

type Listener = (view: { cart: Cart; pendingSkus: Set<string>; error?: string }) => void;

export class OptimisticCartStore {
  private pending: Pending[] = [];
  private listeners = new Set<Listener>();
  private lastError?: string;

  constructor(
    private confirmed: Cart,
    private readonly send: (action: CartAction, idempotencyKey: string) => Promise<Cart>,
  ) {}

  get view(): Cart {
    return this.pending.reduce((cart, p) => applyAction(cart, p.action), this.confirmed);
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    this.emit();
    return () => this.listeners.delete(listener);
  }

  async dispatch(action: CartAction): Promise<void> {
    const entry: Pending = { id: crypto.randomUUID(), action };
    this.pending.push(entry);
    this.lastError = undefined;
    this.emit(); // the screen updates now

    try {
      const serverCart = await this.send(action, entry.id);
      // Ignore stale responses that arrive after a newer confirmed version.
      if (serverCart.version >= this.confirmed.version) this.confirmed = serverCart;
    } catch (error) {
      this.lastError = error instanceof Error ? error.message : "Could not update your cart.";
    } finally {
      this.pending = this.pending.filter((p) => p.id !== entry.id);
      this.emit(); // either confirmed or rolled back
    }
  }

  private emit(): void {
    const pendingSkus = new Set(this.pending.map((p) => p.action.sku));
    for (const listener of this.listeners) listener({ cart: this.view, pendingSkus, error: this.lastError });
  }
}
```

يوصل الاستخدام المخزن بواجهة السلة البرمجية وعارض بسيط. وينتقل مفتاح عدم التكرار مع كل طلب حتى لا تستطيع إعادة محاولة شبكية إضافة الخبز مرتين.

```typescript
// cart-page.ts
import { OptimisticCartStore, type Cart, type CartAction } from "./optimistic-cart.js";

class CartError extends Error {}

async function sendCartAction(action: CartAction, idempotencyKey: string): Promise<Cart> {
  const response = await fetch("/api/cart/actions", {
    method: "POST",
    headers: { "content-type": "application/json", "idempotency-key": idempotencyKey },
    body: JSON.stringify(action),
    signal: AbortSignal.timeout(10_000),
  });
  if (response.status === 409) {
    const body = (await response.json()) as { message: string };
    throw new CartError(body.message); // for example "Only 1 loaf of sourdough left"
  }
  if (!response.ok) throw new CartError("We could not update your cart. Please try again.");
  return (await response.json()) as Cart;
}

const initial = JSON.parse(document.getElementById("cart-state")!.textContent!) as Cart;
const store = new OptimisticCartStore(initial, sendCartAction);
const list = document.querySelector<HTMLUListElement>("#cart-lines")!;
const total = document.querySelector<HTMLElement>("#cart-total")!;
const alertBox = document.querySelector<HTMLElement>("#cart-alert")!;
const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

store.subscribe(({ cart, pendingSkus, error }) => {
  list.replaceChildren(
    ...cart.lines.map((line) => {
      const li = document.createElement("li");
      li.dataset.sku = line.sku;
      li.classList.toggle("is-pending", pendingSkus.has(line.sku)); // subtle visual hint
      li.innerHTML = `<span class="name"></span>
        <button type="button" data-delta="-1" aria-label="Remove one">-</button>
        <span class="qty"></span>
        <button type="button" data-delta="1" aria-label="Add one">+</button>`;
      li.querySelector(".name")!.textContent = line.name;
      li.querySelector(".qty")!.textContent = String(line.quantity);
      return li;
    }),
  );
  const cents = cart.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  total.textContent = money.format(cents / 100);
  alertBox.textContent = error ?? "";
});

list.addEventListener("click", (event) => {
  const button = (event.target as HTMLElement).closest<HTMLButtonElement>("button[data-delta]");
  const sku = button?.closest<HTMLLIElement>("li")?.dataset.sku;
  if (!button || !sku) return;
  const line = store.view.lines.find((l) => l.sku === sku);
  if (!line) return;
  const quantity = line.quantity + Number(button.dataset.delta);
  void store.dispatch(quantity <= 0 ? { type: "remove", sku } : { type: "set-quantity", sku, quantity });
});
```

تنتج نقرتان متتاليتان سريعتان الآن إجراءين معلقين، وتنتقل الكمية من 1 إلى 2 إلى 3 فورًا. ويحمل كل إجراء كمية مطلقة، لا فرقًا، فحتى لو عالجها الخادم بغير ترتيب تكون الحالة النهائية متوقعة حالما تُقارن الإصدارات. وإن فشل الإجراء الثاني لنفاد المخزون، لا يُسقط إلا ذلك الإجراء، ويُظهر العرض 2، ويشرح التنبيه السبب.

## متى تستخدمه

- الإجراءات التي تنجح في الغالبية الساحقة من الحالات: الإعجابات، والمفضلات، وتغييرات كمية السلة، والمبدّلات، وإعادة التسمية، وإعادة الترتيب، وإرسال رسالة دردشة.
- نتيجة الإجراء متوقعة على العميل، دون معلومات خاصة بالخادم.
- الكمون ملحوظ لمستخدميك، مثلًا على شبكات الهاتف أو مع خوادم بعيدة.
- التراجع رخيص ومفهوم: يستطيع المستخدم رؤية ما ارتد والمحاولة مجددًا.
- نقطة الخادم عديمة التكرار أو تقبل مفتاح عدم تكرار، فإعادات المحاولة آمنة.

## متى لا تستخدمه

- المدفوعات، أو الطلبات، أو الحجوزات بسعة محدودة، أو حذف الحساب، أو أي شيء بعواقب قانونية أو مالية. أظهر تقدمًا حقيقيًا وانتظر التأكيد.
- الإجراءات التي تفشل كثيرًا (تحقق صارم، وتنافس شديد على مخزون شحيح)، حيث سيرى المستخدمون ارتدادات متكررة.
- يحوّل الخادم النتيجة تحويلًا كبيرًا (التسعير، والمحتوى المولّد، والبحث)، فلا يستطيع العميل تخمينها جيدًا.
- تحدث الآثار الجانبية خارج واجهتك فورًا، مثل بريد مرسل إلى شخص آخر؛ وإظهار «أُرسل» قبل الإرسال مضلل.
- حين تكون [شاشة الهيكل العظمي](../شاشة-الهيكل-العظمي/) أو مؤشر تقدم بسيط أمينًا وسريعًا بما يكفي. يضيف التفاؤل كلفة إدارة حالة.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تبدو الواجهة فورية بغض النظر عن كمون الشبكة | حالة عميل أكثر: إجراءات معلقة، وتوفيق، وتراجع |
| يحافظ المستخدمون على تدفقهم وينقرون نقرات مكررة أقل | قد يرى المستخدمون لفترة وجيزة حالة لا تصبح حقيقية أبدًا |
| يعمل جيدًا مع التجميع وإعادة المحاولة في الخلفية | علل التزامن (الاستجابات بغير ترتيب، والإجراءات المتداخلة) دقيقة |
| يبقى الخادم مرجعًا؛ ويُستبدل التخمين دائمًا | يتطلب نقاطًا عديمة التكرار لإعادة المحاولة بأمان |
| يقترن طبيعيًا بطوابير العمل دون اتصال | يجب تصميم رسائل الفشل بعناية وإلا فوّت المستخدمون الارتدادات |

التوتر المحوري بين الاستجابة والأمانة. كلما تفاعلت الواجهة أسرع، زاد ما تؤكده مما لم يوافق عليه الخادم بعد. وتستحق واجهة المستخدم المتفائلة تلك المخاطرة حين يكون النجاح مرجحًا بشكل ساحق ويكون الارتداد رخيصًا على المستخدم فهمه. ومع ارتفاع كلفة التخمين الخاطئ، تحوّل نحو أنماط متشائمة تُظهر التقدم وتنتظر.

## ملاحظات التنفيذ

- **خزّن النوايا، لا اللقطات.** احتفظ بالإجراءات في قائمة معلقة واشتق العرض، كما في المثال. ويتكسر التراجع باستعادة لقطة محفوظة حين يتداخل إجراءان.
- **استخدم القيم المطلقة حيث تستطيع.** «اضبط الكمية على 3» أأمن من «أضف 1» حين يمكن تكرار الطلبات أو إعادة ترتيبها. واقرنه بـ[مفتاح عدم التكرار](../مفتاح-عدم-التكرار/) على الخادم.
- **عالج الاستجابات القديمة.** قارن الإصدارات أو الطوابع الزمنية حتى لا تكتب استجابة قديمة فوق بيانات مؤكدة أحدث. وهذا القريب على جانب العميل لـ[التحكم المتفائل في التزامن](../التحكم-المتفائل-في-التزامن/).
- **عيّن المعرّفات المؤقتة.** عند إنشاء السجلات، ولّد معرّف عميل واستبدله بمعرّف الخادم عند التأكيد، محدّثًا أي مراجع.
- **أظهر حالة التعليق بخفاء.** يخبر صف باهت أو أيقونة صغيرة المستخدمين المنتبهين بأن تغييرًا في الطريق دون إعادة المؤشر الدوار.
- **قرر بشأن إعادات المحاولة.** ينبغي أن تعيد بعض الإجراءات المحاولة تلقائيًا بـ[إعادة المحاولة](../إعادة-المحاولة/) والتراجع الأسي قبل التراجع عن الإجراء؛ وينبغي أن تفشل أخرى بسرعة وتدع المستخدم يقرر.
- **احتفظ بأساس.** ابنِ النموذج أو الرابط حتى يعمل دون الطبقة المتفائلة، ثم أضف التفاؤل [التحسين التدريجي](../التحسين-التدريجي/).
- **اختبر مسارات الفشل.** احقن الكمون والأخطاء في الاختبارات، بما فيها الاستجابات بغير ترتيب، وأكّد أن العرض يتقارب إلى حالة الخادم.

## استخدامات معروفة

- يدعم Apollo Client خيار `optimisticResponse` على التغييرات يكتب نتيجة مؤقتة في ذاكرته المؤقتة، ثم يستبدلها بالاستجابة الحقيقية.
- يوفر React 19 الخطاف `useOptimistic`، الذي يشتق حالة متفائلة من الحالة الحالية والإجراءات المعلقة.
- يوثّق TanStack Query التحديثات المتفائلة عبر `onMutate` مع التراجع في `onError`.
- تُظهر تطبيقات المراسلة والتعاون عادةً رسالة مرسلة فورًا بمؤشر تعليق، وتعلّمها فاشلة مع خيار إعادة المحاولة إن فشل التسليم.

## أنماط ذات صلة

- [شاشة الهيكل العظمي](../شاشة-الهيكل-العظمي/): تحسّن السرعة المدركة أثناء الانتظار؛ وتتجنب واجهة المستخدم المتفائلة الانتظار بإظهار النتيجة المتوقعة.
- [التحكم المتفائل في التزامن](../التحكم-المتفائل-في-التزامن/): تقنية على طبقة البيانات تفترض عدم وجود تعارض وتتحقق عند الإيداع؛ التفاؤل نفسه على جانب الخادم.
- [مفتاح عدم التكرار](../مفتاح-عدم-التكرار/): يجعل إعادات المحاولة في الخلفية للإجراءات المتفائلة آمنة.
- [إعادة المحاولة](../إعادة-المحاولة/): يستعيد الإخفاقات العابرة قبل اللجوء إلى التراجع.
- [المعاملة التعويضية](../المعاملة-التعويضية/): نظير الخلفية للتراجع عن إجراء قُدّم منجزًا.
- [التحسين التدريجي](../التحسين-التدريجي/): يحتفظ بأساس عامل غير متفائل تحت الواجهة الفورية.
- [فلَكس](../فلَكس/): يلائم نموذج الإجراء والمختزِل فيه التحديثات المتفائلة طبيعيًا.
- [الأمر](../الأمر/): الإجراءات المعلقة أوامر يمكن إعادة تشغيلها أو إهمالها.

## المراجع وقراءات إضافية

- توثيق Apollo GraphQL، «Optimistic mutation results». <https://www.apollographql.com/docs/react/performance/optimistic-ui>
- توثيق React، «useOptimistic». <https://react.dev/reference/react/useOptimistic>
- توثيق TanStack Query، «Optimistic Updates». <https://tanstack.com/query/latest/docs/framework/react/guides/optimistic-updates>
- Robert B. Miller، «Response time in man-computer conversational transactions»، *Proceedings of the AFIPS Fall Joint Computer Conference*، 1968.
- Jakob Nielsen، *Usability Engineering*، Academic Press، 1993. يناقش حدود زمن الاستجابة 0.1 و1 و10 ثوانٍ.
- Luke Wroblewski، «Mobile Design Details: Avoid The Spinner»، LukeW Ideation + Design. <https://www.lukew.com/ff/entry.asp?1797>
- ويكيبيديا، «Optimistic replication». <https://en.wikipedia.org/wiki/Optimistic_replication>
