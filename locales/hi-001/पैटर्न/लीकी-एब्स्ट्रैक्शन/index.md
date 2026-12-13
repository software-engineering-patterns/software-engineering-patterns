---
title: लीकी एब्स्ट्रैक्शन
slug: लीकी-एब्स्ट्रैक्शन
category: anti-patterns
kind: anti-pattern
summary: एक अमूर्तन जो अपने अंतर्निहित विवरण छिपाने का दावा करता है लेकिन सही या स्वीकार्य व्यवहार पाने के लिए callers को फिर भी उन्हें समझने पर मजबूर करता है।
aliases:
  - लीकी एब्स्ट्रैक्शन
  - रिसता अमूर्तन
  - रिसते अमूर्तनों का नियम
  - Leaky Abstraction
  - Law of Leaky Abstractions
tags:
  - abstraction
  - api-design
  - distributed-systems
  - performance
related:
  - सूचना-छिपाना
  - n1-क्वेरी-समस्या
  - चैटी-i-o
  - रिमोट-फ़साड
  - रिपॉज़िटरी
  - एंटी-करप्शन-लेयर
  - फ़साड
  - इनर-प्लेटफ़ॉर्म-इफ़ेक्ट
---
# लीकी एब्स्ट्रैक्शन

## सारांश

एक leaky abstraction एक interface है जो वादा करता है कि आप उसके नीचे जो है उसे अनदेखा कर सकते हैं, फिर भार में, विफलता पर, या किनारों पर उस वादे को तोड़ता है। Joel Spolsky के 2002 के निबंध “The Law of Leaky Abstractions” ने सामान्य नियम बताया: “सभी गैर-तुच्छ अमूर्तन, कुछ हद तक, रिसते हैं।” रिसाव अपरिहार्य हैं; anti-pattern ऐसे डिज़ाइन करना है मानो वे न हों, इसलिए रिसाव callers को outages, प्रदर्शन चट्टानों, और भ्रामक त्रुटियों के रूप में आश्चर्यचकित करते हैं। अच्छे अमूर्तन अपनी महत्वपूर्ण लागतें और विफलता मोड अपने interface में स्वीकार करते हैं।

## अन्य नाम

