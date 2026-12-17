---
title: العرض السلبي
slug: العرض-السلبي
category: user-interface
kind: pattern
summary: اجعل العرض مجموعة عناصر واجهة بلا أي منطق إطلاقًا، ودع مقدّمًا يقرأ المدخلات منه ويكتب كل قيمة وحالة فيه، حتى يمكن اختبار سلوك الشاشة كاملًا دون العرض.
aliases:
  - العرض السلبي
  - Passive View
tags:
  - user-interface
  - presentation
  - testability
  - test-doubles
related:
  - النموذج-والعرض-والمقدِّم
  - نموذج-العرض-التقديمي
  - النموذج-والعرض-ونموذج-العرض
  - الكائن-المتواضع
  - بديل-الاختبار
  - النموذج-والعرض-والمتحكم
---
# العرض السلبي

## ملخص

العرض السلبي أكثر صيغ [النموذج والعرض والمقدِّم](../النموذج-والعرض-والمقدِّم/) صرامة. لا يحتوي العرض أي منطق ولا يعرف النموذج؛ إنما يكشف دوال قراءة وضبط بسيطة لعناصر واجهته ويمرر أحداث المستخدم. ويعالج مقدّم (يُسمّى أحيانًا متحكمًا) كل حدث، ويقرأ القيم من العرض، ويتحدث إلى النموذج، ويكتب كل حقل، وملصق، وعلم تفعيل عائدًا إلى العرض. ولأن العرض أبسط من أن ينكسر، تستطيع اختبار الشاشة كاملة باستبداله بمزيف.

## الغرض

تعظيم السطح القابل للاختبار من واجهة المستخدم بنقل كل قرار خارج العرض، بما في ذلك المزامنة بين العرض والنموذج، حتى يكون الكود الوحيد غير المختبر طبقة من الإسنادات التافهة.

## المشكلة

تخيّل شاشة الاسترداد في أداة دعم عملاء. يفتح الموظف طلبًا، فيرى العميل، وإجمالي الطلب، وما استُرد أصلًا. يكتب مبلغ استرداد ويختار سببًا. وتُظهر الشاشة كم سيبقى قابلًا للاسترداد. وإن تجاوز المبلغ 200 دولار أو كان السبب «حسن النية»، يظهر إشعار «تلزم موافقة المدير» ويتغير ملصق الزر من «استرداد» إلى «اطلب الموافقة». ويُظهر مبلغ فوق الرصيد القابل للاسترداد خطأً ويعطّل الزر. وكتابة «12.5» مقبولة؛ وكتابة «12.555» أو «abc» غير مقبولة.

هذا سلوك كثير، وكل جزء منه سبب حادثة في وقت ما. استرد أحدهم مرة طلبًا مرتين لأن الرصيد المتبقي لم يتحدث. ومع [النموذج والعرض والمقدِّم](../النموذج-والعرض-والمقدِّم/) في صيغة المتحكم المشرف، قد تربط إجمالي الطلب والمبلغ المسترد مباشرة من العرض إلى النموذج، ولا توجّه إلا السلوك المعقد عبر المقدّم. وهذا يترك عرض «الرصيد المتبقي»، الذي هو بالضبط ما فشل، في كود ربط غير مختبر. تحتاج اختبارات تستطيع تأكيد «بعد كتابة 50، يقرأ ملصق المتبقي $30.00 والزر مفعّل»، دون تشغيل متصفح أو بيئة تشغيل سطح مكتب.

## السياق والقوى المؤثرة

- **العرض أصعب شيء في الاختبار.** تحتاج أدوات عناصر الواجهة شاشة، أو حلقة أحداث، أو متصفحًا، والاختبارات ضدها بطيئة وهشة.
- **علل المزامنة علل حقيقية.** «لم يتحدث الملصق» فئة شائعة من عيوب واجهات المستخدم، وكود الربط ليس معفى.
- **تريد تحكمًا كاملًا.** تحتاج بعض الشاشات ترتيبًا دقيقًا للتحديثات، أو تحتاج العمل على أدوات واجهة بلا ربط بيانات.
- **للمراوغة كلفة.** يحتاج كل عنصر مرئي دالة ضبط، ويحتاج كل مدخل دالة قراءة أو حدثًا، ما يعني كودًا أكثر مما يحتاجه الربط.
- **بساطة العرض هي الرهان كله.** إن نما أي منطق في العرض، يصبح منطقًا غير مختبر مرة أخرى.

