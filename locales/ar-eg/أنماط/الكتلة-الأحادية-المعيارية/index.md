---
title: الكتلة الأحادية المعيارية
slug: الكتلة-الأحادية-المعيارية
category: architecture
kind: pattern
summary: انشر التطبيق وحدة واحدة، لكن قسّمه من الداخل إلى وحدات محدودة بقوة تملك كلٌّ منها بياناتها ولا تتحدث إلا عبر واجهات عامة صريحة.
aliases:
  - الكتلة الأحادية المعيارية
  - Modulith
  - Modular Monolith
  - Modular Monolithic Architecture
tags:
  - architecture-style
  - modularity
  - boundaries
  - domain-driven-design
related:
  - المعمارية-الأحادية
  - معمارية-الخدمات-المصغرة
  - السياق-المحدود
  - الوحدة-النمطية
  - كرة-الطين-الكبيرة
  - معمارية-الشرائح-العمودية
  - إخفاء-المعلومات
  - دالة-اللياقة-المعمارية
---
# الكتلة الأحادية المعيارية

## ملخص

الكتلة الأحادية المعيارية تطبيق واحد قابل للنشر تُقسم شيفرته إلى وحدات على طول حدود العمل، لكلٍّ منها واجهة عامة صغيرة، ودواخل خاصة، وشريحتها من البيانات. وتستدعي الوحدات بعضها بعضًا داخل العملية، أو تتبادل أحداثًا داخل العملية، لكنها لا تمد يدها أبدًا إلى دواخل بعضها أو جداولها. فتحصل على أغلب فوائد تصميم حدود الخدمات مع الحفاظ على بساطة بناء واحد، ونشر واحد، ومعاملة قاعدة بيانات واحدة حين تحتاجها.

## أسماء أخرى

Modulith (اختصار تستخدمه Spring Modulith وغيرها)، والمعمارية الأحادية المعيارية. ومن الذين نشروا المصطلح سايمون براون، وكاميل غجيبك، وفريق هندسة Shopify.

## الغرض

الحفاظ على البساطة التشغيلية لـ[المعمارية الأحادية](../المعمارية-الأحادية/) مع منعها من التحلل إلى [كرة الطين الكبيرة](../كرة-الطين-الكبيرة/)، بفرض حدود وحدات متوائمة مع النطاق رخيصة التغيير الآن ورخيصة الاستخراج إلى خدمات لاحقًا.

## المشكلة

تشغّل شركة صناديق اشتراك تطبيق TypeScript واحدًا: الفهرس، والاشتراكات، والفوترة، والتنفيذ، ودعم العملاء كلها في قاعدة شيفرة واحدة على قاعدة بيانات واحدة. وبعد عامين، يكسر تغيير في كيفية حساب الفوترة للتناسب لوحة الدعم، لأن شيفرة الدعم تقرأ جدول `invoices` مباشرة وتعتمد على عمود أعادت الفوترة تسميته للتو. وتستورد شيفرة التنفيذ دالة مساعدة من عمق مجلد الاشتراكات، فتفشل إعادة هيكلة هناك اختبارات التنفيذ. ولا يستطيع أحد أن يقول أي شيفرة «تملك» عنوان العميل.

يفكر الفريق في الخدمات المصغرة. لكنهم خمسة عشر مهندسًا، وينشرون مرات كثيرة يوميًا دون مشكلة، وفكرة استبدال معاملة SQL واحدة («حصّل البطاقة وعلّم الصندوق مدفوعًا») بملحمة موزعة عبر خدمتين غير جذابة. مشكلتهم ليست النشر أو التوسع. مشكلتهم أن لا شيء يمنع جزءًا من الشيفرة من الاعتماد على دواخل أي جزء آخر.

## السياق والقوى المؤثرة

