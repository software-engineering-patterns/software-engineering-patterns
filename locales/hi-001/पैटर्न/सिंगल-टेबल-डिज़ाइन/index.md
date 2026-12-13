---
title: सिंगल-टेबल डिज़ाइन
slug: सिंगल-टेबल-डिज़ाइन
category: data
kind: pattern
summary: एक NoSQL table में कई entity प्रकार संग्रहीत करें, सामान्य, overloaded keys के साथ जो ऐसे आकार में हों कि हर access पैटर्न एक अकेली query हो।
aliases:
  - सिंगल-टेबल डिज़ाइन
  - एकल-तालिका डिज़ाइन
  - सिंगल-टेबल मॉडलिंग
  - ओवरलोडेड टेबल
  - Single-Table Design
  - Single-Table Modeling
  - Overloaded Table
tags:
  - nosql
  - dynamodb
  - key-value-store
  - schema-design
related:
  - डीनॉर्मलाइज़ेशन
  - सिंगल-टेबल-इनहेरिटेंस
  - एडजेसेंसी-लिस्ट
  - इंडेक्स-टेबल
  - की-रेंज-पार्टिशन
  - मटीरियलाइज़्ड-व्यू
  - पॉलीग्लॉट-पर्सिस्टेंस
  - डेटाबेस-पर-सर्विस
---
# सिंगल-टेबल डिज़ाइन

## सारांश

single-table design एक सर्विस के हर entity प्रकार (ग्राहक, ऑर्डर, ऑर्डर पंक्तियाँ) को एक wide-column या key-value table में रखता है, और पंक्तियों को `PK` और `SK` जैसे सामान्य key गुण देता है जिनके मान entity प्रकार और उसके संबंधों को encode करते हैं। साथ पढ़े जाने वाले items एक partition key साझा करते हैं, इसलिए एक अकेली query एक ग्राहक और उनके नवीनतम ऑर्डर लौटाती है, पहले से “जुड़े हुए”। आप keys को access पैटर्नों से डिज़ाइन करते हैं, entities से नहीं, जो relational मॉडलिंग का उल्टा है।

## अन्य नाम

सिंगल-टेबल मॉडलिंग (single-table modeling), ओवरलोडेड टेबल (overloaded table), ओवरलोडेड keys। इसे [सिंगल टेबल इनहेरिटेंस](../सिंगल-टेबल-इनहेरिटेंस/) से न मिलाएँ, वह object-relational mapping पैटर्न जो एक class पदानुक्रम को एक relational table में संग्रहीत करता है। नाम समान हैं; समस्याएँ असंबंधित।

## उद्देश्य

एक सर्विस के हर ज्ञात read पथ की सेवा joins रहित एक क्षैतिज रूप से विभाजित भंडार के एक अनुरोध से करें, संबंधित items को साझा partition keys के अधीन सह-स्थित करके और क्रमबद्धता को समग्र sort keys में encode करके।

## समस्या