## الحل

اختزل العرض إلى [الكائن المتواضع](../الكائن-المتواضع/): شيء بسيط إلى حد أنك تستطيع الوثوق به دون اختبارات. وضع كل ما عداه في مقدّم.

المشاركون:

- **النموذج**: كائنات النطاق وخدماته (الطلبات، وسياسة الاسترداد، وواجهة المدفوعات البرمجية).
- **العرض**: عناصر الواجهة. ينفذ واجهة عرض مكونة فقط من عمليات بدائية: اضبط هذا النص، واضبط هذا العلم، واقرأ هذا المدخل، و«أخبر المقدّم حين يفعل المستخدم X». لا شروط فيه ولا مرجع للنموذج.
- **واجهة العرض**: العقد الذي يبرمج المقدّم مقابله. وتنفذها الاختبارات بـ[بديل الاختبار](../بديل-الاختبار/) يسجل الحالة.
- **المقدّم**: يعالج كل حدث مستخدم، ويقرأ المدخلات من العرض، ويتحقق منها ويحللها، ويستدعي النموذج، ويحسب كل قيمة عرض، ويكتب كلًّا منها في العرض.

الفرق عن نمط MVP العام مسألة درجة بنتيجة حادة. في المتحكم المشرف، قد يربط العرض القيم البسيطة بالنموذج بنفسه ولا يتدخل المقدّم إلا للمنطق المعقد. وفي العرض السلبي، لا يرى العرض النموذج أبدًا، فلا ربط للاختبار ولا مسار من النموذج إلى الشاشة يتجاوز المقدّم. والفرق عن [نموذج العرض التقديمي](../نموذج-العرض-التقديمي/) هو الاتجاه: هناك، يسحب العرض الحالة من نموذج للشاشة؛ وهنا، يدفع المقدّم الحالة إلى العرض.

سمّى Martin Fowler العرض السلبي عام 2006، حين قسم MVP إلى العرض السلبي والمتحكم المشرف. والفكرة أقدم: وصف مقال Michael Feathers عام 2002 «The Humble Dialog Box» جعل مربعات الحوار «متواضعة» حتى يمكن اختبار منطقها، وأعطت الكلمة لاحقًا اسمها لنمط الكائن المتواضع الأعم.

## البنية

```mermaid
sequenceDiagram
    actor Agent
    participant View
    participant Presenter
    participant Model
    Agent->>View: types "50"
    View->>Presenter: amountChanged()
    Presenter->>View: getAmountText()
    View-->>Presenter: "50"
    Presenter->>Model: check refund policy
    Model-->>Presenter: allowed, no approval needed
    Presenter->>View: setRemainingText("$30.00")
    Presenter->>View: setAmountError(null)
    Presenter->>View: setSubmitEnabled(true)
```

كل سهم يصل إلى العرض دالة ضبط بدائية، وكل سهم من العرض إخطار مجرد أو دالة قراءة. ويقوم المقدّم بكل التفكير. وفي الاختبار، يكون خط حياة العرض كائنًا مزيفًا، وتفحص التأكيدات القيم التي استقبلها.

## مثال

واجهة العرض منخفضة المستوى عمدًا. تتحدث بمصطلحات عناصر الواجهة، لا بمصطلحات النطاق، لأن العرض يجب ألا يفسر شيئًا.

