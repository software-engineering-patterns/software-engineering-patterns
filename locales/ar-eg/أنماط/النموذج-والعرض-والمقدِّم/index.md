---
title: النموذج والعرض والمقدِّم
slug: النموذج-والعرض-والمقدِّم
category: user-interface
kind: pattern
summary: انقل منطق العرض خارج العرض إلى مقدّم يتفاعل مع أحداث العرض، ويعمل مع النموذج، ويخبر العرض بما يُظهره عبر واجهة.
aliases:
  - النموذج والعرض والمقدِّم
  - MVP
  - Model-View-Presenter
tags:
  - user-interface
  - presentation
  - testability
  - separation-of-concerns
related:
  - النموذج-والعرض-والمتحكم
  - العرض-السلبي
  - نموذج-العرض-التقديمي
  - النموذج-والعرض-ونموذج-العرض
  - الكائن-المتواضع
  - المراقب
  - بديل-الاختبار
---
# النموذج والعرض والمقدِّم

## ملخص

يقسم النموذج-العرض-المقدّم (MVP) الشاشة إلى نموذج ببيانات النطاق وقواعده، وعرض يملك عناصر الواجهة، ومقدّم يحمل منطق العرض. يمرر العرض أحداث المستخدم إلى المقدّم؛ ويتحدث المقدّم إلى النموذج ثم يخبر العرض بما يُظهره، عبر واجهة ينفذها العرض. ولأن المقدّم لا يعرف إلا تلك الواجهة، تستطيع اختبار كل سلوك الشاشة تقريبًا بعرض مزيف.

## أسماء أخرى

MVP. قسم Martin Fowler النمط إلى متغيرين مسمّيين عام 2006: [العرض السلبي](../العرض-السلبي/)، حيث لا منطق في العرض إطلاقًا، والمتحكم المشرف (Supervising Controller)، حيث يعالج العرض ربط البيانات البسيط ويعالج المقدّم كل ما عدا ذلك.

## الغرض

جعل سلوك الشاشة (ما يحدث حين ينقر المستخدم، وما يُفعَّل، وأي خطأ يظهر وأين) قابلًا للاختبار ومستقلًا عن أداة الواجهة، بنقله خارج كود عناصر الواجهة إلى كائن عادي يقود العرض عبر واجهة ضيقة.

## المشكلة

تأمل شاشة بحث عن الطلبات في تطبيق مكتب خلفي. يكتب المستخدم بريد عميل أو رقم طلب، ويختار مرشح حالة، ويضغط بحث. وأثناء تشغيل البحث، يُعطّل الزر ويظهر مؤشر دوار. وتظهر النتائج في شبكة بإجماليات منسقة؛ وتُظهر النتيجة الفارغة «لا طلبات مطابقة»؛ ويُظهر فشل الشبكة رسالة إعادة محاولة. وإن كتب المستخدم رقم طلب مشوّهًا، تُظهر الشاشة خطأ تحقق مضمنًا دون استدعاء الخادم.

في التنفيذ الأول، يعيش كل ذلك في صنف النموذج الذي ولّده مصمم الواجهة الرسومية. معالج النقر لزر البحث طوله 80 سطرًا. ولاختبار «رقم طلب مشوّه يُظهر خطأ تحقق ولا يستدعي الخادم أبدًا»، تحتاج إنشاء نسخة من النموذج الحقيقي، الذي يحتاج بيئة نوافذ حقيقية، ثم محاكاة نقرة. والاختبارات بطيئة، ومتقلبة، وقليلة. وحين يبني الفريق لاحقًا نسخة ويب من الشاشة نفسها، يعيدون كتابة كل قاعدة لأن لا شيء منها منفصل عن عناصر الواجهة.

لا يحل [النموذج والعرض والمتحكم](../النموذج-والعرض-والمتحكم/) هذا تمامًا. ينقل قواعد النطاق إلى النموذج، لكن المنطق في هذا المثال ليس منطق نطاق؛ «عطّل الزر أثناء البحث» منطق عرض. وفي MVC الكلاسيكي يبقى ذلك المنطق في العرض، حيث يظل صعب الاختبار. وتعالج أدوات الواجهة الحديثة أيضًا المدخلات منخفضة المستوى بنفسها، فلا يبقى لمتحكم منفصل لأحداث الفأرة الخام إلا القليل.

