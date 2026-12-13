---
title: ट्रैम्पोलिन
slug: ट्रैम्पोलिन
category: functional
kind: pattern
summary: हर चरण से अगले कॉल का एक विवरण लौटवाकर, जिसे फिर एक छोटा लूप चलाता है, उसे सीधे कॉल करने के बजाय, गहरे या पारस्परिक recursion को stack-सुरक्षित बनाएँ।
aliases:
  - ट्रैम्पोलिन
  - ट्रैम्पोलिन शैली
  - स्टैक-सुरक्षित पुनरावर्तन
  - Trampoline
  - Trampolined Style
  - Stack-Safe Recursion
tags:
  - recursion
  - stack-safety
  - tail-calls
  - interpreters
related:
  - कंटिन्युएशन-पासिंग-स्टाइल
  - लेज़ी-इवैल्यूएशन
  - फ़्री-मोनाड
  - फ़ोल्ड
  - मोनाड
  - फ़ाइनाइट-स्टेट-मशीन
  - क्लोज़र
  - इंटरप्रेटर
---
# ट्रैम्पोलिन

## सारांश

एक trampoline आपके algorithm को एक लूप के रूप में फिर से लिखे बिना recursion को पुनरावृत्ति में बदलता है। अगले चरण को कॉल करने के बजाय, एक फ़ंक्शन एक छोटा मान लौटाता है जो कहता है “अगला इसे कॉल करें” (एक thunk) या “यह रहा उत्तर”। एक driver लूप उछलता रहता है: यह thunk को कॉल करता है, देखता है कि क्या वापस आता है, और एक उत्तर मिलने तक दोहराता है। [call stack](https://en.wikipedia.org/wiki/Call_stack) कभी कुछ frames से आगे नहीं बढ़ता, इसलिए recursion गहराई stack से नहीं, memory से सीमित है।

## अन्य नाम

ट्रैम्पोलिन शैली (trampolined style), स्टैक-सुरक्षित पुनरावर्तन (stack-safe recursion)। driver को कभी-कभी run लूप या bounce लूप कहा जाता है।

## उद्देश्य

recursive शैली में लिखे एक program को किसी भी गहराई तक एक ऐसी भाषा या runtime में चलने दें जो [tail calls](https://en.wikipedia.org/wiki/Tail_call) को समाप्त नहीं करता, सीधे कॉलों को कॉलों के लौटाए विवरणों से बदलकर और उन्हें एक लूप में निष्पादित करके।

## समस्या

एक भुगतान कंपनी bank statement files आयात करती है। हर record comma-separated values की एक पंक्ति है, और कुछ fields उद्धृत हैं ताकि उनमें commas और escaped quotes हो सकें। parser एक छोटी [finite-state machine](https://en.wikipedia.org/wiki/Finite-state_machine) के रूप में लिखा गया है जहाँ हर स्थिति एक फ़ंक्शन है: `inField` सादे अक्षर संभालता है, `inQuoted` quotes के अंदर अक्षर संभालता है, `afterQuote` तय करता है कि एक quote ने field समाप्त किया या escaped था। हर स्थिति एक अक्षर पढ़ती है और अगले index के साथ अगली स्थिति को कॉल करती है। कोड छोटा है, विनिर्देश को प्रतिबिंबित करता है, और tests सफल होते हैं।

फिर एक bank एक statement भेजता है जहाँ एक memo field में एक 400 KB base64 attachment है। हर अक्षर एक nested कॉल है, और parser `RangeError: Maximum call stack size exceeded` के साथ मर जाता है। import job crash होता है, पूरा batch फिर से प्रयास किया जाता है, और यह फिर crash होता है।

फ़ंक्शन tail-recursive हैं: हर स्थिति का अंतिम कार्य अगली स्थिति को कॉल करना है। उचित tail calls वाली एक भाषा में, वे कॉल वर्तमान frame का पुनः उपयोग करेंगे। ECMAScript 2015 विनिर्देश strict mode में उचित tail calls की आवश्यकता करता है, लेकिन व्यवहार में केवल Safari का JavaScriptCore उन्हें लागू करता है; V8 (Node.js, Chrome) और SpiderMonkey (Firefox) नहीं करते। JVM, Python, और Go भी सामान्य रूप से tail calls समाप्त नहीं करते।

आप parser को एक `state` variable और एक `switch` के साथ एक बड़े `while` लूप के रूप में फिर से लिख सकते हैं। वह काम करता है, लेकिन वह पारस्परिक recursion जिसने कोड को विनिर्देश की तरह पढ़वाया था, चला गया। यही समस्या ग़ैर-tail recursion के साथ दिखती है: एक गहराई से nested पेड़ को fold करना, नियम संदर्भों की एक लंबी श्रृंखला का मूल्यांकन करना, या ग़लत हुए एक डेटा import द्वारा बनाई गई एक linked list पर चलना।

## संदर्भ और प्रभावी कारक

- **recursion स्वाभाविक अभिव्यक्ति है।** state machines, पेड़ भ्रमण, और interpreters फ़ंक्शनों को कॉल करते फ़ंक्शनों के रूप में सबसे अच्छे पढ़ते हैं।
- **stack छोटा और निश्चित है।** एक सामान्य JavaScript engine लगभग दस हज़ार frames के क्रम की अनुमति देता है, और सटीक सीमा engine, platform, और frame आकार के साथ भिन्न होती है।
- **इनपुट आकार आपके नियंत्रण में नहीं।** वास्तविक डेटा कभी-कभी टेस्ट डेटा से कहीं बड़ा या गहरा होता है।
- **tail-call उन्मूलन portable नहीं है।** आप runtime पर आपके लिए इसे करने के लिए भरोसा नहीं कर सकते।
- **प्रदर्शन मायने रखता है, लेकिन किसी भी क़ीमत पर नहीं।** प्रति चरण एक thunk आवंटित करना एक हाथ से लिखे लूप से धीमा है, फिर भी एक crash से कहीं सस्ता।
- **कोड को टेस्ट योग्य और पठनीय रहना होगा।** एक यांत्रिक रूपांतरण एक चतुर पुनर्लेखन से बेहतर है जिसकी कोई समीक्षा नहीं कर सकता।

## समाधान

हर recursive फ़ंक्शन का return type बदलें। `A` लौटाने के बजाय, यह एक `Trampoline<A>` लौटाता है, जो या तो `done(value)` या `more(() => nextStep)` है। जहाँ भी फ़ंक्शन पहले एक tail call `f(x)` करता था, वह अब `more(() => f(x))` लौटाता है: कॉल वर्णित है, किया नहीं गया। एक अलग `run` फ़ंक्शन एक लूप रखता है जो `done` तक पहुँचने तक `more` चरणों को खोलता है।

हर उछाल अगला चरण शुरू होने से पहले `run` पर लौटता है, इसलिए stack गहराई स्थिर रहती है। लागत प्रति चरण एक छोटा object और एक closure है।

उस recursion के लिए जो tail स्थिति में नहीं है (उदाहरण के लिए, “बच्चों को fold करें, फिर अपना मान जोड़ें”), सरल रूप पर्याप्त नहीं, क्योंकि recursive कॉल के बाद का काम अभी भी याद रखना होगा। सामान्य trampoline एक `flatMap` मामला जोड़ता है जिसका अर्थ है “इसे चलाओ, फिर परिणाम उसे दो”। run लूप लंबित continuations को call stack के बजाय एक स्पष्ट heap-आवंटित stack पर रखता है। यह सामान्य रूप एक [मोनाड](../मोनाड/) है, और रूनार ब्यार्नासन ने “Stackless Scala With Free Monads” में दिखाया कि यह thunks पर एक [फ़्री मोनाड](../फ़्री-मोनाड/) है।

प्रतिभागी हैं:

- **Step फ़ंक्शन**: recursive फ़ंक्शन, `Trampoline<A>` लौटाने के लिए फिर से लिखे गए।
- **Trampoline मान**: `done`, `more` (एक निलंबित thunk), और वैकल्पिक रूप से `flatMap` (अनुक्रमण)।
- **Run लूप**: वह driver जो done तक उछलता है, और, सामान्य रूप में, continuations का एक stack प्रबंधित करता है।

## संरचना

```mermaid
sequenceDiagram
    participant Caller
    participant Run as run loop
    participant Step as step function
    Caller->>Run: run(inField(line, 0))
    loop until done
        Run->>Step: call thunk
        Step-->>Run: more(next thunk)
    end
    Step-->>Run: done(fields)
    Run-->>Caller: fields
```

कॉलर एक प्रारंभिक trampoline `run` को सौंपता है। हर पुनरावृत्ति वर्तमान thunk को कॉल करती है, जो वास्तविक काम का एक चरण करता है और या तो अगला thunk या अंतिम मान लौटाता है। नियंत्रण हमेशा लूप पर वापस आता है, इसलिए stack कभी गहरा नहीं होता, चाहे कितने भी चरण हों।

## उदाहरण

सरल रूप tail calls संभालता है, पारस्परिक recursion सहित। यह रहा समस्या का CSV field scanner:

```typescript
type Bounce<A> = { readonly tag: "done"; readonly value: A } | { readonly tag: "more"; readonly next: () => Bounce<A> };

const done = <A>(value: A): Bounce<A> => ({ tag: "done", value });
const more = <A>(next: () => Bounce<A>): Bounce<A> => ({ tag: "more", next });

function bounce<A>(start: Bounce<A>): A {
  let current = start;
  while (current.tag === "more") current = current.next();
  return current.value;
}

interface ScanState { line: string; i: number; field: string; fields: string[] }

const emit = (s: ScanState): string[] => [...s.fields, s.field];

function inField(s: ScanState): Bounce<string[]> {
  if (s.i >= s.line.length) return done(emit(s));
  const ch = s.line[s.i];
  if (ch === ",") return more(() => inField({ ...s, i: s.i + 1, field: "", fields: emit(s) }));
  if (ch === '"' && s.field === "") return more(() => inQuoted({ ...s, i: s.i + 1 }));
  return more(() => inField({ ...s, i: s.i + 1, field: s.field + ch }));
}

function inQuoted(s: ScanState): Bounce<string[]> {
  if (s.i >= s.line.length) throw new SyntaxError("Unterminated quoted field");
  const ch = s.line[s.i];
  if (ch === '"') return more(() => afterQuote({ ...s, i: s.i + 1 }));
  return more(() => inQuoted({ ...s, i: s.i + 1, field: s.field + ch }));
}

function afterQuote(s: ScanState): Bounce<string[]> {
  if (s.i < s.line.length && s.line[s.i] === '"') {
    return more(() => inQuoted({ ...s, i: s.i + 1, field: s.field + '"' })); // escaped quote
  }
  return more(() => inField(s));
}

export const parseCsvLine = (line: string): string[] => bounce(inField({ line, i: 0, field: "", fields: [] }));

const memo = "x".repeat(400_000);
const record = parseCsvLine(`2026-03-04,ACME Ltd,"Invoice ""Q1"", paid",${memo}`);
console.log(record.length, record[2]); // 4 Invoice "Q1", paid
```

स्थिति फ़ंक्शन ठीक पहले की तरह पढ़ते हैं; केवल `return f(s)` `return more(() => f(s))` बन गया। 400,000-अक्षर पंक्ति अब दो की stack गहराई के साथ parse होती है। (एक production scanner हर comma पर `fields` कॉपी करने से बचेगा, लेकिन यहाँ बात stack सुरक्षा की है।)

ग़ैर-tail recursion को सामान्य रूप चाहिए। एक संगठन चार्ट पर विचार करें जिसकी लागत ऊपर समेटनी है, जहाँ एक migration bug ने 100,000 managers गहरी एक रिपोर्टिंग श्रृंखला उत्पन्न की:

```typescript
type Trampoline<A> =
  | { readonly tag: "done"; readonly value: A }
  | { readonly tag: "suspend"; readonly thunk: () => Trampoline<A> }
  | { readonly tag: "flatMap"; readonly source: Trampoline<unknown>; readonly f: (x: unknown) => Trampoline<A> };

const pure = <A>(value: A): Trampoline<A> => ({ tag: "done", value });
const suspend = <A>(thunk: () => Trampoline<A>): Trampoline<A> => ({ tag: "suspend", thunk });
const flatMap = <A, B>(source: Trampoline<A>, f: (a: A) => Trampoline<B>): Trampoline<B> =>
  ({ tag: "flatMap", source, f: f as (x: unknown) => Trampoline<B> });
const map = <A, B>(t: Trampoline<A>, f: (a: A) => B): Trampoline<B> => flatMap(t, (a) => pure(f(a)));

function run<A>(program: Trampoline<A>): A {
  let current: Trampoline<unknown> = program;
  const continuations: Array<(x: unknown) => Trampoline<unknown>> = [];
  for (;;) {
    if (current.tag === "suspend") {
      current = current.thunk();
    } else if (current.tag === "flatMap") {
      continuations.push(current.f);
      current = current.source;
    } else {
      const k = continuations.pop();
      if (!k) return current.value as A;
      current = k(current.value);
    }
  }
}

interface Employee { id: string; salaryCents: number; reports: readonly Employee[] }

// Reads like the naive recursive version, but never grows the call stack.
function totalCostCents(e: Employee): Trampoline<number> {
  return suspend(() =>
    e.reports.reduce<Trampoline<number>>(
      (soFar, report) => flatMap(soFar, (acc) => map(totalCostCents(report), (c) => acc + c)),
      pure(e.salaryCents),
    ),
  );
}

let chain: Employee = { id: "e-0", salaryCents: 100_000, reports: [] };
for (let n = 1; n < 100_000; n++) chain = { id: `e-${n}`, salaryCents: 100_000, reports: [chain] };

console.log(run(totalCostCents(chain))); // 10000000000
```

भोला version, `e.salaryCents + sum(e.reports.map(totalCostCents))`, 100,000 स्तरों से बहुत पहले overflow करता है। trampolined version गहराई के अनुपात में heap memory और stack की एक स्थिर मात्रा उपयोग करता है।

## कब उपयोग करें

- recursion गहराई ऐसे इनपुट पर निर्भर करती है जिसे आप नियंत्रित नहीं करते: उपयोगकर्ता files, आयातित डेटा, गहराई से nested JSON, लंबी इवेंट श्रृंखलाएँ।
- आपके पास पारस्परिक रूप से recursive फ़ंक्शन हैं, जैसे एक state machine की स्थितियाँ या एक recursive descent parser के नियम, और आप वह संरचना रखना चाहते हैं।
- आप एक interpreter, मूल्यांकनकर्ता, या effect system लिख रहे हैं जिसके programs असीमित संख्या में चरणों तक चल सकते हैं।
- आपका runtime tail calls समाप्त नहीं करता (Node.js, Safari के अलावा browsers, JVM, Python)।
- आप tail-call उन्मूलन वाली एक भाषा (Scheme, Haskell, OCaml) से कोड port कर रहे हैं और उसका आकार रखना चाहते हैं।

## कब उपयोग न करें

- recursion एक फ़ंक्शन पर सरल tail recursion है। एक `while` लूप एक trampoline से छोटा, तेज़, और स्पष्ट है।
- गहराई निर्माण से सीमित और छोटी है, जैसे ज्ञात आकार का एक संतुलित पेड़ या एक निश्चित nesting सीमा वाली एक कॉन्फ़िगरेशन file।
- कोड एक गर्म पथ पर है जहाँ प्रति चरण एक closure आवंटित करना मापने योग्य है। एक स्पष्ट stack वाले एक लूप में हाथ से बदलें।
- आपकी भाषा tail-call उन्मूलन की गारंटी देती है (Scheme, और कई फ़ंक्शनल भाषा कार्यान्वयन) या एक जाँचा annotation देती है (Kotlin का `tailrec`, Scala का `@tailrec`)। मूल सुविधा उपयोग करें।
- काम वैसे भी asynchronous है। हर `await` पहले से इवेंट लूप पर लौटता है, इसलिए awaits की एक श्रृंखला synchronous stack को उसी तरह नहीं बढ़ाती, हालाँकि यह फिर भी memory बढ़ा सकती है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| recursion गहराई heap से सीमित, stack से नहीं | प्रति चरण एक आवंटन (object और closure) इसे एक लूप से धीमा बनाता है |
| कोड के recursive, विनिर्देश-जैसे आकार को रखता है | return types हर जगह बदलते हैं, जो बड़े code bases में आक्रामक है |
| पारस्परिक recursion के लिए काम करता है, जहाँ लूप रूपांतरण अटपटा है | stack traces run लूप दिखाते हैं, तार्किक कॉल श्रृंखला नहीं |
| सामान्य रूप किसी भी monad की तरह संयोजित होता है | सामान्य रूप को सटीक रूप से type करने के लिए casts या एक समृद्ध type system चाहिए |
| एक यांत्रिक, समीक्षा योग्य रूपांतरण | एक चरण को लौटाने के बजाय दुर्घटनावश सीधे कॉल करके तोड़ना आसान |

केंद्रीय तनाव अभिव्यंजकता और कच्ची दक्षता के बीच है। एक trampoline आपको ऐसा recursive कोड रखने देता है जो समस्या से मेल खाता है, आवंटन और अप्रत्यक्षता की क़ीमत पर। एक हाथ से लिखा लूप तेज़ है लेकिन अक्सर कम स्पष्ट, विशेष रूप से पारस्परिक recursion और ग़ैर-tail कॉलों के लिए, जो आपको स्वयं एक स्पष्ट stack प्रबंधित करने के लिए मजबूर करते हैं। trampoline वहाँ उपयोग करें जहाँ बड़े इनपुट पर सहीपन मायने रखता है और कोड की संरचना आपको उसे सही करने में मदद करती है, और लूप की ओर बढ़ने से पहले मापें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **कभी एक step फ़ंक्शन को दूसरे step से सीधे कॉल न करें।** हमेशा `more(() => next(...))` लौटाएँ। एक अकेला सीधा कॉल stack वृद्धि फिर से पेश करता है जो केवल बड़े इनपुट पर दिखती है। एक बहुत बड़े इनपुट वाला एक टेस्ट एकमात्र भरोसेमंद रक्षक है।
- **thunks को मानों से अलग करें।** अगर आपका परिणाम type स्वयं एक फ़ंक्शन हो सकता है, तो सरल “जारी रखने के लिए एक फ़ंक्शन लौटाएँ” encoding (जैसा Clojure के `trampoline` में) अस्पष्ट हो जाता है; एक tagged union इससे बचाता है।
- **production में एक library पसंद करें।** Cats Effect और Effect (TypeScript) जैसे effect systems, और Cats `Eval` और Scala के `TailCalls` जैसी उपयोगिताएँ, stack-सुरक्षित run लूप लागू करती हैं और कोने के मामले संभालती हैं।
- **Debugging।** क्योंकि stack केवल run लूप दिखाता है, समस्याओं का निदान करते समय `run` में एक वैकल्पिक step counter या trace hook जोड़ें।
- **CPS के साथ संयोजित करें।** [कंटिन्युएशन-पासिंग स्टाइल](../कंटिन्युएशन-पासिंग-स्टाइल/) हर कॉल को एक tail call बनाता है; एक trampoline फिर उन tail calls को stack-सुरक्षित बनाता है। C या JavaScript तक फ़ंक्शनल भाषाओं के कई compilers यह संयोजन उपयोग करते हैं।
- **memory पर नज़र रखें।** stack सुरक्षा गहराई को heap में ले जाती है। एक 1 करोड़-चरण ग़ैर-tail recursion अभी भी 1 करोड़ continuations जीवित रखता है।

## ज्ञात उपयोग

- क्लोज़र का `trampoline` फ़ंक्शन इसलिए मौजूद है क्योंकि JVM में tail-call उन्मूलन नहीं; Clojure का दस्तावेज़ीकरण पारस्परिक recursion के लिए इसकी सिफ़ारिश करता है।
- स्काला की मानक library `done`, `tailcall`, और `result` के साथ `scala.util.control.TailCalls` देती है।
- कैट्स library का `Eval` और Cats Effect `IO` और ZIO के run लूप लंबी `flatMap` श्रृंखलाओं को stack-सुरक्षित रखने के लिए trampolined हैं।
- प्योरस्क्रिप्ट की `MonadRec` type class, फ़िल फ़्रीमैन के शोध-पत्र “Stack Safety for Free” में वर्णित, stack-सुरक्षित monadic recursion देती है।
- कंपाइलर जो Scheme या दूसरी tail-calling भाषाओं को C में अनुवादित करते हैं उन्होंने उचित tail calls लागू करने के लिए trampolines उपयोग किए हैं, एक तकनीक जिस पर हेनरी बेकर के “Cheney on the M.T.A.” दृष्टिकोण के साथ चर्चा होती है।

## संबंधित पैटर्न

- [कंटिन्युएशन-पासिंग स्टाइल](../कंटिन्युएशन-पासिंग-स्टाइल/): हर कॉल को एक tail call बनाता है; trampoline उन कॉलों को stack पर सस्ता बनाता है।
- [लेज़ी इवैल्यूएशन](../लेज़ी-इवैल्यूएशन/): एक trampoline का `more` चरण एक thunk है, वही विलंबित गणना जो आलसी भाषाएँ हर जगह उपयोग करती हैं।
- [फ़्री मोनाड](../फ़्री-मोनाड/): सामान्य trampoline thunks पर free monad है, और free monad interpreters आमतौर पर trampolined होते हैं।
- [मोनाड](../मोनाड/): सामान्य trampoline के `pure` और `flatMap` इसे एक monad बनाते हैं, इसलिए यह साधारण monadic कोड के साथ संयोजित होता है।
- [फ़ोल्ड](../फ़ोल्ड/): गहरे पेड़ folds एक trampoline की ओर बढ़ने का एक सामान्य कारण हैं।
- [फ़ाइनाइट-स्टेट मशीन](../फ़ाइनाइट-स्टेट-मशीन/): पारस्परिक रूप से recursive फ़ंक्शनों के रूप में लिखी स्थितियाँ क्लासिक सरल-trampoline उपयोग मामला हैं।
- [क्लोज़र](../क्लोज़र/): हर निलंबित चरण एक closure है जो अगले कॉल के arguments पकड़ता है।
- [इंटरप्रेटर](../इंटरप्रेटर/): असीमित recursion वाली भाषाओं के interpreters को एक stack-सुरक्षित मूल्यांकन लूप चाहिए।

## संदर्भ और आगे पढ़ने के लिए

- Steven E. Ganz, Daniel P. Friedman, और Mitchell Wand, “Trampolined Style”, *Proceedings of the ACM SIGPLAN International Conference on Functional Programming* (ICFP), 1999।
- Rúnar Óli Bjarnason, “Stackless Scala With Free Monads”, 2012। <https://blog.higher-order.com/assets/trampolines.pdf>
- Phil Freeman, “Stack Safety for Free”, 2015।
- Henry G. Baker, “CONS Should Not CONS Its Arguments, Part II: Cheney on the M.T.A.”, *ACM SIGPLAN Notices*, 1995।
- Wikipedia, “Trampoline (computing)”। <https://en.wikipedia.org/wiki/Trampoline_(computing)>
- Wikipedia, “Tail call”। <https://en.wikipedia.org/wiki/Tail_call>
- ClojureDocs, “clojure.core/trampoline”। <https://clojuredocs.org/clojure.core/trampoline>
- Scala API दस्तावेज़ीकरण, “scala.util.control.TailCalls”। <https://www.scala-lang.org/api/current/scala/util/control/TailCalls$.html>