आप एक ऑनलाइन स्टोर की ऑर्डर सर्विस को PostgreSQL से Amazon DynamoDB में ले जा रहे हैं, एक [NoSQL](https://en.wikipedia.org/wiki/NoSQL) डेटाबेस जो हर item की partition key को भंडारण nodes पर hash करके स्केल होता है। relational schema में तीन tables थीं (customers, orders, order_items) और ग्राहक पृष्ठ दो joins के साथ एक query चलाता था।

पहला port उस schema को दर्पण करता है: तीन DynamoDB tables। अब ग्राहक पृष्ठ को Customers पर एक `GetItem`, ग्राहक द्वारा Orders पर एक `Query`, और फिर दिखाए हर ऑर्डर के लिए OrderItems पर एक `BatchGetItem` चाहिए। वह तीन क्रमिक round trips है, हर एक अलग से billed, हर एक अपनी latency पूँछ के साथ। पृष्ठ की p99 latency दोगुनी होती है। बदतर, तीनों tables को संगत रखने का कोई transaction-मुक्त तरीक़ा नहीं, और “अपने items के बिना ऑर्डर” एक स्थिति बन जाती है जिसे उपयोगकर्ता वास्तव में देख सकता है।

DynamoDB में डिज़ाइन से कोई join operator नहीं: joins partitions में पूर्वानुमेय रूप से स्केल नहीं होते, और किसी भी पैमाने पर पूर्वानुमेय latency उत्पाद का पूरा वादा है। अगर आप एक round trip चाहते हैं, तो डेटा को वैसे संग्रहीत करना होगा जैसे वह पढ़ा जाता है।

## संदर्भ और प्रभावी कारक

- **डिज़ाइन से कोई joins नहीं।** भंडार key lookups, एक partition के भीतर range queries, और द्वितीयक indexes देता है। कुछ और एक scan है।
- **round trips latency और पैसे की लागत लेते हैं।** हर अनुरोध का network ओवरहेड है और प्रति read या write क्षमता इकाई billed है।
- **access पैटर्न अधिकतर ज्ञात हैं।** एक लेनदेन संबंधी सर्विस के पास आमतौर पर queries की एक छोटी, स्थिर सूची होती है: ग्राहक पाएँ, एक ग्राहक के ऑर्डर नवीनतम पहले सूचीबद्ध करें, एक ऑर्डर उसके items के साथ पाएँ, status द्वारा ऑर्डर खोजें।
- **partitions की throughput सीमाएँ हैं।** keys को भार फैलाना होगा; एक key जिसमें हर कोई लिखता है एक गर्म partition बनती है।
- **item संग्रह स्थानीयता की इकाई हैं।** एक partition key साझा करने वाले items साथ संग्रहीत होते हैं, sort key द्वारा क्रमबद्ध, और एक `Query` में पढ़े जा सकते हैं।
- **लचीलापन बाद में महँगा है।** एक नया access पैटर्न जिसका keys समर्थन नहीं करतीं एक backfill या एक नए index की माँग कर सकता है।

## समाधान

हर access पैटर्न को उसके इनपुट और उसके अपेक्षित परिणाम आकार के साथ सूचीबद्ध करके शुरू करें। फिर एक table डिज़ाइन करें जिसकी keys उन सभी का उत्तर दें।

- **सामान्य key नाम।** table की keys को `PK` और `SK` (और पहले global secondary index के लिए `GSI1PK`, `GSI1SK`) कहा जाता है, क्योंकि हर entity प्रकार उनमें अलग चीज़ें रखता है।
- **prefixed key मान।** मान entity प्रकार ले जाते हैं: `CUSTOMER#c-42`, `ORDER#o-981`। यह अलग प्रकारों को टकराने से रोकता है और items को स्व-वर्णनात्मक बनाता है।
- **one-to-many के लिए item संग्रह।** एक ग्राहक और उनके ऑर्डर `PK = CUSTOMER#c-42` साझा करते हैं। उस key पर एक `Query` दोनों को एक अनुरोध में लौटाती है।
- **क्रम और छानने के लिए sort keys।** ऑर्डर `SK = #ORDER#2026-12-01T10:15:00Z#o-981` उपयोग करते हैं, इसलिए संग्रह समय द्वारा क्रमबद्ध है और एक `begins_with` या range शर्त एक खिड़की चुनती है।
- **उलटे या overloaded द्वितीयक indexes।** एक global secondary index (GSI) उन्हीं items को अलग गुणों द्वारा फिर से विभाजित करता है, एक दूसरा access पथ देता हुआ, उदाहरण के लिए “ऑर्डर id द्वारा उसके items के साथ ऑर्डर”।
- **दोहराए गुण।** जहाँ एक read को एक संबंधित entity से एक मान चाहिए, उसे कॉपी करें, जैसे किसी भी जान-बूझकर [डीनॉर्मलाइज़ेशन](../डीनॉर्मलाइज़ेशन/) में।
- **किनारों पर transactions।** बहु-item writes जिन्हें साथ सफल होना चाहिए, जैसे एक ऑर्डर और उसकी पंक्तियाँ, भंडार की लेनदेन संबंधी write API उपयोग करते हैं।

प्रतिभागी हैं अपनी सामान्य keys के साथ **table**, **entity mappers** जो domain objects को items में और वापस अनुवाद करते हैं, **access-पैटर्न फ़ंक्शन** (प्रति ज्ञात query एक), और **द्वितीयक indexes** जो उन पैटर्नों की सेवा करते हैं जिनकी primary key नहीं कर सकती।

## संरचना

```mermaid
flowchart LR
    subgraph P1["Partition CUSTOMER#c-42"]
        C["SK CUSTOMER#c-42<br/>Customer profile"]
        O1["SK #ORDER#2026-12-01...#o-981<br/>Order"]
        O2["SK #ORDER#2026-11-14...#o-950<br/>Order"]
    end
    subgraph P2["Partition ORDER#o-981"]
        I1["SK ITEM#SKU-1<br/>Order line"]
        I2["SK ITEM#SKU-7<br/>Order line"]
    end
    O1 -. "GSI1PK ORDER#o-981" .-> P2
```

ग्राहक partition profile और उसके ऑर्डर रखता है। क्योंकि `#` अक्षरों से पहले क्रमबद्ध होता है, एक अवरोही query पहले profile और फिर नवीनतम से सबसे पुराने तक ऑर्डर लौटाती है, इसलिए “ग्राहक पृष्ठ” एक सीमा के साथ एक अकेली `Query` है। ऑर्डर पंक्तियाँ ऑर्डर id द्वारा keyed अपने partition में रहती हैं। ऑर्डर item `GSI1PK = ORDER#o-981` भी ले जाता है, और उसकी पंक्तियाँ भी, इसलिए GSI पर एक query एक ऑर्डर को उसकी सभी पंक्तियों के साथ लौटाती है।

## उदाहरण

यह repository JavaScript v3 document client के लिए AWS SDK उपयोग करती है। हर access पैटर्न एक method है, और हर method एक अनुरोध है।

```typescript
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  QueryCommand,
  TransactWriteCommand,
} from "@aws-sdk/lib-dynamodb";

export interface Customer { customerId: string; name: string; email: string }
export interface OrderLine { sku: string; quantity: number; unitPriceCents: number }
export interface Order {
  orderId: string;
  customerId: string;
  createdAt: string; // ISO 8601, sorts chronologically as a string
  status: "placed" | "shipped" | "delivered";
  totalCents: number;
}

const TABLE = process.env.ORDERS_TABLE ?? "orders";

const keys = {
  customer: (id: string) => ({ PK: `CUSTOMER#${id}`, SK: `CUSTOMER#${id}` }),
  email: (email: string) => ({ PK: `EMAIL#${email.toLowerCase()}`, SK: "EMAIL" }),
  order: (o: Pick<Order, "customerId" | "createdAt" | "orderId">) => ({
    PK: `CUSTOMER#${o.customerId}`,
    SK: `#ORDER#${o.createdAt}#${o.orderId}`,
    GSI1PK: `ORDER#${o.orderId}`,
    GSI1SK: `ORDER#${o.orderId}`,
  }),
  line: (orderId: string, sku: string) => ({
    PK: `ORDER#${orderId}`,
    SK: `ITEM#${sku}`,
    GSI1PK: `ORDER#${orderId}`,
    GSI1SK: `ITEM#${sku}`,
  }),
};

