---
title: डबल-चेक्ड लॉकिंग
slug: डबल-चेक्ड-लॉकिंग
category: concurrency
kind: pattern
summary: एक स्थिति को बिना lock के जाँचें, और केवल अगर वह अपूर्ण लगे, तो lock लें और महँगा एक-बार का काम करने से पहले फिर से जाँचें।
aliases:
  - डबल-चेक्ड लॉकिंग
  - दोहरी-जाँच लॉकिंग
  - दोहरी-जाँच लॉकिंग अनुकूलन
  - डीसीएल
  - Double-Checked Locking
  - Double-Checked Locking Optimization
  - DCL
tags:
  - concurrency
  - lazy-initialization
  - locking
  - memory-model
related:
  - लेज़ी-इनिशियलाइज़ेशन
  - सिंगलटन
  - स्कोप्ड-लॉकिंग
  - थ्रेड-सेफ़-इंटरफ़ेस
  - मॉनिटर-ऑब्जेक्ट
  - फ़्यूचर-और-प्रॉमिस
  - रीड-राइट-लॉक
---
# डबल-चेक्ड लॉकिंग

## सारांश

दोहरी-जाँच लॉकिंग एक-बार (या शायद ही दोहराए जाने वाले) काम के एक टुकड़े की रक्षा करती है, जैसे एक साझा object बनाना या एक cached credential को refresh करना। कॉलर पहले बिना किसी lock के स्थिति जाँचते हैं; केवल जब वह अपूर्ण लगे तब वे lock प्राप्त करते हैं, फिर से जाँचते हैं, और अगर अभी भी आवश्यक हो तो काम करते हैं। तेज़ पथ की लागत एक read है, धीमा पथ सही है, और काम ठीक एक बार होता है भले ही कई कॉलर एक साथ आएँ। यह software में सबसे प्रसिद्ध रूप से ग़लत लागू किए गए पैटर्नों में से एक भी है, इसलिए विवरण मायने रखते हैं।

## अन्य नाम

दोहरी-जाँच लॉकिंग अनुकूलन (Double-Checked Locking Optimization; डगलस श्मिट और टिम हैरिसन द्वारा, और POSA2 में उपयोग किया गया नाम)। अक्सर डीसीएल (DCL) तक छोटा किया जाता है।

## उद्देश्य

एक hot पथ पर lock प्राप्त करने की लागत घटाएँ जब lock की ज़रूरत केवल पहली बार (या दुर्लभ बार) होती है जब एक स्थिति असत्य हो जाती है, जबकि फिर भी गारंटी देते हुए कि सुरक्षित काम एक बार चलता है और हर कॉलर उसका पूरी तरह पूर्ण परिणाम देखता है।

## समस्या

