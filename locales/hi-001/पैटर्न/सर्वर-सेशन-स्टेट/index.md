---
title: सर्वर सेशन स्टेट
slug: सर्वर-सेशन-स्टेट
category: enterprise-application
kind: pattern
summary: एक उपयोगकर्ता की session स्टेट को सर्वर पर रखें, एक serialize किए ऑब्जेक्ट के रूप में जो उस session आइडेंटिफ़ायर से मिलता है जिसे क्लाइंट हर अनुरोध के साथ भेजता है।
aliases:
  - सर्वर सेशन स्टेट
  - सर्वर-पक्ष सेशन
  - Server-Side Session
  - HTTP Session
tags:
  - poeaa
  - session-state
  - web
  - security
related:
  - क्लाइंट-सेशन-स्टेट
  - डेटाबेस-सेशन-स्टेट
  - सीरियलाइज़्ड-lob
  - एक्सेस-टोकन
  - कैश-असाइड
  - शेयर्ड-नथिंग-आर्किटेक्चर
  - यूनिट-ऑफ़-वर्क
---
# सर्वर सेशन स्टेट

## सारांश

Server Session State एक उपयोगकर्ता के वार्तालाप का डेटा सर्वर पर रखता है और क्लाइंट को केवल एक अपारदर्शी session आइडेंटिफ़ायर देता है, आमतौर पर एक cookie में। हर अनुरोध पर सर्वर आइडेंटिफ़ायर देखता है, session ऑब्जेक्ट लोड करता है, एप्लिकेशन को उसका उपयोग करने देता है, और उसे फिर से सहेजता है। क्लाइंट लगभग कुछ नहीं ले जाता और जो देख नहीं सकता उसमें छेड़छाड़ नहीं कर सकता, लेकिन सर्वर अब भंडारण, समाप्ति, और इस प्रश्न का मालिक है कि कितनी मशीनें उस भंडारण तक पहुँच सकती हैं।

## अन्य नाम

सर्वर-पक्ष सेशन, HTTP सेशन। अधिकांश वेब फ़्रेमवर्क इसे “session” नाम के तहत तुरंत देते हैं (Java servlets में `HttpSession`, PHP में `$_SESSION`, Django में `request.session`)।

## उद्देश्य

session स्टेट को एक आइडेंटिफ़ायर से keyed एक सर्वर-पक्ष स्टोर में रखें, ताकि स्टेट बड़ी, गोपनीय, और प्रोग्राम करने में सरल हो सके, जबकि क्लाइंट केवल एक रेफ़रेंस रखे।

## समस्या

एक ऑनलाइन किराना स्टोर ख़रीदारों को एक लंबी यात्रा में एक टोकरी भरने देता है। टोकरी में चुने गए प्रतिस्थापनों के साथ दर्जनों आइटम, एक चुना गया डिलीवरी slot जो 20 मिनट के लिए रोका जाता है, लागू कूपन कोड, और एक चालू कुल है जो loyalty मूल्य निर्धारण पर निर्भर है। ख़रीदार अपेक्षा करते हैं कि टोकरी एक पेज refresh से बचे और अगले अनुरोध पर दिखे चाहे कोई भी सर्वर उसे संभाले।

यह सब एक cookie में रखना, जैसा [क्लाइंट सेशन स्टेट](../क्लाइंट-सेशन-स्टेट/) के साथ, जल्दी ही उस लगभग 4 KB से अधिक हो जाएगा जिसकी ब्राउज़र हर cookie के लिए गारंटी देते हैं, हर छवि अनुरोध के साथ पूरी टोकरी भेजेगा, और loyalty मूल्य निर्धारण विवरण और slot आरक्षण IDs को किसी को भी उजागर करेगा जो अपनी cookies की जाँच करे। हस्ताक्षर छेड़छाड़ के विरुद्ध मदद करता है लेकिन आकार के लिए कुछ नहीं करता, और encryption एक 30 KB cookie को फ़िट नहीं करता।

