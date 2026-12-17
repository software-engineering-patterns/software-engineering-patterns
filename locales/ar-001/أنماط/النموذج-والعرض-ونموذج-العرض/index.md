---
title: النموذج والعرض ونموذج العرض
slug: النموذج-والعرض-ونموذج-العرض
category: user-interface
kind: pattern
summary: ضع حالة الشاشة وسلوكها في نموذج عرض لا يعرف شيئًا عن العرض، ودع آلية ربط بيانات تبقي العرض ونموذج العرض متزامنين.
aliases:
  - النموذج والعرض ونموذج العرض
  - MVVM
  - النموذج-العرض-الرابط
  - Model-View-ViewModel
  - Model-View-Binder
tags:
  - user-interface
  - data-binding
  - presentation
  - testability
related:
  - نموذج-العرض-التقديمي
  - النموذج-والعرض-والمقدِّم
  - النموذج-والعرض-والمتحكم
  - النموذج-والعرض-والتحديث
  - المراقب
  - الأمر
  - الإشارات
---
# النموذج والعرض ونموذج العرض

## ملخص

يعطي النموذج-العرض-نموذج العرض (MVVM) كل شاشة نموذج عرض: كائنًا عاديًا يكشف حالة الشاشة خصائص قابلة للمراقبة وإجراءاتها أوامر. ويصرّح العرض بروابط إلى تلك الخصائص والأوامر، وتبقي آلية [ربط بيانات](https://en.wikipedia.org/wiki/Data_binding) الجانبين متزامنين. ولا يشير نموذج العرض أبدًا إلى العرض، فيسهل اختباره، ولا يحتوي العرض تقريبًا أي كود.

## أسماء أخرى

MVVM. ويستخدم بعض الكتّاب النموذج-العرض-الرابط (Model-View-Binder أو MVB)، الذي يؤكد أن الرابط هو الجزء الذي يجعل النمط يعمل. وMVVM تخصيص لـ[نموذج العرض التقديمي](../نموذج-العرض-التقديمي/) لدى Martin Fowler للمنصات ذات محرك ربط.

## الغرض

إزالة كود المزامنة المكتوب يدويًا بين الشاشة ومنطقها. ودع المصممين يملكون العرض ترميزًا، ودع المطورين يملكون السلوك صنفًا قابلًا للاختبار، ودع رابطًا على مستوى الإطار يصلهما.

## المشكلة

تبني نموذج دفع في صفحة الدفع. له حقول لاسم حامل البطاقة، ورقم البطاقة، وتاريخ الانتهاء، والمبلغ. ينسق حقل رقم البطاقة نفسه في مجموعات من أربعة. ويُظهر كل حقل خطأه الخاص بعد أن يغادره المستخدم. ولا يُفعَّل زر الدفع إلا حين يكون كل حقل صالحًا ولا دفع جارٍ. وأثناء الدفع، يظهر مؤشر دوار وتصبح الحقول للقراءة فقط. وبعد النجاح، يظهر رقم إيصال.

مع [النموذج والعرض والمقدِّم](../النموذج-والعرض-والمقدِّم/)، ستكتب واجهة عرض بدزينة دوال (`setCardNumberText`، و`setCardNumberError`، و`setPayEnabled`، و`setFieldsReadOnly`، وهكذا)، وسيستدعيها المقدّم في اللحظات الصحيحة بالضبط. فوّت استدعاءً واحدًا في فرع واحد ويبقى زر الدفع معطلًا إلى الأبد. ومعظم الكود سباكة تنسخ القيم من مكان إلى آخر وبالعكس.

ما تريده وصف العلاقة مرة («يُفعّل زر الدفع حين تكون `canPay` صحيحة») وجعل المنصة تبقيها صحيحة. هذا ما يقدمه ربط البيانات، وMVVM النمط الذي يعطي الربط هدفًا حسن الشكل.

## السياق والقوى المؤثرة

- **كود المزامنة ممل ومعيب.** نسخ القيم بين عناصر الواجهة والكائنات مع كل تغيير هو مصدر علل «لم يتحدث الملصق».
- **لا يزال منطق العرض يحتاج اختبارات.** ينبغي أن تكون رسائل التحقق، والتفعيل، وحالات الجريان قابلة للاختبار دون واجهة مستخدم عاملة.
- **يريد المصممون والمطورون أدوات مختلفة.** تدع العروض القائمة على الترميز (XAML، وقوالب HTML) المصممين يعملون دون لمس كود السلوك.
- **الربط ضمني.** السلوك الذي يعيش في تعابير الربط أصعب تتبعًا وتصحيحًا من استدعاء دالة صريح.
- **الدقة مهمة.** تجعل الخصائص القابلة للمراقبة الدقيقة الكثيرة جدًا نموذج العرض صاخبًا؛ والقليلة جدًا تجبر العرض على حساب الأشياء بنفسه.

## الحل

قدّم نموذج عرض بين العرض والنموذج، وأعطه شكلًا يستطيع رابط استهلاكه.

المشاركون:

- **النموذج**: كائنات النطاق وخدماته، مثل عميل بوابة دفع وقواعد التحقق من البطاقات.
- **نموذج العرض**: تجريد للعرض. يكشف الحالة خصائص قابلة للمراقبة (`cardNumber`، و`cardNumberError`، و`isPaying`)، والحالة المشتقة خصائص محسوبة (`canPay`)، والإجراءات أوامر (`pay`) تعرف هل تستطيع التنفيذ حاليًا. يستدعي النموذج ويحدّث خصائصه الخاصة. ولا يحمل مرجعًا للعرض أو لأي نوع عنصر واجهة.
- **العرض**: ترميز أو كود رقيق يصرّح بالروابط: «مربع النص هذا مربوط ربطًا ثنائي الاتجاه بـ`cardNumber`»، و«هذا الزر يشغّل `pay` ويُفعَّل حين تكون `pay.canExecute`».
- **الرابط**: آلية الإطار التي تشترك في إخطارات تغيير الخصائص، وتحدّث عناصر الواجهة، وتكتب مدخلات المستخدم عائدة إلى نموذج العرض. في WPF هذا محرك الربط المدفوع بـ`INotifyPropertyChanged`؛ وفي مكتبات الويب يُبنى عادةً على [المراقب](../المراقب/) أو [الإشارات](../الإشارات/).

اتجاه المعرفة هو المفتاح. في MVP، يعرف المقدّم العرض عبر واجهة ويدفع إليه. وفي MVVM، لا يعرف نموذج العرض شيئًا عن العرض؛ يسحب العرض الحالة عبر الروابط. ولهذا يستطيع نموذج عرض واحد قيادة عدة عروض، ولهذا لا تحتاج الاختبارات عرضًا مزيفًا إطلاقًا: تقرأ خصائص نموذج العرض مباشرة.

قدّم John Gossman، معماري في فريق Windows Presentation Foundation (WPF) لدى Microsoft، الاسم عام 2005، واصفًا إياه متغيرًا من نموذج العرض التقديمي مفصلًا لـWPF.

## البنية

```mermaid
flowchart LR
    View -- two-way bindings --> Binder
    Binder -- reads properties, runs commands --> ViewModel
    ViewModel -- property changed --> Binder
    Binder -- updates widgets --> View
    ViewModel -- calls --> Model
    Model -- results --> ViewModel
```

لا يستدعي العرض نموذج العرض مباشرة في الكود أبدًا؛ يصرّح بالروابط، ويقوم الرابط بالعمل. حين يكتب المستخدم، يكتب الرابط إلى خاصية في نموذج العرض. ويعيد نموذج العرض حساب الخصائص المشتقة ويطلق إخطارات التغيير. ويسمعها الرابط ويحدّث كل عنصر واجهة مربوط. وحين يضغط المستخدم الدفع، يستدعي الرابط الأمر `pay`، الذي يستدعي النموذج ويحدّث الخصائص مع تقدم الدفع.

## مثال

تشحن منصات مثل WPF و.NET MAUI رابطًا. ولإبقاء هذا المثال خاليًا من الأطر، هذا كائن قابل للمراقبة ورابط أدنى في TypeScript، تقريبًا ما ستعطيك إياه مكتبة صغيرة.

```typescript
type Listener = () => void;

export class Observable<T> {
  private readonly listeners = new Set<Listener>();
  constructor(private current: T) {}
  get value(): T { return this.current; }
  set value(next: T) {
    if (Object.is(next, this.current)) return;
    this.current = next;
    for (const listener of this.listeners) listener();
  }
  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
}

export class Computed<T> {
  private readonly listeners = new Set<Listener>();
  constructor(private readonly compute: () => T, sources: Array<Observable<unknown>>) {
    for (const source of sources) source.subscribe(() => this.listeners.forEach((l) => l()));
  }
  get value(): T { return this.compute(); }
  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
}

export class AsyncCommand {
  constructor(private readonly run: () => Promise<void>, readonly canExecute: Computed<boolean>) {}
  async execute(): Promise<void> {
    if (this.canExecute.value) await this.run();
  }
}
```

يحمل نموذج العرض كل جزء من سلوك الشاشة. لاحظ أنه لا يستورد شيئًا من DOM.

```typescript
export interface PaymentGateway {
  charge(request: { cardholder: string; cardNumber: string; expiry: string; amountCents: number }): Promise<{ receipt: string }>;
}

const digitsOnly = (s: string) => s.replace(/\D/g, "");

function luhnValid(digits: string): boolean {
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let d = Number(digits[digits.length - 1 - i]);
    if (i % 2 === 1) { d *= 2; if (d > 9) d -= 9; }
    sum += d;
  }
  return digits.length >= 13 && sum % 10 === 0;
}

export class PaymentViewModel {
  readonly cardholder = new Observable("");
  readonly cardNumber = new Observable("");
  readonly expiry = new Observable("");
  readonly isPaying = new Observable(false);
  readonly receipt = new Observable<string | null>(null);
  readonly failure = new Observable<string | null>(null);

  readonly cardNumberError = new Computed(() => {
    const digits = digitsOnly(this.cardNumber.value);
    return digits.length === 0 || luhnValid(digits) ? null : "That card number does not look right.";
  }, [this.cardNumber]);

  readonly expiryError = new Computed(() => {
    const match = /^(\d{2})\/(\d{2})$/.exec(this.expiry.value);
    if (this.expiry.value === "") return null;
    if (!match) return "Use MM/YY.";
    const expiresAt = new Date(2000 + Number(match[2]), Number(match[1]));
    return expiresAt > new Date() ? null : "This card has expired.";
  }, [this.expiry]);

  readonly canPay = new Computed(
    () =>
      !this.isPaying.value &&
      this.receipt.value === null &&
      this.cardholder.value.trim() !== "" &&
      digitsOnly(this.cardNumber.value) !== "" &&
      this.expiry.value !== "" &&
      this.cardNumberError.value === null &&
      this.expiryError.value === null,
    [this.isPaying, this.receipt, this.cardholder, this.cardNumber, this.expiry],
  );

  readonly pay = new AsyncCommand(() => this.submit(), this.canPay);

  constructor(private readonly gateway: PaymentGateway, readonly amountCents: number) {}

  formatCardNumber(): void {
    this.cardNumber.value = digitsOnly(this.cardNumber.value).replace(/(\d{4})(?=\d)/g, "$1 ");
  }

  private async submit(): Promise<void> {
    this.isPaying.value = true;
    this.failure.value = null;
    try {
      const { receipt } = await this.gateway.charge({
        cardholder: this.cardholder.value.trim(),
        cardNumber: digitsOnly(this.cardNumber.value),
        expiry: this.expiry.value,
        amountCents: this.amountCents,
      });
      this.receipt.value = receipt;
    } catch {
      this.failure.value = "The payment was declined. No money was taken.";
    } finally {
      this.isPaying.value = false;
    }
  }
}
```

العرض مجموعة روابط من سطر واحد. في WPF أو MAUI ستكون هذه سمات XAML؛ وهنا هي استدعاءات مساعدات صغيرة.

```typescript
type Readable<T> = { readonly value: T; subscribe(listener: () => void): () => void };

function bindText(el: HTMLElement, source: Readable<string | null>): void {
  const update = () => { el.textContent = source.value ?? ""; };
  source.subscribe(update);
  update();
}

function bindValue(input: HTMLInputElement, source: Observable<string>, onBlur?: () => void): void {
  source.subscribe(() => { if (input.value !== source.value) input.value = source.value; });
  input.addEventListener("input", () => { source.value = input.value; });
  if (onBlur) input.addEventListener("blur", onBlur);
  input.value = source.value;
}

function bindCommand(button: HTMLButtonElement, command: AsyncCommand): void {
  const update = () => { button.disabled = !command.canExecute.value; };
  command.canExecute.subscribe(update);
  button.addEventListener("click", () => void command.execute());
  update();
}

declare const gateway: PaymentGateway;

const $ = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const vm = new PaymentViewModel(gateway, 4_999);

bindValue($<HTMLInputElement>("#cardholder"), vm.cardholder);
bindValue($<HTMLInputElement>("#card-number"), vm.cardNumber, () => vm.formatCardNumber());
bindValue($<HTMLInputElement>("#expiry"), vm.expiry);
bindText($("#card-number-error"), vm.cardNumberError);
bindText($("#expiry-error"), vm.expiryError);
bindText($("#receipt"), vm.receipt);
bindText($("#failure"), vm.failure);
bindCommand($<HTMLButtonElement>("#pay"), vm.pay);
```

لا يحتاج الاختبار عرضًا إطلاقًا: اضبط الخصائص، وشغّل الأمر، واقرأ الخصائص.

```typescript
const testVm = new PaymentViewModel({ charge: async () => ({ receipt: "R-1001" }) }, 1_500);
testVm.cardholder.value = "Ada Lovelace";
testVm.cardNumber.value = "4242 4242 4242 4242";
testVm.expiry.value = "12/39";
console.assert(testVm.canPay.value === true);
await testVm.pay.execute();
console.assert(testVm.receipt.value === "R-1001" && testVm.canPay.value === false);
```

## متى تستخدمه

- لمنصتك محرك ربط من الدرجة الأولى: WPF، و.NET MAUI، وAvalonia، وJetpack Compose مع ViewModel في Android، وKnockout، أو مكتبة ويب قائمة على الإشارات.
- للشاشات حالة غنية مترابطة (التحقق، والتفعيل، والتقدم) ستحتاج خلاف ذلك كثيرًا من المزامنة اليدوية.
- تريد منطق العرض مغطى باختبارات سريعة دون أي عرض مزيف.
- يصون المصممون العروض ترميزًا وينبغي ألا يحتاجوا تحرير كود السلوك.
- ينبغي أن يقود نموذج عرض واحد عدة عروض، مثل تخطيطي الهاتف والجهاز اللوحي للشاشة نفسها.

## متى لا تستخدمه

- ليس لمنصتك محرك ربط. كتابة رابطك الخاص لشاشة واحدة عمل أكثر من [النموذج والعرض والمقدِّم](../النموذج-والعرض-والمقدِّم/).
- يعيد إطار واجهة المستخدم لديك العرض من حالة غير قابلة للتغيير (Elm، وReact مع مختزِل). يلائم [النموذج والعرض والتحديث](../النموذج-والعرض-والتحديث/) ذلك النموذج أفضل من الخصائص القابلة للمراقبة القابلة للتغيير.
- الشاشة بسيطة وللقراءة فقط؛ يكفي قالب معروض من كائن عادي.
- الأداء حرج ويظهر عبء محرك الربط (الانعكاس، والاشتراكات الدقيقة الكثيرة) في ملفات التحليل، مثلًا في الشبكات الكبيرة جدًا.
- لا يستطيع فريقك تصحيح الروابط. إخفاقات الربط الصامتة (مسار خاصية مكتوب خطأً يرتبط بلا شيء) كلفة حقيقية على بعض المنصات.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| كود مزامنة قليل أو معدوم | سلوك الربط ضمني وأصعب تصحيحًا |
| نموذج العرض قابل للاختبار دون أي عرض | يتطلب محرك ربط أو مكتبة |
| لا يعرف نموذج العرض العرض، فيستطيع خدمة عدة عروض | قد تتضخم نماذج العرض إلى «كائنات إلهية» للشاشات المعقدة |
| يعمل المصممون والمطورون على ملفات منفصلة | قد تكلّف القابلات للمراقبة الدقيقة ذاكرة وأداءً |
| تركّز الأوامر منطق «هل أستطيع فعل هذا الآن؟» | قد يخلق الربط ثنائي الاتجاه حلقات تحديث إن لم يُحرس |

التوتر المحوري بين التدفق الصريح والضمني. يزيل الربط الكود المتكرر بالضبط بإخفاء خطوة «انسخ هذه القيمة هناك»، والخطوات المخفية أصعب استدلالًا حين يسوء شيء. أبقِ نماذج العرض صغيرة ومركزة، وأبقِ تعابير الربط تافهة (لا منطق في الترميز)، وضع كل قرار في خاصية نموذج عرض تستطيع اختبارها.

## ملاحظات التنفيذ

- **لا أنواع عرض في نموذج العرض.** إن استورد نموذج عرض عنصر واجهة، أو لونًا، أو متحكم تنقل، فقد توقف عن كونه قابلًا للاختبار. اكشف قيمة منطقية `isOverdue` ودع العرض يختار اللون.
- **اكشف قيمًا جاهزة للإظهار.** ترتبط النصوص المنسقة والقيم المنطقية بنظافة؛ وتدفع كائنات النطاق الخام منطق التنسيق إلى العرض أو إلى المحوّلات.
- **احرس الروابط ثنائية الاتجاه.** لا تُخطر إلا حين تتغير القيمة فعلًا (فحص `Object.is` أعلاه)، وإلا قد يدور منسق يعيد كتابة المدخل إلى الأبد.
- **تحمل الأوامر تفعيلها الخاص.** يبقي أمر بفحص `canExecute` «هل الزر مفعّل» في مكان واحد بدلًا من بعثرته عبر العرض.
- **العمر مهم.** يجب التخلص من اشتراكات العرض في نموذج عرض أطول عمرًا، وإلا يسرّب العرض. ويوجد ViewModel في Android أساسًا للنجاة من تغييرات الضبط بينما تأتي العروض وتذهب.
- **ركّب نماذج العرض.** قسّم شاشة كبيرة إلى نماذج عرض أبناء (واحد لكل لوحة) بدلًا من صنف واحد بستين خاصية.
- **استخدم مجموعة أدوات المنصة.** على .NET، تولّد حزمة CommunityToolkit.Mvvm الكود المتكرر لتغيير الخصائص والأوامر؛ وعلى الويب، تلعب مكتبات الإشارات دور الرابط.

## استخدامات معروفة

- Windows Presentation Foundation (WPF)، وSilverlight، و.NET MAUI، حيث MVVM النمط الموصى به، مدعومًا بـ`INotifyPropertyChanged`، و`ICommand`، وروابط XAML.
- مكتبة Prism من Microsoft وحزمة CommunityToolkit.Mvvm لـ.NET.
- Knockout.js، المبنية حول القابلات للمراقبة والروابط التصريحية في HTML.
- صنف `ViewModel` في Android Jetpack، المستخدم مع LiveData، أو تدفقات Kotlin، أو Jetpack Compose.
- Vue.js، التي أشار توثيقها إلى أن تصميمها استُلهم جزئيًا من MVVM.

## أنماط ذات صلة

- [نموذج العرض التقديمي](../نموذج-العرض-التقديمي/): النمط العام الذي يخصصه MVVM؛ ويضيف MVVM افتراض وجود محرك ربط.
- [النموذج والعرض والمقدِّم](../النموذج-والعرض-والمقدِّم/): يدفع المقدّم إلى واجهة عرض؛ ويُسحب من نموذج العرض عبر الروابط ولا يرى العرض أبدًا.
- [النموذج والعرض والمتحكم](../النموذج-والعرض-والمتحكم/): السلف الذي تراقب فيه العروض النموذج مباشرة.
- [النموذج والعرض والتحديث](../النموذج-والعرض-والتحديث/): يستبدل الخصائص القابلة للمراقبة القابلة للتغيير بحالة غير قابلة للتغيير ورسائل.
- [المراقب](../المراقب/): آلية إخطار التغيير تحت معظم الروابط.
- [الإشارات](../الإشارات/): بدائية تفاعلية دقيقة حديثة كثيرًا ما تُستخدم لبناء نماذج العرض على الويب.
- [الأمر](../الأمر/): شكل إجراءات نموذج العرض، بما فيها فحص «هل يمكن التنفيذ».

## المراجع وقراءات إضافية

- John Gossman، «Introduction to Model/View/ViewModel pattern for building WPF apps»، مدونة Microsoft، 2005. <https://learn.microsoft.com/en-us/archive/blogs/johngossman/introduction-to-modelviewviewmodel-pattern-for-building-wpf-apps>
- Josh Smith، «WPF Apps With The Model-View-ViewModel Design Pattern»، *MSDN Magazine*، فبراير 2009. <https://learn.microsoft.com/en-us/archive/msdn-magazine/2009/february/patterns-wpf-apps-with-the-model-view-viewmodel-design-pattern>
- Martin Fowler، «Presentation Model»، martinfowler.com، 2004. <https://martinfowler.com/eaaDev/PresentationModel.html>
- Microsoft، «Model-View-ViewModel»، في *Enterprise Application Patterns Using .NET MAUI*، Microsoft Learn. <https://learn.microsoft.com/en-us/dotnet/architecture/maui/mvvm>
- Microsoft، «Introduction to the MVVM Toolkit»، توثيق .NET Community Toolkit. <https://learn.microsoft.com/en-us/dotnet/communitytoolkit/mvvm/>
- Android Developers، «ViewModel overview». <https://developer.android.com/topic/libraries/architecture/viewmodel>
- توثيق Knockout.js، «Observables». <https://knockoutjs.com/documentation/observables.html>
- ويكيبيديا، «Model–view–viewmodel». <https://en.wikipedia.org/wiki/Model%E2%80%93view%E2%80%93viewmodel>
