---
title: جاسوس الاختبار
slug: جاسوس-الاختبار
category: testing
kind: pattern
summary: احلل محل اعتمادية، وسجّل كل استدعاء يجريه الكود قيد الاختبار إليها، ودع الاختبار يفحص تلك الاستدعاءات بعد ذلك.
aliases:
  - جاسوس الاختبار
  - الجاسوس
  - البديل المسجِّل
  - Test Spy
  - Spy
  - Recording double
tags:
  - test-doubles
  - unit-testing
  - xunit-patterns
  - behavior-verification
related:
  - بديل-الاختبار
  - الكائن-الوهمي
  - بديل-الاختبار-الثابت
  - الكائن-المزيّف
  - الكائن-الصوري
  - الترتيب-والتنفيذ-والتأكيد
  - التأكيد-المخصص
  - المراقب
---
# جاسوس الاختبار

## ملخص

يستبدل جاسوس الاختبار اعتمادية للكود قيد الاختبار ويسجل بهدوء كيف استُدعيت: أي الدوال، وبأي معاملات، وكم مرة، وبأي ترتيب. وبعد أن يعمل الكود، يقرأ الاختبار ذلك السجل ويؤكد عليه بتأكيدات عادية. والجواسيس أكثر الطرق مباشرة لفحص الآثار الجانبية التي لا تترك أثرًا في قيمة معادة، مثل بريد مرسل، أو حدث منشور، أو مقياس صادر.

## أسماء أخرى