फिर भी टोकरी पूरी तरह बिज़नेस डेटा भी नहीं। checkout तक, कंपनी में किसी और को उसे देखने की ज़रूरत नहीं, और अधिकांश टोकरियाँ छोड़ दी जाती हैं। हर एक को ऑर्डर टेबल में, उनके constraints और रिपोर्ट के साथ, लिखना अति है। आप जो चाहते हैं वह है हर ख़रीदार के लिए एक निजी scratchpad, सर्वर पर, जो अपने आप चला जाए।

## संदर्भ और प्रभावी कारक

- **session डेटा बड़ा और समृद्ध हो सकता है।** ऑब्जेक्ट ग्राफ़, सूचियाँ, और कैश किए लुकअप एक उपयोगकर्ता के काम करते समय रखने के लिए स्वाभाविक हैं।
- **गोपनीयता सर्वर के पक्ष में है।** जो डेटा कभी सर्वर नहीं छोड़ता उसे क्लाइंट पढ़ या संपादित नहीं कर सकता।
- **प्रोग्रामिंग सरलता मायने रखती है।** डेवलपर `session.cart.add(item)` चाहते हैं, एक codec और एक आकार बजट नहीं।
- **सर्वर आते और जाते हैं।** इंस्टेंस restart होते हैं, scale out होते हैं, और deployments के दौरान बदले जाते हैं।
- **मेमोरी सीमित है।** हर live और हर छोड़ा गया session समाप्त होने तक जगह लेता है।
- **load balancers स्वतंत्रता पसंद करते हैं।** ट्रैफ़िक को समान रूप से फैलाना तब आसान है जब कोई भी इंस्टेंस कोई भी अनुरोध परोस सके।

## समाधान

हर session को एक यादृच्छिक, अनुमान न लगाने योग्य आइडेंटिफ़ायर दें और क्लाइंट को केवल वह आइडेंटिफ़ायर भेजें। session डेटा को सर्वर पर एक स्टोर में रखें, आइडेंटिफ़ायर से keyed। एक अनुरोध की शुरुआत में, session लोड करें; अंत में, अगर वह बदला तो उसे सहेजें। निष्क्रियता की एक अवधि के बाद sessions समाप्त करें।

डेटा पूरे के रूप में संग्रहीत होता है, आमतौर पर एक बाइनरी या JSON blob में serialize होकर। बाकी एप्लिकेशन उसके अंदर क्वेरी नहीं करता; केवल session मशीनरी उसे पढ़ती और लिखती है। वह अपारदर्शिता परिभाषित करने वाली विशेषता है और [डेटाबेस सेशन स्टेट](../डेटाबेस-सेशन-स्टेट/) से मुख्य अंतर है, जो session को सामान्य डेटाबेस रिकॉर्ड में फैलाता है।

स्टोर कहाँ रहता है यह मुख्य डिज़ाइन निर्णय है:

