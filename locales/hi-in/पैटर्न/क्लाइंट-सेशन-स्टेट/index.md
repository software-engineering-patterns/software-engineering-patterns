---
title: क्लाइंट सेशन स्टेट
slug: क्लाइंट-सेशन-स्टेट
category: enterprise-application
kind: pattern
summary: एक उपयोगकर्ता की session स्टेट को क्लाइंट पर, cookies, URLs, छिपे फ़ील्ड, या tokens में रखें, और उसे हर अनुरोध के साथ वापस भेजें ताकि सर्वर stateless रहे।
aliases:
  - क्लाइंट सेशन स्टेट
  - कुकी सेशन
  - Cookie Session
  - Stateless Session
tags:
  - poeaa
  - session-state
  - web
  - scalability
  - security
related:
  - सर्वर-सेशन-स्टेट
  - डेटाबेस-सेशन-स्टेट
  - एक्सेस-टोकन
  - डेटा-ट्रांसफ़र-ऑब्जेक्ट
  - शेयर्ड-नथिंग-आर्किटेक्चर
  - मेमेंटो
  - ऑप्टिमिस्टिक-ऑफ़लाइन-लॉक
---
# क्लाइंट सेशन स्टेट

## सारांश

Client Session State एक उपयोगकर्ता के चल रहे इंटरैक्शन का डेटा क्लाइंट पर संग्रहीत करता है और क्लाइंट से हर अनुरोध के साथ उसे वापस भिजवाता है। सर्वर स्टेट पढ़ता है, अपना काम करता है, और एक अपडेट की कॉपी वापस सौंपता है, बीच में कुछ नहीं रखता। क्योंकि कोई सर्वर इंस्टेंस कुछ याद नहीं रखता, कोई भी इंस्टेंस कोई भी अनुरोध परोस सकता है, जो scaling और failover को सरल बनाता है। क़ीमत यह है कि आपको उस डेटा की रक्षा करनी होगी जिसे आप अब नियंत्रित नहीं करते, उसे छोटा रखना होगा, और हर अनुरोध पर उसे ले जाने की लागत चुकानी होगी।

## अन्य नाम

कुकी सेशन, stateless सेशन। फ़्रेमवर्क अक्सर पैटर्न के बजाय कार्यान्वयन का नाम देते हैं: Rails अपने डिफ़ॉल्ट स्टोर को `CookieStore` कहता है, और Express में एक `cookie-session` middleware है।

## उद्देश्य

सर्वर को हर-उपयोगकर्ता वार्तालाप स्टेट से मुक्त करें, उस स्टेट को क्लाइंट पर ले जाकर, ताकि अनुरोध किसी भी सर्वर द्वारा संभाले जा सकें और एक सर्वर restart होने पर कुछ न खोए।

## समस्या

