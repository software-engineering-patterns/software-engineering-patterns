---
title: प्रॉब्लम डिटेल्स
slug: प्रॉब्लम-डिटेल्स
category: api-design
kind: pattern
summary: HTTP API त्रुटियों को एक मानक, machine-पठनीय JSON आकार में रिपोर्ट करें जिसमें एक type URI, title, status, detail, और वैकल्पिक extension fields हों।
aliases:
  - प्रॉब्लम डिटेल्स
  - समस्या विवरण
  - प्रॉब्लम जेसन
  - आरएफ़सी 9457 त्रुटियाँ
  - त्रुटि रिपोर्ट
  - Problem Details
  - Problem JSON
  - RFC 9457 errors
  - Error Report
tags:
  - http
  - rest
  - error-handling
  - interoperability
related:
  - रिज़ल्ट-टाइप
  - एरर-छिपाना
  - इनपुट-वैलिडेशन
  - फ़ेल-फ़ास्ट
  - कंटेंट-नेगोशिएशन
  - बैच-रिक्वेस्ट
  - कंडीशनल-रिक्वेस्ट
  - api-वर्ज़निंग
---
# प्रॉब्लम डिटेल्स

## सारांश

Problem Details एक HTTP त्रुटि response की body के लिए एक मानक प्रारूप है, जो RFC 9457 में परिभाषित है। हर त्रुटि एक JSON (या XML) object है जिसमें समस्या के प्रकार की पहचान करने वाला एक `type` URI, एक छोटा `title`, `status` code, एक मानव-पठनीय `detail`, इस घटना की पहचान करने वाला एक `instance`, और कोई भी extension members होते हैं जिन्हें समस्या प्रकार परिभाषित करता है। clients को सभी त्रुटियों के लिए एक parser मिलता है और वे संदेश strings खुरचने के बजाय `type` पर शाखा कर सकते हैं।

## अन्य नाम

प्रॉब्लम जेसन (Problem JSON, media type `application/problem+json` से), RFC 7807 त्रुटियाँ (पहले का RFC, अब RFC 9457 द्वारा अप्रचलित), और *Patterns for API Design* में त्रुटि रिपोर्ट (Error Report)।

## उद्देश्य

HTTP APIs को एक अकेला, दस्तावेज़ित, machine-पठनीय त्रुटि आकार दें, ताकि clients विशिष्ट समस्याओं पर programmatically प्रतिक्रिया कर सकें, मनुष्य उन्हें समझ सकें, और एक संगठन में हर सर्विस अपना त्रुटि envelope गढ़ना बंद करे।

## समस्या

एक payments platform एक दर्जन सर्विसों तक बढ़ गया है। checkout integrate करती एक mobile टीम उन त्रुटि bodies को इकट्ठा करती है जो वह देखती है:

```text
{"error": "card_declined"}
{"errors": [{"code": 1042, "msg": "Invalid amount"}]}
{"success": false, "message": "Customer not found"}
<html><body><h1>502 Bad Gateway</h1></body></html>
"Something went wrong"
```

हर सर्विस ने अपना आकार चुना। client में पाँच त्रुटि parsers हैं, और उनमें से दो अंग्रेज़ी संदेश पाठ पर मेल करते हैं, जो पिछले महीने टूट गया जब किसी ने एक typo ठीक किया। सत्यापन त्रुटियों को form fields पर map नहीं किया जा सकता क्योंकि केवल एक सर्विस कहती है कि कौन सा field विफल हुआ। support एक उपयोगकर्ता के त्रुटि screenshot को एक log पंक्ति से सहसंबंधित नहीं कर सकता क्योंकि body में कुछ भी घटना की पहचान नहीं करता। जब सबके सामने एक gateway अपना HTML त्रुटि पृष्ठ लौटाता है, app इसे JSON के रूप में parse करने की कोशिश में crash होता है।

अकेला status code पर्याप्त नहीं। “403 Forbidden” का मतलब हो सकता है “आपकी योजना में यह सुविधा शामिल नहीं”, “आपका खाता निलंबित है”, या “यह card दूसरे ग्राहक का है”, और client को हर मामले में कुछ अलग करना चाहिए।