- **الاقتران هو الألم الحقيقي.** تتموج التغييرات بشكل غير متوقع لأنه لا توجد حدود مفروضة.
- **التوزيع مكلف.** ستضيف الخدمات المصغرة إخفاق الشبكة، والاتساق النهائي، ومنصة تشغيل لا يحتاجها الفريق بعد.
- **الحدود ما زالت قيد الاكتشاف.** ينبغي أن يكون نقل مسؤولية بين الوحدات إعادة هيكلة، لا ترحيلًا بين الفرق.
- **المرونة المستقبلية.** قد تحتاج قدرة يومًا ما إلى توسع أو ملكية مستقلين، فينبغي أن يكون استخراجها ممكنًا دون إعادة كتابة.
- **حدود اللغة.** أغلب اللغات، ومنها TypeScript، لا تمنع مجلدًا من استيراد آخر؛ والحدود تحتاج إلى أدوات وانضباط.
- **إغراء قاعدة البيانات المشتركة.** تجعل قاعدة بيانات واحدة الربط بين الوحدات سهلًا، وتلك الربطات هي تحديدًا الاقتران الذي تريد تجنبه.

## الحل

قسّم التطبيق إلى وحدات متوائمة مع قدرات العمل أو [السياق المحدود](../السياق-المحدود/)، لا مع الطبقات التقنية. كل وحدة شريحة عمودية تحتوي منطق نطاقها، واستمراريتها، وواجهتها البرمجية. ثم افرض ثلاث قواعد:

1. **الواجهة العامة فقط.** تكشف كل وحدة واجهة برمجية صغيرة صريحة (واجهة، ومجموعة أوامر واستعلامات، والأحداث التي تنشرها). وكل ما عدا ذلك خاص. وهذا [إخفاء المعلومات](../إخفاء-المعلومات/) مطبقًا على مستوى نظام فرعي.
2. **ملكية البيانات.** تملك كل وحدة جداولها (ومن الأفضل مخططًا منفصلًا) ولا تقرأها أي وحدة أخرى أو تكتب فيها. ولا تعبر البيانات الحدود إلا عبر الواجهة العامة أو الأحداث.
3. **تبعيات مضبوطة.** تشكّل تبعيات الوحدات رسمًا موجهًا لادوريًا تكتبه وتفحصه آليًا. وتُزال الدورات بإعادة الهيكلة (انظر [مبدأ التبعيات اللادورية](../مبدأ-التبعيات-اللادورية/)).

المشاركون:

- **الوحدات**: كلٌّ منها وحدة متماسكة بواجهة عامة ودواخل خاصة. نمط [الوحدة النمطية](../الوحدة-النمطية/) على المستوى المعماري.
- **واجهة الوحدة البرمجية**: الواجهة، والعقود، وأنواع الأحداث التي قد تعتمد عليها الوحدات الأخرى.
- **ناقل أحداث داخل العملية**: يتيح للوحدات التفاعل مع أحداث بعضها دون استدعاءات مباشرة، فتبقى التبعيات أحادية الاتجاه.
- **المضيف أو الصدفة**: العملية الواحدة التي تركّب الوحدات، وتوصل التبعيات، وتكشف HTTP، والمهام، ونقاط الدخول الأخرى.
- **فحوص الحدود**: قواعد الفحص، أو تحليل التبعيات، أو اختبارات المعمارية التي تُفشل البناء حين تمد وحدة يدها إلى دواخل أخرى، أي [دالة اللياقة المعمارية](../دالة-اللياقة-المعمارية/).

كيف يختلف هذا عن الجيران؟ [المعمارية الأحادية](../المعمارية-الأحادية/) العادية وحدة نشر واحدة بأي بنية داخلية تصادف أن تكون للشيفرة، كثيرًا [المعمارية الطبقية](../المعمارية-الطبقية/) تقطّع حسب الشاغل التقني. والكتلة الأحادية المعيارية كتلة أحادية بحدود متعمدة، مفروضة، متوائمة مع النطاق. وتفرض [معمارية الخدمات المصغرة](../معمارية-الخدمات-المصغرة/) النوع نفسه من الحدود بفصل العمليات والشبكة، فتكسب النشر المستقل وتخسر الاستدعاءات داخل العملية والمعاملات المحلية.

