---
title: العقود الموجهة من المستهلك
slug: العقود-الموجهة-من-المستهلك
category: microservices
kind: pattern
summary: دع كل مستهلك يذكر، اختباراتٍ قابلة للتنفيذ، ما يحتاجه بالضبط من مزوّد، واجعل المزوّد يتحقق من كل تلك التوقعات في بنائه قبل أن يشحن.
aliases:
  - العقود الموجهة بالمستهلك
  - اختبار العقود الموجهة بالمستهلك
  - Consumer-Driven Contracts
  - Consumer-Driven Contract Testing
  - CDC
tags:
  - testing
  - api-evolution
  - microservices
  - continuous-delivery
  - integration
related:
  - القارئ-المتسامح
  - إصدارات-واجهة-برمجة-التطبيقات
  - العميل-والمورّد
  - بديل-الاختبار-الثابت
  - بديل-الاختبار
  - التسليم-المستمر
  - خدمة-المضيف-المفتوح
  - التوسيع-والتقليص
---
# العقود الموجهة من المستهلك

## ملخص

مع العقود الموجهة بالمستهلك، يدوّن كل مستهلك لخدمة الطلبات التي يجريها وأجزاء الاستجابات التي يعتمد عليها، عقدًا مقروءًا آليًا تنتجه اختباراته. ويشغّل المزوّد عقد كل مستهلك مقابل تنفيذه الحقيقي في خط بنائه. فيعرف المزوّد حينها، قبل أن ينشر، إن كان تغيير يكسر أحدًا، ويكون حرًا في تغيير كل ما لا يستخدمه أي مستهلك.

## أسماء أخرى

اختبار العقود الموجهة بالمستهلك (consumer-driven contract testing)، أو CDC. وفي الأدوات، كثيرًا ما يُسمى ملف العقد المفرد «pact»، نسبة إلى الأداة الأوسع استخدامًا.

## الغرض

إعطاء المزوّد صورة دقيقة قابلة للتنفيذ عن كيفية استخدام مستهلكيه له فعلًا، حتى يستطيع تطوير واجهته بسرعة وأمان دون بيئات اختبار من الطرف إلى الطرف أو إصدارات متزامنة.

## المشكلة

تكشف خدمة المخزون لديك `GET /v2/stock/{sku}`. وتستدعيها خمس خدمات: الدفع، وواجهة المتجر، ولوحة معلومات المستودع، وعمل إعادة الطلب، وتغذية السوق. ويريد فريق المخزون إعادة هيكلة الاستجابة، لأن الحقل المسطح `available` لم يعد منطقيًا الآن وقد انقسم المخزون عبر المستودعات.

أي الحقول يستطيعون تغييرها؟ لا أحد يعرف. يسرد مستند OpenAPI كل حقل ينتجه المزوّد، وهذا لا يقول شيئًا عن أيها يقرؤه المستهلكون. يسأل الفريق في الدردشة. تجيب ثلاثة فرق؛ واثنان مشغولان. يشحنون يوم ثلاثاء، وتبدأ تغذية السوق، التي تبيّن أنها تقرأ `available` و`lastCountedAt` غير الموثق، بنشر مخزون صفري لشريك.

الإصلاح المعتاد بيئة مشتركة من الطرف إلى الطرف تُنشر فيها الخدمات الست معًا وتعمل مقابلها مجموعة اختبارات تكامل. وتلك البيئة بطيئة، ومتقلبة، ومكسورة باستمرار بتغيير نصف منتهٍ لأحد آخر. والاختبارات هناك تخبرك أن شيئًا انكسر، بعد أيام، دون أن تخبرك من أو لماذا. والأسوأ أنها تدفع الفرق للعودة إلى الإصدار معًا، وهو ما انتقلت إلى الخدمات المصغرة للهرب منه.

## السياق والقوى المؤثرة

