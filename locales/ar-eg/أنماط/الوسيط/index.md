---
title: الوسيط
slug: الوسيط
category: object-oriented-design
kind: pattern
summary: وجّه التفاعلات بين مجموعة من الكائنات عبر كائن منسِّق واحد، حتى تكف الكائنات عن الإشارة بعضها إلى بعض مباشرة.
aliases:
  - الوسيط
  - الموجِّه
  - المنسِّق
  - Mediator
  - Director
  - Coordinator
tags:
  - gof
  - behavioral
  - decoupling
  - user-interface
related:
  - المراقب
  - الواجهة
  - التنسيق-المركزي
  - وسيط-الرسائل
  - مدير-العمليات
  - النموذج-والعرض-والمقدِّم
  - الأمر
  - كائن-الإله
---
# الوسيط

## ملخص

يستبدل الوسيط تشابكًا من الكائنات التي يعرف كلٌّ منها الآخر بنجمة: يتحدث كل كائن (زميل) إلى وسيط واحد فقط، ويقرر الوسيط من غيره يحتاج إلى التفاعل. وقواعد التفاعل، التي كانت متناثرة على كل مشارك، صارت تعيش في مكان واحد يمكنك قراءته وتغييره. والحالة الكلاسيكية نموذج تعتمد حقوله بعضها على بعض؛ وتتوسع الفكرة نفسها إلى وسطاء الرسائل ومنسّقي الخدمات.

## أسماء أخرى

