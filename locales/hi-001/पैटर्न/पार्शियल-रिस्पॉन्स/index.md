---
title: पार्शियल रिस्पॉन्स
slug: पार्शियल-रिस्पॉन्स
category: api-design
kind: pattern
summary: client को बताने दें कि इसे एक संसाधन के कौन से fields चाहिए, और केवल वही लौटाएँ।
aliases:
  - पार्शियल रिस्पॉन्स
  - आंशिक प्रतिक्रिया
  - फ़ील्ड चयन
  - विरल फ़ील्डसेट
  - फ़ील्ड मास्क
  - इच्छा सूची
  - Partial Response
  - Field Selection
  - Sparse Fieldsets
  - Field Mask
  - Wish List
tags:
  - http
  - rest
  - performance
  - payload-size
related:
  - अनावश्यक-फ़ेचिंग
  - पेजिनेशन
  - बैकएंड्स-फ़ॉर-फ़्रंटएंड्स
  - कंटेंट-फ़िल्टर
  - कंडीशनल-रिक्वेस्ट
  - api-कंपोज़िशन
  - रिसोर्स-ओरिएंटेड-डिज़ाइन
---
# पार्शियल रिस्पॉन्स

## सारांश

एक partial response client को उन fields का नाम देने देता है जो यह चाहता है, उदाहरण के लिए `?fields=id,status,total`, और server केवल उन fields वाला एक प्रतिनिधित्व लौटाता है। यह payloads सिकोड़ता है, उस डेटा के लिए महँगे काम से बचाता है जिसे कोई नहीं पढ़ता, और एक सामान्य-उद्देश्य endpoint को बहुत अलग clients की सेवा करने देता है। लागत एक अधिक जटिल अनुबंध, अधिक cache रूपांतर, और server पर एक parser और projection परत है।

## अन्य नाम

फ़ील्ड चयन (Field Selection), विरल fieldsets (Sparse Fieldsets, JSON:API), Field Mask या Read Mask (Google APIs), `$select` (OData और Microsoft Graph), और इच्छा सूची (Wish List, Zimmermann और सहयोगी, *Patterns for API Design*)। एक क़रीबी रूपांतर मनमानी field सूचियों के बजाय `BASIC` और `FULL` जैसे नामित **views** का एक छोटा सेट देता है।

## उद्देश्य

हर client को एक संसाधन प्रतिनिधित्व का ठीक वह उपसमुच्चय प्राप्त करने दें जिसकी इसे ज़रूरत है, ताकि server कम काम करे, network कम bytes वहन करे, और API हर screen के लिए एक अलग endpoint न उगाए।

## समस्या

एक order प्रबंधन API `GET /v1/orders/{id}` से एक पूर्ण order लौटाता है: header fields, ग्राहक profile, shipping और billing पते, product विवरण के साथ 40 line items, भुगतान authorizations, एक carrier से live खींची shipment tracking, और एक audit इतिहास। पूरा दस्तावेज़ लगभग 60 KB है और बनाने में 180 ms लेता है, अधिकांश carrier lookup में।

तीन clients इसे उपयोग करते हैं। गोदाम picking app को केवल line item SKUs और मात्राएँ चाहिए। ग्राहक का mobile app status और total के साथ orders की एक सूची दिखाता है। एक back-office उपकरण को सब कुछ चाहिए। mobile सूची प्रति screen 20 कॉलें करती है और हर response का 95 प्रतिशत से अधिक फेंक देती है। धीमे networks पर उपयोगकर्ता उस डेटा की प्रतीक्षा करते हैं जिसे वे कभी नहीं देखते, और carrier lookup घंटे में हज़ारों बार किसी के लिए नहीं चलता।

यह interface में डिज़ाइन किया [अनावश्यक फ़ेचिंग](../अनावश्यक-फ़ेचिंग/) है। टीम `/v1/orders/{id}/summary` और `/v1/orders/{id}/picking` जोड़ सकती है, लेकिन तब हर नई screen को एक नया endpoint चाहिए होगा, और endpoints अलग भटकेंगे।

## संदर्भ और प्रभावी कारक