export class OrderStore {
  private readonly db: DynamoDBDocumentClient;

  constructor(client = new DynamoDBClient({})) {
    this.db = DynamoDBDocumentClient.from(client);
  }

  // Access pattern 1: register a customer with a unique email.
  async createCustomer(c: Customer): Promise<void> {
    await this.db.send(new TransactWriteCommand({
      TransactItems: [
        { Put: { TableName: TABLE, Item: { ...keys.customer(c.customerId), Type: "Customer", ...c },
                 ConditionExpression: "attribute_not_exists(PK)" } },
        { Put: { TableName: TABLE, Item: { ...keys.email(c.email), Type: "EmailClaim", customerId: c.customerId },
                 ConditionExpression: "attribute_not_exists(PK)" } },
      ],
    }));
  }

  // Access pattern 2: place an order and its lines atomically.
  async placeOrder(order: Order, lines: OrderLine[]): Promise<void> {
    if (lines.length > 98) throw new Error("Order too large for a single transaction");
    await this.db.send(new TransactWriteCommand({
      TransactItems: [
        { ConditionCheck: { TableName: TABLE, Key: keys.customer(order.customerId),
                            ConditionExpression: "attribute_exists(PK)" } },
        { Put: { TableName: TABLE, Item: { ...keys.order(order), Type: "Order", ...order } } },
        ...lines.map((l) => ({
          Put: { TableName: TABLE, Item: { ...keys.line(order.orderId, l.sku), Type: "OrderLine", ...l } },
        })),
      ],
    }));
  }

