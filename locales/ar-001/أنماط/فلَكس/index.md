---
title: فلَكس
slug: فلَكس
category: user-interface
kind: pattern
summary: وجّه كل تغيير في حالة جانب العميل عبر مرسل واحد كائن إجراء عاديًا، حتى تتدفق البيانات في اتجاه واحد من الإجراءات إلى المخازن إلى العروض.
aliases:
  - فلَكس
  - معمارية Flux
  - تدفق البيانات أحادي الاتجاه
  - Flux
  - Flux Architecture
  - Unidirectional Data Flow
tags:
  - react
  - state-management
  - unidirectional-data-flow
  - front-end
related:
  - النموذج-والعرض-والمتحكم
  - النموذج-والعرض-والتحديث
  - المُختزِل
  - المراقب
  - الأمر
  - الوسيط
  - مصادر-الأحداث
  - المزوّد
---
# فلَكس

## ملخص

Flux معمارية تطبيقات لواجهات المستخدم على جانب العميل تنتقل فيها تغييرات الحالة في اتجاه واحد فقط: ينشئ عرض أو استجابة خادم إجراءً، ويسلّم مرسل واحد ذلك الإجراء إلى كل مخزن، وتحدّث المخازن نفسها، وتعيد العروض العرض من المخازن. لا تكتب العروض إلى المخازن مباشرة أبدًا، ولا تستدعي المخازن دوال ضبط بعضها أبدًا. قدّمتها Facebook عام 2014 مع React، وشكّلت تقريبًا كل مكتبة حالة تلتها، وأوضحها Redux.

## أسماء أخرى

