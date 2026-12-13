---
title: التصميم بأولوية واجهة برمجة التطبيقات
slug: التصميم-بأولوية-واجهة-برمجة-التطبيقات
category: api-design
kind: pattern
summary: صمّم عقد الواجهة البرمجية المقروء آليًا وراجعه وانشره قبل كتابة الكود الذي ينفذه أو يستهلكه، وعامل ذلك العقد مصدر الحقيقة.
aliases:
  - التصميم بأولوية واجهة برمجة التطبيقات
  - التصميم بالعقد أولًا
  - تطوير الواجهات البرمجية بالتصميم أولًا
  - API-First Design
  - Contract-First Design
  - Design-First API Development
tags:
  - openapi
  - contracts
  - api-governance
  - code-generation
related:
  - العقود-الموجهة-من-المستهلك
  - إصدارات-واجهة-برمجة-التطبيقات
  - التصميم-الموجه-بالموارد
  - تفاصيل-المشكلة
  - اللغة-المنشورة
  - خدمة-المضيف-المفتوح
  - القارئ-المتسامح
  - اتحاد-المخططات
---
# التصميم بأولوية واجهة برمجة التطبيقات

## ملخص

يجعل تصميم الواجهة البرمجية أولًا عقد الواجهة البرمجية أول أثر للميزة، لا ناتجًا ثانويًا للتنفيذ. تكتب العقد بلغة وصف مقروءة آليًا مثل [مواصفة OpenAPI](https://en.wikipedia.org/wiki/OpenAPI_Specification)، وتراجعه مع من سيستهلكونه، وتفحصه بأداة تدقيق مقابل إرشادات مشتركة، ثم فقط تولّد منه الأنواع، والمحاكيات، والتوثيق. ويبني المزوّدون والمستهلكون بالتوازي مقابل المستند نفسه، وتبقي الفحوص الآلية التنفيذ صادقًا.

## أسماء أخرى

التصميم بالعقد أولًا (Contract-First Design)، وتطوير الواجهات البرمجية بالتصميم أولًا (Design-First API Development). و«العقد أولًا» المصطلح الأقدم من حقبة SOAP وWSDL؛ ويُستخدم «التصميم أولًا» كثيرًا للمقابلة مع «الكود أولًا»، حيث يُولّد الوصف من كود الخادم المشروح.

## الغرض

جعل الواجهة قرار تصميم متعمدًا يستطيع المستهلكون رؤيته، ومناقشته، والبناء مقابله قبل وجود أي تنفيذ، حتى تخدم الواجهة البرمجية من يستدعونها بدلًا من عكس داخليات الخدمة التي تجيبها.

## المشكلة

تبني شركة جدولة عيادات خدمة مواعيد جديدة. يبدأ فريق الخلفية البرمجة يوم الاثنين. ينمذجون قاعدة البيانات، ويكتبون المعالجات، ويضيفون شروحًا حتى يولّد إطار مستند OpenAPI. وبعد ثلاثة أسابيع ينشرون المستند.

الآن تظهر المشكلات. احتاج فريق الهاتف البحث عن المواعيد الشاغرة بالعيادة والتخصص؛ ولا تسرد الواجهة البرمجية المواعيد إلا بالمريض. وتعود التواريخ نصوص وقت محلي بلا إزاحات، لا تستطيع الواجهة الأمامية وضعها على تقويم عبر المناطق الزمنية. والأخطاء خليط من رسائل نصية عادية وJSON مرتجل. وتسرّب أسماء الحقول قاعدة البيانات: `appt_dt`، و`prov_fk`. ويكتشف فريق تكاملات الشركاء، الذي كان ينتظر الواجهة البرمجية، أن إنشاء موعد ليس آمنًا لإعادة المحاولة.

كل إصلاح الآن تغيير كاسر لكود مختبر أصلًا ونصف منشور. وكان فريق الهاتف يبني مقابل محاكٍ مكتوب يدويًا لا يطابق الواقع، فيحتاج عملهم إعادة عمل أيضًا. يصف المستند المولّد ما تفعله الخدمة، بدقة، لكن لا أحد قرر أبدًا ما ينبغي أن تفعله.

## السياق والقوى المؤثرة

- **تعيش الواجهات أطول من التنفيذات.** حالما يعتمد مستهلكون خارجيون على واجهة برمجية، يصبح تغيير شكلها مكلفًا، بينما يمكن إعادة كتابة الكود خلفها بحرية.
- **يعرف المستهلكون ما يحتاجونه.** يفهم من يستدعون الواجهة البرمجية حالات استخدامها أفضل ممن ينفذونها، لكن سير عمل الكود أولًا يسمع منهم أخيرًا.
- **تريد الفرق العمل بالتوازي.** ينبغي ألا تنتظر فرق الواجهة الأمامية، والهاتف، والشركاء انتهاء الخلفية قبل أن تبدأ.
- **الاتساق مهم على نطاق واسع.** تريد منظمة بـ200 واجهة برمجية أن ترقّم كلها، وتصدر، وتبلّغ عن الأخطاء بالطريقة نفسها.
- **تنجرف المستندات.** المواصفة التي لا يفحصها أحد مقابل الخدمة الجارية سرعان ما تصف واجهة برمجية غير موجودة.
- **يستغرق التصميم وقتًا.** تؤخر مراجعة عقد مقدمًا أول سطر كود وقد تبدو مراسم للنقاط الصغيرة الداخلية.

## الحل

اعكس الترتيب المعتاد. يأتي العقد أولًا، بـ[لغة وصف واجهات](https://en.wikipedia.org/wiki/Interface_description_language) قياسية (OpenAPI لواجهات HTTP البرمجية، وAsyncAPI للمدفوعة بالأحداث، وGraphQL SDL أو Protocol Buffers لغيرها). وكل شيء آخر مشتق منه أو متحقق منه مقابله.

سير عمل نموذجي:

1. **صمّم** العقد من حالات استخدام المستهلكين: الموارد، والعمليات، ومخططات الطلبات والاستجابات، وصيغ الأخطاء، ومتطلبات الأمان.
2. **راجعه** طلب سحب، بالمستهلكين مراجعين. هنا يُتجادل حول التسمية، والترقيم، وعدم التكرار، بينما لا تزال التغييرات بلا كلفة.
3. **دقّقه** آليًا مقابل إرشادات الواجهات البرمجية في المنظمة، حتى تفرض آلة قواعد الأسلوب وتركز المراجعات على المعنى.
4. **حاكِه.** يدع خادم محاكاة مولّد من العقد المستهلكين يدمجون من اليوم الأول.
5. **ولّد** منه الأنواع، وحزم SDK للعملاء، وهياكل الخادم، حتى لا ينسخ أي جانب أسماء الحقول يدويًا.
6. **تحقق** من أن التنفيذ يمتثل: تحقق من الطلبات والاستجابات مقابل العقد في الاختبارات، وأفشل البناء عند الانجراف.
7. **طوّره** تحت ضبط التغيير: تشير أداة فروق إلى التغييرات الكاسرة قبل دمجها.

المشاركون:

- **عقد الواجهة البرمجية**: الوصف المقروء آليًا، بإصدارات في التحكم بالمصدر. إنه مصدر الحقيقة الوحيد.
- **إرشادات الواجهات البرمجية**: قواعد التصميم في المنظمة (التسمية، والأخطاء، والترقيم، والإصدارات)، ويُفضّل ترميزها قواعد تدقيق.
- **المزوّد**: الفريق الذي ينفذ الواجهة البرمجية، بانيًا مقابل أنواع خادم مولّدة.
- **المستهلكون**: فرق العملاء والشركاء، بانين مقابل عملاء مولّدين والمحاكي.
- **سلسلة الأدوات**: المدقق، وخادم المحاكاة، ومولّد الكود، وكاشف التغيير الكاسر، ومشغّل اختبارات العقود، كلها مدفوعة بالعقد.

التحول المهم اجتماعي بقدر ما هو تقني. يصبح العقد المكان الذي يلتقي فيه المزوّد والمستهلك، وتمنع الأدوات نقطة الالتقاء تلك من الانجراف.

## البنية

```mermaid
flowchart TD
    UseCases[Consumer use cases] --> Contract[OpenAPI contract in Git]
    Guidelines[API guidelines as lint rules] --> Lint{Lint and review}
    Contract --> Lint
    Lint -->|approved| Mock[Mock server]
    Lint -->|approved| Gen[Generated types and clients]
    Lint -->|approved| Docs[Reference documentation]
    Gen --> Provider[Provider implementation]
    Gen --> Consumer[Consumer applications]
    Mock --> Consumer
    Provider --> Verify{Contract tests in CI}
    Contract --> Verify
```

تغذي حالات الاستخدام والإرشادات العقد. ويقيّده التدقيق والمراجعة. وحالما يُوافق عليه، يتفرع العقد إلى محاكٍ، وكود مولّد، وتوثيق، فيبدأ المستهلكون فورًا. ويُفحص تنفيذ المزوّد مقابل العقد نفسه في التكامل المستمر، ما يغلق الحلقة: لا يستطيع المستند ادعاء شيء لا تفعله الخدمة.

## مثال

هذا جزء من عقد الجدولة، مكتوب قبل وجود أي معالج. يثبّت صيغ الوقت، ويجعل الإنشاء آمنًا لإعادة المحاولة بمفتاح عدم تكرار، ويستخدم [تفاصيل المشكلة](../تفاصيل-المشكلة/) للأخطاء.

```yaml
openapi: 3.1.0
info: { title: Scheduling API, version: 1.0.0 }
paths:
  /appointments:
    post:
      operationId: createAppointment
      parameters:
        - { name: Idempotency-Key, in: header, required: true, schema: { type: string } }
      requestBody:
        required: true
        content:
          application/json:
            schema: { $ref: "#/components/schemas/NewAppointment" }
      responses:
        "201":
          description: Booked
          content:
            application/json:
              schema: { $ref: "#/components/schemas/Appointment" }
        "409":
          description: Slot no longer available
          content:
            application/problem+json:
              schema: { $ref: "#/components/schemas/Problem" }
components:
  schemas:
    NewAppointment:
      type: object
      required: [slotId, patientId]
      properties:
        slotId: { type: string }
        patientId: { type: string }
        reason: { type: string, maxLength: 500 }
    Appointment:
      type: object
      required: [id, slotId, patientId, startsAt, status]
      properties:
        id: { type: string }
        slotId: { type: string }
        patientId: { type: string }
        startsAt: { type: string, format: date-time }
        status: { type: string, enum: [booked, canceled] }
    Problem:
      type: object
      required: [type, title, status]
      properties:
        type: { type: string }
        title: { type: string }
        status: { type: integer }
        detail: { type: string }
```

يحوّل تشغيل `npx openapi-typescript scheduling.yaml -o src/generated/scheduling.ts` العقد إلى أنواع TypeScript. ويستخدم المستهلك عميلًا صغيرًا منمّطًا، فيكون المسار المكتوب خطأً، أو الترويسة المفقودة، أو شكل الجسم الخاطئ خطأ ترجمة:

```typescript
// booking-client.ts (consumer side)
import createClient from "openapi-fetch";
import type { components, paths } from "./generated/scheduling";

type Appointment = components["schemas"]["Appointment"];

const scheduling = createClient<paths>({ baseUrl: "https://api.clinic.example.com/v1" });

export async function bookSlot(slotId: string, patientId: string): Promise<Appointment | "slot-taken"> {
  const { data, error, response } = await scheduling.POST("/appointments", {
    params: { header: { "Idempotency-Key": crypto.randomUUID() } },
    body: { slotId, patientId, reason: "Annual checkup" },
  });

  if (data) return data; // typed as Appointment
  if (response.status === 409) return "slot-taken";
  throw new Error(`Booking failed: ${error?.title ?? response.statusText}`);
}
```

ينفذ المزوّد العملية مقابل الأنواع المولّدة نفسها. وإن تغير العقد ولم يعد المعالج يطابق، ينكسر بناء المزوّد، لا الإنتاج:

```typescript
// create-appointment.ts (provider side)
import type { components, paths } from "./generated/scheduling";

type CreateOp = paths["/appointments"]["post"];
type NewAppointment = CreateOp["requestBody"]["content"]["application/json"];
type Created = CreateOp["responses"][201]["content"]["application/json"];
type Problem = components["schemas"]["Problem"];

type HandlerResult =
  | { status: 201; body: Created }
  | { status: 409; body: Problem };

interface SlotRepository {
  reserve(slotId: string, patientId: string, idempotencyKey: string):
    Promise<{ ok: true; appointmentId: string; startsAt: Date } | { ok: false }>;
}

export function makeCreateAppointment(slots: SlotRepository) {
  return async (input: NewAppointment, idempotencyKey: string): Promise<HandlerResult> => {
    const result = await slots.reserve(input.slotId, input.patientId, idempotencyKey);
    if (!result.ok) {
      return {
        status: 409,
        body: { type: "https://api.clinic.example.com/problems/slot-taken", title: "Slot no longer available", status: 409 },
      };
    }
    return {
      status: 201,
      body: {
        id: result.appointmentId,
        slotId: input.slotId,
        patientId: input.patientId,
        startsAt: result.startsAt.toISOString(), // the contract demands RFC 3339, so convert explicitly
        status: "booked",
      },
    };
  };
}
```

بينما لا يزال المزوّد يكتب المستودع، يوجّه فريق الهاتف تطبيقه إلى خادم محاكاة مولّد من الملف نفسه (مثلًا Prism، يُشغّل `prism mock scheduling.yaml`)، يعيد استجابات أمثلة ويرفض الطلبات التي تنتهك المخطط. وفي التكامل المستمر، يفحص مدقق مثل Spectral العقد مقابل قواعد الشركة (معرّفات العمليات حاضرة، ومسارات kebab-case، وتفاصيل المشكلة لكل 4xx)، ويرسل اختبار عقد طلبات حقيقية إلى المزوّد ويتحقق من كل استجابة مقابل المستند.

## متى تستخدمه

- سيكون للواجهة البرمجية مستهلكون خارج الفريق المنفذ: فرق أخرى، أو تطبيقات هاتف، أو شركاء، أو الجمهور.
- تحتاج عدة فرق البناء بالتوازي، وانتظار خلفية منتهية سيسلسل العمل.
- تنشر منظمتك واجهات برمجية كثيرة وتريد تسمية، وأخطاء، وترقيمًا، وأمانًا متسقة.
- تريد عملاء وحزم SDK مولّدة بعدة لغات من تعريف واحد.
- الواجهة البرمجية منتج بحد ذاتها، حيث تصميمها جزء مما يحكم عليه العملاء.
- تستبدل نظامًا أو تقسمه وتريد الاتفاق على الواجهة الجديدة قبل بدء الترحيل، كما في [تطبيق شجرة التين الخانقة](../تطبيق-شجرة-التين-الخانقة/).

## متى لا تستخدمه

- نقطة خاصة لا تستخدمها إلا الواجهة الأمامية للفريق نفسه، تُنشر معها، حيث سير عمل الكود أولًا بتوثيق مولّد أسرع وجيد بما يكفي.
- النماذج الأولية المرمية التي غرضها اكتشاف ما ينبغي أن تكون الواجهة البرمجية. صمّم العقد حالما يعلّمك النموذج الأولي شيئًا.
- حين لن يصون أحد فحوص العقد. يصبح مستند التصميم أولًا بلا اختبار امتثال خيالًا خلال أشهر، وهذا أسوأ من لا مستند.
- حين تجعل حزمتك أصلًا الكود هو العقد بأمان أنواع كامل من طرف إلى طرف (مثلًا مستودع TypeScript أحادي يستخدم أنواعًا مشتركة بين العميل والخادم)، ولا يوجد مستهلك خارجي.
- بديلًا عن الحديث مع المستهلكين. يكرر عقد مدقق بجمال مصمم بمعزل خطأ الكود أولًا خطوة أبكر.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يشكّل المستهلكون الواجهة البرمجية قبل أن يصبح تغييرها مكلفًا | بداية أبطأ: يحدث التصميم والمراجعة قبل البرمجة |
| يتقدم عمل الواجهة الأمامية، والشركاء، والخلفية بالتوازي | لغات الوصف مسهبة ولها منحنى تعلم |
| واجهات برمجية متسقة عبر الفرق عبر قواعد تدقيق مشتركة | تتفاوت المولّدات في الجودة وقد تنتج كودًا محرجًا |
| تأتي الأنواع، والمحاكيات، وحزم SDK، والتوثيق من مصدر واحد | يتطلب أدوات في التكامل المستمر لمنع الانجراف بين العقد والكود |
| التغييرات الكاسرة مرئية في فرق قبل الدمج | قد ينزلق إلى تصميم مسبق كبير لنقاط داخلية بسيطة |
| العقد أثر قابل للمراجعة للأمان والحوكمة | يصعب التعبير عن بعض السلوك (الترتيب، وحدود المعدل، والاتساق) في مخطط |

التوتر المحوري بين القرار المبكر والتعلم المتأخر. يطلب منك تصميم الواجهة البرمجية أولًا الالتزام بواجهة قبل بناء أي شيء، وهذا بالضبط حين لا يزال المستهلكون قادرين على التأثير فيها برخص. وهو أيضًا حين تعرف أقل ما يمكن عن قيود التنفيذ. والفرق التي تفعل هذا جيدًا تبقي العقد الأول صغيرًا، وتعلّم العمليات المبكرة تجريبية، وتستخدم المحاكي للحصول على تغذية راجعة حقيقية بسرعة. والفرق التي تفعله سيئًا تعقد أشهرًا من اجتماعات التصميم وتنتج مواصفة كاملة لواجهة برمجية لم يجربها أحد. أبقِ العقد مصدر الحقيقة، لكن دعه يتغير بسرعة حتى يعتمد عليه أول مستهلك خارجي.

## ملاحظات التنفيذ

- **التصميم أولًا مقابل الكود أولًا طيف.** تكتب بعض الفرق العقد يدويًا؛ ويكتب آخرون كودًا مشروحًا أولًا لكنهم يراجعون العقد المولّد قبل دمج أي منطق معالجات. المهم أن يُراجع العقد قبل شحنه، وأن يكون أثر واحد هو المرجع.
- **رمّز إرشاداتك.** الأدلة المنشورة مثل إرشادات Zalando للواجهات البرمجية RESTful أو إرشادات Microsoft للواجهات البرمجية REST نقاط بداية جيدة. حوّل القواعد إلى فحوص تدقيق، وإلا لن تُتبع.
- **اكتشف التغييرات الكاسرة آليًا.** قارن العقد في كل طلب سحب. ينبغي أن تفشل إزالة حقل، أو تشديد تحقق، أو إضافة معامل مطلوب ما لم يُقرن التغيير بإصدار جديد (انظر [إصدارات واجهة برمجة التطبيقات](../إصدارات-واجهة-برمجة-التطبيقات/)) وخطة إهمال.
- **اختبر الامتثال في الاتجاهين.** تحقق من استجابات المزوّد الحقيقية مقابل العقد، وتحقق من طلبات المستهلكين أيضًا. ولرؤية المستهلك للتوافق، أضف [العقود الموجهة من المستهلك](../العقود-الموجهة-من-المستهلك/)، التي تلتقط ما يستخدمه كل مستهلك فعلًا.
- **تذكّر أن العملاء سيقرؤون بتساهل.** شجّع المستهلكين على أن يكونوا [قرّاءً متسامحين](../القارئ-المتسامح/)، يتجاهلون الحقول المجهولة، حتى تبقى التغييرات الإضافية غير كاسرة.
- **ضمّن الأمثلة.** تغذي الأمثلة في العقد خادم المحاكاة والتوثيق، وكثيرًا ما تكون أكثر أجزاء مرجع الواجهة البرمجية قراءة.
- **استخدم اللغة الصحيحة للطراز.** تلائم OpenAPI [التصميم الموجه بالموارد](../التصميم-الموجه-بالموارد/) فوق HTTP؛ وتصف AsyncAPI قنوات الرسائل؛ وتؤدي GraphQL SDL الدور نفسه لـ[اتحاد المخططات](../اتحاد-المخططات/)، حيث تُراجع مخططات الرسوم الفرعية قبل كتابة المحللات.

## استخدامات معروفة

- تنشر Zalando إرشاداتها للواجهات البرمجية RESTful، التي تنص على مبدأ الواجهة البرمجية أولًا وتتطلب تعريف الواجهات البرمجية بـOpenAPI ومراجعتها قبل التنفيذ.
- تحتفظ OpenAPI Initiative، وهي مشروع لدى Linux Foundation، بمواصفة OpenAPI، أوسع صيغ العقود استخدامًا لواجهات HTTP البرمجية.
- يعرّف API Design Guide لدى Google وAPI Improvement Proposals (AIPs) الواجهات البرمجية بـProtocol Buffers أولًا ويولّدان منها العملاء والتوثيق.
- تشمل الأدوات المبنية حول الممارسة Stoplight Spectral (التدقيق)، وPrism (المحاكاة)، وopenapi-typescript وOpenAPI Generator (توليد الكود)، وSwagger UI وRedoc (التوثيق).

## أنماط ذات صلة

- [العقود الموجهة من المستهلك](../العقود-الموجهة-من-المستهلك/): يضع تصميم الواجهة البرمجية أولًا عقد المزوّد في المقدمة؛ وتلتقط العقود المدفوعة بالمستهلك ما يعتمد عليه كل مستهلك. ويكمّل أحدهما الآخر.
- [إصدارات واجهة برمجة التطبيقات](../إصدارات-واجهة-برمجة-التطبيقات/): كيف تشحن التغييرات الكاسرة التي تكشفها فروق العقد.
- [التصميم الموجه بالموارد](../التصميم-الموجه-بالموارد/): طراز تصميم للموارد والدوال التي يصفها العقد.
- [تفاصيل المشكلة](../تفاصيل-المشكلة/): صيغة أخطاء قياسية جديرة بالتثبيت في العقد من البداية.
- [اللغة المنشورة](../اللغة-المنشورة/): نمط التصميم المدفوع بالنطاق للغة مشتركة موثّقة بين السياقات؛ وعقد الواجهة البرمجية صيغة ملموسة واحدة له.
- [خدمة المضيف المفتوح](../خدمة-المضيف-المفتوح/): خدمة تقدم بروتوكولًا محدد التعريف لكل المستهلكين، وتصميم الواجهة البرمجية أولًا طريقة منضبطة لبنائها.
- [القارئ المتسامح](../القارئ-المتسامح/): مستهلكون يتجاهلون ما لا يحتاجونه، فيبقون تغييرات العقد الإضافية آمنة.
- [اتحاد المخططات](../اتحاد-المخططات/): يطبّق تفكير التصميم أولًا على مخططات الرسوم الفرعية في GraphQL المركّبة في رسم بياني واحد.

## المراجع وقراءات إضافية

- OpenAPI Initiative، *OpenAPI Specification*، الإصدار 3.1.0، 2021. <https://spec.openapis.org/oas/v3.1.0>
- Zalando SE، *Zalando RESTful API and Event Guidelines*. <https://opensource.zalando.com/restful-api-guidelines/>
- Arnaud Lauret، *The Design of Web APIs*، Manning، 2019. <https://www.manning.com/books/the-design-of-web-apis>
- James Higginbotham، *Principles of Web API Design: Delivering Value with APIs and Microservices*، Addison-Wesley، 2021. <https://www.informit.com/store/principles-of-web-api-design-delivering-value-with-9780137355631>
- Google، *API Design Guide*، توثيق Google Cloud. <https://cloud.google.com/apis/design>
- Microsoft، *Microsoft REST API Guidelines*، GitHub. <https://github.com/microsoft/api-guidelines>
- Microsoft، «Web API design best practices»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/best-practices/api-design>
- Ian Robinson، «Consumer-Driven Contracts: A Service Evolution Pattern»، martinfowler.com، 2006. <https://martinfowler.com/articles/consumerDrivenContracts.html>
- SmartBear، «Understanding the API-First Approach to Building Products»، مدونة Swagger. <https://swagger.io/blog/understanding-the-api-first-approach-to-building-products/>
- Stoplight، Spectral، مدقق واجهات برمجية مفتوح المصدر. <https://github.com/stoplightio/spectral>
