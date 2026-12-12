---
title: रिमोट प्रोसीजर इनवोकेशन
slug: रिमोट-प्रोसीजर-इनवोकेशन
category: enterprise-integration
kind: pattern
summary: एप्लिकेशन को एकीकृत करें, एक को दूसरे द्वारा उजागर एक प्रक्रिया कॉल करने और उसके परिणाम की प्रतीक्षा करने देकर, मानो कॉल स्थानीय हो।
aliases:
  - रिमोट प्रोसीजर इनवोकेशन
  - दूरस्थ प्रक्रिया कॉल
  - Remote Procedure Invocation
  - Remote Procedure Call
  - RPC
tags:
  - integration-styles
  - synchronous
  - eip
  - distributed-systems
related:
  - मैसेजिंग
  - साझा-डेटाबेस
  - फ़ाइल-ट्रांसफ़र
  - रिक्वेस्ट-रिप्लाई
  - प्रॉक्सी
  - सर्किट-ब्रेकर
  - टाइमआउट
  - आइडेम्पोटेंसी-की
---
# रिमोट प्रोसीजर इनवोकेशन

## सारांश

Remote Procedure Invocation एक एप्लिकेशन को दूसरे से कुछ करने को कहने और उत्तर की प्रतीक्षा करने देता है। स्वामी एप्लिकेशन ऑपरेशन उजागर करता है, डेटा नहीं; कॉलर उन्हें नेटवर्क पर एक क्लाइंट stub के ज़रिए चलाता है जो एक सामान्य फ़ंक्शन जैसा दिखता है। यह सबसे परिचित एकीकरण शैली है, क्योंकि यह उस प्रोग्रामिंग मॉडल का पुनः उपयोग करती है जिसे सब पहले से जानते हैं, और वह परिचितता इसकी ताक़त भी है और इसका जाल भी।

## अन्य नाम