  // Access pattern 3: customer page, profile plus the latest orders, one request.
  async customerWithRecentOrders(customerId: string, limit = 10): Promise<{ customer?: Customer; orders: Order[] }> {
    const { Items = [] } = await this.db.send(new QueryCommand({
      TableName: TABLE,
      KeyConditionExpression: "PK = :pk",
      ExpressionAttributeValues: { ":pk": `CUSTOMER#${customerId}` },
      ScanIndexForward: false, // CUSTOMER# sorts after #ORDER#, so the profile comes first
      Limit: limit + 1,
    }));
    const customer = Items.find((i) => i.Type === "Customer") as Customer | undefined;
    const orders = Items.filter((i) => i.Type === "Order") as Order[];
    return { customer, orders };
  }

  // Access pattern 4: an order with all its lines, via the inverted index.
  async orderWithLines(orderId: string): Promise<{ order?: Order; lines: OrderLine[] }> {
    const { Items = [] } = await this.db.send(new QueryCommand({
      TableName: TABLE,
      IndexName: "GSI1",
      KeyConditionExpression: "GSI1PK = :pk",
      ExpressionAttributeValues: { ":pk": `ORDER#${orderId}` },
    }));
    return {
      order: Items.find((i) => i.Type === "Order") as Order | undefined,
      lines: Items.filter((i) => i.Type === "OrderLine") as OrderLine[],
    };
  }
}
```

और उपयोग में, एक checkout handler और एक ग्राहक पृष्ठ से:

```typescript
const store = new OrderStore();

await store.createCustomer({ customerId: "c-42", name: "Ada Park", email: "ada@example.com" });

await store.placeOrder(
  { orderId: "o-981", customerId: "c-42", createdAt: new Date().toISOString(), status: "placed", totalCents: 5_998 },
  [{ sku: "SKU-1", quantity: 2, unitPriceCents: 2_999 }],
);

const page = await store.customerWithRecentOrders("c-42");
console.log(page.customer?.name, page.orders.map((o) => o.orderId));