## संदर्भ और प्रभावी कारक

- **status codes मोटे हैं।** उनमें से कुछ दर्जन हैं और हज़ारों अलग समस्याएँ।
- **clients को स्थिर पहचानकर्ता चाहिए।** मानव-पठनीय पाठ पर मेल करना तब टूटता है जब शब्दांकन या भाषा बदलती है।
- **मनुष्यों को स्पष्टीकरण चाहिए।** एक integration debug करते developers एक पठनीय वाक्य और दस्तावेज़ीकरण का एक link चाहते हैं।
- **कुछ समस्याएँ डेटा वहन करती हैं।** एक सत्यापन विफलता को कहना चाहिए कि कौन से fields विफल हुए; एक out-of-credit त्रुटि में balance शामिल हो सकता है।
- **त्रुटियों को internals लीक नहीं करने चाहिए।** त्रुटि bodies में stack traces, SQL, और hostnames एक सुरक्षा जोखिम हैं।
- **कई टीमें, एक platform।** एक साझा मानक के बिना, हर टीम थोड़ा अलग envelope गढ़ती है।
- **मध्यस्थ भी त्रुटियाँ उत्पन्न करते हैं।** gateways, load balancers, और frameworks अपने त्रुटि responses उत्पन्न करते हैं।

## समाधान

हर त्रुटि को media type `application/problem+json` और इन मानक members से बनी एक body के साथ लौटाएँ:

- **`type`**: एक URI संदर्भ जो समस्या प्रकार की पहचान करता है, जैसे `https://api.example.com/problems/insufficient-funds`। यह स्थिर, machine-पठनीय पहचानकर्ता है जिस पर clients शाखा करते हैं। आदर्श रूप से यह दस्तावेज़ीकरण पर resolve होता है। अनुपस्थित होने पर, यह `about:blank` पर default होता है, जिसका मतलब है “status code से अधिक विशिष्ट कुछ नहीं”।
- **`title`**: समस्या प्रकार का एक छोटा, मानव-पठनीय सारांश। इसे घटना से घटना तक नहीं बदलना चाहिए।
- **`status`**: HTTP status code, सुविधा के लिए दोहराया जब body को इसके headers के बिना log या आगे भेजा जाता है।
- **`detail`**: इस विशिष्ट घटना का एक मानव-पठनीय स्पष्टीकरण। clients को इसे parse नहीं करना चाहिए।
- **`instance`**: इस घटना की पहचान करने वाला एक URI संदर्भ, support और log सहसंबंध के लिए उपयोगी।

एक **समस्या प्रकार** **extension members** परिभाषित कर सकता है: एक दस्तावेज़ित अर्थ वाले अतिरिक्त fields, जैसे एक out-of-credit समस्या के लिए `balance` और `accounts`, या field-स्तर सत्यापन विफलताओं का एक `errors` array। clients को उन extensions को अनदेखा करना चाहिए जिन्हें वे नहीं पहचानते, इसलिए आप किसी को तोड़े बिना उन्हें जोड़ सकते हैं।

प्रतिभागी हैं:

- **Problem type registry**: `type` URIs की दस्तावेज़ित सूची जिसे आपका API लौटा सकता है, उनके titles, status codes, और extensions के साथ। IANA भी RFC 9457 के तहत आम समस्या प्रकारों की एक registry रखता है।
- **Domain errors**: सर्विस में exceptions या परिणाम मान जो एक समस्या प्रकार और घटना विवरण वहन करते हैं।
- **Error mapper**: एक जगह, आमतौर पर middleware, जो domain त्रुटियों और अप्रत्याशित exceptions को समस्या responses में बदलती है, और कुछ नहीं।
- **Client error handler**: किसी भी `application/problem+json` body को parse करता है और `type` पर भेजता है।

## संरचना