## السياق والقوى المؤثرة

- **منطق العرض منطق حقيقي.** للتفعيل، والتعطيل، والتنسيق، والتحقق، وترتيب الاستدعاءات علل وتستحق الاختبارات.
- **عناصر الواجهة مكلفة الاختبار.** أي شيء يحتاج نافذة، أو متصفحًا، أو جهازًا حيًا بطيء، ولا تستطيع مشغّلات اختبار كثيرة استضافته إطلاقًا.
- **تتغير أدوات الواجهة.** قد تحتاج الشاشة نفسها واجهة أمامية لسطح المكتب، أو الويب، أو الهاتف على مدى عمرها.
- **يجب أن يظل العرض أصيل الإحساس.** لا تستطيع دفع كل ضغطة مفتاح عبر تجريد بعيد دون الإضرار بالاستجابة.
- **للمراوغة كلفة.** تكتسب كل شاشة واجهة وصنفًا ثانيًا، ونادرًا ما تسدد الشاشات الصغيرة ذلك.

## الحل

قدّم مقدّمًا لكل شاشة (أو جزء مهم من شاشة) وأعطِ العرض واجهة تتحدث بمصطلحات الشاشة، لا بمصطلحات عناصر الواجهة.

المشاركون:

- **النموذج**: كائنات النطاق وخدماته، مثل خدمة بحث عن الطلبات. لا يعرف شيئًا عن الشاشة.
- **العرض**: الصنف الخاص بأداة الواجهة الذي يملك عناصر الواجهة. ينفذ واجهة عرض (`showOrders`، و`setSearching`، و`showValidationError`)، وحين يفعل المستخدم شيئًا، يستدعي دالة في المقدّم (`search`). ولا يتخذ قرارات.
- **واجهة العرض**: العقد بين المقدّم والعرض. وهي ما يجعل المقدّم قابلًا للاختبار، لأن الاختبارات تنفذها بمزيف. وهذه [الواجهة المنفصلة](../الواجهة-المنفصلة/) مطبقة على الشاشة.
- **المقدّم**: يستقبل النوايا من العرض، ويتحقق من المدخلات، ويستدعي النموذج، ويقرر ما يُظهر، ويدفع النتائج إلى العرض عبر الواجهة. ولا يحمل مراجع لعناصر الواجهة.

التدفق حلقة عبر المقدّم: حدث العرض، وقرار المقدّم، واستدعاء النموذج، وقرار المقدّم، وتحديث العرض. قارن هذا بـMVC، حيث يُخطر النموذج العروض مباشرة. في MVP يقف المقدّم عادةً بينهما، وإن كان العرض في متغير المتحكم المشرف قد يظل يربط الحقول البسيطة بالنموذج بنفسه.

وصف Mike Potel نمط MVP عام 1996 لنموذج البرمجة في Taligent لـC++ وJava. وتبناه Andy Bower وBlair McGlashan وبسّطاه لـDolphin Smalltalk عام 2000، وهي الصيغة التي تتبعها معظم الأوصاف اللاحقة.

## البنية

```mermaid
flowchart LR
    User((User)) -- clicks, types --> View
    View -- forwards intent --> Presenter
    Presenter -- queries, commands --> Model
    Model -- results --> Presenter
    Presenter -- updates through view interface --> IView[[View interface]]
    View -. implements .-> IView
```

ينفذ العرض واجهة العرض ويحمل مرجعًا لمقدّمه. ويحمل المقدّم مرجعًا للواجهة، لا للعرض الملموس أبدًا. وفي الاختبارات، يحل تنفيذ مزيف للواجهة محل العرض الحقيقي تمامًا، فيمكن تمرين المقدّم باستدعاءات دوال عادية.

## مثال

جانب النموذج خدمة تبحث عن الطلبات. ويعتمد المقدّم عليها عبر واجهة حتى تستطيع الاختبارات استبدالها.