## البنية

```mermaid
flowchart TB
    subgraph Host[Single deployable application]
        HTTP[HTTP and job entry points]
        subgraph Subs[Subscriptions module]
            SA[Public API] --> SI[Internals]
        end
        subgraph Bill[Billing module]
            BA[Public API] --> BI[Internals]
        end
        subgraph Ful[Fulfillment module]
            FA[Public API] --> FI[Internals]
        end
        Bus{{In-process event bus}}
        HTTP --> SA
        HTTP --> BA
        SI -- calls --> BA
        BI -- InvoicePaid --> Bus
        Bus --> FA
    end
    SI --> SDB[(subscriptions schema)]
    BI --> BDB[(billing schema)]
    FI --> FDB[(fulfillment schema)]
```

تعمل الوحدات الثلاث في عملية واحدة وتتشارك خادم قاعدة بيانات واحدًا، لكن كلًّا منها تملك مخططًا منفصلًا. ولا تستدعي الاشتراكات الفوترة إلا عبر واجهة الفوترة العامة. وتعلن الفوترة `InvoicePaid` على الناقل داخل العملية، ويتفاعل التنفيذ، فلا تعتمد الفوترة على التنفيذ إطلاقًا. ويوصل المضيف كل شيء ويملك نقاط الدخول.

## مثال

يستخدم التخطيط أدناه مجلدًا لكل وحدة، في كلٍّ منها `index.ts` هو الملف الوحيد الذي قد تستورده الوحدات الأخرى:

```text
src/
  modules/
    billing/
      index.ts          # public API: BillingApi, events, types
      internal/         # private: domain model, repository, proration rules
    subscriptions/
      index.ts
      internal/
    fulfillment/
      index.ts
      internal/
  shared/events.ts      # the in-process event bus
  main.ts               # host: composition root
```

ناقل الأحداث وواجهة الفوترة العامة:

```typescript
// src/shared/events.ts
type Listener<E> = (event: E) => Promise<void>;

export class InProcessEventBus<Events extends { type: string }> {
  private readonly listeners = new Map<string, Listener<any>[]>();

  on<T extends Events["type"]>(type: T, listener: Listener<Extract<Events, { type: T }>>): void {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener]);
  }

  async emit(event: Events): Promise<void> {
    for (const listener of this.listeners.get(event.type) ?? []) {
      await listener(event); // sequential and in process; swap for a broker on extraction
    }
  }
}
```

```typescript
// src/modules/billing/index.ts
export interface InvoicePaid {
  type: "billing.InvoicePaid";
  invoiceId: string;
  subscriptionId: string;
  periodStart: string; // ISO date
}

export type BillingEvent = InvoicePaid;

export interface BillingApi {
  chargeForPeriod(input: { subscriptionId: string; customerId: string; amountCents: number; periodStart: string }): Promise<{ invoiceId: string }>;
}

export { createBillingModule } from "./internal/module.js";
```

تبقى دواخل الفوترة خاصة. لاحظ أن الوحدة تستقبل مستودعها وتنشر عبر الناقل؛ ولا تعرف شيئًا عن التنفيذ.

```typescript
// src/modules/billing/internal/module.ts
import type { BillingApi, BillingEvent } from "../index.js";
import type { InProcessEventBus } from "../../../shared/events.js";

export interface PaymentGateway {
  charge(customerId: string, amountCents: number, idempotencyKey: string): Promise<{ chargeId: string }>;
}
interface InvoiceRepository {
  insert(row: { id: string; subscriptionId: string; amountCents: number; chargeId: string; periodStart: string }): Promise<void>;
}

export function createBillingModule(deps: {
  invoices: InvoiceRepository;
  gateway: PaymentGateway;
  bus: InProcessEventBus<BillingEvent>;
}): BillingApi {
  return {
    async chargeForPeriod({ subscriptionId, customerId, amountCents, periodStart }) {
      const invoiceId = `inv_${subscriptionId}_${periodStart}`;
      const { chargeId } = await deps.gateway.charge(customerId, amountCents, invoiceId);
      await deps.invoices.insert({ id: invoiceId, subscriptionId, amountCents, chargeId, periodStart });
      await deps.bus.emit({ type: "billing.InvoicePaid", invoiceId, subscriptionId, periodStart });
      return { invoiceId };
    },
  };
}
```