```mermaid
flowchart LR
    H[Route handler] -->|throws| E{Error mapper}
    E -->|known ApiProblem| P1[problem+json: specific type, extensions]
    E -->|validation failure| P2[problem+json: validation type, errors array]
    E -->|unexpected error| P3[problem+json: about:blank 500, instance id only]
    E --> L[(Log with instance id and stack trace)]
    P1 --> C[Client: switch on type]
    P2 --> C
    P3 --> C
```

route handlers कभी स्वयं त्रुटि bodies नहीं लिखते। वे एक typed समस्या throw (या return) करते हैं, और error mapper इसे serialize करता है। ज्ञात समस्याएँ अपना विशिष्ट प्रकार और extensions रखती हैं। अप्रत्याशित exceptions body में बिना internals के एक सामान्य `500` बनते हैं, जबकि पूरा stack trace उसी `instance` पहचानकर्ता के तहत log में जाता है जो client देखता है। client के पास एक parser और `type` पर एक `switch` है।

## उदाहरण

checkout सर्विस अपने समस्या प्रकार एक बार परिभाषित करती है, उन्हें domain कोड से throw करती है, और सब कुछ एक middleware फ़ंक्शन में map करती है।

```typescript
export interface ProblemDocument {
  type: string;
  title: string;
  status: number;
  detail?: string;
  instance?: string;
  [extension: string]: unknown;
}

const PROBLEM_BASE = "https://api.example.com/problems";

export class ApiProblem extends Error {
  constructor(
    public readonly type: string,
    public readonly title: string,
    public readonly status: number,
    public readonly detail?: string,
    public readonly extensions: Record<string, unknown> = {},
  ) {
    super(detail ?? title);
  }
}

export class InsufficientFunds extends ApiProblem {
  constructor(balanceCents: number, requiredCents: number, accountUri: string) {
    super(
      `${PROBLEM_BASE}/insufficient-funds`,
      "Insufficient funds",
      403,
      `Balance is ${balanceCents} cents; this payment needs ${requiredCents} cents.`,
      { balanceCents, requiredCents, accounts: [accountUri] },
    );
  }
}

export interface FieldError {
  pointer: string; // JSON Pointer into the request body, for example "/amount"
  detail: string;
}

export class ValidationFailed extends ApiProblem {
  constructor(errors: FieldError[]) {
    super(`${PROBLEM_BASE}/validation-failed`, "Request body is invalid", 422,
      `${errors.length} field(s) failed validation.`, { errors });
  }
}

export function toProblemResponse(error: unknown, log: (entry: object) => void): Response {
  const instance = `urn:uuid:${crypto.randomUUID()}`;
  let body: ProblemDocument;

  if (error instanceof ApiProblem) {
    body = {
      ...error.extensions,
      type: error.type,
      title: error.title,
      status: error.status,
      detail: error.detail,
      instance,
    };
    log({ level: "info", instance, type: error.type });
  } else {
    // Never leak internals: the stack trace goes to the log, not the client.
    body = { type: "about:blank", title: "Internal Server Error", status: 500, instance };
    log({ level: "error", instance, error: error instanceof Error ? error.stack : String(error) });
  }

  return new Response(JSON.stringify(body), {
    status: body.status,
    headers: { "content-type": "application/problem+json" },
  });
}
```

एक route handler domain समस्याएँ throw करता है और बाक़ी mapper को करने देता है।

```typescript
interface PaymentRequest { amountCents: number; currency: string; accountId: string }

interface Ledger { balanceOf(accountId: string): Promise<number> }

function validate(input: Partial<PaymentRequest>): PaymentRequest {
  const errors: FieldError[] = [];
  if (!Number.isInteger(input.amountCents) || (input.amountCents ?? 0) <= 0) {
    errors.push({ pointer: "/amountCents", detail: "Must be a positive integer." });
  }
  if (!/^[A-Z]{3}$/.test(input.currency ?? "")) {
    errors.push({ pointer: "/currency", detail: "Must be an ISO 4217 code such as USD." });
  }
  if (!input.accountId) errors.push({ pointer: "/accountId", detail: "Required." });
  if (errors.length > 0) throw new ValidationFailed(errors);
  return input as PaymentRequest;
}

export async function createPayment(request: Request, ledger: Ledger): Promise<Response> {
  try {
    const payment = validate((await request.json()) as Partial<PaymentRequest>);
    const balance = await ledger.balanceOf(payment.accountId);
    if (balance < payment.amountCents) {
      throw new InsufficientFunds(balance, payment.amountCents, `/accounts/${payment.accountId}`);
    }
    // ... charge and persist
    return Response.json({ status: "accepted" }, { status: 201 });
  } catch (error) {
    return toProblemResponse(error, (entry) => console.log(JSON.stringify(entry)));
  }
}
```

