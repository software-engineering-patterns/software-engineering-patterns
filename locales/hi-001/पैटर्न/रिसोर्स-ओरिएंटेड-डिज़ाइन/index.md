---
title: रिसोर्स-ओरिएंटेड डिज़ाइन
slug: रिसोर्स-ओरिएंटेड-डिज़ाइन
category: api-design
kind: pattern
summary: एक API को bespoke procedures की बढ़ती सूची के बजाय, मानक methods के एक छोटे, एकसमान सेट द्वारा संचालित नामित संसाधनों के एक पदानुक्रम के रूप में मॉडल करें।
aliases:
  - रिसोर्स-ओरिएंटेड डिज़ाइन
  - संसाधन-उन्मुख डिज़ाइन
  - संसाधन-उन्मुख आर्किटेक्चर
  - आरओए
  - संसाधन-आधारित एपीआई डिज़ाइन
  - Resource-Oriented Design
  - Resource-Oriented Architecture
  - ROA
  - Resource-based API design
tags:
  - rest
  - http
  - api
  - naming
related:
  - hateoas
  - पेजिनेशन
  - लंबे-समय-तक-चलने-वाला-ऑपरेशन
  - api-वर्ज़निंग
  - कंडीशनल-रिक्वेस्ट
  - पार्शियल-रिस्पॉन्स
  - रिमोट-प्रोसीजर-इनवोकेशन
  - api-फ़र्स्ट-डिज़ाइन
---
# रिसोर्स-ओरिएंटेड डिज़ाइन

## सारांश

resource-oriented design एक API को संज्ञाओं (संसाधनों) के एक सेट के रूप में मॉडल करता है जो एक पदानुक्रम में व्यवस्थित हैं, हर एक का एक स्थिर नाम, और उन पर मानक methods के एक छोटे, एकसमान सेट के ज़रिए कार्य करता है: get, list, create, update, और delete। जो व्यवहार उन methods में फिट नहीं होता वह एक संसाधन पर एक सावधानी से नामित custom method बनता है। परिणाम एक ऐसा API है जिसे clients एक बार सीख सकते हैं और फिर अनुमान लगा सकते हैं, क्योंकि हर संसाधन उसी तरह व्यवहार करता है।

## अन्य नाम

संसाधन-उन्मुख आर्किटेक्चर (Resource-Oriented Architecture, ROA), वह नाम जो Leonard Richardson और Sam Ruby ने *RESTful Web Services* में इसे दिया। कई टीमें बस “resource-based” या “RESTful” डिज़ाइन कहती हैं, हालाँकि संसाधन अभिविन्यास के लिए REST की हर बाधा ज़रूरी नहीं।

## उद्देश्य

हर महत्वपूर्ण domain अवधारणा को एक स्थिर, संबोधित करने योग्य नाम दें, और इस पर operations को एकसमान बनाएँ, ताकि API की सतह use cases की संख्या के बजाय अवधारणाओं की संख्या के साथ बढ़े।

## समस्या

एक order प्रबंधन API की कल्पना करें जो एक समय में एक endpoint बढ़ा। पहली release में `POST /createOrder` और `POST /getOrderById` थे। mobile टीम को `POST /getOrdersForCustomer` चाहिए था, फिर `POST /getRecentOrdersForCustomerWithItems`। fulfillment ने `POST /markOrderShipped` और `POST /updateOrderAddress` माँगा। support को `POST /cancelOrderAndRefund` चाहिए था, जिसे कोई सुरक्षित रूप से दो बार नहीं बुला सकता था। दो वर्षों के बाद API में 140 operations हैं, और हर एक का अपना अनुरोध आकार, अपनी त्रुटि परंपराएँ, और अपना विचार है कि एक order पहचानकर्ता कैसा दिखता है।