- **لا يستطيع المزوّد رؤية شيفرة مستهلكيه.** يصف توثيقه ما يقدمه، لا ما يُستخدم.
- **يستخدم المستهلكون مجموعات فرعية مختلفة.** يعتمد كلٌّ منهم على بضعة حقول وبضعة سلوكيات؛ ومعًا يعتمدون على كثير من الواجهة، لكن لا أحد منهم منفردًا.
- **النشر المستقل هو الهدف.** أي شبكة أمان تتطلب نشر كل شيء معًا تقوّضه.
- **الاختبارات من الطرف إلى الطرف مكلفة.** بطيئة التشغيل، وصعبة الإبقاء مستقرة، ورديئة في تحديد موضع العطل.
- **البدائل الوهمية تنجرف.** المستهلك الذي يختبر مقابل بديل مكتوب يدويًا للمزوّد قد ينجح إلى الأبد بينما تحرك المزوّد الحقيقي.
- **تحتاج الفرق محادثة، لا بوابة فقط.** ينبغي أن يبدأ إخفاق العقد نقاشًا بين فريقين مسمّيين، لا أن يحجب إصدارًا بغموض.

## الحل

حوّل توقعات كل مستهلك إلى أداة يختبر الجانبان مقابلها.

1. **يكتب المستهلك اختبارات تفاعل** مقابل بديل للمزوّد. يصف كل اختبار طلبًا، وحالة المزوّد التي يفترضها («للرمز TOOL-0042 12 وحدة»)، والاستجابة الدنيا التي يحتاجها المستهلك. ويمارس تشغيل الاختبارات شيفرة العميل الحقيقية للمستهلك ويسجل التفاعلات ملف عقد.
2. **يُشارك العقد** عبر وسيط أو مستودع، موسومًا بإصدار المستهلك وفرعه.
3. **يتحقق المزوّد من كل عقد** في بنائه: يعيد متحقق تشغيل كل طلب مسجل مقابل المزوّد الحقيقي، بعد وضعه في الحالة المسماة، ويفحص أن الاستجابة تلبي توقعات المستهلك.
4. **يُشترط التحقق للنشر.** قبل أن ينشر أي جانب، يسأل إن كان الإصدار الذي على وشك إصداره متوافقًا مع الإصدارات العاملة أصلًا في البيئة الهدف.

ميّز Ian Robinson، الذي وصف النمط عام 2006، ثلاثة أنواع من العقود. عقد المزوّد هو ما يقدمه المزوّد، كاملًا وموثوقًا. وعقد المستهلك هو الشريحة التي يعتمد عليها مستهلك واحد، وهو ناقص بالتصميم. والعقد الموجه بالمستهلك هو اتحاد كل عقود المستهلكين، الذي يخبر المزوّد بالضبط أي الالتزامات يجب أن يحفظها. وكل ما خارج ذلك الاتحاد يمكن أن يتغير بحرية.

المشاركون:

- **المستهلك**: يملك توقعاته والاختبارات التي تنتجها.
- **المزوّد**: يملك التنفيذ ويشغّل التحقق مقابل كل عقد.
- **العقد**: التفاعلات المسجلة: الطلبات، وحالات المزوّد، ومطابِقات الاستجابة.
- **الوسيط**: يخزّن العقود ونتائج التحقق لكل إصدار، ويجيب عن «هل النشر آمن؟»
- **حالات المزوّد**: خطافات إعداد مسماة تضع بيانات المزوّد في الوضع الذي يفترضه كل تفاعل.

يقترن هذا النمط طبيعيًا بـ[القارئ المتسامح](../القارئ-المتسامح/). يتجاهل القارئ المتسامح ما لا يستخدمه؛ وينشر العقد الموجه بالمستهلك ما يستخدمه. ومعًا يتيحان لمزوّد تغيير كل ما خارج اتحاد عقود المستهلكين بثقة. والعقود الموجهة بالمستهلك مختلفة أيضًا عن الفحوص الموجهة بالمزوّد القائمة على المخططات (التحقق من الاستجابات مقابل مستند OpenAPI)، التي تؤكد أن المزوّد يطابق وصفه لكنها لا تقول شيئًا عما يحتاجه المستهلكون. وهي تكمّل [إصدارات واجهة برمجة التطبيقات](../إصدارات-واجهة-برمجة-التطبيقات/): تخبرك العقود متى يكون تغيير كاسرًا لأحد، والإصدارات طريقة واحدة لشحنه رغم ذلك.