client के पास ठीक एक त्रुटि पथ है। यह media type जाँचता है, इसलिए एक ग़लत व्यवहार करने वाले proxy से एक HTML पृष्ठ एक JSON parser को crash करने के बजाय एक सामान्य विफलता के रूप में संभाला जाता है।

```typescript
async function readProblem(response: Response): Promise<ProblemDocument> {
  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.startsWith("application/problem+json")) {
    return (await response.json()) as ProblemDocument;
  }
  return { type: "about:blank", title: response.statusText || "Error", status: response.status };
}

async function pay(payment: PaymentRequest, showFieldErrors: (errors: FieldError[]) => void): Promise<string> {
  const response = await fetch("https://api.example.com/v1/payments", {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, application/problem+json" },
    body: JSON.stringify(payment),
  });
  if (response.ok) return "Payment accepted";

  const problem = await readProblem(response);
  switch (problem.type) {
    case `${PROBLEM_BASE}/validation-failed`:
      showFieldErrors(problem.errors as FieldError[]);
      return "Please fix the highlighted fields";
    case `${PROBLEM_BASE}/insufficient-funds`:
      return `Top up your account: ${problem.detail}`;
    default:
      return `Payment failed (reference ${problem.instance ?? "none"})`;
  }
}
```

उपयोगकर्ता को दिखाया `instance` मान support को ठीक log पंक्ति खोजने देता है। सत्यापन `errors` extension JSON Pointers उपयोग करता है, वह दृष्टिकोण जिसे RFC 9457 स्वयं एक response में कई सत्यापन समस्याएँ रिपोर्ट करने के लिए दर्शाता है।

## कब उपयोग करें

- आप एक HTTP API बना रहे हैं, विशेष रूप से उन टीमों या कंपनियों द्वारा उपभोग किया जिन्हें आप नियंत्रित नहीं करते।
- कई सर्विसें या टीमें APIs उजागर करती हैं और आप उन सबमें एक त्रुटि आकार चाहते हैं।
- clients को एक status code साझा करने वाली अलग त्रुटियों पर अलग प्रतिक्रिया करनी है।
- सत्यापन विफलताओं को एक user interface में विशिष्ट इनपुट fields पर map करना है।
- support और operations को एक client-दृश्य त्रुटि को server logs से सहसंबंधित करना है।

## कब उपयोग न करें

- आपका API HTTP नहीं है। gRPC का typed details के साथ अपना `google.rpc.Status` मॉडल है, जो Google के AIP-193 में वर्णित है; protocol का native तंत्र उपयोग करें।
- आपके पास पहले से एक व्यापक रूप से अपनाया, दस्तावेज़ित त्रुटि प्रारूप है (उदाहरण के लिए, एक प्रकाशित platform मानक) और स्विच करना कई clients को तोड़ेगा। इसके बजाय [कंटेंट नेगोशिएशन](../कंटेंट-नेगोशिएशन/) के ज़रिए या एक नए [API संस्करण](../api-वर्ज़निंग/) में problem details देने पर विचार करें।
- “त्रुटि” एक सामान्य व्यावसायिक परिणाम है जिसकी client अपेक्षा करता है, जैसे “कोई मेल खाती उड़ानें नहीं”। इसे एक समस्या के रूप में नहीं, एक ख़ाली परिणाम वाले सफल response के रूप में लौटाएँ।
- एक अकेली प्रक्रिया के अंदर। कोड में exceptions या एक [रिज़ल्ट टाइप](../रिज़ल्ट-टाइप/) उपयोग करें और केवल HTTP सीमा पर problem details में बदलें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| हर सर्विस से हर त्रुटि के लिए एक parser | अनुशासन चाहिए: हर सर्विस और gateway को अनुपालन करना होगा |
| स्थिर `type` URIs नाज़ुक string मिलान को बदलते हैं | समस्या प्रकार API अनुबंध हैं और उन्हें दस्तावेज़ीकरण और versioning चाहिए |
| extensions clients को तोड़े बिना संरचित डेटा वहन करते हैं | उस डेटा के लिए `detail` का अति उपयोग आसान है जिसे clients फिर parse करेंगे |
| कई frameworks द्वारा समर्थित मानक media type | टीमें सूक्ष्मता पर बहस करती हैं: बहुत अधिक प्रकार या बहुत कम |
| `instance` client त्रुटियों को server logs से जोड़ता है | gateways और proxies अभी भी गैर-अनुपालक त्रुटियाँ लौटा सकते हैं |