```typescript
export type RefundReason = "damaged" | "late" | "wrong-item" | "goodwill";

export interface RefundView {
  // Inputs
  getAmountText(): string;
  getReason(): RefundReason | "";
  // Outputs
  setCustomerText(text: string): void;
  setOrderTotalText(text: string): void;
  setRemainingText(text: string): void;
  setAmountError(text: string | null): void;
  setApprovalNoticeVisible(visible: boolean): void;
  setSubmitLabel(text: string): void;
  setSubmitEnabled(enabled: boolean): void;
  setBusy(busy: boolean): void;
  showResult(text: string): void;
  // Event wiring
  onAmountChanged(handler: () => void): void;
  onReasonChanged(handler: () => void): void;
  onSubmit(handler: () => void): void;
}
```

يملك المقدّم التحليل، وفحوص السياسة، والتنسيق، وكل علم تفعيل أو ظهور.

```typescript
export interface Order { id: string; customerName: string; totalCents: number; refundedCents: number }

export interface RefundService {
  refund(orderId: string, amountCents: number, reason: RefundReason): Promise<{ reference: string }>;
  requestApproval(orderId: string, amountCents: number, reason: RefundReason): Promise<{ ticket: string }>;
}

const APPROVAL_THRESHOLD_CENTS = 200_00;
const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const fmt = (cents: number) => money.format(cents / 100);

function parseAmount(text: string): number | null {
  const match = /^\s*\$?(\d{1,7})(?:\.(\d{1,2}))?\s*$/.exec(text);
  if (!match) return null;
  return Number(match[1]) * 100 + Number((match[2] ?? "0").padEnd(2, "0"));
}

export class RefundPresenter {
  private busy = false;

  constructor(private readonly view: RefundView, private order: Order, private readonly service: RefundService) {
    view.onAmountChanged(() => this.refresh());
    view.onReasonChanged(() => this.refresh());
    view.onSubmit(() => void this.submit());
    view.setCustomerText(order.customerName);
    view.setOrderTotalText(`${fmt(order.totalCents)} (refunded so far: ${fmt(order.refundedCents)})`);
    this.refresh();
  }

  private get refundableCents(): number {
    return this.order.totalCents - this.order.refundedCents;
  }

  private evaluate(): { amount: number | null; error: string | null; needsApproval: boolean } {
    const text = this.view.getAmountText();
    if (text.trim() === "") return { amount: null, error: null, needsApproval: false };
    const amount = parseAmount(text);
    if (amount === null) return { amount: null, error: "Enter an amount like 12.50.", needsApproval: false };
    if (amount === 0) return { amount: null, error: "The amount must be more than zero.", needsApproval: false };
    if (amount > this.refundableCents) return { amount: null, error: `At most ${fmt(this.refundableCents)} can be refunded.`, needsApproval: false };
    const needsApproval = amount > APPROVAL_THRESHOLD_CENTS || this.view.getReason() === "goodwill";
    return { amount, error: null, needsApproval };
  }

  private refresh(): void {
    const { amount, error, needsApproval } = this.evaluate();
    this.view.setAmountError(error);
    this.view.setRemainingText(fmt(this.refundableCents - (amount ?? 0)));
    this.view.setApprovalNoticeVisible(needsApproval);
    this.view.setSubmitLabel(needsApproval ? "Request approval" : "Refund");
    this.view.setSubmitEnabled(!this.busy && amount !== null && this.view.getReason() !== "");
    this.view.setBusy(this.busy);
  }

  private async submit(): Promise<void> {
    const { amount, needsApproval } = this.evaluate();
    const reason = this.view.getReason();
    if (this.busy || amount === null || reason === "") return;
    this.busy = true;
    this.refresh();
    try {
      if (needsApproval) {
        const { ticket } = await this.service.requestApproval(this.order.id, amount, reason);
        this.view.showResult(`Sent for approval (ticket ${ticket}).`);
      } else {
        const { reference } = await this.service.refund(this.order.id, amount, reason);
        this.order = { ...this.order, refundedCents: this.order.refundedCents + amount };
        this.view.setOrderTotalText(`${fmt(this.order.totalCents)} (refunded so far: ${fmt(this.order.refundedCents)})`);
        this.view.showResult(`Refunded ${fmt(amount)} (reference ${reference}).`);
      }
    } catch {
      this.view.showResult("The refund failed. Nothing was charged back; try again.");
    } finally {
      this.busy = false;
      this.refresh();
    }
  }
}
```