## البنية

```mermaid
sequenceDiagram
    participant CT as Consumer test suite
    participant Stub as Provider stub
    participant B as Contract broker
    participant PV as Provider verifier
    participant P as Real provider
    CT->>Stub: exercise client code
    Stub-->>CT: canned responses
    CT->>B: publish contract (consumer version)
    PV->>B: fetch contracts for relevant consumer versions
    PV->>P: set provider state, replay each request
    P-->>PV: real responses
    PV->>B: publish verification result
    Note over B: can-i-deploy checks the compatibility matrix
```

تعمل اختبارات المستهلك مقابل بديل مولّد من التوقعات التي تعلنها، فيبقى جانب المستهلك سريعًا ومعزولًا. وتصبح التوقعات نفسها العقد. وعلى جانب المزوّد، يسحب المتحقق كل عقد ذي صلة ويعيد تشغيله مقابل الخدمة الحقيقية. ويسجل الوسيط أي إصدارات المستهلكين متوافقة مع أي إصدارات المزوّد، وتستعلم خطوط النشر تلك المصفوفة.

## مثال

يستخدم هذا المثال Pact JS، أشيع تنفيذ لـTypeScript، مع مشغّل الاختبارات المدمج في Node. أولًا عميل المستهلك، مكتوبًا قارئًا متسامحًا لا يقرأ إلا حقلين:

```typescript
// checkout/src/inventory-client.ts
export interface StockLevel {
  sku: string;
  available: number;
}

export class InventoryClient {
  constructor(private readonly baseUrl: string) {}

  async stockFor(sku: string): Promise<StockLevel | null> {
    const response = await fetch(`${this.baseUrl}/v2/stock/${encodeURIComponent(sku)}`, {
      headers: { Accept: "application/json" },
    });
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`inventory returned ${response.status}`);
    const body = (await response.json()) as { sku?: unknown; available?: unknown };
    if (typeof body.sku !== "string" || typeof body.available !== "number") {
      throw new Error("unreadable stock response");
    }
    return { sku: body.sku, available: body.available };
  }
}
```

يعلن اختبار المستهلك التفاعلات ويشغّل العميل الحقيقي مقابل الخادم الوهمي لـPact. وحين تنجح الاختبارات، يكتب Pact ملف العقد.

```typescript
// checkout/test/inventory-client.pact.test.ts
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { PactV3, MatchersV3 } from "@pact-foundation/pact";
import { InventoryClient } from "../src/inventory-client.js";

const { integer, string } = MatchersV3;

const pact = new PactV3({
  consumer: "checkout",
  provider: "inventory",
  dir: path.resolve("pacts"),
});

describe("InventoryClient contract", () => {
  it("reads the available quantity for a stocked SKU", async () => {
    pact
      .given("SKU TOOL-0042 has 12 units available")
      .uponReceiving("a stock request for a stocked SKU")
      .withRequest({ method: "GET", path: "/v2/stock/TOOL-0042", headers: { Accept: "application/json" } })
      .willRespondWith({
        status: 200,
        headers: { "Content-Type": "application/json" },
        body: { sku: string("TOOL-0042"), available: integer(12) }, // only what checkout reads
      });

    await pact.executeTest(async (mockServer) => {
      const stock = await new InventoryClient(mockServer.url).stockFor("TOOL-0042");
      assert.deepEqual(stock, { sku: "TOOL-0042", available: 12 });
    });
  });

  it("treats an unknown SKU as absent", async () => {
    pact
      .given("SKU NOPE-0000 does not exist")
      .uponReceiving("a stock request for an unknown SKU")
      .withRequest({ method: "GET", path: "/v2/stock/NOPE-0000", headers: { Accept: "application/json" } })
      .willRespondWith({ status: 404 });

    await pact.executeTest(async (mockServer) => {
      assert.equal(await new InventoryClient(mockServer.url).stockFor("NOPE-0000"), null);
    });
  });
});
```