- **clients भिन्न हैं।** एक mobile सूची, एक batch export, और एक admin console को एक ही संसाधन के बहुत अलग टुकड़े चाहिए।
- **bytes और काम दोनों महँगे हैं।** payload आकार धीमे networks को नुक़सान पहुँचाता है; अनुपयोगी fields की गणना (joins, दूरस्थ lookups) server को नुक़सान पहुँचाती है।
- **endpoint प्रसार अनुरक्षणीयता को नुक़सान पहुँचाता है।** प्रति use case एक endpoint दस्तावेज़ीकरण, tests, और असंगतियाँ गुणा करता है।
- **caches कम संख्या में रूपांतर पसंद करते हैं।** हर अलग field सूची एक अलग cache key है।
- **अनुबंध स्थिर रहने चाहिए।** एक field के मौजूद होने पर निर्भर clients को एक पूर्वानुमेय नियम चाहिए कि एक छोड़े या अज्ञात field का क्या मतलब है।
- **authorization प्रति field लागू होता है।** कुछ fields (लागत मूल्य, व्यक्तिगत डेटा) केवल कुछ callers को दृश्य हो सकते हैं, चाहे वे कुछ भी माँगें।

## समाधान

एक field चयन parameter स्वीकार करें और serialize करने से पहले प्रतिनिधित्व को इस पर project करें।