```typescript
export type OrderStatus = "pending" | "shipped" | "canceled";

export interface OrderSummary {
  orderNumber: string;
  customerEmail: string;
  status: OrderStatus;
  totalCents: number;
  placedAt: Date;
}

export interface OrderSearchService {
  search(query: { text: string; status?: OrderStatus }, signal: AbortSignal): Promise<OrderSummary[]>;
}

export interface OrderRow {
  orderNumber: string;
  customer: string;
  status: string;
  total: string;
  placed: string;
}

export interface OrderSearchView {
  setSearching(searching: boolean): void;
  showValidationError(message: string | null): void;
  showOrders(rows: OrderRow[]): void;
  showEmptyMessage(message: string): void;
  showFailure(message: string): void;
}
```

يحتوي المقدّم كل قرار تتخذه الشاشة. ويلغي أيضًا بحثًا قديمًا حين يبدأ جديد، وهذا تفصيل بائس الاختبار عبر عناصر واجهة حقيقية.

```typescript
const ORDER_NUMBER = /^ORD-\d{6}$/;
const currency = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const dates = new Intl.DateTimeFormat("en-US", { dateStyle: "medium" });

export class OrderSearchPresenter {
  private inFlight: AbortController | null = null;

  constructor(private readonly view: OrderSearchView, private readonly service: OrderSearchService) {}

  async search(text: string, status: OrderStatus | "any"): Promise<void> {
    const trimmed = text.trim();
    const looksLikeOrder = trimmed.toUpperCase().startsWith("ORD");
    if (trimmed.length === 0 || (looksLikeOrder && !ORDER_NUMBER.test(trimmed.toUpperCase()))) {
      this.view.showValidationError("Enter a customer email or an order number like ORD-123456.");
      return;
    }
    this.view.showValidationError(null);

    this.inFlight?.abort();
    const controller = new AbortController();
    this.inFlight = controller;
    this.view.setSearching(true);

    try {
      const orders = await this.service.search(
        { text: trimmed, status: status === "any" ? undefined : status },
        controller.signal,
      );
      if (controller.signal.aborted) return;
      if (orders.length === 0) this.view.showEmptyMessage("No orders match.");
      else this.view.showOrders(orders.map(toRow));
    } catch {
      if (controller.signal.aborted) return;
      this.view.showFailure("Search failed. Check your connection and try again.");
    } finally {
      if (this.inFlight === controller) {
        this.inFlight = null;
        this.view.setSearching(false);
      }
    }
  }
}

function toRow(order: OrderSummary): OrderRow {
  return {
    orderNumber: order.orderNumber,
    customer: order.customerEmail,
    status: order.status[0].toUpperCase() + order.status.slice(1),
    total: currency.format(order.totalCents / 100),
    placed: dates.format(order.placedAt),
  };
}
```

العرض الحقيقي محوّل رقيق بين عناصر الواجهة والواجهة. يمرر النقرة ويعرض ما يُطلب منه.

```typescript
export class DomOrderSearchView implements OrderSearchView {
  private readonly presenter: OrderSearchPresenter;

  constructor(private readonly form: HTMLFormElement, service: OrderSearchService) {
    this.presenter = new OrderSearchPresenter(this, service);
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const data = new FormData(form);
      void this.presenter.search(String(data.get("query") ?? ""), data.get("status") as OrderStatus | "any");
    });
  }

  setSearching(searching: boolean): void {
    this.form.querySelector<HTMLButtonElement>("button[type=submit]")!.disabled = searching;
    this.form.classList.toggle("busy", searching);
  }

  showValidationError(message: string | null): void {
    this.form.querySelector<HTMLElement>(".validation")!.textContent = message ?? "";
  }

  showOrders(rows: OrderRow[]): void {
    const body = this.form.querySelector<HTMLTableSectionElement>("tbody")!;
    body.replaceChildren(
      ...rows.map((row) => {
        const tr = document.createElement("tr");
        for (const value of [row.orderNumber, row.customer, row.status, row.total, row.placed]) {
          tr.append(Object.assign(document.createElement("td"), { textContent: value }));
        }
        return tr;
      }),
    );
  }

  showEmptyMessage(message: string): void {
    this.showOrders([]);
    this.form.querySelector<HTMLElement>(".notice")!.textContent = message;
  }

  showFailure(message: string): void {
    this.form.querySelector<HTMLElement>(".notice")!.textContent = message;
  }
}
```

وهذا المردود: اختبار يعمل في ملّي ثوانٍ، بلا متصفح.

