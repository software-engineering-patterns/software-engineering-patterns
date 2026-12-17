---
title: المراقب
slug: المراقب
category: object-oriented-design
kind: pattern
summary: دع الكائن يعلن تغييراته لأي عدد من الكائنات المهتمة عبر واجهة اشتراك، فلا يحتاج المُعلِن أبدًا إلى معرفة من يستمع أو ماذا يفعل بالخبر.
aliases:
  - المراقب
  - التابعون
  - النشر والاشتراك
  - المستمع
  - Observer
  - Dependents
  - Publish-Subscribe
  - Listener
tags:
  - gof
  - behavioral
  - events
  - decoupling
related:
  - قناة-النشر-والاشتراك
  - الوسيط
  - الإشارات
  - النموذج-والعرض-والمتحكم
  - حدث-النطاق
  - المعمارية-الموجهة-بالأحداث
  - الأمر
---
# المراقب

## ملخص

يتيح المراقب لكائن واحد (الموضوع) أن يحتفظ بقائمة من التابعين (المراقبين) ويُخطرهم تلقائيًا كلما تغيرت حالته. لا يعرف الموضوع إلا أن مراقبيه يطبّقون واجهة إخطار صغيرة، فيمكنك إضافة ردود الفعل على تغيير ما أو إزالتها أو استبدالها دون لمس الشيفرة التي تُحدث التغيير. وكل استدعاء لـ`addEventListener` في المتصفح نسخة منه.

## أسماء أخرى