المطابِقات مهمة. يقول `integer(12)` «أي عدد صحيح، مثلًا 12»، فيستطيع المزوّد إرجاع 7 دون إخفاق التحقق. ولا يسرد الجسم إلا `sku` و`available`؛ ويجوز للمزوّد إضافة أي حقل آخر، أو إعادة تسميته، أو إزالته دون كسر عقد الدفع.

وعلى جانب المزوّد، يتحقق خط إنتاج فريق المخزون من كل عقد ذي صلة مقابل نسخة عاملة محليًا:

```typescript
// inventory/test/verify-contracts.test.ts
import { it } from "node:test";
import { Verifier } from "@pact-foundation/pact";
import { startServer } from "../src/server.js";
import { testDatabase } from "./support/test-database.js";

it("honors every consumer contract", async () => {
  const server = await startServer({ port: 0, database: testDatabase });
  try {
    await new Verifier({
      provider: "inventory",
      providerBaseUrl: server.url,
      pactBrokerUrl: process.env.PACT_BROKER_BASE_URL,
      pactBrokerToken: process.env.PACT_BROKER_TOKEN,
      providerVersion: process.env.GIT_COMMIT,
      providerVersionBranch: process.env.GIT_BRANCH,
      consumerVersionSelectors: [{ mainBranch: true }, { deployedOrReleased: true }],
      publishVerificationResult: process.env.CI === "true",
      stateHandlers: {
        "SKU TOOL-0042 has 12 units available": async () => {
          await testDatabase.reset();
          await testDatabase.stock.insert({ sku: "TOOL-0042", warehouse: "EU-1", onHand: 12, reserved: 0 });
        },
        "SKU NOPE-0000 does not exist": async () => {
          await testDatabase.reset();
        },
      },
    }).verifyProvider();
  } finally {
    await server.close();
  }
});
```

الآن يستطيع فريق المخزون إعادة هيكلة الاستجابة بثقة. فإن احتفظوا بـ`sku` و`available` (ربما بحساب `available` من التفصيل الجديد لكل مستودع)، ينجح عقد الدفع. ولو نشرت تغذية السوق أيضًا عقدًا، لنبّه التحقق إلى اعتمادها على `lastCountedAt` قبل إصدار الثلاثاء، مسمّيًا الفريق الذي يُتحدث إليه. وقبل كل نشر، يشغّل خطا الإنتاج كلاهما فحص `can-i-deploy` في الوسيط مقابل البيئة الهدف.

## متى تستخدمه

- حين تملك عدة فرق خدمات تستدعي بعضها عبر HTTP أو المراسلة وتنشر باستقلال.
- حين يريد مزوّد تطوير واجهته لكنه لا يعرف أي أجزائها يعتمد عليها المستهلكون.
- حين تكون البيئات المشتركة من الطرف إلى الطرف بطيئة، أو متقلبة، أو عنق زجاجة للإصدارات.
- حين يكون المستهلكون والمزوّدون داخل منظمة واحدة، فيمكن مطالبة المستهلكين بكتابة العقود ونشرها.
- حين تريد بدائل مستهلك لا يمكن أن تنجرف عن المزوّد الحقيقي، لأن المزوّد يتحقق منها.

## متى لا تستخدمه