يركّب المضيف الوحدات. ويشترك التنفيذ في حدث الفوترة عبر أنواع الفوترة العامة فقط:

```typescript
// src/main.ts
import { InProcessEventBus } from "./shared/events.js";
import { createBillingModule, type BillingEvent } from "./modules/billing/index.js";
import { createFulfillmentModule } from "./modules/fulfillment/index.js";
import { createSubscriptionsModule } from "./modules/subscriptions/index.js";
import { db, paymentGateway } from "./infrastructure.js";

type AppEvent = BillingEvent; // union grows as modules publish more events
const bus = new InProcessEventBus<AppEvent>();

const billing = createBillingModule({ invoices: db.billing.invoices, gateway: paymentGateway, bus });
const fulfillment = createFulfillmentModule({ shipments: db.fulfillment.shipments });
const subscriptions = createSubscriptionsModule({ subscriptions: db.subscriptions.subscriptions, billing });

bus.on("billing.InvoicePaid", (event) =>
  fulfillment.scheduleBox({ subscriptionId: event.subscriptionId, periodStart: event.periodStart }),
);

await subscriptions.renewDueSubscriptions(new Date());
```

أخيرًا، اجعل القاعدة قابلة للتنفيذ. يمكن لقاعدة فحص مثل `no-restricted-imports` في ESLint بنمط مثل `**/modules/*/internal/**`، أو أداة تحليل تبعيات مثل dependency-cruiser، أن تُفشل البناء حين يستورد أي ملف خارج `billing` الوحدة `billing/internal`. ودون ذلك الفحص، تكون الحدود اقتراحات، والاقتراحات تتآكل. وإن احتاجت الفوترة لاحقًا إلى أن تصبح خدمة، تصبح واجهتها العامة عقد HTTP أو رسائل ويصبح الناقل داخل العملية سمسارًا؛ ويتغير المستدعون قليلًا لأنهم اعتمدوا مسبقًا على الواجهة فقط.

## متى تستخدمه

- حين يملك فريق واحد، أو بضعة فرق، المنتج وينشرونه معًا دون ألم.
- حين تنمو قاعدة الشيفرة وترى مشكلات اقتران: آثار متموجة، وملكية غير واضحة، واختبارات بطيئة.
- حين تبدأ منتجًا جديدًا وتريد مجالًا لاستخراج الخدمات لاحقًا دون دفع ثمنها الآن، وهو المسار الذي يوصي به «Monolith First» لفاولر.
- حين تحتاج عمليات كثيرة إلى اتساق عبر ما سيكون لولا ذلك عدة خدمات، وتكون المعاملة المحلية قيّمة.
- حين تتراجع عن معمارية خدمات مصغرة تبين أنها مفرطة الدقة أو مكلفة التشغيل.

## متى لا تستخدمه