الموجِّه (Director)، من مثال «موجّه» مربع الحوار في كتاب [Design Patterns](https://en.wikipedia.org/wiki/Design_Patterns). والمنسِّق والمتحكم اسمان غير رسميين شائعان. وتستخدم عدة مكتبات في .NET اسم «mediator» لموزّع داخل العملية يوجّه الطلبات إلى معالجات، وهي فكرة ذات صلة لكنها أضيق، تُناقش أدناه.

## الغرض

تعريف كائن يغلّف كيفية تفاعل مجموعة من الكائنات. يعزّز الوسيط [الترابط](https://en.wikipedia.org/wiki/Coupling_(computer_programming)) المرن بمنع الكائنات من الإشارة بعضها إلى بعض صراحةً، ويتيح لك تغيير تفاعلها باستقلال. هذه صياغة الكتاب، وما زالت أوضح بيان للهدف: يبقى الزملاء قابلين لإعادة الاستخدام لأن معرفة كيفية تعاونهم تعيش في مكان آخر.

## المشكلة

خذ نموذج إتمام الشراء في متجر إلكتروني. فيه محدِّد للدولة، ومحدِّد للمنطقة، ومحدِّد لطريقة الشحن، وحقل لرمز الخصم، ومربع اختيار «هذه هدية» مع حقل لرسالة الهدية، وزر الدفع. والحقول ليست مستقلة:

- تغيير الدولة يعيد تحميل قائمة المناطق، ويمسح المنطقة إن لم تعد صالحة، ويعطّل محدِّد المنطقة للدول التي لا مناطق لها.
- تقرر الدولة أيضًا أي طرق الشحن متاحة. فالشحن السريع لا يُقدَّم في كل مكان، وقد يصبح اختيار قائم غير صالح.
- لا يُفعَّل حقل رسالة الهدية إلا ما دام مربع الهدية محددًا، ويُمسح حين يُلغى تحديده.
- رمز الخصم غير المعروف يُظهر خطأ.
- لا يُفعَّل زر الدفع إلا حين يكون كل حقل مطلوب صالحًا.

وضعت النسخة الأولى هذا المنطق في معالجات التغيير الخاصة بعناصر الواجهة. فحمل محدِّد الدولة مراجع إلى محدِّد المنطقة ومحدِّد الشحن وزر الدفع. وحمل حقل الخصم مرجعًا إلى زر الدفع. وحمل مربع الهدية مرجعًا إلى حقل الرسالة وزر الدفع. وأضافت كل قاعدة جديدة مرجعًا آخر. ومع ستة عناصر، هناك ما يصل إلى ثلاثين رابطًا موجّهًا ممكنًا بينها، وكان الفريق قد ربط اثني عشر منها.

كانت العواقب متوقعة. لم يمكن إعادة استخدام محدِّد الدولة في صفحة إعدادات الحساب، لأنه أصرّ على التحدث إلى محدِّد شحن لا تملكه تلك الصفحة. وتكرر منطق «هل اكتمل النموذج؟» في أربعة معالجات واختلف في أحدها، فكان زر الدفع يُفعَّل أحيانًا دون طريقة شحن. ولفهم ما يحدث حين يغيّر العميل الدولة، كان عليك قراءة كل المعالجات.

## السياق والقوى المؤثرة

- **يجب أن تتعاون الكائنات بطرق معقدة ومحددة جيدًا.** التغييرات في أحدها تتموج إلى عدة كائنات أخرى.
- **المراجع المباشرة تجعل إعادة استخدام كل كائن صعبة.** العنصر الذي يعرف جيرانه لا يعمل إلا مع أولئك الجيران.
- **تتغير قواعد التفاعل أكثر مما تتغير الكائنات.** الحقول مستقرة؛ وقواعد الأعمال المتعلقة بها ليست كذلك.
- **ينبغي أن يكون منطق التعاون مقروءًا في مكان واحد.** أسئلة مثل «متى يُفعَّل زر الدفع؟» تستحق إجابة واحدة.
- **مركزة المنطق تركّز التعقيد.** المنسِّق الذي يعرف كل شيء قد ينمو ليصبح أكبر صنف في النظام وأكثرها هشاشة.

## الحل

أدخِل كائنًا وسيطًا يعرف كل الزملاء. يحمل كل زميل مرجعًا إلى الوسيط فقط. وحين يحدث شيء لزميل (تتغير قيمة، أو يُنقر زر)، يخبر الوسيط. ويقرر الوسيط ما يعنيه ذلك ويستدعي الزملاء الذين يحتاجون إلى الاستجابة. ولا يستدعي الزملاء بعضهم بعضًا أبدًا.

المشاركون هم:

- **الوسيط**: الواجهة التي يستخدمها الزملاء للإبلاغ عن الأحداث، مثل `notify(sender, event)`.
- **الوسيط الملموس**: يطبّق قواعد التعاون ويحمل مراجع إلى الزملاء، مثل `CheckoutForm`.
- **الزملاء**: الكائنات المشاركة، مثل `SelectField` و`TextField` و`Checkbox` و`Button`. يعرف كلٌّ منها وسيطه ولا شيء عن أقرانه.

ينخفض عدد العلاقات من n مضروبًا في (n ناقص 1) رابطًا محتملًا بين الأقران إلى n رابطًا بالوسيط. وينتقل بروتوكول التفاعل من أجزاء صغيرة كثيرة إلى كائن واحد. ويمكن استبدال ذلك الكائن أو اشتقاقه لإعطاء الزملاء أنفسهم سلوكًا مختلفًا، ويمكن إعادة استخدام كل زميل في أي مكان يُوفَّر فيه وسيط مختلف.

كثيرًا ما يُخلط بين الوسيط و[المراقب](../المراقب/)، وكثيرًا ما يعملان معًا. في المراقب، يبث الموضوع التغييرات إلى من اشترك، ولا يعرف الموضوع ولا يهتم بما يفعله المشتركون. وفي الوسيط، يعرف المنسِّق بالضبط من يشارك ويوجّههم بنشاط. وعادةً يُخطر الزملاء الوسيطَ باستخدام حدث على طريقة المراقب، ثم يجري الوسيط استدعاءات مباشرة.

## البنية

```mermaid
classDiagram
    class Mediator {
        <<interface>>
        +notify(sender, event)
    }
    class CheckoutForm {
        +country: SelectField
        +region: SelectField
        +shipping: SelectField
        +promo: TextField
        +pay: Button
        +notify(sender, event)
    }
    class Widget {
        <<abstract>>
        -mediator: Mediator
        #emit(event)
    }
    class SelectField
    class TextField
    class Checkbox
    class Button
    Mediator <|.. CheckoutForm
    Widget <|-- SelectField
    Widget <|-- TextField
    Widget <|-- Checkbox
    Widget <|-- Button
    Widget --> Mediator : reports to
    CheckoutForm --> SelectField : directs
    CheckoutForm --> TextField : directs
    CheckoutForm --> Checkbox : directs
    CheckoutForm --> Button : directs
```

يوسّع كل عنصر واجهة صنفًا أساسيًا صغيرًا يحمل مرجعًا إلى `Mediator` ويطلق الأحداث إليه. يطبّق `CheckoutForm` الوسيط، ويملك العناصر، ويحتوي كل قاعدة حول كيفية تأثير بعضها في بعض. والأسهم من العناصر لا تشير إلا إلى واجهة الوسيط، وهذا ما يُبقيها قابلة لإعادة الاستخدام.

## مثال

الزملاء عناصر واجهة عامة لا تعرف شيئًا عن إتمام الشراء. وهي هنا كائنات بسيطة حتى يعمل المثال في أي مكان؛ وفي المتصفح ستغلّف عناصر DOM.

```typescript
type UiEvent = "change" | "click";

interface Mediator {
  notify(sender: Widget, event: UiEvent): void;
}

abstract class Widget {
  enabled = true;
  private mediator?: Mediator;

  constructor(readonly name: string) {}

  attach(mediator: Mediator): void {
    this.mediator = mediator;
  }

  protected emit(event: UiEvent): void {
    this.mediator?.notify(this, event);
  }
}

class SelectField extends Widget {
  private current: string | null = null;
  private choices: readonly string[] = [];

  get value(): string | null { return this.current; }
  get options(): readonly string[] { return this.choices; }

  setOptions(options: readonly string[]): void {
    this.choices = options;
    if (this.current !== null && !options.includes(this.current)) this.current = null;
  }

  select(value: string): void {
    if (!this.enabled || !this.choices.includes(value)) throw new Error(`cannot select ${value} in ${this.name}`);
    this.current = value;
    this.emit("change");
  }
}

class TextField extends Widget {
  value = "";
  error: string | null = null;

  type(text: string): void {
    if (!this.enabled) return;
    this.value = text;
    this.emit("change");
  }
}

class Checkbox extends Widget {
  checked = false;

  toggle(): void {
    this.checked = !this.checked;
    this.emit("change");
  }
}

class Button extends Widget {
  click(): void {
    if (this.enabled) this.emit("click");
  }
}
```

تعيش كل معرفة إتمام الشراء في الوسيط. وقراءة `notify` و`refresh` تخبرك بكل ما يفعله النموذج:

```typescript
const REGIONS: Readonly<Record<string, readonly string[]>> = {
  US: ["CA", "NY", "TX", "WA"],
  CA: ["BC", "ON", "QC"],
  DE: [],
};
const SHIPPING: Readonly<Record<string, readonly string[]>> = {
  US: ["ground", "express", "overnight"],
  CA: ["ground", "express"],
  DE: ["international"],
};
const PROMO_CODES = new Set(["WINTER10", "FREESHIP"]);

interface CheckoutSelection {
  country: string;
  region: string | null;
  shipping: string;
  promoCode: string | null;
  giftMessage: string | null;
}

class CheckoutForm implements Mediator {
  readonly country = new SelectField("country");
  readonly region = new SelectField("region");
  readonly shipping = new SelectField("shipping");
  readonly promo = new TextField("promo");
  readonly gift = new Checkbox("gift");
  readonly giftMessage = new TextField("giftMessage");
  readonly pay = new Button("pay");

  constructor(private readonly onSubmit: (selection: CheckoutSelection) => void) {
    for (const widget of [this.country, this.region, this.shipping, this.promo, this.gift, this.giftMessage, this.pay]) {
      widget.attach(this);
    }
    this.country.setOptions(Object.keys(REGIONS));
    this.refresh();
  }

  notify(sender: Widget, event: UiEvent): void {
    switch (sender) {
      case this.country: {
        const code = this.country.value ?? "";
        this.region.setOptions(REGIONS[code] ?? []);
        this.shipping.setOptions(SHIPPING[code] ?? []);
        break;
      }
      case this.promo: {
        const code = this.promo.value.trim().toUpperCase();
        this.promo.error = code === "" || PROMO_CODES.has(code) ? null : "Unknown promo code";
        break;
      }
      case this.gift:
        if (!this.gift.checked) this.giftMessage.value = "";
        break;
      case this.pay:
        if (event === "click") this.onSubmit(this.selection());
        return;
    }
    this.refresh();
  }

  private refresh(): void {
    this.region.enabled = this.region.options.length > 0;
    this.shipping.enabled = this.shipping.options.length > 0;
    this.giftMessage.enabled = this.gift.checked;
    this.pay.enabled = this.isComplete();
  }

  private isComplete(): boolean {
    return (
      this.country.value !== null &&
      (!this.region.enabled || this.region.value !== null) &&
      this.shipping.value !== null &&
      this.promo.error === null &&
      this.giftMessage.value.length <= 200
    );
  }

  private selection(): CheckoutSelection {
    const country = this.country.value;
    const shipping = this.shipping.value;
    if (country === null || shipping === null) throw new Error("form is incomplete");
    return {
      country,
      region: this.region.value,
      shipping,
      promoCode: this.promo.value.trim().toUpperCase() || null,
      giftMessage: this.gift.checked ? this.giftMessage.value : null,
    };
  }
}
```

يُظهر تشغيل النموذج الآثار المتموجة، وكلها ينسّقها كائن واحد:

```typescript
const form = new CheckoutForm((selection) => console.log("submitting", selection));

form.pay.enabled;                 // false
form.country.select("CA");
form.region.options;              // ["BC", "ON", "QC"]
form.region.select("ON");
form.shipping.select("express");
form.pay.enabled;                 // true

form.promo.type("WINTER1");
form.promo.error;                 // "Unknown promo code"
form.pay.enabled;                 // false
form.promo.type("winter10");

form.country.select("DE");        // region cleared and disabled; "express" not offered, so shipping cleared
form.pay.enabled;                 // false
form.shipping.select("international");

form.gift.toggle();
form.giftMessage.type("Happy holidays, Sam!");
form.pay.click();
// submitting { country: "DE", region: null, shipping: "international", promoCode: "WINTER10", giftMessage: "Happy holidays, Sam!" }
```

يمكن الآن إعادة استخدام `SelectField` في صفحة إعدادات الحساب مع وسيط مختلف، وتوجد قاعدة «الدفع يتطلب طريقة شحن» مرة واحدة بالضبط. واختبار القواعد يعني تشغيل العناصر وفحص الحالة، دون حاجة إلى العرض.

## متى تستخدمه

- حين تتواصل مجموعة من الكائنات بطرق محددة جيدًا لكنها معقدة، ويصعب فهم شبكة المراجع الناتجة. والنماذج ومربعات الحوار ولوحات المعلومات ذات عناصر التحكم المترابطة هي الحالة الكلاسيكية.
- حين تريد إعادة استخدام مكوّنات لا يمكن فصلها حاليًا عن جيرانها.
- حين ينبغي أن يكون السلوك الموزع على عدة أصناف قابلًا للتخصيص دون اشتقاق كلٍّ منها؛ فتستبدل الوسيط بدلًا من ذلك.
- حين يجب تنسيق عدة خدمات أو وحدات عبر سير عمل متعدد الخطوات، وتريد تعريف ذلك السير في مكان واحد (النسخة على مستوى الخدمات هي [التنسيق المركزي](../التنسيق-المركزي/) أو [مدير العمليات](../مدير-العمليات/)).
- حين ينبغي إضافة المكوّنات أو إزالتها دون تحرير كل مكوّن آخر.

## متى لا تستخدمه

- حين يتفاعل كائنان أو ثلاثة ببساطة. فالاستدعاء المباشر أو استدعاء الرد أسهل في التتبع من صنف منسِّق إضافي.
- حين لا يحتاج الناشر إلى معرفة من يتفاعل أو كيف. فـ[المراقب](../المراقب/) بسيط أو ناقل أحداث يُبقي المشاركين أكثر استقلالًا من وسيط يعرفهم جميعًا.
- حين لا تريد إلا نقطة دخول أبسط إلى نظام فرعي لا تحتاج أجزاؤه إلى التنسيق فيما بينها. فتلك [الواجهة](../الواجهة/)، حيث يتدفق التواصل في اتجاه واحد ولا يعرف النظام الفرعي بوجود الواجهة المبسطة.
- حين سيمتص الوسيط منطق مجال مكانه الزملاء. فإن بدأ المنسِّق يحسب الأسعار ويتحقق من العناوين، فهو يتحول إلى [كائن الإله](../كائن-الإله/).
- حين تملك فرق مختلفة المكوّنات المشاركة باستقلال وتنشرها منفصلة. فيصبح المنسِّق المركزي عنق زجاجة مشتركًا؛ ففكّر في [تصميم الرقصات](../تصميم-الرقصات/) بالأحداث بدلًا من ذلك.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| الزملاء منفصلون بعضهم عن بعض ويمكن إعادة استخدامهم | يركّز الوسيط التعقيد وقد يصبح كتلة واحدة ضخمة |
| تعيش قواعد التفاعل في مكان واحد يمكنك قراءته واختباره وتغييره | كل تفاعل جديد يمس الصنف نفسه، ما قد يسبب تعارضات في الدمج |
| تصبح علاقات الكثير بالكثير علاقات الواحد بالكثير، وهذا أسهل في الاستدلال | اللاتوجيه: تتبّع ما يحدث بعد نقرة يعني قراءة الوسيط |
| استبدال الوسيط يغيّر السلوك دون لمس الزملاء | الوسيط مرتبط بإحكام بكل زميل ينسّقه |
| يبسّط اختبار منطق التعاون بمعزل | حلقات الأحداث ممكنة إذا أطلقت تفاعلات الوسيط إخطارات جديدة |

التوتر المحوري بين التحكم الموزع والتحكم المركزي. توزيع منطق التفاعل على المشاركين يُبقي كلًّا منهم بسيط الكتابة لكنه يجعل رؤية الكل مستحيلة. ومركزته في وسيط تجعل الكل مرئيًا لكنها تضع كل التعقيد في مكان واحد. يستحق الوسيط العناء حين تكون التفاعلات هي الجزء الصعب؛ أبقِه مقصورًا على التنسيق، وادفع منطق المجال الحقيقي إلى الزملاء أو إلى خدمات منفصلة.

## ملاحظات التنفيذ

- **أبقِ الوسيط مقصورًا على التنسيق.** ينبغي أن يقرر من يتفاعل وبأي ترتيب، لا أن يحسب نتائج الأعمال. فوّض التحقق والحساب إلى كائنات المجال أو الدوال.
- **احترس من إعادة الدخول.** إذا ضبط الوسيط قيمة تجعل زميلًا يطلق حدثًا آخر، فقد تدور في حلقة. اجعل التحديثات البرمجية تتخطى الإخطارات (كما تفعل `setOptions` أعلاه) أو تتبّع راية «قيد التحديث».
- **فضّل إعادة حساب الحالة المشتقة.** دالة `refresh()` واحدة تعيد حساب كل راية تفعيل من القيم الحالية أسهل في إصابة الصواب من تحديثات تدريجية لكل حدث.
- **استغنِ عن الوسيط المجرد حين لا يوجد إلا واحد.** يشير كتاب GoF إلى أن الواجهة غير ضرورية إذا لم يعمل الزملاء إلا مع وسيط ملموس واحد. وفي TypeScript، الواجهة الصغيرة رخيصة وتساعد في الاختبار، فهي تستحق الإبقاء عادةً.
- **قسّم الوسطاء الكبار حسب الهمّ.** إذا نسّق وسيط واحد أقسام العنوان والدفع والشحن، فامنح كل قسم وسيطه الخاص ودع أبًا ينسّق الأقسام.
- **في أطر واجهات المستخدم، كثيرًا ما يكون الوسيط المكوّن الأب، أو المقدِّم، أو نموذج العرض.** يضع [النموذج والعرض والمقدِّم](../النموذج-والعرض-والمقدِّم/) و[النموذج والعرض ونموذج العرض](../النموذج-والعرض-ونموذج-العرض/) منطق التنسيق في ذلك الدور تحديدًا.
- **كن دقيقًا بشأن مكتبات «الوسيط».** الموزّعات داخل العملية مثل MediatR في .NET توجّه كائن طلب إلى معالج واحد، ما يفصل المرسلين عن المعالجات لكنه لا ينسّق مجموعة من الزملاء. وهي أشبه بتوزيع [الأمر](../الأمر/) منها بوسيط GoF.
- **على مستوى الخدمات، يصبح الوسيط بنية تحتية.** يفصل [وسيط الرسائل](../وسيط-الرسائل/) المرسلين عن المستقبِلين بتوجيه كل رسالة عبر محور واحد، وينسّق المنسِّق سير عمل عبر الخدمات. وكلاهما يرث خطر عنق الزجاجة المركزي نفسه.

## استخدامات معروفة

- ينسّق `ButtonGroup` في Java Swing مجموعة من أزرار الاختيار بحيث يلغي اختيار أحدها اختيار الآخرين، دون أن تعرف الأزرار بعضها بعضًا.
- يصف كتاب Design Patterns «موجّهي» مربعات الحوار في مكتبتي أصناف ET++ وTHINK C، الذين ينسّقون العناصر في مربع حوار.
- مراقبة الحركة الجوية هي التشبيه الواقعي القياسي: تتحدث الطائرات إلى البرج، لا إلى بعضها، ويرتّب البرج الإقلاع والهبوط.
- يعمل وسطاء الرسائل مثل RabbitMQ محورًا بين المنتجين والمستهلكين، وهو الشكل على مستوى التكامل الموصوف في *Enterprise Integration Patterns*.
- ينسّق منسّقو سير العمل مثل AWS Step Functions وTemporal الاستدعاءات بين الخدمات من تعريف مركزي واحد.

## أنماط ذات صلة

- [المراقب](../المراقب/): يوزّع الإخطارات على مشتركين مجهولين؛ أما الوسيط فيعرف زملاءه ويوجّههم. وكثيرًا ما يُخطر الزملاء الوسيطَ عبر أحداث على طريقة المراقب.
- [الواجهة](../الواجهة/): تبسّط الوصول إلى نظام فرعي في اتجاه واحد؛ أما الوسيط فينسّق تعاونًا ثنائي الاتجاه بين أقران.
- [التنسيق المركزي](../التنسيق-المركزي/): الوسيط مطبّقًا على الخدمات، مع منسِّق مركزي يوجّه سير عمل.
- [وسيط الرسائل](../وسيط-الرسائل/): وسيط بنية تحتية يوجّه الرسائل بين تطبيقات منفصلة.
- [مدير العمليات](../مدير-العمليات/): وسيط ذو حالة لتدفقات الرسائل متعددة الخطوات.
- [النموذج والعرض والمقدِّم](../النموذج-والعرض-والمقدِّم/): يتوسط المقدِّم بين عناصر العرض والنموذج.
- [الأمر](../الأمر/): يمكن للزملاء إرسال كائنات أوامر إلى الوسيط، ومكتبات «الوسيط» داخل العملية هي في جوهرها موزّعات أوامر.
- [كائن الإله](../كائن-الإله/): ما يصبح عليه الوسيط حين يراكم منطق المجال إلى جانب التنسيق.

## المراجع وقراءات إضافية

- Erich Gamma وRichard Helm وRalph Johnson وJohn Vlissides، *Design Patterns: Elements of Reusable Object-Oriented Software*، Addison-Wesley، 1994. المدخل الأصلي للوسيط في الفهرس، مع مثال مربع حوار الخطوط.
- Eric Freeman وElisabeth Robson، *Head First Design Patterns*، الطبعة الثانية، O'Reilly Media، 2020. يتناول الوسيط في ملحق الأنماط المتبقية.
- Gregor Hohpe وBobby Woolf، *Enterprise Integration Patterns*، Addison-Wesley، 2003. انظر «Message Broker» و«Process Manager». <https://www.enterpriseintegrationpatterns.com/>
- Martin Fowler، «GUI Architectures»، 2006. يتتبع كيف تنسّق النماذج والمتحكمات والمقدِّمون عناصر الواجهة. <https://martinfowler.com/eaaDev/uiArchs.html>
- Martin Fowler، «Presentation Model»، 2004. <https://martinfowler.com/eaaDev/PresentationModel.html>
- Jimmy Bogard، MediatR، مكتبة وسيط داخل العملية لـ.NET. <https://github.com/jbogard/MediatR>
- Refactoring.Guru، «Mediator». <https://refactoring.guru/design-patterns/mediator>
- ويكيبيديا، «Mediator pattern». <https://en.wikipedia.org/wiki/Mediator_pattern>