रिसते अमूर्तनों का नियम (Law of Leaky Abstractions), Spolsky के निबंध के नाम पर। निकट से संबंधित विचारों में [fallacies of distributed computing](https://en.wikipedia.org/wiki/Fallacies_of_distributed_computing) शामिल हैं, जो “network बस एक function call है” के रिसाव सूचीबद्ध करती हैं, और Hyrum's Law, जो कहता है कि पर्याप्त users के साथ एक interface के हर अवलोकनीय व्यवहार पर निर्भर किया जाएगा, अनुबंध चाहे जो कहे।

## लक्षण

- **“आपको जानना होगा कि यह नीचे कैसे काम करता है।”** एक [abstraction](https://en.wikipedia.org/wiki/Abstraction_(computer_science)) के लिए onboarding docs में इसके आंतरिक भागों पर एक खंड शामिल है, क्योंकि callers अन्यथा इसका अच्छी तरह उपयोग नहीं कर सकते।
- **अदृश्य विवरणों पर निर्भर प्रदर्शन।** कोड जो एक in-memory सूची पर एक loop जैसा दिखता है प्रति तत्व एक database query या HTTP (Hypertext Transfer Protocol) अनुरोध जारी करता है।
- **विदेशी त्रुटियाँ।** `getCustomer` नाम का एक method `ECONNRESET`, एक SQL deadlock code, या एक HTTP 429 status throw करता है, जिनमें से किसी का interface ने उल्लेख नहीं किया।
- **workarounds जो अमूर्तन के चारों ओर पहुँचते हैं।** callers concrete type पर cast करते हैं, एक “raw” escape hatch call करते हैं, या wrapper के बाहर sleeps और retries जोड़ते हैं।
- **व्यवहार जो पैमाने के साथ बदलता है।** अमूर्तन developer के laptop पर काम करता है और अधिक data, अधिक latency, या अधिक concurrency के साथ production में विफल होता है।
- **Spolsky के क्लासिक उदाहरण:** TCP (Transmission Control Protocol) cable निकाले जाने तक एक विश्वसनीय stream प्रस्तुत करता है; SQL query plan को तब तक छिपाता है जब तक एक query एक समकक्ष से हज़ार गुना धीमी न हो; एक द्वि-आयामी array को columns के बजाय rows द्वारा iterate करना caching के कारण गति बदलता है।

## कारण

- **उन चीज़ों को छिपाना जो मायने रखती हैं।** latency, आंशिक विफलता, क्रम, और लागत ऐसे विवरण नहीं हैं जिन्हें आप दूर अमूर्त कर सकें। एक interface जो उन्हें छिपाता है वह जानकारी छिपाता है जो callers को चाहिए।
- **लक्ष्य के रूप में स्थान पारदर्शिता।** Waldo, Wyant, Wollrath, और Kendall के “A Note on Distributed Computing” ने तर्क दिया कि remote objects को local जैसा दिखाना एक ग़लती है, क्योंकि latency, memory पहुँच, आंशिक विफलता, और concurrency मूल रूप से भिन्न हैं।
- **happy path से डिज़ाइन करना।** interface सफल calls के आसपास आकार दिया गया; timeouts और retries बाद में जोड़े गए।
- **अपने लिए generic wrappers।** एक समृद्ध library को एक “सरल” वाले में लपेटना अक्सर उन features को हटाता है जिनकी आपको चीज़ें ग़लत होने पर ज़रूरत होती है, और एक परत जोड़ता है जो दोनों तरफ़ रिसती है।
- **object-relational mapping आशावाद।** tables को object graphs मानना lazy loading आश्चर्यों को आमंत्रित करता है; Ted Neward ने [object-relational impedance mismatch](https://en.wikipedia.org/wiki/Object%E2%80%93relational_impedance_mismatch) पर अपने निबंध में इस क्षेत्र को “computer science का Vietnam” कहा।

## परिणाम

- **प्रदर्शन चट्टानें।** [N+1 क्वेरी समस्या](../n1-क्वेरी-समस्या/) और [चैटी I/O](../चैटी-i-o/) एक ऐसे अमूर्तन के विशिष्ट परिणाम हैं जो remote calls को मुफ़्त दिखाता है।
- **नाज़ुक त्रुटि handling।** callers या तो अज्ञात त्रुटियों को अनदेखा करते हैं या उन परतों से strings मिलाकर उन्हें पकड़ते हैं जिनके बारे में उन्हें जानना नहीं चाहिए।
- **अमूर्तन जो सीखते समय समय बचाते हैं लेकिन debugging करते समय समय खर्च करते हैं।** Spolsky का बिंदु: अमूर्तन कोड लिखना तेज़ करता है, लेकिन जब कुछ ग़लत होता है तब भी आपको नीचे की परत समझनी होगी।
- **रिसाव के ज़रिए coupling।** एक बार callers अंतर्निहित व्यवहार पर निर्भर हो जाएँ, आप उन्हें तोड़े बिना implementation नहीं बदल सकते, जो अमूर्तन के उद्देश्य को विफल करता है।
- **झूठा आत्मविश्वास।** टीमें मानती हैं कि एक घटक अदला-बदली योग्य है क्योंकि interface ऐसा कहता है, फिर एक migration के दौरान कुछ और सीखती हैं।

## उदाहरण

एक storefront टीम ने अपनी customer सर्विस के REST (Representational State Transfer) API को एक repository में लपेटा ताकि application कोड को “HTTP के बारे में जानने की ज़रूरत न हो”:

```typescript
interface Customer { id: string; name: string; tier: "standard" | "gold" }

export interface CustomerRepository {
  get(id: string): Promise<Customer>;
}

export class HttpCustomerRepository implements CustomerRepository {
  constructor(private readonly baseUrl: string) {}

  async get(id: string): Promise<Customer> {
    const response = await fetch(`${this.baseUrl}/customers/${encodeURIComponent(id)}`);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return (await response.json()) as Customer;
  }
}

// Application code, written against the "simple" interface.
export async function goldCustomersWithOpenOrders(
  orders: { customerId: string }[],
  customers: CustomerRepository,
): Promise<Customer[]> {
  const result: Customer[] = [];
  for (const order of orders) {
    const customer = await customers.get(order.customerId); // one network round trip per order
    if (customer.tier === "gold") result.push(customer);
  }
  return result;
}
```

interface एक map lookup जैसा दिखता है। production में, 5,000 orders पर एक report 40 ms प्रत्येक पर 5,000 क्रमिक HTTP calls करती है: तीन मिनट से अधिक। जब customer सर्विस burst को rate-limit करती है, callers `Error: HTTP 429` देखते हैं और उन्हें पता नहीं कि retry करें या नहीं। एक लापता ग्राहक और एक अप्राप्य सर्विस दोनों generic त्रुटियों के रूप में सामने आते हैं। कोई timeout नहीं है, इसलिए एक धीमा response पूरी report को रोक देता है। इनमें से हर व्यवहार उस network से आता है जिसे interface ने छिपाने का दावा किया।

## रीफ़ैक्टर किया गया समाधान

आप रिसाव नहीं हटा सकते, इसलिए महत्वपूर्ण वालों को अनुबंध का हिस्सा बनाएँ। interface को वास्तविक लागतों के आसपास डिज़ाइन करें: जहाँ round trips महँगे हैं वहाँ batch operations, स्पष्ट timeouts और cancellation, और caller के शब्दों में व्यक्त त्रुटियाँ जिनमें यह तय करने के लिए पर्याप्त जानकारी हो कि क्या करना है।

```typescript
interface Customer { id: string; name: string; tier: "standard" | "gold" }

export type CustomerLookupError =
  | { kind: "not-found"; id: string }
  | { kind: "unavailable"; retryAfterMs?: number }
  | { kind: "timeout"; afterMs: number };

export class CustomerLookupFailed extends Error {
  constructor(readonly detail: CustomerLookupError) { super(`Customer lookup failed: ${detail.kind}`); }
}

export interface CustomerDirectory {
  /** One remote call for up to 500 ids. Missing ids are absent from the map. */
  getMany(ids: readonly string[], options: { timeoutMs: number }): Promise<Map<string, Customer>>;
}

export class HttpCustomerDirectory implements CustomerDirectory {
  static readonly maxBatch = 500;
  constructor(private readonly baseUrl: string) {}

  async getMany(ids: readonly string[], { timeoutMs }: { timeoutMs: number }): Promise<Map<string, Customer>> {
    const unique = [...new Set(ids)];
    const result = new Map<string, Customer>();
    for (let i = 0; i < unique.length; i += HttpCustomerDirectory.maxBatch) {
      const batch = unique.slice(i, i + HttpCustomerDirectory.maxBatch);
      let response: Response;
      try {
        response = await fetch(`${this.baseUrl}/customers:batchGet`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ ids: batch }),
          signal: AbortSignal.timeout(timeoutMs),
        });
      } catch (error) {
        if (error instanceof DOMException && error.name === "TimeoutError") {
          throw new CustomerLookupFailed({ kind: "timeout", afterMs: timeoutMs });
        }
        throw new CustomerLookupFailed({ kind: "unavailable" });
      }
      if (response.status === 429 || response.status >= 500) {
        const retryAfter = Number(response.headers.get("retry-after"));
        throw new CustomerLookupFailed({ kind: "unavailable", retryAfterMs: retryAfter ? retryAfter * 1000 : undefined });
      }
      for (const customer of (await response.json()) as Customer[]) result.set(customer.id, customer);
    }
    return result;
  }
}

// Usage: the caller sees the cost model (batching, timeout) and handles failures in its own terms.
export async function goldCustomersWithOpenOrders(
  orders: { customerId: string }[],
  directory: CustomerDirectory,
): Promise<Customer[]> {
  const customers = await directory.getMany(orders.map((o) => o.customerId), { timeoutMs: 2_000 });
  return [...customers.values()].filter((c) => c.tier === "gold");
}
```

report अब 5,000 के बजाय दस calls करती है। नाम `CustomerDirectory` और timeout के साथ `getMany` signature पाठक को बताते हैं कि यह एक remote lookup है, एक collection नहीं। त्रुटियाँ एक छोटा, बंद सेट हैं जिस पर caller कार्य कर सकता है: एक देरी के बाद retry करें, एक लापता record की रिपोर्ट करें, या छोड़ दें। HTTP विवरण अभी भी छिपे हैं, जो अमूर्तन का उपयोगी भाग है; जो अब छिपा नहीं है वह लागत और विफलता व्यवहार है, जिसकी callers को हमेशा ज़रूरत थी।

कुछ व्यावहारिक दिशानिर्देश:

- **तंत्र छिपाएँ, लागत उजागर करें।** callers को wire format की ज़रूरत नहीं; उन्हें यह जानना ज़रूरी है कि एक call remote, धीमी, या सीमित है।
- **सीमा पर त्रुटियों का अनुवाद करें।** एक [एंटी-करप्शन लेयर](../एंटी-करप्शन-लेयर/) या adapter को विदेशी त्रुटियों को domain वालों पर map करना चाहिए, मूल को debugging के लिए एक कारण के रूप में रखते हुए।
- **मोटे-दाने वाले remote interfaces पसंद करें।** एक [रिमोट फ़साड](../रिमोट-फ़साड/) ठीक इसलिए मौजूद है क्योंकि बारीक interfaces latency रिसते हैं।
- **एक परत नीचे जानें।** Spolsky की व्यावहारिक सलाह: आपको अभी भी सीखना होगा कि आप जिस अमूर्तन का उपयोग करते हैं उसके नीचे क्या है, क्योंकि आप अंततः इसे debug करेंगे।
- **उस अवलोकनीय व्यवहार को प्रलेखित करें जिसका आप समर्थन करने को तैयार हैं** और उसका परीक्षण करें, क्योंकि Hyrum's Law के अनुसार users बाक़ी पर वैसे भी निर्भर होंगे।

## कब उपयोग करें

एक ज्ञात रिसाव स्वीकार करना उचित है जब:

- **सरल इंटरफ़ेस लगभग सभी उपयोगों को कवर करता है**, और रिसाव केवल उस पैमाने पर मायने रखता है जिस तक आप नहीं पहुँचेंगे। एक कमांड-लाइन टूल में एक स्थानीय इन-मेमोरी रिपॉज़िटरी सुरक्षित रूप से नेटवर्क चिंताओं को अनदेखा कर सकती है।
- **आप प्रोटोटाइप बना रहे हैं** और एक उच्च-स्तरीय इंटरफ़ेस की सुविधा चाहते हैं, वास्तविक वर्कलोड आने पर इस पर फिर से विचार करने की योजना के साथ।
- **रिसाव प्रलेखित और निगरानी में है**, उदाहरण के लिए परीक्षणों में क्वेरी लॉगिंग और N+1 पहचान के साथ उपयोग किया गया एक ओआरएम (ऑब्जेक्ट-रिलेशनल मैपिंग), ताकि टीम उपयोगकर्ताओं से पहले लागत पकड़ ले।
- **विकल्प बदतर है।** एक पूरी तरह ईमानदार इंटरफ़ेस इतना विस्तृत हो सकता है कि यह एक अमूर्तन होना बंद कर दे, जो [इनर-प्लेटफ़ॉर्म इफ़ेक्ट](../इनर-प्लेटफ़ॉर्म-इफ़ेक्ट/) का जाल है।

## कब उपयोग न करें

- **जब अमूर्तन एक network सीमा को एक local-दिखने वाले interface के पीछे छिपाता है** और loops में या hot paths पर उपयोग किया जाता है।
- **जब विफलताओं को सही ढंग से संभालना होगा**, जैसे payments, inventory आरक्षण, या कुछ भी जो दो बार नहीं किया जाना चाहिए।
- **जब implementation के बदलने की उम्मीद है।** रिसे व्यवहार से coupled callers बदलाव पर टूटेंगे।
- **जब latency या लागत user के लिए मायने रखती है**, क्योंकि अमूर्तन ठीक वही जानकारी छिपाएगा जो उन्हें कम रखने के लिए चाहिए।
- **जब अमूर्तन की त्रुटियों की व्याख्या** caller implementation जाने बिना नहीं कर सकता।

## संबंधित पैटर्न

- [सूचना छिपाना](../सूचना-छिपाना/): वह सिद्धांत जिसे अमूर्तन लागू करते हैं; एक leaky abstraction ग़लत चीज़ें छिपाता है, या जो नहीं छिपा सकता उसे छिपाने का दावा करता है।
- [N+1 क्वेरी समस्या](../n1-क्वेरी-समस्या/): data-access अमूर्तनों का सबसे सामान्य प्रदर्शन रिसाव।
- [चैटी I/O](../चैटी-i-o/): कई छोटी remote calls, अक्सर बारीक interfaces के कारण जो local दिखते हैं।
- [रिमोट फ़साड](../रिमोट-फ़साड/): remoteness छिपाने के बजाय remote उपयोग के लिए डिज़ाइन किया एक मोटे-दाने वाला interface।
- [रिपॉज़िटरी](../रिपॉज़िटरी/): persistence पर एक उपयोगी अमूर्तन जो तब रिसता है जब यह दिखावा करता है कि remote stores in-memory collections हैं।
- [एंटी-करप्शन लेयर](../एंटी-करप्शन-लेयर/): सीमा पर दूसरे सिस्टम के model और त्रुटियों का अनुवाद करता है ताकि वे अंदर न रिसें।
- [फ़साड](../फ़साड/): एक उपप्रणाली को सरल बनाता है; एक facade जो आवश्यक लागतें छिपाता है एक leaky abstraction बन जाता है।
- [इनर-प्लेटफ़ॉर्म इफ़ेक्ट](../इनर-प्लेटफ़ॉर्म-इफ़ेक्ट/): विपरीत विफलता, जहाँ एक अमूर्तन इतना उजागर करता है कि यह अपने नीचे के platform को फिर से बनाता है।

## संदर्भ और आगे पढ़ने के लिए

- Joel Spolsky, “The Law of Leaky Abstractions”, *Joel on Software*, 2002। <https://www.joelonsoftware.com/2002/11/11/the-law-of-leaky-abstractions/>
- Wikipedia, “Leaky abstraction”। <https://en.wikipedia.org/wiki/Leaky_abstraction>
- Jim Waldo, Geoff Wyant, Ann Wollrath, और Sam Kendall, “A Note on Distributed Computing”, Sun Microsystems Laboratories तकनीकी रिपोर्ट SMLI TR-94-29, 1994।
- Wikipedia, “Fallacies of distributed computing”। <https://en.wikipedia.org/wiki/Fallacies_of_distributed_computing>
- Hyrum Wright, “Hyrum's Law”। <https://www.hyrumslaw.com/>
- Titus Winters, Tom Manshreck, और Hyrum Wright (संपादक), *Software Engineering at Google: Lessons Learned from Programming Over Time*, O'Reilly Media, 2020। Hyrum's Law और बदलते interfaces पर इसके प्रभाव पर चर्चा करता है।
- Ted Neward, “The Vietnam of Computer Science”, 2006। object-relational mapping के रिसावों पर एक निबंध।
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002। Remote Facade, Repository, और बारीक remote interfaces की लागत को कवर करता है।
- David L. Parnas, “On the Criteria to Be Used in Decomposing Systems into Modules”, *Communications of the ACM*, 1972। information hiding की नींव। <https://doi.org/10.1145/361598.361623>