HTTP एक [stateless protocol](https://en.wikipedia.org/wiki/Stateless_protocol) है: हर अनुरोध अकेला खड़ा है। फिर भी अधिकांश एप्लिकेशन में एक [session](https://en.wikipedia.org/wiki/Session_(computer_science)) है, एक बहु-चरणीय वार्तालाप जहाँ बाद के क़दम पहले वालों पर निर्भर हैं।

एक कार बीमा quote wizard पर विचार करें। पहला क़दम ड्राइवर की उम्र और डाक कोड एकत्र करता है, दूसरा वाहन, तीसरा कवरेज विकल्प, और चौथा क़ीमत दिखाता है। हर क़दम को पिछले वालों के उत्तर चाहिए। आप साइट को एक load balancer के पीछे बारह containers पर चलाते हैं जो ट्रैफ़िक को स्वतंत्र रूप से घुमाता है, और प्लेटफ़ॉर्म टीम deployments के दौरान दिन में कई बार containers बदलती है।

अगर आप wizard के उत्तर उस container की मेमोरी में रखते हैं जिसने पहला क़दम परोसा, तो उपयोगकर्ता का दूसरे क़दम का अनुरोध एक अलग container पर पहुँच सकता है जिसने उनके बारे में कभी नहीं सुना। आप हर उपयोगकर्ता को एक container से बाँध सकते हैं, लेकिन तब हर deployment चल रहे quotes फेंक देता है, और load balancer अब ट्रैफ़िक समान रूप से नहीं फैला सकता। आप उत्तर एक डेटाबेस में लिख सकते हैं, लेकिन अब पहले क़दम के बाद फ़ॉर्म छोड़ने वाला एक अनाम आगंतुक एक पंक्ति पीछे छोड़ता है, और आपको लाखों आधे-अधूरे quotes के लिए एक सफ़ाई जॉब चाहिए। डेटा छोटा है और इसी एक उपयोगकर्ता का है। उपयोगकर्ता को उसे ले जाने क्यों न दें?

## संदर्भ और प्रभावी कारक

- **statelessness scale करती है।** कोई session डेटा न रखने वाला सर्वर किसी के ध्यान दिए बिना जोड़ा, हटाया, या restart किया जा सकता है।
- **क्लाइंट पर भरोसा नहीं किया जा सकता।** आप एक ब्राउज़र को जो कुछ भी भेजते हैं वह पढ़ा, कॉपी, दोबारा चलाया, और संपादित किया जा सकता है।
- **bandwidth मुफ़्त नहीं।** session डेटा हर अनुरोध पर यात्रा करता है, अक्सर छवियों और scripts के अनुरोधों पर जिन्हें इसकी ज़रूरत नहीं।
- **क्लाइंट पर भंडारण सीमित है।** ब्राउज़र को केवल हर cookie के लिए लगभग 4 KB सपोर्ट करना आवश्यक है, और URLs की व्यावहारिक लंबाई सीमाएँ हैं।
- **छोड़े गए sessions की कोई लागत नहीं होनी चाहिए।** उपयोगकर्ता लगातार tabs बंद करते हैं; उनके बचे हुए के लिए सर्वर-पक्ष भंडारण को साफ़ करना होगा।
- **रद्दीकरण मायने रखता है।** कभी-कभी आपको एक session तुरंत समाप्त करना होता है, उदाहरण के लिए एक पासवर्ड बदलने के बाद।

## समाधान

session स्टेट को serialize करें, उसकी रक्षा करें, और उसे क्लाइंट को दें। हर अनुरोध पर, क्लाइंट उसे लौटाता है, सर्वर उसे सत्यापित और decode करता है, उसके साथ काम करता है, और अगर वह बदला तो एक ताज़ा कॉपी लौटाता है।

Fowler डेटा के लिए तीन वाहक सूचीबद्ध करते हैं: URL parameters, छिपे फ़ॉर्म फ़ील्ड, और [HTTP cookies](https://en.wikipedia.org/wiki/HTTP_cookie)। आधुनिक एप्लिकेशन headers में bearer tokens और क्लाइंट-पक्ष कोड द्वारा पढ़ा जाने वाला ब्राउज़र भंडारण जोड़ते हैं। ब्राउज़र sessions के लिए cookies सबसे आम विकल्प हैं क्योंकि ब्राउज़र उन्हें स्वचालित रूप से लौटाता है।

प्रतिभागी हैं:

- **Session स्टेट**: वार्तालाप का छोटा, serialize योग्य रिकॉर्ड, अक्सर इस उद्देश्य के लिए आकार दिया गया एक [डेटा ट्रांसफ़र ऑब्जेक्ट](../डेटा-ट्रांसफ़र-ऑब्जेक्ट/)।
- **Codec**: स्टेट को serialize करता है, integrity सुरक्षा जोड़ता है (एक [hash-based message authentication code (HMAC)](https://en.wikipedia.org/wiki/HMAC) या एक authenticated cipher), वैकल्पिक रूप से उसे encrypt करता है, और एक समाप्ति और एक फ़ॉर्मेट वर्ज़न जोड़ता है।
- **वाहक**: cookie, header, URL parameter, या फ़ॉर्म फ़ील्ड जो उसे ले जाता है।
- **सर्वर handler**: आते समय decode और सत्यापित करता है, जाते समय फिर से encode करता है, और एक ग़ायब या अमान्य स्टेट को “एक नया session शुरू करो” मानता है।

integrity सुरक्षा वैकल्पिक नहीं है। इसके बिना, एक उपयोगकर्ता अपनी cookie में क़ीमत संपादित कर सकता है। अगर स्टेट में कुछ भी है जो उपयोगकर्ता को नहीं पढ़ना चाहिए, तो उसे encrypt भी करें।

## संरचना

```mermaid
sequenceDiagram
    participant B as Browser
    participant LB as Load balancer
    participant S1 as Server A
    participant S2 as Server B
    B->>LB: POST /quote/step-1 (no state)
    LB->>S1: forward
    S1-->>B: 200, Set-Cookie: quote=sealed(state v1)
    B->>LB: POST /quote/step-2, Cookie: quote=sealed(v1)
    LB->>S2: forward (any server works)
    S2->>S2: verify, decrypt, update
    S2-->>B: 200, Set-Cookie: quote=sealed(state v2)
```

सर्वर A स्टेट बनाता है और उसे एक cookie में सील करता है। अगला अनुरोध सर्वर B पर पहुँचता है, जिसने इस उपयोगकर्ता को कभी नहीं देखा। इससे कोई फ़र्क़ नहीं पड़ता: स्टेट अनुरोध के साथ आती है, सर्वर B उसे साझा key से सत्यापित करता है, उसे अपडेट करता है, और एक नया संस्करण सील करता है। कोई सर्वर अनुरोधों के बीच कुछ संग्रहीत नहीं करता।

## उदाहरण

यह codec session स्टेट को AES-256-GCM से सील करता है, एक authenticated cipher जो गोपनीयता और छेड़छाड़ पहचान दोनों देता है। यह एक समाप्ति और एक वर्ज़न फ़ील्ड जोड़ता है ताकि एक फ़ॉर्मेट बदलाव के बाद पुरानी cookies अस्वीकार की जा सकें।

```typescript
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

interface Envelope<T> {
  v: number;   // format version
  exp: number; // expiry, epoch milliseconds
  data: T;
}

export class SessionCodec<T> {
  private static readonly MAX_COOKIE_BYTES = 4_000;

  constructor(
    private readonly key: Buffer, // 32 bytes, shared by every server instance
    private readonly version: number,
    private readonly ttlMs: number,
    private readonly now: () => number = Date.now,
  ) {
    if (key.length !== 32) throw new Error("AES-256-GCM needs a 32-byte key");
  }

  seal(data: T): string {
    const envelope: Envelope<T> = { v: this.version, exp: this.now() + this.ttlMs, data };
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", this.key, iv);
    const body = Buffer.concat([cipher.update(JSON.stringify(envelope), "utf8"), cipher.final()]);
    const token = Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64url");
    if (token.length > SessionCodec.MAX_COOKIE_BYTES) {
      throw new Error(`Session state too large: ${token.length} bytes`);
    }
    return token;
  }

  open(token: string | undefined): T | undefined {
    if (!token) return undefined;
    try {
      const raw = Buffer.from(token, "base64url");
      const iv = raw.subarray(0, 12);
      const tag = raw.subarray(12, 28);
      const decipher = createDecipheriv("aes-256-gcm", this.key, iv);
      decipher.setAuthTag(tag);
      const json = Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString("utf8");
      const envelope = JSON.parse(json) as Envelope<T>;
      if (envelope.v !== this.version || envelope.exp < this.now()) return undefined;
      return envelope.data;
    } catch {
      return undefined; // tampered, truncated, or sealed with another key
    }
  }
}
```

quote wizard अपने उत्तर सील की गई cookie में रखता है। handler कभी क्लाइंट से एक क़ीमत पर भरोसा नहीं करता; यह केवल इनपुट संग्रहीत करता है और सर्वर पर क़ीमत फिर से गणित करता है।

```typescript
interface QuoteState {
  driverAge?: number;
  postalCode?: string;
  vehicle?: { make: string; model: string; year: number };
  coverage?: "liability" | "comprehensive";
}

const codec = new SessionCodec<QuoteState>(
  Buffer.from(process.env.QUOTE_SESSION_KEY ?? "", "base64"),
  2,              // bump when QuoteState changes shape
  30 * 60 * 1000, // 30 minutes
);

function readCookie(request: Request, name: string): string | undefined {
  const header = request.headers.get("cookie") ?? "";
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return rest.join("=");
  }
  return undefined;
}

function redirectWithState(location: URL, state: QuoteState): Response {
  const headers = new Headers({ location: location.toString() });
  headers.append(
    "set-cookie",
    `quote=${codec.seal(state)}; Path=/quote; HttpOnly; Secure; SameSite=Lax; Max-Age=1800`,
  );
  return new Response(null, { status: 303, headers });
}

export async function handleVehicleStep(request: Request): Promise<Response> {
  const state = codec.open(readCookie(request, "quote"));
  if (!state?.driverAge || !state.postalCode) {
    return Response.redirect(new URL("/quote/driver", request.url), 303); // start over
  }

  const form = await request.formData();
  const year = Number(form.get("year"));
  if (!Number.isInteger(year) || year < 1980) {
    return new Response("Invalid vehicle year", { status: 400 });
  }

  const next: QuoteState = {
    ...state,
    vehicle: { make: String(form.get("make")), model: String(form.get("model")), year },
  };
  return redirectWithState(new URL("/quote/coverage", request.url), next);
}
```

`HttpOnly` क्लाइंट-पक्ष scripts को cookie पढ़ने से रोकता है, `Secure` उसे सादे HTTP से दूर रखता है, और `SameSite=Lax` [cross-site request forgery](https://en.wikipedia.org/wiki/Cross-site_request_forgery) जोखिम घटाता है। `Path` cookie को wizard के URLs तक सीमित करता है, ताकि वह हर छवि अनुरोध पर साथ न चले।

## कब उपयोग करें

- session डेटा छोटा है: कुछ आइडेंटिफ़ायर, फ़ॉर्म उत्तर, प्राथमिकताएँ, या एक छोटी कार्ट।
- आप कई विनिमेय सर्वर इंस्टेंस चलाते हैं और sticky sessions या एक साझा session स्टोर से बचना चाहते हैं।
- कई sessions अनाम और अल्पकालिक हैं, और छोड़े गए वालों की आपको कोई लागत नहीं होनी चाहिए।
- डेटा केवल इस उपयोगकर्ता से संबंधित है और दूसरे उपयोगकर्ताओं या बैक-ऑफ़िस प्रक्रियाओं को देखने की ज़रूरत नहीं।
- आप चाहते हैं कि deployments और सर्वर क्रैश चल रहे sessions को अक्षुण्ण छोड़ें।

## कब उपयोग न करें

- स्टेट बड़ी है (पूर्ण प्रोडक्ट विवरण वाली एक बड़ी कार्ट, एक मसौदा दस्तावेज़)। यह cookie सीमाओं से अधिक होगी या हर अनुरोध को धीमा करेगी।
- आपको एक session तुरंत रद्द करने में सक्षम होना चाहिए। एक सील की गई cookie समाप्ति तक वैध रहती है जब तक आप एक सर्वर-पक्ष denylist न जोड़ें, जो सर्वर स्टेट वापस लाती है।
- डेटा इतना संवेदनशील है कि आप उसे डिवाइस पर बिल्कुल नहीं चाहते, encrypted भी नहीं, नियामक या नीति कारणों से।
- कई डिवाइस या ब्राउज़र tabs को एक ही session साझा और अपडेट करना है। हर क्लाइंट अपनी कॉपी रखता है, और अंतिम लेखक जीतता है।
- सिस्टम के दूसरे हिस्सों को session पढ़ना है, उदाहरण के लिए एक ग्राहक की कार्ट देखने वाला एक सपोर्ट एजेंट; [डेटाबेस सेशन स्टेट](../डेटाबेस-सेशन-स्टेट/) उपयोग करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| सर्वर कुछ नहीं रखते, इसलिए कोई भी इंस्टेंस कोई भी अनुरोध परोस सकता है | डेटा पर हस्ताक्षर (और आमतौर पर encryption) होना चाहिए क्योंकि क्लाइंट अविश्वसनीय है |
| सर्वर restarts और deployments से बचता है | आकार सीमित है और payload हर अनुरोध पर यात्रा करता है |
| छोड़े गए sessions की कोई लागत नहीं और कोई सफ़ाई नहीं चाहिए | समाप्ति से पहले रद्दीकरण को अतिरिक्त सर्वर-पक्ष स्टेट चाहिए |
| चलाने, scale करने, या backup करने को कोई session स्टोर नहीं | key rotation और फ़ॉर्मेट वर्ज़निंग की योजना बनानी होगी |
| क्षेत्रों और clusters में स्वाभाविक रूप से काम करता है | समवर्ती tabs एक-दूसरे के बदलाव अधिलेखित कर सकते हैं |

केंद्रीय तनाव सर्वर सरलता और भरोसे के बीच है। स्टेट को क्लाइंट पर ले जाना इन्फ़्रास्ट्रक्चर की एक पूरी परत हटाता है और क्षैतिज scaling को तुच्छ बनाता है, लेकिन यह डिफ़ॉल्ट रूप से आपका डेटा एक विरोधी को सौंप देता है। हर लाभ केवल तब तक टिकता है जब तक आपकी cryptography और आकार अनुशासन टिकते हैं। अगर आप ख़ुद को एक denylist, “वास्तविक” मानों का एक सर्वर-पक्ष कैश, या 4 KB के नीचे फ़िट होने के लिए संपीड़न तरकीबें जोड़ते पाते हैं, तो पैटर्न आपको बता रहा है कि स्टेट सर्वर पर होनी चाहिए।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **सील करें, केवल encode नहीं।** Base64 सुरक्षा नहीं। एक authenticated cipher या कम से कम एक HMAC उपयोग करें, और अगर आप स्वयं सत्यापित करते हैं तो हस्ताक्षरों की तुलना constant time में करें।
- **इनपुट संग्रहीत करें, आउटपुट फिर से गणित करें।** उपयोगकर्ता के उत्तर और आइडेंटिफ़ायर स्टेट में रखें; क़ीमतें, अनुमतियाँ, और कुल सर्वर पर फिर से गणित करें।
- **key rotation की योजना बनाएँ।** खोलने के लिए keys की एक सूची स्वीकार करें और सील करने के लिए केवल सबसे नई उपयोग करें, ताकि आप सबको लॉग आउट किए बिना rotate कर सकें।
- **फ़ॉर्मेट को वर्ज़न करें।** एक वर्ज़न फ़ील्ड आपको पुराने releases द्वारा लिखी स्टेट को अस्वीकार या migrate करने देता है।
- **दोनों तरफ़ समाप्त करें।** cookie का `Max-Age` ब्राउज़र को नियंत्रित करता है; जड़ा `exp` सर्वर को नियंत्रित करता है, जिसे कुछ भी डिलीट करने के लिए ब्राउज़र पर भरोसा नहीं करना चाहिए।
- **replay का ध्यान रखें।** एक सील की गई cookie कॉपी और दोबारा चलाई जा सकती है। अगर एक पुरानी स्टेट का replay हानिकारक है (उदाहरण के लिए एक एक-बार की छूट), तो उपभोग किए मानों का एक छोटा सर्वर-पक्ष रिकॉर्ड रखें।
- **cookie का दायरा तय करें।** इसे उन अनुरोधों से दूर रखने के लिए `Path` और `Domain` उपयोग करें जिन्हें इसकी ज़रूरत नहीं।
- **इसे एक access token से भ्रमित न करें।** एक [एक्सेस टोकन](../एक्सेस-टोकन/) साबित करता है कि कॉलर कौन है और वह क्या कर सकता है। Client Session State वार्तालाप ले जाती है। वे एक ही cookie या token में यात्रा कर सकते हैं, लेकिन उन्हें अलग जीवनकाल वाली अलग चिंताएँ मानें।

## ज्ञात उपयोग

- Ruby on Rails अपने डिफ़ॉल्ट session स्टोर के रूप में `ActionDispatch::Session::CookieStore` उपयोग करता है; यह session को encrypt और हस्ताक्षरित करके एक cookie में रखता है।
- Express `cookie-session` middleware पूरे session को एक हस्ताक्षरित cookie में संग्रहीत करता है।
- ASP.NET Web Forms ViewState उपयोग करता था, postbacks के बीच पेज स्टेट ले जाने वाला एक छिपा फ़ॉर्म फ़ील्ड।
- Single-page एप्लिकेशन आमतौर पर wizard और फ़िल्टर स्टेट को URL query string में रखते हैं, जो इसे bookmark योग्य भी बनाता है।

## संबंधित पैटर्न

- [सर्वर सेशन स्टेट](../सर्वर-सेशन-स्टेट/): स्टेट को सर्वर मेमोरी या एक session स्टोर में रखता है और क्लाइंट को केवल एक आइडेंटिफ़ायर देता है।
- [डेटाबेस सेशन स्टेट](../डेटाबेस-सेशन-स्टेट/): स्टेट को एप्लिकेशन डेटाबेस में पंक्तियों के रूप में संग्रहीत करता है, बाकी सिस्टम को दिखाई देता है।
- [एक्सेस टोकन](../एक्सेस-टोकन/): पहचान और प्राधिकरण के लिए एक क्लाइंट-धारित credential, अक्सर उन्हीं हस्ताक्षर तकनीकों से लागू।
- [डेटा ट्रांसफ़र ऑब्जेक्ट](../डेटा-ट्रांसफ़र-ऑब्जेक्ट/): क्लाइंट द्वारा ले जाई जाने वाली स्टेट के लिए एक सुविधाजनक, serialize योग्य आकार।
- [शेयर्ड-नथिंग आर्किटेक्चर](../शेयर्ड-नथिंग-आर्किटेक्चर/): वह आर्किटेक्चर जिसे Client Session State वेब परत पर आसान बनाती है।
- [मेमेंटो](../मेमेंटो/): ऑब्जेक्ट पैमाने पर एक समान विचार, आंतरिक भाग उजागर किए बिना बाद में बहाली के लिए एक पकड़ी गई स्टेट सौंपना।
- [ऑप्टिमिस्टिक ऑफ़लाइन लॉक](../ऑप्टिमिस्टिक-ऑफ़लाइन-लॉक/): परस्पर विरोधी बिज़नेस ट्रांज़ैक्शन पहचानने के लिए क्लाइंट की स्टेट में एक वर्ज़न संख्या ले जाता है।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, अध्याय 6, “Session State”, और अध्याय 17, “Session State Patterns”। <https://martinfowler.com/books/eaa.html>
- Martin Fowler, “Client Session State”, *Patterns of Enterprise Application Architecture* का कैटलॉग। <https://martinfowler.com/eaaCatalog/clientSessionState.html>
- Adam Barth, “HTTP State Management Mechanism”, RFC 6265, IETF, 2011। <https://www.rfc-editor.org/rfc/rfc6265>
- OWASP, “Session Management Cheat Sheet”। <https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html>
- Ruby on Rails API दस्तावेज़ीकरण, “ActionDispatch::Session::CookieStore”। <https://api.rubyonrails.org/classes/ActionDispatch/Session/CookieStore.html>
- Express दस्तावेज़ीकरण, “cookie-session middleware”। <https://expressjs.com/en/resources/middleware/cookie-session.html>
- MDN Web Docs, “Using HTTP cookies”। <https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Cookies>
- Wikipedia, “Session (computer science)”। <https://en.wikipedia.org/wiki/Session_(computer_science)>
