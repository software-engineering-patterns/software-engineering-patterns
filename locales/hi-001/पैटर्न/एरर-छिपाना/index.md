---
title: एरर छिपाना
slug: एरर-छिपाना
category: anti-patterns
kind: anti-pattern
summary: कोड एक त्रुटि पकड़ता है और फिर इसे त्याग देता है, इसे एक डिफ़ॉल्ट मान से ढकता है, या इसे एक अस्पष्ट वाली से बदलता है, इसलिए विफलताएँ तब तक अनदेखी रहती हैं जब तक वे कहीं दूर सामने न आएँ।
aliases:
  - एरर हाइडिंग
  - त्रुटि छिपाना
  - त्रुटि निगलना
  - अपवाद निगलना
  - मौन विफलता
  - पोकेमॉन अपवाद हैंडलिंग
  - Error Hiding
  - Error swallowing
  - Exception swallowing
  - Silent failure
  - Pokemon exception handling
tags:
  - error-handling
  - exceptions
  - observability
  - reliability
  - debugging
related:
  - फ़ेल-फ़ास्ट
  - लेट-इट-क्रैश
  - कंट्रोल-फ़्लो-के-रूप-में-एक्सेप्शन
  - रिज़ल्ट-टाइप
  - एक्सेप्शन-ट्रैकिंग
  - स्ट्रक्चर्ड-लॉगिंग
  - नल-ऑब्जेक्ट
  - कॉलबैक-हेल
---
# एरर छिपाना

## सारांश

error hiding एक विफलता पकड़ना और फिर उसे ग़ायब करना है: एक ख़ाली `catch` block, एक `catch` जो `null` या एक डिफ़ॉल्ट लौटाता है, एक log पंक्ति जिसे कोई नहीं पढ़ता जिसके बाद सब सामान्य चलता है, या एक rethrow जो मूल कारण गिरा देता है। कोड मज़बूत दिखता है क्योंकि यह कभी crash नहीं होता, लेकिन विफलता गई नहीं है। यह बाद में लापता data, ग़लत योग, या एक ग्राहक शिकायत के रूप में दिखती है, उस पंक्ति से दूर जिसने इसे पैदा किया और बिना कोई साक्ष्य छोड़े।

## अन्य नाम