आपकी billing सर्विस एक भुगतान प्रदाता को कॉल करती है जो [OAuth](https://en.wikipedia.org/wiki/OAuth) client credentials उपयोग करता है। हर request को एक access token चाहिए, और एक token एक घंटा चलता है। एक लाना धीमा (एक नेटवर्क round trip) है और प्रदाता द्वारा दर-सीमित है।

पहला version जाँचता है “क्या मेरे पास एक ताज़ा token है?” और अगर नहीं तो एक लाता है। हल्के traffic के तहत यह काम करता है। फिर एक deploy चरम घंटों के दौरान सर्विस restart करता है, और पहले सेकंड में 200 requests आते हैं। उनमें से हर एक “कोई token नहीं” देखता है, हर एक token endpoint को कॉल करता है, और प्रदाता उनमें से अधिकांश को अपनी दर सीमा पार करने के लिए अस्वीकार करता है। वे requests विफल होते हैं, और अगले घंटे की समाप्ति एक छोटे पैमाने पर वही भगदड़ ट्रिगर करती है। यह एक [thundering herd](https://en.wikipedia.org/wiki/Thundering_herd_problem) जुड़ी एक [race condition](https://en.wikipedia.org/wiki/Race_condition) है।

स्पष्ट सुधार पूरे “जाँचें और शायद लाएँ” अनुक्रम को एक lock के तहत रखना है। यह सही है, लेकिन अब हर request, token के वैध रहने के पूरे घंटे, एक ऐसी string पढ़ने के लिए एक lock पर पंक्ति लगाता है जो लगभग कभी नहीं बदलती। एक multithreaded runtime में वह क्रमबद्धता हर request पर विवाद के रूप में दिखती है; एक async runtime में यह एक कतार hop जोड़ती है और समवर्ती requests को एक एकल-फ़ाइल पंक्ति में बदल देती है जब भी उनमें से कोई एक छोड़ने में धीमा हो।

आप lock केवल तब चाहते हैं जब वह मायने रख सके: जब token ग़ायब या बासी हो।

## संदर्भ और प्रभावी कारक

- **स्थिति लगभग हमेशा पहले से संतुष्ट है।** आरंभ एक बार होता है; refresh एक घंटे में एक बार होता है। reads प्रति सेकंड हज़ारों बार होते हैं।
- **सुरक्षित काम दो बार नहीं चलना चाहिए।** डुप्लिकेट काम पैसा बर्बाद करता है, दर सीमाएँ ट्रिगर करता है, या, वास्तविक singletons के लिए, दो instances बनाता है जो एक होने चाहिए।
- **locks हर प्राप्ति पर कुछ लागत रखते हैं**, विवाद रहित वाले भी, और विवादित locks कॉलरों को क्रमबद्ध करते हैं।
- **पाठकों को कभी आधा-बना परिणाम नहीं देखना चाहिए।** कई प्लेटफ़ॉर्मों पर, स्पष्ट memory क्रम के बिना, एक और thread एक नए object के संदर्भ को उसके fields देखने से पहले देख सकता है। यही कारक वर्षों तक पैटर्न को तोड़ता रहा।
- **सरल विकल्प अक्सर मौजूद होते हैं।** कई भाषाएँ अब एक lazy या once primitive देती हैं जो यह सब सही ढंग से करता है।

## समाधान

स्थिति को दो बार जाँचें: एक बार बिना lock के, और एक बार उसके साथ।

1. बिना locking के साझा स्थिति पढ़ें। अगर स्थिति सत्य है (object मौजूद है, token ताज़ा है), तो तुरंत लौटें। यह तेज़ पथ है, और यह लगभग हर बार लिया जाता है।
2. अन्यथा, lock प्राप्त करें।
3. lock के तहत, साझा स्थिति फिर से पढ़ें। आपके प्रतीक्षा करते समय दूसरे कॉलर ने काम पूरा कर दिया हो सकता है। अगर स्थिति अब सत्य है, तो lock छोड़ें और लौटें।
4. अभी भी अपूर्ण: काम करें, परिणाम को पूरी तरह बनाएँ, और तभी उसे साझा field में प्रकाशित करें।
5. lock छोड़ें।

प्रतिभागी हैं:

- **सुरक्षित स्थिति**: परिणाम रखने वाला साझा field (singleton, token, parsed कॉन्फ़िगरेशन)।
- **स्थिति शर्त**: वह predicate जो बताता है कि क्या काम आवश्यक है (“क्या field सेट है?”, “क्या token अभी भी ताज़ा है?”)।
- **Lock**: एक [mutex](https://en.wikipedia.org/wiki/Lock_(computer_science)) जो धीमे पथ को क्रमबद्ध करता है।
- **Initializer**: महँगा काम जो प्रति आवश्यक संक्रमण अधिकतम एक बार चलता है।

महत्वपूर्ण नियम सुरक्षित प्रकाशन है। चरण 1 में unlocked पहला read एक ऐसा read है जो चरण 4 में write के साथ समकालित नहीं है। Java 5 से पहले Java Virtual Machine (JVM) पर, और C++11 से पहले C++ में, compilers और processors को एक object बनाने वाले stores को उसका पता प्रकाशित करने वाले store के साथ पुनर्क्रमित करने की अनुमति थी। एक पाठक एक ऐसे object का non-null संदर्भ देख सकता था जिसका constructor दृश्यमान रूप से पूरा नहीं हुआ था। सुधार एक [memory barrier](https://en.wikipedia.org/wiki/Memory_barrier) है: Java में, field को `volatile` घोषित करें (जिसे JSR 133 में संशोधित [Java memory model](https://en.wikipedia.org/wiki/Java_memory_model) ने पर्याप्त बनाया); C++11 और बाद में, acquire और release क्रम के साथ `std::atomic` उपयोग करें, या बस `std::call_once` या एक फ़ंक्शन-स्थानीय static उपयोग करें।

## संरचना

```mermaid
flowchart TD
    A[Caller needs the resource] --> B{First check: ready? no lock}
    B -- yes --> R[Return cached result]
    B -- no --> C[Acquire lock]
    C --> D{Second check: ready? under lock}
    D -- yes --> E[Release lock] --> R
    D -- no --> F[Do the expensive work]
    F --> G[Publish complete result]
    G --> E
```

अधिकांश कॉलर पहली जाँच से सीधे return पर जाते हैं और कभी lock नहीं छूते। जब स्थिति अपूर्ण हो, तो कॉलर lock पर पंक्ति लगाते हैं। पहला गुज़रने वाला काम करता है और प्रकाशित करता है। उसके पीछे हर कॉलर अपनी दूसरी जाँच पर स्थिति संतुष्ट पाता है और काम दोहराए बिना लौटता है। दूसरी जाँच हटाएँ और हर पंक्तिबद्ध कॉलर बारी-बारी से काम दोहराता है, जो वह bug है जिसे आप ठीक करने निकले थे।

## उदाहरण

JavaScript आपका कोड एक thread पर चलाता है, इसलिए फटी memory की चिंता नहीं, लेकिन `await` ठीक वही check-then-act race बनाता है: “token ग़ायब है” और “नया token संग्रहीत करें” के बीच, कितने भी दूसरे requests चल सकते हैं। यह TypeScript token प्रदाता एक छोटे async mutex के साथ दोहरी-जाँच लॉकिंग उपयोग करता है।

```typescript
export class AsyncMutex {
  private tail: Promise<void> = Promise.resolve();

  async runExclusive<T>(work: () => Promise<T>): Promise<T> {
    const previous = this.tail;
    let release!: () => void;
    this.tail = new Promise<void>((resolve) => (release = resolve));
    await previous;
    try {
      return await work();
    } finally {
      release();
    }
  }
}

export interface AccessToken {
  value: string;
  expiresAt: number; // epoch milliseconds
}

export class TokenProvider {
  private token: AccessToken | undefined;
  private readonly refreshLock = new AsyncMutex();

  constructor(
    private readonly fetchToken: () => Promise<AccessToken>,
    private readonly refreshSkewMs = 60_000,
    private readonly now: () => number = Date.now,
  ) {}

  async getToken(): Promise<string> {
    const current = this.token;
    if (current && this.isFresh(current)) return current.value; // first check, no lock

    return this.refreshLock.runExclusive(async () => {
      const latest = this.token;
      if (latest && this.isFresh(latest)) return latest.value; // second check, under lock

      const fresh = await this.fetchToken();
      this.token = fresh; // publish only a complete token
      return fresh.value;
    });
  }

  /** Called when the provider rejects a token early (revoked, rotated keys). */
  invalidate(rejected: string): void {
    if (this.token?.value === rejected) this.token = undefined;
  }

  private isFresh(token: AccessToken): boolean {
    return token.expiresAt - this.refreshSkewMs > this.now();
  }
}
```

यहाँ यह एक भुगतान client में जुड़ा है। `invalidate` method मानों की तुलना करता है ताकि एक पुराना token पकड़े एक धीमा request एक नए वाले को न फेंक सके जिसे दूसरा request पहले ही ला चुका है।

```typescript
const tokens = new TokenProvider(async () => {
  const response = await fetch("https://auth.payments.example.com/oauth/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "client_credentials",
      client_id: process.env.PAYMENTS_CLIENT_ID ?? "",
      client_secret: process.env.PAYMENTS_CLIENT_SECRET ?? "",
    }),
    signal: AbortSignal.timeout(5_000),
  });
  if (!response.ok) throw new Error(`token endpoint returned ${response.status}`);
  const body = (await response.json()) as { access_token: string; expires_in: number };
  return { value: body.access_token, expiresAt: Date.now() + body.expires_in * 1_000 };
});

export async function capturePayment(paymentId: string, amountCents: number): Promise<void> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const token = await tokens.getToken();
    const response = await fetch(`https://api.payments.example.com/v1/payments/${paymentId}/capture`, {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify({ amountCents }),
    });
    if (response.status === 401 && attempt === 0) {
      tokens.invalidate(token); // token was rejected early; refresh once and retry
      continue;
    }
    if (!response.ok) throw new Error(`capture failed with ${response.status}`);
    return;
  }
}