معمارية Flux. ويستخدم كثيرون «[تدفق البيانات أحادي الاتجاه](https://en.wikipedia.org/wiki/Unidirectional_data_flow)» مرادفًا فضفاضًا، وإن كانت تلك العبارة تغطي أيضًا تصاميم ذات صلة مثل [النموذج والعرض والتحديث](../النموذج-والعرض-والتحديث/) وRedux.

## الغرض

جعل طريقة تغير حالة جانب العميل متوقعة وقابلة للتتبع بتمرير كل تغيير عبر مكان واحد، في اتجاه واحد، وصفًا بيانيًا عاديًا لما حدث.

## المشكلة

تخيّل عميل الويب لمتجر إلكتروني. تُظهر شارة السلة في الترويسة عدد البنود. وتُظهر صفحة المنتج «بقي 3 في المخزون». ويسرد درج السلة المصغرة بنود الأسطر بأسعارها. ويقول شريط العروض «فُتح الشحن المجاني» حين يتجاوز المجموع الفرعي 75 دولارًا.

في النسخة الأولى، يملك كل عنصر واجهة كائن نموذج صغيرًا، وتتحدث النماذج إلى بعضها. حين تنقر «أضف إلى السلة»، يستدعي عرض المنتج `cartModel.add(item)`. ويحدّث نموذج السلة نفسه ويُخطر الترويسة. ويستدعي أيضًا `inventoryModel.reserve(sku)`، الذي يُخطر صفحة المنتج. ويستمع نموذج العروض إلى نموذج السلة ويعيد حساب الشريط، الذي يستدعي أحيانًا السلة عائدًا لتطبيق سطر خصم، ما يُخطر الترويسة مجددًا.

هذا توصيل [النموذج والعرض والمتحكم](../النموذج-والعرض-والمتحكم/) الكلاسيكي ثنائي الاتجاه على نطاق واسع، وينكسر بطرق مألوفة. يقول تقرير علة إن الشارة تُظهر أحيانًا 2 بينما يُظهر الدرج 3. ولمعرفة السبب، يجب أن تتتبع شبكة من استدعاءات [المراقب](https://en.wikipedia.org/wiki/Observer_pattern) الراجعة عبر أربعة نماذج، ويعتمد ترتيب تلك الاستدعاءات على من اشترك أولًا. وقد يدور عرض يطلق تحديث سلة يطلق فحص عرض آخر. ولا يستطيع أحد الإجابة عن السؤال البسيط «ما الذي تغير، ولماذا؟» لأن التغييرات بلا اسم: إنها مجرد استدعاءات دوال مبعثرة في الكود.

وصفت Facebook هذا النوع من المتاعب بالضبط مع عدد الرسائل غير المقروءة لديها، الذي ظل يعاود الظهور بعد أن قرأ المستخدمون رسائلهم. ولم يكن الإصلاح نموذجًا أذكى. بل كان قاعدة عن كيف يجوز للتغييرات أن تتدفق.

## السياق والقوى المؤثرة

- **تعتمد عروض كثيرة على بيانات متداخلة.** يظهر عدد السلة، والمجموع الفرعي، ومستوى المخزون في عدة أماكن في آن ويجب أن تتفق.
- **تأتي التغييرات من عدة مصادر.** نقرات المستخدم، واستجابات الخادم، ودفعات WebSocket، والمؤقتات كلها تغير الحالة.
- **التحديثات المتتالية صعبة الاستدلال.** حين تحدّث النماذج نماذج أخرى، تعتمد الحالة النهائية على ترتيب الاستدعاءات الراجعة.
- **يحتاج التصحيح سردًا.** تريد سجلًا لأحداث مسمّاة يشرح كيف وصلت الشاشة إلى حالتها الحالية.
- **تعتمد بعض الحالة على حالة أخرى.** تعتمد كلفة الشحن على المجموع الفرعي للسلة، فيجب أن يتحدث مخزنها بعد مخزن السلة.
- **للمراسم كلفة.** يحتاج كل تغيير الآن نوع إجراء، وإرسالًا، ومعالجًا. ولنموذج إدخال صغير هذا عبء بمردود قليل.

## الحل

افصل «وصف التغيير» عن «تطبيق التغيير»، وأجبر كل تغيير على المرور عبر نقطة اختناق واحدة.

المشاركون:

- **الإجراء**: كائن عادي بـ`type` وحمولة، مثل `{ type: "cart/item-added", sku: "TEE-RED-M", quantity: 1 }`. يصف الإجراء شيئًا حدث. ولا يحمل سلوكًا. وتُسمّى الدوال المساعدة التي تبني الإجراءات منشئات الإجراءات.
- **المرسل**: المحور الوحيد. يستقبل كل إجراء ويسلّمه إلى كل استدعاء راجع مسجل لمخزن، بتزامن، إجراءً واحدًا في كل مرة. ويرفض بدء إرسال جديد أثناء جريان واحد، ما يستبعد التتاليات. ويقدم أيضًا `waitFor`، فيستطيع مخزن قول «طبّق تحديث مخزن السلة قبل تحديثي».
- **المخزن**: يحمل الحالة والمنطق لنطاق واحد (السلة، والمخزون، والشحن). يسجل استدعاءً راجعًا لدى المرسل، ويحدّث حالته الخاصة استجابةً للإجراءات التي تهمه، ويطلق حدث تغيير. وتكشف المخازن دوال قراءة فقط؛ ولا دوال ضبط عامة.
- **العرض**: يعرض من حالة المخزن ويشترك في أحداث التغيير. وبمصطلحات Flux، يقرأ «عرض متحكم» على المستوى الأعلى من المخازن ويمرر البيانات نزولًا إلى المكونات الأبناء. وتنشئ العروض إجراءات استجابةً لمدخلات المستخدم لكنها لا تلمس المخازن مباشرة أبدًا.

القاعدة التي تربطها معًا: تتدفق البيانات إجراءً، فمرسلًا، فمخزنًا، فعرضًا، وعائدة إلى إجراء. ولا شيء يتدفق عكسيًا. لا يستطيع مخزن الإرسال من داخل معالجه، ولا يستطيع عرض تغيير مخزن. والمرسل [الوسيط](../الوسيط/) بعقد ضيق، وكل إجراء قريب من كائن [الأمر](../الأمر/)، إلا أنه يحمل حقيقة لا تعليمة.

## البنية

```mermaid
flowchart LR
    V[View] -- user input --> AC[Action creator]
    API[Server response] --> AC
    AC -- action --> D[Dispatcher]
    D -- every action --> S1[CartStore]
    D -- every action --> S2[InventoryStore]
    D -- every action --> S3[ShippingStore]
    S3 -. waitFor .-> S1
    S1 -- change event --> V
    S2 -- change event --> V
    S3 -- change event --> V
```

تستدعي نقرة في العرض منشئ إجراء، يبني إجراءً ويرسله. ويستدعي المرسل الاستدعاء الراجع المسجل لكل مخزن بذلك الإجراء. ويحتاج مخزن الشحن المجموع الفرعي الجديد، فيستدعي `waitFor` على رمز مخزن السلة قبل الحساب. ويطلق كل مخزن تغير حدث تغيير، وتعيد العروض قراءة المخازن وتعيد العرض. وتدخل استجابات الخادم بالطريقة نفسها، إجراءاتٍ، فتتبع المسار نفسه الذي تتبعه مدخلات المستخدم.

## مثال

يتبع المرسل أدناه شكل `Dispatcher` الأصلي لدى Facebook: `register`، و`dispatch`، و`waitFor`، وحارس ضد الإرسالات المتداخلة.

```typescript
type DispatchToken = string;

export class Dispatcher<A> {
  private callbacks = new Map<DispatchToken, (action: A) => void>();
  private pending = new Set<DispatchToken>();
  private handled = new Set<DispatchToken>();
  private current: A | null = null;
  private dispatching = false;
  private nextId = 1;

  register(callback: (action: A) => void): DispatchToken {
    const token = `store_${this.nextId++}`;
    this.callbacks.set(token, callback);
    return token;
  }

  waitFor(tokens: DispatchToken[]): void {
    if (!this.dispatching) throw new Error("waitFor must be called while dispatching");
    for (const token of tokens) {
      if (this.pending.has(token)) {
        if (!this.handled.has(token)) throw new Error(`Circular waitFor on ${token}`);
        continue;
      }
      this.invoke(token);
    }
  }

  dispatch(action: A): void {
    if (this.dispatching) throw new Error("Cannot dispatch in the middle of a dispatch");
    this.dispatching = true;
    this.current = action;
    this.pending.clear();
    this.handled.clear();
    try {
      for (const token of this.callbacks.keys()) {
        if (!this.pending.has(token)) this.invoke(token);
      }
    } finally {
      this.dispatching = false;
      this.current = null;
    }
  }

  private invoke(token: DispatchToken): void {
    this.pending.add(token);
    this.callbacks.get(token)!(this.current as A);
    this.handled.add(token);
  }
}
```

الإجراءات اتحاد مميَّز، فيفحص المترجم عبارة `switch` في كل مخزن.

```typescript
export type ShopAction =
  | { type: "cart/item-added"; sku: string; unitPriceCents: number; quantity: number }
  | { type: "cart/item-removed"; sku: string }
  | { type: "inventory/loaded"; stock: Record<string, number> }
  | { type: "checkout/completed"; orderId: string };

export const dispatcher = new Dispatcher<ShopAction>();

export const cartActions = {
  addItem(sku: string, unitPriceCents: number, quantity = 1) {
    dispatcher.dispatch({ type: "cart/item-added", sku, unitPriceCents, quantity });
  },
  removeItem(sku: string) {
    dispatcher.dispatch({ type: "cart/item-removed", sku });
  },
};

export async function loadInventory(): Promise<void> {
  const response = await fetch("/api/inventory");
  const stock = (await response.json()) as Record<string, number>;
  dispatcher.dispatch({ type: "inventory/loaded", stock }); // server data enters as an action too
}
```

تتشارك المخازن صنفًا أساسيًا صغيرًا لإخطار التغيير. ويكشف كلٌّ منها دوال قراءة ويسجل استدعاءً راجعًا واحدًا.

```typescript
abstract class Store {
  private listeners = new Set<() => void>();
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };
  protected emitChange(): void {
    for (const listener of this.listeners) listener();
  }
}

interface LineItem { sku: string; unitPriceCents: number; quantity: number }

class CartStore extends Store {
  private items: ReadonlyArray<LineItem> = [];
  readonly token = dispatcher.register((action) => {
    switch (action.type) {
      case "cart/item-added": {
        const existing = this.items.find((i) => i.sku === action.sku);
        this.items = existing
          ? this.items.map((i) => (i.sku === action.sku ? { ...i, quantity: i.quantity + action.quantity } : i))
          : [...this.items, { sku: action.sku, unitPriceCents: action.unitPriceCents, quantity: action.quantity }];
        this.emitChange();
        break;
      }
      case "cart/item-removed":
        this.items = this.items.filter((i) => i.sku !== action.sku);
        this.emitChange();
        break;
      case "checkout/completed":
        this.items = [];
        this.emitChange();
        break;
    }
  });

  getItems = (): ReadonlyArray<LineItem> => this.items;
  getSubtotalCents = (): number => this.items.reduce((sum, i) => sum + i.unitPriceCents * i.quantity, 0);
}

export const cartStore = new CartStore();

class ShippingStore extends Store {
  private feeCents = 599;
  readonly token = dispatcher.register((action) => {
    if (action.type.startsWith("cart/") || action.type === "checkout/completed") {
      dispatcher.waitFor([cartStore.token]); // read the subtotal only after the cart has updated
      const next = cartStore.getSubtotalCents() >= 7_500 ? 0 : 599;
      if (next !== this.feeCents) {
        this.feeCents = next;
        this.emitChange();
      }
    }
  });

  getFeeCents = (): number => this.feeCents;
}

export const shippingStore = new ShippingStore();
```

يقرأ عرض React المخازن عبر `useSyncExternalStore`، الذي يشترك ويعيد العرض عند التغيير. ولا يقرأ العرض إلا الحالة ويستدعي منشئات الإجراءات.

```tsx
import { useSyncExternalStore } from "react";

export function MiniCart() {
  const items = useSyncExternalStore(cartStore.subscribe, cartStore.getItems);
  const subtotal = useSyncExternalStore(cartStore.subscribe, cartStore.getSubtotalCents);
  const shipping = useSyncExternalStore(shippingStore.subscribe, shippingStore.getFeeCents);

  return (
    <aside aria-label="Cart">
      <ul>
        {items.map((item) => (
          <li key={item.sku}>
            {item.sku} x {item.quantity}
            <button onClick={() => cartActions.removeItem(item.sku)}>Remove</button>
          </li>
        ))}
      </ul>
      <p>Subtotal: ${(subtotal / 100).toFixed(2)}</p>
      <p>{shipping === 0 ? "Free shipping unlocked" : `Shipping: $${(shipping / 100).toFixed(2)}`}</p>
    </aside>
  );
}
```

لاحظ ما تحصل عليه مقابل المراسم. لكل تغيير اسم تستطيع تسجيله. ولا يمكن أبدًا حساب رسوم الشحن من مجموع فرعي قديم، لأن `waitFor` يرتب المخازن صراحة بدلًا من الاعتماد على ترتيب الاشتراك. وإن حاول مخزن الإرسال من داخل معالجه، سيرمي المرسل فورًا بدلًا من ترك تتالٍ يبدأ.

## متى تستخدمه

- تُظهر عدة عروض بيانات متداخلة يجب أن تبقى متسقة، مثل الأعداد، والإجماليات، وأعلام الحالة.
- تأتي تغييرات الحالة من مصادر كثيرة (مدخلات المستخدم، ودفعات الخادم، والاستطلاع) وتريدها كلها أن تتبع مسارًا واحدًا.
- تحتاج الإجابة عن «كيف وصلت الشاشة إلى هذه الحالة؟» من سجل أحداث مسمّاة.
- تعتمد الحالة المشتقة في نطاق على آخر، وتريد ذلك الترتيب صريحًا لا عرضيًا.
- يعمل فريق كبير على العميل نفسه، وشكل موحد ممل للتغييرات يساوي أكثر من البراعة المحلية.

## متى لا تستخدمه

- معظم الحالة محلية لمكوّن واحد، مثل حقل نموذج أو مبدّل فتح وإغلاق. حالة المكوّن أبسط وأوضح.
- التطبيق في الغالب بيانات خادم تجلبها، وتخزنها مؤقتًا، وتعرضها. تلائم مكتبة تخزين مؤقت لجلب البيانات تلك المهمة أفضل من مخازن مكتوبة يدويًا.
- تبدأ من جديد في React اليوم. يعطي تصميم [المُختزِل](../المُختزِل/) بمخزن واحد (Redux أو `useReducer` مع السياق) التدفق أحادي الاتجاه نفسه بآليات أقل، ومكتبة Flux الخاصة بـFacebook مؤرشفة.
- التحديثات دقيقة وحساسة للأداء، وسيتتبع نموذج تفاعلي مثل [الإشارات](../الإشارات/) الاعتماديات نيابة عنك.
- الفريق صغير وعدد الشاشات منخفض. سيفوق كود الإجراءات المتكرر فائدة التصحيح.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| كل تغيير إجراء مسمّى قابل للتسجيل | كود متكرر: أنواع إجراءات، ومنشئات، ومعالجات مخازن لكل تغيير |
| يزيل الاتجاه الواحد للتدفق تتاليات التحديث وعلل الترتيب | تجعل المراوغة التغييرات البسيطة تتطلب عدة ملفات للتتبع |
| يجعل `waitFor` الاعتماديات بين المخازن صريحة | لا تزال المخازن المتعددة تحتاج تنسيقًا يدويًا؛ وقد تتشابك سلاسل `waitFor` |
| تصبح العروض دوال بسيطة لحالة المخزن | المخازن مفردات قابلة للتغيير، ما يعقّد الاختبار والعرض على الخادم |
| تتبع استجابات الخادم ومدخلات المستخدم المسار نفسه | لا موطن قياسيًا لسير العمل غير المتزامن؛ تخترع الفرق أعرافها الخاصة |

التوتر المحوري بين قابلية التتبع والمباشرة. يجعل Flux كل تغيير يمر عبر البوابة نفسها حتى تستطيع رؤيته وترتيبه، والثمن أن حتى التغييرات التافهة تسلك الطريق الطويل. ويؤتي النمط ثماره حين تتجاوز كلفة «لا أعرف لماذا هذا الرقم خاطئ» كلفة كتابة إجراء لكل تغيير. وشدّد Redux المقايضة بدمج مخازن كثيرة في واحد واستبدال تغيير المخزن بمختزِل [الدالة النقية](../الدالة-النقية/)، ما أزال الحاجة إلى `waitFor` وجعل التصحيح بالسفر عبر الزمن عمليًا.

## ملاحظات التنفيذ

- **أبقِ الإجراءات حقائق.** سمّها بصيغة الماضي (`item-added`، و`checkout-completed`) حتى تصف ما حدث. وتستطيع عدة مخازن التفاعل مع حقيقة واحدة؛ أما إجراء أمري «اضبط عدد السلة» فيقرن العرض بداخليات مخزن واحد.
- **قم بالعمل غير المتزامن في منشئات الإجراءات، لا المخازن.** اجلب في المنشئ، ثم أرسل إجراءات النجاح أو الفشل. وتبقى المخازن متزامنة وسهلة الاختبار.
- **لا ترسل أبدًا من معالج مخزن.** حارس المرسل موجود لسبب. وإن احتاج مخزن إطلاق عمل لاحق، افعله في منشئ الإجراء بعد عودة الإرسال الأول.
- **أعد لقطات غير قابلة للتغيير من دوال القراءة.** يقارن `useSyncExternalStore` بالمرجع، فالمخزن الذي يغير مصفوفته في مكانها لن يعيد عرض العرض.
- **اختبر المخازن بالإرسال.** أنشئ مرسلًا جديدًا لكل اختبار، وسجّل المخزن، وأرسل تسلسل إجراءات، وأكّد على دوال القراءة.
- **سجّل عند المرسل.** يعطيك سطر واحد في `dispatch` سجل إجراءات كاملًا، وهو معظم ما حوّلته Redux DevTools لاحقًا إلى منتج.
- **فكّر في مخازن أقل.** انجرفت قواعد كود Flux كثيرة نحو مخزن واحد لكل شاشة أو مخزن واحد إجمالًا، وهكذا وصل Redux.

## استخدامات معروفة

- استخدمت Facebook نمط Flux في ميزات الدردشة والإشعارات على الويب، ونشرت حزمة `flux` مع `Dispatcher` المستخدم في هذا المثال؛ والمستودع مؤرشف الآن.
- يصف Redux نفسه تطورًا لـFlux ويدرجه عملًا سابقًا.
- استُلهمت Vuex، مكتبة الحالة الرسمية الأقدم لـVue، صراحة من Flux، وRedux، ومعمارية Elm.
- تجلب NgRx مخزنًا على طراز Redux منحدرًا من Flux إلى تطبيقات Angular.

## أنماط ذات صلة

- [النموذج والعرض والمتحكم](../النموذج-والعرض-والمتحكم/): المعمارية التي وُضع Flux في مقابلها؛ يستبدل Flux روابط النموذج والعرض ثنائية الاتجاه بتدفق أحادي الاتجاه.
- [النموذج والعرض والتحديث](../النموذج-والعرض-والتحديث/): رؤية معمارية Elm للتدفق أحادي الاتجاه، بنموذج واحد ودالة تحديث نقية.
- [المُختزِل](../المُختزِل/): الدالة النقية التي يستخدمها Redux بدلًا من مخازن Flux القابلة للتغيير.
- [المراقب](../المراقب/): كيف تُخطر المخازن العروض بالتغيير.
- [الوسيط](../الوسيط/): المرسل وسيط تتحدث كل المخازن عبره.
- [الأمر](../الأمر/): تشبه الإجراءات كائنات الأوامر، لكنها تصف أحداثًا لا تعليمات.
- [مصادر الأحداث](../مصادر-الأحداث/): القريب على جانب الخادم، حيث سجل الأحداث مصدر الحقيقة.
- [المزوّد](../المزوّد/): الطريقة المعتادة لإتاحة المخازن لشجرة React دون تمريرها عبر الخصائص.

## المراجع وقراءات إضافية

- Facebook، «Flux: An Application Architecture for React»، مدونة React، مايو 2014. <https://legacy.reactjs.org/blog/2014/05/06/flux.html>
- Facebook، توثيق Flux، «In-Depth Overview». <https://facebookarchive.github.io/flux/docs/in-depth-overview>
- Facebook، مستودع `flux` على GitHub (مؤرشف). <https://github.com/facebookarchive/flux>
- Jing Chen وTom Occhino، «Hacker Way: Rethinking Web App Development at Facebook»، محاضرة في F8، 2014. المحاضرة التي قدّمت Flux علنًا.
- توثيق Redux، «Prior Art». <https://redux.js.org/understanding/history-and-design/prior-art>
- توثيق Redux، «Three Principles». <https://redux.js.org/understanding/thinking-in-redux/three-principles>
- Evan Czaplicki والمساهمون، «The Elm Architecture»، An Introduction to Elm. <https://guide.elm-lang.org/architecture/>
- توثيق React، «useSyncExternalStore». <https://react.dev/reference/react/useSyncExternalStore>
- Martin Fowler، «GUI Architectures»، martinfowler.com، 2006. <https://martinfowler.com/eaaDev/uiArchs.html>