- حين يكون المزوّد واجهة برمجية عامة بمستهلكين مجهولين أو خارجيين لن ينشروا عقودًا. استخدم قواعد التوافق على جانب المزوّد، و[إصدارات واجهة برمجة التطبيقات](../إصدارات-واجهة-برمجة-التطبيقات/)، وفحوص المخططات بدلًا من ذلك.
- حين يملك فريق واحد الجانبين وينشرهما معًا؛ فاختبارات التكامل العادية أبسط.
- حين يهيمن على التفاعل سلوك معقد ذو حالة (سير عمل طويلة، وتوقيت) تصفه عقود الطلب والاستجابة بشكل رديء.
- حين سيكتب المستهلكون عقودًا ترمّز استجابة المزوّد كلها، فتتحول العقود إلى نسخة هشة من مخطط المزوّد. أصلح تلك العادة أولًا، وإلا ستحجب العقود كل تغيير.
- حين لا توجد إرادة تنظيمية للتصرف بناءً على الإخفاقات. فالعقد المخفق بلا مالك ولا محادثة ضوضاء.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يعرف المزوّد بالضبط أي الحقول والسلوكيات يعتمد عليها المستهلكون | يتطلب أن يكتب كل فريق مستهلك اختبارات عقود ويصونها |
| تُمسك التغييرات الكاسرة في بناء المزوّد، قبل النشر | تحتاج حالات المزوّد شيفرة إعداد وبيانات اختبار دقيقة |
| يزيل معظم الحاجة إلى البيئات المشتركة من الطرف إلى الطرف | تختبر العقود الواجهة، لا سلوك العمل من الطرف إلى الطرف |
| يُتحقق من بدائل المستهلك مقابل المزوّد الحقيقي، فلا تنجرف | العقود المفرطة التحديد تقرن المستهلكين بتفاصيل عرضية |
| يمكّن النشر المستقل بمصفوفة توافق واضحة | يحتاج أدوات وبنية تحتية (وسيط، وبوابات خط إنتاج) |

التوتر المحوري بين الدقة والاقتران. للعقود قيمة لأنها تسجل بدقة ما يحتاجه المستهلكون؛ وتصبح ضارة حين يسجل المستهلكون أكثر مما يحتاجون، وعندها يُقيَّد المزوّد بكل تفصيل من استجابة اليوم. احسم ذلك بالانضباط على جانب المستهلك: لا تؤكد إلا على الحقول التي تقرؤها شيفرتك، واستخدم مطابِقات قائمة على الأنواع بدلًا من القيم الدقيقة، وأبقِ كل تفاعل مركّزًا على سلوك واحد.

## ملاحظات التنفيذ

- **اكتب العقود من شيفرة العميل الحقيقية للمستهلك.** العقود المولّدة بممارسة العميل الفعلي لا تستطيع ادعاء اعتماديات لا تملكها الشيفرة.
- **استخدم المطابِقات، لا القيم الحرفية،** إلا حيث تكون القيمة الدقيقة هي المقصود (تعداد حالة، أو رمز خطأ).
- **سمِّ حالات المزوّد بمصطلحات العمل** وأبقِ إعدادها صغيرًا. إنها أصعب جزء في الصون.
- **تحقق مقابل إصدارات المستهلكين الصحيحة.** افحص العقود من الفرع الرئيسي للمستهلك ومن الإصدارات المنشورة حاليًا، حتى لا تُحجب بفروع مهجورة ولا تكسر ما يعمل.
- **اشترط للنشر، لا للدمج.** تترك معظم الفرق العقد المخفق يحجب النشر إلى الإنتاج مع السماح بالعمل على فروع الميزات.
- **عامل الإخفاقات محادثات.** يسمّي العقد المخفق مستهلكًا. تحدث إلى ذلك الفريق: كثيرًا ما يستطيع المستهلك التوقف عن الاعتماد على الحقل، أو يستطيع المزوّد إبقاءه بتغيير [التوسيع والتقليص](../التوسيع-والتقليص/).
- **العقود ليست اختبارات وظيفية.** تفحص شكل التفاعلات ومعناها، لا أن حساب المخزون صحيح. احتفظ باختبارات المزوّد الخاصة لذلك.
- **المراسلة تعمل أيضًا.** للأحداث، يعلن المستهلك شكل الرسالة الذي يستطيع معالجته، ويتحقق المزوّد من أن شيفرة منتجه تُصدر رسالة متوافقة.