हर नए client को पूरी सूची पढ़नी होती है। caches मदद नहीं कर सकते क्योंकि हर कॉल एक `POST` है। gateways “reads retry होते हैं, writes नहीं” जैसी नीतियाँ लागू नहीं कर सकते क्योंकि HTTP method कुछ नहीं कहता। authorization नियम प्रति endpoint लिखे जाते हैं, इसलिए `getRecentOrdersForCustomerWithItems` चुपचाप एक tenant जाँच छोड़ देता है जो `getOrderById` में है। कोई भी कोड को grep किए बिना “आप एक order के साथ क्या-क्या कर सकते हैं?” का उत्तर नहीं दे सकता।

यह [remote procedure call](https://en.wikipedia.org/wiki/Remote_procedure_call) शैली को इसके स्वाभाविक अंत तक ले जाना है। हर operation अलग-थलग समझ में आता था; योग बिना आकार का एक API है।

## संदर्भ और प्रभावी कारक

- **clients servers से अधिक हैं।** API में हर अनियमितता की क़ीमत हर client टीम, हर भाषा में, हमेशा के लिए चुकाती है।
- **use cases आते रहते हैं।** अगर हर नए use case का मतलब एक नया operation है, तो सतह बिना सीमा बढ़ती है।
- **domain की एक स्वाभाविक संरचना है।** stores के orders हैं, orders के line items हैं। उपयोगकर्ता पहले से उन संज्ञाओं में सोचते हैं।
- **infrastructure HTTP semantics समझता है।** caches, proxies, gateways, और retry libraries `GET`, `PUT`, और `DELETE` को `POST` से अलग मानते हैं, लेकिन केवल तब जब आप उन्हें इच्छित रूप से उपयोग करें।
- **कुछ operations डेटा अद्यतन नहीं हैं।** “इस order को रद्द करें” या “यह invoice भेजें” ऐसा व्यावसायिक अर्थ वहन करते हैं जो एक सादा field अद्यतन छिपाता है।
- **नाम कार्यान्वयनों से अधिक जीते हैं।** डेटाबेस keys या सर्विस सीमाएँ लीक करने वाले पहचानकर्ता उनके बदलने पर टूटते हैं।

## समाधान

पहले संज्ञाएँ डिज़ाइन करें, फिर क्रियाओं की एक स्थिर शब्दावली को उन पर कार्य करने दें।

1. **संसाधनों की पहचान करें।** एक संसाधन कोई भी चीज़ है जो अपना नाम रखने के लिए पर्याप्त महत्वपूर्ण है: एक store, एक order, एक line item, एक shipment। उन्हें collections में समूहित करें और एक पदानुक्रम में व्यवस्थित करें जो स्वामित्व को दर्शाता है, उदाहरण के लिए `stores/{store}/orders/{order}`।
2. **हर संसाधन को एक स्थिर नाम दें।** Google के API Improvement Proposals इसे resource name कहते हैं: बारी-बारी से collection पहचानकर्ताओं और संसाधन IDs से बना एक सापेक्ष [Uniform Resource Identifier](https://en.wikipedia.org/wiki/Uniform_Resource_Identifier) पथ। नाम हर अनुरोध, response, log पंक्ति, और अनुमति जाँच में संसाधन की पहचान है।
3. **मानक methods लागू करें।** Get, List, Create, Update, और Delete HTTP `GET`, एक collection पर `GET`, `POST`, `PATCH`, और `DELETE` पर map होते हैं। हर संसाधन में उनके एकसमान अनुरोध और response आकार हैं, जो बात है: एक बार एक client orders list कर सकता है, यह shipments list कर सकता है।
4. **custom methods संयम से उपयोग करें।** जब एक operation का अर्थ एक field अद्यतन से परे हो (cancel, archive, move), तो इसे संसाधन पर एक custom method के रूप में उजागर करें, परंपरागत रूप से `POST /v1/stores/berlin/orders/o-123:cancel`। custom methods बच निकलने का रास्ता हैं, default नहीं।
5. **प्रतिनिधित्वों को सुसंगत रखें।** वही संसाधन Get, List, Create, और Update से वही आकार लौटाता है, `createTime` और `etag` जैसे केवल-output fields सहित।

प्रतिभागी हैं:

- **Resource**: एक नाम, एक schema, और एक जीवनचक्र वाली एक domain अवधारणा।
- **Collection**: एक प्रकार के संसाधनों का एक नामित सेट, List और Create का लक्ष्य।
- **Resource name**: स्थिर, पदानुक्रमित पहचानकर्ता।
- **Standard methods**: एकसमान operations जिनका हर संसाधन समर्थन करता है जहाँ वे समझ में आते हैं।
- **Custom methods**: उस व्यवहार के लिए नामित, संसाधन-scoped operations जिसे मानक methods व्यक्त नहीं कर सकते।

यह Roy Fielding द्वारा वर्णित [REST](https://en.wikipedia.org/wiki/REST) architectural शैली के क़रीब है, लेकिन यह संकरा है। resource-oriented design मॉडलिंग और नामकरण के बारे में है। hypermedia-संचालित navigation, वह बाधा जो REST ऊपर जोड़ता है, एक अलग निर्णय है जो [HATEOAS](../hateoas/) में कवर है।

## संरचना

```mermaid
flowchart TD
    Client["API client"] -->|"GET, POST, PATCH, DELETE"| API["Resource API"]
    API --> Stores["stores (collection)"]
    Stores --> Store["stores/berlin"]
    Store --> Orders["stores/berlin/orders (collection)"]
    Orders --> Order["stores/berlin/orders/o-123"]
    Order --> Items[".../orders/o-123/lineItems (collection)"]
    Order -.->|"POST ...:cancel"| Cancel["custom method: cancel"]
```

client कभी “एक operation” नहीं बुलाता; यह नाम से एक संसाधन को संबोधित करता है और एक method लागू करता है। collections पदानुक्रम के हर स्तर पर बैठते हैं, इसलिए List और Create हमेशा एक collection को लक्षित करते हैं और Get, Update, और Delete हमेशा एक अकेले संसाधन को। बिंदीदार किनारा एक custom method है: अभी भी संसाधन नाम के ज़रिए संबोधित, अभी भी एक `POST`, लेकिन एक क्रिया के साथ जो व्यावसायिक अर्थ वहन करती है। क्योंकि आकार नियमित है, एक gateway केवल पथ और method से authorization scopes, दर सीमाएँ, और audit प्रविष्टियाँ व्युत्पन्न कर सकता है।

## उदाहरण

domain एक multi-store retailer है। orders stores से संबंधित हैं, और API पाँच मानक methods और एक `cancel` custom method उजागर करता है। handler web-मानक `Request` और `Response` types उपयोग करता है, इसलिए यह किसी भी आधुनिक JavaScript runtime पर चलता है।

```typescript
type OrderState = "DRAFT" | "SUBMITTED" | "SHIPPED" | "CANCELED";

interface LineItem {
  sku: string;
  quantity: number;
  unitPriceCents: number;
}

interface Order {
  name: string; // "stores/{store}/orders/{order}", output only
  customer: string; // "customers/{customer}"
  lineItems: LineItem[];
  state: OrderState; // changed only through methods, never patched directly
  createTime: string; // output only
  updateTime: string; // output only
  etag: string; // output only
}

interface OrderStore {
  get(name: string): Promise<Order | undefined>;
  list(parent: string, pageSize: number, pageToken?: string): Promise<{ orders: Order[]; nextPageToken: string }>;
  insert(order: Order): Promise<Order>;
  replace(order: Order, expectedEtag: string): Promise<Order>;
  remove(name: string): Promise<boolean>;
}

const ORDER_NAME = /^stores\/([a-z0-9-]{1,63})\/orders\/([a-z0-9-]{1,63})$/;
const STORE_NAME = /^stores\/([a-z0-9-]{1,63})$/;
const MUTABLE_FIELDS = new Set(["customer", "lineItems"]);

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function notFound(name: string): Response {
  return json(404, { error: { code: 404, status: "NOT_FOUND", message: `${name} not found` } });
}

export function createOrdersApi(store: OrderStore, newId: () => string, now: () => Date = () => new Date()) {
  return async function handle(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname.replace(/^\/v1\//, "");
    const [resourcePath, customMethod] = path.split(":");

    // Custom method: POST /v1/stores/{store}/orders/{order}:cancel
    if (customMethod === "cancel" && request.method === "POST" && ORDER_NAME.test(resourcePath)) {
      const order = await store.get(resourcePath);
      if (!order) return notFound(resourcePath);
      if (order.state === "SHIPPED") {
        return json(409, { error: { code: 409, status: "FAILED_PRECONDITION", message: "Shipped orders cannot be canceled" } });
      }
      if (order.state === "CANCELED") return json(200, order); // safe to call twice
      const canceled = { ...order, state: "CANCELED" as const, updateTime: now().toISOString() };
      return json(200, await store.replace(canceled, order.etag));
    }
    if (customMethod !== undefined) return json(404, { error: { code: 404, status: "NOT_FOUND", message: "Unknown method" } });

    // Collection: stores/{store}/orders
    if (resourcePath.endsWith("/orders") && STORE_NAME.test(resourcePath.slice(0, -"/orders".length))) {
      const parent = resourcePath.slice(0, -"/orders".length);
      if (request.method === "GET") {
        const pageSize = Math.min(Number(url.searchParams.get("pageSize") ?? 50) || 50, 200);
        const pageToken = url.searchParams.get("pageToken") ?? undefined;
        return json(200, await store.list(parent, pageSize, pageToken));
      }
      if (request.method === "POST") {
        const input = (await request.json()) as Pick<Order, "customer" | "lineItems">;
        const timestamp = now().toISOString();
        const created = await store.insert({
          name: `${parent}/orders/${newId()}`,
          customer: input.customer,
          lineItems: input.lineItems,
          state: "DRAFT",
          createTime: timestamp,
          updateTime: timestamp,
          etag: "",
        });
        return json(201, created);
      }
      return json(405, { error: { code: 405, status: "METHOD_NOT_ALLOWED", message: request.method } });
    }

    // Single resource: stores/{store}/orders/{order}
    if (!ORDER_NAME.test(resourcePath)) return notFound(resourcePath);
    const existing = await store.get(resourcePath);

    switch (request.method) {
      case "GET":
        return existing ? json(200, existing) : notFound(resourcePath);
      case "PATCH": {
        if (!existing) return notFound(resourcePath);
        const patch = (await request.json()) as Partial<Order>;
        const mask = (url.searchParams.get("updateMask") ?? "").split(",").filter(Boolean);
        const rejected = mask.filter((field) => !MUTABLE_FIELDS.has(field));
        if (mask.length === 0 || rejected.length > 0) {
          return json(400, { error: { code: 400, status: "INVALID_ARGUMENT", message: `Cannot update: ${rejected.join(", ") || "empty mask"}` } });
        }
        const updated: Order = { ...existing, updateTime: now().toISOString() };
        if (mask.includes("customer") && patch.customer) updated.customer = patch.customer;
        if (mask.includes("lineItems") && patch.lineItems) updated.lineItems = patch.lineItems;
        return json(200, await store.replace(updated, request.headers.get("if-match") ?? existing.etag));
      }
      case "DELETE":
        return (await store.remove(resourcePath)) ? new Response(null, { status: 204 }) : notFound(resourcePath);
      default:
        return json(405, { error: { code: 405, status: "METHOD_NOT_ALLOWED", message: request.method } });
    }
  };
}
```

एक client एक नियमित सतह देखता है और हर संसाधन प्रकार के लिए एक सामान्य helper लिख सकता है:

```typescript
const api = "https://retail.example.com/v1";

async function getResource<T>(name: string): Promise<T> {
  const response = await fetch(`${api}/${name}`);
  if (!response.ok) throw new Error(`GET ${name} failed with ${response.status}`);
  return (await response.json()) as T;
}

const order = await getResource<Order>("stores/berlin/orders/o-123");

await fetch(`${api}/${order.name}?updateMask=lineItems`, {
  method: "PATCH",
  headers: { "content-type": "application/json", "if-match": order.etag },
  body: JSON.stringify({ lineItems: [...order.lineItems, { sku: "MUG-01", quantity: 2, unitPriceCents: 1200 }] }),
});

await fetch(`${api}/${order.name}:cancel`, { method: "POST" });
```

तीन विकल्प ध्यान देने योग्य हैं। `state` field update mask की अनुमत सूची में नहीं है, इसलिए रद्द करने का एकमात्र तरीक़ा `cancel` method है, जो shipped orders के बारे में व्यावसायिक नियम लागू करता है। `name` field हर जगह पहचानकर्ता है, इसलिए client कभी अलग ID fields से URLs नहीं जोड़ता। और list method पहले से `pageSize` और `pageToken` स्वीकार करता है, क्योंकि हर collection अंततः बढ़ता है; [पेजिनेशन](../पेजिनेशन/) देखें।

## कब उपयोग करें

- आप एक सार्वजनिक या cross-team API डिज़ाइन कर रहे हैं जिसे कई clients वर्षों तक उपभोग करेंगे।
- domain में जीवनचक्र वाली स्पष्ट संज्ञाएँ हैं: खाते, orders, दस्तावेज़, devices, jobs।
- आप चाहते हैं कि सामान्य tooling (client generators, gateways, policy engines, audit logs) केवल पथ और method से पूरे API में काम करे।
- आप चाहते हैं कि HTTP caches, सशर्त अनुरोध, और idempotent methods के सुरक्षित retries विशेष मामलों के बिना काम करें।
- कई टीमें endpoints योगदान करती हैं और आपको एक साझा डिज़ाइन शब्दावली चाहिए जो उन्हें सुसंगत रखे।

## कब उपयोग न करें

- अंतःक्रिया मूल रूप से बिना स्थायी state की एक गणना है, जैसे “इस पाठ का अनुवाद करें” या “इस image को score करें”। एक नकली संसाधन गढ़ने से एक अकेला RPC-शैली method अधिक ईमानदार है।
- आपको एक streaming, द्विदिशात्मक protocol चाहिए जैसे एक game server या सहयोगी editor; संदेश-उन्मुख डिज़ाइन बेहतर फिट होते हैं।
- API एक टीम के स्वामित्व वाली, एक साथ deploy की दो सर्विसों के बीच एक निजी, बातूनी कड़ी है। उत्पन्न stubs वाला एक RPC framework सरल हो सकता है, और [रिमोट प्रोसीजर इनवोकेशन](../रिमोट-प्रोसीजर-इनवोकेशन/) उस शैली का वर्णन करता है।
- clients को एक round trip में डेटा के गहरे nested graphs fetch करने हैं और आप दोनों सिरे नियंत्रित करते हैं; एक query भाषा कई संसाधन reads से बेहतर सेवा दे सकती है।
- “संसाधन” बस डेटाबेस tables को प्रतिबिंबित करेंगे। संसाधन डिज़ाइन को domain का पालन करना चाहिए, schema का नहीं, और अगर आप अभी domain अवधारणाओं को नाम नहीं दे सकते, तो प्रतीक्षा करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| छोटी, पूर्वानुमेय सतह: एक संसाधन सीखें, सब जानें | कुछ operations CRUD (create, read, update, delete) में निचोड़े जाने पर ज़बरदस्ती लगते हैं |
| HTTP infrastructure (caches, proxies, retries) डिज़ाइन के अनुसार काम करता है | संबंधित डेटा fetch करने में अतिरिक्त सुविधाओं के बिना कई round trips लग सकते हैं |
| स्थिर नाम अनुमतियों, logging, और auditing को एकसमान बनाते हैं | पदानुक्रम चुनना एक-तरफ़ा दरवाज़ा है; बाद में एक संसाधन खिसकाना नाम तोड़ता है |
| domain अवधारणाओं के साथ scale करता है, use cases के साथ नहीं | शुरुआती मॉडलिंग प्रयास और डिज़ाइन समीक्षा चाहिए |
| सामान्य client libraries और tooling संभव बनते हैं | custom methods वापस रेंग सकते हैं और RPC फैलाव फिर से ला सकते हैं |

केंद्रीय तनाव एकरूपता और अभिव्यंजकता के बीच है। मानक methods API को पूर्वानुमेय बनाते हैं, लेकिन एक domain क्रियाओं से भरा है, और “loan स्वीकृत करें” को `PATCH {status: APPROVED}` में मजबूर करना नियम छिपाता है और अमान्य संक्रमणों को आमंत्रित करता है। विश्वसनीय समाधान है व्यावसायिक नियमों वाले state संक्रमणों को custom methods के पीछे रखना (या action को स्वयं एक संसाधन के रूप में मॉडल करना, जैसे एक `approvals` collection), और बाक़ी सब के लिए मानक methods उपयोग करना। अगर मोटे तौर पर पाँच में से एक से अधिक method custom हैं, तो और क्रियाएँ जोड़ने के बजाय संसाधन मॉडल पर फिर से विचार करें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **संसाधनों को बहुवचन collection IDs और lowerCamelCase fields से नाम दें।** एक परंपरा चुनें और इसे एक linter से लागू करें; Google AIP linter इसे स्वचालित रूप से करने का एक उदाहरण है।
- **पदानुक्रम को उथला रखें।** दो या तीन स्तर सामान्य हैं। गहरी nesting नामों को लंबा और खिसकाना कष्टदायक बनाती है। कई संभावित मालिकों वाला एक संसाधन आमतौर पर एक संदर्भ field के साथ शीर्ष स्तर पर होता है।
- **नामों को उनके दस्तावेज़ित पैटर्न से परे clients के लिए अपारदर्शी बनाएँ।** clients को `name` संग्रहीत और पास करना चाहिए, इससे डेटाबेस keys parse नहीं करनी चाहिए।
- **केवल-output fields अलग करें।** `createTime`, `etag`, और `state` पर writes को अनदेखा या अस्वीकार करें, और दस्तावेज़ित करें कि कौन सा कौन है।
- **अद्यतनों के लिए field masks या JSON Merge Patch उपयोग करें।** पूरे संसाधन को बदलने वाला एक `PUT` उन fields को हटाता है जिनके बारे में पुराने clients नहीं जानते।
- **optimistic concurrency का समर्थन करें।** एक `etag` लौटाएँ और writes पर `If-Match` का सम्मान करें; [कंडीशनल रिक्वेस्ट](../कंडीशनल-रिक्वेस्ट/) देखें।
- **लंबे चलने वाले काम को भी एक संसाधन के रूप में लौटाएँ।** जब Create या एक custom method मिनट लेता है, तो एक operation संसाधन लौटाएँ; [लंबे समय तक चलने वाला ऑपरेशन](../लंबे-समय-तक-चलने-वाला-ऑपरेशन/) देखें।
- **आकार परखें, केवल व्यवहार नहीं।** contract tests जो assert करते हैं कि हर collection paging के साथ List का समर्थन करता है और हर संसाधन Get और Update से वही प्रतिनिधित्व लौटाता है, भटकाव को जल्दी पकड़ते हैं।

## ज्ञात उपयोग

- गूगल क्लाउड एपीआई पूरे में संसाधन-उन्मुख डिज़ाइन का पालन करते हैं, जो गूगल एपीआई डिज़ाइन गाइड और एपीआई इम्प्रूवमेंट प्रपोज़ल्स (AIP-121 और AIP-122) में दस्तावेज़ित है।
- कुबेरनेटीज़ API namespaces में नामित, versioned संसाधनों के रूप में व्यवस्थित है, एकसमान क्रियाओं (get, list, watch, create, update, patch, delete) से संचालित।
- गिटहब का REST API repositories, issues, और pull requests को nested संसाधनों के रूप में उजागर करता है।
- माइक्रोसॉफ़्ट का Azure Resource Manager subscriptions और resource groups के तहत पदानुक्रमित संसाधन IDs के ज़रिए सब कुछ संबोधित करता है।

## संबंधित पैटर्न

- [HATEOAS](../hateoas/): संसाधनों के ऊपर hypermedia links जोड़ता है ताकि clients संक्रमणों को hardcode करने के बजाय खोजें।
- [पेजिनेशन](../पेजिनेशन/): एक बढ़ते collection पर हर List method को इसकी ज़रूरत है।
- [लंबे समय तक चलने वाला ऑपरेशन](../लंबे-समय-तक-चलने-वाला-ऑपरेशन/): धीमे काम को एक operation संसाधन के रूप में मॉडल करता है जिसे clients poll करते हैं।
- [API वर्ज़निंग](../api-वर्ज़निंग/): संसाधन नाम आमतौर पर पथ prefix में मुख्य संस्करण वहन करते हैं।
- [कंडीशनल रिक्वेस्ट](../कंडीशनल-रिक्वेस्ट/): etags और पूर्व शर्तें नामित संसाधनों के अद्यतनों को concurrency के तहत सुरक्षित बनाती हैं।
- [पार्शियल रिस्पॉन्स](../पार्शियल-रिस्पॉन्स/): clients को एक संसाधन के केवल कुछ fields माँगने देता है।
- [रिमोट प्रोसीजर इनवोकेशन](../रिमोट-प्रोसीजर-इनवोकेशन/): procedure-केंद्रित विकल्प जिससे यह पैटर्न सार्वजनिक APIs के लिए जानबूझकर बचता है।
- [API-फ़र्स्ट डिज़ाइन](../api-फ़र्स्ट-डिज़ाइन/): वह प्रक्रिया जिसमें संसाधन मॉडलिंग आमतौर पर होती है।

## संदर्भ और आगे पढ़ने के लिए

- Roy Thomas Fielding, *Architectural Styles and the Design of Network-based Software Architectures*, doctoral शोध-प्रबंध, University of California, Irvine, 2000। <https://ics.uci.edu/~fielding/pubs/dissertation/top.htm>
- Leonard Richardson और Sam Ruby, *RESTful Web Services*, O'Reilly Media, 2007। वह पुस्तक जिसने resource-oriented architecture को नाम दिया।
- Google, “AIP-121: Resource-oriented design”, API Improvement Proposals। <https://google.aip.dev/121>
- Google, “AIP-122: Resource names”, API Improvement Proposals। <https://google.aip.dev/122>
- Google Cloud, “Resource-oriented design”, API Design Guide। <https://cloud.google.com/apis/design/resources>
- JJ Geewax, *API Design Patterns*, Manning, 2021। <https://www.manning.com/books/api-design-patterns>
- Arnaud Lauret, *The Design of Web APIs*, Manning, 2019। <https://www.manning.com/books/the-design-of-web-apis>
- Microsoft, “Web API design best practices”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/best-practices/api-design>
- Kubernetes दस्तावेज़ीकरण, “Kubernetes API Concepts”। <https://kubernetes.io/docs/reference/using-api/api-concepts/>
- Wikipedia, “Resource-oriented architecture”। <https://en.wikipedia.org/wiki/Resource-oriented_architecture>
