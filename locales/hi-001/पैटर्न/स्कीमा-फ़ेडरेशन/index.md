---
title: स्कीमा फ़ेडरेशन
slug: स्कीमा-फ़ेडरेशन
category: api-design
kind: pattern
summary: कई टीमों को एक GraphQL schema के एक-एक टुकड़े का मालिक बनने दें, और उन टुकड़ों को एक अकेले graph में रचें जिसे एक router clients को ऐसे serve करता है जैसे यह एक API हो।
aliases:
  - स्कीमा फ़ेडरेशन
  - स्कीमा संघ
  - ग्राफ़क्यूएल फ़ेडरेशन
  - संघीय ग्राफ़
  - सुपरग्राफ़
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
  - api-कंपोज़िशन
  - api-गेटवे
  - गेटवे-एग्रीगेशन
  - बैकएंड्स-फ़ॉर-फ़्रंटएंड्स
  - api-फ़र्स्ट-डिज़ाइन
  - बाउंडेड-कॉन्टेक्स्ट
  - कैनोनिकल-डेटा-मॉडल
  - कंज़्यूमर-ड्रिवन-कॉन्ट्रैक्ट
---
# स्कीमा फ़ेडरेशन

## सारांश

Schema Federation एक client-सामने [GraphQL](https://en.wikipedia.org/wiki/GraphQL) schema को subgraphs में बाँटता है, हर एक डेटा की मालिक टीम द्वारा स्वामित्व और deploy किया। एक रचना चरण subgraph schemas को एक अकेले supergraph में मिलाता है, और एक router हर client query को उन subgraphs में योजनाबद्ध करता है जो इसका उत्तर दे सकते हैं। clients एक सुसंगत graph देखते हैं; टीमें अपनी सर्विसें, release चक्र, और type परिभाषाएँ रखती हैं।

## अन्य नाम

ग्राफ़क्यूएल फ़ेडरेशन (GraphQL Federation), संघीय graph (Federated Graph), सुपरग्राफ़ (Supergraph)। “Apollo Federation” सबसे प्रसिद्ध विनिर्देश और कार्यान्वयन है, और GraphQL Foundation का Composite Schemas working group एक vendor-तटस्थ संस्करण मानकीकृत कर रहा है।

## उद्देश्य

clients को कई स्वतंत्र रूप से स्वामित्व वाली सर्विसों पर एक अकेला, एकीकृत API दें, जबकि हर सर्विस टीम को schema के उस हिस्से को परिभाषित और विकसित करने दें जिसे वह सबसे अच्छा जानती है, उन types पर fields सहित जिनमें दूसरी टीमें भी योगदान देती हैं।

## समस्या

एक online store की कल्पना करें जो microservices पर चला गया है। catalog टीम products की मालिक है, inventory टीम stock स्तरों और गोदामों की, reviews टीम ratings की, और orders टीम carts और orders की। mobile app के product पृष्ठ को सब कुछ एक साथ चाहिए: नाम, मूल्य, निकटतम गोदाम पर stock, औसत rating, और तीन सबसे हाल के reviews।

पहला उत्तर सब कुछ के सामने एक GraphQL server था, एक “platform” टीम के स्वामित्व में। उस server पर हर field हाथ से एक downstream REST कॉल से जुड़ा है। एक साल के भीतर यह एक अड़चन बन गया है। reviews टीम एक `helpfulVotes` field जोड़ना चाहती है; वे platform टीम के साथ एक ticket दर्ज करते हैं और दो sprints प्रतीक्षा करते हैं। inventory टीम एक अवधारणा का नाम बदलती है और gateway के resolvers चुपचाप nulls लौटाते हैं। अकेली schema file में 4,000 पंक्तियाँ हैं, छह टीमें इसे संपादित करती हैं, और इसके pull requests lint की तरह merge conflicts इकट्ठा करते हैं। कोई नहीं कह सकता कि `Product.shippingEstimate` का मालिक कौन है, क्योंकि इसका resolver तीन सर्विसें बुलाता है।

स्पष्ट विकल्प, हर टीम को अपना GraphQL endpoint उजागर करने देना, समस्या को clients पर धकेलता है। app अब चार अनुरोध करता है, product पहचानकर्ता से परिणामों को सिलता है, और जब भी एक टीम एक type बदलती है जिसका दूसरे संदर्भ देते हैं तो टूटता है।

आप clients के लिए एक graph और इसके पीछे कई मालिक चाहते हैं, स्वामित्व सीमाएँ schema में ही दृश्य हों।

## संदर्भ और प्रभावी कारक

- **clients एक endpoint और एक type सिस्टम चाहते हैं।** app के लिए एक product एक चीज़ है, भले ही चार सर्विसें इसके हिस्से रखती हों।
- **टीमें स्वायत्तता चाहती हैं।** हर टीम को एक केंद्रीय टीम से अनुमति माँगे बिना fields जोड़ने, ship करने, और rollback करने में सक्षम होना चाहिए।
- **स्वामित्व स्पष्ट होना चाहिए।** जब एक field रात 2 बजे ग़लत व्यवहार करता है, on-call engineer को जानना होता है कि कौन सी सर्विस इसे resolve करती है।
- **types सर्विस सीमाएँ पार करते हैं।** reviews products का संदर्भ देते हैं; orders products और ग्राहकों का संदर्भ देते हैं। एक भोला बँटवारा या तो उन types को दोहराता है या सर्विसों को कसकर जोड़ता है।
- **रचना विफल हो सकती है।** दो टीमें एक ही field को अलग तरह से परिभाषित कर सकती हैं। आप इसे production में नहीं, continuous integration में खोजना चाहते हैं।
- **query योजना की एक लागत है।** router और subgraph के बीच हर hop latency जोड़ता है, और एक लापरवाह schema बातूनी योजनाएँ उत्पन्न करता है।
- **परिचालन परिपक्वता भिन्न होती है।** federation एक router, एक schema registry, और रचना जाँचें जोड़ता है। छोटे संगठनों के पास उन्हें चलाने के लिए लोग नहीं हो सकते।

## समाधान

schema को एक file के बजाय हिस्सों की एक रचना मानें। हर टीम एक **subgraph** प्रकाशित करती है: एक सामान्य GraphQL सर्विस जिसका schema federation directives से टिप्पणी किया है। मुख्य विचार **entity** है, एक type जिसमें कई subgraphs fields योगदान दे सकते हैं, एक key द्वारा पहचाना।

Apollo Federation 2 में, एक subgraph एक entity को `@key(fields: "sku")` से चिह्नित करता है। catalog subgraph अपने नाम और मूल्य के साथ `Product` परिभाषित करता है। inventory subgraph भी `Product @key(fields: "sku")` घोषित करता है और `inStock` और `shippingEstimate` जोड़ता है। कोई भी subgraph दूसरे का कोड import नहीं करता। हर subgraph एक **reference resolver** लागू करता है जो, `{ sku: "SKU-123" }` जैसी एक key दिए जाने पर, उस entity का अपना प्रतिनिधित्व लौटाता है।

प्रतिभागी हैं:

- **Subgraph**: एक टीम के स्वामित्व वाली एक GraphQL सर्विस, अपने types और साझा entities में अपने योगदान उजागर करती। यह विशेष `_entities` query का उत्तर देती है, जो key प्रतिनिधित्वों की एक सूची लेती है और मेल खाते objects लौटाती है।
- **Entity**: एक key वाला एक type जिसे subgraphs एक ही वास्तविक-दुनिया चीज़ का संदर्भ देने और विस्तारित करने के लिए उपयोग करते हैं।
- **Composition**: एक build-समय चरण जो subgraph schemas को एक **supergraph schema** में मिलाता है, जाँचते हुए कि वे सहमत हैं (कोई टकराते field types नहीं, हर key resolve योग्य, साझा value types समान)। रचना विफलताएँ release को रोकती हैं, एक compiler त्रुटि की तरह।
- **Schema registry**: हर प्रकाशित subgraph schema और वर्तमान supergraph संग्रहीत करती है, वास्तविक client traffic के विरुद्ध रचना और breaking-change जाँचें चलाती है, और router को नवीनतम supergraph सौंपती है।
- **Router**: वह अकेला endpoint जिसे clients बुलाते हैं। यह एक query parse करता है, एक **query plan** बनाता है जो कहता है कि कौन सा subgraph किन fields को किस क्रम में resolve करता है, समानांतर और क्रमिक fetches के साथ योजना निष्पादित करता है, और परिणाम मिलाता है।

रचना वह है जो federation को केवल अनुरोधों को proxy करने से अलग करती है। क्योंकि router, supergraph से, ठीक जानता है कि कौन सा subgraph हर field का मालिक है, यह बिना किसी हाथ से लिखे glue कोड के queries की योजना बना सकता है। एक field जोड़ना एक subgraph में एक बदलाव है, registry के ज़रिए प्रकाशित; router इसे अपने deploy के बिना उठा लेता है।

## संरचना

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

हर subgraph deploy होने पर अपना schema registry में प्रकाशित करता है (बिंदीदार तीर)। registry supergraph रचती है और, अगर रचना सफल होती है, इसे router को उपलब्ध कराती है। run time पर एक client router को एक query भेजता है। router catalog subgraph से product fetch करता है, फिर, समानांतर में, product keys को उनके `_entities` field के ज़रिए inventory और reviews subgraphs को भेजता है, और एक अकेला response जोड़ता है। client कभी नहीं जानता कि तीन सर्विसें शामिल थीं।

## उदाहरण

दो subgraphs `Product` entity साझा करते हैं। catalog subgraph वज़न सहित मुख्य product डेटा का मालिक है। inventory subgraph stock जानकारी और एक shipping अनुमान जोड़ता है, और घोषित करता है कि इसकी गणना के लिए इसे वज़न चाहिए।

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

inventory subgraph कभी catalog कोड import नहीं करता। यह key द्वारा वही entity घोषित करता है, `weightGrams` को `@external` (कहीं और स्वामित्व) चिह्नित करता है, और `@requires` उपयोग करता है ताकि router inventory से अनुमान माँगने से पहले catalog से वज़न fetch करे। एक [DataLoader](https://github.com/graphql/dataloader) lookups को batch करता है, इसलिए 50 products की एक सूची 50 नहीं, एक गोदाम query बनती है।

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

CI में, Apollo के Rover CLI जैसा एक उपकरण दो schemas को `supergraph.graphql` में रचता है और अगर वे असहमत हों तो build विफल करता है। production में आप आमतौर पर उस file से विन्यस्त एक समर्पित router binary चलाएँगे। एक छोटे Node.js deployment के लिए gateway library वही काम करती है:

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

एक client अब एक प्रश्न पूछता है:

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

router की योजना में दो चरण हैं। पहले यह catalog subgraph से `featuredProducts { sku name priceCents weightGrams }` माँगता है, `weightGrams` fetch करते हुए भले ही client ने इसे नहीं माँगा, क्योंकि `@requires` कहता है कि inventory को इसकी ज़रूरत है। फिर यह `{ __typename: "Product", sku: "SKU-100", weightGrams: 640 }` जैसे प्रतिनिधित्वों के साथ inventory को एक `_entities` अनुरोध भेजता है, और स्थिति द्वारा उत्तर मिलाता है। किसी भी टीम ने उस orchestration में से कुछ नहीं लिखा।

## कब उपयोग करें

- कई टीमें एक client अनुभव के पीछे डेटा के अलग हिस्सों की मालिक हैं, और एक केंद्रीय GraphQL टीम एक queue बन गई है।
- आपके domain में entities हैं, जैसे products, ग्राहक, या orders, जिनके fields स्वाभाविक रूप से अलग सर्विसों में रहते हैं।
- clients एक अकेले typed graph से लाभान्वित होते हैं: कई front ends, partner integrations, या तेज़ी से बदलते product पृष्ठ।
- आप पहले से GraphQL चलाते हैं और इसके स्वामित्व को scale करना है, इसके throughput को नहीं।
- आप एक schema registry चलाने और हर subgraph deploy को रचना और breaking-change जाँचों पर रोकने के लिए तैयार हैं।

## कब उपयोग न करें

- एक टीम पूरे API की मालिक है। एक अकेला GraphQL server (या एक सादा REST API) सरल, तेज़, और debug करने में आसान है।
- आपके clients मुट्ठी भर आंतरिक सर्विसें हैं जो एक-दूसरे को सीधे बुलाती हैं; federation front-end एकत्रीकरण के लिए अनुकूलित है, service-to-service कॉलों के लिए नहीं।
- हर client को एक बहुत अलग आकार और अपनी release लय चाहिए। [बैकएंड्स फ़ॉर फ़्रंटएंड्स](../बैकएंड्स-फ़ॉर-फ़्रंटएंड्स/) एक साझा graph के बजाय हर client को एक अनुकूलित API देता है।
- graph के पीछे की सर्विसों में कोई साझा entities नहीं। अगर कुछ भी सीमाएँ पार नहीं करता, तो अलग APIs पर पथ route करता एक [API गेटवे](../api-गेटवे/) पर्याप्त है।
- आप schema शासन में निवेश नहीं कर सकते। नामकरण परंपराओं, समीक्षा, और registry जाँचों के बिना, एक संघीय graph एक अकेले schema की तुलना में तेज़ी से एक असंगत गड़बड़ी में भटकता है।
- latency बजट तंग हैं और queries नियमित रूप से कई subgraphs से होकर शृंखलाबद्ध होती हैं। हर आश्रित hop एक network round trip जोड़ता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| हर client के लिए एक endpoint और एक type सिस्टम | संचालित करने के लिए एक router, एक registry, और रचना tooling जोड़ता है |
| टीमें स्वतंत्र रूप से schema बदलाव ship करती हैं | cross-team type डिज़ाइन को अभी भी समन्वय और शासन चाहिए |
| supergraph में हर field का स्वामित्व स्पष्ट है | query योजनाएँ fetches को शृंखलाबद्ध कर सकती हैं, प्रति hop latency जोड़ते हुए |
| रचना build समय पर टकराव पकड़ती है | debugging कई सर्विसों में फैलती है; distributed tracing अनिवार्य बनती है |
| gateway में कोई हाथ से लिखा orchestration कोड नहीं | entity resolvers N+1 lookups को आमंत्रित करते हैं जब तक हर subgraph batch न करे |
| clients इससे अछूते हैं कि सर्विसें कैसे बँटी हैं | authorization और दर सीमाओं को subgraphs में सुसंगत रूप से काम करना होगा |

केंद्रीय तनाव टीम स्वायत्तता और graph सुसंगतता के बीच है। federation हर टीम को साझा types विस्तारित करने की स्वतंत्रता देता है, लेकिन एक graph जिसे छह टीमें स्वतंत्र रूप से विस्तारित करती हैं “मूल्य” की तीन थोड़ी अलग धारणाओं और field से field बदलते नामकरण के साथ समाप्त हो सकता है। federation schemas मिलाने की यांत्रिक समस्या हल करता है; यह इस पर सहमत होने की डिज़ाइन समस्या हल नहीं करता कि graph का क्या मतलब है। supergraph को अपनी डिज़ाइन समीक्षा, नामकरण दिशानिर्देशों, और मालिकों के साथ एक product मानें, और ship होने से पहले breaking बदलावों को दृश्य बनाने के लिए registry उपयोग करें। स्वायत्तता वास्तविक है, लेकिन यह एक साझा अनुबंध के अंदर बैठती है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **entities को स्थिर keys के आसपास डिज़ाइन करें।** ऐसे पहचानकर्ता उपयोग करें जो हर स्वामी सर्विस के पास पहले से हों, जैसे एक SKU या एक order संख्या। संयुक्त keys काम करती हैं, लेकिन हर subgraph को उन्हें सस्ते में resolve करने में सक्षम होना चाहिए।
- **हर reference resolver को batch करें।** router एक `_entities` कॉल में कई प्रतिनिधित्व भेजता है। उन्हें एक data-store query से resolve करें, जैसा उदाहरण में DataLoader करता है।
- **`@requires` को दुर्लभ रखें।** हर उपयोग subgraphs के बीच एक निर्भरता और योजना में एक क्रमिक चरण बनाता है। अगर एक गणना किए field को दूसरी टीम का बहुत डेटा चाहिए, तो field शायद उस टीम के subgraph में होना चाहिए।
- **वास्तविक traffic के विरुद्ध जाँचें।** एक अच्छी registry एक प्रस्तावित subgraph schema की तुलना हाल में निष्पादित operations से करती है, इसलिए एक ऐसा field हटाना जिसे कोई query नहीं करता पास होता है और एक हटाना जिसे iOS app उपयोग करता है विफल होता है। यह [कंज़्यूमर-ड्रिवन कॉन्ट्रैक्ट](../कंज़्यूमर-ड्रिवन-कॉन्ट्रैक्ट/) का GraphQL समकक्ष है।
- **संस्करणों के बिना विकसित करें।** GraphQL APIs आमतौर पर URL-स्तर [API वर्ज़निंग](../api-वर्ज़निंग/) से बचते हैं। fields जोड़ें, पुराने को `@deprecated` से चिह्नित करें, उपयोग गिरते देखें, फिर उन्हें हटाएँ। Federation 2 का `@override` आपको एक client-दृश्य बदलाव के बिना एक field को एक subgraph से दूसरे में ले जाने देता है।
- **internals छिपाएँ।** उन fields के लिए `@inaccessible` उपयोग करें जिनकी subgraphs को योजना के लिए ज़रूरत है लेकिन clients को नहीं देखने चाहिए।
- **headers और traces फैलाएँ।** router से हर subgraph तक authentication context और trace पहचानकर्ता आगे भेजें, और latency उछलने पर query योजनाएँ देखें।
- **पुराना रूपांतर जानें।** schema stitching एक gateway पर दूरस्थ schemas मिलाता है जो glue कोड का मालिक है। यह काम करता है, लेकिन gateway टीम वह अड़चन बन जाती है जिसे federation हटाने के लिए था।

## ज्ञात उपयोग

- अपोलो फ़ेडरेशन, registry के रूप में Apollo GraphOS और Rust-आधारित router के रूप में Apollo Router के साथ, संदर्भ कार्यान्वयन और यहाँ उपयोग किए directives का स्रोत है।
- नेटफ़्लिक्स ने अपने studio और उपभोक्ता APIs को एक संघीय GraphQL architecture पर ले गया और अपने technology blog पर सार्वजनिक रूप से migration का वर्णन किया है।
- ओपन-सोर्स विकल्प Apollo Federation subgraph विनिर्देश लागू करते हैं, The Guild के Hive Gateway और WunderGraph Cosmo सहित।
- अधिकांश server stacks के लिए subgraph libraries मौजूद हैं, Java और Kotlin के लिए Netflix DGS, .NET के लिए Hot Chocolate, और Python के लिए Strawberry सहित।

## संबंधित पैटर्न

- [API कंपोज़िशन](../api-कंपोज़िशन/): हाथ से लिखा संस्करण, जहाँ एक composer सर्विस कई सर्विसें बुलाती है और परिणाम जोड़ती है; federation रचना को कोड के बजाय schemas से व्युत्पन्न करता है।
- [API गेटवे](../api-गेटवे/): एक अकेला प्रवेश बिंदु जो route, authenticate, और throttle करता है; एक federation router एक विशेष gateway है जो queries की योजना भी बनाता है।
- [गेटवे एग्रीगेशन](../गेटवे-एग्रीगेशन/): gateway पर कई backend कॉलों को एक में मिलाता है, आमतौर पर प्रति field के बजाय प्रति endpoint।
- [बैकएंड्स फ़ॉर फ़्रंटएंड्स](../बैकएंड्स-फ़ॉर-फ़्रंटएंड्स/): प्रति client प्रकार एक अनुकूलित API; अक्सर एक बेहतर फिट जब clients साझा करने से अधिक भिन्न हों।
- [API-फ़र्स्ट डिज़ाइन](../api-फ़र्स्ट-डिज़ाइन/): federation सबसे अच्छा काम करता है जब subgraph schemas resolvers लिखे जाने से पहले डिज़ाइन और समीक्षित हों।
- [बाउंडेड कॉन्टेक्स्ट](../बाउंडेड-कॉन्टेक्स्ट/): subgraph सीमाओं को bounded contexts का पालन करना चाहिए, ताकि हर टीम उन fields का योगदान दे जिनका उसका context मालिक है।
- [कैनोनिकल डेटा मॉडल](../कैनोनिकल-डेटा-मॉडल/): केंद्रीय रूप से स्वामित्व वाला एक अकेला enterprise-व्यापी मॉडल; federation entity पहचान साझा करता है लेकिन हर context को अपने fields का मालिक बनने देता है।
- [कंज़्यूमर-ड्रिवन कॉन्ट्रैक्ट](../कंज़्यूमर-ड्रिवन-कॉन्ट्रैक्ट/): client operations के विरुद्ध registry जाँचें एक संघीय graph के लिए वही भूमिका निभाती हैं।

## संदर्भ और आगे पढ़ने के लिए

- Apollo Graph Inc., “Introduction to Apollo Federation”, Apollo दस्तावेज़ीकरण। <https://www.apollographql.com/docs/graphos/schema-design/federated-schemas/federation>
- Apollo Graph Inc., “Apollo Federation subgraph specification”, Apollo दस्तावेज़ीकरण। <https://www.apollographql.com/docs/graphos/schema-design/federated-schemas/reference/subgraph-spec>
- GraphQL Foundation, *GraphQL Specification*, अक्टूबर 2021 संस्करण। <https://spec.graphql.org/October2021/>
- GraphQL Foundation, Composite Schemas working group, GitHub पर विनिर्देश repository। <https://github.com/graphql/composite-schemas-spec>
- Apollo Graph Inc., *Principled GraphQL*। <https://principledgraphql.com/>
- Marc-André Giroux, *Production Ready GraphQL*, स्व-प्रकाशित, 2020।
- Netflix Technology Blog, “How Netflix Scales its API with GraphQL Federation (Part 1)”, 2020।
- Chris Richardson, “Pattern: API Composition”, microservices.io। <https://microservices.io/patterns/data/api-composition.html>
- Sam Newman, *Building Microservices*, दूसरा संस्करण, O'Reilly Media, 2021।
- Wikipedia, “GraphQL”। <https://en.wikipedia.org/wiki/GraphQL>
