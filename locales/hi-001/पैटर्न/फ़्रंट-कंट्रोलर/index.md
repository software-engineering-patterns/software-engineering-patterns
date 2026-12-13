---
title: फ़्रंट कंट्रोलर
slug: फ़्रंट-कंट्रोलर
category: enterprise-application
kind: pattern
summary: हर वेब अनुरोध को एक अकेले handler ऑब्जेक्ट से होकर भेजें जो साझा काम एक बार करता है और फिर उस command को भेजता है जो वह विशिष्ट अनुरोध संभालता है।
aliases:
  - फ़्रंट कंट्रोलर
  - डिस्पैचर
  - Dispatcher
  - Front Dispatcher
tags:
  - web
  - presentation
  - routing
  - poeaa
  - core-j2ee
related:
  - पेज-कंट्रोलर
  - एप्लिकेशन-कंट्रोलर
  - कमांड
  - इंटरसेप्टर
  - मॉडल-व्यू-कंट्रोलर
  - चेन-ऑफ़-रिस्पॉन्सिबिलिटी
  - api-गेटवे
  - टेम्पलेट-व्यू
---
# फ़्रंट कंट्रोलर

## सारांश

एक Front Controller एक ऑब्जेक्ट है जो एक वेब एप्लिकेशन के लिए हर HTTP अनुरोध प्राप्त करता है। यह वह काम करता है जिसकी हर अनुरोध को ज़रूरत है (decoding, प्रमाणीकरण, लॉगिंग, locale, त्रुटि हैंडलिंग), तय करता है कि कौन सा handler लागू होता है, और अनुरोध उस handler को सौंपता है। जो व्यवहार दर्जनों page scripts में कॉपी होता था वह एक जगह रहता है, और एक नया पेज जोड़ने का मतलब एक नया handler पंजीकृत करना है, boilerplate दोहराना नहीं।

## अन्य नाम

डिस्पैचर, फ़्रंट डिस्पैचर। अधिकांश आधुनिक फ़्रेमवर्क में आप इससे एक प्रोडक्ट नाम के तहत मिलते हैं: dispatcher servlet, router, request pipeline, या kernel।

## उद्देश्य

अनुरोध हैंडलिंग के लिए एक अकेला, केंद्रीकृत प्रवेश बिंदु दें, ताकि क्रॉस-कटिंग अनुरोध प्रसंस्करण एक बार लिखा जाए और कौन सा कोड एक अनुरोध संभालता है इसका चुनाव एक कॉन्फ़िगर करने योग्य जगह में हो।

## समस्या

एक ऑर्डर-प्रबंधन वेब एप्लिकेशन की कल्पना करें जो एक-एक पेज करके बढ़ा। हर URL अपनी script से मैप होता है: `/orders/list`, `/orders/view`, `/orders/cancel`, `/invoices/download`। हर script उन्हीं बीस पंक्तियों से शुरू होती है: session cookie parse करो, उपयोगकर्ता लोड करो, जाँचो कि वे सही tenant के हैं, locale सेट करो, एक डेटाबेस ट्रांज़ैक्शन खोलो, एक access log पंक्ति लिखो, और सब कुछ एक try/catch में लपेटो जो त्रुटि पेज render करता है।