## استخدامات معروفة

- ينفذ Pact، الذي أُنشئ في realestate.com.au وتصونه الآن Pact Foundation، العقود الموجهة بالمستهلك للغات كثيرة، مع Pact Broker الذي يدير العقود وفحص `can-i-deploy`.
- يدعم Spring Cloud Contract العقود الموجهة بالمستهلك لخدمات JVM، مولّدًا اختبارات المزوّد وبدائل المستهلك من تعريفات العقود.
- نما مقال Ian Robinson من عمل المعمارية الموجهة بالخدمات في ThoughtWorks، وتظهر الفكرة في كتاب Sam Newman *Building Microservices* بديلًا موصى به للاختبارات من الطرف إلى الطرف.

## أنماط ذات صلة

- [القارئ المتسامح](../القارئ-المتسامح/): عادة جانب المستهلك التي تُبقي العقود صغيرة؛ وتجعل العقود اعتماديات القارئ المتسامح مرئية.
- [إصدارات واجهة برمجة التطبيقات](../إصدارات-واجهة-برمجة-التطبيقات/): كيف تشحن تغييرًا تكشف العقود أنه كاسر.
- [العميل والمورّد](../العميل-والمورّد/): علاقة الفرق التي تجعلها العقود الموجهة بالمستهلك ملموسة، باحتياجات العميل اللاحق مكتوبةً اختبارات.
- [خدمة المضيف المفتوح](../خدمة-المضيف-المفتوح/): مزوّد مصمم لمستهلكين كثيرين؛ وتخبره العقود أي أجزاء بروتوكوله مستخدمة.
- [بديل الاختبار الثابت](../بديل-الاختبار-الثابت/): يعمل جانب المستهلك مقابل بديل مولّد من توقعاته.
- [بديل الاختبار](../بديل-الاختبار/): العائلة الأوسع؛ واختبار العقود هو ما يُبقي البديل صادقًا.
- [التسليم المستمر](../التسليم-المستمر/): التحقق من العقود إحدى البوابات في خط النشر.
- [التوسيع والتقليص](../التوسيع-والتقليص/): الطريقة المعتادة لتطوير واجهة بعد أن تُظهر العقود من يعتمد على ماذا.

## المراجع وقراءات إضافية

- Ian Robinson، «Consumer-Driven Contracts: A Service Evolution Pattern»، martinfowler.com، 2006. <https://martinfowler.com/articles/consumerDrivenContracts.html>
- Martin Fowler، «ContractTest»، martinfowler.com، 2011. <https://martinfowler.com/bliki/ContractTest.html>
- Pact Foundation، «How Pact works»، توثيق Pact. <https://docs.pact.io/getting_started/how_pact_works>
- Pact Foundation، «Pact Broker»، توثيق Pact. <https://docs.pact.io/pact_broker>
- Pact Foundation، مستودع مصدر Pact JS. <https://github.com/pact-foundation/pact-js>
- Chris Richardson، «Pattern: Consumer-driven contract test»، microservices.io. <https://microservices.io/patterns/testing/service-integration-contract-test.html>
- Toby Clemson، «Testing Strategies in a Microservice Architecture»، martinfowler.com، 2014. <https://martinfowler.com/articles/microservice-testing/>
- Sam Newman، *Building Microservices*، الطبعة الثانية، O'Reilly Media، 2021. <https://www.oreilly.com/library/view/building-microservices-2nd/9781492034018/>
- Robert Daigneau، *Service Design Patterns*، Addison-Wesley، 2011، الذي يفهرس Consumer-Driven Contract بين أنماط تطور الخدمات. <https://www.informit.com/store/service-design-patterns-fundamental-design-solutions-9780321544209>