التابعون (Dependents)، والنشر والاشتراك (Publish-Subscribe)، والمستمع (Listener). يذكر كتاب [Design Patterns](https://en.wikipedia.org/wiki/Design_Patterns) الاسمين الأولين؛ ويأتي «التابعون» من آلية Smalltalk-80 التي نشأ منها النمط. و«المستمع» هو الاسم اليومي في Java وJavaScript وأغلب مجموعات أدوات واجهات المستخدم. أما «النشر والاشتراك» فيعني اليوم عادةً شيئًا أكبر، أسلوب مراسلة قائمًا على وسيط، تميّزه هذه الصفحة أدناه.

## الغرض

تعريف تبعية من واحد إلى كثير بين الكائنات بحيث حين يغيّر كائن واحد حالته، يُخطَر كل تابعيه ويُحدَّثون تلقائيًا، دون أن يرتبط الكائن المتغير بالأصناف الملموسة لتابعيه.

## المشكلة

خذ دفتر المخزون في متجر إلكتروني صغير. يسجّل كل تعديل في المخزون: البضائع المستلمة، والطلبات المجهّزة، والسلع التالفة المشطوبة. حين كُتب الدفتر أول مرة، كان يفعل شيئًا واحدًا بعد كل تعديل: يحفظ الكمية الجديدة.

ثم طلب قسم المشتريات تنبيهًا حين ينخفض منتج تحت نقطة إعادة الطلب. واحتاج فريق واجهة المتجر إلى مسح ذاكرة صفحة المنتج المؤقتة حتى يكف العملاء عن رؤية «متوفر» على سلع نفدت. وأراد قسم المالية مسار تدقيق. وأراد دعم العملاء لوحة معلومات حية. وأضاف كل طلب سطرًا إلى `adjust()`:

```typescript
adjust(sku: string, delta: number, reason: string): void {
  const after = (this.onHand.get(sku) ?? 0) + delta;
  this.onHand.set(sku, after);
  this.purchasing.checkReorderPoint(sku, after);
  this.storefrontCache.invalidate(sku);
  this.auditLog.append({ sku, delta, reason });
  this.dashboardSocket.broadcast({ sku, after });
}
```

صار الدفتر الآن يستورد شيفرة المشتريات والتخزين المؤقت والتدقيق ومقابس الويب. ولا يمكنك اختباره دون أربعة كائنات مزيّفة. وقد يُجهض مقبس ويب فاشل تعديلًا في المخزون سبق حفظه. وإضافة رد فعل خامس تعني تحرير صنف لا ينبغي أن يعرف إلا المخزون، وكل فريق يريد التفاعل مع تغييرات المخزون عليه أن يتفاوض مع الفريق الذي يملك الدفتر. أسهم التبعية تشير في الاتجاه الخطأ: مسك الدفاتر منخفض المستوى يعرف كل ميزة تهتم به.

## السياق والقوى المؤثرة

- **تغيير واحد، وردود فعل كثيرة.** يهم تغيير واحد في الحالة عدة أجزاء من النظام، والقائمة تواصل النمو.
- **ينبغي أن يبقى المصدر جاهلًا.** الكائن الذي يتغير لا ينبغي أن يعتمد على الميزات التي تتفاعل، وإلا صار محورًا يحرّره كل فريق.
- **ردود الفعل تأتي وتذهب وقت التشغيل.** تشترك لوحة المعلومات حين يفتحها المستخدم ويجب أن تتوقف حين يُغلق التبويب.
- **الاتساق مهم.** يحتاج المراقبون إلى رؤية الحالة بعد التغيير، لا في منتصفه.
- **يجب ألا تنتشر الإخفاقات.** ينبغي ألا يوقف رد فعل معطوب الآخرين أو يفسد التغيير نفسه.
- **التدفق الضمني صعب التتبع.** كلما فصلت أكثر، صعبت الإجابة عن «ماذا يحدث حين يتغير المخزون؟» بقراءة الشيفرة.

## الحل

امنح الموضوع طريقة لتسجيل المراقبين وإلغاء تسجيلهم، وواجهة إخطار واحدة يطبّقها أولئك المراقبون. وحين تتغير حالة الموضوع، يمر على قائمته ويستدعي كل مراقب. لا يهتم الموضوع بما يفعله المراقب، ولا يهتم المراقبون بعضهم ببعض.

المشاركون هم:

- **الموضوع**: يعرف مراقبيه ويوفّر عمليتي `subscribe` و`unsubscribe`. وهو في المثال `StockLedger`.
- **المراقب**: واجهة الإخطار، وغالبًا طريقة واحدة، أو في TypeScript نوع دالة مثل `(event: StockChanged) => void`.
- **الموضوع الملموس**: يحمل الحالة موضع الاهتمام ويُخطر المراقبين حين تتغير.
- **المراقبون الملموسون**: ردود الفعل، مثل تنبيه إعادة الطلب وإبطال الذاكرة المؤقتة. يحتفظ كلٌّ منها بما يحتاجه من حالة ليبقى متسقًا مع الموضوع.

هناك طريقتان لإيصال الخبر. في **نموذج الدفع** يرسل الموضوع تفاصيل التغيير (أي منتج، والكمية قبل وبعد). وفي **نموذج السحب** لا يرسل إلا «تغيّر شيء ما»، ويستعلم المراقبون من الموضوع عمّا يحتاجونه. الدفع أكفأ ويمنع المراقبين من الاعتماد على واجهة استعلام الموضوع؛ والسحب يُبقي الإخطار صغيرًا ويتيح لكل مراقب قراءة ما يريده بالضبط. وتدفع أغلب الشيفرة الحديثة كائن حدث محدد النوع.

المراقب تطبيق لـ[مبدأ عكس التبعية](../مبدأ-عكس-التبعية/): يعتمد الدفتر على تجريد يملكه (نوع المستمع)، وتعتمد الميزات على الدفتر، لا العكس أبدًا.

## البنية

```mermaid
classDiagram
    class Observable~E~ {
        <<interface>>
        +subscribe(listener, options) Subscription
    }
    class Subject~E~ {
        -listeners: Set~Listener~
        +subscribe(listener, options) Subscription
        +emit(event)
    }
    class StockLedger {
        -onHand: Map
        +stockChanged: Observable~StockChanged~
        +adjust(sku, delta, reason)
    }
    class ReorderAlert
    class CacheInvalidator
    class AuditTrail
    Observable <|.. Subject
    StockLedger *-- Subject : owns
    Subject o--> "0..*" ReorderAlert : notifies
    Subject o--> "0..*" CacheInvalidator : notifies
    Subject o--> "0..*" AuditTrail : notifies
```

يملك الدفتر `Subject` ولا يكشفه للعالم الخارجي إلا بوصفه `Observable`، فيستطيع المستدعون الاشتراك لكنهم لا يستطيعون تزييف تغيير في المخزون. وبعد كل تعديل يطلق الدفتر حدث `StockChanged`. ويستدعي الموضوع كل مستمع مسجّل بدوره. ولا يستدعي المستمعون بعضهم بعضًا أبدًا، ولا يعرف الدفتر أنواعهم الملموسة أبدًا.

## مثال

أولًا، موضوع صغير قابل لإعادة الاستخدام. يعيد مقبض اشتراك بدلًا من مطالبة المستدعين بالاحتفاظ بمرجع إلى دالتهم، ويدعم الإلغاء عبر `AbortSignal`، ويمر على لقطة حتى يستطيع المستمعون إلغاء اشتراكهم أثناء الإخطار، ويعزل الإخفاقات حتى لا يحرم مستمع سيئ البقية.

```typescript
type Listener<E> = (event: E) => void;

interface Subscription {
  unsubscribe(): void;
}

interface Observable<E> {
  subscribe(listener: Listener<E>, options?: { signal?: AbortSignal }): Subscription;
}

class Subject<E> implements Observable<E> {
  private readonly listeners = new Set<Listener<E>>();

  constructor(private readonly onListenerError: (error: unknown) => void = console.error) {}

  subscribe(listener: Listener<E>, options: { signal?: AbortSignal } = {}): Subscription {
    // Wrap so the same function can be subscribed twice and removed independently.
    const entry: Listener<E> = (event) => listener(event);
    this.listeners.add(entry);
    const unsubscribe = (): void => {
      this.listeners.delete(entry);
    };
    options.signal?.addEventListener("abort", unsubscribe, { once: true });
    return { unsubscribe };
  }

  emit(event: E): void {
    for (const listener of [...this.listeners]) {
      try {
        listener(event);
      } catch (error) {
        this.onListenerError(error);
      }
    }
  }

  get size(): number {
    return this.listeners.size;
  }
}
```

يملك الدفتر الموضوع وينشر حدثًا محدد النوع وغير قابل للتغيير بعد أن تتسق حالته:

```typescript
interface StockChanged {
  readonly sku: string;
  readonly before: number;
  readonly after: number;
  readonly reason: string;
  readonly at: Date;
}

class StockLedger {
  private readonly onHand = new Map<string, number>();
  private readonly changes = new Subject<StockChanged>();
  readonly stockChanged: Observable<StockChanged> = this.changes;

  quantity(sku: string): number {
    return this.onHand.get(sku) ?? 0;
  }

  adjust(sku: string, delta: number, reason: string): void {
    const before = this.quantity(sku);
    const after = before + delta;
    if (after < 0) throw new RangeError(`Cannot remove ${-delta} of ${sku}; only ${before} on hand`);
    this.onHand.set(sku, after);
    // Notify last, once the ledger is consistent.
    this.changes.emit({ sku, before, after, reason, at: new Date() });
  }
}
```

يربط كل فريق رد فعله دون تحرير الدفتر:

```typescript
const ledger = new StockLedger();

const reorderPoints = new Map([["KETTLE-01", 5], ["MUG-02", 20]]);
const reorderQueue: string[] = [];
ledger.stockChanged.subscribe(({ sku, before, after }) => {
  const point = reorderPoints.get(sku);
  // Fire only when crossing the threshold, not on every sale below it.
  if (point !== undefined && before > point && after <= point) reorderQueue.push(sku);
});

const productPageCache = new Map<string, string>([["KETTLE-01", "<html>...</html>"]]);
ledger.stockChanged.subscribe(({ sku }) => productPageCache.delete(sku));

const auditTrail: string[] = [];
ledger.stockChanged.subscribe((e) =>
  auditTrail.push(`${e.at.toISOString()} ${e.sku} ${e.before} -> ${e.after} (${e.reason})`),
);

// A support dashboard listens only while it is open.
const dashboard = new AbortController();
ledger.stockChanged.subscribe((e) => console.log("live:", e.sku, e.after), { signal: dashboard.signal });

ledger.adjust("KETTLE-01", 8, "received PO-7731");
ledger.adjust("KETTLE-01", -4, "order 1042");
dashboard.abort(); // the tab closed; no more live updates
ledger.adjust("KETTLE-01", -1, "order 1043");

console.log(reorderQueue);          // ["KETTLE-01"]
console.log(productPageCache.size); // 0
console.log(auditTrail.length);     // 3
```

لم يعد الدفتر يستورد شيئًا من المشتريات أو التخزين المؤقت أو التدقيق. وتفحص اختباراته الكميات، وإن اهتمت، تشترك بمستمع يسجّل الأحداث في مصفوفة.

## متى تستخدمه

- حين يجب أن يُطلق تغيير في كائن ردود فعل في كائنات أخرى، ولا تريد أن يعرف الكائن المتغير ما ردود الفعل تلك.
- حين تتغير مجموعة الأطراف المهتمة وقت التشغيل: تُفتح العروض وتُغلق، وتُحمَّل الإضافات، وتبدأ الجلسات وتنتهي.
- حين تتفاعل عدة ميزات مستقلة مع الحدث نفسه داخل العملية ويملكها أشخاص مختلفون.
- حين تبني واجهة مستخدم يجب أن تبقى فيها العروض متزامنة مع النموذج، وهو الموطن الأصلي للنمط في [النموذج والعرض والمتحكم](../النموذج-والعرض-والمتحكم/).
- حين تحتاج طبقة أدنى إلى إبلاغ طبقة أعلى دون الاعتماد عليها، مثل كائن مجال يبلّغ عن [حدث النطاق](../حدث-النطاق/) إلى شيفرة التطبيق.

## متى لا تستخدمه

- حين يكون هناك رد فعل واحد بالضبط وهو جزء من حالة الاستخدام نفسها. فاستدعاء الطريقة المباشر أوضح وأسهل في تصحيح الأخطاء.
- حين يجب أن ينجح رد الفعل حتى يُحتسب التغيير (حصّل من البطاقة، ثم علّم الطلب مدفوعًا). فإخفاء خطوة مطلوبة خلف إخطار يجعل تجاهل الإخفاقات سهلًا؛ استدعها صراحةً أو استخدم معاملة.
- حين يعيش المستمعون في عمليات أخرى أو يجب أن ينجوا من إعادة التشغيل. استخدم [قناة النشر والاشتراك](../قناة-النشر-والاشتراك/) مع وسيط، فهي تضيف الديمومة وإعادة المحاولة وضمانات التسليم التي لا تستطيع قائمة في الذاكرة منحك إياها.
- حين تحتاج كائنات كثيرة إلى التنسيق فيما بينها بطرق معقدة. فكثير من المراقبين يراقب بعضهم بعضًا يصبح شبكة من الاستدعاءات المخفية؛ أما [الوسيط](../الوسيط/) فيمركز ذلك المنطق.
- حين تشتق قيمًا من قيم أخرى في واجهة مستخدم. فـ[الإشارات](../الإشارات/) والأدوات التفاعلية المشابهة تتتبع التبعيات تلقائيًا وتتجنب إعادة الحساب الزائدة، وهو ما لا يفعله المراقبون المكتوبون يدويًا.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| الموضوع منفصل عن المراقبين الملموسين؛ وتشير التبعيات من الميزات إلى النواة | تدفق التحكم ضمني؛ و«ماذا يحدث حين يتغير هذا؟» يحتاج إلى مصحح أخطاء أو بحث، لا إلى قراءة |
| تُضاف ردود فعل جديدة دون تحرير الموضوع | الاشتراكات المنسية تُبقي الكائنات حية وتواصل العمل (مشكلة المستمع المنسي) |
| يمكن إضافة المراقبين وإزالتهم وقت التشغيل | ترتيب الإخطار غير محدد عادةً، والشيفرة التي تعتمد عليه بصمت تنكسر لاحقًا |
| كل رد فعل صغير وقابل للاختبار بمفرده | قد يُطلق تغيير رخيص سلسلة مكلفة من التحديثات، بما في ذلك حلقات التحديث |
| البث طبيعي: إطلاق واحد يصل إلى كل طرف مهتم | معالجة الأخطاء محرجة: من يسمع عن إخفاق في مستمع لم يعرف به الموضوع أبدًا؟ |

التوتر المحوري بين الفصل وقابلية التتبع. يجعل المراقب الموضوع جاهلًا بتابعيه، وهذا هو بيت القصيد، والجهل نفسه يجعل سلوك النظام أصعب رؤية. يمكن تتبع الاستدعاء المباشر بـ«اذهب إلى التعريف»؛ أما الإخطار فلا. استخدم المراقب عند الحدود الحقيقية حيث لا ينبغي فعلًا أن يعرف المصدر ردود الفعل، وأبقِ أنواع الأحداث صريحة وقليلة، وامنح كل مراقب مهمة واحدة واضحة حتى يبقى المخطط المخفي صغيرًا بما يكفي لتحمله في رأسك.

## ملاحظات التنفيذ

- **أخطِر بعد أن تتسق الحالة.** أطلق في نهاية الطريقة المغيّرة. فإن استطاع المراقبون رؤية موضوع نصف محدّث، فسيقرؤون قيمًا خاطئة، وإن استدعوا الموضوع عائدين فقد يفسدونه.
- **وفّر دائمًا مخرجًا.** أعِد دالة إلغاء اشتراك أو مقبضًا قابلًا للتخلص منه، أو اقبل `AbortSignal`. فـ[مشكلة المستمع المنسي](https://en.wikipedia.org/wiki/Lapsed_listener_problem)، حيث يُبقي الموضوع عرضًا ميتًا حيًا، هي أشيع أخطاء المراقب في التطبيقات طويلة التشغيل. وتساعد المراجع الضعيفة في بعض اللغات لكنها تجعل التسليم معتمدًا على توقيت جمع المهملات.
- **مرّ على لقطة.** كثيرًا ما يلغي المراقبون اشتراكهم، أو يُشركون غيرهم، أثناء الإخطار. ونسخ القائمة أولًا يتجنب الاستدعاءات المتخطاة أو المكررة.
- **احترس من إعادة الدخول والحلقات.** إذا غيّر مراقبٌ الموضوعَ، أطلق الموضوع مجددًا وهو ما زال يطلق. فإما أن تمنع ذلك، أو تضع الإخطارات المتداخلة في طابور حتى تنتهي الجولة الحالية، أو تجعل التحديثات آمنة للتكرار فتتلاشى الحلقات.
- **قرّر التسليم المتزامن أو غير المتزامن.** التسليم المتزامن متوقع ويتيح ظهور الاستثناءات؛ والتسليم غير المتزامن (بـ`queueMicrotask` أو طابور) يُبقي الموضوع سريعًا لكنه يفقد الترتيب وآثار المكدس. و`EventEmitter` في Node.js متزامن عن قصد.
- **جمّع إخطارات المواضيع الصاخبة.** ينبغي ألا يرسل استيراد جماعي يغيّر عشرة آلاف صف عشرة آلاف إخطار. ادمج التغييرات وأطلق مرة لكل دفعة.
- **حدّد أنواع الأحداث.** يعطي الاتحاد المميَّز، أو موضوع لكل نوع حدث، المراقبين فحصًا وقت الترجمة. فأسماء الأحداث المكتوبة سلاسل نصية هي حيث تختبئ أخطاء الكتابة في المستمعين.
- **اختبر المراقبين دوالَّ بسيطة.** أطعمها حدثًا وتحقق من النتيجة. واختبر الموضوع بإشراك جاسوس وفحص ما تلقاه.

## استخدامات معروفة

- DOM في المتصفح: `EventTarget.addEventListener`، إضافة إلى `MutationObserver` و`IntersectionObserver` و`ResizeObserver`، التي تحمل النمط في أسمائها.
- `EventEmitter` في Node.js، أساس التدفقات وخوادم HTTP وكثير من المكتبة القياسية.
- `java.util.Observable` و`Observer` في Java، المهملان منذ Java 9، و`PropertyChangeListener` في JavaBeans الذي حل محلهما عمليًا.
- أحداث .NET والواجهتان `IObservable<T>` و`IObserver<T>` في مكتبة الأصناف الأساسية.
- RxJS ومكتبات ReactiveX الأخرى، التي توسّع المراقب بالإكمال والأخطاء والعوامل القابلة للتركيب.
- آلية التابعين في Smalltalk-80 الكامنة خلف Model-View-Controller الأصلي.

## أنماط ذات صلة

- [قناة النشر والاشتراك](../قناة-النشر-والاشتراك/): القريب في المراسلة؛ يجلس وسيط بين الناشرين والمشتركين، غالبًا عبر العمليات، مع الديمومة. أما المراقب فداخل العملية ومباشر.
- [الوسيط](../الوسيط/): يمركز كيفية تفاعل كائنات كثيرة؛ أما المراقب فيوزّع ردود الفعل ويُبقي المصدر جاهلًا. وكثيرًا ما تُطبَّق الوسطاء بمراقبين.
- [الإشارات](../الإشارات/): قيم تفاعلية تتتبع تبعياتها تلقائيًا، وهي تنقيح للمراقب لحالة واجهة المستخدم المشتقة.
- [النموذج والعرض والمتحكم](../النموذج-والعرض-والمتحكم/): المعمارية التي يُبقي فيها المراقبُ العروضَ متزامنة مع النماذج.
- [حدث النطاق](../حدث-النطاق/): يسمّي حقيقة الأعمال التي حدثت؛ والمراقب إحدى طرق إيصاله داخل العملية.
- [المعمارية الموجهة بالأحداث](../المعمارية-الموجهة-بالأحداث/): تطبّق الفكرة نفسها على مستوى النظام، مع أحداث تعبر حدود الخدمات.
- [الأمر](../الأمر/): يحوّل الطلب إلى كائن؛ وكثيرًا ما يتلقى المراقبون أوامر أو يضعونها في طابور بدلًا من التصرف مباشرة.

## المراجع وقراءات إضافية

- Erich Gamma وRichard Helm وRalph Johnson وJohn Vlissides، *Design Patterns: Elements of Reusable Object-Oriented Software*، Addison-Wesley، 1994. المدخل الأصلي للمراقب في الفهرس.
- Eric Freeman وElisabeth Robson، *Head First Design Patterns*، الطبعة الثانية، O'Reilly Media، 2020. يبني الفصل الثاني محطة طقس بالمراقب.
- Robert Nystrom، *Game Programming Patterns*، Genever Benning، 2014، «Observer». <https://gameprogrammingpatterns.com/observer.html>
- Martin Fowler، «GUI Architectures»، martinfowler.com، 2006. يشرح Observer Synchronization في Model-View-Controller وخلفائه. <https://martinfowler.com/eaaDev/uiArchs.html>
- Robert C. Martin، *Agile Software Development, Principles, Patterns, and Practices*، Prentice Hall، 2002. يتضمن فصلًا يشتق المراقب خطوة بخطوة.
- توثيق Node.js، «Events». <https://nodejs.org/api/events.html>
- MDN Web Docs، «EventTarget». <https://developer.mozilla.org/en-US/docs/Web/API/EventTarget>
- ReactiveX، موقع المشروع ومقدمته. <https://reactivex.io/>
- ويكيبيديا، «Observer pattern». <https://en.wikipedia.org/wiki/Observer_pattern>