1. **syntax परिभाषित करें।** field पथों की एक comma-अलग सूची, nesting के लिए बिंदुओं या कोष्ठकों के साथ, आम विकल्प है: `fields=id,status,total,customer.name`। Google APIs एक system parameter या header के ज़रिए एक [FieldMask](https://protobuf.dev/reference/protobuf/google.protobuf/) स्वीकार करते हैं; JSON:API `fields[orders]=status,total` उपयोग करता है; OData `$select` उपयोग करता है।
2. **default परिभाषित करें।** जब client कोई चयन नहीं भेजता, पूरा संसाधन या एक दस्तावेज़ित default view लौटाएँ। बाद में उस default को बदलना एक breaking बदलाव है।
3. **चयन सत्यापित करें।** अज्ञात पथों को चुपचाप अनदेखा करने के बजाय एक `400 Bad Request` से अस्वीकार करें, ताकि typos development के दौरान सामने आएँ। कुछ APIs [forward compatibility](https://en.wikipedia.org/wiki/Forward_compatibility) के लिए अज्ञात fields अनदेखा करते हैं; किसी भी तरह, इसे दस्तावेज़ित करें।
4. **हमेशा पहचान शामिल करें।** संसाधन पहचानकर्ता (और आमतौर पर इसका type और संस्करण) लौटाएँ भले ही न माँगा जाए, ताकि clients सहसंबंध और caches अद्यतन कर सकें।
5. **चयन को नीचे धकेलें।** महँगा काम छोड़ने के लिए चयन उपयोग करें: न माँगे fields के लिए tables join न करें, दूरस्थ सर्विसें न बुलाएँ, या fields decrypt न करें।
6. **चयन के बाद authorization लागू करें।** एक माँगा field जिसे caller नहीं देख सकता या तो छोड़ा जाता है या अस्वीकार किया जाता है; यह कभी सिर्फ़ इसलिए नहीं लौटाया जाता क्योंकि किसी ने माँगा।

प्रतिभागी हैं **client**, जो अपनी इच्छा सूची बताता है; **selection parser**, जो parameter को पथों के एक tree में बदलता है; **resource assembler**, जो केवल वे हिस्से बनाता है जो tree माँगता है; और **projector**, जो serialization से पहले परिणाम को tree तक काटता है।

**view** रूपांतर मनमाने पथों को मुट्ठी भर नामित projections (`view=BASIC`, `view=FULL`) से बदलता है। views दस्तावेज़ित, cache, और अनुकूलित करने में आसान हैं, और Google का AIP-157 अब view enumerations को प्राथमिक तंत्र के रूप में सुझाता है, field masks को महीन विकल्प के रूप में। जब आप use cases का अनुमान लगा सकें तो views चुनें, जब नहीं तो field सूचियाँ।

## संरचना

```mermaid
sequenceDiagram
    participant C as Client
    participant H as Handler
    participant SP as Selection parser
    participant A as Resource assembler
    participant X as Carrier service
    C->>H: GET /orders/42?fields=id,status,lines.sku
    H->>SP: parse("id,status,lines.sku")
    SP-->>H: selection tree (validated)
    H->>A: build(order 42, tree)
    Note over A,X: tracking not requested, so no carrier call
    A-->>H: partial order
    H->>H: project onto tree, add id
    H-->>C: 200 {"id":42,"status":"packed","lines":[{"sku":"A-1"}]}
```

handler पहले चयन parse और सत्यापित करता है, इसलिए एक ख़राब पथ जल्दी और सस्ते में विफल होता है। assembler हर महँगे चरण से पहले चयन tree से परामर्श करता है। projector फिर कुछ भी हटाता है जो assembler ने एक दुष्प्रभाव के रूप में उत्पन्न किया, यह गारंटी देते हुए कि response चयन से ठीक मेल खाता है। क्योंकि field सूची URL में है, साझा caches स्वचालित रूप से इस पर key करते हैं।

## उदाहरण

order सर्विस बिंदीदार पथों के साथ `fields` स्वीकार करती है। चयन arrays से होकर लागू होते हैं, इसलिए `lines.sku` का मतलब है “हर line का `sku`”।

```typescript
type Selection = Map<string, Selection>; // empty map = take the whole subtree

class InvalidSelectionError extends Error {}

const ORDER_SCHEMA = {
  id: true,
  status: true,
  placedAt: true,
  total: { amountCents: true, currency: true },
  customer: { id: true, name: true, email: true },
  lines: { sku: true, quantity: true, unitPriceCents: true, description: true },
  tracking: { carrier: true, trackingNumber: true, lastEvent: true },
} as const;

type Schema = { readonly [key: string]: true | Schema };

export function parseFields(raw: string | null, schema: Schema = ORDER_SCHEMA): Selection | undefined {
  if (raw === null || raw.trim() === "") return undefined; // no selection: default view
  const root: Selection = new Map();
  for (const path of raw.split(",").map((p) => p.trim()).filter(Boolean)) {
    let node = root;
    let shape: Schema | true = schema;
    for (const segment of path.split(".")) {
      if (shape === true || !(segment in shape)) {
        throw new InvalidSelectionError(`Unknown field "${path}"`);
      }
      shape = shape[segment];
      if (!node.has(segment)) node.set(segment, new Map());
      node = node.get(segment)!;
    }
  }
  return root;
}

export function project(value: unknown, selection: Selection | undefined): unknown {
  if (selection === undefined || selection.size === 0) return value;
  if (Array.isArray(value)) return value.map((item) => project(item, selection));
  if (value === null || typeof value !== "object") return value;
  const source = value as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const [key, child] of selection) {
    if (key in source) out[key] = project(source[key], child);
  }
  return out;
}

const wants = (selection: Selection | undefined, field: string): boolean =>
  selection === undefined || selection.has(field);
```

handler महँगे हिस्से छोड़ने के लिए `wants` और परिणाम काटने के लिए `project` उपयोग करता है। यह हमेशा `id` जोड़ता है।

```typescript
interface OrderRow { id: string; status: string; placedAt: string; totalCents: number; currency: string; customerId: string }

interface OrderStore {
  findOrder(id: string): Promise<OrderRow | undefined>;
  findLines(orderId: string): Promise<unknown[]>;
  findCustomer(customerId: string): Promise<unknown>;
}
interface CarrierClient { trackingFor(orderId: string): Promise<unknown> }

export async function getOrder(request: Request, store: OrderStore, carrier: CarrierClient): Promise<Response> {
  const url = new URL(request.url);
  const orderId = url.pathname.split("/").pop()!;

  let selection: Selection | undefined;
  try {
    selection = parseFields(url.searchParams.get("fields"));
  } catch (error) {
    if (!(error instanceof InvalidSelectionError)) throw error;
    return Response.json(
      { type: "https://api.example.com/problems/invalid-fields", title: "Invalid field selection", status: 400, detail: error.message },
      { status: 400, headers: { "content-type": "application/problem+json" } },
    );
  }

  const order = await store.findOrder(orderId);
  if (!order) return new Response(null, { status: 404 });

  // Only pay for what was asked for.
  const [lines, customer, tracking] = await Promise.all([
    wants(selection, "lines") ? store.findLines(order.id) : undefined,
    wants(selection, "customer") ? store.findCustomer(order.customerId) : undefined,
    wants(selection, "tracking") ? carrier.trackingFor(order.id) : undefined,
  ]);

  const full = {
    id: order.id,
    status: order.status,
    placedAt: order.placedAt,
    total: { amountCents: order.totalCents, currency: order.currency },
    customer,
    lines,
    tracking,
  };
  const body = { id: order.id, ...(project(full, selection) as object) };
  return Response.json(body, { headers: { "cache-control": "private, max-age=30" } });
}
```

mobile order सूची अब केवल वही माँगती है जो यह दिखाती है:

```typescript
const response = await fetch("https://api.example.com/v1/orders/ord_8812?fields=status,total,placedAt");
const summary = (await response.json()) as {
  id: string;
  status: string;
  placedAt: string;
  total: { amountCents: number; currency: string };
};
```

response 60 KB के बजाय कुछ सौ bytes है, और carrier सर्विस कभी नहीं बुलाई जाती। back-office उपकरण कोई `fields` नहीं भेजता और पहले की तरह पूरा order पाता है, इसलिए मौजूदा clients अप्रभावित हैं।

## कब उपयोग करें

- संसाधन बड़े हैं या उनमें गणना में महँगे हिस्से हैं, और कई clients केवल एक छोटा टुकड़ा उपयोग करते हैं।
- clients विविध हैं (mobile, web, partner integrations) और आप पहले से हर टुकड़े का अनुमान नहीं लगा सकते।
- bandwidth या device बाधाएँ मायने रखती हैं, जैसे mobile networks पर या IoT (Internet of Things) deployments में।
- आप एक ही संसाधन के लिए `/summary` और `/details` जैसे लगभग-duplicate endpoints जोड़ने के लिए ललचाते हैं।
- एक सार्वजनिक API third parties की सेवा करता है जिनकी ज़रूरतें आप नियंत्रित नहीं करते।

## कब उपयोग न करें

- संसाधन छोटे हैं। एक 1 KB दस्तावेज़ को project करना कुछ नहीं बचाता और एक parser, tests, और cache विखंडन जोड़ता है।
- आप हर client को नियंत्रित करते हैं और उद्देश्य-निर्मित responses डिज़ाइन कर सकते हैं, उदाहरण के लिए एक [बैकएंड्स फ़ॉर फ़्रंटएंड्स](../बैकएंड्स-फ़ॉर-फ़्रंटएंड्स/) परत के ज़रिए।
- cache hit दर payload आकार से अधिक मायने रखती है। मनमानी field सूचियाँ कई cache keys उत्पन्न करती हैं; नामित views या बिल्कुल चयन न होना बेहतर cache होता है।
- समस्या बहुत अधिक fields के बजाय बहुत अधिक पंक्तियाँ है। उसके लिए [पेजिनेशन](../पेजिनेशन/) और filtering चाहिए।
- clients को एक कॉल में कई संसाधनों से डेटा चाहिए। एक संसाधन पर field चयन मदद नहीं करेगा; [API कंपोज़िशन](../api-कंपोज़िशन/) या GraphQL जैसी एक query भाषा देखें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| धीमे networks पर छोटे payloads और तेज़ clients | अधिक जटिल अनुबंध: syntax, defaults, अज्ञात-field नियम |
| server न माँगे fields के लिए महँगा काम छोड़ता है | हर अलग चयन एक अलग cache प्रविष्टि है |
| एक endpoint कई use cases की सेवा करता है | हर संयोजन परखना कठिन; bugs दुर्लभ चयनों में छिपते हैं |
| नए clients को नए endpoints की ज़रूरत नहीं | वास्तविक बचत पाने के लिए server को चयन को डेटा पहुँच में धकेलना होगा |
| clients निर्भरताएँ स्पष्ट रूप से घोषित करते हैं, जो विकास में मदद करता है | field-स्तर authorization और दस्तावेज़ीकरण अधिक उलझे होते हैं |

केंद्रीय तनाव लचीलापन बनाम पूर्वानुमेयता है। मनमाना field चयन हर client को एक पूर्ण फिट देता है, लेकिन server को ऐसे संयोजन संभालने होते हैं जिन्हें किसी ने नहीं परखा, caches रूपांतरों से भरते हैं, और बचत केवल तब दिखती है जब चयन डेटा परत तक पहुँचे। नामित views बहुत सरल caching, दस्तावेज़ीकरण, और अनुकूलन के लिए कुछ सटीकता छोड़ते हैं। एक व्यावहारिक मध्य मार्ग आम मामलों के लिए views का एक छोटा सेट है, लंबी पूँछ के लिए एक field सूची के साथ।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **अकेला projection केवल bytes बचाता है।** अगर आप पूरा object बनाते हैं और फिर इसे काटते हैं, तो डेटाबेस और दूरस्थ कॉलें फिर भी चलती हैं। चयन को queries और service कॉलों में धकेलें जहाँ लागत है।
- **projected प्रतिनिधित्व पर ETags की गणना करें।** एक [कंडीशनल रिक्वेस्ट](../कंडीशनल-रिक्वेस्ट/) को उन bytes को सत्यापित करना होगा जो client को वास्तव में मिले; एक ही order के दो चयनों को अलग entity tags चाहिए।
- **caching के लिए चयन को सामान्यीकृत करें।** cache keys बनाने से पहले पथों को क्रमबद्ध और deduplicate करें ताकि `status,id` और `id,status` एक प्रविष्टि साझा करें।
- **चयन को सीमित करें।** nesting गहराई और पथ गिनती सीमित करें ताकि चयन एक denial-of-service वाहक न बन सकें।
- **writes पर भी field चयन उपयोग करें।** Google APIs `PATCH` पर एक update mask उपयोग करते हैं ताकि एक client केवल उन fields को बदले जिनका यह नाम देता है; वह इस पैटर्न का write-पक्ष चचेरा भाई है।
- **चयनों को log करें।** यह जानना कि clients वास्तव में कौन से fields माँगते हैं बताता है कि क्या deprecate करना सुरक्षित है और कौन से views जोड़ने हैं।
- **message filtering से भ्रमित न करें।** enterprise integration से [कंटेंट फ़िल्टर](../कंटेंट-फ़िल्टर/) पैटर्न एक pipeline से बहते संदेशों से डेटा हटाता है; Partial Response अनुरोध समय पर विकल्प client के हाथ में रखता है।

## ज्ञात उपयोग

- गूगल APIs field masks (उदाहरण के लिए `fields` system parameter) और view enumerations के ज़रिए partial responses का समर्थन करते हैं, जैसा AIP-157 में वर्णित है।
- जेसन:एपीआई `fields[TYPE]` query parameter के साथ विरल fieldsets परिभाषित करता है।
- ओडेटा और Microsoft Graph `$select` query विकल्प उपयोग करते हैं।
- स्ट्राइप default रूप से संक्षिप्त objects लौटाता है और clients को `expand[]` parameter से संबंधित objects खींचने देता है, एक पूरक दृष्टिकोण जो response को सिकोड़ने के बजाय अनुरोध पर बढ़ाता है।
- ग्राफ़क्यूएल field चयन को हर query का कोर बनाता है।

## संबंधित पैटर्न

- [अनावश्यक फ़ेचिंग](../अनावश्यक-फ़ेचिंग/): वह anti-pattern जिसे partial responses संबोधित करते हैं।
- [पेजिनेशन](../पेजिनेशन/): items की संख्या सीमित करता है; partial response प्रति item fields सीमित करता है। वे अच्छी तरह मिलते हैं।
- [बैकएंड्स फ़ॉर फ़्रंटएंड्स](../बैकएंड्स-फ़ॉर-फ़्रंटएंड्स/): client को चुनने देने के बजाय server पर प्रति client प्रकार responses अनुकूलित करता है।
- [कंटेंट फ़िल्टर](../कंटेंट-फ़िल्टर/): एक integration pipeline के अंदर संदेशों से अनावश्यक डेटा हटाता है।
- [कंडीशनल रिक्वेस्ट](../कंडीशनल-रिक्वेस्ट/): प्रति projection गणना किए ETags चाहिए।
- [API कंपोज़िशन](../api-कंपोज़िशन/): कई सर्विसों से डेटा जोड़ता है; field चयन composer को बता सकता है कि कौन सी सर्विसें बुलानी हैं।
- [रिसोर्स-ओरिएंटेड डिज़ाइन](../रिसोर्स-ओरिएंटेड-डिज़ाइन/): उन संसाधनों को परिभाषित करता है जिनके fields चुने जा रहे हैं।

## संदर्भ और आगे पढ़ने के लिए

- Google, “AIP-157: Partial responses”, API Improvement Proposals। <https://google.aip.dev/157>
- Google, “AIP-161: Field masks”, API Improvement Proposals। <https://google.aip.dev/161>
- JSON:API, “JSON:API Specification”, sparse fieldsets पर खंड। <https://jsonapi.org/format/>
- Microsoft, “Use query parameters to customize responses”, Microsoft Graph दस्तावेज़ीकरण। <https://learn.microsoft.com/en-us/graph/query-parameters>
- Olaf Zimmermann, Mirko Stocker, Daniel Lübke, Uwe Zdun, और Cesare Pautasso, *Patterns for API Design: Simplifying Integration with Loosely Coupled Message Exchanges*, Addison-Wesley, 2022। Wish List और Wish Template पैटर्नों का वर्णन करती है। <https://www.informit.com/store/patterns-for-api-design-simplifying-integration-with-9780137670109>
- JJ Geewax, *API Design Patterns*, Manning, 2021। field masks के साथ आंशिक retrievals और updates को कवर करती है। <https://www.manning.com/books/api-design-patterns>
- Stripe, “Expanding responses”, Stripe API reference। <https://docs.stripe.com/api/expanding_objects>
- Microsoft, “Extraneous Fetching antipattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/extraneous-fetching/>
- Zalando, “RESTful API and Event Guidelines”। <https://opensource.zalando.com/restful-api-guidelines/>
