---
title: कंटिन्युएशन-पासिंग स्टाइल
slug: कंटिन्युएशन-पासिंग-स्टाइल
category: functional
kind: pattern
summary: ऐसे फ़ंक्शन लिखें जो कभी सीधे एक परिणाम नहीं लौटाते, बल्कि एक अतिरिक्त फ़ंक्शन, continuation, प्राप्त करते हैं और उसे परिणाम के साथ कॉल करते हैं, जिससे नियंत्रण प्रवाह एक स्पष्ट मान बन जाता है।
aliases:
  - कंटिन्युएशन-पासिंग शैली
  - निरंतरता-प्रेषण शैली
  - सीपीएस
  - Continuation-Passing Style
  - CPS
tags:
  - control-flow
  - recursion
  - asynchrony
  - compilers
related:
  - ट्रैम्पोलिन
  - कॉलबैक-हेल
  - फ़्यूचर-और-प्रॉमिस
  - हायर-ऑर्डर-फ़ंक्शन
  - क्लोज़र
  - मोनाड
  - रेलवे-ओरिएंटेड-प्रोग्रामिंग
---
# कंटिन्युएशन-पासिंग स्टाइल

## सारांश

[continuation-passing style](https://en.wikipedia.org/wiki/Continuation-passing_style) (CPS) में, एक फ़ंक्शन अपना परिणाम अपने कॉलर को नहीं लौटाता। यह एक अतिरिक्त argument लेता है, *continuation*, जो “गणना के शेष” को दर्शाने वाला एक फ़ंक्शन है, और यह उस continuation को परिणाम के साथ कॉल करके समाप्त होता है। क्योंकि “आगे क्या होता है” एक साधारण मान बन जाता है, आप उसे बाद में कॉल कर सकते हैं (asynchrony), कई में से एक को कॉल कर सकते हैं (जल्दी निकास और त्रुटि प्रबंधन), उसे stack के बजाय एक लूप से कॉल कर सकते हैं (गहरा recursion), या उसे बिल्कुल कॉल न करें (रद्दीकरण)।

## अन्य नाम

सीपीएस (CPS)। एक API के विरुद्ध सीधे लिखी गई शैली को अक्सर बस “callbacks” कहा जाता है; Node.js की `(err, result) => ...` परंपरा एक अकेले continuation के साथ CPS है जो दोनों परिणाम ले जाता है।

## उद्देश्य

नियंत्रण प्रवाह को स्पष्ट और प्रथम-श्रेणी बनाएँ, ताकि लौटना, विफल होना, निलंबित होना, और फिर से शुरू होना ऐसी चीज़ें हों जो आपका कोड फ़ंक्शन कॉल करके करता है, न कि ऐसी चीज़ें जो runtime [call stack](https://en.wikipedia.org/wiki/Call_stack) के साथ परोक्ष रूप से करता है।

## समस्या

एक विनिर्माण कंपनी एक bill of materials (BOM) को ऊपर समेटकर अपने उत्पादों का मूल्य निर्धारित करती है। एक तैयार साइकिल में एक frame और दो पहिए होते हैं; एक पहिए में एक rim, एक hub, और 32 spokes होते हैं; एक hub में bearings होते हैं; इत्यादि। एक assembly की लागत उसकी अपनी श्रम लागत और हर घटक की मात्रा-भारित लागत है।

स्पष्ट recursive फ़ंक्शन, `cost(part) = part.labor + sum(cost(child) * quantity)`, सही और स्पष्ट है। यह साइकिलों के लिए ठीक चलता है। फिर कंपनी एक आपूर्तिकर्ता के product lifecycle management सिस्टम से BOMs आयात करती है, जहाँ कॉन्फ़िगर करने योग्य उत्पाद एकल-घटक “variant” wrappers की लंबी श्रृंखलाओं के रूप में मॉडल किए जाते हैं। कुछ श्रृंखलाएँ दसियों हज़ार स्तर गहरी हैं। rollup `RangeError: Maximum call stack size exceeded` के साथ crash होता है। algorithm रैखिक है, डेटा memory में फ़िट होता है, और program फिर भी मरता है, क्योंकि भाषा हर लंबित जोड़ के लिए एक stack frame रखती है और stack छोटा है।

एक दूसरी समस्या उसी सर्विस में रहती है। एक मूल्य प्रकाशित होने से पहले, वह एक अनुमोदन चरण से गुज़रता है: एक margin जाँच जो अनुमोदित, अस्वीकार, या एक इंसान तक बढ़ा सकती है। पहले version ने एक status object लौटाया और हर कॉलर ने status पर एक `if` सीढ़ी लिखी, कभी-कभी escalation मामला भूलते हुए।

दोनों समस्याएँ “आगे क्या होता है” को परोक्ष छोड़ने से आती हैं। पहले मामले में stack उसे रखता है; दूसरे में कॉलर की `if` सीढ़ी उसे फिर से बनाती है।

## संदर्भ और प्रभावी कारक

- **call stack सीमित है।** JavaScript engines आपको हज़ारों से दसियों हज़ार frames देते हैं, लाखों नहीं, और [tail calls](https://en.wikipedia.org/wiki/Tail_call) को भरोसेमंद रूप से समाप्त नहीं करते।
- **recursive कोड पेड़-आकार डेटा के लिए सबसे स्पष्ट रूप है।** इसे एक स्पष्ट stack के साथ एक हाथ से लिखे लूप के रूप में फिर से लिखना त्रुटि-प्रवण है।
- **कुछ ऑपरेशनों के कई परिणाम हैं** (अनुमोदन, अस्वीकृति, escalation) जो हर एक अलग अगले चरणों की ओर ले जाते हैं।
- **कुछ परिणाम बाद में आते हैं।** I/O वर्तमान कॉल के लौटने के बाद पूरा होता है।
- **पठनीयता मायने रखती है।** हाथ से लिखा CPS गहराई से nest होता है और [कॉलबैक हेल](../कॉलबैक-हेल/) बन सकता है।
- **compilers को एक सरल, स्पष्ट मध्यवर्ती रूप चाहिए** जहाँ हर मध्यवर्ती मान नामित है और हर jump स्पष्ट है।

## समाधान

हर फ़ंक्शन को `(result) => R` type का एक अतिरिक्त पैरामीटर `k` दें और, `return x` के बजाय, `return k(x)` लिखें। एक फ़ंक्शन जो दूसरे को कॉल करता है एक नया continuation पास करता है जो कहता है कि भीतरी परिणाम के साथ क्या करना है। हर कॉल अब एक tail call है, क्योंकि उसके बाद करने को कुछ नहीं बचा: शेष काम continuation में रहता है।

कई उपयोगी तकनीकें उस एक चाल पर बनती हैं:

- **एकाधिक continuations।** प्रति परिणाम एक continuation पास करें, उदाहरण के लिए `onApproved`, `onRejected`, और `onEscalated`। callee चुनता है कि किसे कॉल करना है; कॉलर एक मामला नहीं भूल सकता क्योंकि उसे सभी देने होंगे।
- **asynchronous continuations।** `k` को बाद में, एक I/O पूर्णता से कॉल करें। callback-आधारित APIs ऐसे ही काम करते हैं।
- **stack-सुरक्षित recursion।** CPS को एक [ट्रैम्पोलिन](../ट्रैम्पोलिन/) के साथ संयोजित करें: अगले चरण को सीधे कॉल करने के बजाय, उसका एक विवरण लौटाएँ, और एक लूप को चरण चलाने दें। लंबित काम stack frames में नहीं, heap पर continuation closures में रहता है।
- **Compilation।** स्रोत programs को CPS में अनुवादित करें ताकि मूल्यांकन क्रम, मध्यवर्ती मान, और नियंत्रण हस्तांतरण (exceptions, generators, [call/cc](https://en.wikipedia.org/wiki/Call-with-current-continuation)) सभी स्पष्ट हों।

प्रतिभागी हैं:

- **CPS फ़ंक्शन**: अपने सामान्य arguments और एक या अधिक continuations लेता है।
- **Continuation**: एक फ़ंक्शन जो एक परिणाम प्राप्त करता है और गणना आगे बढ़ाता है।
- **प्रारंभिक continuation**: शीर्ष स्तर पर दिया गया identity-जैसा फ़ंक्शन जो CPS दुनिया को वापस एक सादे मान में बदलता है।
- **Driver** (वैकल्पिक): एक trampoline लूप या इवेंट लूप जो continuations को आह्वान करता है।

## संरचना

```mermaid
flowchart TD
    A["rollUp(bike, k0)"] --> B["rollUp(frame, k1)"]
    B -->|"k1(frameCost)"| C["rollUp(wheel, k2)"]
    C -->|"k2(wheelCost)"| D["k0(labor + frame + 2 x wheel)"]
    D --> E[[trampoline loop returns the value]]
```

हर कॉल अपने बच्चे को एक continuation (`k1`, `k2`) सौंपता है जो जानता है कि बच्चे की लागत ज्ञात होने पर कैसे फिर से शुरू करना है। कोई कॉल दूसरे के लौटने के लिए stack पर इंतज़ार नहीं करता; इसके बजाय, continuations की श्रृंखला, heap पर closures के रूप में रखी, लंबित काम दर्ज करती है। trampoline बार-बार “अगला चरण” चलाता है जब तक एक अंतिम मान न दिखे।

## उदाहरण

सीधी-शैली rollup, जो सही है लेकिन stack-सुरक्षित नहीं:

```typescript
interface BomLine { readonly part: Part; readonly quantity: number }
interface Part { readonly sku: string; readonly laborCents: number; readonly components: readonly BomLine[] }

function rollUpDirect(part: Part): number {
  let total = part.laborCents;
  for (const line of part.components) total += rollUpDirect(line.part) * line.quantity;
  return total;
}
```

CPS version, एक trampoline द्वारा चलाया गया। हर चरण या तो एक अंतिम मान या अगले चरण के लिए एक thunk लौटाता है:

```typescript
type Step<T> = { readonly done: true; readonly value: T } | { readonly done: false; readonly next: () => Step<T> };
type Cont<A, T> = (a: A) => Step<T>;

const done = <T>(value: T): Step<T> => ({ done: true, value });
const more = <T>(next: () => Step<T>): Step<T> => ({ done: false, next });

function runTrampoline<T>(step: Step<T>): T {
  while (!step.done) step = step.next();
  return step.value;
}

function rollUpK<T>(part: Part, k: Cont<number, T>): Step<T> {
  return sumLinesK(part.components, 0, 0, (componentsCents) => k(part.laborCents + componentsCents));
}

function sumLinesK<T>(lines: readonly BomLine[], index: number, acc: number, k: Cont<number, T>): Step<T> {
  const line = lines[index];
  if (line === undefined) return more(() => k(acc));
  return more(() =>
    rollUpK(line.part, (partCents) => sumLinesK(lines, index + 1, acc + partCents * line.quantity, k)),
  );
}

const rollUpCost = (root: Part): number => runTrampoline(rollUpK(root, (cents) => done(cents)));

// A supplier BOM: 100,000 levels of variant wrappers around a bearing.
let deep: Part = { sku: "BRG-6001", laborCents: 120, components: [] };
for (let i = 0; i < 100_000; i++) {
  deep = { sku: `VAR-${i}`, laborCents: 0, components: [{ part: deep, quantity: 1 }] };
}

console.log(rollUpCost(deep)); // 120
try {
  rollUpDirect(deep);
} catch (e) {
  console.log((e as Error).name); // "RangeError": stack overflow in direct style
}
```

प्रति परिणाम एक continuation के साथ अनुमोदन workflow। type हर कॉलर को यह कहने के लिए मजबूर करता है कि हर मामले में क्या होता है:

```typescript
interface PriceProposal { sku: string; costCents: number; priceCents: number; proposedBy: string }

interface ApprovalHandlers<R> {
  approved: (p: PriceProposal) => R;
  rejected: (p: PriceProposal, reason: string) => R;
  escalated: (p: PriceProposal, approverRole: "pricing-manager" | "finance-director") => R;
}

function reviewPrice<R>(p: PriceProposal, k: ApprovalHandlers<R>): R {
  if (p.priceCents <= p.costCents) return k.rejected(p, "price at or below cost");
  const margin = (p.priceCents - p.costCents) / p.priceCents;
  if (margin < 0.1) return k.escalated(p, "finance-director");
  if (margin < 0.25) return k.escalated(p, "pricing-manager");
  return k.approved(p);
}

// One caller publishes; another only explains. Neither re-inspects a status object.
const publish = (p: PriceProposal) =>
  reviewPrice(p, {
    approved: (ok) => `published ${ok.sku} at ${ok.priceCents}`,
    rejected: (bad, reason) => `rejected ${bad.sku}: ${reason}`,
    escalated: (pending, role) => `queued ${pending.sku} for ${role}`,
  });

console.log(publish({ sku: "BIKE-ROAD-56", costCents: 61_000, priceCents: 89_900, proposedBy: "dana" }));
```

rollup अभी भी recursion की तरह पढ़ता है, लेकिन call stack कभी कुछ frames से आगे नहीं बढ़ता: trampoline लूप `next` को कॉल करता है, जो तुरंत अगले चरण के साथ लौटता है। जो memory stack उपयोग करता वह अब heap पर closures की एक श्रृंखला है, जो कहीं बड़ी है।

## कब उपयोग करें

- गारंटीकृत tail-call उन्मूलन के बिना एक भाषा में पेड़ों, ग्राफ़ों, या लंबी श्रृंखलाओं पर गहरा या असीमित recursion, एक trampoline के साथ संयोजित।
- एक ऑपरेशन के कई अलग परिणाम हैं और आप चाहते हैं कि हर कॉलर उन सभी को स्पष्ट रूप से संभाले।
- आप एक compiler, interpreter, या code generator लिख रहे हैं; CPS एक मानक मध्यवर्ती प्रतिनिधित्व है, और CPS में एक interpreter exceptions, generators, और जल्दी निकास सरलता से लागू कर सकता है।
- आपको “गणना का शेष” एक मान के रूप में पकड़ना है, backtracking खोज, coroutines, या फिर से शुरू करने योग्य workflows के लिए।
- आप एक callback-आधारित API के अनुकूल हो रहे हैं या उसे लपेट रहे हैं और उसके नियंत्रण प्रवाह को ठीक से समझना चाहते हैं।

## कब उपयोग न करें

- TypeScript में साधारण asynchronous application कोड। promises और `async`/`await` उपयोग करें, जिन्हें compiler और runtime आपके लिए continuations में बदलते हैं, बेहतर त्रुटि प्रसार और stack traces के साथ। [फ़्यूचर और प्रॉमिस](../फ़्यूचर-और-प्रॉमिस/) देखें।
- उथला recursion जो कभी stack सीमा के पास नहीं आता। सीधी शैली स्पष्ट है।
- दो-परिणाम सफलता और विफलता प्रवाह जहाँ [रेलवे-ओरिएंटेड प्रोग्रामिंग](../रेलवे-ओरिएंटेड-प्रोग्रामिंग/) के साथ एक [रिज़ल्ट टाइप](../रिज़ल्ट-टाइप/) संयोजित और टेस्ट करना आसान है।
- शैली से अपरिचित एक टीम द्वारा अनुरक्षित कोड। हाथ से लिखा CPS सूक्ष्म रूप से ग़लत करना आसान है (एक continuation को दो बार कॉल करना, या कभी नहीं) और समीक्षा करना कठिन।
- गर्म पथ जहाँ प्रति चरण एक closure आवंटित करना लागत पर हावी होगा। एक हाथ से लिखे stack के साथ एक स्पष्ट लूप के रूप में फिर से लिखें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| नियंत्रण प्रवाह (वापसी, विफलता, निलंबन) एक प्रथम-श्रेणी मान बनता है। | कोड nest और उलटता है; पाठकों को ऊपर से नीचे पढ़ने के बजाय continuations का अनुसरण करना होगा। |
| हर कॉल एक tail call है, इसलिए एक trampoline गहरे recursion को stack-सुरक्षित बनाता है। | प्रति चरण एक closure आवंटित करता है; सीधे recursion या एक लूप से धीमा। |
| एकाधिक continuations कॉलरों को हर परिणाम संभालने के लिए मजबूर करते हैं। | एक continuation को दो बार कॉल करना या उसे कॉल करना भूलना आसान है, compiler की मदद के बिना। |
| asynchronous APIs और इवेंट लूप्स के लिए स्वाभाविक फ़िट। | त्रुटि प्रबंधन और stack traces promises या exceptions से बदतर हैं। |
| मानक compiler मध्यवर्ती रूप जो मूल्यांकन क्रम को स्पष्ट बनाता है। | अधिकांश आधुनिक application कोड में अमुहावरेदार। |

केंद्रीय तनाव शक्ति बनाम सुपाठ्यता है। CPS आपकी पसंद का कोई भी नियंत्रण प्रवाह व्यक्त कर सकता है, यही कारण है कि compilers इसे पसंद करते हैं और यह promises, generators, और `async` फ़ंक्शनों के आधार में है। वही सामान्यता, हाथ से लिखी गई, ऐसा कोड उत्पन्न करती है जो पढ़ने में कठिन और तोड़ने में आसान है। CPS वहाँ उपयोग करें जहाँ उसकी शक्ति एक ठोस समस्या हल करती है (stack गहराई, बहु-मार्गी परिणाम, interpreters) और बाक़ी हर जगह भाषा को इसे उत्पन्न करने दें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **continuations को type करना।** अंतिम उत्तर type को एक generic पैरामीटर (ऊपर `T`) बनाएँ ताकि वही CPS फ़ंक्शन किसी भी प्रारंभिक continuation के साथ काम करे।
- **trampolines को उछलना होगा।** हर पथ को तुरंत एक `Step` लौटाना होगा। अगर एक continuation एक और CPS फ़ंक्शन को सीधे कॉल करता है और वह फ़ंक्शन अगले continuation को सीधे कॉल करता है, तो stack फिर से बढ़ता है। recursive कॉलों को `more` में लपेटें।
- **ठीक एक बार कॉल करें।** गैर-backtracking कोड के लिए, हर continuation को हर पथ पर ठीक एक बार कॉल किया जाना चाहिए। कॉल गिनने वाले tests जोड़ें; एक अनुमोदन workflow में एक दोहरा कॉल दो बार प्रकाशित कर सकता है।
- **Async CPS।** Node.js-शैली callbacks `(error, result)` को एक अकेले continuation के रूप में लेते हैं। उन्हें `util.promisify` या एक `new Promise` के साथ एक बार लपेटें और CPS को सीमा पर छोड़ दें।
- **monads से संबंध।** एक निश्चित उत्तर type वाले CPS फ़ंक्शन continuation monad बनाते हैं। promises, मोटे तौर पर, continuations हैं जो संग्रहीत होते हैं और अधिकतम एक बार कॉल किए जाते हैं।
- **Compilers।** एपल की *Compiling with Continuations* वर्णन करती है कि Standard ML of New Jersey compiler अपनी मध्यवर्ती भाषा के रूप में CPS कैसे उपयोग करता है, और केनेडी का “Compiling with Continuations, Continued” A-normal form और [static single-assignment form](https://en.wikipedia.org/wiki/Static_single-assignment_form) जैसे विकल्पों के विरुद्ध लाभ-हानि पर फिर से विचार करता है।

## ज्ञात उपयोग

- स्टैंडर्ड एमएल ऑफ़ न्यू जर्सी एक CPS मध्यवर्ती प्रतिनिधित्व के ज़रिए compile करता है, जैसा एपल ने वर्णन किया।
- स्कीम `call-with-current-continuation` के ज़रिए continuations को सीधे उजागर करता है, और कई Scheme कार्यान्वयन आंतरिक रूप से CPS उपयोग करते हैं।
- नोड.जेएस core APIs ने ऐतिहासिक रूप से error-first callbacks उपयोग किए, एक CPS परंपरा, promise-आधारित variants जोड़े जाने से पहले।
- कंपाइलर जो `async`/`await` और generators लागू करते हैं (उदाहरण के लिए, पुराने JavaScript लक्ष्यों तक TypeScript downleveling) फ़ंक्शनों को state machines में बदलते हैं जो continuations के ज़रिए फिर से शुरू होती हैं।

## संबंधित पैटर्न

- [ट्रैम्पोलिन](../ट्रैम्पोलिन/): driver लूप जो CPS को stack-सुरक्षित पुनरावृत्ति में बदलता है।
- [कॉलबैक हेल](../कॉलबैक-हेल/): application कोड में गहराई से nested हाथ से लिखे continuations का anti-pattern।
- [फ़्यूचर और प्रॉमिस](../फ़्यूचर-और-प्रॉमिस/): एक मान जो बाद के लिए continuations संग्रहीत करता है और asynchronous CPS का सामान्य प्रतिस्थापन है।
- [हायर-ऑर्डर फ़ंक्शन](../हायर-ऑर्डर-फ़ंक्शन/): CPS फ़ंक्शन निर्माण से उच्च-क्रम हैं।
- [क्लोज़र](../क्लोज़र/): continuations लंबित काम, और उसके लिए ज़रूरी variables, को closures के रूप में पकड़ते हैं।
- [मोनाड](../मोनाड/): continuation monad CPS संयोजन को `bind` के पीछे पैक करता है।
- [रेलवे-ओरिएंटेड प्रोग्रामिंग](../रेलवे-ओरिएंटेड-प्रोग्रामिंग/): दो continuations के बजाय वापसी मानों के साथ व्यक्त एक दो-परिणाम प्रवाह।

## संदर्भ और आगे पढ़ने के लिए

- Andrew W. Appel, *Compiling with Continuations*, Cambridge University Press, 1992।
- Gerald Jay Sussman और Guy L. Steele Jr., “Scheme: An Interpreter for Extended Lambda Calculus”, MIT AI Memo 349, 1975। “continuation-passing style” शब्द पेश किया।
- John C. Reynolds, “The Discoveries of Continuations”, *Lisp and Symbolic Computation* 6, 1993।
- Gordon D. Plotkin, “Call-by-name, call-by-value and the lambda-calculus”, *Theoretical Computer Science* 1(2), 1975।
- Daniel P. Friedman और Mitchell Wand, *Essentials of Programming Languages*, तीसरा संस्करण, MIT Press, 2008। continuation-passing interpreters और CPS रूपांतरण पर अध्याय।
- Andrew Kennedy, “Compiling with Continuations, Continued”, *Proceedings of the 12th ACM SIGPLAN International Conference on Functional Programming* (ICFP), 2007।
- Node.js दस्तावेज़ीकरण, “JavaScript Asynchronous Programming and Callbacks”। <https://nodejs.org/en/learn/asynchronous-work/javascript-asynchronous-programming-and-callbacks>
- Wikipedia, “Continuation-passing style”। <https://en.wikipedia.org/wiki/Continuation-passing_style>
- Wikipedia, “Continuation”। <https://en.wikipedia.org/wiki/Continuation>