दूरस्थ प्रक्रिया कॉल ([RPC](https://en.wikipedia.org/wiki/Remote_procedure_call))। object-oriented रूपांतरों को remote method invocation, distributed objects, या remote services कहा जाता है। अनुरोध और response शैली में HTTP APIs, gRPC, SOAP, और JSON-RPC सभी इसी पैटर्न के आधुनिक रूप हैं।

## उद्देश्य

एक एप्लिकेशन को दूसरे एप्लिकेशन की कार्यक्षमता और डेटा उपयोग करने दें, उसके ऑपरेशन को सीधे और synchronous रूप से चलाकर, जबकि स्वामी अपने डेटा और बिज़नेस नियमों को उन ऑपरेशन के पीछे समाहित रखता है।

## समस्या

एक ऑनलाइन स्टोर के checkout को भुगतान लेने से पहले स्टॉक आरक्षित करना है। स्टॉक इन्वेंटरी एप्लिकेशन में रहता है, जिसकी मालिक एक दूसरी टीम है। स्टॉक स्तरों को एक रात्रि फ़ाइल के रूप में export करना बहुत पुराना है: शाम तक, आधे “उपलब्ध” आइटम जा चुके होते हैं। इन्वेंटरी डेटाबेस को सीधे पढ़ना आज काम करेगा, लेकिन इन्वेंटरी टीम अपना स्कीमा बदलने की क्षमता खो देगी, और checkout को आरक्षण नियम (सुरक्षा स्टॉक, प्रति-गोदाम आवंटन, click-and-collect के लिए रोक) फिर से लागू करने होंगे जो पहले से इन्वेंटरी कोड में मौजूद हैं।

checkout वास्तव में जो चाहता है वह है कहना “ऑर्डर 8812 के लिए KETTLE-1 की दो इकाइयाँ आरक्षित करो” और वापस पाना “आरक्षित, आरक्षण R-551, 15 मिनट में समाप्त” या “पर्याप्त स्टॉक नहीं”। यह डेटा के स्वामी से ऑपरेशन करने को कहना चाहता है, और यह भुगतान पर जाने से पहले उत्तर चाहता है।

## संदर्भ और प्रभावी कारक

- **समाहितीकरण।** स्वामी एप्लिकेशन को अपने डेटा और नियमों की रक्षा करनी चाहिए। कॉलरों को ऑपरेशन पर निर्भर होना चाहिए, टेबल पर नहीं।
- **तात्कालिकता।** कई अंतःक्रियाओं को अभी एक उत्तर चाहिए: एक क़ीमत, एक प्राधिकरण, एक आरक्षण। कॉलर उसके बिना आगे नहीं बढ़ सकता।
- **परिचितता।** डेवलपर जानते हैं कि फ़ंक्शन कैसे कॉल करें। एक फ़ंक्शन कॉल जैसा दिखने वाला मॉडल अपनाने में जल्दी है।
- **नेटवर्क एक फ़ंक्शन कॉल नहीं।** दूरस्थ कॉल धीमी हो सकती हैं, आधे रास्ते विफल हो सकती हैं, यह बताए बिना timeout हो सकती हैं कि वे हुईं या नहीं, और ऐसे तरीक़ों से विफल हो सकती हैं जैसे एक स्थानीय कॉल कभी नहीं होती। ये [fallacies of distributed computing](https://en.wikipedia.org/wiki/Fallacies_of_distributed_computing) हैं।
- **कालिक coupling।** कॉल सफल होने के लिए दोनों एप्लिकेशन को एक ही क्षण में चालू और स्वस्थ होना चाहिए।
- **बातूनीपन।** स्थानीय ऑब्जेक्ट की तरह डिज़ाइन किए इंटरफ़ेस (कई छोटे getters) दर्दनाक रूप से धीमे हो जाते हैं जब हर कॉल एक नेटवर्क पार करती है।
- **Contract विकास।** ऑपरेशन signatures एक साझा contract हैं; उन्हें बदलने के लिए दोनों पक्षों पर सावधानी चाहिए।

## समाधान

स्वामी एप्लिकेशन एक परिभाषित इंटरफ़ेस के साथ प्रक्रियाओं का एक समूह प्रकाशित करता है, आमतौर पर Protocol Buffers, OpenAPI, या WSDL जैसी एक [interface description language](https://en.wikipedia.org/wiki/Interface_description_language) में। कॉलर ऑपरेशन नाम और arguments वाला एक अनुरोध भेजकर एक प्रक्रिया चलाते हैं; प्रदाता उसे निष्पादित करता है और एक परिणाम या एक त्रुटि वापस भेजता है। टूलिंग एक क्लाइंट stub (एक दूरस्थ [प्रॉक्सी](../प्रॉक्सी/)) जनरेट करती है ताकि, कोड में, कॉल एक स्थानीय ऑब्जेक्ट पर एक मेथड जैसी दिखे।

प्रतिभागी हैं:

- **क्लाइंट**: वह एप्लिकेशन जिसे कुछ करवाना है।
- **क्लाइंट stub**: arguments को marshal करता है, अनुरोध भेजता है, प्रतीक्षा करता है, और response या त्रुटि को unmarshal करता है। यह वह जगह है जहाँ timeouts, retries, और प्रमाणीकरण आते हैं।
- **परिवहन**: HTTP/1.1, HTTP/2, या अनुरोध और response ढोने वाला कोई दूसरा protocol।
- **सर्वर skeleton या dispatcher**: अनुरोध प्राप्त करता है, प्रक्रिया खोजता है, arguments को unmarshal करता है, और उसे चलाता है।
- **सर्विस कार्यान्वयन**: स्वामी का बिज़नेस लॉजिक, जो अपने डेटा का एकमात्र नियंत्रण रखता है।
- **इंटरफ़ेस contract**: ऑपरेशन, उनके argument और परिणाम टाइप, और उनके त्रुटि कोड।

[साझा डेटाबेस](../साझा-डेटाबेस/) से मुख्य अंतर यह है कि क्या साझा है: डेटा के बजाय व्यवहार। [मैसेजिंग](../मैसेजिंग/) से मुख्य अंतर समय है: कॉलर प्रतीक्षा करता है, और दोनों पक्षों को एक साथ चालू होना चाहिए। messaging भी एक अनुरोध और उसका उत्तर ढो सकता है, [रिक्वेस्ट-रिप्लाई](../रिक्वेस्ट-रिप्लाई/) पैटर्न के रूप में, लेकिन वहाँ अनुरोध एक चैनल में सुरक्षित बैठता है अगर प्रदाता बंद हो; Remote Procedure Invocation के साथ, वह विफल होता है।

## संरचना

```mermaid
sequenceDiagram
    participant C as Checkout (client)
    participant S as Client stub
    participant D as Dispatcher
    participant I as Inventory service
    C->>S: reserve({sku, quantity, orderId})
    S->>D: POST /rpc {"method":"reserve", "params":...}
    D->>I: reserve(params)
    I-->>D: Reservation
    D-->>S: {"result": {...}}
    S-->>C: Promise resolves with Reservation
    Note over S,D: On timeout the client cannot know whether reserve ran
```

क्लाइंट एक stub से बात करता है जो सर्विस वाला ही इंटरफ़ेस लागू करता है। stub कॉल को एक अनुरोध में बदलता है, dispatcher उसे वापस एक कॉल में बदलता है, और परिणाम उसी रास्ते से उल्टा यात्रा करता है। diagram में नोट वह हिस्सा है जिसे स्थानीय-कॉल भ्रम छिपाता है: जब response खो जाता है, तो क्लाइंट नहीं जानता कि ऑपरेशन हुआ या नहीं, इसलिए स्टेट बदलने वाले ऑपरेशन को दोहराने के लिए सुरक्षित होना चाहिए।

## उदाहरण

यह उदाहरण हिलते हिस्सों को दृश्यमान रखने के लिए HTTP पर [JSON-RPC](https://en.wikipedia.org/wiki/JSON-RPC) 2.0 उपयोग करता है; gRPC या एक टाइप्ड HTTP API कॉलर के पक्ष से एक जैसे दिखेंगे। इंटरफ़ेस एक TypeScript टाइप के रूप में साझा है, क्लाइंट stub एक `Proxy` के साथ रन टाइम पर जनरेट होता है, और stub एक timeout लागू करता है और दूरस्थ त्रुटियों को टाइप्ड exceptions में बदलता है।

```typescript
// contract.ts: shared by client and server, the "interface description"
export interface Reservation {
  reservationId: string;
  sku: string;
  quantity: number;
  expiresAt: string;
}

export interface InventoryService {
  reserve(request: { orderId: string; sku: string; quantity: number }): Promise<Reservation>;
  release(request: { reservationId: string }): Promise<{ released: boolean }>;
}

export const RpcErrorCodes = { OutOfStock: 1001, MethodNotFound: -32601, InternalError: -32603 } as const;

export interface JsonRpcRequest { jsonrpc: "2.0"; id: number; method: string; params: unknown }
export type JsonRpcResponse =
  | { jsonrpc: "2.0"; id: number; result: unknown }
  | { jsonrpc: "2.0"; id: number; error: { code: number; message: string; data?: unknown } };

export class RemoteError extends Error {
  constructor(public readonly code: number, message: string, public readonly data?: unknown) {
    super(message);
    this.name = "RemoteError";
  }
}
```

क्लाइंट stub:

```typescript
type Remote<T> = {
  [K in keyof T]: T[K] extends (...args: infer A) => Promise<infer R> ? (...args: A) => Promise<R> : never;
};

export function createRpcClient<T extends object>(
  endpoint: string,
  options: { timeoutMs: number; token: string },
): Remote<T> {
  let nextId = 1;
  return new Proxy({} as Remote<T>, {
    get(_target, method) {
      // Without this guard, awaiting the client would treat it as a thenable.
      if (typeof method !== "string" || method === "then") return undefined;
      return async (params: unknown) => {
        const request: JsonRpcRequest = { jsonrpc: "2.0", id: nextId++, method, params };
        const response = await fetch(endpoint, {
          method: "POST",
          headers: { "content-type": "application/json", authorization: `Bearer ${options.token}` },
          body: JSON.stringify(request),
          signal: AbortSignal.timeout(options.timeoutMs),
        });
        if (!response.ok) throw new RemoteError(response.status, `HTTP ${response.status} calling ${method}`);
        const body = (await response.json()) as JsonRpcResponse;
        if ("error" in body) throw new RemoteError(body.error.code, body.error.message, body.error.data);
        return body.result;
      };
    },
  });
}
```

सर्वर पक्ष अनुरोधों को एक सामान्य कार्यान्वयन ऑब्जेक्ट को भेजता है, इसलिए इन्वेंटरी टीम सादा बिज़नेस कोड लिखती है:

```typescript
import { createServer } from "node:http";

export function createDispatcher<T extends object>(service: T) {
  return async (request: JsonRpcRequest): Promise<JsonRpcResponse> => {
    const handler = (service as Record<string, unknown>)[request.method];
    const isPublished = request.method !== "constructor" && Object.hasOwn(Object.getPrototypeOf(service), request.method);
    if (typeof handler !== "function" || !isPublished) {
      return { jsonrpc: "2.0", id: request.id, error: { code: RpcErrorCodes.MethodNotFound, message: "method not found" } };
    }
    try {
      const result: unknown = await handler.call(service, request.params);
      return { jsonrpc: "2.0", id: request.id, result };
    } catch (error) {
      if (error instanceof RemoteError) {
        return { jsonrpc: "2.0", id: request.id, error: { code: error.code, message: error.message, data: error.data } };
      }
      console.error(error);
      return { jsonrpc: "2.0", id: request.id, error: { code: RpcErrorCodes.InternalError, message: "internal error" } };
    }
  };
}

class InventoryServiceImpl implements InventoryService {
  // Reservations are keyed by orderId and sku, so a retried call returns the original reservation.
  private readonly reservations = new Map<string, Reservation>();
  private readonly available = new Map<string, number>([["KETTLE-1", 40]]);

  async reserve(req: { orderId: string; sku: string; quantity: number }): Promise<Reservation> {
    const key = `${req.orderId}:${req.sku}`;
    const existing = this.reservations.get(key);
    if (existing) return existing;
    const onHand = this.available.get(req.sku) ?? 0;
    if (onHand < req.quantity) {
      throw new RemoteError(RpcErrorCodes.OutOfStock, "out of stock", { sku: req.sku, available: onHand });
    }
    this.available.set(req.sku, onHand - req.quantity);
    const reservation: Reservation = {
      reservationId: crypto.randomUUID(),
      sku: req.sku,
      quantity: req.quantity,
      expiresAt: new Date(Date.now() + 15 * 60_000).toISOString(),
    };
    this.reservations.set(key, reservation);
    return reservation;
  }

  async release(req: { reservationId: string }): Promise<{ released: boolean }> {
    for (const [key, r] of this.reservations) {
      if (r.reservationId === req.reservationId) {
        this.reservations.delete(key);
        this.available.set(r.sku, (this.available.get(r.sku) ?? 0) + r.quantity);
        return { released: true };
      }
    }
    return { released: false };
  }
}

const dispatch = createDispatcher(new InventoryServiceImpl());
createServer(async (req, res) => {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  const reply = await dispatch(JSON.parse(Buffer.concat(chunks).toString("utf8")) as JsonRpcRequest);
  res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(reply));
}).listen(8080);
```

और checkout stub को ऐसे उपयोग करता है मानो इन्वेंटरी एक स्थानीय ऑब्जेक्ट हो, जबकि फिर भी उन विफलताओं को संभालता है जो इसे दूरस्थ बनाती हैं:

```typescript
const inventory = createRpcClient<InventoryService>("http://inventory.internal:8080/rpc", {
  timeoutMs: 800,
  token: process.env.INVENTORY_TOKEN ?? "",
});

export async function reserveForCheckout(orderId: string, sku: string, quantity: number) {
  try {
    return { ok: true as const, reservation: await inventory.reserve({ orderId, sku, quantity }) };
  } catch (error) {
    if (error instanceof RemoteError && error.code === RpcErrorCodes.OutOfStock) {
      return { ok: false as const, reason: "out-of-stock" };
    }
    // Timeout or network failure: the reservation may or may not exist. Retrying is safe
    // because reserve is idempotent per orderId and sku.
    throw error;
  }
}
```

दिलचस्प पंक्तियाँ वे हैं जिनकी एक स्थानीय कॉल को कभी ज़रूरत नहीं होगी: एक timeout, एक बिज़नेस परिणाम के लिए एक स्पष्ट त्रुटि कोड, और एक idempotent `reserve` ताकि एक अस्पष्ट विफलता के बाद एक पुनःप्रयास स्टॉक को दो बार आरक्षित न कर सके।

## कब उपयोग करें

- कॉलर को आगे बढ़ने से पहले एक उत्तर चाहिए: एक मूल्य भाव, एक क्रेडिट जाँच, एक स्टॉक आरक्षण, एक प्राधिकरण।
- स्वामी एप्लिकेशन को अपने डेटा और नियमों का नियंत्रण रखना है, और कॉलरों को टेबल के बजाय ऑपरेशन देखने चाहिए।
- अंतःक्रिया एक छोटे payload और एक स्पष्ट परिणाम वाली एक क्वेरी या कमांड है।
- दोनों पक्ष एक ही संगठन में चलते हैं, विश्वसनीय नेटवर्क और तुलनीय उपलब्धता लक्ष्यों के साथ।
- आप उन क्लाइंट को एक सार्वजनिक API उजागर कर रहे हैं जो एक अनुरोध और response protocol की अपेक्षा करते हैं, जैसे वेब और मोबाइल front ends।

## कब उपयोग न करें

- कॉलर को तुरंत परिणाम की ज़रूरत नहीं, उदाहरण के लिए एक पुष्टि ईमेल भेजना या एक खोज इंडेक्स अपडेट करना। [मैसेजिंग](../मैसेजिंग/) उपयोग करें ताकि वह काम प्राप्तकर्ता के बंद होने से बच जाए।
- synchronous कॉल की एक लंबी श्रृंखला आपकी उपलब्धता को हर सर्विस की उपलब्धता का गुणनफल बना देगी। हर एक 99.9 प्रतिशत पर पाँच सर्विस आपको सबसे अच्छे में लगभग 99.5 प्रतिशत देती हैं।
- ऑपरेशन मिनट लेता है। एक connection खुला रखने के बजाय [एसिंक्रोनस रिक्वेस्ट-रिप्लाई](../एसिंक्रोनस-रिक्वेस्ट-रिप्लाई/) या messaging उपयोग करें।
- एक इवेंट को कई इच्छुक एप्लिकेशन तक पहुँचना है। उनमें से हर एक को बारी-बारी से कॉल करना भेजने वाले को हर प्राप्तकर्ता से जोड़ता है; इसके बजाय एक इवेंट प्रकाशित करें।
- आपको bulk डेटा ले जाना है, जैसे लाखों पंक्तियों के रात्रि extracts। [फ़ाइल ट्रांसफ़र](../फ़ाइल-ट्रांसफ़र/) सस्ता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| डेटा और नियमों को ऑपरेशन के पीछे समाहित करता है | कॉलर और प्रदाता को एक ही समय उपलब्ध होना चाहिए |
| तत्काल, synchronous उत्तर | कॉल श्रृंखलाओं में latency जुड़ती है |
| मज़बूत टूलिंग के साथ परिचित प्रोग्रामिंग मॉडल | नेटवर्क विफलता मोड को एक स्थानीय-दिखने वाली कॉल के पीछे छिपाता है |
| contracts टाइप्ड और कोड-जनरेटेड हो सकते हैं | अस्पष्ट विफलताओं को idempotent ऑपरेशन चाहिए |
| एक अकेली अंतःक्रिया के बारे में तर्क करना आसान | बातूनी इंटरफ़ेस नेटवर्क पर ख़राब प्रदर्शन करते हैं |
| load balancers, gateways, और caches के साथ अच्छा काम करता है | जब एक निर्भरता धीमी होती है तो क्रमिक विफलताएँ |

केंद्रीय तनाव सुविधा और नेटवर्क के बारे में ईमानदारी के बीच है। Remote Procedure Invocation सफल होता है क्योंकि एक दूरस्थ कॉल एक स्थानीय जैसी दिखती है, और उसी कारण विफल होता है। Jim Waldo और सहयोगियों ने “A Note on Distributed Computing” में यह तर्क दिया: latency, आंशिक विफलता, और समवर्तिता दूरस्थ और स्थानीय कॉल को मूल रूप से अलग बनाते हैं, और एक इंटरफ़ेस जो अंतर छिपाता है बग को न्योता देता है। पैटर्न उपयोग करें, लेकिन नेटवर्क के लिए इंटरफ़ेस डिज़ाइन करें: मोटे ऑपरेशन, स्पष्ट timeouts, टाइप्ड त्रुटि कोड, और idempotent लेखन।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **हमेशा एक timeout सेट करें।** हर दूरस्थ कॉल को एक [टाइमआउट](../टाइमआउट/) चाहिए, और एक समय-सीमा जो downstream कॉल में फैले ताकि एक अनुरोध अपने कॉलर के हार मानने के बाद काम करता न रहे।
- **लेखन को idempotent बनाएँ।** प्राकृतिक keys या एक [आइडेम्पोटेंसी की](../आइडेम्पोटेंसी-की/) उपयोग करें ताकि एक अस्पष्ट विफलता के बाद पुनःप्रयास सुरक्षित हो।
- **चुनिंदा रूप से पुनःप्रयास करें।** क्षणिक त्रुटियों को backoff के साथ [रीट्राई](../रीट्राई/) करें, “स्टॉक में नहीं” जैसी बिज़नेस त्रुटियों को कभी नहीं।
- **धीमी निर्भरताओं से बचाव करें।** कॉल को एक [सर्किट ब्रेकर](../सर्किट-ब्रेकर/) में लपेटें और जब समझ में आए तो एक fallback दें।
- **मोटे ऑपरेशन डिज़ाइन करें।** एक पूरी कार्ट आरक्षित करने वाली एक कॉल हर एक पंक्ति आरक्षित करने वाली दस कॉल को हराती है।
- **contract का वर्ज़न रखें।** फ़ील्ड बदलने के बजाय जोड़ें, migrations के दौरान पुराने ऑपरेशन रखें, और breaking बदलाव पकड़ने के लिए टूलिंग (Protocol Buffers फ़ील्ड क्रमांकन, OpenAPI diffing) उपयोग करें।
- **आंतरिक भाग लीक न करें।** आंतरिक exceptions को स्थिर त्रुटि कोड से मैप करें; कभी कॉलरों को stack traces न भेजें।
- **टेस्टिंग।** contract tests, stub और असली dispatcher दोनों के विरुद्ध चलाए, वह बहाव पकड़ते हैं जो किसी भी पक्ष के unit tests चूक जाते हैं।

## ज्ञात उपयोग

- gRPC, जो Protocol Buffers परिभाषाओं से क्लाइंट stubs और सर्वर skeletons जनरेट करता है और HTTP/2 पर चलता है।
- ONC RPC, RFC 5531 में निर्दिष्ट, जो Network File System (NFS) का आधार है।
- Java RMI, CORBA, और SOAP वेब सर्विस, उसी विचार की पहले की पीढ़ियाँ।
- JSON-RPC 2.0, उदाहरण के लिए Language Server Protocol और कई blockchain node APIs द्वारा उपयोग।
- microservices के बीच अधिकांश आंतरिक HTTP APIs, उन्हें जो भी कहा जाए।

## संबंधित पैटर्न

- [मैसेजिंग](../मैसेजिंग/): asynchronous विकल्प, जहाँ प्राप्तकर्ता के बंद होने पर अनुरोध विफल होने के बजाय एक चैनल में प्रतीक्षा करता है।
- [रिक्वेस्ट-रिप्लाई](../रिक्वेस्ट-रिप्लाई/): messaging चैनलों पर ढोए अनुरोध और response, कालिक coupling के बिना RPC-जैसी अंतःक्रियाएँ देते हुए।
- [साझा डेटाबेस](../साझा-डेटाबेस/): व्यवहार के बजाय डेटा साझा करता है।
- [फ़ाइल ट्रांसफ़र](../फ़ाइल-ट्रांसफ़र/): डेटा को bulk में, एक कार्यक्रम पर साझा करता है।
- [प्रॉक्सी](../प्रॉक्सी/): क्लाइंट stub सर्विस के लिए एक दूरस्थ proxy है।
- [सर्किट ब्रेकर](../सर्किट-ब्रेकर/): एक विफल प्रदाता को अपने कॉलरों को नीचे खींचने से रोकता है।
- [टाइमआउट](../टाइमआउट/): सीमित करता है कि एक कॉलर कितनी देर प्रतीक्षा करता है।
- [आइडेम्पोटेंसी की](../आइडेम्पोटेंसी-की/): पुनःप्रयास किए दूरस्थ लेखन को सुरक्षित बनाता है।

## संदर्भ और आगे पढ़ने के लिए

- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003। <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe और Bobby Woolf, “Remote Procedure Invocation”, Enterprise Integration Patterns वेबसाइट। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/EncapsulatedSynchronousIntegration.html>
- Andrew D. Birrell और Bruce Jay Nelson, “Implementing Remote Procedure Calls”, *ACM Transactions on Computer Systems*, 2(1), 1984। <https://doi.org/10.1145/2080.357392>
- Jim Waldo, Geoff Wyant, Ann Wollrath और Sam Kendall, “A Note on Distributed Computing”, Sun Microsystems Laboratories तकनीकी रिपोर्ट, 1994।
- Chris Richardson, “Pattern: Remote Procedure Invocation (RPI)”, microservices.io। <https://microservices.io/patterns/communication-style/rpi.html>
- JSON-RPC Working Group, “JSON-RPC 2.0 Specification”। <https://www.jsonrpc.org/specification>
- gRPC दस्तावेज़ीकरण, “Core concepts, architecture and lifecycle”। <https://grpc.io/docs/what-is-grpc/core-concepts/>
- R. Thurlow, “RPC: Remote Procedure Call Protocol Specification Version 2”, RFC 5531, 2009। <https://www.rfc-editor.org/rfc/rfc5531>
- Microsoft, “Interservice communication in microservices”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/microservices/design/interservice-communication>
