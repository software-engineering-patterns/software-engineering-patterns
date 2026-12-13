---
title: कॉलबैक हेल
slug: कॉलबैक-हेल
category: anti-patterns
kind: anti-pattern
summary: asynchronous चरणों को callbacks के अंदर callbacks nest करके जोड़ा जाता है, इसलिए control flow, त्रुटि handling, और कोड का आकार लगातार दाईं ओर और पहुँच से बाहर खिसकते हैं।
aliases:
  - कॉलबैक हेल
  - कॉलबैक नरक
  - विनाश का पिरामिड
  - कॉलबैक पिरामिड
  - Callback Hell
  - Pyramid of doom
  - Callback pyramid
tags:
  - asynchronous-programming
  - javascript
  - error-handling
  - readability
  - concurrency
related:
  - फ़्यूचर-और-प्रॉमिस
  - कंटिन्युएशन-पासिंग-स्टाइल
  - एरो-कोड
  - स्पैगेटी-कोड
  - एरर-छिपाना
  - इवेंट-लूप
  - स्ट्रक्चर्ड-कॉनकरेंसी
---
# कॉलबैक हेल

## सारांश

callback hell वह है जैसा asynchronous कोड तब दिखता है जब हर चरण जो पिछले पर निर्भर है एक function के रूप में लिखा जाता है जो उस पिछले चरण में पास किया जाता है। हर नया चरण nesting का एक स्तर जोड़ता है, त्रुटि जाँचें हर स्तर पर दोहराई जाती हैं, और कोड एक बग़ल का पिरामिड बनाता है जो पढ़ने में कठिन, बदलने में कठिन, और ग़लत करने में आसान है। यह प्रारंभिक [Node.js](https://en.wikipedia.org/wiki/Node.js) और browser JavaScript का परिभाषित दर्द था, और यह अभी भी वहाँ दिखता है जहाँ एक API केवल एक [callback](https://en.wikipedia.org/wiki/Callback_(computer_programming)) के ज़रिए पूर्णता की रिपोर्ट करता है।

## अन्य नाम

विनाश का पिरामिड (pyramid of doom), उस त्रिकोणीय आकार से जो indentation बनाता है (Wikipedia पर [pyramid of doom](https://en.wikipedia.org/wiki/Pyramid_of_doom_(programming)) पर एक लेख है, जो गहराई से nested conditionals को भी कवर करता है)। कॉलबैक पिरामिड (callback pyramid)। Max Ogden की site callbackhell.com ने JavaScript समुदाय में नाम को लोकप्रिय बनाया और promises के भाषा का हिस्सा बनने से पहले इससे बचने के लिए व्यावहारिक सलाह दी।

## लक्षण

- **indentation जो दाईं ओर बढ़ता है।** happy path पाँच या छह स्तर गहरा है, और समापन पंक्तियाँ `});` की एक सीढ़ी हैं।
- **दोहराई त्रुटि जाँचें।** हर callback `if (err) return callback(err);` से शुरू होता है, और उनमें से एक लापता है।
- **परिणाम साझा करने के लिए बाहर उठाए variables।** क्योंकि एक चरण को दो स्तर ऊपर से एक मान चाहिए, कोड शीर्ष पर `let order;` घोषित करता है और इसे एक callback के अंदर से assign करता है।
- **क्रमिक calls जो समानांतर हो सकती थीं।** स्वतंत्र lookups एक के बाद एक चलते हैं क्योंकि nesting दृष्टि में एकमात्र संयोजन उपकरण है।
- **दो बार या कभी नहीं बुलाए गए callbacks।** एक त्रुटि के बाद एक प्रारंभिक `return` लापता है, इसलिए त्रुटि और सफलता दोनों पथ चलते हैं; या एक branch call back करना भूल जाती है और अनुरोध लटक जाता है।
- **exceptions जो बच निकलते हैं।** एक callback के अंदर एक `throw` बाहरी call के आसपास के `try` द्वारा नहीं पकड़ा जाता, क्योंकि बाहरी call पहले ही लौट चुकी है।
- **कठिन-से-अनुसरण stack traces।** त्रुटियाँ उन traces के साथ सामने आती हैं जो event loop में शुरू होते हैं, उस कोड में नहीं जिसने operation शुरू किया।

## कारण

- **केवल-callback APIs।** पुराने Node.js core modules और कई libraries ने error-first callbacks, `(err, result) => void`, के साथ पूर्णता की रिपोर्ट की। यह शैली [कंटिन्युएशन-पासिंग स्टाइल](../कंटिन्युएशन-पासिंग-स्टाइल/) का एक रूप है, और मदद के बिना यह निर्माण से nest होती है।
- **asynchronous कोड उस क्रम में लिखना जिसमें आप सोचते हैं।** “order load करें, फिर stock आरक्षित करें, फिर charge करें, फिर email करें” स्वाभाविक रूप से nested अनाम functions में अनुवादित होता है।
- **हर जगह अनाम functions।** inline closures हर चरण को नाम देना, परीक्षण करना, या अपने आप पुन: उपयोग करना असंभव बनाते हैं।
- **संयोजन के लिए कोई साझा शब्दावली नहीं।** [फ़्यूचर और प्रॉमिस](../फ़्यूचर-और-प्रॉमिस/) के बिना, कोई मान नहीं जो “एक परिणाम जो बाद में आएगा” का प्रतिनिधित्व करे, इसलिए आप इसे पास, संयोजित, या लौटा नहीं सकते।
- **क्रमिक वृद्धि।** हर नई आवश्यकता (“एक audit record भी लिखें”) एक और स्तर जोड़ती है, और कोई अकेला बदलाव वह नहीं लगता जिसने इसे अपठनीय बनाया।

## परिणाम

- **त्रुटि handling अविश्वसनीय है।** हर स्तर को त्रुटियाँ आगे भेजना याद रखना होगा। एक अकेली लापता जाँच एक database विफलता को एक मौन लटकन या बिना संदर्भ के एक crash में बदल देती है, जो अक्सर [एरर छिपाना](../एरर-छिपाना/) में फिसलती है।
- **control flow के बारे में तर्क करना कठिन है।** loops, retries, timeouts, और प्रारंभिक निकास व्यक्त करने में अजीब हैं, इसलिए वे अक्सर ग़लत या अनुपस्थित होते हैं।
- **refactoring जोखिम भरी है।** एक चरण को हिलाने का मतलब एक closure और वह सब कुछ हिलाना है जो यह बाहरी scopes से पकड़ता है।
- **परीक्षण मोटा है।** closures के अंदर दबे चरणों का अकेले परीक्षण नहीं हो सकता, इसलिए परीक्षण पूरी श्रृंखला चलाते हैं।
- **प्रदर्शन मेज़ पर छोड़ दिया जाता है।** काम जो समवर्ती रूप से चल सकता था क्रम में चलता है क्योंकि कच्चे callbacks के साथ समानांतरता के लिए हाथ से लिखे counters चाहिए।
- **रद्दीकरण लगभग असंभव है।** रद्द करने के लिए कोई handle नहीं है, इसलिए एक अनुरोध जिसे client ने छोड़ दिया cards charge करता और emails भेजता रहता है।

## उदाहरण

Node.js में एक order fulfillment handler, callback-शैली data access, payment, और mail clients के विरुद्ध लिखा।

```typescript
type Callback<T> = (err: Error | null, result?: T) => void;

interface Order { id: string; customerId: string; items: { sku: string; qty: number }[]; totalCents: number }
interface Customer { id: string; email: string; defaultCardToken: string }

declare const ordersDb: { load(id: string, cb: Callback<Order>): void; markPaid(id: string, chargeId: string, cb: Callback<void>): void };
declare const customersDb: { load(id: string, cb: Callback<Customer>): void };
declare const inventory: { reserve(items: Order["items"], cb: Callback<string>): void; release(reservationId: string, cb: Callback<void>): void };
declare const payments: { charge(token: string, cents: number, cb: Callback<{ chargeId: string }>): void };
declare const mailer: { send(to: string, subject: string, cb: Callback<void>): void };

export function fulfillOrder(orderId: string, done: Callback<string>): void {
  ordersDb.load(orderId, (err, order) => {
    if (err || !order) return done(err ?? new Error("order not found"));
    customersDb.load(order.customerId, (err, customer) => {
      if (err || !customer) return done(err ?? new Error("customer not found"));
      inventory.reserve(order.items, (err, reservationId) => {
        if (err || !reservationId) return done(err ?? new Error("reservation failed"));
        payments.charge(customer.defaultCardToken, order.totalCents, (err, charge) => {
          if (err || !charge) {
            inventory.release(reservationId, () => {
              // Release error ignored; original error reported.
              done(err ?? new Error("charge failed"));
            });
            return;
          }
          ordersDb.markPaid(order.id, charge.chargeId, (err) => {
            if (err) return done(err);
            mailer.send(customer.email, "Your order is confirmed", (err) => {
              if (err) console.warn("email failed", err); // keep going
              done(null, charge.chargeId);
            });
          });
        });
      });
    });
  });
}
```

ध्यान दें कि इसे पढ़ने और बदलने में क्या लागत है। order और ग्राहक को load करना समानांतर नहीं हो सकता था भले ही वे स्वतंत्र होते, क्योंकि ग्राहक ID order से आता है, लेकिन विफलता-पर-रिलीज़ तर्क को एक विशिष्ट स्तर में बुनना पड़ता है। अगर `markPaid` एक त्रुटि के साथ call back करने के बजाय synchronously throw करता है, तो exception event loop तक बच जाता है और process को crash कर देता है। payment call के आसपास एक timeout जोड़ने का मतलब एक स्तर को timer हिसाब-किताब में लपेटना और यह सुनिश्चित करना है कि `done` दो बार fire न हो सके।

## रीफ़ैक्टर किया गया समाधान

इलाज “एक परिणाम जो बाद में आता है” को एक मान के रूप में प्रस्तुत करना है, फिर उन मानों को सामान्य control flow के साथ संयोजित करना। JavaScript और TypeScript में वह मान [Promise](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise) है, और सामान्य control flow [async/await](https://en.wikipedia.org/wiki/Async/await) से आता है (ECMAScript 2017 में मानकीकृत)।

पहले callback APIs को एक बार, किनारे पर बदलें। Node का `util.promisify` error-first callbacks के लिए यह करता है; अपने कोड के लिए, एक छोटा adapter काफ़ी है।

```typescript
import { promisify } from "node:util";

const loadOrder = promisify(ordersDb.load).bind(ordersDb) as (id: string) => Promise<Order>;
const loadCustomer = promisify(customersDb.load).bind(customersDb) as (id: string) => Promise<Customer>;
const reserve = promisify(inventory.reserve).bind(inventory) as (items: Order["items"]) => Promise<string>;
const release = promisify(inventory.release).bind(inventory) as (id: string) => Promise<void>;
const charge = promisify(payments.charge).bind(payments) as (token: string, cents: number) => Promise<{ chargeId: string }>;
const markPaid = promisify(ordersDb.markPaid).bind(ordersDb) as (id: string, chargeId: string) => Promise<void>;
const sendMail = promisify(mailer.send).bind(mailer) as (to: string, subject: string) => Promise<void>;

export async function fulfillOrder(orderId: string, signal?: AbortSignal): Promise<string> {
  const order = await loadOrder(orderId);
  const customer = await loadCustomer(order.customerId);
  signal?.throwIfAborted();

  const reservationId = await reserve(order.items);
  let chargeId: string;
  try {
    ({ chargeId } = await charge(customer.defaultCardToken, order.totalCents));
  } catch (err) {
    await release(reservationId).catch((releaseErr) =>
      console.error("release failed after charge failure", { reservationId, releaseErr }));
    throw new Error(`charge failed for order ${order.id}`, { cause: err });
  }

  await markPaid(order.id, chargeId);
  // Confirmation email is best-effort, and the decision is explicit.
  await sendMail(customer.email, "Your order is confirmed").catch((mailErr) =>
    console.warn("confirmation email failed", { orderId, mailErr }));
  return chargeId;
}

// Usage from an HTTP handler, with cancellation tied to the request.
export async function handleFulfill(orderId: string, request: { signal: AbortSignal }) {
  const chargeId = await fulfillOrder(orderId, request.signal);
  return { status: 200, body: { chargeId } };
}
```

function अब ऊपर से नीचे पढ़ता है। एक `try`/`catch` synchronous throws और asynchronous rejections दोनों को कवर करता है। payment विफलता पर क्षतिपूर्ति स्पष्ट और स्थानीय है। त्रुटि कारण ES2022 `cause` विकल्प के साथ श्रृंखलाबद्ध होते हैं, इसलिए logs दिखाते हैं कि वास्तव में क्या ग़लत हुआ। रद्दीकरण एक [AbortSignal](https://developer.mozilla.org/en-US/docs/Web/API/AbortController) के रूप में यात्रा करता है।

जब चरण वास्तव में स्वतंत्र हों, मान लीजिए, ग्राहक की loyalty स्थिति और वर्तमान shipping दरें load करना, तो उन्हें nest करने या एक के बाद एक await करने के बजाय `Promise.all` के साथ एक साथ चलाएँ।

promises और `await` सबसे सामान्य सुधार हैं, लेकिन एकमात्र नहीं। callbackhell.com तीन तकनीकें सुझाती है जो promises के बिना भी काम करती हैं, और वे रखने लायक हैं: अपने functions को नाम दें, उन्हें उथला रखें, और उन्हें top level या उनके अपने modules में ले जाएँ। एकल परिणामों के बजाय events की streams के लिए, एक [ऑब्ज़र्वर](../ऑब्ज़र्वर/) या एक async iterator (`for await`) एक promise श्रृंखला से बेहतर फ़िट है।

### एक मौजूदा codebase को migrate करना

आपको शायद ही कभी हर callback एक साथ फिर से लिखने का मौका मिलता है, और आपको ज़रूरत भी नहीं। काम का एक व्यावहारिक क्रम:

1. **सीमा पर लपेटें।** एक module में हर callback API के promise-लौटाने वाले संस्करण बनाएँ, जैसा ऊपर, और मूल को अकेला छोड़ दें। नया कोड केवल wrappers का उपयोग करता है।
2. **पत्तियों से अंदर की ओर बदलें।** सबसे अंदरूनी callbacks से शुरू करें, जिनके कोई आश्रित नहीं, और हर घेरने वाले function को एक `async` function में बदलें जब वह सब कुछ जिसे यह call करता है एक promise लौटाए।
3. **पुराने callers के लिए एक callback facade रखें।** Node का `util.callbackify` एक `async` function को वापस एक error-first function में बदलता है, इसलिए मौजूदा callers काम करते रहते हैं जबकि आप उन्हें migrate करते हैं।
4. **linters चालू करें।** नियम जो तैरते (बिना await) promises और वहाँ पास किए promises को चिह्नित करते हैं जहाँ एक callback अपेक्षित है अधिकांश bugs पकड़ते हैं जो migrations प्रस्तुत करते हैं। TypeScript में, typescript-eslint के `no-floating-promises` और `no-misused-promises` सामान्य जोड़ी हैं।
5. **पहले विफलता पथों का परीक्षण करें।** मूल कोड की त्रुटि handling सबसे नाज़ुक भाग था, इसलिए ऐसे परीक्षण लिखें जो हर निर्भरता को विफल करें और जाँचें कि क्षतिपूर्ति चलती है और त्रुटि अपने कारण के साथ सामने आती है।

एक व्यवहार बदलाव पर नज़र रखें: एक callback API ने कुछ branches में synchronously और अन्य में asynchronously call back किया हो सकता है (कभी-कभी “releasing Zalgo” कहा जाता है)। migration के बाद, हर continuation asynchronously चलता है, जो अधिक पूर्वानुमेय है लेकिन उन side effects को फिर से क्रमित कर सकता है जिन पर पुराना कोड संयोग से निर्भर था।

एक promise श्रृंखला पिरामिड को फिर से बना सकती है अगर हर `.then` अगले को लौटाने के बजाय nest करता है। `.then` handlers से promises लौटाएँ, या बस `await` का उपयोग करें।

## कब उपयोग करें

callbacks स्वयं ठीक हैं; नरक nesting है। nested callbacks कुछ संकीर्ण स्थितियों में एक उचित चुनाव हैं:

- **एक या दो स्तर गहरा।** एक इवेंट लिसनर या एक-चरण पूर्णता हैंडलर के लिए एक अकेला कॉलबैक स्पष्ट है और उसे रीफ़ैक्टरिंग की ज़रूरत नहीं।
- **इवेंट हैंडलर जो कई बार चलते हैं।** सर्वर अनुरोध लिसनर और डीओएम लिसनर स्वभाव से कॉलबैक हैं; एक प्रॉमिस केवल एक बार रिज़ॉल्व होता है।
- **हॉट, निम्न-स्तरीय कोड जहाँ आवंटन मायने रखता है।** कुछ लाइब्रेरी प्रति कॉल प्रॉमिस आवंटन से बचने के लिए कॉलबैक-आधारित आंतरिक भाग रखती हैं, जबकि ऊपर एक प्रॉमिस एपीआई उजागर करती हैं।
- **प्रॉमिस के बिना वातावरण।** बहुत पुराने रनटाइम या सीमित एम्बेडेड जावास्क्रिप्ट इंजन कॉलबैक को एकमात्र उपकरण छोड़ सकते हैं, जिस मामले में नामित, सपाट फ़ंक्शन शमन हैं।

## कब उपयोग न करें

- **जब चरण साझा स्थिति के साथ एक क्रम बनाते हैं।** ठीक यही `async` functions सीधे व्यक्त करते हैं।
- **जब आपको विश्वसनीय त्रुटि प्रसार चाहिए।** हर स्तर पर मैन्युअल `if (err)` जाँचें अंततः एक चूक जाएँगी।
- **जब स्वतंत्र operations समवर्ती रूप से चलने चाहिए।** `Promise.all` और `Promise.allSettled` counters से अधिक स्पष्ट और ग़लत करने में कठिन हैं।
- **जब आपको timeouts, retries, या रद्दीकरण चाहिए।** ये promises और `AbortSignal` के साथ स्वाभाविक रूप से, और nested callbacks के साथ दर्दनाक रूप से संयोजित होते हैं।
- **एक आधुनिक runtime पर नए कोड में।** हर मुख्यधारा JavaScript runtime और अधिकांश libraries अब promise-आधारित APIs प्रदान करती हैं, जैसे `node:fs/promises`।

## संबंधित पैटर्न

- [फ़्यूचर और प्रॉमिस](../फ़्यूचर-और-प्रॉमिस/): वह अमूर्तन जो एक लंबित परिणाम को एक मान में बदलता है; मुख्य इलाज।
- [कंटिन्युएशन-पासिंग स्टाइल](../कंटिन्युएशन-पासिंग-स्टाइल/): वह programming शैली जिसे callbacks लागू करते हैं; callback hell बिना tooling के हाथ से लिखी CPS है।
- [एरो कोड](../एरो-कोड/): nested callbacks के बजाय nested conditionals के कारण वही दाईं ओर बहाव।
- [स्पैगेटी कोड](../स्पैगेटी-कोड/): उलझे control flow का व्यापक परिवार।
- [एरर छिपाना](../एरर-छिपाना/): एक बार-बार परिणाम, जब एक भूला `if (err)` चुपचाप एक विफलता गिरा देता है।
- [इवेंट लूप](../इवेंट-लूप/): वह runtime model जो पहले स्थान पर callbacks को आवश्यक बनाता है।
- [स्ट्रक्चर्ड कॉनकरेंसी](../स्ट्रक्चर्ड-कॉनकरेंसी/): एक सख़्त अनुशासन जो समवर्ती कार्यों के जीवनकाल को एक lexical scope से बाँधता है।

## संदर्भ और आगे पढ़ने के लिए

- Max Ogden और योगदानकर्ता, “Callback Hell”। <http://callbackhell.com/>
- Wikipedia, “Pyramid of doom (programming)”। <https://en.wikipedia.org/wiki/Pyramid_of_doom_(programming)>
- Wikipedia, “Callback (computer programming)”। <https://en.wikipedia.org/wiki/Callback_(computer_programming)>
- Wikipedia, “Futures and promises”। <https://en.wikipedia.org/wiki/Futures_and_promises>
- MDN Web Docs, “Promise”। <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise>
- MDN Web Docs, “async function”। <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/async_function>
- Node.js दस्तावेज़ीकरण, “JavaScript Asynchronous Programming and Callbacks”। <https://nodejs.org/en/learn/asynchronous-work/javascript-asynchronous-programming-and-callbacks>
- Node.js दस्तावेज़ीकरण, Util module में “util.promisify”। <https://nodejs.org/api/util.html>
- Kyle Simpson, *You Don't Know JS: Async & Performance*, O'Reilly, 2015। समझाता है कि callbacks भरोसा और पठनीयता क्यों खोते हैं और promises उन्हें कैसे बहाल करते हैं।