// After a restart, 200 concurrent captures trigger exactly one token request.
await Promise.all(pendingCaptures.map((p) => capturePayment(p.id, p.amountCents)));

declare const pendingCaptures: { id: string; amountCents: number }[];
```

JavaScript में शुद्ध एक-बार आरंभ के लिए, एक और भी सरल मुहावरा मौजूद है: promise को ही cache करें (`this.ready ??= this.load()`)। पहला कॉलर promise synchronously बनाता है, और हर बाद का कॉलर उसी की प्रतीक्षा करता है, इसलिए कोई lock आवश्यक नहीं। दोहरी-जाँच लॉकिंग तब अपनी उपयोगिता दिखाती है जब स्थिति फिर से असत्य हो सकती है (समाप्ति, अमान्यकरण) या जब एक विफल प्रयास को हमेशा के लिए cache नहीं किया जाना चाहिए।

## कब उपयोग करें

- एक साझा संसाधन बनाना या refresh करना महँगा है, एक hot पथ पर आवश्यक है, और लगभग हमेशा पहले से उपलब्ध है।
- डुप्लिकेट निर्माण हानिकारक है: यह एक दर सीमा से टकराता है, पैसा ख़र्च करता है, अतिरिक्त connections खोलता है, या एक “केवल एक instance” invariant तोड़ता है।
- मान समाप्त या अमान्य हो सकता है, इसलिए एक सरल “एक बार आरंभ करें” primitive फ़िट नहीं होता।
- आपका प्लेटफ़ॉर्म सुरक्षित रूप से प्रकाशित करने का एक स्पष्ट, प्रलेखित तरीक़ा देता है (Java में `volatile`, C++ या Rust में acquire और release के साथ atomics, या एक single-threaded event loop)।
- profiling दिखाता है कि read पथ पर lock वास्तव में कुछ लागत रखता है।

## कब उपयोग न करें

- आपकी भाषा में एक अंतर्निहित lazy या once primitive है (.NET में `Lazy<T>`, Rust में `OnceLock`, Go में `sync.Once`, Java में holder-class मुहावरा, C++11 में फ़ंक्शन-स्थानीय statics)। उसे उपयोग करें; वह उसी पैटर्न को सही ढंग से encode करता है।
- आप अपने प्लेटफ़ॉर्म के memory मॉडल को इतनी अच्छी तरह नहीं समझा सकते कि साबित कर सकें कि unlocked read सुरक्षित है। टूटा version x86 पर हर टेस्ट पास करता है और कमज़ोर hardware पर production में विफल होता है।
- object बनाना सस्ता है। startup पर उत्सुक आरंभ समस्या को पूरी तरह हटाता है।
- lock विवाद रहित है और पथ hot नहीं है। पूरी जाँच के चारों ओर एक सादा lock सरल और सही है।
- सुरक्षित स्थिति एक परिवर्तनशील collection है जिसे कॉलर पढ़ते और लिखते रहते हैं। दोहरी-जाँच लॉकिंग एक मान के प्रकाशन की रक्षा करती है, निरंतर पहुँच की नहीं; एक [रीड-राइट लॉक](../रीड-राइट-लॉक/) या एक [मॉनिटर ऑब्जेक्ट](../मॉनिटर-ऑब्जेक्ट/) उपयोग करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| तेज़ पथ की लागत केवल एक read है, बिना lock प्राप्ति के | ग़लत करना कुख्यात रूप से आसान; टूटा रूप सही दिखता है |
| गारंटी देता है कि महँगा काम प्रति आवश्यक संक्रमण एक बार चलता है | सहीपन भाषा memory मॉडल पर निर्भर करता है, केवल कोड पर नहीं |
| साझा credentials और caches के thundering-herd refreshes रोकता है | दो जाँचें और एक lock एक lazy primitive की तुलना में पढ़ना कठिन है |
| एक-बार आरंभ primitives के विपरीत, समाप्त होने वाले मानों के लिए काम करता है | एक धीमे refresh के दौरान आने वाले कॉलर अभी भी lock पर प्रतीक्षा करते हैं |
| धीमे पथ के चारों ओर अवलोकनीयता जोड़ना आसान | विफलता संचालन (अगर आरंभ विफल हो तो?) को स्पष्ट डिज़ाइन चाहिए |

केंद्रीय तनाव सामान्य पथ पर गति और सहीपन में विश्वास के बीच है। पैटर्न विशुद्ध रूप से एक अनुकूलन के रूप में मौजूद है, और इसका unlocked read ठीक उस प्रकार की data race है जिसे memory मॉडल अपरिभाषित या आश्चर्यजनक बनाने के लिए डिज़ाइन किए गए हैं। चतुराई के लिए तभी भुगतान करें जब आप दिखा सकें कि lock मायने रखता है, और एक library primitive को प्राथमिकता दें जिसे किसी और ने पहले ही सही साबित किया है। जब आप इसे हाथ से लिखें, तो इसे छोटा रखें, दोनों जाँचों के कारण पर टिप्पणी करें, और प्रकाशन चरण को एक पूरी तरह बने मान के एक अकेले असाइनमेंट के रूप में रखें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **एक बार प्रकाशित करें, पूरा प्रकाशित करें।** object को एक स्थानीय variable में बनाएँ और अंत में एक अकेले चरण में उसे साझा field को असाइन करें। कभी field असाइन करके फिर उसे न भरें।
- **field को सही ढंग से चिह्नित करें।** Java को field पर `volatile` चाहिए। C++ को read पर `memory_order_acquire` और write पर `memory_order_release` के साथ `std::atomic<T*>` चाहिए। .NET में, `Volatile.Read` और `Volatile.Write` या, बेहतर, `Lazy<T>` उपयोग करें।
- **जाँचने से पहले एक स्थानीय में कॉपी करें।** साझा field को एक बार एक स्थानीय में पढ़ें और स्थानीय को जाँचें, जैसा उदाहरण करता है। field को दो बार पढ़ना दो अलग मान लौटा सकता है।
- **तय करें कि विफलता का क्या मतलब है।** अगर आरंभ विफल हो, तो field को अनसेट छोड़ें ताकि अगला कॉलर फिर से कोशिश कर सके। एक अस्वीकृत promise को हमेशा के लिए cache करना “promise cache करें” मुहावरे में एक सामान्य bug है।
- **समाप्ति से पहले refresh करें।** एक skew (उदाहरण 60 सेकंड उपयोग करता है) का मतलब है कि कॉलर तब refresh करते हैं जब पुराना token अभी भी काम करता है, इसलिए प्रगति में requests सीमा पर विफल नहीं होते।
- **समवर्तिता के साथ टेस्ट करें।** एक stub initializer पर कई समवर्ती कॉलर चलाएँ जो कॉलें गिनता है और धीरे resolve होता है, फिर assert करें कि गिनती एक है। threaded भाषाओं में, ARM जैसे कमज़ोर क्रम वाले hardware पर stress tests जोड़ें, और ThreadSanitizer या jcstress जैसे tools उपयोग करें।
- **JavaScript में साझा memory।** अगर आप कभी `SharedArrayBuffer` के साथ worker threads के पार स्थिति साझा करते हैं, तो वही memory-मॉडल चिंताएँ लौटती हैं; पहली जाँच और प्रकाशन दोनों के लिए `Atomics` ऑपरेशन उपयोग करें।

## ज्ञात उपयोग

- डॉटनेट का `System.Lazy<T>` अपने thread-safe mode में और `LazyInitializer.EnsureInitialized` आपके लिए पैटर्न लागू करते हैं।
- रस्ट का `std::sync::OnceLock` और गो का `sync.Once` एक atomic तेज़-पथ जाँच के बाद एक locked धीमा पथ उपयोग करते हैं।
- सी++11 फ़ंक्शन-स्थानीय statics के thread-safe आरंभ की गारंटी देता है, और compilers आमतौर पर इसे एक guard-variable जाँच के बाद एक lock से लागू करते हैं।
- कई ओऑथ client libraries token refresh को एक जाँच, एक lock, और एक पुनः-जाँच से सुरक्षित करती हैं, जैसा उदाहरण में।

## संबंधित पैटर्न

- [लेज़ी इनिशियलाइज़ेशन](../लेज़ी-इनिशियलाइज़ेशन/): पहले उपयोग तक निर्माण टालने का व्यापक विचार; दोहरी-जाँच लॉकिंग इसे करने का एक thread-safe तरीक़ा है।
- [सिंगलटन](../सिंगलटन/): पैटर्न का क्लासिक client, और वह परिवेश जिसमें इसका टूटना प्रसिद्ध हुआ।
- [स्कोप्ड लॉकिंग](../स्कोप्ड-लॉकिंग/): सुनिश्चित करता है कि धीमे पथ में lock हमेशा छोड़ा जाए, आरंभ विफल होने पर भी।
- [थ्रेड-सेफ़ इंटरफ़ेस](../थ्रेड-सेफ़-इंटरफ़ेस/): आंतरिक कॉलों से locking ओवरहेड दूर रखने के लिए एक और POSA2 पैटर्न।
- [मॉनिटर ऑब्जेक्ट](../मॉनिटर-ऑब्जेक्ट/): सरल, हमेशा-locked विकल्प जब पहुँच एक-बार के बजाय निरंतर हो।
- [फ़्यूचर और प्रॉमिस](../फ़्यूचर-और-प्रॉमिस/): एक साझा promise cache करना एक-बार आरंभ के लिए lock-मुक्त JavaScript मुहावरा है।
- [रीड-राइट लॉक](../रीड-राइट-लॉक/): सही उपकरण जब सुरक्षित डेटा बार-बार पढ़ा और संशोधित किया जाता है, केवल एक बार प्रकाशित नहीं।

## संदर्भ और आगे पढ़ने के लिए

- Douglas C. Schmidt और Tim Harrison, “Double-Checked Locking: An Optimization Pattern for Efficiently Initializing and Accessing Thread-safe Objects”, *Pattern Languages of Program Design 3* में, Addison-Wesley, 1997। मूल पैटर्न लेख। <https://www.dre.vanderbilt.edu/~schmidt/PDF/DC-Locking.pdf>
- Douglas Schmidt, Michael Stal, Hans Rohnert, और Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000। Double-Checked Locking Optimization पैटर्न शामिल है।
- Scott Meyers और Andrei Alexandrescu, “C++ and the Perils of Double-Checked Locking”, *Dr. Dobb's Journal*, 2004। <https://www.aristeia.com/Papers/DDJ_Jul_Aug_2004_revised.pdf>
- David Bacon, Joshua Bloch, Jeff Bogda, और अन्य, “The 'Double-Checked Locking is Broken' Declaration”। <https://www.cs.umd.edu/~pugh/java/memoryModel/DoubleCheckedLocking.html>
- Brian Goetz, Tim Peierls, Joshua Bloch, Joseph Bowbeer, David Holmes, और Doug Lea, *Java Concurrency in Practice*, Addison-Wesley, 2006, अध्याय 16, “The Java Memory Model”। <https://jcip.net/>
- Microsoft, “Lazy<T> Class”, .NET API दस्तावेज़ीकरण। <https://learn.microsoft.com/en-us/dotnet/api/system.lazy-1>
- Rust मानक library दस्तावेज़ीकरण, “OnceLock”। <https://doc.rust-lang.org/std/sync/struct.OnceLock.html>
- Go मानक library दस्तावेज़ीकरण, package `sync` (`Once`)। <https://pkg.go.dev/sync>
- Wikipedia, “Double-checked locking”। <https://en.wikipedia.org/wiki/Double-checked_locking>