फिर सुरक्षा एक नया नियम माँगती है: हर स्टेट बदलने वाले अनुरोध में एक वैध [cross-site request forgery](https://en.wikipedia.org/wiki/Cross-site_request_forgery) token होना चाहिए। आप `POST` के लिए grep करते हैं और 43 scripts पाते हैं। आप उनमें से 41 को patch करते हैं। जो दो छूट गए वे बाद में एक penetration tester को मिलते हैं। अगली तिमाही, कोई tracing headers जोड़ता है, और वही खोज शुरू होती है।

दोहराव केवल आधी परेशानी है। क्योंकि हर script अपना प्रवेश बिंदु है, यह देखने की कोई अकेली जगह नहीं कि कौन से URLs मौजूद हैं, यह तय करने की कोई अकेली जगह नहीं कि एक अज्ञात path पर क्या होता है, और हर पेज चलाए बिना साझा व्यवहार टेस्ट करने का कोई तरीका नहीं। वेब सर्वर का फ़ाइल लेआउट चुपचाप आपकी routing टेबल बन गया है।

## संदर्भ और प्रभावी कारक

- **साझा व्यवहार वास्तविक और बढ़ता हुआ है।** प्रमाणीकरण, प्राधिकरण, ऑडिटिंग, स्थानीयकरण, संपीड़न, और त्रुटि हैंडलिंग लगभग हर अनुरोध पर लागू होते हैं।
- **दोहराव बहता है।** कॉपी किया boilerplate एक जैसा शुरू होता है और अलग होता है जब लोग कुछ कॉपियों में बग ठीक करते हैं और दूसरों में नहीं।
- **routing स्पष्ट होने की हक़दार है।** आप एक जगह चाहते हैं जो उत्तर दे “यह URL कौन संभालता है?” और जो फ़ाइलें हिलाए बिना बदल सके।
- **handlers छोटे रहने चाहिए।** एक ऑर्डर रद्द करने वाला कोड ऑर्डर रद्द करने के बारे में होना चाहिए, cookies के बारे में नहीं।
- **लचीलापन बनाम अप्रत्यक्षता।** एक केंद्रीय dispatcher URL और कोड के बीच एक परत जोड़ता है। उस परत में बहुत अधिक चतुराई एप्लिकेशन को समझना कठिन बनाती है।
- **प्रवेश बिंदु पर प्रदर्शन मायने रखता है।** front controller में कुछ भी हर अनुरोध पर चलता है, इसलिए उसे सस्ता होना चाहिए।

## समाधान

सभी अनुरोधों को एक handler ऑब्जेक्ट, front controller, तक भेजें, आमतौर पर वेब सर्वर या फ़्रेमवर्क को हर path उसे भेजने के लिए कॉन्फ़िगर करके। front controller के दो काम हैं। पहला, यह साझा प्रसंस्करण चलाता है, आदर्श रूप से छोटे, जोड़ने योग्य क़दमों की एक श्रृंखला के रूप में। दूसरा, यह अनुरोध को एक command ऑब्जेक्ट में हल करता है और उसे चलाता है।

प्रतिभागी हैं:

- **Front controller (handler)**: हर अनुरोध प्राप्त करता है, साझा pipeline चलाता है, और dispatch करता है।
- **Filters या interceptors**: छोटे क़दम जो अनुरोध हैंडलिंग को लपेटते हैं (प्रमाणीकरण, लॉगिंग, ट्रांज़ैक्शन)। वे अक्सर एक [चेन ऑफ़ रिस्पॉन्सिबिलिटी](../चेन-ऑफ़-रिस्पॉन्सिबिलिटी/) के रूप में या [इंटरसेप्टर](../इंटरसेप्टर/) से बनाए जाते हैं।
- **Dispatcher या router**: एक अनुरोध (method, path, कभी-कभी headers) को एक command से मैप करता है। मैपिंग एक स्थिर टेबल, एक नामकरण परिपाटी, या कॉन्फ़िगरेशन हो सकती है।
- **Commands**: हर action के लिए एक ऑब्जेक्ट, [कमांड](../कमांड/) पैटर्न के अर्थ में। हर एक एक अनुरोध context प्राप्त करता है और एक परिणाम पैदा करता है।
- **View**: परिणाम render करता है, आमतौर पर [टेम्पलेट व्यू](../टेम्पलेट-व्यू/) या [ट्रांसफ़ॉर्म व्यू](../ट्रांसफ़ॉर्म-व्यू/) के ज़रिए।

*Patterns of Enterprise Application Architecture* (PoEAA) में Fowler का संस्करण controller को एक web handler और एक command पदानुक्रम में बाँटता है, और वे नोट करते हैं कि handler commands को स्थिर रूप से (एक लुकअप टेबल) या गतिशील रूप से (URL से एक क्लास नाम व्युत्पन्न करके) चुन सकता है। Alur, Crupi, और Malks का Core J2EE Patterns कैटलॉग servlets के लिए वही विचार वर्णित करता है, पूर्व- और पश्च-प्रसंस्करण के लिए Intercepting Filter के साथ।

## संरचना

```mermaid
flowchart LR
    Client -->|HTTP request| FC[Front controller]
    FC --> F1[Auth filter]
    F1 --> F2[Logging filter]
    F2 --> R[Router]
    R -->|GET /orders/:id| C1[ShowOrder command]
    R -->|POST /orders/:id/cancel| C2[CancelOrder command]
    R -->|no match| C3[NotFound command]
    C1 --> V[View]
    C2 --> V
    C3 --> V
    V -->|HTTP response| Client
```

हर अनुरोध front controller के ज़रिए प्रवेश करता है। यह filter श्रृंखला से गुज़रता है, जहाँ हर filter context को समृद्ध कर सकता है, एक response (उदाहरण के लिए एक 401) के साथ बीच में रोक सकता है, या अनुरोध को जारी रहने दे सकता है। router फिर ठीक एक command चुनता है। command डोमेन या [सर्विस लेयर](../सर्विस-लेयर/) से बात करता है, एक परिणाम लौटाता है, और view उस परिणाम को एक response में बदलता है। command में कुछ भी नहीं जानता कि अनुरोध कैसे प्रमाणित या लॉग हुआ।

## उदाहरण

यह उदाहरण Node के अंतर्निहित `http` मॉड्यूल का उपयोग करता है ताकि पैटर्न बिना फ़्रेमवर्क के दिखे। commands सादे फ़ंक्शन हैं, filters उनके चारों ओर जुड़ते हैं, और router एक छोटी टेबल है।

```typescript
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";

interface User { id: string; tenantId: string; roles: string[] }

interface RequestContext {
  method: string;
  path: string;
  params: Record<string, string>;
  query: URLSearchParams;
  headers: IncomingMessage["headers"];
  body: unknown;
  user?: User;
  isPublic: boolean;
  requestId: string;
}

type Result =
  | { kind: "json"; status: number; data: unknown }
  | { kind: "redirect"; location: string }
  | { kind: "error"; status: number; message: string };

type Command = (ctx: RequestContext) => Promise<Result>;
type Filter = (ctx: RequestContext, next: Command) => Promise<Result>;

interface Route { method: string; pattern: RegExp; keys: string[]; command: Command; public?: boolean }

class Router {
  private readonly routes: Route[] = [];

  add(method: string, path: string, command: Command, options: { public?: boolean } = {}): this {
    const keys: string[] = [];
    const source = path.replace(/:(\w+)/g, (_, key: string) => {
      keys.push(key);
      return "([^/]+)";
    });
    this.routes.push({ method, pattern: new RegExp(`^${source}$`), keys, command, public: options.public });
    return this;
  }

  resolve(method: string, path: string): { route: Route; params: Record<string, string> } | undefined {
    for (const route of this.routes) {
      if (route.method !== method) continue;
      const match = route.pattern.exec(path);
      if (!match) continue;
      const params = Object.fromEntries(route.keys.map((k, i) => [k, decodeURIComponent(match[i + 1])]));
      return { route, params };
    }
    return undefined;
  }
}

class FrontController {
  constructor(private readonly router: Router, private readonly filters: Filter[]) {}

  async handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const url = new URL(req.url ?? "/", "http://localhost");
    const ctx: RequestContext = {
      method: req.method ?? "GET",
      path: url.pathname,
      params: {},
      query: url.searchParams,
      headers: req.headers,
      body: await readJson(req),
      isPublic: false,
      requestId: crypto.randomUUID(),
    };

    const resolved = this.router.resolve(ctx.method, ctx.path);
    ctx.isPublic = resolved?.route.public ?? false;
    const command: Command = resolved
      ? async (c) => resolved.route.command({ ...c, params: resolved.params })
      : async () => ({ kind: "error", status: 404, message: "Not found" });

    // Compose filters so the first one in the list runs outermost.
    const pipeline = this.filters.reduceRight<Command>((next, filter) => (c) => filter(c, next), command);
    write(res, await pipeline(ctx));
  }
}

const errorFilter: Filter = async (ctx, next) => {
  try {
    return await next(ctx);
  } catch (error) {
    console.error(`[${ctx.requestId}] unhandled error`, error);
    return { kind: "error", status: 500, message: "Something went wrong" };
  }
};

const loggingFilter: Filter = async (ctx, next) => {
  const started = performance.now();
  const result = await next(ctx);
  const status = result.kind === "redirect" ? 303 : result.status;
  console.info(`${ctx.method} ${ctx.path} ${status} ${Math.round(performance.now() - started)}ms`);
  return result;
};

const authFilter = (sessions: Map<string, User>): Filter => async (ctx, next) => {
  if (ctx.isPublic) return next(ctx);
  const token = ctx.headers.authorization?.replace(/^Bearer /, "");
  const user = token ? sessions.get(token) : undefined;
  if (!user) return { kind: "error", status: 401, message: "Sign in required" };
  return next({ ...ctx, user });
};

// Commands: each one is about its action and nothing else.
const showOrder: Command = async (ctx) => {
  const order = await orders.find(ctx.user!.tenantId, ctx.params.orderId);
  return order
    ? { kind: "json", status: 200, data: order }
    : { kind: "error", status: 404, message: "Order not found" };
};

const cancelOrder: Command = async (ctx) => {
  await orders.cancel(ctx.user!.tenantId, ctx.params.orderId, ctx.user!.id);
  return { kind: "redirect", location: `/orders/${ctx.params.orderId}` };
};

function write(res: ServerResponse, result: Result): void {
  if (result.kind === "redirect") {
    res.writeHead(303, { location: result.location }).end();
    return;
  }
  const payload = result.kind === "json" ? result.data : { error: result.message };
  res.writeHead(result.status, { "content-type": "application/json" }).end(JSON.stringify(payload));
}

async function readJson(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  if (chunks.length === 0) return undefined;
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    return undefined;
  }
}

declare const orders: {
  find(tenantId: string, orderId: string): Promise<unknown | undefined>;
  cancel(tenantId: string, orderId: string, actorId: string): Promise<void>;
};
declare const sessions: Map<string, User>;
```

इसे जोड़ना वह जगह है जहाँ लाभ दिखता है। routing टेबल एक पठनीय सूची है, और साझा व्यवहार filters की एक क्रमित सूची है।

```typescript
const router = new Router()
  .add("GET", "/health", async () => ({ kind: "json", status: 200, data: { ok: true } }), { public: true })
  .add("GET", "/orders/:orderId", showOrder)
  .add("POST", "/orders/:orderId/cancel", cancelOrder);

const controller = new FrontController(router, [errorFilter, loggingFilter, authFilter(sessions)]);

createServer((req, res) => {
  void controller.handle(req, res);
}).listen(8080);
```

जब सुरक्षा हर POST पर request-forgery जाँच माँगती है, तो आप उस सूची में एक filter जोड़ते हैं। जब आपको एक endpoint चाहिए जो प्रमाणीकरण छोड़ दे, जैसे एक health check, तो आप वह निर्णय route के `public` फ़्लैग से दिखाई देने वाले रूप में लेते हैं, कोड का एक खंड चिपकाना भूलकर नहीं।

## कब उपयोग करें

- कई अनुरोध प्रमाणीकरण, ऑडिटिंग, ट्रांज़ैक्शन, या स्थानीयकरण जैसे प्रसंस्करण क़दम साझा करते हैं, और आप उन्हें एक बार लिखना चाहते हैं।
- आप फ़ाइल सिस्टम का प्रतिबिंब बनने वाले URL स्थान के बजाय एक अकेली, निरीक्षण योग्य routing टेबल चाहते हैं।
- आपको पूरे एप्लिकेशन में अज्ञात paths, त्रुटियों, और content negotiation की सुसंगत हैंडलिंग चाहिए।
- अलग टीमें पेज जोड़ती हैं, और आप उनके लागू करने के लिए एक छोटा, एकसमान अनुबंध (एक command) चाहते हैं।
- आप हर handler को छुए बिना रनटाइम पर व्यवहार जोड़ने की योजना बनाते हैं, जैसे feature flags या tenant-विशिष्ट filters।

## कब उपयोग न करें

- मुट्ठी भर पेजों और बिना साझा लॉजिक वाली एक छोटी साइट, जहाँ हर पेज के लिए एक [पेज कंट्रोलर](../पेज-कंट्रोलर/) सरल और उतना ही स्पष्ट है।
- जब आप जो फ़्रेमवर्क पहले से उपयोग करते हैं वह एक front controller देता है (लगभग हर आधुनिक वेब फ़्रेमवर्क देता है)। उसके ऊपर एक और dispatcher बनाने के बजाय उसका router और middleware उपयोग करें।
- बहु-चरणीय नेविगेशन या स्क्रीन-प्रवाह लॉजिक रखने की जगह के रूप में। वह एक [एप्लिकेशन कंट्रोलर](../एप्लिकेशन-कंट्रोलर/) का है, जिसे front controller सौंपता है।
- बिज़नेस नियमों के घर के रूप में। अगर filters क्रेडिट सीमाएँ या स्टॉक स्तर जाँचने लगते हैं, तो लॉजिक अपनी परत से भाग गया है।
- जब आपको नेटवर्क किनारे पर क्रॉस-सर्विस चिंताएँ चाहिए (rate limits, TLS termination, सर्विस में अनुरोध फैलाव)। वह एक [API गेटवे](../api-गेटवे/) है, जो एक एप्लिकेशन के अंदर के बजाय सर्विस के बीच एक समान भूमिका निभाता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| क्रॉस-कटिंग अनुरोध लॉजिक एक जगह रहता है | हर अनुरोध साझा pipeline की क़ीमत चुकाता है, इसलिए उसे दुबला रहना होगा |
| एक अकेली routing टेबल URL स्थान का दस्तावेज़ीकरण करती है | एक URL और चलने वाले कोड के बीच अप्रत्यक्षता का एक और स्तर |
| commands छोटे, एकसमान, और unit-test करने में आसान हैं | नामकरण परिपाटी से गतिशील dispatch “यहाँ क्या चलता है?” का उत्तर कठिन बना सकता है |
| filters कॉन्फ़िगरेशन से जोड़े, हटाए, या पुनर्क्रमित किए जा सकते हैं | filter क्रम मायने रखता है और ग़लत क्रम से बग सूक्ष्म होते हैं |
| सुसंगत त्रुटियाँ, not-found पेज, और लॉगिंग | front controller में एक बग एक साथ हर पेज तोड़ता है |

केंद्रीय तनाव केंद्रीकरण और पारदर्शिता के बीच है। सब कुछ एक प्रवेश बिंदु में खींचना दोहराव हटाता है और नीति को लागू योग्य बनाता है, लेकिन यह URL से कोड तक के रास्ते को एक router और एक filter श्रृंखला के पीछे भी छिपाता है। routing टेबल को स्पष्ट और कोड के पास रखें, filters को कम और अच्छे नाम वाले रखें, और जब तक आपके पास एक मज़बूत कारण न हो, चतुर reflection के बजाय स्थिर route पंजीकरण को प्राथमिकता दें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **controller को पतला रखें।** इसे context बनाना, filters चलाना, dispatch करना, और render करना चाहिए। डोमेन निर्णय commands और उनके द्वारा कॉल की गई सर्विस के हैं।
- **filter क्रम स्पष्ट बनाएँ।** त्रुटि हैंडलिंग आमतौर पर सबसे बाहर जाती है, फिर लॉगिंग और tracing, फिर प्रमाणीकरण, फिर प्राधिकरण, फिर ट्रांज़ैक्शन। वह क्रम एक सूची में लिखें।
- **साफ़ तरीके से बीच में रोकें।** एक अनुरोध अस्वीकार करने वाला filter throw करने के बजाय एक परिणाम लौटाता है, ताकि बाहरी filters फिर भी लॉग और response को सजा सकें।
- **स्थिर routes को प्राथमिकता दें।** लुकअप टेबल तेज़, grep करने योग्य, और सुरक्षित हैं। URL segments से क्लास नाम बनाना path-manipulation बग और आश्चर्यों को आमंत्रित करता है।
- **दो परतों में टेस्ट करें।** हर command का हाथ से बने context के साथ unit-test करें। फिर routing और filter क्रम सत्यापित करने के लिए front controller के ज़रिए कुछ end-to-end tests चलाएँ।
- **हर-अनुरोध allocation पर नज़र रखें।** filter pipeline को हर अनुरोध पर बनाने के बजाय startup पर एक बार जोड़ना hot paths में एक आसान जीत है।

## ज्ञात उपयोग

- Spring MVC का `DispatcherServlet` एक पाठ्यपुस्तक front controller है: एक servlet अनुरोध प्राप्त करता है और handler mappings, handler adapters, और view resolvers को सौंपता है।
- ASP.NET Core हर अनुरोध को एक controller action या minimal API handler चलाने से पहले एक middleware pipeline और endpoint routing से भेजता है।
- Node.js में Express, Koa, और Fastify सभी अनुरोधों को एक क्रमित middleware stack वाले एक एप्लिकेशन ऑब्जेक्ट से भेजते हैं।
- Ruby on Rails अनुरोधों को Rack middleware से होकर अपने router में भेजता है, जो controller actions को dispatch करता है।
- Symfony और Laravel जैसे PHP फ़्रेमवर्क अनुरोधों को एक अकेले `index.php` प्रवेश बिंदु और एक HTTP kernel से भेजते हैं; PSR-15 middleware अनुबंध को मानकीकृत करता है।

## संबंधित पैटर्न

- [पेज कंट्रोलर](../पेज-कंट्रोलर/): विकल्प, हर पेज या action के लिए एक controller; सरल, लेकिन साझा लॉजिक विरासत में लेना या दोहराना होगा।
- [एप्लिकेशन कंट्रोलर](../एप्लिकेशन-कंट्रोलर/): स्क्रीन प्रवाह तय करता है और अगला कौन सा view आता है; एक front controller अक्सर एक को सौंपता है।
- [कमांड](../कमांड/): उन handlers का सामान्य आकार जिन्हें front controller dispatch करता है।
- [इंटरसेप्टर](../इंटरसेप्टर/): pipeline में पूर्व- और पश्च-प्रसंस्करण लगाने का तंत्र।
- [चेन ऑफ़ रिस्पॉन्सिबिलिटी](../चेन-ऑफ़-रिस्पॉन्सिबिलिटी/): अधिकांश filter और middleware श्रृंखलाओं के पीछे की संरचना।
- [मॉडल-व्यू-कंट्रोलर](../मॉडल-व्यू-कंट्रोलर/): front controller वेब MVC फ़्रेमवर्क का “controller” इनपुट पक्ष है।
- [टेम्पलेट व्यू](../टेम्पलेट-व्यू/): dispatch किया command जो लौटाता है उसे render करने का एक आम तरीका।
- [API गेटवे](../api-गेटवे/): कई सर्विस के सामने एक अकेला प्रवेश बिंदु, एक एप्लिकेशन के अंदर के बजाय नेटवर्क स्तर पर काम करता है।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, अध्याय 14, “Web Presentation Patterns”। <https://martinfowler.com/books/eaa.html>
- Martin Fowler, “Front Controller”, PoEAA कैटलॉग। <https://martinfowler.com/eaaCatalog/frontController.html>
- Deepak Alur, John Crupi और Dan Malks, *Core J2EE Patterns: Best Practices and Design Strategies*, दूसरा संस्करण, Prentice Hall, 2003।
- Oracle, “Core J2EE Patterns: Front Controller”। <https://www.oracle.com/java/technologies/front-controller.html>
- Oracle, “Core J2EE Patterns: Intercepting Filter”। <https://www.oracle.com/java/technologies/intercepting-filter.html>
- Spring Framework reference, “DispatcherServlet”। <https://docs.spring.io/spring-framework/reference/web/webmvc/mvc-servlet.html>
- Microsoft, “ASP.NET Core Middleware”। <https://learn.microsoft.com/en-us/aspnet/core/fundamentals/middleware/>
- PHP-FIG, “PSR-15: HTTP Server Request Handlers”। <https://www.php-fig.org/psr/psr-15/>
- Wikipedia, “Front controller”। <https://en.wikipedia.org/wiki/Front_controller>