- حين تحتاج أجزاء مختلفة من النظام إلى نشر، أو توسع، أو بيئة تشغيل، أو عزل أعطال مستقل حقًا الآن. فلهذا وُجدت [معمارية الخدمات المصغرة](../معمارية-الخدمات-المصغرة/).
- حين تكون الفرق كثيرة بما يكفي لأن يكون خط البناء والإصدار المشترك نفسه عنق الزجاجة، حتى مع حدود جيدة.
- حين يكون التطبيق صغيرًا وبسيطًا. فطقوس الوحدات لتطبيق CRUD بثلاث شاشات [العمومية التخمينية](../العمومية-التخمينية/)؛ و[المعمارية الأحادية](../المعمارية-الأحادية/) العادية كافية.
- حين لا تملك طريقة لفرض الحدود (لا أدوات، ولا انضباط مراجعة). فالكتلة الأحادية المعيارية غير المفروضة تصبح كتلة أحادية عادية بمجلدات أكثر.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| بناء واحد، ونشر واحد، وعملية واحدة للتشغيل والتصحيح | تتشارك كل الوحدات إيقاع إصدار واحدًا ونطاق إخفاق واحدًا |
| استدعاءات داخل العملية: سريعة، وذات أنواع، بلا أنماط إخفاق شبكية | تعتمد الحدود على الأدوات والانضباط، لا على الفيزياء |
| تبقى المعاملات المحلية متاحة حيث تلزم حقًا | التوسع كل شيء أو لا شيء للعملية |
| الحدود رخيصة النقل بينما ما زال النطاق قيد التعلم | بيئة تشغيل ولغة واحدة لكل شيء |
| ملكية واضحة ونطاق ضرر أصغر لتغييرات الشيفرة | يُغري خادم قاعدة البيانات المشترك الفرق بالربط عبر المخططات |
| مسار جاهز لاستخراج الخدمات على طول حدود مثبتة | يتطلب تفكيرًا مسبقًا في النطاق تتخطاه الكتلة الأحادية العادية |

التوتر المحوري بين الفرض والراحة. فكل حد تفرضه يجعل تغييرًا ما أصعب قليلًا اليوم: يجب أن تضيف طريقة إلى واجهة عامة بدلًا من مد يدك إلى مستودع وحدة أخرى. وذلك الاحتكاك هو المقصود، لأنه يُبقي كلفة تغيير الغد قابلة للتنبؤ. فإن كان الاحتكاك منخفضًا جدًا (لا فحوص)، يتسلل الاقتران عائدًا؛ وإن كان عاليًا جدًا (كل وحدة حزمة منفصلة بإصدارات مرقّمة)، فقد أعدت بناء كلفة تنسيق الخدمات المصغرة دون فوائد نشرها. استهدف فحوصًا آلية تفشل سريعًا وثقافة يكون فيها تغيير واجهة وحدة أمرًا طبيعيًا ومراجَعًا.

## ملاحظات التنفيذ

- **قطّع حسب النطاق، لا حسب الطبقة.** المجلدات المسمّاة `controllers` و`services` و`repositories` في المستوى الأعلى [المعمارية الطبقية](../المعمارية-الطبقية/). ضع الطبقات داخل الوحدات إن أردتها. ويمكن لـ[معمارية الشرائح العمودية](../معمارية-الشرائح-العمودية/) تنظيم داخل كل وحدة.
- **افصل المخططات.** امنح كل وحدة مخطط قاعدة بياناتها، وإن أمكن مستخدم قاعدة بياناتها بوصول إلى ذلك المخطط فقط. فذلك يجعل قاعدة البيانات نفسها تفرض قاعدة البيانات.
- **فضّل الأحداث للتفاعلات، والاستدعاءات للأسئلة.** استخدم الواجهة العامة حين تحتاج وحدة إلى إجابة؛ واستخدم الأحداث حين تعلن حقيقة. فذلك يُبقي رسم التبعيات لادوريًا.
- **احذر المعاملات عبر الوحدات.** من المغري تغليف كتابات وحدتين في معاملة واحدة. افعل ذلك نادرًا وعن قصد، لأنه أصعب اقتران إزالةً وقت الاستخراج.
- **اختبر على مستوى الوحدة.** تستخدم اختبارات كل وحدة واجهتها العامة بدواخل حقيقية وجيران زائفين. وتغطي بضعة اختبارات من الطرف إلى الطرف التركيب.
- **اكتبها.** احتفظ بخريطة الوحدات وقواعد التبعية في [سجل القرارات المعمارية](../سجل-القرارات-المعمارية/)، وافحصها بـ[دالة اللياقة المعمارية](../دالة-اللياقة-المعمارية/).
- **أعد استخدام دعم أطر العمل حيث يوجد.** تتحقق Spring Modulith (Java) من بنية الوحدات وتنشر الأحداث؛ وكثيرًا ما تستخدم مشاريع .NET تجميعات منفصلة برؤية `internal`.