const detail = await store.orderWithLines("o-981");
console.log(detail.order?.status, detail.lines.length);
```

ध्यान दें कि `Type` गुण, key layout नहीं, mapper को बताता है कि हर item क्या है, इसलिए एक पाठक को कभी keys parse नहीं करनी पड़तीं। email दावा item एक गैर-key गुण पर विशिष्टता लागू करने की एक सामान्य चाल है। आकार guard इसलिए मौजूद है क्योंकि DynamoDB transactions इसमें सीमित हैं कि वे कितने items छू सकते हैं (लेखन के समय 100); बड़े ऑर्डरों को एक अलग write रणनीति चाहिए।

## कब उपयोग करें

- आपने पैमाने पर पूर्वानुमेय latency के लिए एक विभाजित key-value या wide-column भंडार (DynamoDB, Cassandra-शैली भंडार, एक साझा container के साथ Azure Cosmos DB) चुना है।
- सर्विस के access पैटर्न ज्ञात, कम, और स्थिर हैं, जैसा अधिकांश लेनदेन संबंधी microservices में।
- पृष्ठों या API कॉलों को एक साथ कई संबंधित entity प्रकार चाहिए और latency मायने रखती है।
- आप बहु-entity transactions चाहते हैं, जो कुछ भंडारों पर केवल एक table के भीतर उपलब्ध हैं।
- परिचालन सरलता मायने रखती है: एक table का मतलब क्षमता settings, backups, alarms, और streams का एक समूह।

## कब उपयोग न करें

- access पैटर्न अभी खोजे जा रहे हैं, जैसे एक प्रारंभिक उत्पाद या एक analytics कार्यभार में। एक relational डेटाबेस या ad hoc queries वाला एक भंडार आपको दर्दनाक backfills से बचाएगा।
- विश्लेषकों को डेटा खोजना है। overloaded keys और मिश्रित item प्रकार SQL-on-export उपकरणों के प्रति शत्रुतापूर्ण हैं; इसके बजाय [चेंज डेटा कैप्चर](../चेंज-डेटा-कैप्चर/) के ज़रिए एक warehouse भरें।
- अलग entity प्रकारों की throughput, retention, या backup आवश्यकताएँ बेतहाशा भिन्न हैं। अलग tables आपको हर एक को tune करने देती हैं।
- आपकी टीम भंडार में नई है। कुछ अतिरिक्त round trips के साथ कई सरल tables सीखने में आसान हैं, और कई टीमें उन्हें पर्याप्त पाती हैं, विशेष रूप से GraphQL resolvers के साथ जो वैसे भी प्रति प्रकार लाते हैं।
- आपको वास्तव में मनमाने आयामों में joins और aggregations चाहिए। [पॉलीग्लॉट पर्सिस्टेंस](../पॉलीग्लॉट-पर्सिस्टेंस/) के अनुसार, सही उपकरण उपयोग करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| हर access पैटर्न एक अनुरोध है, पूर्वानुमेय latency के साथ | schema अपारदर्शी है: key मान ऐसा अर्थ encode करते हैं जो कोड में रहता है |
| कोई application-पक्ष joins नहीं; कम round trips और कम लागत | नए access पैटर्नों को नए indexes या एक पूर्ण backfill चाहिए हो सकता है |
| संबंधित items एक transaction में लिखे जा सकते हैं | अग्रिम, अनुशासित access-पैटर्न विश्लेषण चाहिए |
| प्रावधान, निगरानी, backup, और stream के लिए एक table | मिश्रित item प्रकार exports, analytics, और ad hoc debugging को जटिल बनाते हैं |
| query planner आश्चर्यों के बिना क्षैतिज रूप से स्केल होता है | ख़राब key विकल्प गर्म partitions बनाते हैं जिन्हें कोई क्षमता setting ठीक नहीं करती |

केंद्रीय तनाव आज की queries के लिए tuned प्रदर्शन और कल के लिए लचीलेपन के बीच है। एक relational schema domain को मॉडल करता है और query planner को नए प्रश्नों के अनुकूल होने देता है; एक single-table design प्रश्नों को मॉडल करता है और उत्तरों को सस्ता बनाता है, लेकिन हर नया प्रश्न एक डिज़ाइन बदलाव है। दृष्टिकोण तब सफल होता है जब प्रश्नों की सूची छोटी और स्थिर हो, और जब नहीं होती तो यह एक कर बन जाता है। Alex DeBrie, जिन्होंने दृष्टिकोण को लोकप्रिय बनाने में बहुत कुछ किया, स्पष्ट हैं कि कई tables कई टीमों के लिए एक उचित विकल्प बनी रहती हैं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **पहले access-पैटर्न table लिखें।** हर पैटर्न के लिए entity, इनपुट, key शर्त, index, और कोई filter सूचीबद्ध करें। कोड लिखने से पहले इसकी समीक्षा करें।
- **keys को सामान्य और डेटा को स्पष्ट रखें।** `customerId`, `createdAt`, और `Type` को भी साधारण गुणों के रूप में संग्रहीत करें, ताकि आप एक migration के दौरान keys फिर से बना सकें।
- **sort keys में क्रमबद्ध होने योग्य मान उपयोग करें।** ISO 8601 timestamps और [ULIDs](https://github.com/ulid/spec) समय क्रम में शब्दकोशीय रूप से क्रमबद्ध होते हैं; सादे integers pad किए बिना नहीं।
- **गर्म partitions से सावधान रहें।** `STATUS#placed` जैसी एक partition key हर नए ऑर्डर को एक key पर केंद्रित करती है। इसे shard करें (`STATUS#placed#3`) या एक अलग index डिज़ाइन चुनें; अंतर्निहित लाभ-हानि के लिए [की-रेंज पार्टिशन](../की-रेंज-पार्टिशन/) देखें।
- **विरल indexes एक सुविधा हैं।** केवल GSI key गुणों वाले items index में दिखते हैं, इसलिए केवल खुले ऑर्डरों पर `GSI2PK` सेट करना एक सस्ता “खुले ऑर्डर” index देता है।
- **migrations को backfills के रूप में नियोजित करें।** एक पैटर्न जोड़ने का आमतौर पर मतलब एक script लिखना है जो table को scan करती है और नए key गुण जोड़ती है, फिर reads को स्विच करना, [एक्सपैंड और कॉन्ट्रैक्ट](../एक्सपैंड-और-कॉन्ट्रैक्ट/) की शैली में।
- **वास्तविक engine के विरुद्ध परखें।** DynamoDB Local या एक container emulator key-शर्त और सीमा ग़लतियाँ पकड़ता है जिन्हें mocks छिपाते हैं।
- **adjacency lists स्वाभाविक रूप से फिट होती हैं।** many-to-many संबंधों को दोनों दिशाओं में edge items के रूप में मॉडल किया जाता है, relational [एडजेसेंसी लिस्ट](../एडजेसेंसी-लिस्ट/) का एक NoSQL संबंधी।