العرض الحقيقي ليس إلا إسنادات وتمرير أحداث. لا توجد عبارة `if` واحدة تتخذ قرار عمل.

```typescript
export class DomRefundView implements RefundView {
  constructor(private readonly root: HTMLElement) {}
  private q<T extends HTMLElement>(selector: string): T { return this.root.querySelector<T>(selector)!; }

  getAmountText() { return this.q<HTMLInputElement>("#amount").value; }
  getReason() { return this.q<HTMLSelectElement>("#reason").value as RefundReason | ""; }
  setCustomerText(text: string) { this.q("#customer").textContent = text; }
  setOrderTotalText(text: string) { this.q("#order-total").textContent = text; }
  setRemainingText(text: string) { this.q("#remaining").textContent = text; }
  setAmountError(text: string | null) { this.q("#amount-error").textContent = text ?? ""; }
  setApprovalNoticeVisible(visible: boolean) { this.q("#approval-notice").hidden = !visible; }
  setSubmitLabel(text: string) { this.q("#submit").textContent = text; }
  setSubmitEnabled(enabled: boolean) { this.q<HTMLButtonElement>("#submit").disabled = !enabled; }
  setBusy(busy: boolean) { this.root.toggleAttribute("aria-busy", busy); }
  showResult(text: string) { this.q("#result").textContent = text; }
  onAmountChanged(handler: () => void) { this.q("#amount").addEventListener("input", handler); }
  onReasonChanged(handler: () => void) { this.q("#reason").addEventListener("change", handler); }
  onSubmit(handler: () => void) { this.q("#submit").addEventListener("click", handler); }
}

declare const refundService: RefundService;

new RefundPresenter(
  new DomRefundView(document.getElementById("refund")!),
  { id: "ORD-104233", customerName: "Priya Natarajan", totalCents: 80_00, refundedCents: 0 },
  refundService,
);
```

يحمل العرض المزيف الحالة في حقول ويدع الاختبار «يكتب». ويفحص الاختبار بالضبط ما سيراه الموظف.

```typescript
class FakeRefundView implements RefundView {
  amountText = ""; reason: RefundReason | "" = "";
  remaining = ""; amountError: string | null = null; approvalVisible = false;
  submitLabel = ""; submitEnabled = false; result = "";
  private handlers: Record<"amount" | "reason" | "submit", () => void> = { amount: () => {}, reason: () => {}, submit: () => {} };

  getAmountText() { return this.amountText; }
  getReason() { return this.reason; }
  setCustomerText() {}
  setOrderTotalText() {}
  setRemainingText(text: string) { this.remaining = text; }
  setAmountError(text: string | null) { this.amountError = text; }
  setApprovalNoticeVisible(visible: boolean) { this.approvalVisible = visible; }
  setSubmitLabel(text: string) { this.submitLabel = text; }
  setSubmitEnabled(enabled: boolean) { this.submitEnabled = enabled; }
  setBusy() {}
  showResult(text: string) { this.result = text; }
  onAmountChanged(h: () => void) { this.handlers.amount = h; }
  onReasonChanged(h: () => void) { this.handlers.reason = h; }
  onSubmit(h: () => void) { this.handlers.submit = h; }

  type(amount: string) { this.amountText = amount; this.handlers.amount(); }
  choose(reason: RefundReason) { this.reason = reason; this.handlers.reason(); }
}

const fake = new FakeRefundView();
new RefundPresenter(fake, { id: "ORD-1", customerName: "Test", totalCents: 80_00, refundedCents: 0 }, {
  refund: async () => ({ reference: "RF-9" }),
  requestApproval: async () => ({ ticket: "AP-3" }),
});
fake.type("50");
fake.choose("damaged");
console.assert(fake.remaining === "$30.00" && fake.submitEnabled && fake.submitLabel === "Refund");
fake.choose("goodwill");
console.assert(fake.approvalVisible && fake.submitLabel === "Request approval");
fake.type("95");
console.assert(fake.amountError === "At most $80.00 can be refunded." && !fake.submitEnabled);
```