- **प्रोसेस मेमोरी में।** सबसे तेज़ और सरल, लेकिन प्रोसेस मरने पर session खो जाता है, और हर बाद के अनुरोध को उसी प्रोसेस तक पहुँचना होगा। इसके लिए load balancer पर [session affinity](https://en.wikipedia.org/wiki/Load_balancing_(computing)), जिसे sticky sessions भी कहते हैं, चाहिए।
- **एक साझा स्टोर में।** [Redis](https://en.wikipedia.org/wiki/Redis) जैसा एक कैश, या एक [सीरियलाइज़्ड LOB](../सीरियलाइज़्ड-lob/) रखने वाली एक टेबल। कोई भी इंस्टेंस कोई भी session लोड कर सकता है, इसलिए वेब परत विनिमेय रहती है।
- **सर्वर के बीच replicated।** कुछ एप्लिकेशन सर्वर cluster सदस्यों के बीच sessions कॉपी करते हैं। यह एक अलग स्टोर से बचाता है लेकिन नेटवर्क बातचीत और जटिलता जोड़ता है।

प्रतिभागी हैं:

- **Session आइडेंटिफ़ायर**: एक cookie में एक लंबा यादृच्छिक मान। यह एक credential है और इसे एक की तरह माना जाना चाहिए।
- **Session स्टोर**: आइडेंटिफ़ायर को serialize किए session डेटा से मैप करता है, एक time to live के साथ।
- **Session मैनेजर**: हर अनुरोध के चारों ओर sessions लोड, सहेजता, बनाता, फिर से जनरेट, और नष्ट करता है।
- **Session ऑब्जेक्ट**: स्वयं स्टेट, जैसा एप्लिकेशन उसे देखता है।

## संरचना

```mermaid
sequenceDiagram
    participant B as Browser
    participant W as Web server (any instance)
    participant S as Session store
    B->>W: GET /basket, Cookie: sid=7f3a...
    W->>S: get(sid)
    S-->>W: serialized session
    W->>W: deserialize, handle request
    W->>S: set(sid, serialized session, TTL)
    W-->>B: 200 (cookie unchanged)
```

ब्राउज़र केवल `sid` रखता है। वेब सर्वर उसका उपयोग स्टोर से session लाने के लिए करता है, deserialize किए ऑब्जेक्ट के साथ काम करता है, और उसे एक ताज़ा time to live के साथ वापस लिखता है। क्योंकि स्टोर साझा है, अगला अनुरोध एक अलग इंस्टेंस पर जा सकता है और वही टोकरी देख सकता है।

## उदाहरण

नीचे का session मैनेजर एक छोटे key-value इंटरफ़ेस के विरुद्ध काम करता है, इसलिए वही कोड टेस्ट में एक इन-मेमोरी map पर और production में एक साझा कैश पर चलता है। यह अनुमान न लगाने योग्य आइडेंटिफ़ायर जनरेट करता है, sliding समाप्ति लागू करता है, केवल कुछ बदलने पर सहेजता है, और [session fixation](https://en.wikipedia.org/wiki/Session_fixation) रोकने के लिए लॉगिन पर आइडेंटिफ़ायर फिर से जनरेट करता है।

```typescript
import { randomBytes } from "node:crypto";

export interface KeyValueStore {
  get(key: string): Promise<string | undefined>;
  set(key: string, value: string, ttlSeconds: number): Promise<void>;
  delete(key: string): Promise<void>;
}

export interface BasketItem { sku: string; quantity: number; allowSubstitute: boolean }

export interface ShopperSession {
  userId?: string;
  basket: BasketItem[];
  deliverySlot?: { slotId: string; reservedUntil: string };
  coupons: string[];
}

const emptySession = (): ShopperSession => ({ basket: [], coupons: [] });

export class SessionHandle {
  private dirty = false;
  constructor(public id: string, private data: ShopperSession, readonly isNew: boolean) {}

  read(): Readonly<ShopperSession> {
    return this.data;
  }
  update(change: (draft: ShopperSession) => void): void {
    const draft = structuredClone(this.data);
    change(draft);
    this.data = draft;
    this.dirty = true;
  }
  get changed(): boolean { return this.dirty; }
  markChanged(): void { this.dirty = true; }
}

export class SessionManager {
  constructor(
    private readonly store: KeyValueStore,
    private readonly idleTimeoutSeconds = 30 * 60,
  ) {}

  private static newId(): string {
    return randomBytes(32).toString("base64url"); // 256 bits of randomness
  }
  private static key(id: string): string {
    return `session:${id}`;
  }

  async load(id: string | undefined): Promise<SessionHandle> {
    if (id) {
      const raw = await this.store.get(SessionManager.key(id));
      if (raw) return new SessionHandle(id, JSON.parse(raw) as ShopperSession, false);
    }
    return new SessionHandle(SessionManager.newId(), emptySession(), true);
  }

  async save(session: SessionHandle): Promise<void> {
    // Always refresh the TTL so active shoppers are not logged out (sliding expiration).
    await this.store.set(SessionManager.key(session.id), JSON.stringify(session.read()), this.idleTimeoutSeconds);
  }

  async regenerate(session: SessionHandle): Promise<void> {
    const oldId = session.id;
    session.id = SessionManager.newId();
    session.markChanged();
    await this.save(session);
    await this.store.delete(SessionManager.key(oldId));
  }

  async destroy(session: SessionHandle): Promise<void> {
    await this.store.delete(SessionManager.key(session.id));
  }

  cookieFor(session: SessionHandle): string {
    return `sid=${session.id}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${this.idleTimeoutSeconds}`;
  }
}
```

अनुरोध handlers सरल रहते हैं: वे session को ऐसे पढ़ते और अपडेट करते हैं जैसे वह स्थानीय हो, और एक छोटा आवरण लोडिंग और सहेजने की देखभाल करता है।

```typescript
type Handler = (request: Request, session: SessionHandle) => Promise<Response>;

function readSid(request: Request): string | undefined {
  const match = /(?:^|;\s*)sid=([^;]+)/.exec(request.headers.get("cookie") ?? "");
  return match?.[1];
}

export function withSession(sessions: SessionManager, handler: Handler) {
  return async (request: Request): Promise<Response> => {
    const session = await sessions.load(readSid(request));
    const response = await handler(request, session);
    await sessions.save(session);
    if (session.isNew || session.changed) {
      const headers = new Headers(response.headers);
      headers.append("set-cookie", sessions.cookieFor(session));
      return new Response(response.body, { status: response.status, headers });
    }
    return response;
  };
}

declare const sessions: SessionManager;
declare function verifyPassword(email: string, password: string): Promise<string | undefined>;

export const addToBasket = withSession(sessions, async (request, session) => {
  const { sku, quantity } = (await request.json()) as { sku: string; quantity: number };
  session.update((s) => {
    const line = s.basket.find((item) => item.sku === sku);
    if (line) line.quantity += quantity;
    else s.basket.push({ sku, quantity, allowSubstitute: true });
  });
  return Response.json({ items: session.read().basket.length });
});

export const logIn = withSession(sessions, async (request, session) => {
  const form = await request.formData();
  const userId = await verifyPassword(String(form.get("email")), String(form.get("password")));
  if (!userId) return new Response("Invalid credentials", { status: 401 });
  await sessions.regenerate(session); // new identifier, same basket
  session.update((s) => { s.userId = userId; });
  return Response.json({ ok: true });
});
```

टोकरी लॉगिन से बचती है क्योंकि पुनर्जनन डेटा रखता है और केवल आइडेंटिफ़ायर बदलता है। एक हमलावर जिसने लॉगिन से पहले एक ज्ञात `sid` लगाया, कुछ नहीं पाता।

## कब उपयोग करें

- session डेटा हर अनुरोध पर क्लाइंट को भेजने के लिए बहुत बड़ा, बहुत संवेदनशील, या बहुत अटपटा है।
- आप सबसे सरल प्रोग्रामिंग मॉडल चाहते हैं: session एक ऑब्जेक्ट है जिसे आप पढ़ते और बदलते हैं।
- आप एक साझा session स्टोर चला सकते हैं, या आप sticky sessions और एक इंस्टेंस मरने पर sessions खोना स्वीकार करते हैं।
- session डेटा एक उपयोगकर्ता के लिए निजी है और सिस्टम में किसी और को उसे क्वेरी करने की ज़रूरत नहीं।
- आपको sessions तुरंत समाप्त करने हैं, उदाहरण के लिए logout पर या पासवर्ड reset के बाद, उन्हें स्टोर से डिलीट करके।

## कब उपयोग न करें

- आप बिना session इन्फ़्रास्ट्रक्चर के एक पूरी तरह stateless वेब परत चाहते हैं और स्टेट छोटी है; [क्लाइंट सेशन स्टेट](../क्लाइंट-सेशन-स्टेट/) उपयोग करें।
- दूसरे उपयोगकर्ताओं या बैक-ऑफ़िस प्रक्रियाओं को प्रगति में डेटा देखना है (एक टोकरी देखने वाला सपोर्ट एजेंट, छोड़ी गई कार्ट पर एक रिपोर्ट); [डेटाबेस सेशन स्टेट](../डेटाबेस-सेशन-स्टेट/) उपयोग करें।
- डेटा को एक लंबी अनुपस्थिति या डिवाइस बदलाव से बचना है। 30-मिनट idle timeout वाला एक session स्टोर एक सहेजी गई टोकरी के लिए ग़लत घर है।
- इन-मेमोरी sessions के साथ एक ऐसे वातावरण में जो इंस्टेंस अक्सर बदलता है (autoscaling, बार-बार deployments), जब तक sessions खोना स्वीकार्य न हो।
- API क्लाइंट के लिए जो हर अनुरोध को एक token से प्रमाणित करते हैं और जिनका कोई वार्तालाप नहीं; एक session बेकार में एक लुकअप और एक cookie जोड़ता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| क्लाइंट स्टेट को पढ़ या उसमें छेड़छाड़ नहीं कर सकता | सर्वर पर भंडारण, समाप्ति, और क्षमता योजना चाहिए |
| स्टेट अनुरोधों को धीमा किए बिना बड़ी और समृद्ध हो सकती है | इन-मेमोरी sessions को sticky routing चाहिए और restart पर ग़ायब हो जाते हैं |
| प्रोग्राम करना आसान: session बस एक ऑब्जेक्ट है | एक साझा स्टोर एक नेटवर्क hop और एक महत्वपूर्ण निर्भरता जोड़ता है |
| sessions को डिलीट करके तुरंत रद्द किया जा सकता है | serialize किए blobs क्वेरी और रिपोर्ट के लिए अपारदर्शी हैं |
| केवल एक छोटा आइडेंटिफ़ायर नेटवर्क पार करता है | एक session में समवर्ती अनुरोध एक-दूसरे को अधिलेखित कर सकते हैं |

केंद्रीय तनाव सुविधा और statefulness के बीच है। Server Session State प्रोग्राम करने के लिए सबसे आरामदायक पैटर्न है, यही कारण है कि हर फ़्रेमवर्क इसे देता है, लेकिन यह चुपचाप एक ऐसी परत में स्टेट वापस लाता है जिसे आप शायद फेंकने योग्य मानना चाहते हैं। स्टोर को प्रोसेस मेमोरी में रखें और आप गति के लिए scalability और लचीलापन का सौदा करते हैं। इसे एक साझा कैश में रखें और आप विनिमेय सर्वर के लिए एक निर्भरता और एक नेटवर्क hop का सौदा करते हैं। अधिकांश production सिस्टम साझा स्टोर चुनते हैं, और फिर सुनिश्चित करते हैं कि स्टोर के बंद होने से साइट बंद होने के बजाय घटिया हो।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **आइडेंटिफ़ायर को एक credential मानें।** इसे कम से कम 128 bits एन्ट्रॉपी वाले एक cryptographically सुरक्षित स्रोत से जनरेट करें, इसे केवल HTTPS पर `HttpOnly` और `Secure` के साथ भेजें, और लॉगिन और विशेषाधिकार बदलावों पर इसे फिर से जनरेट करें।
- **दो बार समाप्त करें।** एक idle timeout (sliding) और एक पूर्ण जीवनकाल उपयोग करें, ताकि एक चुराया गया session हमेशा के लिए जीवित न रखा जा सके।
- **sessions को दुबला रखें।** आइडेंटिफ़ायर और उपयोगकर्ता विकल्प संग्रहीत करें, प्रोडक्ट या क़ीमतों की कैश की कॉपियाँ नहीं जो पुरानी हो सकती हैं।
- **समवर्तिता संभालें।** दो समानांतर अनुरोध एक ही session लोड कर सकते हैं और दूसरा सहेजना जीतता है। या तो अपडेट छोटे और idempotent रखें, हर session पर lock करें, या बार-बार बदलने वाले हिस्सों को अलग keys में संग्रहीत करें।
- **serialize किए रूप को वर्ज़न करें।** एक deployment के बाद, स्टोर में पुराने sessions को अब भी deserialize होना चाहिए। एक वर्ज़न फ़ील्ड जोड़ें या ग़ायब प्रॉपर्टी सहन करें।
- **स्टोर बंद होने की योजना बनाएँ।** तय करें कि एक ग़ायब स्टोर का मतलब “अनाम, ख़ाली session” है या एक त्रुटि पेज, और इसे टेस्ट करें।
- **जब कर सकें session को पहचान से अलग करें।** APIs के लिए, एक [एक्सेस टोकन](../एक्सेस-टोकन/) अक्सर session लुकअप को पूरी तरह बदल देता है।

## ज्ञात उपयोग

- Java Servlet API का `HttpSession`, एप्लिकेशन सर्वर इन-मेमोरी, replicated, और persistent session managers देते हैं।
- Spring Session, जो `HttpSession` डेटा को Redis, JDBC, या Hazelcast में ले जाता है ताकि वह इंस्टेंस में साझा हो।
- PHP की अंतर्निहित session हैंडलिंग, जो डिफ़ॉल्ट रूप से serialize किए session डेटा को फ़ाइलों में संग्रहीत करती है और कस्टम handlers को सपोर्ट करती है।
- Django का session फ़्रेमवर्क, डेटाबेस, कैश, और फ़ाइल back ends के साथ।
- ASP.NET Core session स्टेट, किसी भी `IDistributedCache` कार्यान्वयन से समर्थित।
- Express `express-session` middleware, बदलने योग्य stores के साथ।

## संबंधित पैटर्न

- [क्लाइंट सेशन स्टेट](../क्लाइंट-सेशन-स्टेट/): उल्टी जगह, पूरी स्टेट क्लाइंट पर और सर्वर पर कुछ नहीं।
- [डेटाबेस सेशन स्टेट](../डेटाबेस-सेशन-स्टेट/): session डेटा को एक अपारदर्शी blob के बजाय एप्लिकेशन डेटाबेस में क्वेरी योग्य रिकॉर्ड के रूप में संग्रहीत करता है।
- [सीरियलाइज़्ड LOB](../सीरियलाइज़्ड-lob/): एक सर्वर session को एक रिलेशनल टेबल में persist करने का एक आम तरीका।
- [एक्सेस टोकन](../एक्सेस-टोकन/): एक क्लाइंट-धारित credential जो प्रमाणीकरण के लिए सर्वर-पक्ष session की ज़रूरत हटाता है।
- [कैश-असाइड](../कैश-असाइड/): एक कैश के चारों ओर एक समान लोड-और-संग्रह अनुशासन; session stores अक्सर वही कैश cluster होते हैं।
- [शेयर्ड-नथिंग आर्किटेक्चर](../शेयर्ड-नथिंग-आर्किटेक्चर/): माँग करता है कि sessions एक साझा स्टोर में या क्लाइंट पर रहें, कभी एक node की मेमोरी में नहीं।
- [यूनिट ऑफ़ वर्क](../यूनिट-ऑफ़-वर्क/): एक session मैनेजर की लोड, बदलो, और dirty होने पर सहेजो लय इसे छोटे पैमाने पर प्रतिबिंबित करती है।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, अध्याय 6, “Session State”, और अध्याय 17, “Session State Patterns”। <https://martinfowler.com/books/eaa.html>
- Martin Fowler, “Server Session State”, *Patterns of Enterprise Application Architecture* का कैटलॉग। <https://martinfowler.com/eaaCatalog/serverSessionState.html>
- OWASP, “Session Management Cheat Sheet”। <https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html>
- Microsoft, “Session in ASP.NET Core”, ASP.NET Core दस्तावेज़ीकरण। <https://learn.microsoft.com/en-us/aspnet/core/fundamentals/app-state>
- Spring, “Spring Session” प्रोजेक्ट दस्तावेज़ीकरण। <https://spring.io/projects/spring-session>
- Django दस्तावेज़ीकरण, “How to use sessions”। <https://docs.djangoproject.com/en/stable/topics/http/sessions/>
- PHP manual, “Session Handling”। <https://www.php.net/manual/en/book.session.php>
- Express दस्तावेज़ीकरण, “express-session middleware”। <https://expressjs.com/en/resources/middleware/session.html>