केंद्रीय तनाव अभिव्यंजकता और स्थिरता के बीच है। आपका परिभाषित हर समस्या प्रकार एक वादा है: clients इस पर शाखा करेंगे, इसलिए आप इसे लापरवाही से नाम बदल या हटा नहीं सकते। बहुत कम प्रकार परिभाषित करें और clients वापस `detail` parse करने लगते हैं; बहुत अधिक परिभाषित करें और registry शोर बन जाती है। हर उस अलग चीज़ के लिए एक प्रकार का लक्ष्य रखें जो एक client समस्या के बारे में कर सकता है। अगर दो त्रुटियाँ एक ही client प्रतिक्रिया की ओर ले जाती हैं, तो वे एक प्रकार साझा कर सकती हैं और `detail` में भिन्न हो सकती हैं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **त्रुटियों को एक जगह map करें।** middleware या एक exception filter domain त्रुटियों को समस्याओं में बदलता है। handlers को हाथ से त्रुटि JSON नहीं गढ़नी चाहिए।
- **लीक न करें।** कभी `detail` या extensions में stack traces, SQL, आंतरिक hostnames, या secrets न रखें। इसके बजाय उन्हें `instance` पहचानकर्ता के विरुद्ध log करें; यह [एरर छिपाना](../एरर-छिपाना/) का विपरीत है, जो जानकारी को पूरी तरह निगल जाता है।
- **`type` URIs को resolve योग्य बनाएँ।** type URI पर एक पृष्ठ जो समस्या, इसके extensions, और क्या करना है का वर्णन करता है हर integrator की मदद करता है। RFC 9457 गैर-resolve योग्य URIs की अनुमति देता है, लेकिन दस्तावेज़ीकरण बेहतर है।
- **`about:blank` संयम से उपयोग करें।** यह उन सामान्य विफलताओं के लिए सही है जिन्हें status code से अधिक की ज़रूरत नहीं, जैसे एक अप्रत्याशित `500`।
- **`status` को HTTP status पंक्ति के अनुरूप रखें।** एक बेमेल clients और निगरानी को भ्रमित करता है।
- **इसे प्रति-item त्रुटियों के लिए भी उपयोग करें।** एक [बैच रिक्वेस्ट](../बैच-रिक्वेस्ट/) response में, हर विफल item एक problem object वहन कर सकता है।
- **किनारों को विन्यस्त करें।** API gateways, load balancers, और frameworks को उनके द्वारा उत्पन्न त्रुटियों के लिए problem details उत्सर्जित करने के लिए विन्यस्त किया जाना चाहिए, जैसे `404`, `413`, और `429`।
- **जल्दी सत्यापित करें।** सीमा पर [इनपुट वैलिडेशन](../इनपुट-वैलिडेशन/) और [फ़ेल फ़ास्ट](../फ़ेल-फ़ास्ट/) गहरे कोड के अस्पष्ट रूप से विफल होने से पहले स्पष्ट सत्यापन समस्याएँ उत्पन्न करते हैं।
- **अनुबंध परखें।** त्रुटि responses को contract tests में और अपने OpenAPI विवरण में शामिल करें, केवल सुखद पथ नहीं।

