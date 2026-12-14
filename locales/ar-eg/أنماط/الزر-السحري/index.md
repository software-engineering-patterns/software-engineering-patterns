---
title: الزر السحري
slug: الزر-السحري
category: anti-patterns
kind: anti-pattern
summary: يعمل كل منطق العمل في شاشة داخل معالج نقر زر واحد، فلا يحصل المستخدم على أي مساعدة حتى يضغطه ولا يمكن إعادة استخدام المنطق أو اختباره دون واجهة المستخدم.
aliases:
  - الزر السحري
  - الواجهة الذكية
  - المنطق في معالج النقر
  - Magic Pushbutton
  - Smart UI
  - Logic in the click handler
tags:
  - user-interface
  - separation-of-concerns
  - coupling
  - usability
  - testability
related:
  - النموذج-والعرض-والمقدِّم
  - النموذج-والعرض-والمتحكم
  - نموذج-العرض-التقديمي
  - العرض-السلبي
  - طبقة-الخدمة
  - فصل-الاهتمامات
  - كائن-الإله
  - واجهة-المستخدم-المتفائلة
---
# الزر السحري

## ملخص

الزر السحري واجهة مستخدم يكون فيها النموذج شبكة سلبية من المدخلات ويحدث كل العمل الحقيقي في معالج حدث واحد مرتبط بزر «حفظ» أو «إرسال». يُكتب التحقق، والحساب، والاستمرارية، والتنقل مضمنةً في ذلك المعالج، فتتلامس الشاشة و[منطق العمل](https://en.wikipedia.org/wiki/Business_logic) في نقطة زمنية واحدة بالضبط: النقرة. يملأ المستخدم كل شيء معصوب العينين، والكود الذي يقرر ما إذا كان مدخله مقبولًا لا يستطيع العمل في أي مكان إلا داخل ذلك الزر.

## أسماء أخرى

يأتي الاسم من مقال Wikipedia عن النمط المضاد، الذي يصف نظامًا مقسومًا إلى واجهة مستخدم ومنطق عمل مقترنين عبر نقطة واحدة. ويصف Eric Evans النسخة المعمارية بالواجهة الذكية (Smart UI) في *Domain-Driven Design* (2003): وضع كل منطق العمل في واجهة المستخدم، وهو ما يقدمه خيارًا متعمدًا محدودًا يستبعد نموذج مجال غنيًا. ويقول الناس أيضًا «المنطق في معالج النقر»، أو «حساء الكود الخلفي»، أو «التصميم الموجه بالنماذج».

## الأعراض

- **معالج واحد، مئات الأسطر.** `submitButton_Click`، أو `onSubmit`، أو `handleSave` يقرأ حقول الإدخال، ويحللها، ويفحص القواعد، ويحسب المجاميع، ويكتب في التخزين، ويُظهر الرسائل، كلها بالتسلسل.
- **لا تظهر الأخطاء إلا بعد الإرسال.** يكتب المستخدم ثلاث دقائق، وينقر الزر، ويتلقى «الرمز البريدي غير صالح» لحقل أنهاه منذ زمن. ولا شيء يتفاعل أثناء الكتابة.
- **لا إرشاد بين الحقول.** لا يستطيع خيار في حقل مبكر تضييق الخيارات في حقل لاحق، لأن القواعد التي تعرف العلاقة تعيش في معالج الإرسال ولم تعمل بعد.
- **قواعد العمل تقرأ الشاشة.** الكود الذي يقرر خصمًا يشير إلى `document.querySelector("#qty").value` أو `Edit1.Text` بدلًا من قيمة بنوع.
- **منطق مكرر عبر الشاشات.** التحقق نفسه منسوخ في زر «طلب جديد»، وزر «تعديل طلب»، وزر الاستيراد بالجملة، بفروق صغيرة لم يقصدها أحد.
- **الاختبارات تقود المتصفح.** الطريقة الوحيدة للتحقق من أن قاعدة خصم تعمل اختبار من الطرف إلى الطرف يملأ النموذج وينقر، لأنه لا توجد دالة لاستدعائها.
- **المعالج أكثر كود معدَّل في الوحدة.** كل حقل أو قاعدة جديدة يهبط في المكان نفسه، أشبه بـ[كائن الإله](../كائن-الإله/) يصادف أن يكون دالة.

## الأسباب

- **أدوات تكافئه.** المصممات المرئية في تقليد [تطوير التطبيقات السريع](https://en.wikipedia.org/wiki/Rapid_application_development) (Visual Basic، وDelphi، وWinForms، وASP.NET Web Forms المبكر) تتيح لك النقر المزدوج على زر والهبوط في معالج فارغ. وأقل الطرق مقاومة البدء بالكتابة هناك، ومثال مقال Wikipedia نفسه معالج نقر في Delphi يكتب مباشرة في السجل.
- **التفكير في النموذج وثيقةً ورقية.** يُملأ [النموذج](https://en.wikipedia.org/wiki/Form_(document)) الورقي كاملًا ثم يُسلَّم. ونسخ ذلك النموذج الذهني إلى البرمجيات ينتج شاشة لا «تفعل شيئًا» إلا في النهاية.
- **ضغط الجدول ووزن منخفض لتجربة المستخدم.** يبدو المعالج الواحد بسيطًا. والتعقيد مخفي بداخله، وتقع الكلفة على المستخدمين الذين عليهم إعادة كتابة البيانات بعد رفض متأخر.
- **لا مكان يعيش فيه المنطق.** إن لم يكن للمشروع نموذج، أو مقدِّم، أو [طبقة الخدمة](../طبقة-الخدمة/)، فالمعالج المسكن الوحيد المتاح.
- **معالجة طلبات متمركزة على الخادم.** كانت تطبيقات الويب الكلاسيكية القائمة على الطلب والاستجابة تتحقق طبيعيًا عند POST. والفرق التي انتقلت إلى عملاء غنيين احتفظت بالشكل نفسه وأضافت معالج JavaScript يؤدي عمل POST في المتصفح.

## العواقب

- **قابلية استخدام ضعيفة.** يتعلم المستخدمون عن أخطائهم متأخرين وبعيدًا عن حيث ارتكبوها، ما ينتهك الإرشاد في استدلالات قابلية الاستخدام لـJakob Nielsen حول منع الأخطاء ومساعدة المستخدمين على التعرف عليها والتعافي منها. ويعاني المستخدمون المبتدئون والعرضيون أكثر، لأن الخبراء ومطوري النظام أنفسهم نادرًا ما يرتكبون الأخطاء التي يعاقب عليها النموذج.
- **اقتران زمني.** يجب أن يحدث كل شيء في واجهة المستخدم قبل النقرة، ويجب أن تحدث كل قاعدة بعدها. ولا تستطيع تشغيل قاعدة مبكرًا لمساعدة المستخدم، أو متأخرًا لتجميعها، دون إعادة هيكلة المعالج.
- **تماسك منخفض.** تتشارك ميزات غير مترابطة المعالج فقط لأنه لا مكان آخر لوضعها. وتغيير في قواعد الضرائب قد يكسر التنقل.
- **قواعد غير قابلة للاختبار.** قواعد العمل متشابكة مع الوصول إلى DOM واستدعاءات الشبكة، فاختبارات الوحدة غير عملية. وتغطية المنطق المهم رقيقة حتى حين تكثر الاختبارات من الطرف إلى الطرف.
- **لا إعادة استخدام.** تحتاج قناة أخرى (تطبيق هاتف، أو واجهة برمجية عامة، أو استيراد دفعي) القواعد نفسها وتحصل على نسخة، تنجرف.
- **شاشات صعبة التغيير.** إعادة تصميم التخطيط تعني تعديل الكود نفسه الذي يحسب الأسعار، فتحمل التغييرات المرئية مخاطر عمل.

## مثال

يتيح تطبيق لشركة صغيرة للموظفين إنشاء عرض سعر شحن. للنموذج بلد وجهة، ووزن، وقيمة معلنة، ومربع اختيار تأمين. وكل شيء يحدث حين يُنقر زر «احصل على العرض واحفظ».

```typescript
// quote-form.ts (browser, compiled with lib: ["dom", "es2022"])
const form = document.querySelector<HTMLFormElement>("#quote-form")!;
const saveButton = document.querySelector<HTMLButtonElement>("#save-quote")!;
const message = document.querySelector<HTMLParagraphElement>("#message")!;

saveButton.addEventListener("click", async (event) => {
  event.preventDefault();
  const country = (form.elements.namedItem("country") as HTMLSelectElement).value;
  const weightText = (form.elements.namedItem("weightKg") as HTMLInputElement).value;
  const valueText = (form.elements.namedItem("declaredValue") as HTMLInputElement).value;
  const insured = (form.elements.namedItem("insured") as HTMLInputElement).checked;

  // Validation, discovered only now
  const weight = Number(weightText);
  if (!country) { message.textContent = "Choose a destination."; return; }
  if (!Number.isFinite(weight) || weight <= 0) { message.textContent = "Weight must be positive."; return; }
  if (weight > 30 && country !== "US") { message.textContent = "International parcels are limited to 30 kg."; return; }
  const declared = Number(valueText);
  if (insured && (!Number.isFinite(declared) || declared <= 0)) {
    message.textContent = "Insured parcels need a declared value."; return;
  }

  // Pricing rules, inline
  let cents = country === "US" ? 899 : 2_499;
  cents += Math.ceil(weight) * (country === "US" ? 120 : 450);
  if (insured) cents += Math.max(300, Math.round(declared * 100 * 0.015));

  // Persistence and navigation
  const response = await fetch("/api/quotes", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ country, weight, declared, insured, cents }),
  });
  if (!response.ok) { message.textContent = "Could not save the quote."; return; }
  const { id } = (await response.json()) as { id: string };
  window.location.assign(`/quotes/${id}`);
});
```

انظر إلى ما يختبره المستخدم. يختار كندا، ويكتب 35 كغ، ويعلّم التأمين، ولا يتعلم إلا بعد النقر أن حد الوزن ينطبق. ولا يرى السعر أبدًا حتى يُحفظ. وتعيش قاعدة التسعير في المتصفح حيث يستطيع أي أحد تعديل قيمة `cents` قبل إرسالها، ولأداة الاستيراد في المكتب الخلفي نسختها الخاصة من القواعد نفسها، مختلفة قليلًا. ولاختبار «الطرود الدولية فوق 30 كغ تُرفض»، تحتاج متصفحًا.

## الحل بعد إعادة الهيكلة

الإصلاح [فصل الاهتمامات](https://en.wikipedia.org/wiki/Separation_of_concerns): أعطِ القواعد مسكنًا لا يعرف عن الشاشة، وأعطِ الشاشة طبقة رقيقة تحوّل أحداث المستخدم إلى استدعاءات على ذلك المسكن، وشغّل القواعد بأبكر ما يمكن أن تكون مفيدة. ويسمي Martin Fowler الفكرة العامة العرض المنفصل (Separated Presentation)؛ و[النموذج والعرض والمقدِّم](../النموذج-والعرض-والمقدِّم/)، و[نموذج العرض التقديمي](../نموذج-العرض-التقديمي/)، و[العرض السلبي](../العرض-السلبي/) طرق ملموسة لفعل ذلك.

```typescript
// quote-rules.ts: pure, shared by the browser and the server.
export type Country = "US" | "CA" | "MX" | "GB";
export interface QuoteInput { country?: Country; weightKg?: number; declaredValue?: number; insured: boolean }
export type FieldErrors = Partial<Record<"country" | "weightKg" | "declaredValue", string>>;

export function validateQuote(input: QuoteInput): FieldErrors {
  const errors: FieldErrors = {};
  if (!input.country) errors.country = "Choose a destination.";
  if (input.weightKg !== undefined) {
    if (!(input.weightKg > 0)) errors.weightKg = "Weight must be positive.";
    else if (input.country && input.country !== "US" && input.weightKg > 30) {
      errors.weightKg = "International parcels are limited to 30 kg.";
    }
  }
  if (input.insured && !(input.declaredValue !== undefined && input.declaredValue > 0)) {
    errors.declaredValue = "Insured parcels need a declared value.";
  }
  return errors;
}

export function priceQuoteCents(input: Required<QuoteInput>): number {
  const domestic = input.country === "US";
  let cents = domestic ? 899 : 2_499;
  cents += Math.ceil(input.weightKg) * (domestic ? 120 : 450);
  if (input.insured) cents += Math.max(300, Math.round(input.declaredValue * 100 * 0.015));
  return cents;
}

// quote-presenter.ts: owns screen state, knows nothing about the DOM.
export interface QuoteView {
  showErrors(errors: FieldErrors): void;
  showPrice(cents: number | null): void;
  setSaveEnabled(enabled: boolean): void;
  goToQuote(id: string): void;
  showMessage(text: string): void;
}

export class QuotePresenter {
  private input: QuoteInput = { insured: false };

  constructor(
    private readonly view: QuoteView,
    private readonly saveQuote: (input: Required<QuoteInput>) => Promise<{ id: string }>,
  ) {}

  change(patch: Partial<QuoteInput>): void {
    this.input = { ...this.input, ...patch };
    const errors = validateQuote(this.input);
    this.view.showErrors(errors);
    const complete = this.completeInput();
    const ok = complete !== null && Object.keys(errors).length === 0;
    this.view.showPrice(ok ? priceQuoteCents(complete) : null);
    this.view.setSaveEnabled(ok);
  }

  async save(): Promise<void> {
    const complete = this.completeInput();
    if (!complete || Object.keys(validateQuote(complete)).length > 0) return;
    try {
      const { id } = await this.saveQuote(complete);
      this.view.goToQuote(id);
    } catch {
      this.view.showMessage("Could not save the quote. Your entries are kept; try again.");
    }
  }

  private completeInput(): Required<QuoteInput> | null {
    const { country, weightKg, insured } = this.input;
    if (!country || weightKg === undefined) return null;
    return { country, weightKg, insured, declaredValue: this.input.declaredValue ?? 0 };
  }
}

// quote-form.ts: the view only forwards events and renders.
const presenter = new QuotePresenter(domQuoteView(), async (input) => {
  const res = await fetch("/api/quotes", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input), // the server recomputes the price with the same rules
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as { id: string };
});

const field = <T extends HTMLElement>(name: string) => document.querySelector<T>(`[name="${name}"]`)!;
field<HTMLSelectElement>("country").addEventListener("change", (e) =>
  presenter.change({ country: (e.target as HTMLSelectElement).value as Country }));
field<HTMLInputElement>("weightKg").addEventListener("input", (e) =>
  presenter.change({ weightKg: (e.target as HTMLInputElement).valueAsNumber }));
field<HTMLInputElement>("declaredValue").addEventListener("input", (e) =>
  presenter.change({ declaredValue: (e.target as HTMLInputElement).valueAsNumber }));
field<HTMLInputElement>("insured").addEventListener("change", (e) =>
  presenter.change({ insured: (e.target as HTMLInputElement).checked }));
document.querySelector("#save-quote")!.addEventListener("click", () => void presenter.save());

declare function domQuoteView(): QuoteView; // sets textContent, aria-invalid, disabled, location
```

الآن يرى المستخدم حد الوزن لحظة كتابة 35 بعد اختيار كندا، ويتحدث السعر الحي أثناء تقدمه. والقواعد دوال بسيطة، فاختبار الوحدة سطر واحد: `validateQuote({ country: "CA", weightKg: 35, insured: false })`. والمقدِّم قابل للاختبار بعرض مزيف ودالة حفظ مزيفة، بلا حاجة إلى متصفح. ويستورد الخادم `priceQuoteCents` ويعيد حساب السعر بدلًا من الوثوق بالعميل، فتتشارك أداة الاستيراد والواجهة البرمجية تنفيذًا واحدًا.

مسار ترحيل آمن لشاشة قائمة:

1. **استخرج القواعد أولًا.** اسحب كل تحقق وحساب من المعالج إلى دوال نقية تأخذ قيمًا بأنواع، باستخدام [استخراج دالة](../استخراج-دالة/). وأبقِ المعالج يستدعيها، فلا يتغير السلوك.
2. **انقل القواعد إلى حيث تستطيع كل قناة الوصول إليها.** ضعها في وحدة مشتركة أو خلف [طبقة الخدمة](../طبقة-الخدمة/) على الخادم. ويجب أن يعيد الخادم التحقق دائمًا: التغذية الراجعة المبكرة في المتصفح راحة، لا حد أمني أبدًا.
3. **أدخل مقدِّمًا أو نموذج عرض** يملك حالة الشاشة ويستدعي القواعد عند كل تغيير.
4. **صِل أحداث الحقول** بالمقدِّم، ثم قلّص معالج الزر إلى «استدعِ الحفظ».
5. **احذف النسخ المكررة** في الشاشات والأدوات الأخرى حالما تستدعي القواعد المشتركة.

لا تتأرجح إلى التحقق من كل ضغطة مفتاح برحلة ذهاب وإياب إلى الخادم. شغّل الفحوص الرخيصة محليًا عند كل تغيير، وشغّل الفحوص المكلفة أو المرجعية (المخزون، والائتمان، والبحث عن العناوين) عند فقدان التركيز أو مع تأخير، وأبقِ الإرسال النهائي هو المرجعية.

## متى تستخدمه

- **أدوات ونماذج أولية للاستخدام المؤقت.** صفحة إدارة داخلية يستخدمها مطوران لشهر لا تحتاج مقدِّمًا. ويطرح Evans النقطة نفسها عن الواجهة الذكية: للتطبيقات البسيطة بمنطق قليل، تسلّم بسرعة.
- **نماذج لمرة واحدة فعلًا.** نموذج تسجيل دخول أو مربع بحث واحد له مدخل واحد وإجراء واحد. ولا شيء للإرشاد بين الحقول.
- **معالجات رقيقة لا تفعل إلا استدعاء شيء آخر.** معالج نقر يجمع القيم ويستدعي طريقة خدمة واحدة مختبرة جيدًا لا بأس به. والنمط المضاد هو المنطق في المعالج، لا الزر.
- **نماذج يجب أن يقرر فيها الخادم كل شيء دفعة واحدة.** بعض القرارات (فحوص الاحتيال، وحجوزات المقاعد) تحدث بشكل مشروع عند الإرسال فقط. وحتى حينها، أبقِ القاعدة على الخادم والمعالج رقيقًا.

## متى لا تستخدمه

- **النماذج الطويلة أو متعددة الخطوات.** الدفع، ومطالبات التأمين، والإدماج، ونماذج الضرائب تحتاج تغذية راجعة مبكرة وحقولًا تابعة.
- **القواعد المشتركة عبر القنوات.** إن احتاج تطبيق هاتف، أو واجهة برمجية، أو مهمة استيراد التحقق أو التسعير نفسه، فيجب أن يعيش المنطق خارج أي شاشة واحدة.
- **المستخدمون العامون أو العرضيون.** الناس الذين لا يستخدمون النظام يوميًا يرتكبون أخطاء أكثر ويستسلمون أسرع بعد رفض متأخر.
- **القواعد التي تتغير كثيرًا.** يتغير التسعير والأهلية مع العمل؛ وتحتاج اختبارات وحدة، لا يستطيع معالج نقر امتلاكها بسهولة.
- **أي شيء ذو صلة بالأمن.** حساب الأسعار، أو الصلاحيات، أو الحدود في معالج المتصفح فقط يتيح للمستخدم تغيير النتيجة.

## أنماط ذات صلة

- [النموذج والعرض والمقدِّم](../النموذج-والعرض-والمقدِّم/): العلاج الأكثر مباشرة؛ يأخذ المقدِّم المنطق من المعالج ويصبح العرض رقيقًا.
- [نموذج العرض التقديمي](../نموذج-العرض-التقديمي/) و[النموذج والعرض ونموذج العرض](../النموذج-والعرض-ونموذج-العرض/): يُبقيان حالة الشاشة وسلوكها في كائن قابل للاختبار يرتبط به العرض.
- [العرض السلبي](../العرض-السلبي/): الشكل المتطرف لترقيق العرض، مفيد حين تريد كودًا غير مختبر قليلًا جدًا في واجهة المستخدم.
- [النموذج والعرض والمتحكم](../النموذج-والعرض-والمتحكم/): الفصل الأصلي للعرض عن منطق المجال.
- [طبقة الخدمة](../طبقة-الخدمة/): تعطي عمليات العمل مسكنًا واحدًا تستدعيه كل شاشة وقناة.
- [فصل الاهتمامات](../فصل-الاهتمامات/): المبدأ الذي ينتهكه الزر السحري.
- [كائن الإله](../كائن-الإله/): القريب على مستوى الأصناف؛ ومعالج الزر السحري كثيرًا ما يكون الباب الأمامي لكائن الإله.
- [واجهة المستخدم المتفائلة](../واجهة-المستخدم-المتفائلة/): تقنية واجهة مستخدم مختلفة عن الاستجابة بعد إجراء؛ لا تصلح المنطق المحبوس في معالج، لكنها تقترن جيدًا بمقدِّم.

## المراجع وقراءات إضافية

- Wikipedia، «Magic pushbutton». <https://en.wikipedia.org/wiki/Magic_pushbutton>
- Eric Evans، *Domain-Driven Design: Tackling Complexity in the Heart of Software*، Addison-Wesley، 2003. يصف نهج الواجهة الذكية، ومتى يكون مقبولًا، ولماذا يستبعد التصميم الموجه بالنموذج. <https://www.domainlanguage.com/ddd/>
- Martin Fowler، «GUI Architectures»، 2006. يتتبع النماذج وعناصر التحكم، وMVC، وMVP، ولماذا المنطق في عناصر الواجهة صعب الاختبار. <https://martinfowler.com/eaaDev/uiArchs.html>
- Martin Fowler، «Separated Presentation». <https://martinfowler.com/eaaDev/SeparatedPresentation.html>
- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002. يغطي Service Layer وفصل العرض عن منطق المجال. <https://martinfowler.com/books/eaa.html>
- Michael Feathers، «The Humble Dialog Box»، Object Mentor، 2002. مقال مبكر عن نقل المنطق خارج مربعات الحوار حتى يمكن اختباره.
- Jakob Nielsen، «10 Usability Heuristics for User Interface Design»، Nielsen Norman Group. <https://www.nngroup.com/articles/ten-usability-heuristics/>
- Alan Cooper وRobert Reimann وDavid Cronin وChristopher Noessel، *About Face: The Essentials of Interaction Design*، الطبعة الرابعة، Wiley، 2014. إرشاد حول النماذج، والتغذية الراجعة، وتجنب رسائل الخطأ المشروطة.
- Wikipedia، «Anti-pattern». <https://en.wikipedia.org/wiki/Anti-pattern>