```typescript
class FakeView implements OrderSearchView {
  calls: string[] = [];
  setSearching(searching: boolean) { this.calls.push(`searching:${searching}`); }
  showValidationError(message: string | null) { this.calls.push(`validation:${message ?? ""}`); }
  showOrders(rows: OrderRow[]) { this.calls.push(`orders:${rows.map((r) => r.total).join(",")}`); }
  showEmptyMessage(message: string) { this.calls.push(`empty:${message}`); }
  showFailure(message: string) { this.calls.push(`failure:${message}`); }
}

const neverCalled: OrderSearchService = {
  search: () => { throw new Error("service must not be called"); },
};

const view = new FakeView();
await new OrderSearchPresenter(view, neverCalled).search("ORD-12", "any");
console.assert(view.calls.length === 1 && view.calls[0].startsWith("validation:Enter"));
```

## متى تستخدمه

- للشاشة منطق عرض ذو معنى (التحقق، وقواعد التفعيل، وترتيب الاستدعاءات غير المتزامنة) تريد تغطيته باختبارات وحدات سريعة.
- ليس لأداة الواجهة لديك ربط بيانات متين، أو لا تريد الاعتماد عليه (Windows Forms، وDOM العادي، وعروض Android الأقدم، وكثير من واجهات الألعاب والأنظمة المدمجة).
- قد تحتاج دعم أكثر من واجهة أمامية لسلوك الشاشة نفسه.
- يعمل أشخاص مختلفون على التصميم المرئي وعلى السلوك، وتعطيهم واجهة العرض درزًا نظيفًا.

## متى لا تستخدمه

- يقدم إطارك ربط بيانات تصريحيًا متينًا؛ سيحتاج [النموذج والعرض ونموذج العرض](../النموذج-والعرض-ونموذج-العرض/) كود لصق أقل.
- يعرض إطارك من الحالة (React، وElm، وSwiftUI)؛ يلائم [النموذج والعرض والتحديث](../النموذج-والعرض-والتحديث/) أو المكونات العادية بشكل أطبع من واجهة عرض أمرية.
- الشاشة تافهة (مربع حوار تأكيد، أو صفحة إعدادات ثابتة). ستفوق الواجهة والمقدّم المنطق الذي يحملانه.
- لا تستطيع مقاومة ترك واجهة العرض تنمو بدوال على شكل عناصر الواجهة (`setButton3Color`). عند تلك النقطة يقترن المقدّم بالتخطيط وتتحقق الاختبارات من تفاهات البكسلات.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| منطق العرض قابل للاختبار بعرض مزيف | واجهة وصنف إضافيان لكل شاشة |
| تصبح العروض رقيقة ويُعزل الكود الخاص بأداة الواجهة | تحديثات «الدفع» الأمرية تعني كودًا أكثر من ربط البيانات |
| يمكن إعادة استخدام منطق المقدّم عبر أدوات الواجهة | قد تصبح مقدّمات الشاشات المعقدة كبيرة |
| تدفق واضح صريح من الحدث إلى التحديث | يسهل طمس الخط بين منطق المقدّم والنموذج |
| يعمل مع أي أداة واجهة، بربط أو بدونه | يسبب المتغيران (العرض السلبي، والمتحكم المشرف) التباسًا في التسمية |

التوتر المحوري في مقدار ما يجوز للعرض فعله. العرض الذي يرتبط مباشرة بالنموذج (المتحكم المشرف) له كود أقل لكن سلوك غير مختبر أكثر. والعرض الذي لا يفعل شيئًا (العرض السلبي) قابل للاختبار بالكامل لكنه يحتاج دالة ضبط لكل حقل. اختر لكل شاشة: دع العرض يربط الحقول التافهة للقراءة فقط، وانقل أي شيء فيه شرط، أو تنسيق، أو تسلسل إلى المقدّم.

## ملاحظات التنفيذ