## ज्ञात उपयोग

- एएसपी.नेट कोर में अंतर्निहित `ProblemDetails` समर्थन है और यह API त्रुटियों के लिए स्वचालित रूप से समस्या responses उत्पन्न कर सकता है।
- स्प्रिंग फ़्रेमवर्क 6 ने Spring MVC और WebFlux में RFC 7807 शैली त्रुटि bodies के लिए `ProblemDetail` और `ErrorResponse` प्रस्तुत किए।
- ज़ालैंडो के RESTful API दिशानिर्देश त्रुटि responses के लिए problem JSON की माँग करते हैं।
- आईएएनए RFC 9457 द्वारा स्थापित HTTP Problem Types registry रखता है।

## संबंधित पैटर्न

- [रिज़ल्ट टाइप](../रिज़ल्ट-टाइप/): विफलताओं को मॉडल करने का in-process तरीक़ा; HTTP सीमा पर problem details में बदलें।
- [एरर छिपाना](../एरर-छिपाना/): त्रुटि जानकारी निगलने का anti-pattern; problem details सही दर्शकों को सही जानकारी उजागर करते हैं।
- [इनपुट वैलिडेशन](../इनपुट-वैलिडेशन/): `422` सत्यापन समस्याओं का मुख्य स्रोत।
- [फ़ेल फ़ास्ट](../फ़ेल-फ़ास्ट/): ख़राब अनुरोधों को एक सटीक समस्या के साथ जल्दी अस्वीकार करें।
- [कंटेंट नेगोशिएशन](../कंटेंट-नेगोशिएशन/): clients को `application/problem+json` या `application/problem+xml` माँगने देता है।
- [बैच रिक्वेस्ट](../बैच-रिक्वेस्ट/): प्रति-item विफलताओं के लिए problem objects उपयोग करता है।
- [कंडीशनल रिक्वेस्ट](../कंडीशनल-रिक्वेस्ट/): `412` और `428` responses एक problem body से लाभान्वित होते हैं जो समझाती है कि कैसे उबरें।
- [API वर्ज़निंग](../api-वर्ज़निंग/): एक मौजूदा API में problem details अपनाना जानबूझकर लागू करने वाला एक अनुबंध बदलाव है।

## संदर्भ और आगे पढ़ने के लिए

- M. Nottingham, E. Wilde, और S. Dalal, RFC 9457, “Problem Details for HTTP APIs”, IETF, 2023। <https://www.rfc-editor.org/rfc/rfc9457>
- M. Nottingham और E. Wilde, RFC 7807, “Problem Details for HTTP APIs”, IETF, 2016। मूल विनिर्देश, अब RFC 9457 द्वारा अप्रचलित। <https://www.rfc-editor.org/rfc/rfc7807>
- IANA, “HTTP Problem Types” registry। <https://www.iana.org/assignments/http-problem-types>
- Google, “AIP-193: Errors”, API Improvement Proposals। Google APIs के लिए त्रुटि मॉडल, एक वैकल्पिक दृष्टिकोण। <https://google.aip.dev/193>
- Microsoft, “Handle errors in ASP.NET Core APIs”, ASP.NET Core दस्तावेज़ीकरण। <https://learn.microsoft.com/en-us/aspnet/core/fundamentals/error-handling-api>
- Spring, “Error Responses”, Spring Framework reference दस्तावेज़ीकरण। <https://docs.spring.io/spring-framework/reference/web/webmvc/mvc-ann-rest-exceptions.html>
- Zalando, “RESTful API and Event Guidelines”। <https://opensource.zalando.com/restful-api-guidelines/>
- Olaf Zimmermann, Mirko Stocker, Daniel Lübke, Uwe Zdun, और Cesare Pautasso, *Patterns for API Design*, Addison-Wesley, 2022। Error Report पैटर्न का वर्णन करती है। <https://www.informit.com/store/patterns-for-api-design-simplifying-integration-with-9780137670109>
- Wikipedia, “List of HTTP status codes”। <https://en.wikipedia.org/wiki/List_of_HTTP_status_codes>
