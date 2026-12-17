---
title: اتحاد المخططات
slug: اتحاد-المخططات
category: api-design
kind: pattern
summary: دع عدة فرق يملك كلٌّ منها شريحة من مخطط GraphQL واحد، وركّب تلك الشرائح في رسم بياني واحد يقدّمه موجّه للعملاء كأنه واجهة برمجية واحدة.
aliases:
  - اتحاد المخططات
  - اتحاد GraphQL
  - الرسم البياني الاتحادي
  - الرسم البياني الفائق
  - Schema Federation
  - GraphQL Federation
  - Federated Graph
  - Supergraph
tags:
  - graphql
  - microservices
  - api-composition
  - team-autonomy
related:
  - تركيب-واجهات-برمجة-التطبيقات
  - بوابة-واجهة-برمجة-التطبيقات
  - التجميع-في-البوابة
  - واجهات-خلفية-للواجهات-الأمامية
  - التصميم-بأولوية-واجهة-برمجة-التطبيقات
  - السياق-المحدود
  - نموذج-البيانات-القياسي
  - العقود-الموجهة-من-المستهلك
---
# اتحاد المخططات

## ملخص

يقسم اتحاد المخططات مخطط [GraphQL](https://en.wikipedia.org/wiki/GraphQL) واحدًا موجهًا للعملاء إلى رسوم بيانية فرعية، يملك كلًّا منها وينشره الفريق الذي يملك البيانات. وتدمج خطوة تركيب مخططات الرسوم الفرعية في رسم بياني فائق واحد، ويخطط موجّه كل استعلام عميل عبر الرسوم الفرعية القادرة على إجابته. يرى العملاء رسمًا بيانيًا متماسكًا واحدًا؛ وتحتفظ الفرق بخدماتها، ودورات إصدارها، وتعريفات أنواعها.

## أسماء أخرى

اتحاد GraphQL (GraphQL Federation)، والرسم البياني الاتحادي (Federated Graph)، والرسم البياني الفائق (Supergraph). و«Apollo Federation» أشهر مواصفة وتنفيذ، وتوحّد مجموعة عمل Composite Schemas في GraphQL Foundation نسخة محايدة تجاه البائعين.

## الغرض

إعطاء العملاء واجهة برمجية واحدة موحدة فوق خدمات كثيرة مملوكة باستقلال، مع ترك كل فريق خدمة يعرّف ويطوّر جزء المخطط الذي يعرفه أفضل، بما في ذلك الحقول على أنواع تساهم فيها فرق أخرى أيضًا.

## المشكلة

تخيّل متجرًا إلكترونيًا انتقل إلى الخدمات المصغرة. يملك فريق الكتالوج المنتجات، ويملك فريق المخزون مستويات المخزون والمستودعات، ويملك فريق المراجعات التقييمات، ويملك فريق الطلبات السلال والطلبات. وتحتاج صفحة المنتج في تطبيق الهاتف كل ذلك دفعة واحدة: الاسم، والسعر، والمخزون في أقرب مستودع، ومتوسط التقييم، وأحدث ثلاث مراجعات.

كانت الإجابة الأولى خادم GraphQL أمام كل شيء، يملكه فريق «منصة». كل حقل على ذلك الخادم موصول يدويًا باستدعاء REST نازل. وخلال سنة أصبح عنق زجاجة. يريد فريق المراجعات إضافة حقل `helpfulVotes`؛ فيرفع تذكرة لدى فريق المنصة وينتظر دورتين. ويعيد فريق المخزون تسمية مفهوم فتعيد محللات البوابة قيمًا فارغة بصمت. وملف المخطط الواحد فيه 4,000 سطر، تحرره ست فرق، وتجمع طلبات سحبه تعارضات الدمج كما يجمع الثوب الوبر. ولا أحد يستطيع قول من يملك `Product.shippingEstimate`، لأن محلله يستدعي ثلاث خدمات.

البديل الواضح، ترك كل فريق يكشف نقطة GraphQL خاصة، يدفع المشكلة إلى العملاء. يجري التطبيق الآن أربعة طلبات، ويخيط النتائج معًا بمعرّف المنتج، وينكسر كلما غيّر فريق نوعًا تشير إليه الفرق الأخرى.

ما تريده رسم بياني واحد للعملاء وملاك كثيرون خلفه، مع حدود الملكية مرئية في المخطط نفسه.

## السياق والقوى المؤثرة

- **يريد العملاء نقطة واحدة ونظام أنواع واحدًا.** المنتج شيء واحد بالنسبة للتطبيق، حتى لو حملت أربع خدمات أجزاءه.
- **تريد الفرق الاستقلالية.** ينبغي أن يضيف كل فريق حقولًا، ويشحن، ويتراجع دون طلب إذن من فريق مركزي.
- **يجب أن تكون الملكية صريحة.** حين يسيء حقل التصرف في الثانية صباحًا، يحتاج المهندس المناوب معرفة أي خدمة تحلّه.
- **تعبر الأنواع حدود الخدمات.** تشير المراجعات إلى المنتجات؛ وتشير الطلبات إلى المنتجات والعملاء. والتقسيم الساذج إما يكرر تلك الأنواع أو يقرن الخدمات بإحكام.
- **قد يفشل التركيب.** يستطيع فريقان تعريف الحقل نفسه بشكل مختلف. وتريد اكتشاف ذلك في التكامل المستمر، لا في الإنتاج.
- **لتخطيط الاستعلامات كلفة.** تضيف كل قفزة بين الموجّه والرسم الفرعي كمونًا، وينتج المخطط المهمل خططًا كثيرة الحديث.
- **يتفاوت النضج التشغيلي.** يضيف الاتحاد موجّهًا، وسجل مخططات، وفحوص تركيب. وقد لا تملك المنظمات الصغيرة الأشخاص لتشغيلها.

## الحل

عامل المخطط تركيبًا من أجزاء لا ملفًا واحدًا. ينشر كل فريق **رسمًا بيانيًا فرعيًا**: خدمة GraphQL عادية مخططها مشروح بتوجيهات الاتحاد. والفكرة المفتاحية **الكيان**، نوع تستطيع عدة رسوم فرعية المساهمة بحقول فيه، معرّف بمفتاح.

في Apollo Federation 2، يعلّم الرسم الفرعي كيانًا بـ`@key(fields: "sku")`. يعرّف الرسم الفرعي للكتالوج `Product` باسمه وسعره. ويعلن الرسم الفرعي للمخزون أيضًا `Product @key(fields: "sku")` ويضيف `inStock` و`shippingEstimate`. ولا يستورد أي رسم فرعي كود الآخر. وينفذ كل رسم فرعي **محلل مرجع** يعيد، بإعطائه مفتاحًا مثل `{ sku: "SKU-123" }`، تمثيله الخاص لذلك الكيان.

المشاركون:

- **الرسم البياني الفرعي**: خدمة GraphQL يملكها فريق واحد، تكشف أنواعه ومساهماته في الكيانات المشتركة. وتجيب الاستعلام الخاص `_entities`، الذي يأخذ قائمة تمثيلات مفاتيح ويعيد الكائنات المطابقة.
- **الكيان**: نوع بمفتاح تستخدمه الرسوم الفرعية للإشارة إلى الشيء الواقعي نفسه وتوسيعه.
- **التركيب**: خطوة وقت البناء تدمج مخططات الرسوم الفرعية في **مخطط رسم بياني فائق**، متحققة من أنها تتفق (لا أنواع حقول متعارضة، وكل مفتاح قابل للحل، وأنواع القيم المشتركة متطابقة). وتحجب إخفاقات التركيب الإصدار، مثل خطأ مترجم.
- **سجل المخططات**: يخزن كل مخطط رسم فرعي منشور والرسم الفائق الحالي، ويشغّل التركيب وفحوص التغيير الكاسر مقابل حركة العملاء الحقيقية، ويسلّم الموجّه أحدث رسم فائق.
- **الموجّه**: النقطة الوحيدة التي يستدعيها العملاء. يحلل استعلامًا، ويبني **خطة استعلام** تقول أي رسم فرعي يحل أي الحقول وبأي ترتيب، وينفذ الخطة بجلبات متوازية ومتتابعة، ويدمج النتائج.

التركيب هو ما يفصل الاتحاد عن مجرد توكيل الطلبات. لأن الموجّه يعرف، من الرسم الفائق، بالضبط أي رسم فرعي يملك كل حقل، يستطيع تخطيط الاستعلامات دون أي كود لاصق مكتوب يدويًا. وإضافة حقل تغيير لرسم فرعي واحد، منشور عبر السجل؛ ويلتقطه الموجّه دون نشر خاص به.

## البنية

```mermaid
flowchart LR
    Client[Mobile or web client] -->|one GraphQL query| Router
    Registry[(Schema registry)] -->|supergraph schema| Router
    Router -->|fetch 1: product| Catalog[Catalog subgraph]
    Router -->|fetch 2: _entities by sku| Inventory[Inventory subgraph]
    Router -->|fetch 2: _entities by sku| Reviews[Reviews subgraph]
    Catalog -.->|publish subgraph schema| Registry
    Inventory -.->|publish subgraph schema| Registry
    Reviews -.->|publish subgraph schema| Registry
```

ينشر كل رسم فرعي مخططه إلى السجل حين ينشر (الأسهم المنقطة). ويركّب السجل الرسم الفائق، وإن نجح التركيب، يجعله متاحًا للموجّه. ووقت التشغيل يرسل عميل استعلامًا واحدًا إلى الموجّه. يجلب الموجّه المنتج من الرسم الفرعي للكتالوج، ثم، بالتوازي، يرسل مفاتيح المنتج إلى الرسمين الفرعيين للمخزون والمراجعات عبر حقل `_entities` لكلٍّ منهما، ويجمّع استجابة واحدة. ولا يعرف العميل أبدًا أن ثلاث خدمات شاركت.

## مثال

يتشارك رسمان فرعيان الكيان `Product`. يملك الرسم الفرعي للكتالوج بيانات المنتج الأساسية، بما فيها الوزن. ويضيف الرسم الفرعي للمخزون معلومات المخزون وتقدير شحن، ويعلن أنه يحتاج الوزن لحسابه.

```typescript
// catalog-subgraph.ts
import { ApolloServer } from "@apollo/server";
import { startStandaloneServer } from "@apollo/server/standalone";
import { buildSubgraphSchema } from "@apollo/subgraph";
import gql from "graphql-tag";

interface ProductRecord {
  sku: string;
  name: string;
  priceCents: number;
  weightGrams: number;
}

const products = new Map<string, ProductRecord>([
  ["SKU-100", { sku: "SKU-100", name: "Trail Running Shoe", priceCents: 12_900, weightGrams: 640 }],
  ["SKU-200", { sku: "SKU-200", name: "Insulated Bottle", priceCents: 3_400, weightGrams: 410 }],
]);

const typeDefs = gql`
  extend schema
    @link(url: "https://specs.apollo.dev/federation/v2.3", import: ["@key"])

  type Product @key(fields: "sku") {
    sku: ID!
    name: String!
    priceCents: Int!
    weightGrams: Int!
  }

  type Query {
    product(sku: ID!): Product
    featuredProducts: [Product!]!
  }
`;

const resolvers = {
  Query: {
    product: (_: unknown, args: { sku: string }) => products.get(args.sku) ?? null,
    featuredProducts: () => [...products.values()],
  },
  Product: {
    // Called by the router when another subgraph hands us a Product key.
    __resolveReference: (ref: { sku: string }) => products.get(ref.sku) ?? null,
  },
};

const server = new ApolloServer({ schema: buildSubgraphSchema({ typeDefs, resolvers }) });
const { url } = await startStandaloneServer(server, { listen: { port: 4001 } });
console.log(`catalog subgraph ready at ${url}`);
```

لا يستورد الرسم الفرعي للمخزون أبدًا كود الكتالوج. يعلن الكيان نفسه بالمفتاح، ويعلّم `weightGrams` بـ`@external` (مملوك في مكان آخر)، ويستخدم `@requires` حتى يجلب الموجّه الوزن من الكتالوج قبل سؤال المخزون عن التقدير. ويجمّع [DataLoader](https://github.com/graphql/dataloader) عمليات البحث، فتصبح قائمة من 50 منتجًا استعلام مستودع واحدًا، لا 50.

```typescript
// inventory-subgraph.ts
import { ApolloServer } from "@apollo/server";
import { startStandaloneServer } from "@apollo/server/standalone";
import { buildSubgraphSchema } from "@apollo/subgraph";
import DataLoader from "dataloader";
import gql from "graphql-tag";

interface StockLevel {
  sku: string;
  available: number;
  warehouse: string;
}

interface InventoryContext {
  stock: DataLoader<string, StockLevel | null>;
}

// Stand-in for a real warehouse database call that accepts many SKUs at once.
async function loadStockLevels(skus: readonly string[]): Promise<(StockLevel | null)[]> {
  const rows: StockLevel[] = [
    { sku: "SKU-100", available: 12, warehouse: "RNO-1" },
    { sku: "SKU-200", available: 0, warehouse: "CMH-2" },
  ];
  return skus.map((sku) => rows.find((row) => row.sku === sku) ?? null);
}

const typeDefs = gql`
  extend schema
    @link(url: "https://specs.apollo.dev/federation/v2.3", import: ["@key", "@external", "@requires"])

  type Product @key(fields: "sku") {
    sku: ID!
    weightGrams: Int! @external
    inStock: Boolean!
    shippingEstimate: ShippingEstimate! @requires(fields: "weightGrams")
  }

  type ShippingEstimate {
    costCents: Int!
    shipsFrom: String
  }
`;

type ProductRef = { sku: string; weightGrams?: number };

const resolvers = {
  Product: {
    __resolveReference: (ref: ProductRef) => ref,
    inStock: async (product: ProductRef, _: unknown, ctx: InventoryContext) =>
      ((await ctx.stock.load(product.sku))?.available ?? 0) > 0,
    shippingEstimate: async (product: ProductRef, _: unknown, ctx: InventoryContext) => {
      if (product.weightGrams === undefined) {
        throw new Error(`weightGrams missing for ${product.sku}; check @requires`);
      }
      const level = await ctx.stock.load(product.sku);
      const costCents = 499 + Math.ceil(product.weightGrams / 500) * 150;
      return { costCents, shipsFrom: level?.warehouse ?? null };
    },
  },
};

const server = new ApolloServer<InventoryContext>({ schema: buildSubgraphSchema({ typeDefs, resolvers }) });
const { url } = await startStandaloneServer(server, {
  listen: { port: 4002 },
  context: async () => ({ stock: new DataLoader(loadStockLevels) }), // one loader per request
});
console.log(`inventory subgraph ready at ${url}`);
```

في التكامل المستمر، تركّب أداة مثل Rover CLI من Apollo المخططين في `supergraph.graphql` وتُفشل البناء إن اختلفا. وفي الإنتاج تشغّل عادةً ثنائي موجّه مخصصًا مضبوطًا بذلك الملف. ولنشر Node.js صغير تقوم مكتبة البوابة بالمهمة نفسها:

```typescript
// router.ts
import { readFileSync } from "node:fs";
import { ApolloServer } from "@apollo/server";
import { startStandaloneServer } from "@apollo/server/standalone";
import { ApolloGateway } from "@apollo/gateway";

const gateway = new ApolloGateway({
  supergraphSdl: readFileSync(new URL("./supergraph.graphql", import.meta.url), "utf-8"),
});

const server = new ApolloServer({ gateway });
const { url } = await startStandaloneServer(server, { listen: { port: 4000 } });
console.log(`supergraph router ready at ${url}`);
```

يسأل العميل الآن سؤالًا واحدًا:

```graphql
query ProductPage {
  featuredProducts {
    name
    priceCents
    inStock
    shippingEstimate { costCents shipsFrom }
  }
}
```

لخطة الموجّه خطوتان. أولًا يسأل الرسم الفرعي للكتالوج عن `featuredProducts { sku name priceCents weightGrams }`، جالبًا `weightGrams` رغم أن العميل لم يطلبه، لأن `@requires` يقول إن المخزون يحتاجه. ثم يرسل طلب `_entities` واحدًا إلى المخزون بتمثيلات مثل `{ __typename: "Product", sku: "SKU-100", weightGrams: 640 }`، ويدمج الإجابات بالموضع. ولم يكتب أي فريق شيئًا من ذلك التنسيق.

## متى تستخدمه

- تملك عدة فرق أجزاءً مختلفة من البيانات خلف تجربة عميل واحدة، وأصبح فريق GraphQL مركزي طابورًا.
- لنطاقك كيانات، مثل المنتجات، أو العملاء، أو الطلبات، تعيش حقولها طبيعيًا في خدمات مختلفة.
- يستفيد العملاء من رسم بياني منمّط واحد: واجهات أمامية كثيرة، وتكاملات شركاء، أو صفحات منتجات سريعة التغير.
- تشغّل GraphQL أصلًا وتحتاج توسيع ملكيته، لا إنتاجيته.
- أنت مستعد لتشغيل سجل مخططات وتقييد كل نشر لرسم فرعي بفحوص التركيب والتغيير الكاسر.

## متى لا تستخدمه

- يملك فريق واحد الواجهة البرمجية كلها. خادم GraphQL واحد (أو واجهة REST برمجية عادية) أبسط، وأسرع، وأسهل في التصحيح.
- عملاؤك حفنة من الخدمات الداخلية يستدعي بعضها بعضًا مباشرة؛ يحسّن الاتحاد للتجميع على الواجهة الأمامية، لا للاستدعاءات من خدمة إلى خدمة.
- يحتاج كل عميل شكلًا مختلفًا جدًا وإيقاع إصدار خاصًا. يعطي [واجهات خلفية للواجهات الأمامية](../واجهات-خلفية-للواجهات-الأمامية/) كل عميل واجهة برمجية مفصّلة بدلًا من رسم بياني مشترك.
- لا كيانات مشتركة بين الخدمات خلف الرسم البياني. إن لم يعبر شيء الحدود، فـ[بوابة واجهة برمجة التطبيقات](../بوابة-واجهة-برمجة-التطبيقات/) يوجّه المسارات إلى واجهات برمجية منفصلة يكفي.
- لا تستطيع الاستثمار في حوكمة المخططات. دون أعراف تسمية، ومراجعة، وفحوص سجل، ينجرف الرسم البياني الاتحادي إلى فوضى متناقضة أسرع مما يفعل مخطط واحد.
- ميزانيات الكمون ضيقة والاستعلامات تتسلسل روتينيًا عبر عدة رسوم فرعية. تضيف كل قفزة معتمدة رحلة شبكة ذهابًا وإيابًا.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| نقطة واحدة ونظام أنواع واحد لكل عميل | يضيف موجّهًا، وسجلًا، وأدوات تركيب للتشغيل |
| تشحن الفرق تغييرات المخطط باستقلال | لا يزال تصميم الأنواع بين الفرق يحتاج تنسيقًا وحوكمة |
| ملكية كل حقل صريحة في الرسم الفائق | قد تسلسل خطط الاستعلام الجلبات، مضيفةً كمونًا لكل قفزة |
| يلتقط التركيب التعارضات وقت البناء | يمتد التصحيح عبر عدة خدمات؛ ويصبح التتبع الموزع إلزاميًا |
| لا كود تنسيق مكتوب يدويًا في البوابة | تستدعي محللات الكيانات عمليات بحث N+1 ما لم يجمّع كل رسم فرعي |
| العملاء معزولون عن كيفية تقسيم الخدمات | يجب أن يعمل التفويض وحدود المعدل عبر الرسوم الفرعية باتساق |

التوتر المحوري بين استقلالية الفرق وتماسك الرسم البياني. يعطي الاتحاد كل فريق حرية توسيع الأنواع المشتركة، لكن رسمًا بيانيًا توسّعه ست فرق بحرية قد ينتهي بثلاثة مفاهيم مختلفة قليلًا لـ«السعر» وتسمية تتغير من حقل إلى حقل. يحل الاتحاد المشكلة الآلية لجمع المخططات؛ ولا يحل مشكلة التصميم المتمثلة في الاتفاق على ما يعنيه الرسم البياني. عامل الرسم الفائق منتجًا بمراجعة تصميم خاصة، وإرشادات تسمية، وملاك، واستخدم السجل لجعل التغييرات الكاسرة مرئية قبل شحنها. الاستقلالية حقيقية، لكنها تجلس داخل عقد مشترك.

## ملاحظات التنفيذ

- **صمّم الكيانات حول مفاتيح مستقرة.** استخدم معرّفات تملكها كل خدمة مالكة أصلًا، مثل SKU أو رقم طلب. والمفاتيح المركبة تعمل، لكن يجب أن يستطيع كل رسم فرعي حلها برخص.
- **جمّع كل محلل مرجع.** يرسل الموجّه تمثيلات كثيرة في استدعاء `_entities` واحد. حلّها باستعلام مخزن بيانات واحد، كما يفعل DataLoader في المثال.
- **أبقِ `@requires` نادرًا.** ينشئ كل استخدام اعتمادية بين الرسوم الفرعية وخطوة متتابعة في الخطة. وإن احتاج حقل محسوب الكثير من بيانات فريق آخر، فقد ينتمي الحقل إلى الرسم الفرعي لذلك الفريق.
- **افحص مقابل الحركة الحقيقية.** يقارن السجل الجيد مخطط رسم فرعي مقترحًا بالعمليات المنفذة مؤخرًا، فتمر إزالة حقل لا يستعلمه أحد وتفشل إزالة حقل يستخدمه تطبيق iOS. وهذا مكافئ GraphQL لـ[العقود الموجهة من المستهلك](../العقود-الموجهة-من-المستهلك/).
- **تطوّر دون إصدارات.** تتجنب واجهات GraphQL البرمجية عادةً [إصدارات واجهة برمجة التطبيقات](../إصدارات-واجهة-برمجة-التطبيقات/) على مستوى الرابط. أضف الحقول، وعلّم القديمة بـ`@deprecated`، وراقب الاستخدام ينخفض، ثم أزلها. ويدعك `@override` في Federation 2 تنقل حقلًا من رسم فرعي إلى آخر دون تغيير مرئي للعميل.
- **أخفِ الداخليات.** استخدم `@inaccessible` للحقول التي تحتاجها الرسوم الفرعية للتخطيط لكن ينبغي ألا يراها العملاء.
- **مرّر الترويسات والتتبعات.** مرّر سياق المصادقة ومعرّفات التتبع من الموجّه إلى كل رسم فرعي، وانظر في خطط الاستعلام حين يقفز الكمون.
- **اعرف التنويع الأقدم.** تدمج خياطة المخططات المخططات البعيدة في بوابة تملك الكود اللاصق. تعمل، لكن فريق البوابة يصبح عنق الزجاجة الذي كان الاتحاد يهدف لإزالته.

## استخدامات معروفة

- Apollo Federation، مع Apollo GraphOS سجلًا وApollo Router موجّهًا مبنيًا بـRust، هو التنفيذ المرجعي ومصدر التوجيهات المستخدمة هنا.
- نقلت Netflix واجهاتها البرمجية للاستوديو والمستهلكين إلى معمارية GraphQL اتحادية ووصفت الترحيل علنًا في مدونتها التقنية.
- تنفذ بدائل مفتوحة المصدر مواصفة الرسم الفرعي لـApollo Federation، منها Hive Gateway من The Guild وWunderGraph Cosmo.
- توجد مكتبات رسوم فرعية لمعظم حزم الخوادم، منها Netflix DGS لـJava وKotlin، وHot Chocolate لـ.NET، وStrawberry لـPython.

## أنماط ذات صلة

- [تركيب واجهات برمجة التطبيقات](../تركيب-واجهات-برمجة-التطبيقات/): النسخة المكتوبة يدويًا، حيث تستدعي خدمة مركِّبة عدة خدمات وتربط النتائج؛ ويشتق الاتحاد التركيب من المخططات بدلًا من الكود.
- [بوابة واجهة برمجة التطبيقات](../بوابة-واجهة-برمجة-التطبيقات/): نقطة دخول واحدة توجّه، وتصادق، وتخنق؛ وموجّه الاتحاد بوابة متخصصة تخطط الاستعلامات أيضًا.
- [التجميع في البوابة](../التجميع-في-البوابة/): يجمع عدة استدعاءات خلفية في واحد عند البوابة، عادةً لكل نقطة لا لكل حقل.
- [واجهات خلفية للواجهات الأمامية](../واجهات-خلفية-للواجهات-الأمامية/): واجهة برمجية مفصّلة واحدة لكل نوع عميل؛ وكثيرًا ما تكون ملاءمة أفضل حين يختلف العملاء أكثر مما يتشاركون.
- [التصميم بأولوية واجهة برمجة التطبيقات](../التصميم-بأولوية-واجهة-برمجة-التطبيقات/): يعمل الاتحاد أفضل حين تُصمم مخططات الرسوم الفرعية وتُراجع قبل كتابة المحللات.
- [السياق المحدود](../السياق-المحدود/): ينبغي أن تتبع حدود الرسوم الفرعية السياقات المحدودة، حتى يساهم كل فريق بالحقول التي يملكها سياقه.
- [نموذج البيانات القياسي](../نموذج-البيانات-القياسي/): نموذج واحد على مستوى المؤسسة يُملك مركزيًا؛ ويتشارك الاتحاد هوية الكيانات لكنه يدع كل سياق يملك حقوله الخاصة.
- [العقود الموجهة من المستهلك](../العقود-الموجهة-من-المستهلك/): تؤدي فحوص السجل مقابل عمليات العملاء الدور نفسه لرسم بياني اتحادي.

## المراجع وقراءات إضافية

- Apollo Graph Inc.، «Introduction to Apollo Federation»، توثيق Apollo. <https://www.apollographql.com/docs/graphos/schema-design/federated-schemas/federation>
- Apollo Graph Inc.، «Apollo Federation subgraph specification»، توثيق Apollo. <https://www.apollographql.com/docs/graphos/schema-design/federated-schemas/reference/subgraph-spec>
- GraphQL Foundation، *GraphQL Specification*، طبعة أكتوبر 2021. <https://spec.graphql.org/October2021/>
- GraphQL Foundation، مجموعة عمل Composite Schemas، مستودع المواصفة على GitHub. <https://github.com/graphql/composite-schemas-spec>
- Apollo Graph Inc.، *Principled GraphQL*. <https://principledgraphql.com/>
- Marc-André Giroux، *Production Ready GraphQL*، نشر ذاتي، 2020.
- مدونة Netflix التقنية، «How Netflix Scales its API with GraphQL Federation (Part 1)»، 2020.
- Chris Richardson، «Pattern: API Composition»، microservices.io. <https://microservices.io/patterns/data/api-composition.html>
- Sam Newman، *Building Microservices*، الطبعة الثانية، O'Reilly Media، 2021.
- ويكيبيديا، «GraphQL». <https://en.wikipedia.org/wiki/GraphQL>