- **صمم واجهة العرض بمفردات المستخدم.** تنجو `showOrders(rows)` من إعادة التصميم؛ أما `setGridDataSource(table)` فلا.
- **سلّم العرض قيمًا جاهزة للإظهار.** تنسيق التواريخ والمال في المقدّم يجعل ذلك المنطق قابلًا للاختبار ويبقي العروض غبية.
- **قرر من ينشئ من.** «العرض أولًا» (ينشئ العرض مقدّمه، كما في المثال) شائع في أدوات سطح المكتب. و«المقدّم أولًا» (يُنشأ المقدّم ويُعطى عرضًا) يلائم حقن الاعتماديات وأطر التنقل. كن متسقًا.
- **احمِ من النتائج غير المتزامنة القديمة.** المقدّم الذي يتجاهل الإلغاء سيعرض بسرور نتائج بحث قديم فوق جديد.
- **أبقِ قواعد النطاق في النموذج.** إن بدأ المقدّم حساب الخصومات، تصبح تلك القواعد محبوسة في شاشة واحدة.
- **تجنب شبكات المقدّم إلى المقدّم.** للشاشات المكونة من عدة مقدّمات، نسّق عبر النموذج، أو ناقل أحداث، أو مقدّم أب، لا بجعل المقدّمات تستدعي عروض بعضها.

## استخدامات معروفة

- إطار تطبيقات CommonPoint من Taligent، حيث وصف Mike Potel النمط.
- Dolphin Smalltalk، الذي بُني إطار واجهة المستخدم فيه على MVP.
- Google Web Toolkit (GWT)، الذي أوصى توثيقه بـMVP للتطبيقات الكبيرة.
- كثير من قواعد كود Windows Forms وAndroid ما قبل Jetpack، حيث كان MVP الطريقة الشائعة لجعل الشاشات قابلة للاختبار قبل أن تصبح المقاربات القائمة على الربط قياسية على تلك المنصات.

## أنماط ذات صلة

- [العرض السلبي](../العرض-السلبي/): أكثر متغيرات MVP صرامة، حيث لا يحتوي العرض أي منطق ويضبط المقدّم كل حقل.
- [النموذج والعرض والمتحكم](../النموذج-والعرض-والمتحكم/): السلف؛ ينقل MVP منطق العرض خارج العرض ويستبدل المتحكمات منخفضة المستوى بمقدّم.
- [نموذج العرض التقديمي](../نموذج-العرض-التقديمي/): يبقي المنطق نفسه في كائن مستقل عن العرض لكنه يدع العرض يسحب الحالة منه بدلًا من دفعها إليه.
- [النموذج والعرض ونموذج العرض](../النموذج-والعرض-ونموذج-العرض/): نموذج العرض التقديمي زائد إطار ربط؛ لا حاجة لواجهة عرض.
- [الكائن المتواضع](../الكائن-المتواضع/): فكرة الاختبار وراء MVP؛ اجعل الجزء الصعب الاختبار (العرض) بسيطًا إلى حد أنه بالكاد يحتاج اختبارات.
- [بديل الاختبار](../بديل-الاختبار/): العرض المزيف المستخدم لاختبار المقدّمين.
- [المراقب](../المراقب/): كيف تعرف المقدّمات كثيرًا بتغييرات النموذج.

## المراجع وقراءات إضافية

- Mike Potel، «MVP: Model-View-Presenter, The Taligent Programming Model for C++ and Java»، Taligent, Inc.، 1996.
- Andy Bower وBlair McGlashan، «Twisting the Triad: The Evolution of the Dolphin Smalltalk MVP Application Framework»، ESUG، 2000.
- Martin Fowler، «GUI Architectures»، martinfowler.com، 2006. <https://martinfowler.com/eaaDev/uiArchs.html>
- Martin Fowler، «Supervising Controller»، martinfowler.com، 2006. <https://martinfowler.com/eaaDev/SupervisingPresenter.html>
- Martin Fowler، «Passive View»، martinfowler.com، 2006. <https://martinfowler.com/eaaDev/PassiveScreen.html>
- Martin Fowler، «Retirement note for Model View Presenter Pattern»، martinfowler.com، 2006. <https://martinfowler.com/eaaDev/ModelViewPresenter.html>
- Michael Feathers، «The Humble Dialog Box»، Object Mentor، 2002.
- مشروع GWT، «Large scale application development and MVP». <https://www.gwtproject.org/articles/mvp-architecture.html>
- ويكيبيديا، «Model–view–presenter». <https://en.wikipedia.org/wiki/Model%E2%80%93view%E2%80%93presenter>
