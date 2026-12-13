---
title: पेज कंट्रोलर
slug: पेज-कंट्रोलर
category: enterprise-application
kind: pattern
summary: एक वेब साइट के हर पेज या action को उसके अपने controller ऑब्जेक्ट से संभालें जो अनुरोध पढ़ता है, डोमेन को कॉल करता है, और view चुनता है।
aliases:
  - पेज कंट्रोलर
  - पेज हैंडलर
  - Page Handler
  - Code-Behind
tags:
  - web
  - presentation
  - model-view-controller
  - http
related:
  - फ़्रंट-कंट्रोलर
  - एप्लिकेशन-कंट्रोलर
  - मॉडल-व्यू-कंट्रोलर
  - टेम्पलेट-व्यू
  - ट्रांसफ़ॉर्म-व्यू
  - सर्विस-लेयर
  - टू-स्टेप-व्यू
---
# पेज कंट्रोलर

## सारांश

एक Page Controller एक ऑब्जेक्ट (या मॉड्यूल) है जो एक वेब साइट पर एक विशिष्ट पेज या action के अनुरोधों को संभालता है। यह अनुरोध को decode करता है, काम करने के लिए model को कॉल करता है, और response render करने वाले view को चुनता और भरता है। वेब सर्वर या routing परत हर URL को उसके अपने page controller से मैप करती है, इसलिए कोड की संरचना साइट की संरचना का प्रतिबिंब है।

## अन्य नाम

पेज हैंडलर। ASP.NET Web Forms में हर पेज की code-behind क्लास यह भूमिका निभाती है, और ASP.NET Core Razor Pages इसे एक page model कहता है। फ़ाइल-आधारित routing फ़्रेमवर्क हर फ़ाइल को एक route या page module कहते हैं।

## उद्देश्य

एक वेब साइट पर हर पेज या action को उसके इनपुट हैंडलिंग और नियंत्रण लॉजिक के लिए एक स्पष्ट जगह दें, उस डोमेन लॉजिक से अलग जिसे वह कॉल करता है और उस template से अलग जो उसका आउटपुट render करता है।

## समस्या