## استخدامات معروفة

- أعادت Shopify هيكلة كتلتها الأحادية الكبيرة بـRuby on Rails إلى مكوّنات بحدود مفروضة بدلًا من تقسيمها إلى خدمات مصغرة، وفتحت مصدر Packwerk، أداة لفرض تلك الحدود.
- Spring Modulith مشروع Spring لبناء الكتل الأحادية المعيارية والتحقق منها في Java.
- تشغّل Basecamp، التي يدافع مقال مؤسسيها «Majestic Monolith» عن الكتل الأحادية جيدة البنية بدلًا من انتشار الخدمات، منتجاتها تطبيقات Rails منفردة.

## أنماط ذات صلة

- [المعمارية الأحادية](../المعمارية-الأحادية/): الأسلوب العام بوحدة نشر واحدة؛ وتضيف الكتلة الأحادية المعيارية حدودًا داخلية مفروضة.
- [معمارية الخدمات المصغرة](../معمارية-الخدمات-المصغرة/): الحدود نفسها مفروضة بالشبكة؛ وكثيرًا ما تكون الوحدات الحد الفاصل للاستخراج اللاحق.
- [السياق المحدود](../السياق-المحدود/): مفهوم التصميم الموجه بالنطاق الذي يعرّف حدود الوحدات عادةً.
- [الوحدة النمطية](../الوحدة-النمطية/): النمط على مستوى الشيفرة الذي تطبقه المعمارية على مستوى النظام الفرعي.
- [كرة الطين الكبيرة](../كرة-الطين-الكبيرة/): ما تميل الكتلة الأحادية بلا حدود إلى أن تصبحه.
- [معمارية الشرائح العمودية](../معمارية-الشرائح-العمودية/): تنظّم الشيفرة حسب الميزة، وملاءمة طبيعية داخل كل وحدة.
- [إخفاء المعلومات](../إخفاء-المعلومات/): المبدأ وراء إبقاء دواخل الوحدات خاصة.
- [تطبيق شجرة التين الخانقة](../تطبيق-شجرة-التين-الخانقة/): تقنية استخراج وحدة إلى خدمة حين يحين الوقت.

## المراجع وقراءات إضافية

- Sam Newman، *Monolith to Microservices: Evolutionary Patterns to Transform Your Monolith*، O'Reilly Media، 2019. يناقش الكتلة الأحادية المعيارية وجهةً صالحة وحجر عبور معًا. <https://www.oreilly.com/library/view/monolith-to-microservices/9781492047834/>
- Chris Richardson، *Microservices Patterns*، Manning، 2018. <https://www.manning.com/books/microservices-patterns>
- Kirsten Westeinde، «Deconstructing the Monolith: Designing Software that Maximizes Developer Productivity»، Shopify Engineering، 2019. <https://shopify.engineering/deconstructing-monolith-designing-software-maximizes-developer-productivity>
- Kamil Grzybek، «Modular Monolith: A Primer»، 2019. <https://www.kamilgrzybek.com/blog/posts/modular-monolith-primer>
- Martin Fowler، «MonolithFirst»، martinfowler.com، 2015. <https://martinfowler.com/bliki/MonolithFirst.html>
- Stefan Tilkov، «Don't start with a monolith»، martinfowler.com، 2015. رأي مقابل يدافع عن حدود الخدمات المبكرة. <https://martinfowler.com/articles/dont-start-monolith.html>
- التوثيق المرجعي لـSpring Modulith. <https://docs.spring.io/spring-modulith/reference/>
- Eric Evans، *Domain-Driven Design: Tackling Complexity in the Heart of Software*، Addison-Wesley، 2003. مصدر السياقات المحدودة والوحدات.
- David Parnas، «On the Criteria To Be Used in Decomposing Systems into Modules»، *Communications of the ACM*، 1972.
- ويكيبيديا، «Modular programming». <https://en.wikipedia.org/wiki/Modular_programming>