الجاسوس (Spy)، والبديل المسجِّل (recording double). سمّاه Gerard Meszaros في *xUnit Test Patterns* نوعًا من الأنواع الخمسة لـ[بدائل الاختبار](https://en.wikipedia.org/wiki/Test_double). وتطمس مكتبات المحاكاة المفردات: تنشئ `jest.fn()` في Jest و`vi.fn()` في Vitest جواسيس، وتسميها Sinon جواسيس صراحة، وأسلوب `verify` في Mockito شبيه بالجواسيس رغم أن الكائنات تُسمى محاكيات.

## الغرض

التقاط المخرجات غير المباشرة للنظام قيد الاختبار (SUT)، أي الاستدعاءات التي يجريها إلى مكوّنات أخرى، حتى يستطيع الاختبار التحقق منها بعد وقوعها، في مرحلة التأكيد، بالأدوات نفسها التي يستخدمها لكل شيء آخر.

## المشكلة

تفعل خدمة استرداد ثلاثة أشياء حين يُوافق على استرداد: تطلب من بوابة الدفع إعادة المال، وتخبر العميل بالبريد، وتكتب سجل تدقيق. ولا تعيد الدالة إلا معرّف الاسترداد.

يفحص الاختبار الأول القيمة المعادة وينجح. وبعد شهر، تنقل إعادة هيكلة استدعاء البريد داخل فرع لا يعمل إلا للاستردادات الجزئية، فتتوقف الاستردادات الكاملة عن إخطار العملاء. ويظل كل اختبار أخضر، لأن لا اختبار يستطيع رؤية البريد. لم يُختبر متطلب «أخطر العميل» إطلاقًا: يسمّي Meszaros هذا متطلبًا غير مختبر.

تستطيع التأكيد على صندوق بريد حقيقي، لكن ذلك بطيء وهش. وتستطيع استخدام [الكائن الوهمي](../الكائن-الوهمي/) مضبوطًا بتوقعات قبل خطوة التنفيذ، لكن حينها يُقرأ الاختبار بالعكس: تأتي التأكيدات أولًا، وحين يفشل المحاكي يفشل في عمق النظام قيد الاختبار برسالة عن «استدعاء غير متوقع» بدلًا من فرق واضح. وبعض التفاصيل لا يمكن معرفتها مسبقًا. يحتوي البريد معرّف الاسترداد، الذي يولّده النظام قيد الاختبار، فلا يستطيع توقع مسبق سرد المعاملات بالضبط.

## السياق والقوى المؤثرة

- **الآثار الجانبية مهمة.** تتعلق متطلبات كثيرة بما تسببه وحدة في مكان آخر، لا بما تعيده.
- **تُقرأ الاختبارات أفضل ترتيبًا وتنفيذًا وتأكيدًا.** ينتمي التحقق إلى ما بعد الإجراء، بجانب التأكيدات الأخرى.
- **بعض المعاملات لا يمكن التنبؤ بها.** المعرّفات المولّدة، والطوابع الزمنية، والمجاميع المحسوبة أسهل فحصًا بعد وقوعها، باستخراجها ومقارنتها بمخرجات النظام قيد الاختبار الأخرى.
- **الإفراط في التحقق يجعل الاختبارات هشة.** كل استدعاء مسجل تؤكد عليه ادعاء عن التنفيذ. أكّد على الكثير فتكسر إعادة الهيكلة الاختبارات.
- **ينبغي أن تكون الإخفاقات مقروءة.** فشل اختبار يُظهر «متوقع بريد واحد إلى `ana@example.com`، وُجد صفر» يساوي أكثر بكثير من تتبع مكدس من داخل النظام قيد الاختبار.
- **قد يبتلع النظام قيد الاختبار الاستثناءات.** إن التقط النظام قيد الاختبار أخطاء اعتمادياته، فقد لا يُظهر المحاكي الذي يرمي عند استدعاء غير متوقع الفشل أبدًا.

## الحل

ابنِ بديلًا ينفذ واجهة الاعتمادية، ويسجل كل استدعاء في قائمة يستطيع الاختبار قراءتها، ويعيد شيئًا غير ضار (أو، مدمجًا مع [بديل الاختبار الثابت](../بديل-الاختبار-الثابت/)، شيئًا مضبوطًا). ثبّته في النظام قيد الاختبار، وشغّل الإجراء، ثم استعلم من التسجيل وأكّد عليه.

المشاركون:

- **النظام قيد الاختبار**: الكود الذي تريد التحقق من استدعاءاته الصادرة.
- **المكوّن المعتمد عليه (DOC)**: الواجهة التي يستدعيها النظام قيد الاختبار، مثل `CustomerNotifier`.
- **جاسوس الاختبار**: تنفيذ للمكوّن المعتمد عليه يسجل الاستدعاءات. ويسمّي Meszaros دوال الوصول التي تكشف التسجيل واجهة استرجاع.
- **دالة الاختبار**: ترتب الجاسوس، وتمرّن النظام قيد الاختبار، وتؤكد على الاستدعاءات المسجلة.

الفرق عن الكائن المحاكي متى وأين يحدث التحقق. يُخبر المحاكي مسبقًا بما يتوقعه ويفحص أثناء التشغيل أو في نهايته، كثيرًا راميًا استثناءً من داخل النظام قيد الاختبار. ولا يتوقع الجاسوس شيئًا؛ إنه نقطة رصد سلبية، ويتولى الاختبار كل الحكم بعد ذلك.

## البنية

```mermaid
sequenceDiagram
    participant T as Test
    participant S as RefundService (SUT)
    participant N as NotifierSpy
    T->>N: create spy
    T->>S: construct with spy
    T->>S: approveRefund(request)
    S->>N: refundIssued(email, refundId, amount)
    N-->>N: record call
    S-->>T: refundId
    T->>N: read recorded calls
    T->>T: assert on calls and return value
```

يملك الاختبار الجاسوس ويسلّمه إلى النظام قيد الاختبار. وأثناء خطوة التنفيذ، يستدعي النظام قيد الاختبار الجاسوس كأنه المُخطر الحقيقي، ويكتب الجاسوس كل استدعاء في سجله. وفي خطوة التأكيد يقرأ الاختبار السجل ويقارنه بما يتوقعه، كثيرًا مع مطابقة قيم أعادها النظام قيد الاختبار (هنا، معرّف الاسترداد).

## مثال

النظام قيد الاختبار واعتمادياته:

```typescript
export interface PaymentGateway {
  refund(paymentId: string, amountCents: number): Promise<{ refundId: string }>;
}

export interface CustomerNotifier {
  refundIssued(email: string, details: { refundId: string; amountCents: number; currency: string }): Promise<void>;
}

export interface AuditLog {
  record(event: { type: string; actor: string; subjectId: string; at: Date }): void;
}

export interface RefundRequest {
  paymentId: string;
  customerEmail: string;
  amountCents: number;
  currency: string;
  approvedBy: string;
}

export class RefundService {
  constructor(
    private readonly gateway: PaymentGateway,
    private readonly notifier: CustomerNotifier,
    private readonly audit: AuditLog,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async approveRefund(request: RefundRequest): Promise<string> {
    const { refundId } = await this.gateway.refund(request.paymentId, request.amountCents);
    await this.notifier.refundIssued(request.customerEmail, {
      refundId,
      amountCents: request.amountCents,
      currency: request.currency,
    });
    this.audit.record({ type: "refund.approved", actor: request.approvedBy, subjectId: refundId, at: this.now() });
    return refundId;
  }
}
```

الجاسوس المكتوب يدويًا صنف صغير. وكثيرًا ما يكون أوضح خيار لأن واجهة استرجاعه تستطيع التحدث بلغة النطاق.

```typescript
export class NotifierSpy implements CustomerNotifier {
  readonly refundNotices: Array<{ email: string; refundId: string; amountCents: number; currency: string }> = [];

  async refundIssued(email: string, details: { refundId: string; amountCents: number; currency: string }): Promise<void> {
    this.refundNotices.push({ email, ...details });
  }
}
```

للدوال المنفردة، تتجنب دالة جاسوس عامة ذات أنواع الكود المتكرر. هذا تقريبًا ما تفعله `jest.fn()` و`vi.fn()`، ناقص إضافاتهما الكثيرة.

```typescript
export interface SpyFn<A extends unknown[], R> {
  (...args: A): R;
  readonly calls: ReadonlyArray<A>;
}

export function createSpy<A extends unknown[], R>(impl: (...args: A) => R): SpyFn<A, R> {
  const calls: A[] = [];
  const spy = (...args: A): R => {
    calls.push(args);
    return impl(...args);
  };
  return Object.assign(spy, { calls });
}
```

الاختبارات. البوابة عقب (تقدم مدخلًا غير مباشر، معرّف الاسترداد)؛ والمُخطر وسجل التدقيق جاسوسان (يلتقطان مخرجات غير مباشرة).

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";

const request: RefundRequest = {
  paymentId: "pay_9001",
  customerEmail: "ana@example.com",
  amountCents: 4_500,
  currency: "EUR",
  approvedBy: "agent_17",
};

function setUp() {
  const gateway: PaymentGateway = { refund: async () => ({ refundId: `re_${Math.random().toString(36).slice(2)}` }) };
  const notifier = new NotifierSpy();
  const record = createSpy((_event: Parameters<AuditLog["record"]>[0]) => {});
  const service = new RefundService(gateway, notifier, { record }, () => new Date("2026-05-01T09:30:00Z"));
  return { service, notifier, record };
}

test("approving a refund tells the customer exactly once, with the refund ID", async () => {
  const { service, notifier } = setUp();

  const refundId = await service.approveRefund(request);

  assert.deepEqual(notifier.refundNotices, [
    { email: "ana@example.com", refundId, amountCents: 4_500, currency: "EUR" },
  ]);
});

test("approving a refund writes an audit record naming the approver", async () => {
  const { service, record } = setUp();

  const refundId = await service.approveRefund(request);

  assert.equal(record.calls.length, 1);
  const [event] = record.calls[0];
  assert.equal(event.type, "refund.approved");
  assert.equal(event.actor, "agent_17");
  assert.equal(event.subjectId, refundId);
});
```

لاحظ كيف يعالج الاختبار الأول معرّف الاسترداد غير المتوقع: يأخذ القيمة التي أعادها النظام قيد الاختبار ويستخدمها في الإشعار المتوقع. والمحاكي المضبوط قبل خطوة التنفيذ لا يستطيع فعل ذلك دون مطابقات المعاملات.

## متى تستخدمه

- يتعلق متطلب بأثر جانبي: رسالة مرسلة، أو حدث منشور، أو سجل أو مقياس مكتوب، أو ذاكرة مؤقتة مُبطلة.
- تريد أن تظهر التأكيدات بعد خطوة التنفيذ، بالترتيب الذي يتوقعه القارئ.
- تحتوي المعاملات قيمًا لا تعرفها إلا بعد عمل النظام قيد الاختبار، مثل المعرّفات المولّدة أو الطوابع الزمنية.
- يلتقط النظام قيد الاختبار استثناءات اعتمادياته، فسيُسكت المحاكي الذي يرمي عند استدعاءات غير متوقعة.
- يحدث الاستدعاء على خيط آخر، أو في استدعاء راجع، أو داخل إطار، حيث لن يبلغ الفشل السريع من داخل البديل مشغّل الاختبارات.
- تحتاج فحص «لم يُستدعَ» بوضوح «استُدعي» نفسه: يسهل التأكيد على تسجيل فارغ.

## متى لا تستخدمه

- النتيجة مرئية في القيمة المعادة للنظام قيد الاختبار أو حالته. أكّد على ذلك بدلًا منه؛ فهو يقرن الاختبار بالتنفيذ أقل بكثير.
- الاعتمادية استعلام يغذي النظام قيد الاختبار بالبيانات. استخدم [بديل الاختبار الثابت](../بديل-الاختبار-الثابت/)؛ فتأكيد أن قراءة حدثت إفراط في التحديد تقريبًا دائمًا.
- يجري النظام قيد الاختبار محادثة ذات حالة مع الاعتمادية. يتيح لك [الكائن المزيّف](../الكائن-المزيّف/) التأكيد على الحالة الناتجة بدلًا من الاستدعاءات.
- البروتوكول نفسه هو المتطلب وترتيب استدعاءات كثيرة مهم بصرامة. قد يقوله [الكائن الوهمي](../الكائن-الوهمي/) بتوقعات مرتبة، أو اختبار بروتوكول مخصص، بشكل أكثر مباشرة.
- لا تُستخدم الاعتمادية على المسار قيد الاختبار. مرر [الكائن الصوري](../الكائن-الصوري/).
- تُغرى بالتجسس على الدوال الخاصة للنظام قيد الاختبار نفسه. ذلك يختبر التنفيذ، لا السلوك؛ أعد الهيكلة بدلًا من ذلك.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يجعل الآثار الجانبية غير المرئية قابلة للاختبار | كل استدعاء مؤكد يقرن الاختبار بكيفية بناء النظام قيد الاختبار |
| يبقي التحقق في مرحلة التأكيد، فتُقرأ الاختبارات من الأعلى إلى الأسفل | يسهل الإفراط في التحقق: التأكيد على كل استدعاء يجعل الاختبارات هشة |
| يعالج المعاملات غير المتوقعة بالفحص بعد وقوعها | تظهر الإخفاقات متأخرة، بعد عمل النظام قيد الاختبار، لا عند الاستدعاء المعيب |
| يعمل حين يبتلع النظام قيد الاختبار الاستثناءات أو يشغّل الكود بشكل غير متزامن | تسجل الجواسيس العامة استدعاءات فضفاضة الأنواع ما لم تستثمر في الأنواع |
| تعطي الجواسيس المكتوبة يدويًا واجهة استرجاع مقروءة خاصة بالنطاق | يخلط التجسس على كائنات حقيقية جزئية السلوك الحقيقي والمسجل بشكل مربك |

التوتر المحوري بين الرؤية والاقتران. يتيح لك الجاسوس رؤية كل ما يقوله النظام قيد الاختبار لجيرانه، والإغراء فحصه كله. افحص فقط الاستدعاءات الصادرة التي هي جزء من عقد الوحدة مع العالم الخارجي، التي سيتعرف عليها صاحب المنتج متطلباتٍ («يُخطر العميل»)، واترك الاستدعاءات العرضية دون تأكيد. وإرشاد Freeman وPryce في *Growing Object-Oriented Software, Guided by Tests*، «اسمح بالاستعلامات؛ وتوقع الأوامر»، ينطبق بالقدر نفسه على الجواسيس: دع القراءات تحدث بحرية ولا تتحقق إلا من الاستدعاءات التي تغيّر العالم.

## ملاحظات التنفيذ

- **فضّل الاسترجاع بشكل النطاق.** `notifier.refundNotices` تُقرأ أفضل من `notifier.calls[0][1].details`. وغلّف الجواسيس العامة في [التأكيد المخصص](../التأكيد-المخصص/) حين تتكرر الفحوص نفسها.
- **أكّد على قائمة الاستدعاءات كاملة حين تكون صغيرة.** تلتقط `deepEqual` مقابل مصفوفة من عنصر واحد «استُدعي مرتين» و«معاملات خاطئة» كليهما.
- **ادمج مع العقب عمدًا.** يستطيع الجاسوس أيضًا إعادة قيم مضبوطة، ما يجعله عقبًا مسجِّلًا. لا بأس بذلك، لكن أبقِ الدورين واضحين في صياغة الاختبار.
- **التحويلة الذاتية (Self Shunt).** يصف Meszaros وآخرون متغيرًا ينفذ فيه صنف الاختبار نفسه واجهة الاعتمادية ويمرر `this` إلى النظام قيد الاختبار. وفي TypeScript، يخدم كائن حرفي داخل الاختبار الغرض نفسه عادةً بنظافة أكبر.
- **التجسس على الكائنات الحقيقية.** تغلّف `jest.spyOn` و`vi.spyOn` دالة حقيقية وتسجل الاستدعاءات مع الاستمرار في الاستدعاء عبرها. استخدم هذا باعتدال؛ واستعد الأصل بعد ذلك (`mockRestore`) وإلا تسرب الجاسوس إلى الاختبارات اللاحقة.
- **أعد الضبط بين الاختبارات.** يراكم الجاسوس المنشأ على مستوى الوحدة الاستدعاءات عبر الاختبارات. أنشئ الجواسيس داخل كل اختبار أو أعد ضبطها في خطاف `beforeEach`، تماشيًا مع [التجهيزة الجديدة](../التجهيزة-الجديدة/).

## استخدامات معروفة

- تسجل `jest.fn()` و`jest.spyOn()` في Jest الاستدعاءات في `mock.calls` و`mock.results` لتأكيدات لاحقة.
- تقدم `vi.fn()` و`vi.spyOn()` في Vitest النموذج نفسه.
- توفر مكتبة Sinon.JS جواسيس مستقلة لـJavaScript، مع دوال فحص الاستدعاءات مثل `calledWith`.
- تدعم Mockito لـJava التحقق على طريقة الجواسيس بـ`verify` بعد خطوة التنفيذ، و`ArgumentCaptor` لاستخراج المعاملات.
- يسجل `unittest.mock.Mock` في Python القائمة `call_args_list` للتأكيدات بعد وقوعها.

## أنماط ذات صلة

- [بديل الاختبار](../بديل-الاختبار/): المصطلح المظلة؛ والجاسوس البديل الذي يسجل الاستدعاءات الصادرة.
- [الكائن الوهمي](../الكائن-الوهمي/): يتحقق أيضًا من الاستدعاءات الصادرة، لكن مقابل توقعات مضبوطة قبل خطوة التنفيذ.
- [بديل الاختبار الثابت](../بديل-الاختبار-الثابت/): يتحكم في المدخلات غير المباشرة؛ وترصد الجواسيس المخرجات غير المباشرة، وكثيرًا ما يفعل بديل واحد الاثنين.
- [الكائن المزيّف](../الكائن-المزيّف/): تنفيذ عامل؛ تؤكد الاختبارات على حالته بدلًا من الاستدعاءات المسجلة.
- [الكائن الصوري](../الكائن-الصوري/): لا يُستدعى إطلاقًا؛ وإن بدأ كائن صوري يتلقى استدعاءات، فأنت على الأرجح تحتاج جاسوسًا أو عقبًا.
- [الترتيب والتنفيذ والتأكيد](../الترتيب-والتنفيذ-والتأكيد/): شكل الاختبار الذي تدعمه الجواسيس بشكل طبيعي.
- [التأكيد المخصص](../التأكيد-المخصص/): يحزم الفحوص المتكررة على تسجيل الجاسوس.
- [المراقب](../المراقب/): كثيرًا ما يكون الجاسوس مجرد مراقب اختبار مشترك في أحداث النظام قيد الاختبار.

## المراجع وقراءات إضافية

- Gerard Meszaros، *xUnit Test Patterns: Refactoring Test Code*، Addison-Wesley، 2007. <https://www.informit.com/store/xunit-test-patterns-refactoring-test-code-9780131495050>
- Gerard Meszaros، «Test Spy»، xunitpatterns.com. <http://xunitpatterns.com/Test%20Spy.html>
- Martin Fowler، «Mocks Aren't Stubs»، martinfowler.com، 2007. <https://martinfowler.com/articles/mocksArentStubs.html>
- Martin Fowler، «TestDouble»، martinfowler.com، 2006. <https://martinfowler.com/bliki/TestDouble.html>
- Steve Freeman وNat Pryce، *Growing Object-Oriented Software, Guided by Tests*، Addison-Wesley، 2009. <http://www.growing-object-oriented-software.com/>
- Titus Winters وTom Manshreck وHyrum Wright (محررون)، *Software Engineering at Google*، O'Reilly، 2020، الفصل 13، «Test Doubles». <https://abseil.io/resources/swe-book/html/ch13.html>
- توثيق Jest، «Mock Functions». <https://jestjs.io/docs/mock-function-api>
- توثيق Vitest، «Vi». <https://vitest.dev/api/vi.html>
- ويكيبيديا، «Test double». <https://en.wikipedia.org/wiki/Test_double>