आप एक स्टोर का खाता क्षेत्र बना रहे हैं। एक ऑर्डर सूची पेज है, एक “ऑर्डर रद्द करें” बटन वाला एक ऑर्डर विवरण पेज, और एक संपादन फ़ॉर्म वाली एक पता पुस्तिका। हर एक का सबसे पहला संस्करण एक अकेला सर्वर पेज है, [PHP](https://en.wikipedia.org/wiki/PHP), [JavaServer Pages](https://en.wikipedia.org/wiki/JavaServer_Pages), और [Active Server Pages](https://en.wikipedia.org/wiki/Active_Server_Pages) की परंपरा में: कोड मिला एक template जो query parameters पढ़ता है, एक डेटाबेस कनेक्शन खोलता है, जाँचता है कि ऑर्डर साइन-इन ग्राहक का है, और HTML छापता है।

यह कुछ समय तक काम करता है। फिर रद्द बटन को इनपुट सत्यापित करना, refund के लिए भुगतान प्रदाता को कॉल करना, अगर ऑर्डर पहले ही ship हो चुका है तो एक त्रुटि संदेश दिखाना, और बाद में redirect करना चाहिए ताकि ब्राउज़र refresh करने से दो बार रद्द न हो। template में शर्तें बढ़ती हैं, स्वामित्व जाँच तीन पेजों में copy-paste होती है, और HTML संपादित करने वाला डिज़ाइनर refund लॉजिक तोड़ता रहता है। कोई भी पेज render किए बिना “ship हुए ऑर्डर के लिए रद्द विफल होता है” टेस्ट नहीं कर सकता।

आप चाहते हैं कि एक अनुरोध की व्याख्या करने वाला कोड HTML के अलावा कहीं और रहे, और आप चाहते हैं कि हर पेज का लॉजिक खोजना आसान हो: ऑर्डर विवरण पेज का लॉजिक ऑर्डर विवरण पेज के controller में होना चाहिए।

## संदर्भ और प्रभावी कारक

- **वेब साइटें पेज और actions के रूप में संगठित हैं।** डेवलपर, टेस्टर, और सपोर्ट स्टाफ़ “ऑर्डर विवरण पेज” सोचते हैं, इसलिए उस तरह संगठित कोड में नेविगेट करना आसान है।
- **अनुरोध हैंडलिंग नियंत्रण लॉजिक है, प्रस्तुति नहीं।** parameters parse करना, अनुमतियाँ जाँचना, सर्विस कॉल करना, और क्या दिखाना है चुनना templates में नहीं आते।
- **पेजों में आम व्यवहार मौजूद है।** प्रमाणीकरण, त्रुटि हैंडलिंग, और layout लगभग हर जगह लागू होते हैं और कॉपी नहीं होने चाहिए।
- **अधिकांश पेज सरल हैं।** “इसे लोड करो और दिखाओ” के लिए एक भारी dispatch आर्किटेक्चर अति है।
- **नेविगेशन प्रवाह जटिल हो सकता है।** wizards और बहु-चरणीय checkouts पेज-दर-पेज लॉजिक को सुसंगत रखना कठिन बनाते हैं।
- **HTTP के नियम हैं।** `GET` दोहराने के लिए सुरक्षित होना चाहिए; स्टेट बदलने वाले actions को `POST` उपयोग करना चाहिए और आमतौर पर बाद में redirect करना चाहिए।

## समाधान

हर तार्किक पेज या action के लिए एक controller बनाएँ। routing परत, चाहे वेब सर्वर, एक फ़्रेमवर्क की फ़ाइल-आधारित routing, या एक सरल टेबल, हर URL को उसके controller से मैप करती है। controller:

1. अनुरोध decode करता है: path parameters, query string, फ़ॉर्म फ़ील्ड, और session;
2. कोई भी पेज-विशिष्ट जाँच करता है, जैसे क्या यह ग्राहक यह ऑर्डर देख सकता है;
3. डेटा पढ़ने या एक action करने के लिए model को कॉल करता है, आमतौर पर एक [सर्विस लेयर](../सर्विस-लेयर/) के ज़रिए;
4. एक view चुनता है और उसे वह डेटा पास करता है जिसकी उसे ज़रूरत है, या redirect करता है।

view, आमतौर पर एक [टेम्पलेट व्यू](../टेम्पलेट-व्यू/), केवल render करता है। model HTTP के बारे में कुछ नहीं जानता। साझा व्यवहार एक आधार क्लास या सहायक फ़ंक्शनों में जाता है जिन्हें हर page controller उपयोग करता है, एक केंद्रीय dispatcher में नहीं।

यह [मॉडल-व्यू-कंट्रोलर](../मॉडल-व्यू-कंट्रोलर/) का controller है जैसा वेब के सर्वर पक्ष पर सबसे अधिक लागू होता है, हर widget के बजाय हर पेज के लिए एक controller के साथ।

प्रतिभागी हैं:

- **Page controller**: हर पेज या action के लिए एक; अनुरोध संभालता है और response चुनता है।
- **Model**: डोमेन ऑब्जेक्ट और सर्विस जो वास्तविक काम करते हैं।
- **View**: एक template जो controller द्वारा सौंपे गए डेटा को render करता है।
- **Router**: URLs को page controllers से मैप करता है; अक्सर वेब सर्वर या फ़्रेमवर्क द्वारा प्रदान किया जाता है।
- **सहायक या आधार क्लास**: प्रमाणीकरण, त्रुटि पेज, और layout जैसी साझा अनुरोध हैंडलिंग।

## संरचना

```mermaid
sequenceDiagram
    participant Browser
    participant Router
    participant Ctrl as OrderDetailsPage
    participant Svc as OrderService
    participant View as orderDetailsView
    Browser->>Router: GET /account/orders/42
    Router->>Ctrl: get(request, { orderId: "42" })
    Ctrl->>Svc: getOrderForCustomer("42", customerId)
    Svc-->>Ctrl: order
    Ctrl->>View: render({ order, flash })
    View-->>Ctrl: HTML
    Ctrl-->>Browser: 200 OK
    Browser->>Router: POST /account/orders/42/cancel
    Router->>Ctrl: post(request, { orderId: "42" })
    Ctrl->>Svc: cancelOrder("42", customerId)
    Ctrl-->>Browser: 303 See Other to /account/orders/42
```

router केवल URL के आधार पर तय करता है कि किस page controller को अनुरोध मिलता है। ऑर्डर विवरण controller उस पेज के लिए प्रदर्शन (`GET`) और रद्द action (`POST`) दोनों का मालिक है। `GET` पर यह डेटा लाता है और एक template render करता है। `POST` पर यह action करता है और redirect करता है, [Post/Redirect/Get](https://en.wikipedia.org/wiki/Post/Redirect/Get) परिपाटी का पालन करते हुए ताकि एक ब्राउज़र refresh रद्दीकरण न दोहराए।

## उदाहरण

यह उदाहरण मानक Fetch API `Request` और `Response` टाइप उपयोग करता है, जो Node.js, Deno, Bun, और edge runtimes सभी देते हैं, और कोई फ़्रेमवर्क नहीं। पहले, साझा हिस्से: एक page controller इंटरफ़ेस, एक सहायक आधार क्लास, और एक न्यूनतम router।

```typescript
// web/page-controller.ts
export type Params = Record<string, string>;

export interface Session {
  customerId: string;
  flash?: string;
}

export interface PageController {
  get?(request: Request, params: Params, session: Session): Promise<Response>;
  post?(request: Request, params: Params, session: Session): Promise<Response>;
}

export abstract class BasePage {
  protected html(body: string, status = 200): Response {
    return new Response(body, { status, headers: { "content-type": "text/html; charset=utf-8" } });
  }

  protected redirect(location: string): Response {
    return new Response(null, { status: 303, headers: { location } });
  }

  protected notFound(): Response {
    return this.html("<h1>Not found</h1>", 404);
  }
}

export class NotFoundError extends Error {}
export class DomainRuleError extends Error {}

export const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
```

model एक सर्विस है जिसे controllers कॉल करते हैं। यह अनुरोधों या HTML के बारे में कुछ नहीं जानती:

```typescript
// domain/order-service.ts
export interface OrderView {
  id: string;
  status: "paid" | "shipped" | "cancelled";
  placedAt: Date;
  totalCents: number;
  lines: { name: string; quantity: number }[];
}

export interface OrderService {
  listForCustomer(customerId: string): Promise<OrderView[]>;
  getForCustomer(orderId: string, customerId: string): Promise<OrderView>; // throws NotFoundError
  cancel(orderId: string, customerId: string): Promise<void>;               // throws DomainRuleError
}
```

हर पेज को उसका अपना controller मिलता है। ऑर्डर विवरण controller ऑर्डर दिखाना और रद्द action संभालता है, और rendering एक template फ़ंक्शन को सौंपता है:

```typescript
// web/pages/order-details-page.ts
const money = (cents: number) => `$${(cents / 100).toFixed(2)}`;

function orderDetailsView(order: OrderView, flash?: string): string {
  const lines = order.lines
    .map((l) => `<li>${escapeHtml(l.name)} &times; ${l.quantity}</li>`)
    .join("");
  const cancelForm =
    order.status === "paid"
      ? `<form method="post" action="/account/orders/${encodeURIComponent(order.id)}/cancel">
           <button>Cancel order</button>
         </form>`
      : "";
  return `<h1>Order ${escapeHtml(order.id)}</h1>
    ${flash ? `<p class="flash">${escapeHtml(flash)}</p>` : ""}
    <p>Status: ${order.status}. Total: ${money(order.totalCents)}</p>
    <ul>${lines}</ul>
    ${cancelForm}`;
}

export class OrderDetailsPage extends BasePage {
  constructor(private readonly orders: OrderService) {
    super();
  }

  async get(_request: Request, params: Params, session: Session): Promise<Response> {
    try {
      const order = await this.orders.getForCustomer(params.orderId!, session.customerId);
      const flash = session.flash;
      session.flash = undefined;
      return this.html(orderDetailsView(order, flash));
    } catch (error) {
      if (error instanceof NotFoundError) return this.notFound();
      throw error;
    }
  }

  async post(_request: Request, params: Params, session: Session): Promise<Response> {
    const orderId = params.orderId!;
    try {
      await this.orders.cancel(orderId, session.customerId);
      session.flash = "Your order has been canceled and a refund is on its way.";
    } catch (error) {
      if (error instanceof NotFoundError) return this.notFound();
      if (!(error instanceof DomainRuleError)) throw error;
      session.flash = error.message;
    }
    return this.redirect(`/account/orders/${encodeURIComponent(orderId)}`);
  }
}

// web/pages/order-list-page.ts
export class OrderListPage extends BasePage {
  constructor(private readonly orders: OrderService) {
    super();
  }

  async get(_request: Request, _params: Params, session: Session): Promise<Response> {
    const orders = await this.orders.listForCustomer(session.customerId);
    const rows = orders
      .map((o) => `<li><a href="/account/orders/${encodeURIComponent(o.id)}">${escapeHtml(o.id)}</a>
        ${o.placedAt.toDateString()}, ${money(o.totalCents)}, ${o.status}</li>`)
      .join("");
    return this.html(`<h1>Your orders</h1><ul>${rows}</ul>`);
  }
}
```

अंत में, routing टेबल URLs को page controllers से मैप करती है। कई फ़्रेमवर्क में यह टेबल फ़ाइल सिस्टम में निहित है; यहाँ यह एक छोटी सूची है:

```typescript
// web/server.ts
interface Route {
  pattern: RegExp;
  page: PageController;
}

export function createHandler(orders: OrderService, loadSession: (r: Request) => Promise<Session>) {
  const details = new OrderDetailsPage(orders);
  const routes: Route[] = [
    { pattern: /^\/account\/orders$/, page: new OrderListPage(orders) },
    { pattern: /^\/account\/orders\/(?<orderId>[\w-]+)$/, page: details },
    { pattern: /^\/account\/orders\/(?<orderId>[\w-]+)\/cancel$/, page: { post: details.post.bind(details) } },
  ];

  return async (request: Request): Promise<Response> => {
    const { pathname } = new URL(request.url);
    for (const { pattern, page } of routes) {
      const match = pattern.exec(pathname);
      if (!match) continue;
      const handler = request.method === "GET" ? page.get : request.method === "POST" ? page.post : undefined;
      if (!handler) return new Response("Method not allowed", { status: 405 });
      const session = await loadSession(request);
      return handler.call(page, request, { ...match.groups }, session);
    }
    return new Response("Not found", { status: 404 });
  };
}

// With Deno: Deno.serve(createHandler(orderService, sessions.load));
// With Bun:  Bun.serve({ fetch: createHandler(orderService, sessions.load) });
```

एक page controller को टेस्ट करने के लिए किसी सर्वर की ज़रूरत नहीं: इसे एक नक़ली `OrderService` के साथ बनाएँ, एक `Request` के साथ `post` कॉल करें, और `Response` स्थिति और `location` header पर assert करें। डोमेन नियम (“ship हुए ऑर्डर रद्द नहीं किए जा सकते”) सर्विस के विरुद्ध अलग से टेस्ट होता है, बिना किसी HTTP के।

## कब उपयोग करें

- साइट का लॉजिक स्वाभाविक रूप से पेज और actions से मैप होता है, और अधिकांश पेजों का सीधा “लोड करो और दिखाओ” या “सबमिट करो और redirect करो” व्यवहार है।
- आप चाहते हैं कि एक नया डेवलपर एक पेज का कोड उसका URL देखकर खोजे।
- आप फ़ाइल-आधारित routing या page models वाला एक फ़्रेमवर्क (Razor Pages, Next.js, SvelteKit, Remix) उपयोग कर रहे हैं जो पहले से यह संरचना लागू करता है।
- पेज अपनी निर्भरताओं और लॉजिक में इतने भिन्न हैं कि एक अकेला केंद्रीय dispatcher एक बड़ा switch स्टेटमेंट होगा।
- आप लॉजिक को सर्वर पेजों और templates से टेस्ट योग्य कोड में ले जाना चाहते हैं, एक समय में एक पेज।

## कब उपयोग न करें

- हर अनुरोध को एक ही जटिल pipeline (सुरक्षा, स्थानीयकरण, tenant समाधान, ऑडिटिंग) से गुज़रना होगा और सहायक भुलाए जा रहे हैं। एक [फ़्रंट कंट्रोलर](../फ़्रंट-कंट्रोलर/) उस pipeline को एक जगह रखता है।
- नेविगेशन एक जटिल प्रवाह है, जैसे एक बहु-चरणीय checkout जिसकी अगली स्क्रीन स्टेट पर निर्भर है। प्रवाह लॉजिक को एक [एप्लिकेशन कंट्रोलर](../एप्लिकेशन-कंट्रोलर/) में रखें ताकि page controllers हर एक उसका हिस्सा encode न करें।
- आप बिना पेजों का एक JSON API बना रहे हैं। resource-उन्मुख handlers या middleware वाला एक router एक पेज रूपक से बेहतर फ़िट होता है।
- पेज एक समृद्ध client-side एप्लिकेशन है। सर्वर डेटा परोसता है, और “पेज” लॉजिक client components में रहता है।
- controllers हर एक एक template को आगे भेजने वाली एक पंक्ति होंगे। स्थिर पेज या सादे templates पर्याप्त हैं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| कोड संरचना साइट संरचना का प्रतिबिंब है, इसलिए एक पेज का लॉजिक खोजना आसान है | साझा व्यवहार हर controller द्वारा खींचा जाना चाहिए और भुलाया जा सकता है |
| सरल और सीधा; थोड़ी फ़्रेमवर्क मशीनरी चाहिए | साझा व्यवहार के लिए आधार-क्लास पदानुक्रम गहरे और कठोर हो जाते हैं |
| हर पेज को अलगाव में टेस्ट और बदला जा सकता है | जटिल नेविगेशन लॉजिक कई controllers में फैलता है |
| अनुरोध हैंडलिंग को templates से और HTTP को डोमेन से बाहर रखता है | कई छोटे controllers; समान पेज कोड डुप्लिकेट करते हैं |
| फ़ाइल-आधारित routing और क्रमिक अपनाने के साथ काम करता है | क्रॉस-कटिंग बदलाव (एक नई सुरक्षा जाँच) हर controller को छूते हैं |

केंद्रीय तनाव स्थानीयता और केंद्रीय नियंत्रण के बीच है। Page Controller हर पेज की हैंडलिंग को ठीक वहाँ रखता है जहाँ आप उसे खोजेंगे, जो सरल साइटों को सरल रखता है। इसमें उन चीज़ों के लिए कोई अकेली जगह नहीं जो हर अनुरोध पर लागू होती हैं, इसलिए उन्हें हर controller में याद रखना होगा या एक आधार क्लास से विरासत में लेना होगा। Front Controller उल्टा सौदा करता है। व्यवहार में, अधिकांश आधुनिक फ़्रेमवर्क दोनों को मिलाते हैं: एक front controller (फ़्रेमवर्क का अनुरोध pipeline और middleware) साझा व्यवहार चलाता है, और फिर पेज-स्तरीय handlers को भेजता है जो ठीक page controllers जैसे दिखते हैं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **controllers को पतला रखें।** एक page controller इनपुट decode करता है, एक या दो सर्विस मेथड कॉल करता है, और एक view चुनता है। अगर इसमें बिज़नेस नियम हैं, तो उन्हें model में ले जाएँ।
- **साझा व्यवहार के लिए composition को प्राथमिकता दें।** प्रमाणीकरण और त्रुटि हैंडलिंग के लिए middleware, decorators, या सहायक फ़ंक्शन एक गहरे `BasePage` पदानुक्रम से बेहतर जुड़ते हैं।
- **HTTP अर्थ का पालन करें।** पठन के लिए `GET` और बदलावों के लिए `POST` उपयोग करें, एक सफल `POST` के बाद redirect करें, और उचित स्थिति कोड लौटाएँ (ग़ायब के लिए `404`, निषिद्ध के लिए `403`, एक फ़ॉर्म के बाद redirects के लिए `303`)।
- **view जो कुछ render करता है सब escape करें।** एक छोटा हाथ से बना template भी, जैसा ऊपर वाला, cross-site scripting रोकने के लिए उपयोगकर्ता डेटा escape करना चाहिए। वास्तविक template इंजन यह डिफ़ॉल्ट रूप से करते हैं।
- **स्टेट बदलने वाले actions की रक्षा करें।** `POST` करने वाले फ़ॉर्म को cross-site request forgery से सुरक्षा चाहिए, आमतौर पर साझा middleware द्वारा जाँचा गया एक token।
- **तय करें कि एक “पेज” क्या है।** Fowler हर पेज या हर action के लिए एक controller की अनुमति देते हैं। एक पेज के प्रदर्शन और उसके फ़ॉर्म actions को एक controller में समूहित करना, जैसा ऊपर, संबंधित कोड को साथ रखता है।
- **दो स्तरों पर टेस्ट करें।** नक़ली सर्विस के साथ controllers का unit test करें और `Response` की जाँच करें। integration tests में router के ज़रिए कुछ पूर्ण अनुरोध चलाएँ।

## ज्ञात उपयोग

- ASP.NET Core Razor Pages हर पेज को एक page model क्लास के साथ जोड़ता है जिसके `OnGet` और `OnPost` handlers पेज का नियंत्रण लॉजिक लागू करते हैं।
- ASP.NET Web Forms हर `.aspx` पेज के लिए एक code-behind क्लास उपयोग करता था।
- JSP views के साथ जोड़े गए Java servlets, हर पेज या action के लिए एक servlet, Fowler की कैटलॉग प्रविष्टि में वर्णित क्लासिक Java रूप था।
- Next.js का Pages Router `pages/` के तहत हर फ़ाइल को एक route से मैप करता है, `getServerSideProps` उस पेज के लिए डेटा लोड करता है।
- Remix और React Router route modules हर route के लिए पठन के लिए एक `loader` और फ़ॉर्म सबमिशन के लिए एक `action` export करते हैं।
- SvelteKit की `+page.server.ts` फ़ाइलें हर पेज के लिए एक `load` फ़ंक्शन और फ़ॉर्म `actions` export करती हैं।

## संबंधित पैटर्न

- [फ़्रंट कंट्रोलर](../फ़्रंट-कंट्रोलर/): सभी अनुरोधों के लिए एक handler जो commands को भेजता है; मुख्य विकल्प, और अक्सर पेज-स्तरीय handlers के साथ मिलाया जाता है।
- [एप्लिकेशन कंट्रोलर](../एप्लिकेशन-कंट्रोलर/): स्क्रीन प्रवाह और नेविगेशन निर्णयों को केंद्रीकृत करता है जिन्हें page controllers अन्यथा बिखेर देंगे।
- [मॉडल-व्यू-कंट्रोलर](../मॉडल-व्यू-कंट्रोलर/): व्यापक पैटर्न; Page Controller उसका सर्वर-पक्ष वेब रूप है, हर पेज के लिए एक controller।
- [टेम्पलेट व्यू](../टेम्पलेट-व्यू/): एक page controller के लिए सामान्य view, डेटा के लिए markers वाला एक HTML template।
- [ट्रांसफ़ॉर्म व्यू](../ट्रांसफ़ॉर्म-व्यू/): एक वैकल्पिक view शैली जो डोमेन डेटा को तत्व-दर-तत्व HTML में बदलती है।
- [टू स्टेप व्यू](../टू-स्टेप-व्यू/): पहले एक तार्किक पेज render करता है और दूसरे एक साइटव्यापी layout लागू करता है, जो page controllers के views को सुसंगत रखता है।
- [सर्विस लेयर](../सर्विस-लेयर/): वह model इंटरफ़ेस जिसे page controllers कॉल करते हैं, बिज़नेस लॉजिक को वेब परत से बाहर रखते हुए।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002। मूल कैटलॉग प्रविष्टि, सर्वर पेज और script handler भिन्नताओं के साथ। <https://martinfowler.com/books/eaa.html>
- Martin Fowler, “Page Controller”, Catalog of Patterns of Enterprise Application Architecture। <https://martinfowler.com/eaaCatalog/pageController.html>
- Deepak Alur, John Crupi और Dan Malks, *Core J2EE Patterns: Best Practices and Design Strategies*, दूसरा संस्करण, Prentice Hall, 2003। Front Controller और संबंधित web-tier पैटर्न को कवर करती है जिनसे Page Controller की आमतौर पर तुलना होती है।
- Microsoft, “Razor Pages architecture and concepts in ASP.NET Core”। <https://learn.microsoft.com/en-us/aspnet/core/razor-pages/>
- Next.js दस्तावेज़ीकरण, “Pages Router”। <https://nextjs.org/docs/pages>
- SvelteKit दस्तावेज़ीकरण, “Routing”। <https://svelte.dev/docs/kit/routing>
- Remix दस्तावेज़ीकरण, “loader”। <https://remix.run/docs/en/main/route/loader>
- Wikipedia, “Model-view-controller”। <https://en.wikipedia.org/wiki/Model%E2%80%93view%E2%80%93controller>
- Wikipedia, “Post/Redirect/Get”। <https://en.wikipedia.org/wiki/Post/Redirect/Get>
