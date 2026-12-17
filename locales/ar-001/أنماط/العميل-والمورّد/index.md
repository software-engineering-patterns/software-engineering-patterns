---
title: العميل والمورّد
slug: العميل-والمورّد
category: domain-driven-design
kind: pattern
summary: يتفق فريق منبع (المورّد) وفريق مصب (العميل) على أن تُخطط احتياجات المصب ضمن عمل المنبع، باختبارات قبول مؤتمتة يكتبها العميل ويشغّلها المورّد.
aliases:
  - العميل والمورّد
  - فرق تطوير العميل والمورّد
  - Customer-Supplier
  - Customer/Supplier Development Teams
  - Customer/Supplier
tags:
  - domain-driven-design
  - context-mapping
  - strategic-design
  - team-collaboration
related:
  - خريطة-السياقات
  - السياق-المحدود
  - الممتثل
  - الشراكة
  - خدمة-المضيف-المفتوح
  - طبقة-مكافحة-الفساد
  - العقود-الموجهة-من-المستهلك
  - اللغة-المنشورة
---
# العميل والمورّد

## ملخص

يصف العميل والمورّد علاقة بين سياقين محدودين يعتمد فيها أحدهما على الآخر، ويلتزم فريق المنبع بخدمة احتياجات فريق المصب. ويعمل فريق المصب عميلًا: يذكر المتطلبات، ويشارك في التخطيط، ويكتب اختبارات قبول مؤتمتة يشغّلها فريق المنبع جزءًا من بنائه. والنتيجة فريق [منبع](https://en.wikipedia.org/wiki/Upstream_(software_development)) يستطيع التغيير بحرية ما دام يبقي اختبارات عميله ناجحة.

## أسماء أخرى

فرق تطوير العميل والمورّد (Customer/Supplier Development Teams)، الاسم الذي يستخدمه Eric Evans في *Domain-Driven Design*. وتعلّم خرائط السياقات عادةً الطرفين بـ«U» و«D» للمنبع والمصب.

## الغرض

جعل اعتماد أحادي الاتجاه بين فريقين صريحًا وصحيًا: إعطاء فريق المصب صوتًا حقيقيًا في أولويات فريق المنبع، وإعطاء فريق المنبع شبكة أمان تخبره حين يكسر تغيير عميله.

## المشكلة

يقسم بائع تجزئة إلكتروني منصته إلى سياق طلبات وسياق شحن، لكلٍّ منهما فريقه. ويقرأ الشحن بيانات الطلبات من واجهة برمجية يملكها فريق الطلبات. ويخطط فريق الطلبات عمله، ويشحن أسبوعيًا، ويعامل الواجهة البرمجية تفصيل تنفيذ لسياقه. وفي دورة ما، يعيدون تسمية `deliveryAddress` إلى `shippingAddress` ويجعلون أرقام الهواتف اختيارية، وكلاهما تغيير معقول للطلبات. ويكتشف الشحن ذلك صباح الاثنين، حين تتوقف طابعة الملصقات عن إنتاج ملصقات لتوصيلات البريد السريع التي تحتاج رقم هاتف.

يطلب فريق الشحن علم «العنوان مُتحقق منه» يحتاجه لناقل جديد. فيستقر في قائمة أعمال فريق الطلبات خلف عشرين عنصرًا يهتم بها مالك منتج الطلبات أكثر، ويبقى هناك ربعًا كاملًا. فيبدأ الشحن باستخراج العلم من تصدير قاعدة بيانات ليلي بدلًا من ذلك.

لا يتصرف أي فريق بسوء نية. المشكلة أن الاعتماد حقيقي وأحادي الاتجاه، لكن لا شيء في التخطيط، أو العملية، أو الأدوات يعكسه. ليس لفريق المصب رأي، وليس لفريق المنبع تحذير.

## السياق والقوى المؤثرة

- **يسري الاعتماد في اتجاه واحد.** يحتاج الشحن الطلبات؛ ولا تحتاج الطلبات الشحن. ويعتمد نجاح المصب على قرارات تُتخذ في المنبع.
- **لفريق المنبع أهدافه الخاصة.** يجيب أمام مالك منتجه ومستخدميه، والمصب صاحب مصلحة واحد بين كثيرين.
- **يتبع الفريقان سلسلة إدارة مشتركة**، أو على الأقل يستطيعان التصعيد إلى واحدة. وهذا يجعل التفاوض ممكنًا، وهذا مهم: دونه، تنحدر العلاقة إلى [الممتثل](../الممتثل/).
- **التغييرات في المنبع حتمية.** يجب أن يتطور نموذج المنبع، وتجميد واجهته سيوقفه.
- **التنسيق اليدوي لا يتوسع.** لا تلتقط الاجتماعات وصفحات الويكي حقلًا أُعيدت تسميته في الرابعة عصر يوم جمعة.
- **فرق المصب تعرف احتياجاتها أفضل.** لا يستطيع إلا العميل أن يقول بدقة ما يعتمد عليه.

## الحل

أسّس العلاقة رسميًا، بجزء اجتماعي وجزء تقني.

في الجانب الاجتماعي:

- **سمِّ الأدوار.** سجّل على [خريطة السياقات](../خريطة-السياقات/) أي سياق في المنبع (المورّد) وأيها في المصب (العميل).
- **خططا معًا.** يشارك فريق المصب في تخطيط فريق المنبع، كما يفعل العميل. وتُرتّب طلباته حسب الأولوية مع العمل الآخر، ويلتزم فريق المنبع بمواعيد يستطيع الوفاء بها.
- **صعّد عبر سلطة مشتركة.** حين تتصادم الأولويات، يقرر مدير أو قائد منتج مسؤول عن الفريقين، بدلًا من ترك المصب يتوسل.

في الجانب التقني:

- **اختبارات قبول يملكها العميل.** يكتب فريق المصب اختبارات مؤتمتة تصف بالضبط ما يعتمد عليه في واجهة المنبع: الحقول، والمعاني، ورموز الحالة، وأشكال الأحداث. ويدعو Evans إلى تطويرها بالاشتراك وتشغيلها جزءًا من بناء فريق المنبع. واليوم يُنجز هذا عادةً بـ[العقود الموجهة من المستهلك](../العقود-الموجهة-من-المستهلك/).
- **يشغّلها المورّد عند كل تغيير.** يحجب اختبار عميل فاشل دمج المنبع بالطريقة نفسها التي تفعلها اختبارات فريق المنبع الخاصة.
- **تبقى ترجمة المصب في المصب.** يترجم العميل نموذج المورّد إلى نموذجه الخاص، كثيرًا في [طبقة مكافحة الفساد](../طبقة-مكافحة-الفساد/) رقيقة أو مترجم، حتى لا ينحني نموذجه لكل تفصيل في المنبع.

المشاركون هم **فريق المنبع (المورّد) وسياقه**، و**فريق المصب (العميل) وسياقه**، و**الواجهة** بينهما (واجهة برمجية، أو أحداث، أو مكتبة)، و**مجموعة اختبارات القبول** التي يملكها العميل، و**مسار التخطيط والتصعيد المشترك**.

كيف يختلف عن جيرانه: في [الشراكة](../الشراكة/)، يعتمد فريقان على بعضهما وينجحان أو يخفقان معًا؛ وفي العميل والمورّد، الاعتماد أحادي الاتجاه ويستطيع المورّد النجاح دون العميل. وفي [الممتثل](../الممتثل/)، يعتمد المصب على منبع لن يستوعبه، فيعتمد نموذج المنبع كما هو. و[خدمة المضيف المفتوح](../خدمة-المضيف-المفتوح/) ما يبنيه مورّد حين يكون لديه عملاء كثيرون ولا يستطيع تفصيل واجهته لكلٍّ منهم.

## البنية

```mermaid
flowchart LR
    subgraph Upstream["Ordering context (supplier, U)"]
        API[Orders API]
        CI[Supplier build pipeline]
    end
    subgraph Downstream["Shipping context (customer, D)"]
        Tests[Customer acceptance tests]
        Translator[Order translator]
        Model[Shipping model]
    end
    API -->|order data| Translator --> Model
    Tests -->|published to| CI
    CI -->|verifies| API
    Downstream -.->|requirements in planning| Upstream
```

تتدفق البيانات من المنبع إلى المصب عبر واجهة الطلبات البرمجية ومترجم في المصب. وتتدفق الاختبارات في الاتجاه الآخر: ينشر العميل اختبارات قبوله، ويشغّلها خط أنابيب المورّد مقابل الواجهة البرمجية الحقيقية عند كل تغيير. وتتدفق المتطلبات إلى المنبع عبر التخطيط المشترك.

## مثال

يكتب فريق الشحن توقعاته بيانات زائد فحوص صغيرة، في حزمة يملكها وينشرها. وتسمّي كل حالة حالة مزود يعرف فريق الطلبات كيف يعدّها.

```typescript
// shipping-contracts/src/orders-api.contract.ts
// Owned by the Shipping team. Run by the Ordering team in CI.

export type ProviderState = "order ORD-1001 is paid and has a courier address" | "order ORD-404 does not exist";

export interface ContractCase {
  name: string;
  given: ProviderState;
  path: string;
  expectStatus: number;
  check?: (body: unknown) => string[]; // returns a list of problems, empty if fine
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;

function requireStrings(obj: unknown, path: string, fields: string[]): string[] {
  if (!isRecord(obj)) return [`${path} must be an object`];
  return fields.filter((f) => typeof obj[f] !== "string" || obj[f] === "").map((f) => `${path}.${f} must be a non-empty string`);
}

export const ordersApiContract: ContractCase[] = [
  {
    name: "paid order exposes what we need to print a courier label",
    given: "order ORD-1001 is paid and has a courier address",
    path: "/orders/ORD-1001",
    expectStatus: 200,
    check: (body) => {
      if (!isRecord(body)) return ["body must be an object"];
      const problems = [
        ...requireStrings(body, "order", ["id", "status"]),
        ...requireStrings(body.shippingAddress, "order.shippingAddress", ["line1", "city", "postalCode", "country", "phone"]),
      ];
      if (body.status !== "paid") problems.push("order.status must be 'paid'");
      if (!Array.isArray(body.lines) || body.lines.length === 0) problems.push("order.lines must be a non-empty array");
      return problems;
    },
  },
  { name: "unknown order returns 404", given: "order ORD-404 does not exist", path: "/orders/ORD-404", expectStatus: 404 },
];
```

لاحظ ما لا يفحصه العقد. يتجاهل كل حقل لا يستخدمه الشحن، فيستطيع فريق الطلبات إضافة أي شيء آخر، أو إعادة تسميته، أو إزالته دون سؤال. وهذا هو المغزى: تشفّر الاختبارات الاعتماد الحقيقي للعميل، لا نموذج المورّد كله.

يشغّل فريق الطلبات حالات العميل مقابل واجهته البرمجية الحقيقية في خط أنابيبه. ويحجب الإخفاق هنا الدمج.

```typescript
// ordering-service/test/customer-contracts.test.ts
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { ordersApiContract, type ProviderState } from "@shop/shipping-contracts";
import { startOrdersApi, type RunningApi } from "../src/server.js";
import { seed } from "./fixtures.js";

const states: Record<ProviderState, () => Promise<void>> = {
  "order ORD-1001 is paid and has a courier address": () => seed.paidOrder("ORD-1001", { phone: "+1 503 555 0100" }),
  "order ORD-404 does not exist": async () => {},
};

let api: RunningApi;
before(async () => { api = await startOrdersApi({ port: 0, database: "memory" }); });
after(async () => { await api.stop(); });

for (const contractCase of ordersApiContract) {
  test(`customer Shipping: ${contractCase.name}`, async () => {
    await api.reset();
    await states[contractCase.given]();
    const response = await fetch(new URL(contractCase.path, api.baseUrl));
    assert.equal(response.status, contractCase.expectStatus);
    if (contractCase.check) assert.deepEqual(contractCase.check(await response.json()), []);
  });
}
```

في جانب المصب، يحوّل مترجم صغير تمثيل المورّد إلى نموذج الشحن الخاص، حتى لا يعتمد نموذج الشحن على تسمية الطلبات.

```typescript
// shipping-service/src/ordering-translator.ts
export interface ShipmentRequest {
  reference: string;
  recipient: { street: string; city: string; postcode: string; countryCode: string; phone: string };
  itemCount: number;
}

interface OrdersApiOrder {
  id: string;
  shippingAddress: { line1: string; city: string; postalCode: string; country: string; phone: string };
  lines: { quantity: number }[];
}

export async function fetchShipmentRequest(baseUrl: string, orderId: string): Promise<ShipmentRequest> {
  const response = await fetch(new URL(`/orders/${encodeURIComponent(orderId)}`, baseUrl));
  if (!response.ok) throw new Error(`Ordering returned ${response.status} for ${orderId}`);
  const order = (await response.json()) as OrdersApiOrder;
  const a = order.shippingAddress;
  return {
    reference: order.id,
    recipient: { street: a.line1, city: a.city, postcode: a.postalCode, countryCode: a.country, phone: a.phone },
    itemCount: order.lines.reduce((n, l) => n + l.quantity, 0),
  };
}
```

مع وجود هذا، كان حقل العنوان المعاد تسميته من بيان المشكلة سيُخفق بناء فريق الطلبات برسالة تسمّي فريق الشحن والحقل. ويستطيع فريق الطلبات حينها إبقاء الاسم القديم، أو إضافة الجديد بجانبه، أو التحدث إلى الشحن قبل الدمج.

## متى تستخدمه

- حين يعتمد سياق بوضوح على آخر، ولا يعتمد المنبع على المصب.
- حين يقع الفريقان تحت بنية إدارة مشتركة تستطيع التحكيم في الأولويات، فيكون للمنبع حافز حقيقي لخدمة المصب.
- حين تتغير واجهة المنبع كثيرًا بما يكفي لأن يكون الكسر غير المعلن خطرًا حقيقيًا.
- حين يكون للمصب احتياجات محددة (حقول جديدة، وأحداث جديدة) يجب أن تدخل خطط المنبع بجدول متوقع.
- حين لا يكون للمنبع إلا بضعة فرق مصب، فتكون الاختبارات لكل عميل والمشاركة في التخطيط ميسورة.

## متى لا تستخدمه

- حين يكون المنبع موردًا خارجيًا أو فريقًا بلا حافز لمساعدتك. خطط لـ[الممتثل](../الممتثل/) أو احمِ نفسك بـ[طبقة مكافحة الفساد](../طبقة-مكافحة-الفساد/).
- حين يعتمد الفريقان على بعضهما. فتلك [الشراكة](../الشراكة/)، بتخطيط وتكامل مشتركين في الاتجاهين.
- حين يخدم المنبع مستهلكين كثيرين. يصبح التفصيل لكلٍّ منهم مستحيلًا؛ انشر [خدمة المضيف المفتوح](../خدمة-المضيف-المفتوح/) بـ[اللغة المنشورة](../اللغة-المنشورة/) واستخدم عقود المستهلكين فقط لمعرفة ما قيد الاستخدام.
- حين يتشارك السياقان نموذجًا صغيرًا متطابقًا يملكه الفريقان. فتلك [النواة المشتركة](../النواة-المشتركة/).
- حين تكون احتياجات المصب تافهة ومستقرة، فقد تكون واجهة ذات إصدارات بملاحظات إصدار جيدة كل ما تحتاجه.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يحصل المصب على صوت حقيقي في أولويات المنبع | يتحمل فريق المنبع تخطيطًا إضافيًا وصيانة اختبارات |
| تُلتقط التغييرات الكاسرة في بناء المورّد، قبل الإصدار | قد تفرط اختبارات العميل في التحديد وتبطئ المورّد |
| يستطيع المورّد إعادة الهيكلة بحرية داخل العقد المختبَر | يعتمد على حسن النية التنظيمي ومسار تصعيد مشترك |
| يجعل الاعتماد واتجاهه صريحين على خريطة السياقات | لا يتوسع لعملاء كثيرين لكل مورّد |
| توثّق الاختبارات المشتركة ما يعتمد عليه التكامل فعلًا | يجب صيانة حالات المزود وتجهيزات الاختبار عبر الفرق |

التوتر المحوري بين حرية المورّد في التطور وحاجة العميل إلى الاستقرار. دون النمط، للمورّد حرية كاملة ويمتص العميل كل كسر. ومع اختبارات عميل سيئة الكتابة تؤكد كل شيء، يحصل العميل على الاستقرار ويتجمد المورّد. والحل الدقة: ينبغي ألا تؤكد اختبارات العميل إلا ما يستخدمه العميل فعلًا، وينبغي أن يغطي التخطيط الاحتياجات الجديدة لا القديمة. وبهذه الطريقة، يحصل الجانبان على معظم ما يريدان، وتذهب التعارضات المتبقية إلى السلطة المشتركة فوقهما، حيث تنتمي.

## ملاحظات التنفيذ

- **الاختبارات هي العقد.** تتمحور صياغة Evans الأصلية حول اختبارات قبول مؤتمتة يساعد العميل في كتابتها ويشغّلها المورّد. و[العقود الموجهة من المستهلك](../العقود-الموجهة-من-المستهلك/) الفكرة نفسها على مستوى واجهات الخدمات؛ وتؤتمت أدوات مثل Pact تبادل العقود ونتائج التحقق بين خطوط الأنابيب.
- **حالات المزود.** أعطِ كل حالة شرطًا مسبقًا مسمى يعرف المورّد كيف يعدّه. وهذا يبقي اختبارات العميل مقروءة ويتيح للمورّد تغيير تجهيزاته بحرية.
- **أكّد على الاستخدام، لا على الشكل.** افحص فقط الحقول التي يقرؤها المصب. ويقترن [القارئ المتسامح](../القارئ-المتسامح/) في جانب المصب جيدًا بالعقود الضيقة.
- **أصدر وأهمل.** حين يجب أن يكسر المورّد عقدًا، استخدم [إصدارات واجهة برمجة التطبيقات](../إصدارات-واجهة-برمجة-التطبيقات/) أو ترحيل توسيع وتقليص واتفق على موعد نهائي مع العميل.
- **انتبه للانجراف إلى الممتثل.** إن توقف تلبية طلبات العميل، فقد تغيرت العلاقة. حدّث خريطة السياقات، وفكّر في إضافة طبقة مكافحة فساد قبل أن يتسرب نموذج المنبع إلى نموذجك.
- **طوبولوجيا الفرق.** يُعيَّن النمط جيدًا إلى فريق متوافق مع التدفق يستهلك منصة أو فريقًا آخر متوافقًا مع التدفق. وبمصطلحات *Team Topologies*، كثيرًا ما تبدأ العلاقة تعاونًا وتستقر في «X كخدمة».

## أنماط ذات صلة

- [خريطة السياقات](../خريطة-السياقات/): حيث يُسجّل دورا المنبع والمصب.
- [السياق المحدود](../السياق-المحدود/): الوحدات التي يصف هذا النمط علاقتها.
- [الممتثل](../الممتثل/): ما يرجع إليه المصب حين لا يستوعبه المنبع.
- [الشراكة](../الشراكة/): اعتماد متبادل بين فريقين، في مقابل الاعتماد أحادي الاتجاه.
- [خدمة المضيف المفتوح](../خدمة-المضيف-المفتوح/): خيار المورّد حين يكون لديه عملاء كثيرون.
- [طبقة مكافحة الفساد](../طبقة-مكافحة-الفساد/): ترجمة في المصب تبقي نموذج المورّد خارج نموذج العميل.
- [العقود الموجهة من المستهلك](../العقود-الموجهة-من-المستهلك/): الآلية الحديثة لاختبارات القبول التي يملكها العميل.
- [اللغة المنشورة](../اللغة-المنشورة/): صيغة تبادل موثقة جيدًا يستطيع مورّد تقديمها لكل عملائه.
- [النواة المشتركة](../النواة-المشتركة/): ملكية مشتركة لنموذج مشترك صغير، بديل حين يكون الاعتماد متبادلًا والمفاهيم متطابقة.

## المراجع وقراءات إضافية

- Eric Evans، *Domain-Driven Design: Tackling Complexity in the Heart of Software*، Addison-Wesley، 2003، الفصل 14، «Maintaining Model Integrity»، قسم «Customer/Supplier Development Teams». <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans، *Domain-Driven Design Reference: Definitions and Pattern Summaries*، Dog Ear Publishing، 2015. <https://www.domainlanguage.com/ddd/reference/>
- Vaughn Vernon، *Implementing Domain-Driven Design*، Addison-Wesley، 2013، الفصل 3، «Context Maps». <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Vlad Khononov، *Learning Domain-Driven Design*، O'Reilly، 2021. يناقش العميل والمورّد مع الممتثل وطبقة مكافحة الفساد وخدمة المضيف المفتوح.
- Ian Robinson، «Consumer-Driven Contracts: A Service Evolution Pattern»، martinfowler.com، 2006. <https://martinfowler.com/articles/consumerDrivenContracts.html>
- Matthew Skelton وManuel Pais، *Team Topologies: Organizing Business and Technology Teams for Fast Flow*، IT Revolution، 2019. <https://teamtopologies.com/book>
- DDD Crew، «Context Mapping»، GitHub. <https://github.com/ddd-crew/context-mapping>
- توثيق Pact. <https://docs.pact.io/>