## متى تستخدمه

- تحمل الشاشة مخاطرة (المال، أو البيانات الطبية، أو الصلاحيات) وتريد كل قيمة وحالة مرئية مغطاة باختبارات سريعة.
- ليس لأداة الواجهة لديك ربط بيانات، أو ربطها غير موثوق أو صعب الاختبار.
- تحتاج تحكمًا دقيقًا في ترتيب تحديثات عناصر الواجهة وتوقيتها.
- تريد أن يكون العرض قابلًا للاستبدال من مصمم، أو بأداة واجهة مختلفة، دون لمس أي سلوك.
- تضيف اختبارات لاحقًا إلى نموذج إدخال موروث: استخراج مقدّم عرض سلبي إعادة هيكلة آلية منخفضة المخاطرة.

## متى لا تستخدمه

- لمنصتك ربط بيانات جيد؛ يعطي [النموذج والعرض ونموذج العرض](../النموذج-والعرض-ونموذج-العرض/) قابلية اختبار مماثلة بكود لصق أقل بكثير.
- تعرض الشاشة البيانات في الغالب بسلوك قليل. دالة ضبط لكل حقل مراسم محضة؛ يكفي قالب معروض من كائن عادي، أو المتحكم المشرف.
- تعرض تصريحيًا من الحالة (React، وSwiftUI، وElm). تقاوم دوال الضبط الأمرية الإطار؛ استخدم [النموذج والعرض والتحديث](../النموذج-والعرض-والتحديث/) أو نموذج عرض بدلًا من ذلك.
- العروض الكبيرة جدًا أو شديدة الديناميكية (شبكات بآلاف الخلايا، ولوحات الرسم). تصبح واجهة بدالة ضبط لكل عنصر ثقيلة وبطيئة.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| كل سلوك الشاشة تقريبًا قابل لاختبار الوحدات | مطوّل: دالة ضبط لكل مخرج، ودالة قراءة أو حدث لكل مدخل |
| العرض تافه، فالكود غير المختبر أدنى | قد تصبح المقدّمات كبيرة للشاشات المعقدة |
| لا مسارات ربط مخفية من النموذج إلى الشاشة | واجهة العرض مقيدة بالتخطيط وتتغير معه |
| يعمل على أي أداة واجهة، بما فيها التي بلا ربط | قد تسبب استدعاءات الضبط الدقيقة إعادات رسم زائدة |
| تحكم دقيق في ترتيب التحديثات | كود أكثر للصيانة من المتحكم المشرف أو MVVM |

التوتر المحوري بين قابلية الاختبار والإطالة. يشتري العرض السلبي أكبر سطح مختبر ممكن برفض ترك العرض يفعل أي شيء، ويدفع ثمنه كودًا متكررًا: كل ملصق دالة في واجهة، ودالة في العرض الحقيقي، ودالة في المزيف. استخدمه حيث العيوب مكلفة، واقبل المتحكم المشرف أو MVVM حيث الشاشة عرض في الغالب.

## ملاحظات التنفيذ