## ज्ञात उपयोग

- अमेज़न का DynamoDB developer guide इस दृष्टिकोण पर बने overloaded global secondary indexes और adjacency list डिज़ाइनों का दस्तावेज़ीकरण करता है।
- एलेक्स DeBrie की *The DynamoDB Book* single-table design के इर्द-गिर्द बनी है और कई पूर्ण डेटा मॉडलों से गुज़रती है।
- रिक Houlihan की उन्नत DynamoDB डिज़ाइन पैटर्नों पर AWS re:Invent वार्ताओं ने single-table मॉडलिंग को एक व्यापक दर्शक वर्ग के सामने प्रस्तुत किया।
- इलेक्ट्रोडीबी और DynamoDB Toolbox जैसी libraries बड़े पैमाने पर single-table डिज़ाइनों के लिए entity mapping और समग्र keys प्रबंधित करने के लिए मौजूद हैं।

## संबंधित पैटर्न

- [डीनॉर्मलाइज़ेशन](../डीनॉर्मलाइज़ेशन/): डेटा को वैसे संग्रहीत करने की सामान्य चाल जैसे वह पढ़ा जाता है; single-table design इसे key layout पर लागू करता है।
- [सिंगल टेबल इनहेरिटेंस](../सिंगल-टेबल-इनहेरिटेंस/): relational tables में class पदानुक्रमों के लिए एक समान नाम वाला लेकिन असंबंधित ORM पैटर्न।
- [इंडेक्स टेबल](../इंडेक्स-टेबल/): हाथ से बना द्वितीयक index जिसे GSIs स्वचालित करते हैं।
- [की-रेंज पार्टिशन](../की-रेंज-पार्टिशन/): भंडार डेटा को key द्वारा कैसे विभाजित करते हैं, जो गर्म-partition जोखिम को नियंत्रित करता है।
- [मटीरियलाइज़्ड व्यू](../मटीरियलाइज़्ड-व्यू/): read-आकार के डेटा को पहले से गणना करने का एक वैकल्पिक तरीक़ा, अक्सर table से streams द्वारा भरा।
- [एडजेसेंसी लिस्ट](../एडजेसेंसी-लिस्ट/): graphs की DynamoDB की adjacency list मॉडलिंग का relational पूर्वज।
- [पॉलीग्लॉट पर्सिस्टेंस](../पॉलीग्लॉट-पर्सिस्टेंस/): लचीली queries के लिए एक single-table परिचालन भंडार को एक warehouse या search engine के साथ जोड़ता है।
- [डेटाबेस पर सर्विस](../डेटाबेस-पर-सर्विस/): प्रति सर्विस एक table उस सीमा को खींचने का एक सामान्य तरीक़ा है।

## संदर्भ और आगे पढ़ने के लिए

- Alex DeBrie, *The DynamoDB Book*, स्व-प्रकाशित, 2020। <https://www.dynamodbbook.com/>
- Alex DeBrie, “The What, Why, and When of Single-Table Design with DynamoDB”। <https://www.alexdebrie.com/posts/dynamodb-single-table/>
- Amazon Web Services, “Best practices for designing and architecting with DynamoDB”, Amazon DynamoDB Developer Guide। <https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/best-practices.html>
- Amazon Web Services, “Best practices for managing many-to-many relationships in DynamoDB tables” (adjacency list डिज़ाइन पैटर्न), Amazon DynamoDB Developer Guide। <https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/bp-adjacency-graphs.html>
- Rick Houlihan, “Amazon DynamoDB Deep Dive: Advanced Design Patterns for DynamoDB” (DAT401), AWS re:Invent 2018।
- Mostafa Elhemali et al., “Amazon DynamoDB: A Scalable, Predictably Performant, and Fully Managed NoSQL Database Service”, USENIX Annual Technical Conference, 2022। <https://www.usenix.org/conference/atc22/presentation/elhemali>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017, डेटा मॉडलों और partitioning पर अध्याय 2 और 6।
- Wikipedia, “Amazon DynamoDB”। <https://en.wikipedia.org/wiki/Amazon_DynamoDB>