त्रुटि निगलना (error swallowing) या अपवाद निगलना (exception swallowing), code review में सबसे सामान्य नाम। मौन विफलता (silent failure), प्रभाव का वर्णन करते हुए। “Pokemon exception handling” (“gotta catch 'em all”) हर exception type को अंधाधुंध पकड़ने का लोककथा नाम है, सबसे सामान्य रूपों में से एक। Wikipedia anti-pattern को [error hiding](https://en.wikipedia.org/wiki/Error_hiding) के अंतर्गत प्रलेखित करता है।

## लक्षण

- **ख़ाली catch blocks।** `catch {}`, `catch (e) { /* ignore */ }`, या एक promise पर `.catch(() => {})`।
- **कोड में गहरे catch-all handlers।** एक पूरे function body के आसपास एक `try` जो हर त्रुटि type पकड़ता है और जारी रहता है, एक विशिष्ट, अपेक्षित विफलता पकड़ने के बजाय।
- **विफलता पर लौटाए डिफ़ॉल्ट।** एक `catch` से `return []`, `return 0`, या `return null`, इसलिए callers “कोई data नहीं” को “database बंद है” से अलग नहीं कर सकते।
- **log करें और जारी रखें।** `console.error(e)` जिसके बाद सफलता के समान कोड पथ, अक्सर एक log स्तर पर जो production में filter हो जाता है।
- **खोए कारण।** एक `catch` के अंदर `throw new Error("Something went wrong")` जो मूल त्रुटि को अनदेखा करता है, इसलिए stack trace और संदेश ग़ायब हो जाते हैं।
- **bugs जिन्हें पुनरुत्पादित नहीं किया जा सकता।** reports कहती हैं “कभी-कभी invoice योग शून्य है”, और logs या error tracker में कुछ भी इसे नहीं समझाता।
- **dashboards जो हमेशा हरे हैं।** त्रुटि दरें सपाट रहती हैं जबकि ग्राहक शिकायत करते हैं, क्योंकि त्रुटियाँ कभी उस बिंदु तक नहीं पहुँचतीं जहाँ उन्हें गिना जाता है।

## कारण

- **compiler या linter को शिकायत करना बंद करवाना।** Java में checked exceptions, या unhandled promise rejections के विरुद्ध एक नियम, लोगों को सबसे छोटा handler जोड़ने के लिए धकेलता है जो चेतावनी को चुप करे।
- **crash होने का डर।** “page कभी नहीं टूटना चाहिए” बदलकर “page को कभी एक त्रुटि नहीं दिखानी चाहिए” बन जाता है, जो एक अलग और ख़तरनाक आवश्यकता है।
- **यह न जानना कि त्रुटि के साथ क्या करना है।** एक निम्न-स्तरीय function तय नहीं कर सकता कि एक विफलता घातक है या नहीं, इसलिए यह डिफ़ॉल्ट रूप से तय करता है कि नहीं है।
- **अस्थायी कोड जो रह गया।** debugging या एक demo के दौरान जोड़ा एक `catch {}`, एक TODO के साथ जो अपने लेखक से अधिक जीवित रहा।
- **अपेक्षित और अप्रत्याशित विफलताओं को मिलाना।** “ग्राहक नहीं मिला” एक अपेक्षित परिणाम है और एक return मान का हक़दार है; “connection refused” एक दोष है और प्रसारित होने का हक़दार है। दोनों को एक जैसा मानना दूसरे को छिपाता है।
- **आशावादी डिफ़ॉल्ट।** एक ख़ाली सूची लौटाना उस क्षण में हानिरहित लगता है, यह सोचे बिना कि उस ख़ाली सूची पर कौन कार्य करेगा।

## परिणाम

- **दूषित data।** एक विफल write जो निगल लिया जाता है सिस्टम को ऐसी स्थिति में छोड़ता है जिसका किसी ने इरादा नहीं किया, और बाद के चरण उस पर निर्माण करते हैं।
- **नीचे की ओर ग़लत निर्णय।** एक pricing सर्विस जो त्रुटि पर 0 लौटाती है crash नहीं होती; यह सब कुछ मुफ़्त में बेचती है।
- **लंबी, महँगी debugging।** लक्षण समय और स्थान में कारण से दूर दिखता है। मूल त्रुटि के बिना, engineers अनुमान से घटनाओं को फिर से बनाते हैं।
- **खोई observability।** error tracking, alerting, और error budgets सभी त्रुटियों के दृश्य होने पर निर्भर हैं। छिपी त्रुटियाँ एक विफल सिस्टम को स्वस्थ दिखाती हैं।
- **सुरक्षा जोखिम।** निगली authorization या validation विफलताएँ उन अनुरोधों को पार जाने दे सकती हैं जिन्हें अस्वीकार किया जाना चाहिए था।
- **कोड में भरोसे का क्षरण।** एक बार एक टीम एक मौन catch पाती है, हर अस्पष्ट bug “शायद एक और” बन जाता है, और सिस्टम में आत्मविश्वास गिरता है।

## उदाहरण

एक subscription billing job हर अवधि की शुरुआत में ग्राहकों से charge करता है। हर helper अपनी त्रुटियों को “संभालता” है ताकि batch कभी न रुके।

```typescript
interface Subscription { id: string; customerId: string; planId: string; periodStart: Date }
interface Plan { id: string; monthlyPriceCents: number }

declare const db: {
  activeSubscriptions(): Promise<Subscription[]>;
  plan(id: string): Promise<Plan>;
  recordInvoice(subscriptionId: string, amountCents: number, chargeId: string | null): Promise<void>;
};
declare const payments: { charge(customerId: string, cents: number): Promise<{ id: string }> };
declare const tax: { rateFor(customerId: string): Promise<number> };

async function priceFor(sub: Subscription): Promise<number> {
  try {
    const plan = await db.plan(sub.planId);
    const rate = await tax.rateFor(sub.customerId);
    return Math.round(plan.monthlyPriceCents * (1 + rate));
  } catch {
    return 0; // "safe" default
  }
}

async function chargeCustomer(customerId: string, cents: number): Promise<string | null> {
  try {
    return (await payments.charge(customerId, cents)).id;
  } catch (e) {
    console.log("charge problem", e);
    return null;
  }
}

export async function runBilling(): Promise<void> {
  const subs = await db.activeSubscriptions();
  for (const sub of subs) {
    try {
      const amount = await priceFor(sub);
      const chargeId = await chargeCustomer(sub.customerId, amount);
      await db.recordInvoice(sub.id, amount, chargeId);
    } catch {
      // keep the batch going
    }
  }
}
```

इस कोड के ज़रिए एक बुरी रात का अनुसरण करें। tax सर्विस बीस मिनट के लिए time out होती है। `priceFor` उस खिड़की में हर subscription के लिए 0 लौटाता है, `chargeCustomer` ख़ुशी से 0 cents charge करता है (या gateway इसे अस्वीकार करता है और कोड `null` दर्ज करता है), और `recordInvoice` कुछ नहीं के लिए एक भुगतान किया invoice लिखता है। job सफलतापूर्वक बाहर निकलता है। monitoring कोई त्रुटि नहीं दिखाता। finance महीने के अंत में अंतराल खोजता है, और कोई logs replay किए बिना नहीं बता सकता कि कौन से ग्राहक प्रभावित हुए, जिनमें debug स्तर पर केवल “charge problem” है।

## रीफ़ैक्टर किया गया समाधान

सिद्धांत सरल है: एक त्रुटि को केवल वहाँ संभालें जहाँ आप इसके बारे में कुछ अर्थपूर्ण कर सकें, और बाक़ी सब कुछ ऊपर यात्रा करने दें, अपने संदर्भ के साथ, एक ऐसे स्थान पर जो कर सके। व्यवहार में इसका मतलब कुछ ठोस आदतें हैं।

**अपेक्षित परिणामों को दोषों से अलग करें।** अपेक्षित परिणामों (card अस्वीकृत, ग्राहक के पास कोई plan नहीं) को मानों के रूप में model करें, एक [रिज़ल्ट टाइप](../रिज़ल्ट-टाइप/) या एक discriminated union का उपयोग करते हुए। अप्रत्याशित दोषों (timeouts, bugs) को exceptions के रूप में प्रसारित होने दें।

**संकीर्ण रूप से पकड़ें।** वह विशिष्ट त्रुटि पकड़ें जिसकी आप अपेक्षा करते हैं और जानते हैं कि कैसे संभालना है, और बाक़ी सब कुछ rethrow करें।

**कारण संरक्षित करें।** जब आप संदर्भ जोड़ने के लिए एक त्रुटि लपेटते हैं, तो ES2022 `cause` विकल्प के साथ मूल पास करें।

**सीमा पर विफलता नीति तय करें।** batch loop वह एक स्थान है जो जानता है कि क्या एक विफल subscription को run रोकना चाहिए। यह हर विफलता को इस तरह दर्ज करता है कि कोई देखेगा, और अगर कोई हुई तो एक समग्र विफलता की रिपोर्ट करता है।

```typescript
// Thrown by our payment gateway adapter when the processor declines the card.
export class CardDeclinedError extends Error {
  constructor(readonly customerId: string, readonly reason: string) {
    super(`card declined for ${customerId}: ${reason}`);
    this.name = "CardDeclinedError";
  }
}

type ChargeOutcome =
  | { kind: "charged"; chargeId: string }
  | { kind: "declined"; reason: string };

async function priceFor(sub: Subscription): Promise<number> {
  // No catch: if pricing fails, the amount is unknown, and guessing is worse than stopping.
  const [plan, rate] = await Promise.all([db.plan(sub.planId), tax.rateFor(sub.customerId)]);
  return Math.round(plan.monthlyPriceCents * (1 + rate));
}

async function chargeCustomer(customerId: string, cents: number): Promise<ChargeOutcome> {
  try {
    const { id } = await payments.charge(customerId, cents);
    return { kind: "charged", chargeId: id };
  } catch (err) {
    if (err instanceof CardDeclinedError) return { kind: "declined", reason: err.reason };
    throw new Error(`payment gateway failed for customer ${customerId}`, { cause: err });
  }
}

interface BillingReport { charged: number; declined: string[]; failed: { subscriptionId: string; error: unknown }[] }

export async function runBilling(log: (event: string, data: object) => void): Promise<BillingReport> {
  const report: BillingReport = { charged: 0, declined: [], failed: [] };
  for (const sub of await db.activeSubscriptions()) {
    try {
      const amount = await priceFor(sub);
      const outcome = await chargeCustomer(sub.customerId, amount);
      if (outcome.kind === "declined") {
        report.declined.push(sub.id); // expected: dunning emails handle it
        continue;
      }
      await db.recordInvoice(sub.id, amount, outcome.chargeId);
      report.charged++;
    } catch (error) {
      // Unexpected fault: record it loudly, keep billing others, fail the run at the end.
      report.failed.push({ subscriptionId: sub.id, error });
      log("billing.subscription_failed", { subscriptionId: sub.id, error: String(error), cause: String((error as Error).cause) });
    }
  }
  return report;
}

// Usage in the scheduled job entry point
const report = await runBilling((event, data) => console.error(JSON.stringify({ event, ...data })));
if (report.failed.length > 0) {
  throw new Error(`billing run finished with ${report.failed.length} failures`); // pages someone
}
```

अब एक tax outage स्पष्ट रूप से पहचाने विफल subscriptions का एक सेट, शून्य ग़लत invoices, tracker में एक त्रुटि, और एक विफल job उत्पन्न करता है जिसे कोई उसी सुबह देखेगा। अस्वीकृत cards, जो एक सामान्य व्यावसायिक परिणाम हैं, data के रूप में प्रवाहित होते हैं और किसी को page नहीं करते।

कुछ संबंधित आदतें मदद करती हैं:

- **त्रुटियों को एक [एक्सेप्शन ट्रैकिंग](../एक्सेप्शन-ट्रैकिंग/) सर्विस पर भेजें** और उन्हें [स्ट्रक्चर्ड लॉगिंग](../स्ट्रक्चर्ड-लॉगिंग/) के साथ log करें, ताकि वे खोजने योग्य और गिनी जाएँ।
- **अंतिम-उपाय handlers install करें** (Node.js में `process.on("unhandledRejection")`, एक UI में एक वैश्विक error boundary) जो अनदेखा करने के बजाय रिपोर्ट करें और फिर बाहर निकलें या एक त्रुटि दिखाएँ।
- **ख़ाली catches के विरुद्ध lint करें।** ESLint का `no-empty` नियम और typescript-eslint का `no-floating-promises` सबसे सामान्य रूपों को चिह्नित करते हैं।
- **परीक्षणों में असाधारण मामले को ज़ोरदार बनाएँ।** हर निर्भरता के लिए, एक परीक्षण लिखें जो इसे विफल करे और assert करे कि विफलता caller को दृश्य है।

जब एक अप्रत्याशित दोष की सही प्रतिक्रिया रुकना है, तो रुकें: पता लगाने के बिंदु पर [फ़ेल फ़ास्ट](../फ़ेल-फ़ास्ट/), और supervisors वाले सिस्टमों में, [लेट इट क्रैश](../लेट-इट-क्रैश/) और एक ज्ञात अच्छी स्थिति से restart करें।

## कब उपयोग करें

एक त्रुटि को अनदेखा करना या बदलना कुछ संकीर्ण मामलों में एक उचित, जानबूझकर चुनाव है, जब तक निर्णय स्पष्ट, स्थानीय, और टिप्पणी किया हुआ है:

- **सर्वोत्तम-प्रयास साइड इफ़ेक्ट।** एक एनालिटिक्स इवेंट दर्ज करने या एक कैश गर्म करने में विफल होना एक चेकआउट को विफल नहीं करना चाहिए। पकड़ें, इसे एक मेट्रिक में गिनें, और आगे बढ़ें।
- **एक वास्तविक अर्थ के साथ एक प्रलेखित फ़ॉलबैक।** जब सिफ़ारिश सेवा बंद हो तो कैश की गई सिफ़ारिशें दिखाना एक उत्पाद निर्णय है, एक छिपी त्रुटि नहीं, और यह एक [नल ऑब्जेक्ट](../नल-ऑब्जेक्ट/) या एक [सर्किट ब्रेकर](../सर्किट-ब्रेकर/) में एक फ़ॉलबैक का काम है।
- **त्रुटि हैंडलिंग के दौरान सफ़ाई।** जब एक फ़ाइल बंद करना या एक लॉक जारी करना विफल होता है जबकि आप पहले से एक अन्य त्रुटि प्रसारित कर रहे हैं, तो द्वितीयक विफलता को लॉग करना और प्राथमिक को रखना सही है।
- **अपेक्षित, हानिरहित स्थितियाँ।** एक अस्थायी फ़ाइल हटाना जो पहले से चली गई है, जहाँ “नहीं मिला” वांछित अंतिम स्थिति है।

इन सभी में, विशिष्ट त्रुटि पकड़ें, सब कुछ नहीं, और एक निशान छोड़ें।

## कब उपयोग न करें

- **जब त्रुटि पर आप जो मान लौटाते हैं उसका उपयोग एक निर्णय या गणना में होगा।** एक शून्य मूल्य या एक ख़ाली permission सूची एक crash से बदतर है।
- **जब operation data लिखता है।** निगली write विफलताएँ मौन भ्रष्टाचार की ओर ले जाती हैं।
- **जब आप हर त्रुटि type पकड़ते हैं।** एक व्यापक catch type errors और null dereferences जैसे bugs छिपाता है जिनकी किसी ने अपेक्षा नहीं की।
- **जब कोड किसी ऐसे व्यक्ति से दूर है जो कार्य कर सके।** निम्न-स्तरीय helpers को दोषों को एक ऐसी सीमा तक प्रसारित होने देना चाहिए जो नीति जानती हो।
- **जब सुरक्षा जाँचें शामिल हैं।** authentication, authorization, और validation विफलताएँ कभी “अनुमति दें” पर डिफ़ॉल्ट नहीं होनी चाहिए।
- **जब एकमात्र handling एक ऐसे स्तर पर logging है जिसे production filter कर देता है।** यह अतिरिक्त चरणों के साथ छिपाना है।

## संबंधित पैटर्न

- [फ़ेल फ़ास्ट](../फ़ेल-फ़ास्ट/): विपरीत रुख़, एक अप्रत्याशित दोष के पहले संकेत पर रुकना।
- [लेट इट क्रैश](../लेट-इट-क्रैश/): Erlang दृष्टिकोण, जहाँ processes ज़ोर से विफल होते हैं और supervisors पुनर्प्राप्त करते हैं।
- [कंट्रोल फ़्लो के रूप में एक्सेप्शन](../कंट्रोल-फ़्लो-के-रूप-में-एक्सेप्शन/): exceptions का एक अलग दुरुपयोग; वह उन्हें सामान्य परिणामों के लिए उपयोग करता है, error hiding वास्तविक दोषों को त्यागता है। वे अक्सर साथ दिखते हैं।
- [रिज़ल्ट टाइप](../रिज़ल्ट-टाइप/): अपेक्षित विफलताओं को मानों के रूप में model करने का एक तरीका ताकि उन्हें स्पष्ट रूप से संभाला जाए।
- [एक्सेप्शन ट्रैकिंग](../एक्सेप्शन-ट्रैकिंग/) और [स्ट्रक्चर्ड लॉगिंग](../स्ट्रक्चर्ड-लॉगिंग/): वह observability जो त्रुटियों को छिपाने के बजाय दृश्य बनाती है।
- [नल ऑब्जेक्ट](../नल-ऑब्जेक्ट/): एक वैध, स्पष्ट डिफ़ॉल्ट, जो एक विफलता छिपाने के लिए लौटाए `null` से भिन्न है।
- [कॉलबैक हेल](../कॉलबैक-हेल/): गहराई से nested callbacks बिना ध्यान दिए एक त्रुटि argument गिराना आसान बनाते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Wikipedia, “Error hiding”। <https://en.wikipedia.org/wiki/Error_hiding>
- Joshua Bloch, *Effective Java*, तीसरा संस्करण, Addison-Wesley, 2018। item “Don't ignore exceptions” सीधे ख़ाली catch blocks को संबोधित करता है।
- Andrew Hunt और David Thomas, *The Pragmatic Programmer: Your Journey to Mastery*, 20वीं वर्षगाँठ संस्करण, Addison-Wesley, 2019। “Dead programs tell no lies” विषय एक अज्ञात स्थिति में जारी रखने के बजाय जल्दी crash करने के लिए तर्क देता है।
- Jim Shore, “Fail Fast”, *IEEE Software*, खंड 21, अंक 5, 2004।
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008। Michael Feathers द्वारा लिखा त्रुटि handling अध्याय exceptions के साथ संदर्भ प्रदान करने को कवर करता है।
- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, दूसरा संस्करण, Pragmatic Bookshelf, 2018। स्थिरता patterns और उन विफलताओं की परिचालन लागत जिन्हें कोई नहीं देख सकता।
- Microsoft Learn, “Best practices for exceptions”। <https://learn.microsoft.com/en-us/dotnet/standard/exceptions/best-practices-for-exceptions>
- Wikipedia, “Exception handling”। <https://en.wikipedia.org/wiki/Exception_handling>