- **لا شروط في العرض.** إن وجدت نفسك تكتب `if` في العرض، انقل القرار إلى المقدّم ومرر النتيجة علمًا أو نصًا.
- **أبقِ المقدّم خاليًا من أنواع أداة الواجهة.** ينبغي أن يُترجم ويعمل في مشغّل اختبارات بلا DOM أو مكتبة نوافذ.
- **دالة تحديث واحدة.** إعادة حساب كل الحالة المشتقة ودفعها في مكان واحد، كما تفعل `refresh` أعلاه، تمنع علة «نسيت تحديث الملصق في هذا الفرع» التي يُقصد بالعرض السلبي إزالتها.
- **تتفوق المزيفات القائمة على الحالة على المحاكيات المسجلة للاستدعاءات.** يجعل العرض المزيف الذي يخزن آخر قيمة لكل حقل الاختبارات تُقرأ كما يرى المستخدم، وينجو من إعادات الهيكلة التي تعيد ترتيب استدعاءات الضبط.
- **القراءة من العرض مقبولة.** قد يسحب المقدّم قيم المدخلات عند الطلب (`getAmountText`) بدلًا من تخزينها مؤقتًا؛ فهذا يبقي العرض المصدر الوحيد لما كتبه المستخدم.
- **جمّع دوال الضبط حين تنمو الواجهة.** للشاشات الكبيرة، قسّم واجهة العرض حسب اللوحة وأعطِ كل لوحة مقدّمها الخاص.

## استخدامات معروفة

- مربع الحوار المتواضع لـMichael Feathers، تقنية عام 2002 لاستخراج منطق مربع الحوار إلى «كائن ذكي» قابل للاختبار خلف واجهة عرض متواضعة، والتي يضفي عليها العرض السلبي طابعًا رسميًا.
- استخدمت تطبيقات كثيرة لـWindows Forms، وSwing، وAndroid ما قبل Jetpack مقدّمات العرض السلبي لاختبار الشاشات وحدويًا على منصات بدعم ربط ضعيف أو معدوم. ومعظمها قواعد كود داخلية، فعامل هذا ممارسة واسعة الانتشار لا منتجًا مسمّى.

## أنماط ذات صلة

- [النموذج والعرض والمقدِّم](../النموذج-والعرض-والمقدِّم/): العائلة التي ينتمي إليها العرض السلبي؛ والمتحكم المشرف هو الشقيق الأكثر تساهلًا الذي يدع العرض يربط البيانات البسيطة بنفسه.
- [نموذج العرض التقديمي](../نموذج-العرض-التقديمي/): يبقي المنطق نفسه خارج العرض لكنه يدع العرض يسحب الحالة بدلًا من دفعها إليه.
- [النموذج والعرض ونموذج العرض](../النموذج-والعرض-ونموذج-العرض/): يستبدل دوال الضبط المكتوبة يدويًا بمحرك ربط.
- [الكائن المتواضع](../الكائن-المتواضع/): نمط الاختبار العام؛ والعرض السلبي هو الكائن المتواضع.
- [بديل الاختبار](../بديل-الاختبار/): العرض المزيف الذي يجعل اختبارات المقدّم ممكنة.
- [النموذج والعرض والمتحكم](../النموذج-والعرض-والمتحكم/): السلف الذي تراقب فيه العروض النموذج وتحتفظ بمنطق العرض.

## المراجع وقراءات إضافية

- Martin Fowler، «Passive View»، martinfowler.com، 2006. <https://martinfowler.com/eaaDev/PassiveScreen.html>
- Martin Fowler، «Supervising Controller»، martinfowler.com، 2006. <https://martinfowler.com/eaaDev/SupervisingPresenter.html>
- Martin Fowler، «GUI Architectures»، martinfowler.com، 2006. <https://martinfowler.com/eaaDev/uiArchs.html>
- Martin Fowler، «Retirement note for Model View Presenter Pattern»، martinfowler.com، 2006. <https://martinfowler.com/eaaDev/ModelViewPresenter.html>
- Michael Feathers، «The Humble Dialog Box»، Object Mentor، 2002.
- Gerard Meszaros، *xUnit Test Patterns: Refactoring Test Code*، Addison-Wesley، 2007، «Humble Object». <http://xunitpatterns.com/Humble%20Object.html>
- Martin Fowler، «Humble Object»، martinfowler.com bliki. <https://martinfowler.com/bliki/HumbleObject.html>
- Mike Potel، «MVP: Model-View-Presenter, The Taligent Programming Model for C++ and Java»، Taligent, Inc.، 1996.
